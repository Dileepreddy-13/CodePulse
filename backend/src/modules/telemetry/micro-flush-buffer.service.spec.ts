import { MicroFlushBufferService } from './micro-flush-buffer.service';

describe('MicroFlushBufferService', () => {
  it('rejects invalid constructor bounds and non-array enqueueMany inputs', () => {
    expect(() => new MicroFlushBufferService(undefined, { maxBatchSize: 0 })).toThrow();
    expect(() => new MicroFlushBufferService(undefined, { maxLingerMs: Number.NaN })).toThrow();
    expect(() => new MicroFlushBufferService(undefined, { maxBufferSize: -1 })).toThrow();

    const buf = new MicroFlushBufferService();
    expect(() => buf.enqueueMany(null as unknown as never[])).toThrow('payloads must be an array');
  });
});
