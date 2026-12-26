import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StdoutRingTruncatorService } from './stdout-ring-truncator.service.ts';

describe('StdoutRingTruncatorService (EXEC-SANDBOX-02)', () => {
  it('truncates runaway output cleanly at maxBytes limit', () => {
    const cap = new StdoutRingTruncatorService(10);
    cap.append('hello ');
    cap.append('world-overflow');
    const res = cap.finalize();
    assert.strictEqual(res.truncated, true);
    assert.strictEqual(res.output, 'hello worl');
  });
});
