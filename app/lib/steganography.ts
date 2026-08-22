// Zero-width steganography: hide arbitrary text inside ordinary-looking text
// using invisible Unicode code points, then extract it again.
//
// Encoding: the secret is UTF-8 encoded, expanded to bits, and each bit is
// written as an invisible character. A sentinel marks where the hidden payload
// begins so the reader can locate it inside otherwise-normal cover text.

const BIT_ZERO = "\u200B"; // ZERO WIDTH SPACE
const BIT_ONE = "\u200C"; // ZERO WIDTH NON-JOINER
const SENTINEL = "\u2060"; // WORD JOINER, marks the start of the payload

const BITS_PER_BYTE = 8;

function isPayloadChar(char: string): boolean {
  return char === BIT_ZERO || char === BIT_ONE;
}

export function hasHiddenMessage(text: string): boolean {
  return text.includes(SENTINEL);
}

export function encode(cover: string, secret: string): string {
  const bytes = new TextEncoder().encode(secret);
  let payload = SENTINEL;

  for (const byte of bytes) {
    for (let bit = BITS_PER_BYTE - 1; bit >= 0; bit--) {
      const isSet = (byte >> bit) & 1;
      payload += isSet ? BIT_ONE : BIT_ZERO;
    }
  }

  return cover + payload;
}

export function decode(text: string): string {
  const start = text.indexOf(SENTINEL);
  if (start === -1) {
    return "";
  }

  const bits: string[] = [];
  for (let i = start + SENTINEL.length; i < text.length; i++) {
    const char = text[i];
    if (!isPayloadChar(char)) {
      break;
    }
    bits.push(char === BIT_ONE ? "1" : "0");
  }

  const byteCount = Math.floor(bits.length / BITS_PER_BYTE);
  const bytes = new Uint8Array(byteCount);
  for (let i = 0; i < byteCount; i++) {
    const chunk = bits.slice(i * BITS_PER_BYTE, (i + 1) * BITS_PER_BYTE).join("");
    bytes[i] = parseInt(chunk, 2);
  }

  return new TextDecoder().decode(bytes);
}
