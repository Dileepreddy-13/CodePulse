import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KMeansInertiaClusterService } from './k-means-inertia-cluster.service.ts';

describe('KMeansInertiaClusterService (ANALYTICS-ENG-20)', () => {
  it('converges onto distinct cluster centroids', () => {
    const km = new KMeansInertiaClusterService();
    const centroids = km.cluster1D([2, 4, 6, 100, 102, 104], 2);
    assert.deepStrictEqual(centroids, [4, 102]);
  });
});
