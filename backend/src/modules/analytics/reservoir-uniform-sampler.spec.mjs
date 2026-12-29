import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ReservoirUniformSamplerService } from './reservoir-uniform-sampler.service.ts';

describe('ReservoirUniformSamplerService (ANALYTICS-ENG-18)', () => {
  it('caps reservoir at capacity and replaces deterministically on low random draw', () => {
    const sampler = new ReservoirUniformSamplerService(2);
    sampler.offer('a');
    sampler.offer('b');
    sampler.offer('c', 0.0); // idx=0 -> replaces 'a'
    assert.deepStrictEqual(sampler.sample(), ['c', 'b']);
  });
});
