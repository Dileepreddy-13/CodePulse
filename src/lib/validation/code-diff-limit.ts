/**
 * Code Diff Max Payload Size Guard (Issue #8482)
 */

export const DEFAULT_MAX_DIFF_BYTES = 256 * 1024; // 256 KB

export function validateCodeDiffPayloadSize(
  payload: string,
  maxBytes: number = DEFAULT_MAX_DIFF_BYTES,
): { allowed: boolean; statusCode: 200 | 413; byteLength: number; error?: string } {
  const byteLength = Buffer.byteLength(payload ?? '', 'utf8');
  if (byteLength > maxBytes) {
    return {
      allowed: false,
      statusCode: 413,
      byteLength,
      error: `Code diff payload (${byteLength} bytes) exceeds limit (${maxBytes} bytes)`,
    };
  }
  return { allowed: true, statusCode: 200, byteLength };
}
