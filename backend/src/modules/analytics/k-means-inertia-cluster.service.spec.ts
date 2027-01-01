import assert from 'node:assert/strict';
import test from 'node:test';
import { KMeansInertiaClusterService } from './k-means-inertia-cluster.service.ts';

test('KMeansInertiaClusterService validates inputs and clusters finite values', () => {
  const service = new KMeansInertiaClusterService();

  assert.deepEqual(service.cluster1D([], 2), []);
  assert.deepEqual(service.cluster1D(null as unknown as number[], 2), []);
  assert.deepEqual(service.cluster1D([1, 2, 10, 11], 2), [1.5, 10.5]);

  assert.throws(() => service.cluster1D([1, Number.NaN, 2], 2), /finite numbers/);
  assert.throws(() => service.cluster1D([1, Number.POSITIVE_INFINITY], 2), /finite numbers/);
  assert.throws(() => service.cluster1D([1, 2], 0), /k must be a positive integer/);
  assert.throws(() => service.cluster1D([1, 2], 1.5), /k must be a positive integer/);
  assert.throws(() => service.cluster1D([1, 2], 2, 0), /maxIter must be a positive integer/);
});
