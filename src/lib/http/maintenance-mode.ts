/**
 * Maintenance Mode HTTP 503 Response Guard (Issue #8511)
 */

export function evaluateMaintenanceMode(
  pathname: string,
  maintenanceActive: boolean,
  retryAfterSec = 120,
): {
  blocked: boolean;
  statusCode: 200 | 503;
  headers: Record<string, string>;
  body?: { status: 'maintenance'; message: string };
} {
  if (!maintenanceActive || pathname.startsWith('/api/health')) {
    return { blocked: false, statusCode: 200, headers: {} };
  }

  return {
    blocked: true,
    statusCode: 503,
    headers: { 'Retry-After': String(Math.max(1, Math.floor(retryAfterSec))) },
    body: {
      status: 'maintenance',
      message: 'Service temporarily unavailable for scheduled maintenance.',
    },
  };
}
