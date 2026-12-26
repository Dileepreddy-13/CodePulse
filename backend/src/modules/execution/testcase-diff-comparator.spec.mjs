import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TestcaseDiffComparatorService } from './testcase-diff-comparator.service.ts';

describe('TestcaseDiffComparatorService (EXEC-SANDBOX-04)', () => {
  it('ignores CRLF and trailing whitespace differences while catching content mismatches', () => {
    const cmp = new TestcaseDiffComparatorService();
    assert.strictEqual(cmp.matches('1 2 3  \r\n4 5\r\n\n', '1 2 3\n4 5'), true);
    assert.strictEqual(cmp.matches('1 2 4', '1 2 3'), false);
  });
});
