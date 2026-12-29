import { DisruptorRingBuffer } from './disruptor-ring-buffer';
import { BattlesGateway } from '../../modules/battles/battles.gateway';
import { BattlesService } from '../../modules/battles/battles.service';

describe('DisruptorRingBuffer, BattlesGateway & BattlesService (#530)', () => {
  it('supports BusySpin, Yielding, and Sleeping wait strategies with power-of-two capacity', () => {
    const busy = new DisruptorRingBuffer(1000, 'BusySpin');
    const yielding = new DisruptorRingBuffer(1000, 'Yielding');
    const sleeping = new DisruptorRingBuffer(1000, 'Sleeping', 1);

    expect(busy.capacity).toBe(1024);
    expect(yielding.capacity).toBe(1024);
    expect(sleeping.capacity).toBe(1024);

    const seq = busy.tryPublishPrimitive(1, 1, 65, 1_700_000_000);
    expect(seq).toBe(0);
    const drained = busy.drainBatch(10);
    expect(drained).toHaveLength(1);
    expect(drained[0].payloadValue).toBe(65);
  });

  it('ingests 100,000 events with zero drops, dispatches batches to BattlesService, and achieves >=80% IOPS reduction', async () => {
    const totalEvents = 100_000;
    const service = new BattlesService({ writeBatch: () => {} });
    const gateway = new BattlesGateway(131_072, 'Yielding', {
      dispatchBatch: async (roomId, slots) => {
        await service.persistEventBatch(roomId, slots);
      },
    });

    let sequenceMismatchCount = 0;
    const startMs = performance.now();
    for (let i = 0; i < totalEvents; i++) {
      const seq = gateway.ingestFrame({
        roomId: `arena-${i % 8}`,
        eventType: 'key_down',
        keyCode: 65 + (i % 26),
        timestampUs: 10_000_000 + i * 10,
      });
      if (seq !== i) {
        sequenceMismatchCount += 1;
      }
    }

    let drainedCount = 0;
    while (drainedCount < totalEvents) {
      const n = await gateway.flushToWorkerPool(1000);
      if (n === 0) break;
      drainedCount += n;
    }
    const elapsedMs = performance.now() - startMs;

    expect(sequenceMismatchCount).toBe(0);
    expect(drainedCount).toBe(totalEvents);
    expect(elapsedMs).toBeLessThan(2000);

    const stats = service.getPersistenceStats();
    expect(stats.totalEventsIngested).toBe(totalEvents);
    expect(stats.estimatedIopsReductionPercent).toBeGreaterThanOrEqual(80);
  });
});
