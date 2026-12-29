import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import {
  API_SECURITY_HEADERS,
  applyApiSecurityHeaders,
} from "./api-security-headers";

describe("api-security-headers", () => {
  it("applies baseline security headers to Response objects", () => {
    const res = applyApiSecurityHeaders(NextResponse.json({ ok: true }));
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  it("configures /api/:path* security headers in next.config.ts", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();
    const apiRule = rules.find((r) => r.source === "/api/:path*");
    expect(apiRule).toBeDefined();
    expect(apiRule?.headers).toEqual(API_SECURITY_HEADERS);
  });
});
