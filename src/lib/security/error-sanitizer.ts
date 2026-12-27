/**
 * Safe API Error Message Sanitizer for Error Boundaries (Issue #8500)
 */

const STACK_OR_PATH_RE = /(?:\bat\s+[^\n]+|[A-Za-z]:\\[^\s]+|\/(?:Users|home|var|app)\/[^\s]+)/i;
export const SAFE_GENERIC_ERROR_MESSAGE =
  'An unexpected error occurred. Please try again shortly.';

export function sanitizeBoundaryErrorMessage(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : '';

  const trimmed = raw.trim();
  if (!trimmed || STACK_OR_PATH_RE.test(trimmed)) {
    return SAFE_GENERIC_ERROR_MESSAGE;
  }

  return trimmed.slice(0, 200);
}
