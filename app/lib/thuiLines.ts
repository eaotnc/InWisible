import { CURRICULUM, hasBundledWordAudio, wordById } from "./curriculum";
import type { Word } from "./curriculum";
import type { MatchLevel } from "./match";

export type Line = { id: string; text: string };

/**
 * Every line has a stable id so `scripts/generate-audio.ts` can render it ahead
 * of time. Runtime code only chooses from reviewed lines, keeping the demo fast,
 * deterministic, and independent of speech-provider credentials.
 *
 * Lines must never contain Chinese characters: Thui speaks Thai and plays a
 * separate Mandarin model recording so the learner hears a native voice.
 */
const REACTIONS: Record<MatchLevel, string[]> = {
  correct: [
    "โอ้โห เก่งมากเลยหลาน พี่ทุยตุ้ยจำได้แล้ว",
    "ใช่เลย หลานเก่งกว่าพี่อีกนะเนี่ย",
    "ถูกต้องเลย ขอบคุณที่สอนพี่นะ",
    "เยี่ยมไปเลย พี่จดไว้ในสมองแล้ว",
  ],
  close: [
    "เกือบแล้ว เสียงสูงต่ำยังไม่ตรง ลองฟังเพื่อนจีนอีกทีนะ",
    "ใกล้มากเลย ลองพูดตามอีกรอบนะหลาน",
    "คล้ายแล้วแหละ แต่ยังไม่เป๊ะ ฟังอีกทีนะ",
  ],
  miss: [
    "เอ๊ะ ยังไม่ใช่แฮะ ไม่เป็นไร มาฟังพร้อมกันนะ",
    "อุ๊ย พี่ว่ายังไม่ถูกนะ ลองใหม่ด้วยกัน",
    "ไม่เป็นไรเลย พี่ก็ลืมเหมือนกัน ฟังนี่นะ",
  ],
  silent: [
    "หลานอยู่ไหม พี่ไม่ได้ยินอะไรเลย",
    "เงียบจัง กดปุ่มแล้วพูดดัง ๆ ใส่ไมค์นะ",
  ],
};

export const FILLERS: Line[] = [
  { id: "filler-1", text: "อืมม เดี๋ยวนะ" },
  { id: "filler-2", text: "ขอพี่คิดแป๊บ" },
  { id: "filler-3", text: "อือออ" },
];

export const GREETING: Line = {
  id: "greet",
  text: "หวัดดีหลาน พี่ทุยตุ้ยเองนะ วันนี้มาช่วยพี่จำคำภาษาจีนหน่อยได้ไหม",
};

export const SUMMARY: Line = {
  id: "summary",
  text: "วันนี้หลานสอนพี่ทุยตุ้ยเยอะมากเลย ขอบคุณนะ",
};

export const REPEAT_PROMPT: Line = {
  id: "repeat-prompt",
  text: "พูดตามพี่ได้เลย",
};

export const LAST_CHANCE: Line = {
  id: "last-chance",
  text: "ครั้งสุดท้ายแล้วนะหลาน ฟังดี ๆ แล้วพูดตามพี่",
};

export function askLine(word: Word): Line {
  return {
    id: `teach-${word.id}`,
    text: `ฟังนะหลาน คำว่า ${word.thai} ภาษาจีนเสียงแบบนี้`,
  };
}

export function reactionLine(level: MatchLevel, seed = Math.random()): Line {
  const options = reactionLines(level);
  const index = Math.min(options.length - 1, Math.floor(seed * options.length));
  return options[index];
}

export function reactionLines(level: MatchLevel): Line[] {
  return REACTIONS[level].map((text, index) => ({
    id: `${level}-${index + 1}`,
    text,
  }));
}

/** Whether the repository currently contains a bundled Thai clip for a line. */
export function hasBundledLineAudio(line: Line): boolean {
  if (!line.id.startsWith("ask-")) return true;
  const word = wordById(line.id.slice("ask-".length));
  return Boolean(word && hasBundledWordAudio(word));
}

/** Everything the pre-generation script needs to render, in one place. */
export function allPregeneratedLines(): Line[] {
  const reactions = (Object.keys(REACTIONS) as MatchLevel[]).flatMap((level) =>
    reactionLines(level),
  );
  return [
    GREETING,
    SUMMARY,
    REPEAT_PROMPT,
    LAST_CHANCE,
    ...FILLERS,
    ...reactions,
    ...CURRICULUM.map(askLine),
  ];
}
