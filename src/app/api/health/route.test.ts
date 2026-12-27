import { afterEach, describe, expect, it } from "vitest";
import { buildHealthPayload, GET } from "./route";

describe("GET /api/health", () => {
  const originalFlag = process.env.HEALTH_FORCE_UNAVAILABLE;

  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.HEALTH_FORCE_UNAVAILABLE;
    } else {
      process.env.HEALTH_FORCE_UNAVAILABLE = originalFlag;
    }
  });

  it("returns HTTP 200 with status, timestamp, and version", async () => {
    delete process.env.HEALTH_FORCE_UNAVAILABLE;
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(typeof body.version).toBe("string");
    expect(() => new Date(body.timestamp).toISOString()).not.toThrow();
  });

  it("returns HTTP 503 when service is unavailable or throws", async () => {
    process.env.HEALTH_FORCE_UNAVAILABLE = "true";
    const unavailableRes = await GET();
    expect(unavailableRes.status).toBe(503);
    expect(await unavailableRes.json()).toMatchObject({
      status: "error",
      error: "Service unavailable",
    });

    const thrown = buildHealthPayload(() => {
      throw new Error("DB unreachable");
    });
    expect(thrown.status).toBe(503);
    expect(thrown.body).toMatchObject({
      status: "error",
      error: "DB unreachable",
    });
  });
});
