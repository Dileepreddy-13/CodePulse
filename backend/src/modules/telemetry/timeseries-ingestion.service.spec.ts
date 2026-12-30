import { TimeseriesIngestionService } from './timeseries-ingestion.service';

describe('TimeseriesIngestionService', () => {
  let service: TimeseriesIngestionService;

  beforeEach(() => {
    service = new TimeseriesIngestionService();
  });

  it('rejects non-array points and bounds memoryBuffer capacity', () => {
    expect(() => service.ingestPoints(null as unknown as never[])).toThrow();
    expect(service.ingestPoints([])).toBe(0);

    const largeBatch = Array.from({ length: TimeseriesIngestionService.MAX_BUFFER_POINTS + 100 }, (_, i) => ({
      timestamp: i,
    })) as never[];
    expect(service.ingestPoints(largeBatch)).toBe(TimeseriesIngestionService.MAX_BUFFER_POINTS + 100);
    expect(service.getMetrics().activeChunkCount).toBe(10);
  });
});
