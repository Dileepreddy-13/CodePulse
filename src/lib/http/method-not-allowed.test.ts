import { describe, expect, it } from "vitest";
import {
  createMethodNotAllowedResponse,
  guardHttpMethod,
  normalizeAllowedMethods,
} from "./method-not-allowed";

describe("method-not-allowed", () => {
  it("normalizes, uppercases, and deduplicates allowed methods", () => {
    expect(normalizeAllowedMethods(["get", " POST ", "get"])).toEqual([
      "GET",
      "POST",
    ]);
    expect(normalizeAllowedMethods(["  "])).toEqual(["GET", "HEAD"]);
  });

  it("returns HTTP 405 with Allow header and structured JSON", async () => {
    const res = createMethodNotAllowedResponse(["GET", "POST"]);
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("GET, POST");
    const body = await res.json();
    expect(body).toEqual({
      error: "Method Not Allowed",
      code: "METHOD_NOT_ALLOWED",
      status: 405,
      allowedMethods: ["GET", "POST"],
    });
  });

  it("guardHttpMethod returns null for allowed methods and 405 otherwise", async () => {
    expect(guardHttpMethod({ method: "post" }, ["GET", "POST"])).toBeNull();

    const blocked = guardHttpMethod({ method: "DELETE" }, ["GET", "POST"]);
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(405);
    expect(blocked?.headers.get("Allow")).toBe("GET, POST");
  });
});
