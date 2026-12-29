import { describe, expect, it, vi } from "vitest";
import { validateClientEnv, validateServerEnv } from "./env-schema";

describe("env-schema", () => {
  it("validates required client and server environment variables", () => {
    const env = {
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-123",
      NEXT_PUBLIC_API_URL: "https://api.codepulse.dev",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-secret",
    };

    expect(validateClientEnv(env)).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-123",
      NEXT_PUBLIC_API_URL: "https://api.codepulse.dev",
    });
    expect(validateServerEnv(env)).toMatchObject({
      SUPABASE_SERVICE_ROLE_KEY: "service-role-secret",
    });
  });

  it("fails fast and logs missing-key errors when required vars are absent", () => {
    const onError = vi.fn();
    expect(() =>
      validateServerEnv(
        {
          NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        },
        onError,
      ),
    ).toThrow(/Environment configuration error/);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  });
});
