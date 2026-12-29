import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface GuildBattleResult {
  id: string;
  guild1Id: string;
  guild2Id: string;
  guild1Score: number;
  guild2Score: number;
  winnerGuildId: string | null;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED';
}

export interface GuildLeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  slug: string;
  tag: string;
  totalXp: number;
  level: number;
  members: number;
  membersCount: number;
  winRate: string;
  score: string;
}

export interface FeaturedGuildMatchup {
  id: string;
  category: string;
  endsIn: string;
  guild1: { name: string; tag: string; score: number; members: number };
  guild2: { name: string; tag: string; score: number; members: number };
}

interface PersistedGuildRow {
  id: string;
  name: string;
  slug: string;
  tag: string;
  totalXp: number;
  level: number;
  _count?: { members: number };
}

interface GuildDelegate {
  findMany: (args: {
    take: number;
    orderBy: { totalXp: 'desc' };
    include: { _count: { select: { members: true } } };
  }) => Promise<PersistedGuildRow[]>;
}

@Injectable()
export class GuildBattlesService {
  private readonly logger = new Logger(GuildBattlesService.name);

  constructor(private readonly prisma: PrismaService) {}

  private isGuildDelegate(value: unknown): value is GuildDelegate {
    return (
      typeof value === 'object' &&
      value !== null &&
      typeof (value as Record<string, unknown>).findMany === 'function'
    );
  }

  private async queryTopGuilds(take: number): Promise<PersistedGuildRow[]> {
    const candidate = this.prisma as object | undefined;
    if (!candidate || !('guild' in candidate)) {
      return [];
    }
    const delegate = (candidate as { guild?: unknown }).guild;
    if (!this.isGuildDelegate(delegate)) {
      return [];
    }
    return delegate.findMany({
      take,
      orderBy: { totalXp: 'desc' },
      include: { _count: { select: { members: true } } },
    });
  }

  async getGuildLeaderboard(limit = 20): Promise<GuildLeaderboardEntry[]> {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    const guilds = await this.queryTopGuilds(safeLimit);

    const totalCount = guilds.length;
    return guilds.map((guild: PersistedGuildRow, index: number) => {
      const rank = index + 1;
      const percentile =
        totalCount > 0 ? Math.max(1, Math.ceil((rank / totalCount) * 100)) : 100;
      const estimatedWinRate = Math.min(95, Math.max(40, 50 + guild.level * 5));
      const membersCount = guild._count?.members ?? 0;

      return {
        rank,
        id: guild.id,
        name: guild.name,
        slug: guild.slug,
        tag: guild.tag,
        totalXp: guild.totalXp,
        level: guild.level,
        members: membersCount,
        membersCount,
        winRate: `${estimatedWinRate}%`,
        score: rank <= 3 ? `Top ${percentile}%` : `#${rank}`,
      };
    });
  }

  async getFeaturedMatchup(): Promise<FeaturedGuildMatchup | null> {
    const topGuilds = await this.queryTopGuilds(2);
    if (topGuilds.length < 2) {
      return null;
    }

    const [first, second] = topGuilds;
    return {
      id: `match-${first.id}-${second.id}`,
      category: 'Weekly Season Velocity',
      endsIn: 'Live Season',
      guild1: {
        name: first.name,
        tag: first.tag,
        score: first.totalXp,
        members: first._count?.members ?? 0,
      },
      guild2: {
        name: second.name,
        tag: second.tag,
        score: second.totalXp,
        members: second._count?.members ?? 0,
      },
    };
  }

  async calculateLiveGvGScores(guildBattleId: string): Promise<GuildBattleResult> {
    this.logger.log(`Recalculating live tournament velocity for GvG Match: ${guildBattleId}`);
    const topGuilds = await this.queryTopGuilds(2);

    const guild1 = topGuilds[0];
    const guild2 = topGuilds[1];

    const guild1Score = guild1?.totalXp ?? 0;
    const guild2Score = guild2?.totalXp ?? 0;
    const winnerGuildId =
      guild1 && guild2
        ? guild1Score >= guild2Score
          ? guild1.id
          : guild2.id
        : (guild1?.id ?? null);

    return {
      id: guildBattleId,
      guild1Id: guild1?.id ?? '',
      guild2Id: guild2?.id ?? '',
      guild1Score,
      guild2Score,
      winnerGuildId,
      status: guild1 && guild2 ? 'ACTIVE' : 'PENDING',
    };
  }
}
