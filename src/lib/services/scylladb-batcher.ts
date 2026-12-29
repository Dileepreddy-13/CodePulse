/**
 * ScyllaDB Telemetry Bounded Batching & Backpressure Buffer (Issue #8534)
 */

export interface ScyllaBufferOptions<T> {
  maxQueueSize: number;
  batchSize: number;
  onFlush: (batch: T[]) => Promise<void> | void;
}

export interface ScyllaBufferStats {
  queued: number;
  flushedBatches: number;
  flushedItems: number;
  droppedItems: number;
}

export class BoundedTelemetryBatcher<T> {
  private readonly queue: T[] = [];
  private flushedBatches = 0;
  private flushedItems = 0;
  private droppedItems = 0;
  private readonly maxQueueSize: number;
  private readonly batchSize: number;
  private readonly onFlush: (batch: T[]) => Promise<void> | void;

  constructor(options: ScyllaBufferOptions<T>) {
    this.maxQueueSize = Math.max(1, Math.floor(options.maxQueueSize));
    this.batchSize = Math.max(1, Math.floor(options.batchSize));
    this.onFlush = options.onFlush;
  }

  async enqueue(item: T): Promise<void> {
    if (this.queue.length >= this.maxQueueSize) {
      this.queue.shift(); // Shed oldest metric under backpressure
      this.droppedItems += 1;
    }
    this.queue.push(item);

    if (this.queue.length >= this.batchSize) {
      await this.flush();
    }
  }

  async flush(): Promise<number> {
    if (this.queue.length === 0) return 0;
    const batch = this.queue.splice(0, this.batchSize);
    await this.onFlush(batch);
    this.flushedBatches += 1;
    this.flushedItems += batch.length;
    return batch.length;
  }

  getStats(): ScyllaBufferStats {
    return {
      queued: this.queue.length,
      flushedBatches: this.flushedBatches,
      flushedItems: this.flushedItems,
      droppedItems: this.droppedItems,
    };
  }
}
