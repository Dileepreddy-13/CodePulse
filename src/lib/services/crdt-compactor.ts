/**
 * CRDT Snapshot Compaction & Bounded Update History (Issue #8543)
 *
 * Uses a Last-Write-Wins Element Map (LWW-Map) so snapshot compaction merges
 * historical updates into a bounded snapshot state while preserving eventual
 * consistency across concurrent peers.
 */

export interface CrdtUpdate {
  key: string;
  value: string;
  timestamp: number;
  peerId: string;
}

export interface CrdtSnapshot {
  version: number;
  state: Record<string, CrdtUpdate>;
  compactedUpdates: number;
}

export class CompactingCrdtDoc {
  private snapshot: Record<string, CrdtUpdate> = {};
  private history: CrdtUpdate[] = [];
  private version = 0;
  private compactedUpdates = 0;
  private readonly compactionThreshold: number;

  constructor(compactionThreshold = 50) {
    this.compactionThreshold = Math.max(1, Math.floor(compactionThreshold));
  }

  private static wins(candidate: CrdtUpdate, existing?: CrdtUpdate): boolean {
    if (!existing) return true;
    if (candidate.timestamp !== existing.timestamp) {
      return candidate.timestamp > existing.timestamp;
    }
    return candidate.peerId.localeCompare(existing.peerId) > 0;
  }

  applyUpdate(update: CrdtUpdate): void {
    this.history.push(update);
    const current = this.snapshot[update.key];
    if (CompactingCrdtDoc.wins(update, current)) {
      this.snapshot[update.key] = { ...update };
    }
    if (this.history.length >= this.compactionThreshold) {
      this.compact();
    }
  }

  compact(): CrdtSnapshot {
    this.compactedUpdates += this.history.length;
    this.history = [];
    this.version += 1;
    return this.getSnapshot();
  }

  mergeSnapshot(remote: CrdtSnapshot): void {
    for (const update of Object.values(remote.state)) {
      const current = this.snapshot[update.key];
      if (CompactingCrdtDoc.wins(update, current)) {
        this.snapshot[update.key] = { ...update };
      }
    }
  }

  getValue(key: string): string | undefined {
    return this.snapshot[key]?.value;
  }

  getHistoryLength(): number {
    return this.history.length;
  }

  getSnapshot(): CrdtSnapshot {
    const state: Record<string, CrdtUpdate> = {};
    for (const [k, v] of Object.entries(this.snapshot)) {
      state[k] = { ...v };
    }
    return {
      version: this.version,
      state,
      compactedUpdates: this.compactedUpdates,
    };
  }
}
