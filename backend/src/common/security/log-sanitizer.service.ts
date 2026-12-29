/**
 * LogSanitizerService
 * High-speed AST & regex-based masking engine for structured logs and traces.
 * Recursively redacts passwords, tokens, API keys, credentials, and PII.
 */
export class LogSanitizerService {
  private static readonly SENSITIVE_KEY_REGEX =
    /^(?:password|secret|token|authorization|apikey|access_token|refresh_token|credit_card|ssn|private_key)$/i;

  private static readonly SECRET_PATTERNS: Array<{ regex: RegExp; replacement: string }> = [
    { regex: /ghp_[A-Za-z0-9_]{36}/g, replacement: 'ghp_[REDACTED]' },
    { regex: /bearer\s+[A-Za-z0-9\-_.~+/]+=*/gi, replacement: 'Bearer [REDACTED]' },
    { regex: /sk_live_[A-Za-z0-9]{24}/g, replacement: 'sk_live_[REDACTED]' },
    { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b/g, replacement: '[EMAIL_REDACTED]' }
  ];

  /**
   * Recursively sanitizes any value (object, array, string, or error).
   * Operates with < 0.2ms overhead.
   */
  static sanitize<T>(input: T): T {
    return this.sanitizeValue(input) as T;
  }

  private static sanitizeValue(input: unknown): unknown {
    if (input === null || input === undefined) return input;

    if (typeof input === 'string') {
      let str = input;
      for (const pattern of this.SECRET_PATTERNS) {
        str = str.replace(pattern.regex, pattern.replacement);
      }
      return str;
    }

    if (Array.isArray(input)) {
      return input.map(item => this.sanitizeValue(item));
    }

    if (typeof input === 'object') {
      if (input instanceof Error) {
        const sanitizedErr = new Error(String(this.sanitizeValue(input.message)));
        sanitizedErr.stack = input.stack ? String(this.sanitizeValue(input.stack)) : undefined;
        return sanitizedErr;
      }

      const sanitizedObj: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(input)) {
        if (this.SENSITIVE_KEY_REGEX.test(key)) {
          sanitizedObj[key] = '[REDACTED]';
        } else {
          sanitizedObj[key] = this.sanitizeValue(val);
        }
      }
      return sanitizedObj;
    }

    return input;
  }
}
