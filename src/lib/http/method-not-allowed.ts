import { NextResponse } from "next/server";

const DEFAULT_ALLOWED_METHODS = ["GET", "HEAD"] as const;

export function normalizeAllowedMethods(
  allowedMethods: readonly string[],
): string[] {
  const normalized = new Set<string>();
  for (const method of allowedMethods) {
    const trimmed = method.trim().toUpperCase();
    if (trimmed.length > 0) {
      normalized.add(trimmed);
    }
  }
  return normalized.size > 0
    ? Array.from(normalized)
    : [...DEFAULT_ALLOWED_METHODS];
}

export function createMethodNotAllowedResponse(
  allowedMethods: readonly string[],
  message = "Method Not Allowed",
): NextResponse {
  const methods = normalizeAllowedMethods(allowedMethods);
  return NextResponse.json(
    {
      error: message,
      code: "METHOD_NOT_ALLOWED",
      status: 405,
      allowedMethods: methods,
    },
    {
      status: 405,
      headers: {
        Allow: methods.join(", "),
      },
    },
  );
}

export function guardHttpMethod(
  request: Pick<Request, "method">,
  allowedMethods: readonly string[],
): NextResponse | null {
  const methods = normalizeAllowedMethods(allowedMethods);
  const method = (request.method || "GET").trim().toUpperCase();
  if (methods.includes(method)) {
    return null;
  }
  return createMethodNotAllowedResponse(methods);
}
