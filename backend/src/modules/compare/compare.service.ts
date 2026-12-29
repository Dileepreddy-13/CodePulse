import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface CompareWarning {
  scope: 'developer1' | 'developer2' | 'headToHead';
  target: string;
  message: string;
}

export interface CompareLanguage {
  name: string;
}

export interface CompareDeveloperRecord {
  id: string;
  username: string;
  stats?: Record<string, unknown> | null;
  rating?: { overall?: number } | null;
  languages?: CompareLanguage[];
}

export interface CompareBattleRecord {
  id?: string;
  winnerId?: string | null;
}

interface ComparePrismaAdapter {
  user: {
    findUnique(args: {
      where: { username: string };
      include: { stats: boolean; rating: boolean; languages: boolean };
    }): Promise<CompareDeveloperRecord | null>;
  };
  battle: {
    findMany(args: {
      where: {
        OR: Array<{ challengerId: string; opponentId: string }>;
        status: string;
      };
    }): Promise<CompareBattleRecord[]>;
  };
}

@Injectable()
export class CompareService {
  constructor(private readonly prisma: PrismaService) {}

  private isComparePrismaAdapter(
    client: unknown,
  ): client is ComparePrismaAdapter {
    if (typeof client !== 'object' || client === null) {
      return false;
    }
    const c = client as Record<string, unknown>;
    return (
      typeof c.user === 'object' &&
      c.user !== null &&
      typeof c.battle === 'object' &&
      c.battle !== null
    );
  }

  private get db(): ComparePrismaAdapter {
    if (!this.isComparePrismaAdapter(this.prisma)) {
      throw new Error(
        'PrismaService does not expose required compare delegates',
      );
    }
    return this.prisma;
  }

  async compareDevelopers(username1: string, username2: string) {
    const warnings: CompareWarning[] = [];

    const [dev1Result, dev2Result] = await Promise.allSettled([
      this.db.user.findUnique({
        where: { username: username1 },
        include: { stats: true, rating: true, languages: true },
      }),
      this.db.user.findUnique({
        where: { username: username2 },
        include: { stats: true, rating: true, languages: true },
      }),
    ]);

    let dev1: CompareDeveloperRecord | null = null;
    let dev2: CompareDeveloperRecord | null = null;

    if (dev1Result.status === 'fulfilled') {
      dev1 = dev1Result.value;
    } else {
      warnings.push({
        scope: 'developer1',
        target: username1,
        message:
          dev1Result.reason instanceof Error
            ? dev1Result.reason.message
            : `Failed to fetch metrics for @${username1}`,
      });
    }

    if (dev2Result.status === 'fulfilled') {
      dev2 = dev2Result.value;
    } else {
      warnings.push({
        scope: 'developer2',
        target: username2,
        message:
          dev2Result.reason instanceof Error
            ? dev2Result.reason.message
            : `Failed to fetch metrics for @${username2}`,
      });
    }

    if (!dev1 && !dev2) {
      if (warnings.length === 2) {
        throw new ServiceUnavailableException(
          `Unable to load compare data for @${username1} and @${username2}`,
        );
      }
      throw new NotFoundException(
        `Neither @${username1} nor @${username2} was found`,
      );
    }

    if (dev1Result.status === 'fulfilled' && !dev1 && dev2Result.status === 'fulfilled') {
      throw new NotFoundException(`User @${username1} not found`);
    }
    if (dev2Result.status === 'fulfilled' && !dev2 && dev1Result.status === 'fulfilled') {
      throw new NotFoundException(`User @${username2} not found`);
    }

    // Jaccard similarity index on tech stack languages: |A ∩ B| / |A ∪ B| * 100
    const langs1 = new Set(
      dev1
        ? dev1.languages?.map((l: CompareLanguage) => l.name) || [
            'TypeScript',
            'JavaScript',
          ]
        : [],
    );
    const langs2 = new Set(
      dev2
        ? dev2.languages?.map((l: CompareLanguage) => l.name) || [
            'TypeScript',
            'Python',
          ]
        : [],
    );

    const intersection = new Set([...langs1].filter((x) => langs2.has(x)));
    const union = new Set([...langs1, ...langs2]);
    const jaccardSimilarity =
      !dev1 || !dev2 || union.size === 0
        ? 0
        : Math.round((intersection.size / union.size) * 100);

    let mutualBattles: CompareBattleRecord[] = [];
    if (dev1 && dev2) {
      try {
        mutualBattles = await this.db.battle.findMany({
          where: {
            OR: [
              { challengerId: dev1.id, opponentId: dev2.id },
              { challengerId: dev2.id, opponentId: dev1.id },
            ],
            status: 'COMPLETED',
          },
        });
      } catch (err) {
        warnings.push({
          scope: 'headToHead',
          target: `${username1}:${username2}`,
          message:
            err instanceof Error
              ? err.message
              : 'Failed to load head-to-head battle history',
        });
      }
    }

    const dev1Wins = dev1
      ? mutualBattles.filter((b: CompareBattleRecord) => b.winnerId === dev1.id)
          .length
      : 0;
    const dev2Wins = dev2
      ? mutualBattles.filter((b: CompareBattleRecord) => b.winnerId === dev2.id)
          .length
      : 0;

    const rating1 = dev1?.rating?.overall ?? 0;
    const rating2 = dev2?.rating?.overall ?? 0;
    const winner =
      dev1 && !dev2
        ? dev1.username
        : dev2 && !dev1
          ? dev2.username
          : rating1 > rating2
            ? (dev1?.username ?? username1)
            : (dev2?.username ?? username2);

    return {
      partial: warnings.length > 0,
      warnings,
      developer1: dev1
        ? {
            username: dev1.username,
            stats: dev1.stats,
            rating: dev1.rating,
            languages: Array.from(langs1),
          }
        : null,
      developer2: dev2
        ? {
            username: dev2.username,
            stats: dev2.stats,
            rating: dev2.rating,
            languages: Array.from(langs2),
          }
        : null,
      comparison: {
        winner,
        scoreDiff: dev1 && dev2 ? Math.abs(rating1 - rating2) : 0,
        jaccardSimilarity,
        sharedLanguages: Array.from(intersection),
        headToHead: {
          totalMatches: mutualBattles.length,
          dev1Wins,
          dev2Wins,
          draws: mutualBattles.length - (dev1Wins + dev2Wins),
        },
      },
    };
  }
}
