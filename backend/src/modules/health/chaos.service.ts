import * as crypto from 'crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  HttpStatus,
  Injectable,
  Logger,
  Optional,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type ChaosFaultKind =
  | 'LATENCY_SPIKE'
  | 'SOCKET_DISCONNECT_BURST'
  | 'REDIS_PARTITION';

export interface InjectChaosRequest {
  faultType: ChaosFaultKind;
  durationMs?: number;
  latencyMs?: number;
  dropRatio?: number;
  battleId?: string;
}

export interface ActiveChaosFault {
  faultId: string;
  faultType: ChaosFaultKind;
  injectedAt: number;
  expiresAt: number;
  latencyMs: number;
  dropRatio: number;
  battleId?: string;
}

export interface ResilienceSlaReport {
  faultId: string;
  faultType: ChaosFaultKind;
  recovered: boolean;
  rtoMs: number;
  rpoLostFrames: number;
  slaPassed: boolean;
  reconnectedSockets: number;
  totalAffectedSockets: number;
}

export interface ManagedSocketConnection {
  socketId: string;
  battleId: string;
  connected: boolean;
  reconnectedAt?: number;
}

/**
 * Controlled Chaos Engineering & Fault Injection Service for Battles Gateway.
 * Physically blocked in production environments and enforces RTO/RPO SLA assertions.
 */
@Injectable()
export class ChaosService {
  private readonly logger = new Logger(ChaosService.name);
  private readonly activeFaults = new Map<string, ActiveChaosFault>();
  private readonly maxAllowedRtoMs = 30_000;
  private readonly environment: string;

  constructor(
    @Optional() environment?: string,
    @Optional() private readonly configService?: ConfigService,
  ) {
    this.environment =
      environment ??
      this.configService?.get<string>('NODE_ENV') ??
      process.env.NODE_ENV ??
      'development';
  }

  /**
   * Ensures chaos fault injection can never run in production.
   */
  assertStagingOrTestEnvironment(): void {
    if (this.environment === 'production') {
      throw new ForbiddenException(
        'Chaos fault injection is strictly disabled in production environments',
      );
    }
  }

  /**
   * Injects a controlled fault (`LATENCY_SPIKE`, `SOCKET_DISCONNECT_BURST`, or `REDIS_PARTITION`).
   */
  injectFault(request: InjectChaosRequest): ActiveChaosFault {
    this.assertStagingOrTestEnvironment();

    const validFaults: ChaosFaultKind[] = [
      'LATENCY_SPIKE',
      'SOCKET_DISCONNECT_BURST',
      'REDIS_PARTITION',
    ];
    if (!validFaults.includes(request.faultType)) {
      throw new BadRequestException(`Unsupported chaos fault type: ${request.faultType}`);
    }

    const now = Date.now();
    const durationMs = Math.max(100, Math.min(30_000, request.durationMs ?? 5000));
    const fault: ActiveChaosFault = {
      faultId: `fault-${now}-${crypto.randomBytes(3).toString('hex')}`,
      faultType: request.faultType,
      injectedAt: now,
      expiresAt: now + durationMs,
      latencyMs: request.faultType === 'LATENCY_SPIKE' ? (request.latencyMs ?? 2000) : 0,
      dropRatio:
        request.faultType === 'SOCKET_DISCONNECT_BURST'
          ? Math.max(0.05, Math.min(1, request.dropRatio ?? 0.5))
          : 0,
      battleId: request.battleId,
    };

    this.activeFaults.set(fault.faultId, fault);
    this.logger.warn(
      `Injected chaos fault ${fault.faultType} (${fault.faultId}) for ${durationMs}ms`,
    );
    return fault;
  }

  /**
   * Applies active DB latency injection when `LATENCY_SPIKE` is active.
   */
  async maybeApplyDatabaseLatency(
    sleepFn: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
  ): Promise<number> {
    if (this.environment === 'production') return 0;
    this.pruneExpiredFaults();

    for (const fault of this.activeFaults.values()) {
      if (fault.faultType === 'LATENCY_SPIKE' && fault.latencyMs > 0) {
        await sleepFn(fault.latencyMs);
        return fault.latencyMs;
      }
    }
    return 0;
  }

