import { describe, expect, it, vi } from 'vitest';
import { BoundedTelemetryBatcher } from './scylladb-batcher';

describe('BoundedTelemetryBatcher (#8534)', () => {
  it('flushes automatically when batchSize is reached', async () => {
    const flushed: number[][] = [];
    const batcher = new BoundedTelemetryBatcher<number>({
      maxQueueSize: 10,
      batchSize: 2,
      onFlush: (b) => {
        flushed.push(b);
      },
    });

    await batcher.enqueue(1);
    expect(flushed).toHaveLength(0);
    await batcher.enqueue(2);
    expect(flushed).toEqual([[1, 2]]);
    expect(batcher.getStats().flushedItems).toBe(2);
  });

  it('sheds oldest metrics and increments droppedItems when queue is full', async () => {
    const onFlush = vi.fn();
    const batcher = new BoundedTelemetryBatcher<string>({
      maxQueueSize: 2,
      batchSize: 5, // manual flush only
      onFlush,
    });

    await batcher.enqueue('old-1');
    await batcher.enqueue('keep-2');
    await batcher.enqueue('new-3');

    expect(batcher.getStats().droppedItems).toBe(1);
    await batcher.flush();
    expect(onFlush).toHaveBeenCalledWith(['keep-2', 'new-3']);
  });
});
