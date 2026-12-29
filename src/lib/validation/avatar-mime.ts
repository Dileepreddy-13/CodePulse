/**
 * Safe Avatar Image MIME Type & URL Validator (Issue #8504)
 */

export const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export function validateAvatarUpload(input: {
  mimeType: string;
  url?: string;
}): { valid: boolean; statusCode: 200 | 400; error?: string } {
  const mime = input.mimeType?.trim().toLowerCase();
  if (!mime || !ALLOWED_AVATAR_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      statusCode: 400,
      error: `Unsupported avatar MIME type "${input.mimeType}". Allowed: image/png, image/jpeg, image/webp`,
    };
  }

  if (input.url !== undefined) {
    const trimmed = input.url.trim();
    if (trimmed.toLowerCase().startsWith('data:image/svg+xml') || trimmed.toLowerCase().endsWith('.svg')) {
      return {
        valid: false,
        statusCode: 400,
        error: 'SVG avatar payloads are not permitted',
      };
    }
  }

  return { valid: true, statusCode: 200 };
}
