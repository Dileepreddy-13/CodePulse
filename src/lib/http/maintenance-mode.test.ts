import { describe, expect, it } from 'vitest';
import { evaluateMaintenanceMode } from './maintenance-mode';

describe('evaluateMaintenanceMode (#8511)', () => {
  it('returns 503 with Retry-After on API routes and bypasses /api/health', () => {
    const blocked = evaluateMaintenanceMode('/api/battles', true, 60);
    expect(blocked.blocked).toBe(true);
    expect(blocked.statusCode).toBe(503);
    expect(blocked.headers['Retry-After']).toBe('60');
    expect(blocked.body?.status).toBe('maintenance');

    expect(evaluateMaintenanceMode('/api/health/live', true).blocked).toBe(false);
    expect(evaluateMaintenanceMode('/api/battles', false).blocked).toBe(false);
  });
});
