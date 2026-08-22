import { pinyin } from "pinyin-pro";
import type { Word } from "./curriculum";

export type MatchLevel = "correct" | "close" | "miss" | "silent";
export type MatchReason =
  | "empty"
  | "exact_hanzi"
  | "exact_pronunciation"
  | "tone_difference"
  | "near_pronunciation"
  | "different_word";

export type MatchResult = {
  level: MatchLevel;
  score: number;
  reason: MatchReason;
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
  if (target.length === 0 || heard.length !== target.length) return false;
  const wanted = target.map(split);
  return heard.map(split).every(
    (syllable, i) =>
      syllable.initial === wanted[i].initial &&
      editDistance(syllable.rime, wanted[i].rime) <= CLOSE_RIME_DISTANCE,
  );
}

const ANSWER_PREFIXES = ["我说的是", "答案是", "这个是", "这是", "我说", "是"];
const ANSWER_SUFFIXES = ["呀", "啊", "呢", "吧"];

/**
 * Accept a short child-friendly answer frame without treating a target that is
 * merely contained inside another vocabulary word as correct. For example,
 * `是猫` may answer 猫, while `熊猫` must not.
 */
function answerCandidates(heard: string): string[] {
  const candidates = new Set([heard]);
  for (const prefix of ANSWER_PREFIXES) {
    if (heard.startsWith(prefix) && heard.length > prefix.length) {
      candidates.add(heard.slice(prefix.length));
    }
  }
  for (const candidate of [...candidates]) {
    for (const suffix of ANSWER_SUFFIXES) {
      if (candidate.endsWith(suffix) && candidate.length > suffix.length) {
        candidates.add(candidate.slice(0, -suffix.length));
      }
    }
  }
  return [...candidates];
}

export function matchAnswer(heardRaw: string, target: Word): MatchResult {
  const heard = heardRaw.replace(NOISE, "").trim();
  const heardPinyin = heard ? syllables(heard, false).join(" ") : "";

  if (!heard) {
    return { level: "silent", score: 0, reason: "empty", heard: "", heardPinyin: "" };
  }
  const candidates = answerCandidates(heard);
  if (candidates.includes(target.hanzi)) {
    return { level: "correct", score: 100, reason: "exact_hanzi", heard, heardPinyin };
  }

  const toned = (text: string) => syllables(text, true).join("");
  if (candidates.some((candidate) => toned(candidate) === toned(target.hanzi))) {
    return {
      level: "correct",
      score: 100,
      reason: "exact_pronunciation",
      heard,
      heardPinyin,
    };
  }

  const targetSyllables = syllables(target.hanzi, false);
  if (
    candidates.some((candidate) =>
      nearlySounds(syllables(candidate, false), targetSyllables),
    )
  ) {
    const sameSyllables = candidates.some((candidate) => {
      const candidateSyllables = syllables(candidate, false);
      return (
        candidateSyllables.length === targetSyllables.length &&
        candidateSyllables.every((syllable, index) => syllable === targetSyllables[index])
      );
    });
    return {
      level: "close",
      score: sameSyllables ? 80 : 60,
      reason: sameSyllables ? "tone_difference" : "near_pronunciation",
      heard,
      heardPinyin,
    };
  }

  return { level: "miss", score: 0, reason: "different_word", heard, heardPinyin };
}
