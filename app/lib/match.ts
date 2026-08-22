import { pinyin } from "pinyin-pro";
import type { Word } from "./curriculum";

export type MatchLevel = "correct" | "close" | "miss" | "silent";

export type MatchResult = {
  level: MatchLevel;
  heard: string;
  heardPinyin: string;
};

/**
 * How far the rime may drift and still count as "close". The learner is a Thai
 * six-year-old, not a native speaker, so 猫 spoken as 喵 should encourage rather
 * than reject. The initial consonant must still match, otherwise unrelated
 * words land within one edit of each other and everything scores "close".
 */
export const CLOSE_RIME_DISTANCE = 1;

/** Longest first so `zh`/`ch`/`sh` win over `z`/`c`/`s`. */
const INITIALS = [
  "zh", "ch", "sh",
  "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h",
  "j", "q", "x", "r", "z", "c", "s", "y", "w",
];

const NOISE = /[\s\p{P}\p{S}]/gu;

type Syllable = { initial: string; rime: string };

function syllables(text: string, withTone: boolean): string[] {
  return pinyin(text, {
    toneType: withTone ? "num" : "none",
    type: "array",
    nonZh: "consecutive",
  })
    .flatMap((part) => part.split(/\s+/))
    .map((part) => part.replace(NOISE, "").toLowerCase())
    .filter(Boolean);
}

function split(syllable: string): Syllable {
  const initial = INITIALS.find((candidate) => syllable.startsWith(candidate)) ?? "";
  return { initial, rime: syllable.slice(initial.length) };
}

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

function nearlySounds(heard: string[], target: string[]): boolean {
  if (target.length === 0 || heard.length < target.length) return false;
  const wanted = target.map(split);

  for (let start = 0; start + target.length <= heard.length; start += 1) {
    const window = heard.slice(start, start + target.length).map(split);
    const alike = window.every(
      (syllable, i) =>
        syllable.initial === wanted[i].initial &&
        editDistance(syllable.rime, wanted[i].rime) <= CLOSE_RIME_DISTANCE,
    );
    if (alike) return true;
  }
  return false;
}

export function matchAnswer(heardRaw: string, target: Word): MatchResult {
  const heard = heardRaw.replace(NOISE, "").trim();
  const heardPinyin = heard ? syllables(heard, false).join(" ") : "";

  if (!heard) return { level: "silent", heard: "", heardPinyin: "" };
  if (heard.includes(target.hanzi)) return { level: "correct", heard, heardPinyin };

  const toned = (text: string) => syllables(text, true).join("");
  if (toned(heard).includes(toned(target.hanzi))) {
    return { level: "correct", heard, heardPinyin };
  }

  if (nearlySounds(syllables(heard, false), syllables(target.hanzi, false))) {
    return { level: "close", heard, heardPinyin };
  }

  return { level: "miss", heard, heardPinyin };
}
