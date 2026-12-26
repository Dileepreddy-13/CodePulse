/**
 * Incremental Cache Delta Compactor [CACHE-SYS-18]
 * Compacts base key-value maps with ordered mutation deltas into clean snapshots.
 */
export type CacheDeltaOp<V> = { type: 'SET'; key: string; value: V } | { type: 'DEL'; key: string };

export class DeltaSnapshotCompactorService<V = unknown> {
  public compact(base: Record<string, V>, deltas: ReadonlyArray<CacheDeltaOp<V>>): Record<string, V> {
    const next: Record<string, V> = { ...base };
    for (const op of deltas) {
      if (op.type === 'SET') next[op.key] = op.value;
      else delete next[op.key];
    }
    return next;
  }
}
