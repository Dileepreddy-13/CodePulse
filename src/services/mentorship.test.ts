import { describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import {
  MAX_MENTORSHIP_MESSAGE_LENGTH,
  MentorshipRequestValidationError,
  submitMentorshipRequest,
  validateMentorshipRequest,
} from "./mentorship";

describe("mentorship self-request & message validation", () => {
  it("rejects self-mentorship by username or id with status 400", async () => {
    expect(
      validateMentorshipRequest({
        mentorId: "m-1",
        mentorUsername: "AliceDev",
        menteeUsername: " alicedev ",
        projectGoals: "System design",
        expectedHours: 4,
        message: "Looking forward to learning distributed systems.",
      }),
    ).toMatchObject({ valid: false, status: 400 });

    const postSpy = vi.spyOn(apiClient, "post");
    await expect(
      submitMentorshipRequest({
        mentorId: "u-123",
        menteeId: "u-123",
        mentorUsername: "mentor",
        menteeUsername: "other",
        projectGoals: "Rust",
        expectedHours: 2,
        message: "Valid mentorship request message here.",
      }),
    ).rejects.toBeInstanceOf(MentorshipRequestValidationError);
    expect(postSpy).not.toHaveBeenCalled();
    postSpy.mockRestore();
  });

  it("enforces message length bounds", () => {
    expect(
      validateMentorshipRequest({
        mentorId: "m-1",
        mentorUsername: "elena_rust",
        menteeUsername: "bob",
        projectGoals: "Rust",
        expectedHours: 2,
        message: "short",
      }),
    ).toMatchObject({ valid: false, status: 400 });

    expect(
      validateMentorshipRequest({
        mentorId: "m-1",
        mentorUsername: "elena_rust",
        menteeUsername: "bob",
        projectGoals: "Rust",
        expectedHours: 2,
        message: "x".repeat(MAX_MENTORSHIP_MESSAGE_LENGTH + 1),
      }),
    ).toMatchObject({ valid: false, status: 400 });

    expect(
      validateMentorshipRequest({
        mentorId: "m-1",
        mentorUsername: "elena_rust",
        menteeUsername: "bob",
        projectGoals: "Rust",
        expectedHours: 2,
        message: "I would love guidance on building concurrent Rust services.",
      }),
    ).toEqual({ valid: true });
  });
});
