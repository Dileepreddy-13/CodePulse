import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WarmVmPoolBalancerService } from './warm-vm-pool-balancer.service.ts';

describe('WarmVmPoolBalancerService (EXEC-SANDBOX-05)', () => {
  it('spawns below minIdle, drains above maxIdle, and respects maxTotal', () => {
    const balancer = new WarmVmPoolBalancerService(5, 10, 20);
    assert.deepStrictEqual(balancer.reconcile(2, 10), { action: 'SPAWN', count: 3 });
    assert.deepStrictEqual(balancer.reconcile(14, 2), { action: 'DRAIN', count: 4 });
    assert.deepStrictEqual(balancer.reconcile(6, 10), { action: 'HOLD', count: 0 });
  });
});
