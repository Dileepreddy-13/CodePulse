import { describe, expect, it, vi } from "vitest";
import { isValidUuid, verifyCertificateById } from "./certificate-verify";

describe("certificate-verify", () => {
  it("validates UUID format strictly", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isValidUuid("550e8400-e29b-41d4-a716-44665544000")).toBe(false);
    expect(isValidUuid("")).toBe(false);
  });

  it("returns 400 for malformed IDs without calling lookup", async () => {
    const lookup = vi.fn();
    const res = await verifyCertificateById("bad-id", lookup);
    expect(res.status).toBe(400);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("returns 404 when valid UUID is not found and 200 when found", async () => {
    const notFoundRes = await verifyCertificateById(
      "550e8400-e29b-41d4-a716-446655440000",
      async () => null,
    );
    expect(notFoundRes.status).toBe(404);

    const foundRes = await verifyCertificateById(
      "550E8400-E29B-41D4-A716-446655440000",
      async (id) => ({ id, recipient: "dev" }),
    );
    expect(foundRes.status).toBe(200);
    expect(await foundRes.json()).toEqual({
      verified: true,
      certificate: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        recipient: "dev",
      },
    });
  });
});
