/**
 * Differential Privacy Epsilon Budget Ledger (Issue #8536)
 */

export class PrivacyBudgetExhaustedError extends Error {
  constructor(
    public readonly subjectId: string,
    public readonly requested: number,
    public readonly remaining: number,
  ) {
    super(
      `Privacy budget exhausted for "${subjectId}": requested epsilon=${requested}, remaining=${remaining}`,
    );
    this.name = 'PrivacyBudgetExhaustedError';
  }
}

export interface PrivacySpendRecord {
  queryId: string;
  epsilon: number;
  timestamp: string;
}

export class PrivacyBudgetLedger {
  private readonly spentBySubject = new Map<string, number>();
  private readonly historyBySubject = new Map<string, PrivacySpendRecord[]>();

  constructor(private readonly maxEpsilonPerSubject: number = 1.0) {
    if (!Number.isFinite(maxEpsilonPerSubject) || maxEpsilonPerSubject <= 0) {
      throw new RangeError('maxEpsilonPerSubject must be a positive number');
    }
  }

  getSpent(subjectId: string): number {
    return Number((this.spentBySubject.get(subjectId) ?? 0).toFixed(6));
  }

  getRemaining(subjectId: string): number {
    return Number(Math.max(0, this.maxEpsilonPerSubject - this.getSpent(subjectId)).toFixed(6));
  }

  consume(subjectId: string, epsilon: number, queryId: string): {
    spent: number;
    remaining: number;
  } {
    if (!Number.isFinite(epsilon) || epsilon <= 0) {
      throw new RangeError(`epsilon must be positive, received ${epsilon}`);
    }
    const remaining = this.getRemaining(subjectId);
    if (epsilon > remaining + 1e-9) {
      throw new PrivacyBudgetExhaustedError(subjectId, epsilon, remaining);
    }

    const nextSpent = Number((this.getSpent(subjectId) + epsilon).toFixed(6));
    this.spentBySubject.set(subjectId, nextSpent);

    const history = this.historyBySubject.get(subjectId) ?? [];
    history.push({ queryId, epsilon, timestamp: new Date().toISOString() });
    this.historyBySubject.set(subjectId, history);

    return { spent: nextSpent, remaining: this.getRemaining(subjectId) };
  }

  getHistory(subjectId: string): PrivacySpendRecord[] {
    return (this.historyBySubject.get(subjectId) ?? []).map((r) => ({ ...r }));
  }

  reset(subjectId: string): void {
    this.spentBySubject.delete(subjectId);
    this.historyBySubject.delete(subjectId);
  }
}
