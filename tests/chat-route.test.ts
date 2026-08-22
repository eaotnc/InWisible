import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { POST } from "../app/api/chat/route";

let client = 30;

function chatRequest(body: unknown) {
  client += 1;
  return new Request("https://nui.example/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://nui.example",
      "x-forwarded-for": `198.51.100.${client}`,
    },
    body: JSON.stringify(body),
  });
}

test("a correct pronunciation selects a reviewed celebratory audio clip", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("The deterministic reaction route must not call a provider.");
  };

  try {
    const response = await POST(chatRequest({ level: "correct", wordId: "mao" }));
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.equal(body.source, "bank");
    assert.equal(body.emotion, "happy");
    assert.match(body.lineId, /^correct-[1-4]$/);
    assert.equal(typeof body.say, "string");
    assert.equal(
      existsSync(path.join(process.cwd(), "public", "audio", "th", `${body.lineId}.mp3`)),
      true,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("other outcomes select only their reviewed reaction bank", async () => {
  for (const [level, emotion] of [
    ["close", "thinking"],
    ["miss", "confused"],
    ["silent", "confused"],
  ] as const) {
    const response = await POST(chatRequest({ level, wordId: "mao" }));
    const body = await response.json();
    assert.equal(body.source, "bank");
    assert.equal(body.emotion, emotion);
    assert.match(body.lineId, new RegExp(`^${level}-\\d+$`));
  }
});

test("reaction route rejects unknown words and outcomes", async () => {
  const unknownWord = await POST(chatRequest({ level: "correct", wordId: "unknown" }));
  assert.equal(unknownWord.status, 400);
  assert.equal((await unknownWord.json()).code, "unknown_word");

  const unknownLevel = await POST(chatRequest({ level: "maybe", wordId: "mao" }));
  assert.equal(unknownLevel.status, 400);
  assert.equal((await unknownLevel.json()).code, "unknown_level");
});
