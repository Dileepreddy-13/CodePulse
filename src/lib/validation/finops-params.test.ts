import { describe, expect, it } from 'vitest';
import { validateFinOpsParams } from './finops-params';

describe('validateFinOpsParams (#8477)', () => {
  it('accepts valid currency/month/year and rejects invalid values with 400', () => {
    expect(validateFinOpsParams({ currency: 'usd', month: 12, year: 2026 }).statusCode).toBe(200);
    expect(validateFinOpsParams({ currency: 'DOGE', month: 12, year: 2026 }).statusCode).toBe(400);
    expect(validateFinOpsParams({ currency: 'USD', month: 13, year: 2026 }).statusCode).toBe(400);
    expect(validateFinOpsParams({ currency: 'USD', month: 5, year: 1999 }).statusCode).toBe(400);
  });
});
