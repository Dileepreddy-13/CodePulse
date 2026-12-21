import { describe, expect, it } from 'vitest';
import { z } from 'zod';

/**
 * Core API response schemas matching declared frontend/backend contracts.
 * These tests catch missing fields, mistyped properties, and envelope regressions.
 */
const ApiEnvelopeSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema,
    timestamp: z.string(),
    meta: z.record(z.string(), z.unknown()).optional(),
  });

const BattleDetailSchema = z.object({
  id: z.string().min(1),
  challengerId: z.string().min(1),
  opponentId: z.string().min(1),
  status: z.enum([
    'WAITING_FOR_OPPONENT',
    'ACTIVE',
    'IN_PROGRESS',
    'COMPLETED',
    'FORFEITED',
    'EXPIRED',
    'CANCELLED',
  ]),
  category: z.string().min(1),
  challengerScore: z.number().finite(),
  opponentScore: z.number().finite(),
  winnerId: z.string().nullable(),
});

const CompareResponseSchema = z.object({
  partial: z.boolean(),
  warnings: z.array(
    z.object({
      scope: z.enum(['developer1', 'developer2', 'headToHead']),
      target: z.string(),
      message: z.string(),
    }),
  ),
  developer1: z
    .object({
      username: z.string().min(1),
      languages: z.array(z.string()),
    })
    .nullable(),
  developer2: z
    .object({
      username: z.string().min(1),
      languages: z.array(z.string()),
    })
    .nullable(),
  comparison: z.object({
    winner: z.string(),
    scoreDiff: z.number().nonnegative(),
    jaccardSimilarity: z.number().min(0).max(100),
    sharedLanguages: z.array(z.string()),
    headToHead: z.object({
      totalMatches: z.number().int().nonnegative(),
      dev1Wins: z.number().int().nonnegative(),
      dev2Wins: z.number().int().nonnegative(),
      draws: z.number().int().nonnegative(),
    }),
  }),
});

const PublicProfileSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  isOnline: z.boolean(),
  rating: z.number().finite(),
});

const LeaderboardEntrySchema = z.object({
  rank: z.number().int().positive(),
  userId: z.string().min(1),
  score: z.number().finite(),
  username: z.string().optional(),
});

describe('Core API response schema contracts', () => {
  it('validates enveloped battle detail response', () => {
    const schema = ApiEnvelopeSchema(BattleDetailSchema);
    const parsed = schema.safeParse({
      success: true,
      timestamp: '2026-12-20T00:00:00.000Z',
      data: {
        id: 'btl-101',
        challengerId: 'u1',
        opponentId: 'u2',
        status: 'COMPLETED',
        category: 'ALGORITHMS',
        challengerScore: 98.5,
        opponentScore: 84,
        winnerId: 'u1',
      },
    });
    expect(parsed.success).toBe(true);
  });

  it('detects missing or mistyped fields on battle detail response', () => {
    const parsed = BattleDetailSchema.safeParse({
      id: 'btl-101',
      challengerId: 'u1',
      // opponentId missing
      status: 'COMPLETED',
      category: 'ALGORITHMS',
      challengerScore: '98.5', // mistyped string instead of number
      opponentScore: 84,
      winnerId: null,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('opponentId');
      expect(paths).toContain('challengerScore');
    }
  });

  it('validates compare API partial-failure contract', () => {
    const parsed = CompareResponseSchema.safeParse({
      partial: true,
      warnings: [
        {
          scope: 'developer2',
          target: 'bob',
          message: 'Upstream timeout',
        },
      ],
      developer1: { username: 'alice', languages: ['TypeScript'] },
      developer2: null,
      comparison: {
        winner: 'alice',
        scoreDiff: 0,
        jaccardSimilarity: 0,
        sharedLanguages: [],
        headToHead: {
          totalMatches: 0,
          dev1Wins: 0,
          dev2Wins: 0,
          draws: 0,
        },
      },
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects mistyped public profile and leaderboard entries', () => {
    expect(
      PublicProfileSchema.safeParse({
        id: 'usr-1',
        username: 'alice',
        isOnline: 'yes', // wrong type
        rating: 1500,
      }).success,
    ).toBe(false);

    expect(
      LeaderboardEntrySchema.safeParse({
        rank: 0, // rank must be positive int
        userId: 'usr-1',
        score: 1200,
      }).success,
    ).toBe(false);

    expect(
      LeaderboardEntrySchema.safeParse({
        rank: 1,
        userId: 'usr-1',
        score: 1200,
        username: 'alice',
      }).success,
    ).toBe(true);
  });
});
