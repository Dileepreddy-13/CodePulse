import { describe, expect, it } from 'vitest';
import { buildDashboardActivityPayload } from './activity-fallback';

describe('buildDashboardActivityPayload (#8497)', () => {
  it('returns empty array with HTTP 200 when newly registered user has zero or null activity', () => {
    expect(buildDashboardActivityPayload(null)).toEqual({
      statusCode: 200,
      activities: [],
      totalCount: 0,
      isNewUser: true,
    });
    expect(buildDashboardActivityPayload([])).toEqual({
      statusCode: 200,
      activities: [],
      totalCount: 0,
      isNewUser: true,
    });
  });
});
