import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LcaBinaryLiftingService } from './lca-binary-lifting.service.ts';

describe('LcaBinaryLiftingService (GRAPH-ENG-16)', () => {
  it('finds lowest common ancestor across different tree depths', () => {
    const lca = new LcaBinaryLiftingService();
    lca.setParent('root', null);
    lca.setParent('backend', 'root');
    lca.setParent('frontend', 'root');
    lca.setParent('nestjs', 'backend');
    lca.setParent('prisma', 'backend');

    assert.strictEqual(lca.findLca('nestjs', 'prisma'), 'backend');
    assert.strictEqual(lca.findLca('nestjs', 'frontend'), 'root');
  });
});
