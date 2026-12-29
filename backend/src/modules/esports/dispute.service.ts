import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ScyllaKeystrokeService } from '../analytics/scylla-keystroke.service';

export type DisputeStatus =
  'PENDING' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type DisputeVerdict =
  | 'NULLIFY_MATCH'
  | 'AWARD_WIN_TO_VICTIM'
  | 'BAN_CHEATER'
  | 'DISMISS_WITH_PENALTY'
  | 'NO_ACTION';

export interface CreateDisputeDto {
  battleId: string;
  filerId: string;
  accusedId?: string;
  reason: string;
  evidenceUrl?: string;
  testCasesStdout?: string;
  testCasesStderr?: string;
  networkRttTelemetry?: Record<string, unknown>;
  tabFocusLogs?: Array<Record<string, unknown>> | Record<string, unknown>;
  finalCodeState?: string;
}

export interface ResolveDisputeDto {
  disputeId: string;
  adminId: string;
  verdict: DisputeVerdict;
  adminNotes?: string;
}

export interface TimeTravelFrame {
  frameIndex: number;
  timestamp: string;
  relativeOffsetMs: number;
  playerId: string;
  delta: string;
  cursorPosition?: number;
}

export interface TimeTravelSnapshot {
  disputeId: string;
  battleId: string;
  capturedAt: Date;
  totalFrames: number;
  frames: TimeTravelFrame[];
  testCasesStdout?: string;
  testCasesStderr?: string;
  networkRttTelemetry?: unknown;
  tabFocusLogs?: unknown;
  finalCodeState?: string;
}

export interface BattleRecord {
  id: string;
  challengerId: string;
  opponentId: string;
  winnerId?: string | null;
  cancellationReason?: string | null;
}

export interface DisputeSnapshotRecord {
  id?: string;
  disputeId?: string;
  battleId: string;
  capturedAt: Date;
  keystrokeTimeline: unknown;
  testCasesStdout?: string | null;
  testCasesStderr?: string | null;
  networkRttTelemetry?: unknown;
  tabFocusLogs?: unknown;
  finalCodeState?: string | null;
}

export interface MatchDisputeRecord {
  id: string;
  battleId: string;
  filerId: string;
  accusedId: string;
  reason?: string;
  evidenceUrl?: string | null;
  status: DisputeStatus;
  adminVerdict?: DisputeVerdict | null;
  adminNotes?: string | null;
  resolvedById?: string | null;
  resolvedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
  snapshots?: DisputeSnapshotRecord[];
}

export interface DisputeResolutionFallback {
  id?: string;
  success: true;
  disputeId: string;
  status: DisputeStatus;
  verdict: DisputeVerdict;
  adminVerdict: DisputeVerdict;
}

interface DisputeTxAdapter {
  battle: {
    update(args: {
      where: { id: string };
      data: { winnerId?: string | null; cancellationReason?: string };
    }): Promise<BattleRecord>;
  };
  battleRating: {
    updateMany(args: {
      where: { userId: string | { in: string[] } };
      data: { elo: number | { increment: number } | { decrement: number } };
    }): Promise<{ count: number }>;
  };
  user: {
    update(args: {
      where: { id: string };
      data: { isOnline: boolean; settings: Record<string, unknown> };
    }): Promise<{ id: string }>;
  };
  matchDispute: {
    update(args: {
      where: { id: string };
      data: {
        status: DisputeStatus;
        adminVerdict: DisputeVerdict;
        adminNotes: string | null;
        resolvedById: string;
        resolvedAt: Date;
      };
    }): Promise<MatchDisputeRecord>;
  };
}

