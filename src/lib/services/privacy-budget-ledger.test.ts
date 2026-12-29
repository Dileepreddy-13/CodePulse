import { describe, expect, it } from 'vitest';
import {
  PrivacyBudgetExhaustedError,
  PrivacyBudgetLedger,
} from './privacy-budget-ledger';

describe('PrivacyBudgetLedger (#8536)', () => {
  it('tracks epsilon consumption and rejects queries exceeding remaining budget', () => {
    const ledger = new PrivacyBudgetLedger(1.0);
    expect(ledger.consume('dataset-a', 0.4, 'q1')).toEqual({ spent: 0.4, remaining: 0.6 });
    expect(ledger.consume('dataset-a', 0.5, 'q2')).toEqual({ spent: 0.9, remaining: 0.1 });
    expect(() => ledger.consume('dataset-a', 0.2, 'q3')).toThrow(PrivacyBudgetExhaustedError);
    expect(ledger.getSpent('dataset-a')).toBe(0.9);
    expect(ledger.getHistory('dataset-a')).toHaveLength(2);
  });

  it('isolates budgets per subject and supports reset', () => {
    const ledger = new PrivacyBudgetLedger(0.5);
    ledger.consume('s1', 0.5, 'q1');
    expect(ledger.getRemaining('s2')).toBe(0.5);
    ledger.reset('s1');
    expect(ledger.getRemaining('s1')).toBe(0.5);
  });
});
