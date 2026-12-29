import { describe, expect, it, vi } from 'vitest';
import { CircuitOpenError, GitHubCircuitBreaker } from './github-circuit-breaker';

describe('GitHubCircuitBreaker (#8528)', () => {
  it('trips OPEN after threshold failures, serves cached fallback, and recovers via HALF_OPEN', async () => {
    const cb = new GitHubCircuitBreaker<string>({
      failureThreshold: 2,
      resetTimeoutMs: 1_000,
    });

    await expect(cb.execute(async () => 'cached-data', { nowMs: 100 })).resolves.toEqual({
      value: 'cached-data',
      fromFallback: false,
    });

    const failing = vi.fn().mockRejectedValue(new Error('503'));
    await expect(cb.execute(failing, { nowMs: 200 })).rejects.toThrow('503');
    await expect(cb.execute(failing, { nowMs: 300 })).rejects.toThrow('503');
    expect(cb.getState(400)).toBe('OPEN');

    await expect(cb.execute(failing, { nowMs: 500 })).rejects.toThrow(CircuitOpenError);
    await expect(
      cb.execute(failing, { fallbackToCache: true, nowMs: 500 }),
    ).resolves.toEqual({ value: 'cached-data', fromFallback: true });

    expect(cb.getState(1_400)).toBe('HALF_OPEN');
    await expect(cb.execute(async () => 'recovered', { nowMs: 1_400 })).resolves.toEqual({
      value: 'recovered',
      fromFallback: false,
    });
    expect(cb.getState(1_500)).toBe('CLOSED');
  });
});