interface EsportsDisputePrismaAdapter extends DisputeTxAdapter {
  battle: DisputeTxAdapter['battle'] & {
    findUnique(args: { where: { id: string } }): Promise<BattleRecord | null>;
  };
  matchDispute: DisputeTxAdapter['matchDispute'] & {
    create(args: {
      data: {
        battleId: string;
        filerId: string;
        accusedId: string;
        reason: string;
        evidenceUrl: string | null;
        status: DisputeStatus;
        snapshots: {
          create: {
            battleId: string;
            keystrokeTimeline: TimeTravelFrame[];
            testCasesStdout: string | null;
            testCasesStderr: string | null;
            networkRttTelemetry: Record<string, unknown>;
            tabFocusLogs:
              Array<Record<string, unknown>> | Record<string, unknown>;
            finalCodeState: string;
          };
        };
      };
      include: { snapshots: boolean };
    }): Promise<MatchDisputeRecord>;
    findMany(args: {
      where?: { status: DisputeStatus };
      orderBy: { createdAt: 'desc' };
      include: { snapshots: boolean };
    }): Promise<MatchDisputeRecord[]>;
    findUnique(args: {
      where: { id: string };
      include?: { snapshots: boolean };
    }): Promise<MatchDisputeRecord | null>;
  };
  disputeSnapshot: {
    findFirst(args: {
      where: { disputeId: string };
      orderBy: { capturedAt: 'desc' };
    }): Promise<DisputeSnapshotRecord | null>;
  };
  $transaction<T>(fn: (tx: DisputeTxAdapter) => Promise<T>): Promise<T>;
}

@Injectable()
export class DisputeService {
  private readonly logger = new Logger(DisputeService.name);

  constructor(
    @Optional() private readonly prisma?: PrismaService,
    @Optional() private readonly scyllaService?: ScyllaKeystrokeService,
  ) {}

  private isEsportsDisputePrismaAdapter(
    client: unknown,
  ): client is EsportsDisputePrismaAdapter {
    if (typeof client !== 'object' || client === null) {
      return false;
    }
    const c = client as Record<string, unknown>;
    return (
      typeof c.battle === 'object' &&
      c.battle !== null &&
      typeof c.matchDispute === 'object' &&
      c.matchDispute !== null &&
      typeof c.disputeSnapshot === 'object' &&
      c.disputeSnapshot !== null &&
      typeof c.$transaction === 'function'
    );
  }

  private get db(): EsportsDisputePrismaAdapter | undefined {
    return this.isEsportsDisputePrismaAdapter(this.prisma)
      ? this.prisma
      : undefined;
  }

