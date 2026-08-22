import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/say/route";
import { encodeWav } from "../app/lib/wav";

function sayRequest(text: string) {
  return new Request("https://nui.example/api/say", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://nui.example",
      "x-forwarded-for": "198.51.100.22",
    },
    body: JSON.stringify({ text }),
  });
}

function voiceResponse(text: string) {
  const wav = encodeWav(Int16Array.from([0, 1, -1]), 24_000);
  return Response.json({
    choices: [{ message: { audio: { data: Buffer.from(wav).toString("base64"), transcript: text } } }],
  });
}

test("say route returns approved native voice-model WAV", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.OPENAI_API_KEY;

  globalThis.fetch = async () => voiceResponse("เก่งมาก");
  process.env.OPENAI_API_KEY = "test-key";

  try {
    const response = await POST(sayRequest("เก่งมาก"));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "audio/wav");
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");

    const view = new DataView(await response.arrayBuffer());
    assert.equal(String.fromCharCode(...new Uint8Array(view.buffer, 0, 4)), "RIFF");
    assert.equal(String.fromCharCode(...new Uint8Array(view.buffer, 8, 4)), "WAVE");
    assert.equal(view.getUint32(24, true), 24_000);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  }
});

test("say route rejects cross-origin and oversized text before provider use", async () => {
  const crossOrigin = new Request("https://nui.example/api/say", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://attacker.example" },
    body: JSON.stringify({ text: "เก่งมาก" }),
  });
  const forbidden = await POST(crossOrigin);
  assert.equal(forbidden.status, 403);

  const oversized = await POST(sayRequest("ก".repeat(241)));
  assert.equal(oversized.status, 413);
  assert.equal((await oversized.json()).code, "text_too_long");
});
