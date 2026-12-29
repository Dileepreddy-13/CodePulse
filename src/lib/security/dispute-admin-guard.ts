/**
 * Admin Dispute Resolution Role Guard (Issue #8474)
 */

export function authorizeAdminDisputeAction(
  user: { id: string; role: string } | null | undefined,
): { authorized: boolean; statusCode: 200 | 401 | 403; error?: string } {
  if (!user || !user.id?.trim()) {
    return { authorized: false, statusCode: 401, error: 'Authentication required' };
  }
  if (user.role.trim().toLowerCase() !== 'admin') {
    return { authorized: false, statusCode: 403, error: 'Admin role required for dispute resolution' };
  }
  return { authorized: true, statusCode: 200 };
}
