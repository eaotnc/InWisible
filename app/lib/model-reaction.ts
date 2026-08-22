const MAX_REACTION_CHARACTERS = 160;
const MAX_REACTION_WORDS = 20;

const THAI_REACTION = /^[\u0E00-\u0E7F \t.,!?…]+$/u;
const PERSONAL_DATA_TERMS =
  /ชื่อ(?:จริง|เล่น)?|อายุ|โรงเรียน|ที่อยู่|บ้านอยู่|เบอร์(?:โทรศัพท์|โทร)?|หมายเลขโทรศัพท์|อีเมล|ไลน์|เฟซบุ๊ก/u;

/**
 * Treat model output as untrusted. A prompt asks for these constraints too,
 * but only this deterministic gate decides whether a line can reach the voice model.
 */
export function validateModelReaction(value: unknown): string | null {
  if (typeof value !== "string" || /[\r\n]/u.test(value)) return null;

  const line = value.normalize("NFC").trim().replace(/[ \t]+/gu, " ");
  if (!line || Array.from(line).length > MAX_REACTION_CHARACTERS) return null;
  if (!THAI_REACTION.test(line)) return null;
  if (line.split(/\s+/u).length > MAX_REACTION_WORDS) return null;
  if (PERSONAL_DATA_TERMS.test(line)) return null;

  const sentenceMarks = line.match(/[.!?…]/gu) ?? [];
  if (sentenceMarks.length > 1) return null;
  if (sentenceMarks.length === 1 && !/[.!?…]$/u.test(line)) return null;

  return line;
}
