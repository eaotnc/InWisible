import assert from "node:assert/strict";
import { test } from "node:test";
import { validateModelReaction } from "../app/lib/model-reaction";

test("model reactions accept one short Thai sentence and normalize spacing", () => {
  assert.equal(
    validateModelReaction("  โอ้โห\tเก่งมากเลย นุ้ยจำได้แล้ว!  "),
    "โอ้โห เก่งมากเลย นุ้ยจำได้แล้ว!",
  );
});

test("model reactions reject non-Thai text, emoji, and multiple lines", () => {
  assert.equal(validateModelReaction("เก่งมาก 猫"), null);
  assert.equal(validateModelReaction("great มาก"), null);
  assert.equal(validateModelReaction("เก่งมาก 🐮"), null);
  assert.equal(validateModelReaction("เก่งมาก\nลองอีกนะ"), null);
});

test("model reactions reject personal-data prompts and multiple sentences", () => {
  assert.equal(validateModelReaction("บอกชื่อจริงของหลานหน่อย"), null);
  assert.equal(validateModelReaction("หลานอยู่โรงเรียนไหน"), null);
  assert.equal(validateModelReaction("เก่งมาก! ลองอีกนะ!"), null);
});

test("model reactions enforce the character and word limits", () => {
  assert.equal(validateModelReaction("ก".repeat(161)), null);
  assert.equal(validateModelReaction(Array.from({ length: 21 }, () => "เก่ง").join(" ")), null);
});
