import assert from 'node:assert/strict';
import test from 'node:test';
import { Pareto8020ClassifierService } from './pareto-80-20-classifier.service.ts';

test('Pareto8020ClassifierService validates items and classifies A/B/C tiers', () => {
  const service = new Pareto8020ClassifierService();

  assert.deepEqual(service.classify([]), {});
  assert.deepEqual(service.classify(null as unknown as Array<{ id: string; value: number }>), {});
  assert.deepEqual(
    service.classify([
      { id: 'x', value: 80 },
      { id: 'y', value: 15 },
      { id: 'z', value: 5 },
    ]),
    { x: 'A', y: 'B', z: 'C' },
  );
  assert.deepEqual(service.classify([{ id: 'neg', value: -5 }]), { neg: 'C' });

  assert.throws(() => service.classify([{ id: 'x', value: Number.NaN }]), /finite numbers/);
  assert.throws(() => service.classify([{ id: 'x', value: Number.POSITIVE_INFINITY }]), /finite numbers/);
  assert.throws(() => service.classify([{ id: '', value: 10 }]), /non-empty id/);
});
