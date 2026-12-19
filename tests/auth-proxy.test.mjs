import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/auth/[[path]].js";

const originalFetch = globalThis.fetch;

function context(path, { method = "GET", origin = "https://woe.example", cookie } = {}) {
  const headers = new Headers();
  if (origin) headers.set("Origin", origin);
  if (cookie) headers.set("Cookie", cookie);
  if (method === "POST") headers.set("Content-Type", "application/json");
  return {
    request: new Request(`https://woe.example${path}`, {
      method,
      headers,
      ...(method === "POST" ? { body: JSON.stringify({ email: "test@example.com" }) } : {}),
    }),
    env: { WOE_API: { fetch: (upstreamRequest) => globalThis.fetch(upstreamRequest) } },
  };
}

test("auth proxy rejects paths outside its explicit allowlist", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const response = await onRequest(context("/api/auth/not-allowed"));
    assert.equal(response.status, 404);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auth proxy rejects cross-origin state-changing requests before forwarding", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const response = await onRequest(context("/api/auth/login", {
      method: "POST",
      origin: "https://attacker.example",
    }));
    assert.equal(response.status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auth proxy rejects state-changing requests with no Origin header", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const response = await onRequest(context("/api/auth/register", {
      method: "POST",
      origin: null,
    }));
    assert.equal(response.status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auth proxy rejects a different port or scheme in the Origin header", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    for (const origin of ["http://woe.example", "https://woe.example:444"]) {
      const response = await onRequest(context("/api/auth/logout", {
        method: "POST",
        origin,
      }));
      assert.equal(response.status, 403);
    }
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auth proxy rejects methods outside GET and POST", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const request = new Request("https://woe.example/api/auth/me", { method: "DELETE" });
    const response = await onRequest({ request });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("Allow"), "GET, POST");
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("same-origin auth request forwards session cookie and preserves upstream Set-Cookie", async () => {
  let forwarded;
  globalThis.fetch = async (request) => {
    forwarded = request;
    return new Response(JSON.stringify({ user: { status: "pending" } }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": "woe_session=opaque; Path=/; HttpOnly; Secure; SameSite=Lax",
      },
    });
  };
  try {
    const response = await onRequest(context("/api/auth/me", {
      cookie: "woe_session=existing",
    }));
    assert.equal(response.status, 200);
    assert.equal(forwarded.headers.get("Cookie"), "woe_session=existing");
    assert.equal(forwarded.headers.get("Origin"), "https://world-exchange-api.internal");
    assert.match(response.headers.get("Set-Cookie") || "", /woe_session=opaque/);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
    assert.deepEqual(await response.json(), { user: { status: "pending" } });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auth proxy returns a controlled 502 when the upstream is unavailable", async () => {
  globalThis.fetch = async () => { throw new Error("upstream unavailable"); };
  try {
    const response = await onRequest(context("/api/auth/login", { method: "POST" }));
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.match((await response.json()).error, /dočasně nedostupná/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("auth proxy forwards the email verification and resend endpoints", async () => {
  const forwardedPaths = [];
  globalThis.fetch = async (request) => {
    forwardedPaths.push(new URL(request.url).pathname);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  try {
    for (const path of ["/api/auth/verify-email", "/api/auth/resend-verification", "/api/auth/set-password"]) {
      const response = await onRequest(context(path, { method: "POST" }));
      assert.equal(response.status, 200);
    }
    assert.deepEqual(forwardedPaths, [
      "/api/auth/verify-email",
      "/api/auth/resend-verification",
      "/api/auth/set-password",
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("auth proxy enforces the body limit when Content-Length is missing", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("must not fetch"); };
  try {
    const payload = new Uint8Array(16385);
    const request = new Request("https://woe.example/api/auth/register", {
      method: "POST",
      headers: {
        Origin: "https://woe.example",
        "Content-Type": "application/octet-stream",
      },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(payload);
          controller.close();
        },
      }),
      duplex: "half",
    });
    assert.equal(request.headers.get("Content-Length"), null);
    const response = await onRequest({ request });
    assert.equal(response.status, 413);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
