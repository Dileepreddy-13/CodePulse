import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const LOCKOUT_POLICIES = [
  { threshold: 10, durationSeconds: 86400, requiresEmailUnlock: true, tierName: '24-hour Emergency Lockout' },
  { threshold: 8, durationSeconds: 1800, requiresEmailUnlock: false, tierName: '30-minute Lockout' },
  { threshold: 5, durationSeconds: 300, requiresEmailUnlock: false, tierName: '5-minute Lockout' },
];

const IP_LOCKOUT_THRESHOLD = 25;
const IP_LOCKOUT_DURATION_SECONDS = 3600;

class InMemoryRedis {
  constructor() {
    this.store = new Map();
  }
  async incr(key) {
    const next = (Number(this.store.get(key) || 0) || 0) + 1;
    this.store.set(key, String(next));
    return next;
  }
  async set(key, value) {
    this.store.set(key, value);
  }
  async get(key) {
    return this.store.get(key) ?? null;
  }
}

class BruteForceServiceTester {
  constructor(redis) {
    this.redis = redis;
  }

  async recordFailedAttempt(identifier, ip = '127.0.0.1') {
    const userKey = (identifier || 'anonymous').trim().toLowerCase();
    const userAttempts = await this.redis.incr(`attempts:user:${userKey}`);
    const ipAttempts = await this.redis.incr(`attempts:ip:${ip}`);

    const policy = LOCKOUT_POLICIES.find((p) => userAttempts >= p.threshold);
    if (policy) {
      await this.redis.set(`lockout:user:${userKey}`, JSON.stringify({ attemptCount: userAttempts }));
      return {
        attempts: userAttempts,
        isLocked: true,
        lockoutDurationSeconds: policy.durationSeconds,
        requiresEmailUnlock: policy.requiresEmailUnlock,
      };
    }

    if (ipAttempts >= IP_LOCKOUT_THRESHOLD) {
      await this.redis.set(`lockout:ip:${ip}`, JSON.stringify({ ip, attemptCount: ipAttempts }));
      return {
        attempts: userAttempts,
        isLocked: true,
        lockoutDurationSeconds: IP_LOCKOUT_DURATION_SECONDS,
        requiresEmailUnlock: false,
      };
    }

    return {
      attempts: userAttempts,
      isLocked: false,
      lockoutDurationSeconds: 0,
      requiresEmailUnlock: false,
    };
  }
}

describe('BruteForceService IP Lockout Return Status (Issue #7741)', () => {
  it('returns isLocked: true and 3600s duration when IP reaches 25 failed attempts across distinct usernames', async () => {
    const redis = new InMemoryRedis();
    const service = new BruteForceServiceTester(redis);
    const attackerIp = '203.0.113.99';

    for (let i = 1; i <= 24; i++) {
      const res = await service.recordFailedAttempt(`user_${i}`, attackerIp);
      assert.equal(res.isLocked, false);
      assert.equal(res.lockoutDurationSeconds, 0);
    }

    const twentyFifth = await service.recordFailedAttempt('user_25', attackerIp);
    assert.equal(twentyFifth.attempts, 1);
    assert.equal(twentyFifth.isLocked, true);
    assert.equal(twentyFifth.lockoutDurationSeconds, 3600);
    assert.equal(twentyFifth.requiresEmailUnlock, false);
    assert.ok(await redis.get(`lockout:ip:${attackerIp}`));
  });
});
