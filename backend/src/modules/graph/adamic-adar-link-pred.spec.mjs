import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AdamicAdarLinkPredService } from './adamic-adar-link-pred.service.ts';

describe('AdamicAdarLinkPredService (GRAPH-ENG-06)', () => {
  it('scores shared rare neighbors higher than high-degree hubs', () => {
    const pred = new AdamicAdarLinkPredService();
    const adj = {
      u: ['rare', 'hub'],
      v: ['rare'],
      x: ['hub'],
      y: ['hub'],
      rare: ['u', 'v'],
      hub: ['u', 'x', 'y', 'z'],
      z: ['hub'],
    };
    assert.ok(pred.score(adj, 'u', 'v') > pred.score(adj, 'u', 'x'));
  });
});
