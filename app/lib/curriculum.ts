export type Word = {
  /** Slug used as the pre-generated audio filename. */
  id: string;
  hanzi: string;
  pinyin: string;
  thai: string;
  emoji: string;
};

/**
 * A closed vocabulary. The cow may only ever ask about these words, which
 * guarantees a pre-generated Mandarin recording exists for every prompt and
 * keeps the model from inventing words the app cannot pronounce.
 */
export const CURRICULUM: Word[] = [
  { id: "niu", hanzi: "牛", pinyin: "niú", thai: "วัว", emoji: "🐮" },
  { id: "mao", hanzi: "猫", pinyin: "māo", thai: "แมว", emoji: "🐱" },
  { id: "gou", hanzi: "狗", pinyin: "gǒu", thai: "หมา", emoji: "🐶" },
  { id: "yu", hanzi: "鱼", pinyin: "yú", thai: "ปลา", emoji: "🐟" },
  { id: "niao", hanzi: "鸟", pinyin: "niǎo", thai: "นก", emoji: "🐦" },
  { id: "mama", hanzi: "妈妈", pinyin: "māma", thai: "แม่", emoji: "👩" },
  { id: "baba", hanzi: "爸爸", pinyin: "bàba", thai: "พ่อ", emoji: "👨" },
  { id: "shui", hanzi: "水", pinyin: "shuǐ", thai: "น้ำ", emoji: "💧" },
  { id: "fan", hanzi: "饭", pinyin: "fàn", thai: "ข้าว", emoji: "🍚" },
  { id: "hong", hanzi: "红", pinyin: "hóng", thai: "สีแดง", emoji: "🍎" },
  { id: "da", hanzi: "大", pinyin: "dà", thai: "ใหญ่", emoji: "🐘" },
  { id: "xiao", hanzi: "小", pinyin: "xiǎo", thai: "เล็ก", emoji: "🐭" },
];

export const WORDS_PER_ROUND = 5;

export function wordById(id: string): Word | undefined {
  return CURRICULUM.find((w) => w.id === id);
}

export function zhAudioUrl(word: Word): string {
  return `/audio/zh/${word.id}.mp3?v=yunyang`;
}
