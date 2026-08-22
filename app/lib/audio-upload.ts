export const MAX_ASR_AUDIO_BYTES = 1_000_000;
export const ASR_SAMPLE_RATE = 16_000;
export const MAX_ASR_AUDIO_SECONDS = 5;

const PCM16_BYTES_PER_SAMPLE = 2;
const MAX_ASR_PCM_BYTES =
  ASR_SAMPLE_RATE * PCM16_BYTES_PER_SAMPLE * MAX_ASR_AUDIO_SECONDS;

const WAV_MIME_TYPES = new Set(["audio/wav", "audio/x-wav", "audio/wave"]);

export type AudioValidationError =
  | "empty_audio"
  | "audio_too_large"
  | "audio_too_long"
  | "unsupported_audio"
  | "invalid_wav";

export type AudioValidationResult =
  | { ok: true }
  | { ok: false; code: AudioValidationError; status: number; error: string };

export async function validateAsrAudio(file: File): Promise<AudioValidationResult> {
  if (file.size === 0) {
    return { ok: false, code: "empty_audio", status: 400, error: "Audio is empty." };
  }

  if (file.size > MAX_ASR_AUDIO_BYTES) {
    return {
      ok: false,
      code: "audio_too_large",
      status: 413,
      error: "Audio exceeds the one megabyte limit.",
    };
  }

  const mimeType = file.type.toLowerCase().split(";")[0];
  if (!WAV_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      code: "unsupported_audio",
      status: 415,
      error: "Only PCM16 mono 16 kHz WAV attempts are accepted.",
    };
  }

  if (file.size < 44) {
    return { ok: false, code: "invalid_wav", status: 400, error: "WAV header is missing." };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...bytes.slice(start, end));

  if (ascii(0, 4) !== "RIFF" || ascii(8, 12) !== "WAVE") {
    return { ok: false, code: "invalid_wav", status: 400, error: "WAV header is invalid." };
  }

  if (view.getUint32(4, true) + 8 !== bytes.byteLength) {
    return { ok: false, code: "invalid_wav", status: 400, error: "WAV size is invalid." };
  }

  let hasExpectedFormat = false;
  let hasAudioData = false;
  let pcmBytes = 0;
  let offset = 12;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = ascii(offset, offset + 4);
    const chunkBytes = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkBytes;
    if (chunkEnd > bytes.byteLength) {
      return { ok: false, code: "invalid_wav", status: 400, error: "WAV chunk is truncated." };
    }

    if (chunkId === "fmt ") {
      if (hasExpectedFormat || chunkBytes < 16) {
        return { ok: false, code: "invalid_wav", status: 400, error: "WAV format is invalid." };
      }
      const expectedFormat =
        view.getUint16(chunkStart, true) === 1 &&
        view.getUint16(chunkStart + 2, true) === 1 &&
        view.getUint32(chunkStart + 4, true) === ASR_SAMPLE_RATE &&
        view.getUint32(chunkStart + 8, true) === ASR_SAMPLE_RATE * PCM16_BYTES_PER_SAMPLE &&
        view.getUint16(chunkStart + 12, true) === PCM16_BYTES_PER_SAMPLE &&
        view.getUint16(chunkStart + 14, true) === 16;
      if (!expectedFormat) {
        return {
          ok: false,
          code: "invalid_wav",
          status: 400,
          error: "WAV must contain PCM16 mono audio sampled at 16 kHz.",
        };
      }
      hasExpectedFormat = true;
    } else if (chunkId === "data") {
      if (chunkBytes % PCM16_BYTES_PER_SAMPLE !== 0) {
        return { ok: false, code: "invalid_wav", status: 400, error: "WAV data is invalid." };
      }
      hasAudioData = true;
      pcmBytes += chunkBytes;
    }

    offset = chunkEnd + (chunkBytes % 2);
  }

  if (offset !== bytes.byteLength) {
    return { ok: false, code: "invalid_wav", status: 400, error: "WAV chunk is truncated." };
  }

  if (!hasExpectedFormat || !hasAudioData) {
    return {
      ok: false,
      code: "invalid_wav",
      status: 400,
      error: "WAV must contain PCM16 mono audio sampled at 16 kHz.",
    };
  }

  if (pcmBytes === 0) {
    return { ok: false, code: "empty_audio", status: 400, error: "Audio is empty." };
  }

  if (pcmBytes > MAX_ASR_PCM_BYTES) {
    return {
      ok: false,
      code: "audio_too_long",
      status: 413,
      error: `Audio exceeds the ${MAX_ASR_AUDIO_SECONDS} second limit.`,
    };
  }

  return { ok: true };
}
