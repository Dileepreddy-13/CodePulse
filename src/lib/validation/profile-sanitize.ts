import { NextResponse } from "next/server";

export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_BIO_LENGTH = 500;
export const MAX_SOCIAL_URL_LENGTH = 2048;

const HTML_TAG_RE = /<[^>]*>/g;

export interface ProfileUpdatePayload {
  displayName?: string;
  bio?: string;
  socialLinks?: {
    github?: string | null;
    website?: string | null;
    twitter?: string | null;
    linkedin?: string | null;
  };
}

export type ProfileSanitizeResult =
  | { ok: true; data: ProfileUpdatePayload }
  | { ok: false; status: 400; error: string };

export function stripHtmlTags(input: string): string {
  return input.replace(HTML_TAG_RE, "").trim();
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeProfileUpdatePayload(
  payload: ProfileUpdatePayload,
): ProfileSanitizeResult {
  const sanitized: ProfileUpdatePayload = {};

  if (typeof payload.displayName === "string") {
    const cleanName = stripHtmlTags(payload.displayName);
    if (cleanName.length === 0) {
      return {
        ok: false,
        status: 400,
        error: "Display name cannot be empty",
      };
    }
    if (cleanName.length > MAX_DISPLAY_NAME_LENGTH) {
      return {
        ok: false,
        status: 400,
        error: `Display name must not exceed ${MAX_DISPLAY_NAME_LENGTH} characters`,
      };
    }
    sanitized.displayName = cleanName;
  }

  if (typeof payload.bio === "string") {
    const cleanBio = stripHtmlTags(payload.bio);
    if (cleanBio.length > MAX_BIO_LENGTH) {
      return {
        ok: false,
        status: 400,
        error: `Bio must not exceed ${MAX_BIO_LENGTH} characters`,
      };
    }
    sanitized.bio = cleanBio;
  }

  if (payload.socialLinks) {
    const cleanLinks: NonNullable<ProfileUpdatePayload["socialLinks"]> = {};
    for (const [key, value] of Object.entries(payload.socialLinks)) {
      if (value === null || value === undefined || value.trim() === "") {
        cleanLinks[key as keyof typeof cleanLinks] = null;
        continue;
      }
      const trimmed = value.trim();
      if (trimmed.length > MAX_SOCIAL_URL_LENGTH || !isSafeHttpUrl(trimmed)) {
        return {
          ok: false,
          status: 400,
          error: `Invalid or unsafe URL for social link "${key}"`,
        };
      }
      cleanLinks[key as keyof typeof cleanLinks] = trimmed;
    }
    sanitized.socialLinks = cleanLinks;
  }

  return { ok: true, data: sanitized };
}

export function createProfileSanitizeErrorResponse(error: string): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "INVALID_PROFILE_INPUT",
      status: 400,
    },
    { status: 400 },
  );
}
