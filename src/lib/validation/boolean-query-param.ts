/**
 * Strict Boolean Query Parameter Parser (Issue #8502)
 */

export class InvalidBooleanParamError extends Error {
  public readonly statusCode = 400;
  constructor(name: string, value: unknown) {
    super(`Invalid boolean query param "${name}": "${String(value)}". Expected true, false, 1, or 0.`);
    this.name = 'InvalidBooleanParamError';
  }
}

export function parseStrictBooleanQueryParam(
  name: string,
  raw: string | boolean | null | undefined,
  defaultValue?: boolean,
): boolean | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return defaultValue;
  }
  if (typeof raw === 'boolean') return raw;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  throw new InvalidBooleanParamError(name, raw);
}
