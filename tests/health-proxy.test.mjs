import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/health.js";

function context({ method = "GET", binding = true } = {}) {
  const request = new Request("https://woe.example/api/health?probe=1", { method });
  return {
    request,
    env: binding ? { WOE_API: { fetch: async request => new Response(JSON.stringify({
      ok: true,
      service: "world-of-exchange-api",
      path: new URL(request.url).pathname,
      search: new URL(request.url).search,
    }), { status: 200, headers: { "Content-Type": "application/json" } }) } } : {},
  };
}

test("health proxy forwards GET to the internal API health endpoint", async () => {
  let forwarded;
  const { request } = context();
  const response = await onRequest({
    request,
    env: { WOE_API: { fetch: async upstream => {
      forwarded = upstream;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    } } },
  });
  assert.equal(response.status, 200);
  assert.equal(forwarded.method, "GET");
  assert.equal(new URL(forwarded.url).origin, "https://world-exchange-api.internal");
  assert.equal(new URL(forwarded.url).pathname, "/api/health");
  assert.equal(new URL(forwarded.url).search, "?probe=1");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.deepEqual(await response.json(), { ok: true });
});

test("health proxy rejects non-GET methods", async () => {
  const { request, env } = context({ method: "POST" });
  const response = await onRequest({ request, env });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("Allow"), "GET");
});

test("health proxy returns 503 when the service binding is missing", async () => {
  const { request, env } = context({ binding: false });
  const response = await onRequest({ request, env });
  assert.equal(response.status, 503);
});

test("health proxy returns a controlled 502 when the upstream is unavailable", async () => {
  const { request } = context();
  const response = await onRequest({ request, env: { WOE_API: { fetch: async () => { throw new Error("offline"); } } } });
  assert.equal(response.status, 502);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});
