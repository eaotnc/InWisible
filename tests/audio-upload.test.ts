import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ASR_SAMPLE_RATE,
  MAX_ASR_AUDIO_BYTES,
  MAX_ASR_AUDIO_SECONDS,
  validateAsrAudio,
} from "../app/lib/audio-upload";
import { encodeWav } from "../app/lib/wav";

test("a small RIFF/WAVE upload is accepted", async () => {
  const wav = encodeWav(Int16Array.from([0, 120, -120]), 16_000);
  const file = new File([wav], "answer.wav", { type: "audio/wav" });

  assert.deepEqual(await validateAsrAudio(file), { ok: true });
});

test("audio upload validation rejects spoofed and unsupported files", async () => {
  const spoofed = new File(["not a wave file"], "answer.wav", { type: "audio/wav" });
  const unsupported = new File(["audio"], "answer.webm", { type: "audio/webm" });

  assert.equal((await validateAsrAudio(spoofed)).ok, false);
  assert.deepEqual(await validateAsrAudio(unsupported), {
    ok: false,
    code: "unsupported_audio",
    status: 415,
    error: "Only PCM16 mono 16 kHz WAV attempts are accepted.",
  });
});

test("audio upload validation enforces PCM16 mono 16 kHz audio", async () => {
  const stereo = new File(
    [encodeWav(Int16Array.from([0, 0, 120, -120]), ASR_SAMPLE_RATE, 2)],
    "stereo.wav",
    { type: "audio/wav" },
  );
  const wrongRate = new File(
    [encodeWav(Int16Array.from([0, 120, -120]), 44_100)],
    "wrong-rate.wav",
    { type: "audio/wav" },
  );
  const nonPcm = encodeWav(Int16Array.from([0, 120, -120]), ASR_SAMPLE_RATE);
  new DataView(nonPcm).setUint16(20, 3, true);

  for (const file of [
    stereo,
    wrongRate,
    new File([nonPcm], "float.wav", { type: "audio/wav" }),
  ]) {
    const result = await validateAsrAudio(file);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "invalid_wav");
  }
});

test("audio upload validation rejects attempts longer than the recording window", async () => {
  const samples = new Int16Array(ASR_SAMPLE_RATE * MAX_ASR_AUDIO_SECONDS + 1);
  const file = new File([encodeWav(samples, ASR_SAMPLE_RATE)], "long.wav", {
    type: "audio/wav",
  });
  const result = await validateAsrAudio(file);

  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "audio_too_long");
});

test("audio upload validation enforces its byte limit", async () => {
  const oversized = new File(
    [new Uint8Array(MAX_ASR_AUDIO_BYTES + 1)],
    "answer.wav",
    { type: "audio/wav" },
  );
  const result = await validateAsrAudio(oversized);

  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "audio_too_large");
});
