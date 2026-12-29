import { describe, expect, it } from "vitest";
import {
  createProfileSanitizeErrorResponse,
  MAX_BIO_LENGTH,
  sanitizeProfileUpdatePayload,
} from "./profile-sanitize";

describe("profile-sanitize", () => {
  it("strips unsafe HTML tags and trims valid profile fields", () => {
    const res = sanitizeProfileUpdatePayload({
      displayName: "  <b>Alice</b>  ",
      bio: " <script>alert(1)</script>Systems engineer  ",
      socialLinks: {
        github: " https://github.com/alice ",
        website: "",
      },
    });

    expect(res).toEqual({
      ok: true,
      data: {
        displayName: "Alice",
        bio: "alert(1)Systems engineer",
        socialLinks: {
          github: "https://github.com/alice",
          website: null,
        },
      },
    });
  });

  it("rejects javascript:, data:, and oversized bio with HTTP 400", async () => {
    const jsRes = sanitizeProfileUpdatePayload({
      socialLinks: { website: "javascript:alert(1)" },
    });
    expect(jsRes).toMatchObject({ ok: false, status: 400 });
    if (!jsRes.ok) {
      expect(createProfileSanitizeErrorResponse(jsRes.error).status).toBe(400);
    }

    expect(
      sanitizeProfileUpdatePayload({
        socialLinks: { twitter: "data:text/html,<script>" },
      }),
    ).toMatchObject({ ok: false, status: 400 });

    expect(
      sanitizeProfileUpdatePayload({
        bio: "a".repeat(MAX_BIO_LENGTH + 1),
      }),
    ).toMatchObject({ ok: false, status: 400 });
  });
});
