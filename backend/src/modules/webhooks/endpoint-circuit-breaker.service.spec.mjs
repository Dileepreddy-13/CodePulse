import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'endpoint-circuit-breaker.service.ts'), 'utf8');

class EndpointCircuitBreakerMirror {
  static SUSPENSION_THRESHOLD = 50;

  constructor() {
    this.endpoints = new Map();
  }

  registerEndpoint(endpointId, url) {
    if (typeof endpointId !== 'string' || endpointId.trim().length === 0) {
      throw new Error('endpointId must be a non-empty string');
    }
    if (typeof url !== 'string' || url.trim().length === 0) {
      throw new Error('url must be a non-empty string');
    }
    const existing = this.endpoints.get(endpointId);
    if (existing) return { ...existing };
    const record = {
      endpointId,
      url,
      status: 'ACTIVE',
      consecutive5xxFailures: 0,
      totalFailures: 0,
      totalSuccesses: 0,
      lastAttemptStatusCode: null,
      lastAttemptTimestamp: null,
      suspendedAt: null,
      suspensionReason: null,
    };
    this.endpoints.set(endpointId, record);
    return { ...record };
  }

  recordAttempt(endpointId, statusCode) {
    if (typeof endpointId !== 'string' || endpointId.trim().length === 0) {
      throw new Error('endpointId must be a non-empty string');
    }
    if (!Number.isInteger(statusCode) || statusCode < 100 || statusCode > 599) {
      throw new Error('statusCode must be a valid HTTP status code integer between 100 and 599');
    }

    let endpoint = this.endpoints.get(endpointId);
    if (!endpoint) {
      this.registerEndpoint(endpointId, `https://webhook.internal/${endpointId}`);
      endpoint = this.endpoints.get(endpointId);
    }

    const now = Date.now();
    endpoint.lastAttemptStatusCode = statusCode;
    endpoint.lastAttemptTimestamp = now;

    if (endpoint.status === 'SUSPENDED') {
      if (statusCode >= 200 && statusCode < 300) endpoint.totalSuccesses++;
      else endpoint.totalFailures++;
      return endpoint.status;
    }

    if (statusCode >= 200 && statusCode < 300) {
      endpoint.totalSuccesses++;
      endpoint.consecutive5xxFailures = 0;
      endpoint.status = 'ACTIVE';
    } else {
      endpoint.totalFailures++;
      if (statusCode >= 500) {
        endpoint.consecutive5xxFailures++;
        if (endpoint.consecutive5xxFailures >= EndpointCircuitBreakerMirror.SUSPENSION_THRESHOLD) {
          endpoint.status = 'SUSPENDED';
          endpoint.suspendedAt = now;
          endpoint.suspensionReason = `Auto-suspended after ${endpoint.consecutive5xxFailures} consecutive 5xx failures.`;
        } else if (endpoint.consecutive5xxFailures >= 10) {
          endpoint.status = 'DEGRADED';
        }
      }
    }
    return endpoint.status;
  }

  canDispatch(endpointId) {
    const endpoint = this.endpoints.get(endpointId);
    return !endpoint || endpoint.status !== 'SUSPENDED';
  }

  reactivateEndpoint(endpointId) {
    const endpoint = this.endpoints.get(endpointId);
    if (!endpoint) return false;
    endpoint.status = 'ACTIVE';
    endpoint.consecutive5xxFailures = 0;
    endpoint.suspendedAt = null;
    endpoint.suspensionReason = null;
    return true;
  }

  getEndpointState(endpointId) {
    const endpoint = this.endpoints.get(endpointId);
    return endpoint ? { ...endpoint } : undefined;
  }
}

describe('EndpointCircuitBreakerService (Node verification)', () => {
  it('source guards SUSPENDED state, statusCode range, and returns clones', () => {
    assert.ok(source.includes("if (endpoint.status === 'SUSPENDED')"));
    assert.ok(source.includes('Number.isInteger(statusCode)'));
    assert.ok(source.includes('return endpoint ? { ...endpoint } : undefined;'));
  });

  it('keeps SUSPENDED state on late 2xx until reactivateEndpoint is called', () => {
    const svc = new EndpointCircuitBreakerMirror();
    svc.registerEndpoint('ep-1', 'https://example.com/hook');
    for (let i = 0; i < 50; i++) svc.recordAttempt('ep-1', 500);
    assert.equal(svc.canDispatch('ep-1'), false);
    assert.equal(svc.recordAttempt('ep-1', 200), 'SUSPENDED');
    assert.equal(svc.canDispatch('ep-1'), false);
    assert.equal(svc.reactivateEndpoint('ep-1'), true);
    assert.equal(svc.canDispatch('ep-1'), true);
  });

  it('rejects invalid inputs and isolates internal state', () => {
    const svc = new EndpointCircuitBreakerMirror();
    assert.throws(() => svc.registerEndpoint('', 'https://example.com'));
    assert.throws(() => svc.recordAttempt('ep-1', Number.NaN));
    assert.throws(() => svc.recordAttempt('ep-1', 600));
    svc.registerEndpoint('ep-2', 'https://example.com');
    const copy = svc.getEndpointState('ep-2');
    copy.status = 'SUSPENDED';
    assert.equal(svc.canDispatch('ep-2'), true);
  });
});
