import { NextResponse } from "next/server";
import { z } from "zod";

export const createBountySchema = (now: () => Date = () => new Date()) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(120, "Title must not exceed 120 characters"),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters")
      .max(4000, "Description must not exceed 4000 characters"),
    rewardXp: z
      .number()
      .int("Reward XP must be an integer")
      .positive("Reward XP must be greater than 0")
      .max(100000, "Reward XP must not exceed 100,000"),
    deadline: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "Deadline must be a valid ISO-8601 date",
      })
      .refine((val) => new Date(val).getTime() > now().getTime(), {
        message: "Deadline must be in the future",
      }),
  });

export type BountyCreateInput = z.infer<ReturnType<typeof createBountySchema>>;

export type BountyValidationResult =
  | { ok: true; data: BountyCreateInput }
  | { ok: false; status: 400; error: string; fieldErrors: Record<string, string[]> };

export function validateBountyCreatePayload(
  payload: unknown,
  now: () => Date = () => new Date(),
): BountyValidationResult {
  const parsed = createBountySchema(now).safeParse(payload);
  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      status: 400,
      error: "Invalid bounty creation payload",
      fieldErrors: flattened as Record<string, string[]>,
    };
  }
  return { ok: true, data: parsed.data };
}

export function createBountyValidationErrorResponse(
  result: Extract<BountyValidationResult, { ok: false }>,
): NextResponse {
  return NextResponse.json(
    {
      error: result.error,
      code: "INVALID_BOUNTY_PAYLOAD",
      status: 400,
      fieldErrors: result.fieldErrors,
    },
    { status: 400 },
  );
}
