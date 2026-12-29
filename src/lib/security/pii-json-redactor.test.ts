import { describe, expect, it } from 'vitest';
import {
  CIRCULAR_MARKER,
  MAX_DEPTH_MARKER,
  REDACTED_VALUE,
  redactPiiJson,
} from './pii-json-redactor';

describe('Recursive & Circular-Safe PII JSON Redactor (#8537)', () => {
  it('recursively redacts sensitive keys and string patterns in nested objects and arrays', () => {
    const payload = {
      user: {
        name: 'Alice',
        email: 'alice@example.com',
        credentials: { password: 'secret', apiKey: 'sk-123' },
        notes: ['Contact bob@example.com', 'Bearer eyJhbGciOiJIUzI1NiJ9.a.b'],
      },
    };

    const result = redactPiiJson(payload);
    const out = result.redacted as typeof payload;
    expect(out.user.name).toBe('Alice');
    expect(out.user.email).toBe(REDACTED_VALUE);
    expect(out.user.credentials.password).toBe(REDACTED_VALUE);
    expect(out.user.credentials.apiKey).toBe(REDACTED_VALUE);
    expect(out.user.notes[0]).toBe(`Contact ${REDACTED_VALUE}`);
    expect(out.user.notes[1]).toBe(`Bearer ${REDACTED_VALUE}`);
    expect(result.keysRedacted).toBe(3);
    expect(result.stringsMasked).toBe(2);
  });

  it('handles circular references safely without throwing stack overflow', () => {
    const node: Record<string, unknown> = { name: 'root', token: 'abc' };
    node.self = node;
    const result = redactPiiJson(node);
    const out = result.redacted as Record<string, unknown>;
    expect(out.token).toBe(REDACTED_VALUE);
    expect(out.self).toBe(CIRCULAR_MARKER);
    expect(result.circularRefsHandled).toBe(1);
  });

  it('enforces maxDepth guard on deeply nested objects', () => {
    const deep = { a: { b: { c: { d: 'leaf' } } } };
    const result = redactPiiJson(deep, { maxDepth: 2 });
    expect((result.redacted as { a: { b: unknown } }).a.b).toBe(MAX_DEPTH_MARKER);
  });
});
