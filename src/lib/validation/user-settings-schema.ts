import { NextResponse } from "next/server";
import { z } from "zod";

export const userSettingsUpdateSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters")
      .max(80, "Display name must not exceed 80 characters")
      .optional(),
    bio: z
      .string()
      .trim()
      .max(500, "Bio must not exceed 500 characters")
      .optional(),
    theme: z.enum(["light", "dark", "system"]).optional(),
    emailNotifications: z.boolean().optional(),
    profileVisibility: z.enum(["public", "friends", "private"]).optional(),
    preferredLanguage: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .optional(),
  })
  .strict();

export type UserSettingsUpdateInput = z.infer<typeof userSettingsUpdateSchema>;

export type UserSettingsValidationResult =
  | { ok: true; data: UserSettingsUpdateInput }
  | { ok: false; response: NextResponse };

export function validateUserSettingsUpdate(
  payload: unknown,
): UserSettingsValidationResult {
  const parsed = userSettingsUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Invalid user settings payload",
          code: "INVALID_SETTINGS_PAYLOAD",
          status: 400,
          fieldErrors,
        },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
