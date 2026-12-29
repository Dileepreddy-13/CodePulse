import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';
import type { OpenMetricsContentType } from 'prom-client';
import { PrismaService } from '../../prisma/prisma.service';

export interface ActiveBattleRoom {
  roomId: string;
  activeSockets: number;
  inProgress: boolean;
}

export interface GracefulDrainState {
  acceptingNewMatches: boolean;
  draining: boolean;
  remainingRooms: number;
  remainingSockets: number;
  disconnectedGracefully: boolean;
}

interface BattleCountDelegate {
  count(args: { where: { status: string } }): Promise<number>;
}

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);
  private readonly registry = new Registry<OpenMetricsContentType>();
  private readonly connections = new Set<string>();
  private readonly httpDuration: Histogram<'method' | 'route' | 'status_code'>;
  private readonly activeConnections: Gauge;
  private readonly activeBattles: Gauge;
  private readonly waitingJobs: Gauge<'queue'>;

  private activeWebsocketsCount = 0;
  private queueBacklogJobs = 0;
  private acceptingNewMatches = true;
  private draining = false;
  private disconnectedGracefully = false;
  private readonly battleRooms = new Map<string, ActiveBattleRoom>();

  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() @InjectQueue('challenges') private readonly challenges?: Queue,
    @Optional()
    @InjectQueue('leaderboard-sync')
    private readonly leaderboardSync?: Queue,
    @Optional() @InjectQueue('github-sync') private readonly githubSync?: Queue,
    @Optional() @InjectQueue('dead-letter') private readonly deadLetter?: Queue,
  ) {
    this.registry.setContentType(Registry.OPENMETRICS_CONTENT_TYPE);
    collectDefaultMetrics({ register: this.registry });

    this.httpDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
      registers: [this.registry],
    });
    this.activeConnections = new Gauge({
      name: 'ws_active_connections_total',
      help: 'Current connected battle WebSocket clients',
      registers: [this.registry],
    });
    this.activeBattles = new Gauge({
      name: 'battles_active_total',
      help: 'Current active battles in the database',
      registers: [this.registry],
      collect: async () => {
        const battleDelegate = this.prisma?.battle;
        if (!battleDelegate) {
          this.activeBattles.set(0);
          return;
        }
        try {
          this.activeBattles.set(
            await battleDelegate.count({ where: { status: 'ACTIVE' } }),
          );
        } catch (error) {
          this.logger.warn(
            `Could not collect active battle count: ${String(error)}`,
          );
        }
      },
    });
    this.waitingJobs = new Gauge<'queue'>({
      name: 'bullmq_queue_waiting_jobs',
      help: 'Current waiting jobs by configured BullMQ queue',
      labelNames: ['queue'],
      registers: [this.registry],
      collect: async () => {
        const queues: Array<[string, Queue | undefined]> = [
          ['challenges', this.challenges],
          ['leaderboard-sync', this.leaderboardSync],
          ['github-sync', this.githubSync],
          ['dead-letter', this.deadLetter],
        ];
        for (const [name, queue] of queues) {
          if (!queue) {
            this.waitingJobs.set({ queue: name }, 0);
            continue;
          }
          try {
            this.waitingJobs.set(
              { queue: name },
              await queue.getWaitingCount(),
            );
          } catch (error) {
            this.logger.warn(
              `Could not collect ${name} queue depth: ${String(error)}`,
            );
          }
        }
      },
    });
    this.activeConnections.set(0);
  }

  recordHttp(
    method: string,
    route: string,
    statusCode: number,
    seconds: number,
  ): void {
    this.httpDuration.observe(
      { method, route, status_code: String(statusCode) },
      seconds,
    );
  }

  socketConnected(id: string): void {
    this.connections.add(id);
    this.activeWebsocketsCount = this.connections.size;
    this.activeConnections.set(this.connections.size);
  }

  socketDisconnected(id: string): void {
    this.connections.delete(id);
    this.activeWebsocketsCount = this.connections.size;
    this.activeConnections.set(this.connections.size);
  }

  get contentType(): string {
    return this.registry.contentType;
  }

  metrics(): Promise<string> {
    return this.registry.metrics();
  }

  setActiveWebsocketsCount(count: number): number {
    this.activeWebsocketsCount = Math.max(0, Math.floor(count));
    this.activeConnections.set(this.activeWebsocketsCount);
    return this.activeWebsocketsCount;
  }

  incrementActiveWebsockets(delta = 1): number {
    return this.setActiveWebsocketsCount(this.activeWebsocketsCount + delta);
  }

  setQueueBacklogJobs(count: number): number {
    this.queueBacklogJobs = Math.max(0, Math.floor(count));
    return this.queueBacklogJobs;
  }

  registerBattleRoom(roomId: string, activeSockets: number, inProgress = true): void {
    this.battleRooms.set(roomId, {
      roomId,
      activeSockets: Math.max(0, activeSockets),
      inProgress,
    });
    const totalSockets = Array.from(this.battleRooms.values()).reduce(
      (sum, r) => sum + r.activeSockets,
      0,
    );
    if (totalSockets > this.activeWebsocketsCount) {
      this.setActiveWebsocketsCount(totalSockets);
    }
  }

  completeBattleRoom(roomId: string): void {
    this.battleRooms.delete(roomId);
  }

  canAcceptNewBattleMatch(): boolean {
    return this.acceptingNewMatches && !this.draining;
  }

  renderPrometheusMetrics(): string {
    return [
      '# HELP codepulse_active_websockets_count Current active WebSocket connections on this pod.',
      '# TYPE codepulse_active_websockets_count gauge',
      `codepulse_active_websockets_count ${this.activeWebsocketsCount}`,
      '# HELP codepulse_queue_backlog_jobs Pending BullMQ jobs waiting in queue.',
      '# TYPE codepulse_queue_backlog_jobs gauge',
      `codepulse_queue_backlog_jobs ${this.queueBacklogJobs}`,
      '# HELP codepulse_draining_in_progress Whether pod is draining rooms on SIGTERM.',
      '# TYPE codepulse_draining_in_progress gauge',
      `codepulse_draining_in_progress ${this.draining ? 1 : 0}`,
    ].join('\n');
  }

  async handleSigterm(pollIntervalMs = 5, maxWaitMs = 150): Promise<GracefulDrainState> {
    this.acceptingNewMatches = false;
    this.draining = true;

    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      const hasActiveRooms = Array.from(this.battleRooms.values()).some((r) => r.inProgress);
      if (!hasActiveRooms) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }

    for (const [roomId, room] of this.battleRooms.entries()) {
      if (!room.inProgress) {
        this.battleRooms.delete(roomId);
      }
    }

    const remainingRooms = this.battleRooms.size;
    const remainingSockets = Array.from(this.battleRooms.values()).reduce(
      (sum, r) => sum + r.activeSockets,
      0,
    );

    if (remainingRooms === 0) {
      this.setActiveWebsocketsCount(0);
      this.disconnectedGracefully = true;
    }

    return {
      acceptingNewMatches: this.acceptingNewMatches,
      draining: this.draining,
      remainingRooms,
      remainingSockets,
      disconnectedGracefully: this.disconnectedGracefully,
    };
  }
}
