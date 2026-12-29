import { NextResponse } from "next/server";

const KEBAB_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MIN_GUILD_SLUG_LENGTH = 3;
export const MAX_GUILD_SLUG_LENGTH = 48;

export const RESERVED_GUILD_SLUGS = new Set([
  "admin",
  "api",
  "auth",
  "create",
  "edit",
  "guilds",
  "new",
  "null",
  "settings",
  "system",
  "undefined",
]);

export type GuildSlugValidationResult =
  | { ok: true; slug: string }
  | { ok: false; status: 400 | 409; error: string };

export function normalizeGuildSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function validateGuildSlugCreation(
  rawSlug: string,
  existsCheck: (slug: string) => Promise<boolean> | boolean,
): Promise<GuildSlugValidationResult> {
  const slug = normalizeGuildSlug(rawSlug);

  if (
    slug.length < MIN_GUILD_SLUG_LENGTH ||
    slug.length > MAX_GUILD_SLUG_LENGTH
  ) {
    return {
      ok: false,
      status: 400,
      error: `Guild slug must be between ${MIN_GUILD_SLUG_LENGTH} and ${MAX_GUILD_SLUG_LENGTH} characters`,
    };
  }

  if (!KEBAB_SLUG_RE.test(slug)) {
    return {
      ok: false,
      status: 400,
      error: "Guild slug must contain only lowercase letters, numbers, and hyphens",
    };
  }

  if (RESERVED_GUILD_SLUGS.has(slug)) {
    return {
      ok: false,
      status: 400,
      error: `Guild slug "${slug}" is reserved`,
    };
  }

  const alreadyTaken = await existsCheck(slug);
  if (alreadyTaken) {
    return {
      ok: false,
      status: 409,
      error: `Guild slug "${slug}" is already taken`,
    };
  }

  return { ok: true, slug };
}

export function createGuildSlugErrorResponse(
  result: Extract<GuildSlugValidationResult, { ok: false }>,
): NextResponse {
  return NextResponse.json(
    {
      error: result.error,
      code: result.status === 409 ? "GUILD_SLUG_CONFLICT" : "INVALID_GUILD_SLUG",
      status: result.status,
    },
    { status: result.status },
  );
}
