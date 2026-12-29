import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ReciprocalRankFusionService } from './reciprocal-rank-fusion.service.ts';

describe('ReciprocalRankFusionService (SEARCH-IDX-06)', () => {
  it('boosts documents appearing near the top of both lexical and vector rankings', () => {
    const rrf = new ReciprocalRankFusionService();
    const fused = rrf.fuse([
      ['docA', 'docB', 'docC'],
      ['docB', 'docA', 'docD'],
    ]);
    assert.ok(fused[0].id === 'docA' || fused[0].id === 'docB');
    assert.ok(fused[0].score > fused[2].score);
  });
});
