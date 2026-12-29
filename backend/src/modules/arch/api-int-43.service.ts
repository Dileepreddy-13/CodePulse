/**
 * Architecture Service: Webhook Delivery Payload Masking
 * Subsystem: Security & Sensitive Credential Redaction
 */

export class WebhookPayloadMaskingService {
  private readonly sensitivePatterns = [
    /secret/i,
    /password/i,
    /token/i,
    /apikey/i,
    /authorization/i
  ];

  public mask<T>(input: T): T {
    return this.maskValue(input) as T;
  }

  private maskValue(input: unknown): unknown {
    if (input === null || typeof input !== 'object') {
      return input;
    }

    if (Array.isArray(input)) {
      return input.map(item => this.maskValue(item));
    }

    const masked: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      const isSensitive = this.sensitivePatterns.some(pattern => pattern.test(key));
      if (isSensitive) {
        masked[key] = '***REDACTED***';
      } else if (typeof value === 'object' && value !== null) {
        masked[key] = this.maskValue(value);
      } else {
        masked[key] = value;
      }
    }
    return masked;
  }
}
