import { describe, expect, it } from 'vitest';
import { CheckedRocksDbStore, verifyEntryChecksum, wrapWithChecksum } from './rocksdb-checksum';

describe('RocksDB Checksum Validation (#8535)', () => {
  it('validates intact entries and detects corrupted payloads', () => {
    const intact = wrapWithChecksum('k1', 'hello');
    expect(verifyEntryChecksum(intact)).toBe(true);
    expect(verifyEntryChecksum({ ...intact, value: 'tampered' })).toBe(false);
  });

  it('isolates corrupted entries without crashing reads', () => {
    const store = new CheckedRocksDbStore();
    store.put('good', 'value-ok');
    store.injectCorruptEntry({ key: 'bad', value: 'corrupted', checksum: '00'.repeat(32) });

    expect(store.get('good')).toBe('value-ok');
    expect(store.get('bad')).toBeNull();
    expect(store.getQuarantinedKeys()).toEqual(['bad']);
  });
});
