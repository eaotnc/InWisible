import assert from "node:assert/strict";
import { test } from "node:test";
import {
  guardPaidRoute,
  isSameOrigin,
  jsonNoStore,
  takeRateLimit,
} from "../app/lib/api-security";

test("same-origin requests are accepted and cross-origin requests are rejected", () => {
  const sameOrigin = new Request("https://nui.example/api/listen", {
    headers: { Origin: "https://nui.example" },
  });
  const crossOrigin = new Request("https://nui.example/api/listen", {
    headers: { Origin: "https://attacker.example" },
  });

  assert.equal(isSameOrigin(sameOrigin), true);
  assert.equal(isSameOrigin(crossOrigin), false);
});

test("rate limits are scoped per route and client", () => {
  const request = new Request("https://nui.example/api/protected-test", {
    headers: { "x-forwarded-for": "203.0.113.7" },
  });
  const policy = { limit: 2, windowMs: 1_000 };

  assert.equal(takeRateLimit("test-say", request, policy, 10_000).allowed, true);
  assert.equal(takeRateLimit("test-say", request, policy, 10_100).allowed, true);

  const blocked = takeRateLimit("test-say", request, policy, 10_200);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);

  assert.equal(takeRateLimit("test-chat", request, policy, 10_200).allowed, true);
  assert.equal(takeRateLimit("test-say", request, policy, 11_001).allowed, true);
});

test("paid route guard returns a structured no-store rejection", async () => {
  const request = new Request("https://nui.example/api/chat", {
    headers: { Origin: "https://attacker.example" },
  });

  const response = guardPaidRoute(request, "test-cross-origin", { limit: 1 });
  assert.ok(response);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.deepEqual(await response.json(), {
    code: "forbidden",
    error: "Cross-origin requests are not allowed.",
  });
});

test("JSON helper always overrides cacheable headers", () => {
  const response = jsonNoStore(
    { ok: true },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
});
