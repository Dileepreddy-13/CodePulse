/**
 * Shared X-API-Version Response Header Helper (Issue #8508)
 */

export const API_CONTRACT_VERSION = 'v1';

export function withApiVersionHeader(
  headers: Record<string, string> = {},
  version: string = API_CONTRACT_VERSION,
): Record<string, string> {
  return {
    ...headers,
    'X-API-Version': version,
  };
}
