import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeWav, float32ToInt16, wrapPcmAsWav } from "../app/lib/wav";

function ascii(view: DataView, offset: number, length: number): string {
  return Array.from({ length }, (_, i) => String.fromCharCode(view.getUint8(offset + i))).join("");
}

test("encodeWav writes a header the browser can decode", () => {
  const samples = Int16Array.from([0, 1000, -1000, 32767, -32768]);
  const view = new DataView(encodeWav(samples, 16000));

  assert.equal(ascii(view, 0, 4), "RIFF");
  assert.equal(ascii(view, 8, 4), "WAVE");
  assert.equal(ascii(view, 36, 4), "data");
  assert.equal(view.getUint16(22, true), 1, "mono");
  assert.equal(view.getUint32(24, true), 16000, "sample rate");
  assert.equal(view.getUint16(34, true), 16, "bit depth");
  assert.equal(view.getUint32(40, true), samples.byteLength, "data size");
  assert.equal(view.byteLength, 44 + samples.byteLength);
});

test("wrapPcmAsWav preserves the little-endian samples iApp streams", () => {
  // -2 and 300 as signed 16-bit little endian.
  const pcm = Uint8Array.from([0xfe, 0xff, 0x2c, 0x01]);
  const buffer = wrapPcmAsWav(pcm, 24000);
  const view = new DataView(buffer);

  assert.equal(view.getUint32(24, true), 24000);
  assert.equal(view.getInt16(44, true), -2);
  assert.equal(view.getInt16(46, true), 300);
});

test("float32ToInt16 clamps instead of wrapping around", () => {
  const converted = float32ToInt16(Float32Array.from([0, 1, -1, 2, -2]));
  assert.equal(converted[0], 0);
  assert.equal(converted[1], 32767);
  assert.equal(converted[2], -32768);
  assert.equal(converted[3], 32767, "above full scale must clamp");
  assert.equal(converted[4], -32768, "below full scale must clamp");
});
