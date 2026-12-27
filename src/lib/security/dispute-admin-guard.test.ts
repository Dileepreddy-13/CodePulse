import { describe, expect, it } from 'vitest';
import { authorizeAdminDisputeAction } from './dispute-admin-guard';

describe('authorizeAdminDisputeAction (#8474)', () => {
  it('returns 401 for unauthenticated, 403 for non-admin, and 200 for admin', () => {
    expect(authorizeAdminDisputeAction(null).statusCode).toBe(401);
    expect(authorizeAdminDisputeAction({ id: 'u1', role: 'user' }).statusCode).toBe(403);
    expect(authorizeAdminDisputeAction({ id: 'u2', role: 'moderator' }).statusCode).toBe(403);
    expect(authorizeAdminDisputeAction({ id: 'u3', role: 'admin' }).statusCode).toBe(200);
  });
});
