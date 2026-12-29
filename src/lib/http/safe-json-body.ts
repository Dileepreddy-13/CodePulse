import { NextResponse } from "next/server";

export type SafeJsonParseResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

export async function parseJsonBodySafely<T = unknown>(
  request: Pick<Request, "text">,
): Promise<SafeJsonParseResult<T>> {
  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Unable to read request body",
          code: "INVALID_REQUEST_BODY",
          status: 400,
        },
        { status: 400 },
      ),
    };
  }

  if (!rawText || rawText.trim().length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Request body must be valid non-empty JSON",
          code: "EMPTY_JSON_BODY",
          status: 400,
        },
        { status: 400 },
      ),
    };
  }

  try {
    const data = JSON.parse(rawText) as T;
    return { ok: true, data };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: "Malformed JSON payload",
            code: "MALFORMED_JSON",
            status: 400,
          },
          { status: 400 },
        ),
      };
    }
    throw err;
  }
}
