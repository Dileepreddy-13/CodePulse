import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BloomCacheAdmissionService } from './bloom-cache-admission.service.ts';

describe('BloomCacheAdmissionService (CACHE-SYS-08)', () => {
  it('rejects one-hit scans and admits keys on second access', () => {
    const filter = new BloomCacheAdmissionService();
    assert.strictEqual(filter.recordAndAdmit('one-off', 'v1'), false);
    assert.strictEqual(filter.get('one-off'), undefined);
    assert.strictEqual(filter.recordAndAdmit('one-off', 'v1'), true);
    assert.strictEqual(filter.get('one-off'), 'v1');
  });
});
