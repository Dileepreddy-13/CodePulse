/**
 * FinOps Admin API Currency & Period Validator (Issue #8477)
 */

export const SUPPORTED_FINOPS_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR'] as const;
export type FinOpsCurrency = (typeof SUPPORTED_FINOPS_CURRENCIES)[number];

export function validateFinOpsParams(raw: {
  currency?: string;
  month?: number | string;
  year?: number | string;
}): {
  valid: boolean;
  statusCode: 200 | 400;
  params?: { currency: FinOpsCurrency; month: number; year: number };
  error?: string;
} {
  const currency = (raw.currency ?? 'USD').trim().toUpperCase();
  if (!SUPPORTED_FINOPS_CURRENCIES.includes(currency as FinOpsCurrency)) {
    return { valid: false, statusCode: 400, error: `Unsupported currency "${currency}"` };
  }

  const month = Number(raw.month);
  const year = Number(raw.year);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { valid: false, statusCode: 400, error: 'Month must be an integer between 1 and 12' };
  }
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    return { valid: false, statusCode: 400, error: 'Year must be between 2020 and 2100' };
  }

  return {
    valid: true,
    statusCode: 200,
    params: { currency: currency as FinOpsCurrency, month, year },
  };
}