  /**
   * Simulates `SOCKET_DISCONNECT_BURST` by dropping 50% (or configured ratio) of active connections.
   */
  applySocketDisconnectBurst(
    connections: ManagedSocketConnection[],
  ): { dropped: ManagedSocketConnection[]; surviving: ManagedSocketConnection[] } {
    this.assertStagingOrTestEnvironment();
    this.pruneExpiredFaults();

    const activeBurst = Array.from(this.activeFaults.values()).find(
      (f) => f.faultType === 'SOCKET_DISCONNECT_BURST',
    );
    if (!activeBurst) {
      return { dropped: [], surviving: connections };
    }

    const targetDropCount = Math.floor(connections.length * activeBurst.dropRatio);
    const dropped: ManagedSocketConnection[] = [];
    const surviving: ManagedSocketConnection[] = [];

    connections.forEach((conn, idx) => {
      if (idx < targetDropCount) {
        conn.connected = false;
        dropped.push(conn);
      } else {
        surviving.push(conn);
      }
    });

    return { dropped, surviving };
  }

  /**
   * Simulates `REDIS_PARTITION` cache miss cascades when active.
   */
  isRedisPartitioned(): boolean {
    if (this.environment === 'production') return false;
    this.pruneExpiredFaults();
    return Array.from(this.activeFaults.values()).some(
      (f) => f.faultType === 'REDIS_PARTITION',
    );
  }

  /**
   * Neutralizes an active fault and verifies Recovery Time Objective (RTO <= 30s) & RPO = 0.
   */
  recoverAndVerifySla(
    faultId: string,
    connections: ManagedSocketConnection[],
    expectedStateChecksum: string,
    actualStateChecksum: string,
    recoveryTimestampMs = Date.now(),
  ): ResilienceSlaReport {
    const fault = this.activeFaults.get(faultId);
    if (!fault) {
      throw new BadRequestException(`Unknown or already recovered faultId: ${faultId}`);
    }

    let reconnectedSockets = 0;
    for (const conn of connections) {
      if (!conn.connected) {
        conn.connected = true;
        conn.reconnectedAt = recoveryTimestampMs;
        reconnectedSockets++;
      }
    }

    this.activeFaults.delete(faultId);
    const rtoMs = Math.max(0, recoveryTimestampMs - fault.injectedAt);
    const rpoLostFrames = expectedStateChecksum === actualStateChecksum ? 0 : 1;
    const slaPassed = rtoMs <= this.maxAllowedRtoMs && rpoLostFrames === 0;

    return {
      faultId,
      faultType: fault.faultType,
      recovered: true,
      rtoMs,
      rpoLostFrames,
      slaPassed,
      reconnectedSockets,
      totalAffectedSockets: connections.length,
    };
  }

  clearAllFaults(): void {
    this.activeFaults.clear();
  }

  getActiveFaults(): ActiveChaosFault[] {
    this.pruneExpiredFaults();
    return Array.from(this.activeFaults.values());
  }

  private pruneExpiredFaults(): void {
    const now = Date.now();
    for (const [id, fault] of this.activeFaults.entries()) {
      if (fault.expiresAt <= now) {
        this.activeFaults.delete(id);
      }
    }
  }
}

/**
 * Staging/Test Admin Chaos Endpoint (`POST /admin/chaos/inject`).
 * Guarded by constant-time secret header verification and stripped in production.
 */
@Controller('admin/chaos')
export class AdminChaosController {
  constructor(
    private readonly chaosService: ChaosService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  @Post('inject')
  @HttpCode(HttpStatus.OK)
  inject(
    @Headers('x-chaos-secret') providedSecret: string | undefined,
    @Body() body: InjectChaosRequest,
  ): ActiveChaosFault {
    this.chaosService.assertStagingOrTestEnvironment();

    const expectedSecret =
      this.configService?.get<string>('CHAOS_SECRET') ||
      process.env.CHAOS_SECRET ||
      'staging-chaos-secret-token';
    if (!providedSecret || !this.constantTimeEquals(providedSecret, expectedSecret)) {
      throw new UnauthorizedException('Invalid or missing X-Chaos-Secret token');
    }

    return this.chaosService.injectFault(body);
  }

  private constantTimeEquals(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }
}
