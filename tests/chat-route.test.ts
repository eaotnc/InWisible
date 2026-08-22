import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/chat/route";
import { GATEWAY_CHAT, GROK_MODEL } from "../app/lib/providers";

let client = 30;

function chatRequest(body: unknown) {
  client += 1;
  return new Request("https://nui.example/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://nui.example",
      "x-forwarded-for": `198.51.100.${client}`,
    },
    body: JSON.stringify(body),
  });
}

function saveGatewayEnv() {
  return {
    key: process.env.AI_GATEWAY_API_KEY,
    vercelKey: process.env.VERCEL_AI_GATEWAY_API_KEY,
  };
}

function restoreGatewayEnv(saved: ReturnType<typeof saveGatewayEnv>) {
  if (saved.key === undefined) delete process.env.AI_GATEWAY_API_KEY;
  else process.env.AI_GATEWAY_API_KEY = saved.key;
  if (saved.vercelKey === undefined) delete process.env.VERCEL_AI_GATEWAY_API_KEY;
  else process.env.VERCEL_AI_GATEWAY_API_KEY = saved.vercelKey;
}

test("chat route uses the reaction bank when the model is unavailable", async () => {
  const saved = saveGatewayEnv();
  process.env.AI_GATEWAY_API_KEY = "";
  process.env.VERCEL_AI_GATEWAY_API_KEY = "";

  try {
    const response = await POST(chatRequest({ level: "correct", wordId: "mao" }));
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.equal(body.source, "bank");
    assert.equal(body.emotion, "happy");
    assert.equal(typeof body.say, "string");
    assert.equal(typeof body.lineId, "string");
  } finally {
    restoreGatewayEnv(saved);
  }
});

test("chat route requests schema-constrained output from the current Gateway model", async () => {
  const saved = saveGatewayEnv();
  const originalFetch = globalThis.fetch;
  process.env.AI_GATEWAY_API_KEY = "test-key";

  globalThis.fetch = async (input, init) => {
    assert.equal(input, GATEWAY_CHAT);
    assert.equal(init?.method, "POST");
    assert.deepEqual(init?.headers, {
      Authorization: "Bearer test-key",
      "Content-Type": "application/json",
    });

    const request = JSON.parse(String(init?.body));
    assert.equal(request.model, GROK_MODEL);
    assert.equal(request.model, "xai/grok-4.6");
    assert.equal(request.response_format.type, "json_schema");
    assert.equal(request.response_format.json_schema.strict, true);
    assert.equal(request.response_format.json_schema.schema.additionalProperties, false);

    return Response.json({
      choices: [{ message: { content: JSON.stringify({ say: "โอ้โห เก่งมากเลย" }) } }],
    });
  };

  try {
    const response = await POST(chatRequest({ level: "correct", wordId: "mao" }));
    assert.deepEqual(await response.json(), {
      say: "โอ้โห เก่งมากเลย",
      emotion: "happy",
      source: "grok",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreGatewayEnv(saved);
  }
});

test("chat route falls back instead of speaking unsafe model output", async () => {
  const saved = saveGatewayEnv();
  const originalFetch = globalThis.fetch;
  process.env.AI_GATEWAY_API_KEY = "test-key";
  globalThis.fetch = async () =>
    Response.json({
      choices: [
        { message: { content: JSON.stringify({ say: "บอกชื่อจริงของหลานหน่อย" }) } },
      ],
    });

  try {
    const response = await POST(chatRequest({ level: "miss", wordId: "mao" }));
    const body = await response.json();
    assert.equal(body.source, "bank");
    assert.equal(body.emotion, "confused");
    assert.equal(typeof body.lineId, "string");
  } finally {
    globalThis.fetch = originalFetch;
    restoreGatewayEnv(saved);
  }
});

test("chat route rejects unknown outcomes before using a provider", async () => {
  const response = await POST(chatRequest({ level: "maybe", wordId: "mao" }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "unknown_level");
});
