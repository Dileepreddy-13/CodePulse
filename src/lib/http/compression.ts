import { brotliCompressSync, gzipSync } from 'node:zlib';

export const DEFAULT_COMPRESSION_THRESHOLD_BYTES = 1024;
export type SupportedEncoding = 'br' | 'gzip' | null;

/**
 * Selects the best supported compression encoding from an `Accept-Encoding` header.
 * Prefers Brotli (`br`) over `gzip` when both are accepted.
 */
export function negotiateEncoding(
  acceptEncoding?: string | null,
): SupportedEncoding {
  if (!acceptEncoding) return null;
  const tokens = acceptEncoding
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  let supportsBr = false;
  let supportsGzip = false;

  for (const token of tokens) {
    const [name, ...params] = token.split(';').map((s) => s.trim());
    const qParam = params.find((p) => p.startsWith('q='));
    if (qParam) {
      const q = Number(qParam.slice(2));
      if (!Number.isFinite(q) || q <= 0) continue;
    }
    if (name === 'br') supportsBr = true;
    if (name === 'gzip') supportsGzip = true;
  }

  if (supportsBr) return 'br';
  if (supportsGzip) return 'gzip';
  return null;
}

/**
 * Appends `Accept-Encoding` to an existing `Vary` header value without duplicating tokens.
 */
export function mergeVaryAcceptEncoding(existing?: string | null): string {
  if (!existing || !existing.trim()) return 'Accept-Encoding';
  const tokens = existing
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.some((t) => t.toLowerCase() === 'accept-encoding')) {
    return tokens.join(', ');
  }
  return [...tokens, 'Accept-Encoding'].join(', ');
}

export interface CompressResponseOptions {
  body: string | Uint8Array;
  contentType?: string | null;
  acceptEncoding?: string | null;
  existingContentEncoding?: string | null;
  existingVary?: string | null;
  thresholdBytes?: number;
}

export interface CompressedPayloadResult {
  body: Uint8Array;
  compressed: boolean;
  encoding: SupportedEncoding;
  headers: Record<string, string>;
}

/**
 * Conditionally compresses API payloads (>1KB by default) using negotiated `br`/`gzip`.
 * Always skips SSE (`text/event-stream`), already-encoded payloads, and small responses,
 * while setting an accurate `Vary: Accept-Encoding` header.
 */
export function compressApiPayload(
  options: CompressResponseOptions,
): CompressedPayloadResult {
  const threshold = options.thresholdBytes ?? DEFAULT_COMPRESSION_THRESHOLD_BYTES;
  const rawBuffer =
    typeof options.body === 'string'
      ? Buffer.from(options.body, 'utf8')
      : Buffer.from(options.body);

  const headers: Record<string, string> = {
    Vary: mergeVaryAcceptEncoding(options.existingVary),
  };

  const contentType = (options.contentType ?? '').toLowerCase();
  const isEventStream = contentType.includes('text/event-stream');
  const alreadyEncoded = Boolean(options.existingContentEncoding?.trim());
  const tooSmall = rawBuffer.byteLength <= threshold;

  if (isEventStream || alreadyEncoded || tooSmall) {
    return { body: rawBuffer, compressed: false, encoding: null, headers };
  }

  const encoding = negotiateEncoding(options.acceptEncoding);
  if (!encoding) {
    return { body: rawBuffer, compressed: false, encoding: null, headers };
  }

  const compressedBuf =
    encoding === 'br' ? brotliCompressSync(rawBuffer) : gzipSync(rawBuffer);

  headers['Content-Encoding'] = encoding;
  headers['Content-Length'] = String(compressedBuf.byteLength);

  return {
    body: compressedBuf,
    compressed: true,
    encoding,
    headers,
  };
}
