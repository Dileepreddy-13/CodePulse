import {
  calculateAuthoritativeBattleScore,
  resolveAuthoritativeWinner,
} from './authoritative-scorer';

describe('calculateAuthoritativeBattleScore', () => {
  it('computes score purely from server-verified metrics and timestamps', () => {
    const result = calculateAuthoritativeBattleScore({
      passedTests: 10,
      totalTests: 10,
      startedAtMs: 1_000,
      submittedAtMs: 31_000,
      maxDurationMs: 60_000,
    });

    expect(result.score).toBe(90);
    expect(result.accuracyScore).toBe(80);
    expect(result.speedBonus).toBe(10);
    expect(result.elapsedMs).toBe(30_000);
    expect(result.tampered).toBe(false);
    expect(result.tamperFlags).toEqual([]);
  });

  it('ignores client-forged score, completionTimeMs, passedTests, and winnerId fields', () => {
    const result = calculateAuthoritativeBattleScore(
      {
        passedTests: 2,
        totalTests: 10,
        startedAtMs: 0,
        submittedAtMs: 60_000,
        maxDurationMs: 60_000,
      },
      {
        score: 100,
        completionTimeMs: 1,
        passedTests: 10,
        winnerId: 'attacker',
      },
    );

    expect(result.score).toBe(16);
    expect(result.passedTests).toBe(2);
    expect(result.elapsedMs).toBe(60_000);
    expect(result.tampered).toBe(true);
    expect(result.tamperFlags).toEqual([
      'ignored_client_field:score',
      'ignored_client_field:completionTimeMs',
      'ignored_client_field:passedTests',
      'ignored_client_field:winnerId',
    ]);
  });

  it('clamps forged/skewed timestamps and awards no speed bonus for zero passed tests', () => {
    const zeroPass = calculateAuthoritativeBattleScore({
      passedTests: 0,
      totalTests: 5,
      startedAtMs: 5_000,
      submittedAtMs: 1_000, // negative elapsed skew
      maxDurationMs: 60_000,
    });

    expect(zeroPass.elapsedMs).toBe(0);
    expect(zeroPass.score).toBe(0);
    expect(zeroPass.speedBonus).toBe(0);
  });

  it('breaks equal-score ties using lower server elapsed time', () => {
    const faster = calculateAuthoritativeBattleScore({
      passedTests: 8,
      totalTests: 10,
      startedAtMs: 0,
      submittedAtMs: 20_000,
      maxDurationMs: 60_000,
    });
    const slower = calculateAuthoritativeBattleScore({
      passedTests: 8,
      totalTests: 10,
      startedAtMs: 0,
      submittedAtMs: 25_000,
      maxDurationMs: 60_000,
    });

    expect(
      resolveAuthoritativeWinner('alice', faster, 'bob', slower),
    ).toBe('alice');
    expect(
      resolveAuthoritativeWinner('alice', faster, 'bob', faster),
    ).toBeNull();
  });
});
