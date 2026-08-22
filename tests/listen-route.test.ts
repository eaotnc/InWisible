import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/listen/route";
import { CURRICULUM } from "../app/lib/curriculum";

function listenRequest(
  form: FormData,
  origin = "https://nui.example",
  client = "198.51.100.12",
) {
  return new Request("https://nui.example/api/listen", {
    method: "POST",
    headers: { Origin: origin, "x-forwarded-for": client },
    body: form,
  });
}

test("listen route scores browser transcripts without a provider", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫");

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.deepEqual(await response.json(), {
    level: "correct",
    score: 100,
    reason: "exact_hanzi",
    heard: "猫",
    heardPinyin: "mao",
  });
});

test("listen route scores an exact browser transcript for every seeded word", async () => {
  for (const [index, word] of CURRICULUM.entries()) {
    const form = new FormData();
    form.append("wordId", word.id);
    form.append("text", word.hanzi);

    const response = await POST(
      listenRequest(form, "https://nui.example", `203.0.113.${index + 1}`),
    );
    assert.equal(response.status, 200, word.id);
    assert.equal((await response.json()).level, "correct", word.id);
  }
});

test("listen route rejects cross-origin attempts before parsing", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫");

  const response = await POST(listenRequest(form, "https://attacker.example"));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "forbidden");
});

test("listen route bounds browser transcripts", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("text", "猫".repeat(121));

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).code, "text_too_long");
});

test("listen route rejects audio uploads", async () => {
  const form = new FormData();
  form.append("wordId", "mao");
  form.append("audio", new File(["audio"], "answer.webm", { type: "audio/webm" }));

  const response = await POST(listenRequest(form));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "invalid_attempt");
});

test("listen route rejects duplicate transcript fields", async () => {
  const duplicateText = new FormData();
  duplicateText.append("wordId", "mao");
  duplicateText.append("text", "猫");
  duplicateText.append("text", "狗");

  const duplicateResponse = await POST(listenRequest(duplicateText));
  assert.equal(duplicateResponse.status, 400);
  assert.equal((await duplicateResponse.json()).code, "invalid_attempt");
});
