import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface CheckResult {
  ok: boolean;
  message?: string;
}

export interface ReadinessPayload {
  status: 'ready' | 'not_ready';
  check: 'readiness';
  timestamp: string;
  checks: {
    supabaseConfig: CheckResult;
  };
}

/**
 * Readiness probe: verifies critical runtime configuration (Supabase URL & anon key)
 * and returns HTTP 503 when any required dependency is unavailable.
 */
export async function evaluateReadiness(): Promise<{
  statusCode: number;
  body: ReadinessPayload;
}> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  let supabaseConfig: CheckResult;
  if (!supabaseUrl || !supabaseAnonKey) {
    supabaseConfig = {
      ok: false,
      message: 'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY',
    };
  } else {
    try {
      const parsed = new URL(supabaseUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        supabaseConfig = {
          ok: false,
          message: 'NEXT_PUBLIC_SUPABASE_URL must use http or https protocol',
        };
      } else {
        supabaseConfig = { ok: true };
      }
    } catch {
      supabaseConfig = {
        ok: false,
        message: 'NEXT_PUBLIC_SUPABASE_URL is not a valid URL',
      };
    }
  }

  const allOk = supabaseConfig.ok;
  return {
    statusCode: allOk ? 200 : 503,
    body: {
      status: allOk ? 'ready' : 'not_ready',
      check: 'readiness',
      timestamp: new Date().toISOString(),
      checks: {
        supabaseConfig,
      },
    },
  };
}

export async function GET() {
  const { statusCode, body } = await evaluateReadiness();
  return NextResponse.json(body, {
    status: statusCode,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
