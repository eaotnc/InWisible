import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ASR_SAMPLE_RATE,
  MAX_ASR_AUDIO_BYTES,
  MAX_ASR_AUDIO_SECONDS,
  validateAsrAudio,
} from "../app/lib/audio-upload";
import { encodeWav } from "../app/lib/wav";

function appendDataChunk(wav: ArrayBuffer, samples: Int16Array): ArrayBuffer {
  const dataBytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  const output = new ArrayBuffer(wav.byteLength + 8 + dataBytes.byteLength);
  const bytes = new Uint8Array(output);
  const view = new DataView(output);
  bytes.set(new Uint8Array(wav));
  bytes.set([0x64, 0x61, 0x74, 0x61], wav.byteLength);
  view.setUint32(wav.byteLength + 4, dataBytes.byteLength, true);
  bytes.set(dataBytes, wav.byteLength + 8);
  view.setUint32(4, output.byteLength - 8, true);
  return output;
}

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

test("audio duration includes every data chunk", async () => {
  const first = encodeWav(
    new Int16Array(ASR_SAMPLE_RATE * MAX_ASR_AUDIO_SECONDS),
    ASR_SAMPLE_RATE,
  );
  const multiData = appendDataChunk(first, Int16Array.from([1]));
  const result = await validateAsrAudio(
    new File([multiData], "multi-data.wav", { type: "audio/wav" }),
  );

  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "audio_too_long");
});

test("audio upload validation rejects trailing bytes outside a complete chunk", async () => {
  const wav = encodeWav(Int16Array.from([0, 120, -120]), ASR_SAMPLE_RATE);
  const malformed = new Uint8Array(wav.byteLength + 1);
  malformed.set(new Uint8Array(wav));
  new DataView(malformed.buffer).setUint32(4, malformed.byteLength - 8, true);

  const result = await validateAsrAudio(
    new File([malformed], "trailing.wav", { type: "audio/wav" }),
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_wav");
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
