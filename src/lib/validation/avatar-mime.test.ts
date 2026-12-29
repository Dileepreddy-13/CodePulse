import { describe, expect, it } from 'vitest';
import { validateAvatarUpload } from './avatar-mime';

describe('validateAvatarUpload (#8504)', () => {
  it('allows png/jpeg/webp and blocks SVG or unsupported MIME types with 400', () => {
    expect(validateAvatarUpload({ mimeType: 'image/png', url: 'https://cdn.dev/a.png' }).statusCode).toBe(200);
    expect(validateAvatarUpload({ mimeType: 'image/svg+xml' }).statusCode).toBe(400);
    expect(validateAvatarUpload({ mimeType: 'image/png', url: 'https://evil.dev/xss.svg' }).statusCode).toBe(400);
    expect(validateAvatarUpload({ mimeType: 'text/html' }).statusCode).toBe(400);
  });
});
