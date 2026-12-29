/**
 * W3C traceparent Header Parsing & Propagation Helper (Issue #8519)
 */

import { randomBytes } from 'node:crypto';

const TRACEPARENT_RE = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;

export interface TraceContext {
  traceId: string;
  spanId: string;
  flags: string;
}

export function parseTraceparent(header?: string | null): TraceContext | null {
  if (!header) return null;
  const match = TRACEPARENT_RE.exec(header.trim());
  if (!match) return null;
  if (/^0+$/.test(match[1]) || /^0+$/.test(match[2])) return null;
  return {
    traceId: match[1].toLowerCase(),
    spanId: match[2].toLowerCase(),
    flags: match[3].toLowerCase(),
  };
}

export function formatTraceparent(ctx: TraceContext): string {
  return `00-${ctx.traceId}-${ctx.spanId}-${ctx.flags}`;
}

/**
 * Derives a child span inheriting the parent's `traceId` and `flags`, or starts
 * a new root trace when no valid parent header is provided.
 */
export function createChildTraceparent(parentHeader?: string | null): string {
  const parent = parseTraceparent(parentHeader);
  const traceId = parent?.traceId ?? randomBytes(16).toString('hex');
  const spanId = randomBytes(8).toString('hex');
  const flags = parent?.flags ?? '01';
  return formatTraceparent({ traceId, spanId, flags });
}

export function injectTraceparentHeader(
  headers: Record<string, string>,
  parentHeader?: string | null,
): Record<string, string> {
  return {
    ...headers,
    traceparent: createChildTraceparent(parentHeader),
  };
}
