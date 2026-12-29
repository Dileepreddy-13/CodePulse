import { describe, expect, it } from "vitest";
import { parseJsonBodySafely } from "./safe-json-body";

describe("safe-json-body", () => {
  it("parses valid JSON payloads", async () => {
    const res = await parseJsonBodySafely<{ name: string }>({
      text: async () => '{"name":"codepulse"}',
    });
    expect(res).toEqual({ ok: true, data: { name: "codepulse" } });
  });

  it("returns HTTP 400 for empty or malformed JSON bodies", async () => {
    const emptyRes = await parseJsonBodySafely({ text: async () => "   " });
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) {
      expect(emptyRes.response.status).toBe(400);
      expect(await emptyRes.response.json()).toMatchObject({
        code: "EMPTY_JSON_BODY",
        status: 400,
      });
    }

    const badRes = await parseJsonBodySafely({
      text: async () => '{"broken": ',
    });
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.response.status).toBe(400);
      expect(await badRes.response.json()).toMatchObject({
        code: "MALFORMED_JSON",
        status: 400,
      });
    }
  });
});
