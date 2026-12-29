import { describe, expect, it } from 'vitest';
import { API_CONTRACT_VERSION, withApiVersionHeader } from './api-version-header';

describe('withApiVersionHeader (#8508)', () => {
  it('attaches X-API-Version while preserving existing headers', () => {
    expect(withApiVersionHeader({ 'Cache-Control': 'no-store' })).toEqual({
      'Cache-Control': 'no-store',
      'X-API-Version': API_CONTRACT_VERSION,
    });
  });
});
