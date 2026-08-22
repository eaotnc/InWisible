/**
 * WAV helpers shared by both audio directions:
 * - iApp TTS streams raw PCM that needs a header before it can be played.
 * - The microphone is captured as raw PCM because iApp ASR rejects the
 *   `audio/webm` that `MediaRecorder` produces in Chrome.
 */

const HEADER_BYTES = 44;

export function encodeWav(
  pcm: Int16Array,
  sampleRate: number,
  channels = 1,
): ArrayBuffer {
  const dataBytes = pcm.byteLength;
  const buffer = new ArrayBuffer(HEADER_BYTES + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  new Uint8Array(buffer, HEADER_BYTES).set(new Uint8Array(pcm.buffer, pcm.byteOffset, dataBytes));
  return buffer;
}

/** Wraps the raw signed 16-bit little-endian mono stream returned by iApp TTS. */
export function wrapPcmAsWav(pcm: Uint8Array, sampleRate = 24000): ArrayBuffer {
  const samples = new Int16Array(pcm.length >> 1);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = (pcm[i * 2] | (pcm[i * 2 + 1] << 8)) << 16 >> 16;
  }
  return encodeWav(samples, sampleRate);
}

export function float32ToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, input[i]));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}
