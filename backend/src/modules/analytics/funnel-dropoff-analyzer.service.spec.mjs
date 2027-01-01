import assert from 'node:assert/strict';
import test from 'node:test';
import { FunnelDropoffAnalyzerService } from './funnel-dropoff-analyzer.service.ts';

test('FunnelDropoffAnalyzerService validates steps and user recordings', () => {
  assert.throws(() => new FunnelDropoffAnalyzerService([]), /non-empty array/);
  assert.throws(() => new FunnelDropoffAnalyzerService(['signup', '']), /unique non-empty/);
  assert.throws(() => new FunnelDropoffAnalyzerService(['signup', 'signup']), /unique non-empty/);

  const funnel = new FunnelDropoffAnalyzerService(['visit', 'signup', 'submit']);
  assert.throws(() => funnel.recordStep('', 'visit'), /userId/);
  assert.throws(() => funnel.recordStep('u1', 'unknown'), /Unknown funnel step/);

  funnel.recordStep('u1', 'visit');
  funnel.recordStep('u1', 'signup');
  funnel.recordStep('u2', 'visit');

  assert.deepEqual(funnel.evaluateFunnel(), [
    { step: 'visit', users: 2, conversionFromPrevPct: 100 },
    { step: 'signup', users: 1, conversionFromPrevPct: 50 },
    { step: 'submit', users: 0, conversionFromPrevPct: 0 },
  ]);
});
