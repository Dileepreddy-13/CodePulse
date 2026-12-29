/**
 * ETag & HTTP 304 Conditional GET Helper (Issue #8520)
 */

import { createHash } from 'node:crypto';

export function computeWeakEtag(payload: unknown): string {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const digest = createHash('sha256').update(serialized, 'utf8').digest('base64url').slice(0, 22);
  return `W/"${digest}"`;
}

export function isIfNoneMatchSatisfied(
  ifNoneMatch: string | null | undefined,
  currentEtag: string,
): boolean {
  if (!ifNoneMatch) return false;
  const candidates = ifNoneMatch.split(',').map((s) => s.trim());
  if (candidates.includes('*')) return true;
  const normalize = (tag: string) => tag.replace(/^W\//, '');
  const target = normalize(currentEtag);
  return candidates.some((c) => normalize(c) === target);
}

export function buildConditionalGetResult<T>(
  payload: T,
  ifNoneMatch?: string | null,
): { status: 200 | 304; etag: string; body: T | null; headers: Record<string, string> } {
  const etag = computeWeakEtag(payload);
  if (isIfNoneMatchSatisfied(ifNoneMatch, etag)) {
    return {
      status: 304,
      etag,
      body: null,
      headers: { ETag: etag },
    };
  }
  return {
    status: 200,
    etag,
    body: payload,
    headers: { ETag: etag },
  };
}
