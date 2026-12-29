import { describe, expect, it } from "vitest";
import {
  createApiErrorResponse,
  fromUnknownApiError,
} from "./api-error-response";

describe("api-error-response", () => {
  it("returns standardized { error, code, status, requestId } JSON", async () => {
    const res = createApiErrorResponse({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      status: 400,
      requestId: "req-123",
    });

    expect(res.status).toBe(400);
    expect(res.headers.get("x-request-id")).toBe("req-123");
    expect(await res.json()).toEqual({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      status: 400,
      requestId: "req-123",
    });
  });

  it("never leaks stack traces or internal 5xx details in production", async () => {
    const err = new Error("SELECT * FROM secrets failed");
    err.stack = "Error: secret\n    at /app/secret.ts:42:1";

    const res = fromUnknownApiError(err, {
      status: 500,
      isProduction: true,
    });
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Internal Server Error");
    expect(JSON.stringify(body)).not.toContain("/app/secret.ts");
    expect(JSON.stringify(body)).not.toContain("SELECT * FROM secrets");
    expect(body.requestId.length).toBeGreaterThan(0);
  });
});
