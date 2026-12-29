import { describe, expect, it } from "vitest";
import {
  createBountyValidationErrorResponse,
  validateBountyCreatePayload,
} from "./bounty-create";

describe("bounty-create", () => {
  const fixedNow = () => new Date("2026-06-01T00:00:00.000Z");

  it("accepts a valid bounty payload with positive reward and future deadline", () => {
    const res = validateBountyCreatePayload(
      {
        title: "Fix WebSocket reconnect backoff",
        description: "Implement jittered exponential backoff for battle sockets.",
        rewardXp: 500,
        deadline: "2026-07-01T00:00:00.000Z",
      },
      fixedNow,
    );
    expect(res.ok).toBe(true);
  });

  it("rejects non-positive rewards and past deadlines with HTTP 400", async () => {
    const invalid = validateBountyCreatePayload(
      {
        title: "Fix bug",
        description: "Detailed description for the bounty task.",
        rewardXp: 0,
        deadline: "2026-05-01T00:00:00.000Z",
      },
      fixedNow,
    );
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.fieldErrors.rewardXp).toBeDefined();
      expect(invalid.fieldErrors.deadline).toBeDefined();
      const httpRes = createBountyValidationErrorResponse(invalid);
      expect(httpRes.status).toBe(400);
    }
  });
});
