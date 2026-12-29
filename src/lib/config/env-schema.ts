import { z } from "zod";

export const clientEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .trim()
    .min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required"),
  NEXT_PUBLIC_API_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_API_URL must be a valid URL"),
});

export const serverEnvSchema = clientEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().min(1).optional(),
  BACKEND_INTERNAL_URL: z.string().trim().url().optional(),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function validateServerEnv(
  env: Record<string, string | undefined> = process.env,
  onError: (message: string) => void = (msg) => console.error(msg),
): ServerEnv {
  const parsed = serverEnvSchema.safeParse(env);
  if (!parsed.success) {
    const missingOrInvalid = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    const message = `Environment configuration error: ${missingOrInvalid}`;
    onError(message);
    throw new Error(message);
  }
  return parsed.data;
}

export function validateClientEnv(
  env: Record<string, string | undefined> = process.env,
): ClientEnv {
  const parsed = clientEnvSchema.safeParse(env);
  if (!parsed.success) {
    const missingOrInvalid = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Client environment error: ${missingOrInvalid}`);
  }
  return parsed.data;
}
