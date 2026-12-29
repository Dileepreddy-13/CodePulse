import { FinopsEgressAnomalyDetectorService } from './finops-egress-anomaly-detector.service';

describe('FinopsEgressAnomalyDetectorService', () => {
  let service: FinopsEgressAnomalyDetectorService;

  beforeEach(() => {
    service = new FinopsEgressAnomalyDetectorService();
  });

  it('rejects NaN or negative egress, historicalAvgGb, and invalid multiplierThreshold', () => {
    expect(() => service.detectAnomaly({ tenantId: 't1', egressGb: Number.NaN, costEstimateUsd: 0 }, 5)).toThrow();
    expect(() => service.detectAnomaly({ tenantId: 't1', egressGb: 50, costEstimateUsd: 4 }, -1)).toThrow();
    expect(() => service.detectAnomaly({ tenantId: 't1', egressGb: 50, costEstimateUsd: 4 }, 5, 0)).toThrow();
  });

  it('flags egress spikes exceeding threshold and 10GB floor', () => {
    expect(service.detectAnomaly({ tenantId: 't1', egressGb: 40, costEstimateUsd: 3.2 }, 10, 3)).toEqual({
      isAnomaly: true,
      alertTriggered: true,
    });
  });
});
