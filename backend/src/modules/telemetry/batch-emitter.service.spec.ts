import { BatchEmitterService } from './batch-emitter.service';

describe('BatchEmitterService', () => {
  let service: BatchEmitterService;

  beforeEach(() => {
    service = new BatchEmitterService();
  });

  it('rejects non-function sinks and invalid batch metrics without poisoning stats', async () => {
    expect(() => service.registerSink(null as unknown as () => void)).toThrow();
    await expect(
      service.emitBatch({
        batchId: 'b1',
        items: [],
        count: -1,
        createdAt: 1,
        flushedAt: 2,
        durationMs: 1,
        flushReason: 'MANUAL_FLUSH',
        throughputMultiplier: 1,
        estimatedWireBytes: 32,
      }),
    ).rejects.toThrow();
    await expect(
      service.emitBatch({
        batchId: 'b2',
        items: [],
        count: 1,
        createdAt: 1,
        flushedAt: 2,
        durationMs: 1,
        flushReason: 'MANUAL_FLUSH',
        throughputMultiplier: Number.NaN,
        estimatedWireBytes: 32,
      }),
    ).rejects.toThrow();

    expect(service.getStats().totalBatchesEmitted).toBe(0);
  });
});
