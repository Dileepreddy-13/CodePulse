import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import {
  applyPrivateCacheControl,
  createPrivateJsonResponse,
  isSensitivePrivateApiPath,
  PRIVATE_CACHE_CONTROL_VALUE,
} from "./private-cache-control";

describe("private-cache-control", () => {
  it("identifies sensitive private API paths", () => {
    expect(isSensitivePrivateApiPath("/api/settings")).toBe(true);
    expect(isSensitivePrivateApiPath("/api/auth/session?next=/")).toBe(true);
    expect(isSensitivePrivateApiPath("/api/admin/users")).toBe(true);
    expect(isSensitivePrivateApiPath("/api/tokens/rotate")).toBe(true);
    expect(isSensitivePrivateApiPath("/api/v1/settings/profile")).toBe(true);
    expect(isSensitivePrivateApiPath("/api/health")).toBe(false);
    expect(isSensitivePrivateApiPath("/api/leaderboard")).toBe(false);
  });

  it("sets Cache-Control: no-store on private routes and leaves public routes untouched", () => {
    const privateRes = createPrivateJsonResponse(
      { ok: true },
      "/api/settings/account",
    );
    expect(privateRes.headers.get("Cache-Control")).toBe(
      PRIVATE_CACHE_CONTROL_VALUE,
    );
    expect(privateRes.headers.get("Pragma")).toBe("no-cache");

    const publicRes = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
    applyPrivateCacheControl(publicRes, "/api/leaderboard");
    expect(publicRes.headers.get("Cache-Control")).toBe("public, max-age=60");
  });
});
