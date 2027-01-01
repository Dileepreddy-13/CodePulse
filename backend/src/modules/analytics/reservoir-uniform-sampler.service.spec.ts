import assert from 'node:assert/strict';
import test from 'node:test';
import { ReservoirUniformSamplerService } from './reservoir-uniform-sampler.service.ts';

test('ReservoirUniformSamplerService validates capacity and randomUnit', () => {
  assert.throws(() => new ReservoirUniformSamplerService(0), /positive integer/);
  assert.throws(() => new ReservoirUniformSamplerService(1.5), /positive integer/);
  assert.throws(() => new ReservoirUniformSamplerService(Number.NaN), /positive integer/);

  const sampler = new ReservoirUniformSamplerService<string>(2);
  sampler.offer('a', 0.1);
  sampler.offer('b', 0.2);
  sampler.offer('c', 0.0);
  assert.deepEqual(sampler.sample(), ['c', 'b']);

  assert.throws(() => sampler.offer('d', -0.1), /randomUnit/);
  assert.throws(() => sampler.offer('d', 1), /randomUnit/);
  assert.throws(() => sampler.offer('d', Number.NaN), /randomUnit/);
});
