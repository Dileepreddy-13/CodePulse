import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ExitCodeClassifierService } from './exit-code-classifier.service.ts';

describe('ExitCodeClassifierService (EXEC-SANDBOX-07)', () => {
  it('maps timeouts, OOM kills, and segfaults to judge verdicts', () => {
    const clf = new ExitCodeClassifierService();
    assert.strictEqual(clf.classify(0, false, false), 'OK');
    assert.strictEqual(clf.classify(143, true, false), 'TLE');
    assert.strictEqual(clf.classify(137, false, true), 'MLE');
    assert.strictEqual(clf.classify(139, false, false), 'SIGSEGV');
    assert.strictEqual(clf.classify(1, false, false), 'RUNTIME_ERROR');
  });
});
