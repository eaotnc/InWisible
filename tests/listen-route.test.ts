import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/listen/route";
import { CURRICULUM } from "../app/lib/curriculum";
import { encodeWav } from "../app/lib/wav";

function listenRequest(
  form: FormData,
  origin = "https://nui.example",
  client = "198.51.100.12",
) {
  return new Request("https://nui.example/api/listen", {
    method: "POST",
    headers: { Origin: origin, "x-forwarded-for": client },
    body: form,
  });
}

test("listen route scores browser transcripts without a provider", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫");

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.deepEqual(await response.json(), {
    level: "correct",
    score: 100,
    reason: "exact_hanzi",
    heard: "猫",
    heardPinyin: "mao",
  });
});

test("listen route scores an exact browser transcript for every seeded word", async () => {
  for (const [index, word] of CURRICULUM.entries()) {
    const form = new FormData();
    form.append("wordId", word.id);
    form.append("text", word.hanzi);

    const response = await POST(
      listenRequest(form, "https://nui.example", `203.0.113.${index + 1}`),
    );
    assert.equal(response.status, 200, word.id);
    assert.equal((await response.json()).level, "correct", word.id);
  }
});

test("listen route rejects cross-origin attempts before parsing", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫");

  const response = await POST(listenRequest(form, "https://attacker.example"));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "forbidden");
});

test("listen route bounds browser transcripts", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫".repeat(121));

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).code, "text_too_long");
});

test("listen route rejects a non-WAV upload before calling a provider", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("audio", new File(["audio"], "answer.webm", { type: "audio/webm" }));

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 415);
  assert.equal((await response.json()).code, "unsupported_audio");
});

test("listen route rejects ambiguous audio and text attempts", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫");
  form.append(
    "audio",
    new File([encodeWav(Int16Array.from([0, 120, -120]), 16_000)], "answer.wav", {
      type: "audio/wav",
    }),
  );

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "ambiguous_attempt");
});

test("listen route rejects duplicate or mistyped attempt fields", async () => {
  const duplicateText = new FormData();
  duplicateText.append("wordId", "mao");
  duplicateText.append("text", "猫");
  duplicateText.append("text", "狗");

  const duplicateResponse = await POST(listenRequest(duplicateText));
  assert.equal(duplicateResponse.status, 400);
  assert.equal((await duplicateResponse.json()).code, "invalid_attempt");

  const stringAudio = new FormData();
  stringAudio.append("wordId", "mao");
  stringAudio.append("audio", "not-a-file");

  const mistypedResponse = await POST(listenRequest(stringAudio));
  assert.equal(mistypedResponse.status, 400);
  assert.equal((await mistypedResponse.json()).code, "invalid_attempt");
});

test("listen route sends approved WAV audio through the voice adapter", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.IAPP_API_KEY;
  const originalApproval = process.env.IAPP_CHILD_AUDIO_PROCESSING_APPROVED;

  globalThis.fetch = async () => Response.json({ transcript: "猫" });
  process.env.IAPP_API_KEY = "test-key";
  process.env.IAPP_CHILD_AUDIO_PROCESSING_APPROVED = "true";

  try {
    const form = new FormData();
    form.append("wordId", "mao");
    form.append(
      "audio",
      new File(
        [encodeWav(Int16Array.from([0, 120, -120]), 16_000)],
        "answer.wav",
        { type: "audio/wav" },
      ),
    );

    const response = await POST(listenRequest(form));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      level: "correct",
      score: 100,
      reason: "exact_hanzi",
      heard: "猫",
      heardPinyin: "mao",
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.IAPP_API_KEY;
    else process.env.IAPP_API_KEY = originalKey;
    if (originalApproval === undefined) {
      delete process.env.IAPP_CHILD_AUDIO_PROCESSING_APPROVED;
    } else {
      process.env.IAPP_CHILD_AUDIO_PROCESSING_APPROVED = originalApproval;
    }
  }
});
