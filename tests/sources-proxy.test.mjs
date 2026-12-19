import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/sources.js";

function context(path = "/api/sources?limit=12&page=1", method = "GET", fetcher = async (request) => new Response(JSON.stringify({ ok: true, url: request.url }), { status: 200 })) {
  return {
    request: new Request("https://woe.example" + path, { method, headers: { Accept: "application/json" } }),
    env: { WOE_API: { fetch: fetcher } },
  };
}

test("source proxy forwards the read-only request and query through WOE_API binding", async () => {
  let forwarded;
  const response = await onRequest(context("/api/sources?limit=12&page=1", "GET", async (request) => {
    forwarded = request;
    return new Response(JSON.stringify({ data: [], pagination: { total: 335 } }), { status: 200 });
  }));
  assert.equal(response.status, 200);
  assert.equal(new URL(forwarded.url).pathname, "/api/sources");
  assert.equal(new URL(forwarded.url).search, "?limit=12&page=1");
  assert.equal(new URL(forwarded.url).origin, "https://world-exchange-api.internal");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { data: [], pagination: { total: 335 } });
});

test("source proxy rejects write methods before calling the service binding", async () => {
  let called = false;
  const ctx = context("/api/sources", "POST", async () => { called = true; });
  const response = await onRequest(ctx);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("Allow"), "GET, OPTIONS");
  assert.equal(called, false);
});

test("source proxy returns a controlled error when WOE_API is not configured", async () => {
  const ctx = context();
  const response = await onRequest({ request: ctx.request, env: {} });
  assert.equal(response.status, 503);
});

test("source proxy returns a controlled 502 when the service binding fails", async () => {
  const ctx = context("/api/sources", "GET", async () => { throw new Error("unavailable"); });
  const response = await onRequest(ctx);
  assert.equal(response.status, 502);
});
