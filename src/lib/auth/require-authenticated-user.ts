import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export interface AuthenticatedUser {
  id: string;
  email?: string;
}

export interface SupabaseAuthClientLike {
  auth: {
    getUser: () => Promise<{
      data: { user: AuthenticatedUser | null };
      error: { message: string } | null;
    }>;
  };
}

export type AuthGuardResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

export function createUnauthorizedResponse(
  message = "Authentication required",
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      code: "UNAUTHORIZED",
      status: 401,
    },
    { status: 401 },
  );
}

export async function requireAuthenticatedUser(
  getClient: () => Promise<SupabaseAuthClientLike> = createClient,
): Promise<AuthGuardResult> {
  try {
    const supabase = await getClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      return {
        ok: false,
        response: createUnauthorizedResponse(),
      };
    }
    return { ok: true, user: data.user };
  } catch {
    return {
      ok: false,
      response: createUnauthorizedResponse(),
    };
  }
}
