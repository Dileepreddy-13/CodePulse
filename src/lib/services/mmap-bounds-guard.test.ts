import { describe, expect, it, vi } from 'vitest';
import {
  createSafeMmapHandle,
  MmapBoundsError,
  withSafeMmapHandle,
} from './mmap-bounds-guard';

describe('Mmap Bounds Guard (#8553)', () => {
  it('reads valid slices and blocks out-of-bounds or negative offsets', () => {
    const handle = createSafeMmapHandle('asset-1', new Uint8Array([10, 20, 30, 40]));
    expect(Array.from(handle.read(1, 2))).toEqual([20, 30]);
    expect(() => handle.read(-1, 2)).toThrow(MmapBoundsError);
    expect(() => handle.read(3, 2)).toThrow(MmapBoundsError);
  });

  it('closes handles cleanly even when callback throws', async () => {
    const onClose = vi.fn();
    const handle = createSafeMmapHandle('asset-2', new Uint8Array([1, 2, 3]), onClose);

    await expect(
      withSafeMmapHandle(handle, () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(handle.closed).toBe(true);
    expect(onClose).toHaveBeenCalledWith('asset-2');
    expect(() => handle.read(0, 1)).toThrow('already closed');
  });
});
