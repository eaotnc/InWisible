import assert from "node:assert/strict";
import { test } from "node:test";
import {
  IAPP_ASR_ZH,
  OPENAI_CHAT_COMPLETIONS,
  OPENAI_COW_VOICE,
  OPENAI_VOICE_MODEL,
} from "../app/lib/providers";
import {
  VoiceProviderError,
  generateCowVoiceWav,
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

test("cow voice adapter requests native model audio without storing the response", async () => {
  const sourceWav = encodeWav(Int16Array.from([0, 120, -120]), 24_000);
  const wav = await generateCowVoiceWav(
    "เก่งมาก",
    "test-key",
    async (input, init) => {
      assert.equal(input, OPENAI_CHAT_COMPLETIONS);
      assert.equal(init?.method, "POST");
      assert.deepEqual(init?.headers, {
        Authorization: "Bearer test-key",
        "Content-Type": "application/json",
      });
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, OPENAI_VOICE_MODEL);
      assert.deepEqual(body.modalities, ["text", "audio"]);
      assert.deepEqual(body.audio, { voice: OPENAI_COW_VOICE, format: "wav" });
      assert.equal(body.store, false);
      assert.equal(body.messages[1].content, "เก่งมาก");
      return Response.json({
        choices: [
          {
            message: {
              audio: {
                data: Buffer.from(sourceWav).toString("base64"),
                transcript: "เก่งมาก",
              },
            },
          },
        ],
      });
    },
  );

  assert.deepEqual(Array.from(wav), Array.from(new Uint8Array(sourceWav)));
});

test("voice adapter maps provider throttling without leaking an upstream body", async () => {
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

test("voice adapter rejects malformed ASR JSON and empty model audio", async () => {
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
      generateCowVoiceWav(
        "เก่งมาก",
        "test-key",
        async () =>
          Response.json({
            choices: [{ message: { audio: { data: "", transcript: "เก่งมาก" } } }],
          }),
      ),
    (error: unknown) =>
      error instanceof VoiceProviderError && error.code === "empty_provider_audio",
  );
});

test("voice adapter rejects audio when the model changes the approved line", async () => {
  const sourceWav = encodeWav(Int16Array.from([0]), 24_000);
  await assert.rejects(
    () =>
      generateCowVoiceWav(
        "เก่งมาก",
        "test-key",
        async () =>
          Response.json({
            choices: [
              {
                message: {
                  audio: {
                    data: Buffer.from(sourceWav).toString("base64"),
                    transcript: "ไปบอกชื่อของหนูสิ",
                  },
                },
              },
            ],
          }),
      ),
    (error: unknown) =>
      error instanceof VoiceProviderError && error.code === "invalid_provider_response",
  );
});
