import { describe, expect, it } from "vitest";
import { requireAuthenticatedUser } from "./require-authenticated-user";

describe("require-authenticated-user", () => {
  it("returns HTTP 401 JSON when no valid Supabase user exists", async () => {
    const noUser = await requireAuthenticatedUser(async () => ({
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
      },
    }));
    expect(noUser.ok).toBe(false);
    if (!noUser.ok) {
      expect(noUser.response.status).toBe(401);
      expect(await noUser.response.json()).toEqual({
        error: "Authentication required",
        code: "UNAUTHORIZED",
        status: 401,
      });
    }

    const authErr = await requireAuthenticatedUser(async () => ({
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: { message: "JWT expired" },
        }),
      },
    }));
    expect(authErr.ok).toBe(false);
    if (!authErr.ok) {
      expect(authErr.response.status).toBe(401);
    }
  });

  it("returns ok with user when Supabase session is valid", async () => {
    const authed = await requireAuthenticatedUser(async () => ({
      auth: {
        getUser: async () => ({
          data: { user: { id: "user-123", email: "dev@codepulse.dev" } },
          error: null,
        }),
      },
    }));
    expect(authed).toEqual({
      ok: true,
      user: { id: "user-123", email: "dev@codepulse.dev" },
    });
  });
});
