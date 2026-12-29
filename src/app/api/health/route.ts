import { NextResponse } from "next/server";

export interface HealthResponseBody {
  status: "ok" | "error";
  timestamp: string;
  version: string;
  error?: string;
}

export function buildHealthPayload(
  checkHealthy: () => boolean = () =>
    process.env.HEALTH_FORCE_UNAVAILABLE !== "true",
): { status: number; body: HealthResponseBody } {
  const timestamp = new Date().toISOString();
  const version = process.env.npm_package_version ?? "0.1.0";

  try {
    const healthy = checkHealthy();
    if (!healthy) {
      return {
        status: 503,
        body: {
          status: "error",
          timestamp,
          version,
          error: "Service unavailable",
        },
      };
    }

    return {
      status: 200,
      body: {
        status: "ok",
        timestamp,
        version,
      },
    };
  } catch (err) {
    return {
      status: 503,
      body: {
        status: "error",
        timestamp,
        version,
        error: err instanceof Error ? err.message : "Health check failed",
      },
    };
  }
}

export async function GET(): Promise<NextResponse<HealthResponseBody>> {
  const { status, body } = buildHealthPayload();
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
