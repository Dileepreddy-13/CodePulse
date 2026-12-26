import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PrefixNamespacePurgerService } from './prefix-namespace-purger.service.ts';

describe('PrefixNamespacePurgerService (CACHE-SYS-14)', () => {
  it('purges only keys belonging to the targeted tenant namespace', () => {
    const svc = new PrefixNamespacePurgerService();
    svc.set('org1', 'a', 1);
    svc.set('org1', 'b', 2);
    svc.set('org2', 'a', 3);

    assert.strictEqual(svc.purgeNamespace('org1'), 2);
    assert.strictEqual(svc.get('org1', 'a'), undefined);
    assert.strictEqual(svc.get('org2', 'a'), 3);
  });
});
