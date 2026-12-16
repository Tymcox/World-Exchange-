import test from "node:test";
import assert from "node:assert/strict";
import adapter from "../workers/email-delivery-resend.js";

const env = {
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "WORLD OF EXCHANGE <verify@example.com>",
  EMAIL_DELIVERY_TOKEN: "internal-test-token-with-sufficient-length",
};
const payload = {
  to: "customer@example.net",
  subject: "Verify your email",
  text: "Open the verification link.",
  html: "<p>Open the verification link.</p>",
};
const request = (body = payload, path = "/send", method = "POST") => new Request(
  `https://email-delivery.internal${path}`,
  { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.EMAIL_DELIVERY_TOKEN}` }, body: method === "POST" ? JSON.stringify(body) : undefined },
);

test("Resend adapter forwards a constrained transactional message", async () => {
  const originalFetch = globalThis.fetch;
  let sent;
  globalThis.fetch = async (url, init) => {
    sent = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
  };
  try {
    const response = await adapter.fetch(request(), env);
    assert.equal(response.status, 202);
    assert.deepEqual(await response.json(), { accepted: true });
    assert.equal(sent.url, "https://api.resend.com/emails");
    assert.equal(sent.init.headers.Authorization, "Bearer re_test_key");
    assert.deepEqual(sent.body.to, ["customer@example.net"]);
    assert.equal(sent.body.from, env.EMAIL_FROM);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("adapter rejects requests outside its internal send route", async () => {
  const response = await adapter.fetch(request(payload, "/anything"), env);
  assert.equal(response.status, 404);
});

test("adapter refuses to send without provider credentials or a valid sender", async () => {
  const noKey = await adapter.fetch(request(), { EMAIL_DELIVERY_TOKEN: env.EMAIL_DELIVERY_TOKEN, EMAIL_FROM: env.EMAIL_FROM });
  const noInternalAuth = await adapter.fetch(new Request("https://email-delivery.internal/send", { method: "POST", body: JSON.stringify(payload) }), env);
  const noSender = await adapter.fetch(request(), { RESEND_API_KEY: env.RESEND_API_KEY, EMAIL_DELIVERY_TOKEN: env.EMAIL_DELIVERY_TOKEN, EMAIL_FROM: "bad sender" });
  assert.equal(noKey.status, 503);
  assert.equal(noInternalAuth.status, 401);
  assert.equal(noSender.status, 503);
});

test("adapter rejects malformed and oversized message fields", async () => {
  const badRecipient = await adapter.fetch(request({ ...payload, to: "not-an-email" }), env);
  const badSubject = await adapter.fetch(request({ ...payload, subject: "hello\r\nBcc: victim@example.net" }), env);
  const large = await adapter.fetch(new Request("https://email-delivery.internal/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.EMAIL_DELIVERY_TOKEN}` },
    body: "x".repeat(17000),
  }), env);
  assert.equal(badRecipient.status, 400);
  assert.equal(badSubject.status, 400);
  assert.equal(large.status, 413);
});

test("provider failures are sanitized and never expose provider response bodies", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("sensitive provider diagnostics", { status: 401 });
  try {
    const response = await adapter.fetch(request(), env);
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /sensitive provider diagnostics/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("adapter enforces the byte limit while streaming without Content-Length", async () => {
  let providerCalled = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { providerCalled = true; throw new Error("must not reach provider"); };
  try {
    const bytes = new Uint8Array(16385);
    const req = new Request("https://email-delivery.internal/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.EMAIL_DELIVERY_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
      duplex: "half",
    });
    assert.equal(req.headers.get("Content-Length"), null);
    const response = await adapter.fetch(req, env);
    assert.equal(response.status, 413);
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("adapter enforces the byte limit for multibyte UTF-8 input", async () => {
  const req = new Request("https://email-delivery.internal/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.EMAIL_DELIVERY_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: "€".repeat(6000) }),
  });
  const response = await adapter.fetch(req, env);
  assert.equal(response.status, 413);
});
