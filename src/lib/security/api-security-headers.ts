export const API_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
] as const;

export function applyApiSecurityHeaders<T extends Response>(response: T): T {
  for (const header of API_SECURITY_HEADERS) {
    response.headers.set(header.key, header.value);
  }
  return response;
}
