/**
 * Recursive & Circular-Safe PII JSON Redactor (Issue #8537)
 *
 * Sanitizes arbitrarily nested objects, arrays, and string values while safely
 * detecting circular references via a `WeakSet` and enforcing a max recursion depth.
 */

export const REDACTED_VALUE = '[REDACTED]';
export const CIRCULAR_MARKER = '[Circular]';
export const MAX_DEPTH_MARKER = '[MaxDepth]';

export const DEFAULT_SENSITIVE_KEYS: ReadonlyArray<string> = [
  'password',
  'passwd',
  'secret',
  'token',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'api_key',
  'apikey',
  'authorization',
  'cookie',
  'set-cookie',
  'email',
  'ssn',
  'creditcard',
  'credit_card',
  'private_key',
  'privatekey',
  'client_secret',
  'clientsecret',
];

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._\-~+/]+=*/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;

export interface RedactPiiOptions {
  sensitiveKeys?: ReadonlyArray<string>;
  maxDepth?: number;
  maskStrings?: boolean;
}

export interface RedactionReport {
  redacted: unknown;
  keysRedacted: number;
  stringsMasked: number;
  circularRefsHandled: number;
}

export function maskSensitivePatterns(text: string): { value: string; masked: boolean } {
  let out = text;
  let masked = false;

  if (BEARER_RE.test(out)) {
    out = out.replace(BEARER_RE, `Bearer ${REDACTED_VALUE}`);
    masked = true;
  }
  BEARER_RE.lastIndex = 0;

  if (JWT_RE.test(out)) {
    out = out.replace(JWT_RE, REDACTED_VALUE);
    masked = true;
  }
  JWT_RE.lastIndex = 0;

  if (EMAIL_RE.test(out)) {
    out = out.replace(EMAIL_RE, REDACTED_VALUE);
    masked = true;
  }
  EMAIL_RE.lastIndex = 0;

  return { value: out, masked };
}

/**
 * Recursively redacts PII from nested JSON structures without mutating input
 * or crashing on circular references.
 */
export function redactPiiJson(
  input: unknown,
  options: RedactPiiOptions = {},
): RedactionReport {
  const keySet = new Set(
    (options.sensitiveKeys ?? DEFAULT_SENSITIVE_KEYS).map((k) => k.toLowerCase()),
  );
  const maxDepth = Math.max(1, Math.floor(options.maxDepth ?? 20));
  const maskStrings = options.maskStrings ?? true;
  const seen = new WeakSet<object>();

  let keysRedacted = 0;
  let stringsMasked = 0;
  let circularRefsHandled = 0;

  function walk(value: unknown, depth: number): unknown {
    if (value === null || value === undefined) return value;

    if (typeof value === 'string') {
      if (!maskStrings) return value;
      const res = maskSensitivePatterns(value);
      if (res.masked) stringsMasked += 1;
      return res.value;
    }

    if (typeof value !== 'object') return value;

    if (value instanceof Date) return value.toISOString();

    if (seen.has(value)) {
      circularRefsHandled += 1;
      return CIRCULAR_MARKER;
    }

    if (depth >= maxDepth) {
      return MAX_DEPTH_MARKER;
    }

    seen.add(value);

    if (Array.isArray(value)) {
      const arr = value.map((item) => walk(item, depth + 1));
      seen.delete(value);
      return arr;
    }

    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (keySet.has(k.toLowerCase())) {
        keysRedacted += 1;
        out[k] = REDACTED_VALUE;
      } else {
        out[k] = walk(v, depth + 1);
      }
    }
    seen.delete(value);
    return out;
  }

  return {
    redacted: walk(input, 0),
    keysRedacted,
    stringsMasked,
    circularRefsHandled,
  };
}
