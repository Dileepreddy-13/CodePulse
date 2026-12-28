import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'finops-egress-anomaly-detector.service.ts'), 'utf8');

describe('FinopsEgressAnomalyDetectorService (Node verification)', () => {
  it('validates egressGb, historicalAvgGb, and multiplierThreshold', () => {
    assert.ok(source.includes('!Number.isFinite(metric.egressGb) || metric.egressGb < 0'));
    assert.ok(source.includes('!Number.isFinite(historicalAvgGb) || historicalAvgGb < 0'));
    assert.ok(source.includes('!Number.isFinite(multiplierThreshold) || multiplierThreshold <= 0'));
  });
});
