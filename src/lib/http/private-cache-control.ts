import { NextResponse } from "next/server";

export const PRIVATE_CACHE_CONTROL_VALUE = "no-store";

const SENSITIVE_API_PREFIXES = [
  "/api/settings",
  "/api/auth",
  "/api/admin",
  "/api/tokens",
  "/api/v1/settings",
  "/api/v1/auth",
  "/api/v1/admin",
  "/api/v1/tokens",
] as const;

export function isSensitivePrivateApiPath(pathname: string): boolean {
  const normalized = pathname.split("?")[0].trim().toLowerCase();
  return SENSITIVE_API_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

export function applyPrivateCacheControl<T extends Response>(
  response: T,
  pathname: string,
): T {
  if (isSensitivePrivateApiPath(pathname)) {
    response.headers.set("Cache-Control", PRIVATE_CACHE_CONTROL_VALUE);
    response.headers.set("Pragma", "no-cache");
  }
  return response;
}

export function createPrivateJsonResponse<T>(
  data: T,
  pathname: string,
  init?: ResponseInit,
): NextResponse<T> {
  const response = NextResponse.json(data, init);
  return applyPrivateCacheControl(response, pathname);
}
