import { describe, expect, it } from "vitest";
import { validateUserSettingsUpdate } from "./user-settings-schema";

describe("user-settings-schema", () => {
  it("accepts valid settings update payloads and trims strings", () => {
    const res = validateUserSettingsUpdate({
      displayName: "  Alice Dev ",
      theme: "dark",
      emailNotifications: true,
      profileVisibility: "public",
    });

    expect(res).toEqual({
      ok: true,
      data: {
        displayName: "Alice Dev",
        theme: "dark",
        emailNotifications: true,
        profileVisibility: "public",
      },
    });
  });

  it("returns HTTP 400 with field-level errors on invalid input", async () => {
    const res = validateUserSettingsUpdate({
      displayName: "A",
      theme: "neon-pink",
      emailNotifications: "yes",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(400);
      const body = await res.response.json();
      expect(body.code).toBe("INVALID_SETTINGS_PAYLOAD");
      expect(body.fieldErrors.displayName).toBeDefined();
      expect(body.fieldErrors.theme).toBeDefined();
      expect(body.fieldErrors.emailNotifications).toBeDefined();
    }
  });
});
