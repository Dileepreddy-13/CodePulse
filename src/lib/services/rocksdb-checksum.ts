/**
 * RocksDB Entry Checksum Validation & Corruption Isolation (Issue #8535)
 */

import { createHash, timingSafeEqual } from 'node:crypto';

export interface ChecksummedEntry {
  key: string;
  value: string;
  checksum: string; // sha256 hex
}

export function computeEntryChecksum(key: string, value: string): string {
  return createHash('sha256')
    .update(`${key.length}:${key}:${value}`, 'utf8')
    .digest('hex');
}

export function wrapWithChecksum(key: string, value: string): ChecksummedEntry {
  return {
    key,
    value,
    checksum: computeEntryChecksum(key, value),
  };
}

export function verifyEntryChecksum(entry: ChecksummedEntry): boolean {
  try {
    const expected = Buffer.from(computeEntryChecksum(entry.key, entry.value), 'hex');
    const actual = Buffer.from(entry.checksum, 'hex');
    if (expected.length !== actual.length) return false;
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export class CheckedRocksDbStore {
  private readonly entries = new Map<string, ChecksummedEntry>();
  private readonly quarantinedKeys = new Set<string>();

  put(key: string, value: string): ChecksummedEntry {
    const wrapped = wrapWithChecksum(key, value);
    this.entries.set(key, wrapped);
    this.quarantinedKeys.delete(key);
    return { ...wrapped };
  }

  /**
   * Reads an entry safely. If corruption is detected, isolates the key into
   * `quarantinedKeys` and returns `null` without crashing the caller.
   */
  get(key: string): string | null {
    if (this.quarantinedKeys.has(key)) return null;
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (!verifyEntryChecksum(entry)) {
      this.quarantinedKeys.add(key);
      return null;
    }
    return entry.value;
  }

  injectCorruptEntry(entry: ChecksummedEntry): void {
    this.entries.set(entry.key, { ...entry });
  }

  getQuarantinedKeys(): string[] {
    return Array.from(this.quarantinedKeys);
  }
}
