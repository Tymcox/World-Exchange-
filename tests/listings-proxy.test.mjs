import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/listings/[[path]].js";

const originalFetch = globalThis.fetch;

function context(path, { method = "GET", origin = "https://woe.example", cookie } = {}) {
  const headers = new Headers();
  if (origin) headers.set("Origin", origin);
  if (cookie) headers.set("Cookie", cookie);
  if (["POST", "PUT"].includes(method)) headers.set("Content-Type", "application/json");
  const request = new Request("https://woe.example" + path, {
    method,
    headers,
    ...(["POST", "PUT"].includes(method) ? { body: JSON.stringify({ title: "Test draft" }) } : {}),
  });
  return {
    request,
    env: { WOE_API: { fetch: request => globalThis.fetch(request) } },
  };
}

test("listing proxy allows only the two seller routes and their exact methods", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    assert.equal((await onRequest(context("/api/listings/other"))).status, 404);
    assert.equal((await onRequest(context("/api/listings/mine", { method: "POST" }))).status, 405);
    assert.equal((await onRequest(context("/api/listings/drafts"))).status, 405);
    assert.equal((await onRequest(context("/api/listings/drafts/not-a-uuid", { method: "PUT" }))).status, 404);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listing proxy rejects cross-origin or missing-Origin draft writes", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    assert.equal((await onRequest(context("/api/listings/drafts", { method: "POST", origin: "https://attacker.example" }))).status, 403);
    assert.equal((await onRequest(context("/api/listings/drafts", { method: "POST", origin: null }))).status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("same-origin proxy forwards session cookie, JSON body and internal Worker Origin", async () => {
  let forwarded;
  globalThis.fetch = async request => {
    forwarded = request;
    return new Response(JSON.stringify({ listing: { status: "draft" } }), { status: 201 });
  };
  try {
    const response = await onRequest(context("/api/listings/drafts", {
      method: "POST",
      cookie: "woe_session=opaque",
    }));
    assert.equal(response.status, 201);
    assert.equal(forwarded.headers.get("Cookie"), "woe_session=opaque");
    assert.equal(forwarded.headers.get("Origin"), "https://world-exchange-api.internal");
    assert.equal((await forwarded.json()).title, "Test draft");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("seller draft list is proxied as a same-origin GET with query string and cookie", async () => {
  let forwarded;
  globalThis.fetch = async request => {
    forwarded = request;
    return new Response(JSON.stringify({ drafts: [] }), { status: 200 });
  };
  try {
    const response = await onRequest(context("/api/listings/mine?limit=50", {
      cookie: "woe_session=opaque",
    }));
    assert.equal(response.status, 200);
    assert.equal(new URL(forwarded.url).pathname, "/api/listings/mine");
    assert.equal(new URL(forwarded.url).search, "?limit=50");
    assert.equal(forwarded.headers.get("Cookie"), "woe_session=opaque");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listing proxy allows same-origin update and delete only for UUID draft paths", async () => {
  let forwarded;
  globalThis.fetch = async request => {
    forwarded = request;
    return new Response(JSON.stringify({ updated: true }), { status: 200 });
  };
  try {
    const id = "7f2a4c10-1d3e-4a5b-8c6d-123456789abc";
    const update = await onRequest(context("/api/listings/drafts/" + id, { method: "PUT", cookie: "woe_session=opaque" }));
    assert.equal(update.status, 200);
    assert.equal(forwarded.method, "PUT");
    assert.equal(forwarded.headers.get("Cookie"), "woe_session=opaque");
    const remove = await onRequest(context("/api/listings/drafts/" + id, { method: "DELETE", cookie: "woe_session=opaque" }));
    assert.equal(remove.status, 200);
    assert.equal(forwarded.method, "DELETE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listing proxy rejects cross-origin update and delete requests", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const id = "7f2a4c10-1d3e-4a5b-8c6d-123456789abc";
    assert.equal((await onRequest(context("/api/listings/drafts/" + id, { method: "PUT", origin: "https://attacker.example" }))).status, 403);
    assert.equal((await onRequest(context("/api/listings/drafts/" + id, { method: "DELETE", origin: "https://attacker.example" }))).status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listing proxy enforces the request body limit", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const payload = new Uint8Array(16385);
    const request = new Request("https://woe.example/api/listings/drafts", {
      method: "POST",
      headers: { Origin: "https://woe.example", "Content-Type": "application/octet-stream" },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(payload);
          controller.close();
        },
      }),
      duplex: "half",
    });
    const response = await onRequest({ request, env: { WOE_API: { fetch: globalThis.fetch } } });
    assert.equal(response.status, 413);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
