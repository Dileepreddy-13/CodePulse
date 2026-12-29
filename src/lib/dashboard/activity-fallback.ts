/**
 * Safe Empty-Activity Dashboard Payload Builder (Issue #8497)
 */

export interface DashboardActivityItem {
  id: string;
  type: string;
  createdAt: string;
}

export interface DashboardPayload {
  statusCode: 200;
  activities: DashboardActivityItem[];
  totalCount: number;
  isNewUser: boolean;
}

export function buildDashboardActivityPayload(
  records: ReadonlyArray<DashboardActivityItem> | null | undefined,
): DashboardPayload {
  const safeList = Array.isArray(records) ? [...records] : [];
  return {
    statusCode: 200,
    activities: safeList,
    totalCount: safeList.length,
    isNewUser: safeList.length === 0,
  };
}
