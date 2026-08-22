import assert from "node:assert/strict";
import { test } from "node:test";
import { CURRICULUM, hasBundledWordAudio, wordById } from "../app/lib/curriculum";

test("curriculum contains 200 complete, uniquely addressable words", () => {
  assert.equal(CURRICULUM.length, 200);
  assert.equal(new Set(CURRICULUM.map((word) => word.id)).size, CURRICULUM.length);
  assert.equal(new Set(CURRICULUM.map((word) => word.hanzi)).size, CURRICULUM.length);

  for (const word of CURRICULUM) {
    assert.match(word.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(word.hanzi, /^\p{Script=Han}+$/u);
    assert.match(word.pinyin, /^[\p{Letter}'’]+$/u);
    assert.notEqual(word.thai.trim(), "");
    assert.notEqual(word.emoji.trim(), "");
    assert.equal(wordById(word.id), word);
  }
});

test("the original voice-game vocabulary keeps its stable ids", () => {
  assert.deepEqual(
    ["niu", "mao", "gou", "yu", "niao", "mama", "baba", "shui", "fan", "hong", "da", "xiao"].map(
      (id) => wordById(id)?.hanzi,
    ),
    ["牛", "猫", "狗", "鱼", "鸟", "妈妈", "爸爸", "水", "饭", "红", "大", "小"],
  );
  assert.equal(CURRICULUM.filter(hasBundledWordAudio).length, 200);
});
