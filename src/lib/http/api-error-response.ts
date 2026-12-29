import { NextResponse } from "next/server";

export interface ApiErrorPayload {
  error: string;
  code: string;
  status: number;
  requestId: string;
  details?: unknown;
}

export interface ApiErrorOptions {
  error: string;
  code?: string;
  status?: number;
  requestId?: string | null;
  details?: unknown;
  headers?: HeadersInit;
}

function generateRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createApiErrorResponse(
  options: ApiErrorOptions,
): NextResponse<ApiErrorPayload> {
  const status = options.status ?? 500;
  const code = options.code ?? (status >= 500 ? "INTERNAL_ERROR" : "BAD_REQUEST");
  const requestId =
    options.requestId && options.requestId.trim().length > 0
      ? options.requestId.trim()
      : generateRequestId();

  const body: ApiErrorPayload = {
    error: options.error,
    code,
    status,
    requestId,
  };

  if (options.details !== undefined) {
    body.details = options.details;
  }

  return NextResponse.json(body, {
    status,
    headers: {
      "x-request-id": requestId,
      ...(options.headers ?? {}),
    },
  });
}

export function fromUnknownApiError(
  err: unknown,
  options?: {
    status?: number;
    code?: string;
    requestId?: string | null;
    isProduction?: boolean;
  },
): NextResponse<ApiErrorPayload> {
  const status = options?.status ?? 500;
  const isProd = options?.isProduction ?? process.env.NODE_ENV === "production";
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected error occurred";

  const safeMessage =
    isProd && status >= 500 ? "Internal Server Error" : rawMessage;

  return createApiErrorResponse({
    error: safeMessage,
    code: options?.code ?? "INTERNAL_ERROR",
    status,
    requestId: options?.requestId,
  });
}
