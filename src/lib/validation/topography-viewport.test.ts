import { describe, expect, it } from 'vitest';
import { validateTopographyViewport } from './topography-viewport';

describe('validateTopographyViewport (#8512)', () => {
  it('accepts valid finite ordered bounds and rejects NaN, Infinity, or inverted bounds', () => {
    expect(validateTopographyViewport({ minX: 0, maxX: 100, minY: -50, maxY: 50 })).toEqual({
      ok: true,
      statusCode: 200,
      bounds: { minX: 0, maxX: 100, minY: -50, maxY: 50 },
    });
    expect(validateTopographyViewport({ minX: Number.NaN, maxX: 10, minY: 0, maxY: 10 }).statusCode).toBe(400);
    expect(validateTopographyViewport({ minX: 0, maxX: Infinity, minY: 0, maxY: 10 }).statusCode).toBe(400);
    expect(validateTopographyViewport({ minX: 50, maxX: 10, minY: 0, maxY: 10 }).statusCode).toBe(400);
  });
});
