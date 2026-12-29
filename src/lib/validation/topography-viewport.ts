/**
 * Numeric Topography Viewport Bounds Validator (Issue #8512)
 */

export interface ViewportBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function validateTopographyViewport(raw: Record<string, unknown>): {
  ok: boolean;
  statusCode: 200 | 400;
  bounds?: ViewportBounds;
  error?: string;
} {
  const minX = Number(raw.minX);
  const maxX = Number(raw.maxX);
  const minY = Number(raw.minY);
  const maxY = Number(raw.maxY);

  if (![minX, maxX, minY, maxY].every(Number.isFinite)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Viewport bounds (minX, maxX, minY, maxY) must be finite numbers',
    };
  }
  if (minX >= maxX || minY >= maxY) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Viewport bounds must satisfy minX < maxX and minY < maxY',
    };
  }

  return {
    ok: true,
    statusCode: 200,
    bounds: { minX, maxX, minY, maxY },
  };
}
