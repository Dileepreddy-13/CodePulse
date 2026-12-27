/**
 * Memory-Mapped Asset Bounds Checking & Safe Handle Cleanup (Issue #8553)
 */

export class MmapBoundsError extends RangeError {
  constructor(offset: number, length: number, totalSize: number) {
    super(
      `Mmap read out of bounds: offset=${offset}, length=${length}, totalSize=${totalSize}`,
    );
    this.name = 'MmapBoundsError';
  }
}

export interface MmapHandle {
  id: string;
  size: number;
  closed: boolean;
  read(offset: number, length: number): Uint8Array;
  close(): void;
}

export function createSafeMmapHandle(
  id: string,
  buffer: Uint8Array,
  onClose?: (id: string) => void,
): MmapHandle {
  let closed = false;
  return {
    id,
    size: buffer.byteLength,
    get closed() {
      return closed;
    },
    read(offset: number, length: number): Uint8Array {
      if (closed) {
        throw new Error(`Mmap handle "${id}" is already closed`);
      }
      if (
        !Number.isInteger(offset) ||
        !Number.isInteger(length) ||
        offset < 0 ||
        length < 0 ||
        offset + length > buffer.byteLength
      ) {
        throw new MmapBoundsError(offset, length, buffer.byteLength);
      }
      return buffer.subarray(offset, offset + length);
    },
    close(): void {
      if (!closed) {
        closed = true;
        onClose?.(id);
      }
    },
  };
}

/**
 * Executes a callback with an mmap handle and guarantees `close()` runs on both
 * success and exception paths.
 */
export async function withSafeMmapHandle<T>(
  handle: MmapHandle,
  fn: (h: MmapHandle) => Promise<T> | T,
): Promise<T> {
  try {
    return await fn(handle);
  } finally {
    handle.close();
  }
}
