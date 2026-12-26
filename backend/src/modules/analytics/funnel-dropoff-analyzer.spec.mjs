import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FunnelDropoffAnalyzerService } from './funnel-dropoff-analyzer.service.ts';

describe('FunnelDropoffAnalyzerService (ANALYTICS-ENG-03)', () => {
  it('computes strict sequential funnel conversion rates', () => {
    const funnel = new FunnelDropoffAnalyzerService(['signup', 'repo_link', 'first_pr']);
    funnel.recordStep('u1', 'signup');
    funnel.recordStep('u1', 'repo_link');
    funnel.recordStep('u1', 'first_pr');
    funnel.recordStep('u2', 'signup');
    funnel.recordStep('u2', 'first_pr'); // skipped repo_link

    const res = funnel.evaluateFunnel();
    assert.strictEqual(res[0].users, 2);
    assert.strictEqual(res[1].users, 1);
    assert.strictEqual(res[1].conversionFromPrevPct, 50);
    assert.strictEqual(res[2].users, 1);
  });
});
