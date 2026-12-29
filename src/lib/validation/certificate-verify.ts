import { NextResponse } from "next/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export async function verifyCertificateById<T>(
  certificateId: string | null | undefined,
  lookup: (normalizedId: string) => Promise<T | null>,
): Promise<NextResponse> {
  const normalized = (certificateId ?? "").trim();
  if (!isValidUuid(normalized)) {
    return NextResponse.json(
      {
        error: "Invalid certificate ID format; expected UUID",
        code: "INVALID_CERTIFICATE_ID",
        status: 400,
      },
      { status: 400 },
    );
  }

  const certificate = await lookup(normalized.toLowerCase());
  if (!certificate) {
    return NextResponse.json(
      {
        error: "Certificate not found",
        code: "CERTIFICATE_NOT_FOUND",
        status: 404,
      },
      { status: 404 },
    );
  }

  return NextResponse.json(
    {
      verified: true,
      certificate,
    },
    { status: 200 },
  );
}