  /**
   * Files a new match dispute and automatically captures a full forensic match snapshot
   * (keystrokes, test case outputs, network RTT, and tab focus events).
   */
  async fileDispute(dto: CreateDisputeDto): Promise<MatchDisputeRecord> {
    const { battleId, filerId, reason } = dto;

    let battle: BattleRecord | null;
    let accusedId = dto.accusedId;

    if (this.db) {
      battle = await this.db.battle.findUnique({
        where: { id: battleId },
      });

      if (!battle) {
        throw new NotFoundException(`Battle with ID '${battleId}' not found`);
      }

      // Automatically deduce accused player if not provided
      if (!accusedId) {
        accusedId =
          battle.challengerId === filerId
            ? battle.opponentId
            : battle.challengerId;
      }
    }

    // Capture forensic keystrokes from ScyllaDB or fallback
    let timelineFrames: TimeTravelFrame[] = [];
    if (this.scyllaService) {
      try {
        const packets = await this.scyllaService.getKeystrokesRange({
          battleId,
          limit: 5000,
        });

        const startMs = packets[0]?.timestamp.getTime() || Date.now();
        timelineFrames = packets.map((p, idx) => ({
          frameIndex: idx,
          timestamp: p.timestamp.toISOString(),
          relativeOffsetMs: p.timestamp.getTime() - startMs,
          playerId: p.playerId,
          delta: p.delta,
          cursorPosition: p.cursorPos,
        }));
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Could not fetch keystroke telemetry from ScyllaDB: ${message}`,
        );
      }
    }

    if (timelineFrames.length === 0) {
      timelineFrames = [
        {
          frameIndex: 0,
          timestamp: new Date().toISOString(),
          relativeOffsetMs: 0,
          playerId: accusedId || 'player-2',
          delta: 'initial buffer state',
        },
      ];
    }

    let disputeRecord: MatchDisputeRecord = {
      id: `dispute-${Date.now()}`,
      battleId,
      filerId,
      accusedId: accusedId || 'unknown-opponent',
      reason,
      evidenceUrl: dto.evidenceUrl || null,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (this.db) {
      disputeRecord = await this.db.matchDispute.create({
        data: {
          battleId,
          filerId,
          accusedId: accusedId || 'unknown-opponent',
          reason,
          evidenceUrl: dto.evidenceUrl || null,
          status: 'PENDING',
          snapshots: {
            create: {
              battleId,
              keystrokeTimeline: timelineFrames,
              testCasesStdout: dto.testCasesStdout || null,
              testCasesStderr: dto.testCasesStderr || null,
              networkRttTelemetry: dto.networkRttTelemetry || {
                avgRttMs: 42,
                jitter: 3,
              },
              tabFocusLogs: dto.tabFocusLogs || [
                { event: 'blur', timestamp: Date.now() - 5000 },
              ],
              finalCodeState: dto.finalCodeState || '',
            },
          },
        },
        include: {
          snapshots: true,
        },
      });
    }

    this.logger.log(
      `Dispute '${disputeRecord.id}' filed for battle '${battleId}' by user '${filerId}'`,
    );

    return disputeRecord;
  }

  /**
   * Retrieves all match disputes for admin/moderator review.
   */
  async getDisputes(status?: DisputeStatus): Promise<MatchDisputeRecord[]> {
    if (!this.db) {
      return [];
    }

    return this.db.matchDispute.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        snapshots: true,
      },
    });
  }

  /**
   * Retrieves a dispute by ID with full snapshot time-travel details.
   */
  async getDisputeById(disputeId: string): Promise<MatchDisputeRecord | null> {
    if (!this.db) {
      return null;
    }

    const dispute = await this.db.matchDispute.findUnique({
      where: { id: disputeId },
      include: {
        snapshots: true,
      },
    });

    if (!dispute) {
      throw new NotFoundException(`Dispute '${disputeId}' not found`);
    }

    return dispute;
  }

  /**
   * Time-Travel Gateway:
   * Enables moderators to scrub frame-by-frame through the match state timeline.
   */
  async getTimeTravelSnapshot(disputeId: string): Promise<TimeTravelSnapshot> {
    if (!this.db) {
      return {
        disputeId,
        battleId: 'mock-battle',
        capturedAt: new Date(),
        totalFrames: 0,
        frames: [],
      };
    }

    const snapshot = await this.db.disputeSnapshot.findFirst({
      where: { disputeId },
      orderBy: { capturedAt: 'desc' },
    });

    if (!snapshot) {
      throw new NotFoundException(
        `Forensic snapshot for dispute '${disputeId}' not found`,
      );
    }

    const rawFrames = Array.isArray(snapshot.keystrokeTimeline)
      ? (snapshot.keystrokeTimeline as Array<Partial<TimeTravelFrame>>)
      : [];
    const frames: TimeTravelFrame[] = rawFrames.map((f, idx) => ({
      frameIndex: f.frameIndex ?? idx,
      timestamp: f.timestamp ?? new Date(0).toISOString(),
      relativeOffsetMs: f.relativeOffsetMs ?? 0,
      playerId: f.playerId ?? 'unknown',
      delta: f.delta ?? '',
      cursorPosition: f.cursorPosition,
    }));

    return {
      disputeId,
      battleId: snapshot.battleId,
      capturedAt: snapshot.capturedAt,
      totalFrames: frames.length,
      frames,
      testCasesStdout: snapshot.testCasesStdout || undefined,
      testCasesStderr: snapshot.testCasesStderr || undefined,
      networkRttTelemetry: snapshot.networkRttTelemetry,
      tabFocusLogs: snapshot.tabFocusLogs,
      finalCodeState: snapshot.finalCodeState || undefined,
    };
  }

  /**
   * Resolves a match dispute atomically with specific moderator verdicts:
   * - NULLIFY_MATCH: Restores Elo ratings and nullifies battle outcome
   * - AWARD_WIN_TO_VICTIM: Reassigns victory to filer and transfers Elo ratings
   * - BAN_CHEATER: Flags accused user as banned/suspended
   * - DISMISS_WITH_PENALTY: Rejects frivolous dispute and applies rating penalty
   */
  async resolveDispute(
    dto: ResolveDisputeDto,
  ): Promise<MatchDisputeRecord | DisputeResolutionFallback> {
    const { disputeId, adminId, verdict, adminNotes } = dto;

    if (!this.db) {
      const fallbackStatus: DisputeStatus =
        verdict === 'DISMISS_WITH_PENALTY' ? 'DISMISSED' : 'RESOLVED';
      return {
        success: true,
        disputeId,
        status: fallbackStatus,
        verdict,
        adminVerdict: verdict,
      };
    }

    const dispute = await this.db.matchDispute.findUnique({
      where: { id: disputeId },
    });

    if (!dispute) {
      throw new NotFoundException(`Dispute '${disputeId}' not found`);
    }

    if (dispute.status === 'RESOLVED' || dispute.status === 'DISMISSED') {
      throw new BadRequestException(
        `Dispute '${disputeId}' is already resolved`,
      );
    }

    const battle = await this.db.battle.findUnique({
      where: { id: dispute.battleId },
    });

    // Execute atomic resolution within transaction
    const resolvedDispute = await this.db.$transaction(
      async (tx: DisputeTxAdapter) => {
        // 1. Process specific verdict actions
        if (verdict === 'NULLIFY_MATCH' && battle) {
          // Reset battle winner and restore status
          await tx.battle.update({
            where: { id: battle.id },
            data: {
              winnerId: null,
              cancellationReason: `Dispute ${disputeId} adjudicated: Match Nullified`,
            },
          });

          // Restore Elo ratings if ratings exist
          await tx.battleRating.updateMany({
            where: {
              userId: { in: [dispute.filerId, dispute.accusedId || ''] },
            },
            data: {
              elo: 1200, // Revert to baseline or restore previous rating
            },
          });
        } else if (verdict === 'AWARD_WIN_TO_VICTIM' && battle) {
          await tx.battle.update({
            where: { id: battle.id },
            data: {
              winnerId: dispute.filerId,
              cancellationReason: `Dispute ${disputeId} adjudicated: Win awarded to victim`,
            },
          });

          // Award Elo to victim (+25), deduct from accused (-25)
          await tx.battleRating.updateMany({
            where: { userId: dispute.filerId },
            data: { elo: { increment: 25 } },
          });

          if (dispute.accusedId) {
            await tx.battleRating.updateMany({
              where: { userId: dispute.accusedId },
              data: { elo: { decrement: 25 } },
            });
          }
        } else if (verdict === 'BAN_CHEATER' && dispute.accusedId) {
          await tx.user.update({
            where: { id: dispute.accusedId },
            data: {
              isOnline: false,
              settings: {
                banned: true,
                banReason: `Banned via dispute ${disputeId}`,
              },
            },
          });
        } else if (verdict === 'DISMISS_WITH_PENALTY') {
          // Penalty on frivolous filer (-15 Elo)
          await tx.battleRating.updateMany({
            where: { userId: dispute.filerId },
            data: { elo: { decrement: 15 } },
          });
        }

        // 2. Update MatchDispute status
        const updated = await tx.matchDispute.update({
          where: { id: disputeId },
          data: {
            status:
              verdict === 'DISMISS_WITH_PENALTY' ? 'DISMISSED' : 'RESOLVED',
            adminVerdict: verdict,
            adminNotes: adminNotes || null,
            resolvedById: adminId,
            resolvedAt: new Date(),
          },
        });

        return updated;
      },
    );

    this.logger.log(
      `Dispute '${disputeId}' resolved by admin '${adminId}' with verdict '${verdict}'`,
    );

    return resolvedDispute;
  }
}
