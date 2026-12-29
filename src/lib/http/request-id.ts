/**
 * Middleware x-request-id Propagation & Generation Helper (Issue #8473)
 */

import { randomUUID } from 'node:crypto';

export function resolveRequestId(
  incomingHeader: string | null | undefined,
  generateId: () => string = () => randomUUID(),
): string {
  const trimmed = incomingHeader?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : generateId();
}

export function attachRequestIdHeader(
  requestHeaders: Headers,
  responseHeaders: Headers,
): string {
  const requestId = resolveRequestId(requestHeaders.get('x-request-id'));
  responseHeaders.set('x-request-id', requestId);
  return requestId;
}
