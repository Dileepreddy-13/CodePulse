import { describe, expect, it } from 'vitest';
import {
  createChildTraceparent,
  injectTraceparentHeader,
  parseTraceparent,
} from './traceparent';

describe('W3C traceparent propagation (#8519)', () => {
  it('inherits parent traceId and generates a fresh child spanId', () => {
    const parent = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
    const child = createChildTraceparent(parent);
    const parsedParent = parseTraceparent(parent)!;
    const parsedChild = parseTraceparent(child)!;

    expect(parsedChild.traceId).toBe(parsedParent.traceId);
    expect(parsedChild.spanId).not.toBe(parsedParent.spanId);
    expect(parsedChild.flags).toBe('01');
  });

  it('injects a valid traceparent header even when parent header is missing or invalid', () => {
    const headers = injectTraceparentHeader({ Accept: 'application/json' }, 'invalid');
    expect(parseTraceparent(headers.traceparent)).not.toBeNull();
    expect(headers.Accept).toBe('application/json');
  });
});
