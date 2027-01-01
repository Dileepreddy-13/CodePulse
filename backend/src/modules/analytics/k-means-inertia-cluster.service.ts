/**
 * 1D K-Means Clustering Engine [ANALYTICS-ENG-20]
 * Partitions numeric telemetry observations into K centroids with convergence check.
 */
export class KMeansInertiaClusterService {
  public cluster1D(values: ReadonlyArray<number>, k: number, maxIter = 20): number[] {
    if (!Number.isInteger(k) || k < 1) {
      throw new Error('k must be a positive integer');
    }
    if (!Number.isInteger(maxIter) || maxIter < 1) {
      throw new Error('maxIter must be a positive integer');
    }
    if (!Array.isArray(values) || values.length === 0) return [];
    if (values.some((v) => !Number.isFinite(v))) {
      throw new Error('values must contain only finite numbers');
    }
    const sorted = [...values].sort((a, b) => a - b);
    const actualK = Math.min(k, sorted.length);
    const centroids = Array.from({ length: actualK }, (_, i) =>
      sorted[Math.floor((i * (sorted.length - 1)) / Math.max(1, actualK - 1))],
    );

    for (let iter = 0; iter < maxIter; iter++) {
      const groups: number[][] = Array.from({ length: actualK }, () => []);
      for (const v of sorted) {
        let bestIdx = 0;
        let bestDist = Math.abs(v - centroids[0]);
        for (let c = 1; c < actualK; c++) {
          const d = Math.abs(v - centroids[c]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = c;
          }
        }
        groups[bestIdx].push(v);
      }

      let moved = false;
      for (let c = 0; c < actualK; c++) {
        if (groups[c].length === 0) continue;
        const mean = groups[c].reduce((a, b) => a + b, 0) / groups[c].length;
        if (Math.abs(mean - centroids[c]) > 1e-6) moved = true;
        centroids[c] = mean;
      }
      if (!moved) break;
    }
    return [...centroids].sort((a, b) => a - b);
  }
}
