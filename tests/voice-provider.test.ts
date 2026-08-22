import assert from "node:assert/strict";
import { test } from "node:test";
import { IAPP_ASR_ZH, IAPP_TTS } from "../app/lib/providers";
import {
  VoiceProviderError,
  synthesizeReviewedThaiPcm,
  transcribeMandarinWav,
} from "../app/lib/voice-provider";
import { encodeWav } from "../app/lib/wav";

function wavFile() {
  return new File(
    [encodeWav(Int16Array.from([0, 120, -120]), 16_000)],
    "answer.wav",
    { type: "audio/wav" },
  );
}

test("Mandarin ASR adapter sends WAV multipart data and extracts a transcript", async () => {
  const transcript = await transcribeMandarinWav(
    wavFile(),
    "test-key",
    async (input, init) => {
      assert.equal(input, IAPP_ASR_ZH);
      assert.equal(init?.method, "POST");
      assert.deepEqual(init?.headers, { apikey: "test-key" });
      assert.ok(init?.body instanceof FormData);
      assert.ok(init.body.get("file") instanceof File);
      assert.equal(init.body.get("chunk_size"), "20");
      return Response.json({ data: { transcript: "猫" } });
    },
  );

  assert.equal(transcript, "猫");
});

test("build-time TTS adapter renders only the reviewed text it receives", async () => {
  const pcm = await synthesizeReviewedThaiPcm(
    "เก่งมาก",
    "test-key",
    async (input, init) => {
      assert.equal(input, IAPP_TTS);
      assert.equal(init?.method, "POST");
      assert.deepEqual(init?.headers, {
        apikey: "test-key",
        "Content-Type": "application/json",
      });
      assert.deepEqual(JSON.parse(String(init?.body)), {
        text: "เก่งมาก",
        speed: 0.95,
      });
      return new Response(Uint8Array.from([0, 0, 1, 0]));
    },
  );

  assert.deepEqual(Array.from(pcm), [0, 0, 1, 0]);
});

test("voice adapter maps provider throttling without leaking the upstream body", async () => {
  await assert.rejects(
    () =>
      transcribeMandarinWav(
        wavFile(),
        "test-key",
        async () => new Response("provider detail", { status: 429 }),
      ),
    (error: unknown) => {
      assert.ok(error instanceof VoiceProviderError);
      assert.equal(error.code, "rate_limited");
      assert.equal(error.status, 429);
      assert.doesNotMatch(error.message, /provider detail/);
      return true;
    },
  );
});

test("voice adapter rejects malformed ASR JSON and empty generated audio", async () => {
  await assert.rejects(
    () =>
      transcribeMandarinWav(
        wavFile(),
        "test-key",
        async () => new Response("not-json", { status: 200 }),
      ),
    (error: unknown) =>
      error instanceof VoiceProviderError && error.code === "invalid_provider_response",
  );

  await assert.rejects(
    () =>
      synthesizeReviewedThaiPcm(
        "เก่งมาก",
        "test-key",
        async () => new Response(new Uint8Array()),
      ),
    (error: unknown) =>
      error instanceof VoiceProviderError && error.code === "empty_provider_audio",
  );
});
