import { describe, expect, it } from 'vitest';
import { CompactingCrdtDoc } from './crdt-compactor';

describe('CompactingCrdtDoc (#8543)', () => {
  it('compacts update history at the configured threshold and bounds memory', () => {
    const doc = new CompactingCrdtDoc(3);
    doc.applyUpdate({ key: 'code', value: 'v1', timestamp: 1, peerId: 'p1' });
    doc.applyUpdate({ key: 'code', value: 'v2', timestamp: 2, peerId: 'p1' });
    expect(doc.getHistoryLength()).toBe(2);

    doc.applyUpdate({ key: 'code', value: 'v3', timestamp: 3, peerId: 'p1' });
    expect(doc.getHistoryLength()).toBe(0);
    expect(doc.getSnapshot().version).toBe(1);
    expect(doc.getSnapshot().compactedUpdates).toBe(3);
    expect(doc.getValue('code')).toBe('v3');
  });

  it('preserves eventual consistency across peers regardless of merge order', () => {
    const peerA = new CompactingCrdtDoc(10);
    const peerB = new CompactingCrdtDoc(10);

    peerA.applyUpdate({ key: 'title', value: 'fromA', timestamp: 10, peerId: 'a' });
    peerB.applyUpdate({ key: 'title', value: 'fromB', timestamp: 10, peerId: 'b' });

    const snapA = peerA.compact();
    const snapB = peerB.compact();
    peerA.mergeSnapshot(snapB);
    peerB.mergeSnapshot(snapA);

    expect(peerA.getValue('title')).toBe('fromB');
    expect(peerB.getValue('title')).toBe('fromB');
  });
});
