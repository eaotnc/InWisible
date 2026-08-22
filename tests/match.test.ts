import assert from "node:assert/strict";
import { test } from "node:test";
import { CURRICULUM, wordById } from "../app/lib/curriculum";
import { matchAnswer } from "../app/lib/match";

const mao = wordById("mao")!;
const mama = wordById("mama")!;
const shui = wordById("shui")!;

test("exact character is correct", () => {
  assert.deepEqual(
    { level: matchAnswer("猫", mao).level, score: matchAnswer("猫", mao).score },
    { level: "correct", score: 100 },
  );
});

test("the target inside a longer utterance is still correct", () => {
  assert.equal(matchAnswer("是猫", mao).level, "correct");
  assert.equal(matchAnswer("答案是猫", mao).level, "correct");
  assert.equal(matchAnswer("猫呀", mao).level, "correct");
  assert.equal(matchAnswer("猫。", mao).level, "correct");
});

test("every seeded word scores correctly without cross-vocabulary false positives", () => {
  for (const target of CURRICULUM) {
    assert.equal(matchAnswer(target.hanzi, target).level, "correct", target.id);
    assert.equal(matchAnswer(`答案是${target.hanzi}`, target).level, "correct", target.id);

    for (const differentWord of CURRICULUM) {
      if (differentWord.id === target.id) continue;
      assert.notEqual(
        matchAnswer(differentWord.hanzi, target).level,
        "correct",
        `${differentWord.id} must not score correct for ${target.id}`,
      );
    }
  }
});

test("multi-syllable words match", () => {
  assert.equal(matchAnswer("妈妈", mama).level, "correct");
});

test("right syllable with the wrong tone is close, not correct", () => {
  // 毛 is máo against the target māo.
  assert.deepEqual(
    { level: matchAnswer("毛", mao).level, score: matchAnswer("毛", mao).score },
    { level: "close", score: 80 },
  );
});

test("a nearby rime with the same initial is close", () => {
  // 喵 (miāo) is what a child imitating a cat often produces.
  assert.deepEqual(
    { level: matchAnswer("喵", mao).level, score: matchAnswer("喵", mao).score },
    { level: "close", score: 60 },
  );
});

test("bare pinyin without tone is close", () => {
  assert.equal(matchAnswer("mao", mao).level, "close");
});

test("an unrelated word with a similar rime is a miss, not close", () => {
  // hǎo sits one edit from mao; only the initial keeps them apart.
  assert.equal(matchAnswer("你好", mao).level, "miss");
});

test("a different word entirely is a miss", () => {
  assert.deepEqual(
    { level: matchAnswer("狗", mao).level, score: matchAnswer("狗", mao).score },
    { level: "miss", score: 0 },
  );
  // 火 (huǒ) shares the tone but not the initial.
  assert.equal(matchAnswer("火", shui).level, "miss");
});

test("a longer vocabulary word containing the target is not correct", () => {
  assert.notEqual(matchAnswer("熊猫", mao).level, "correct");
  assert.notEqual(matchAnswer("牛奶", wordById("niu")!).level, "correct");
  assert.notEqual(matchAnswer("不是", wordById("yes")!).level, "correct");
  assert.notEqual(matchAnswer("汽车", wordById("drink")!).level, "correct");
});

test("a tone-only difference is close even across words", () => {
  // 谁 (shuí) against 水 (shuǐ): the child produced the right syllable.
  assert.equal(matchAnswer("谁", shui).level, "close");
});

test("thai speech does not accidentally score", () => {
  assert.equal(matchAnswer("แมว", mao).level, "miss");
});

test("nothing heard is silent rather than wrong", () => {
  assert.deepEqual(
    { level: matchAnswer("", mao).level, score: matchAnswer("", mao).score },
    { level: "silent", score: 0 },
  );
  assert.equal(matchAnswer("   ", mao).level, "silent");
});

test("the transcript and its pinyin come back for the UI", () => {
  const result = matchAnswer("猫", mao);
  assert.equal(result.heard, "猫");
  assert.equal(result.heardPinyin, "mao");
});
