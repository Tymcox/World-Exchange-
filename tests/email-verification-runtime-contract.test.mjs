import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../workers/world-exchange-api.js", import.meta.url), "utf8");
const verificationPage = await readFile(new URL("../verify-email.html", import.meta.url), "utf8");

test("registration creates a pending account without an authenticated session", () => {
  const start = worker.indexOf("async function handleRegister");
  const end = worker.indexOf("\nasync function handleLogin", start);
  const register = worker.slice(start, end);
  assert.match(register, /status\) VALUES[\s\S]*'pending'/);
  assert.match(register, /await issueVerificationEmail/);
  assert.doesNotMatch(register, /createSession|Set-Cookie/);
});

test("pending, suspended, and closed accounts cannot log in", () => {
  assert.match(worker, /user\.status !== "active"/);
  assert.match(worker, /if \(!safeEqual\(candidate, user\.password_hash\) \|\| user\.status !== "active"\)/);
});

test("verification tokens are cryptographically random, hashed, expiring, and single-use", () => {
  assert.match(worker, /new Uint8Array\(32\)/);
  assert.match(worker, /const tokenHash = await sha256\(token\)/);
  assert.match(worker, /token_hash, expires_at, created_at/);
  assert.match(worker, /VERIFICATION_TTL_SECONDS = 60 \* 60 \* 24/);
  assert.match(worker, /consumed_at IS NULL AND expires_at > \?/);
  assert.match(worker, /env\.DB\.batch\(\[/);
  assert.match(worker, /email_verified_at = \?/);
});

test("verification and resend routes are wired and rate limited", () => {
  assert.match(worker, /path === "\/api\/auth\/verify-email"/);
  assert.match(worker, /path === "\/api\/auth\/resend-verification"/);
  assert.match(worker, /rateLimitPair\(request, env, "verify"/);
  assert.match(worker, /rateLimitPair\(request, env, "resend"/);
  assert.match(worker, /VERIFICATION_RESEND_COOLDOWN_SECONDS = 60/);
});
test("verification mail uses only a configured HTTPS origin and a provider service binding", () => {
  assert.match(worker, /url\.protocol !== "https:"/);
  assert.match(worker, /env\.APP_ORIGIN/);
  assert.match(worker, /env\.EMAIL_DELIVERY\.fetch/);
  assert.match(worker, /Never log provider errors here/);
});

test("Worker rejects missing or mismatched Origin on state-changing requests", () => {
  assert.match(worker, /return Boolean\(origin\) && origin === new URL\(request\.url\)\.origin/);
});


test("verification email points to a localized page that posts the token and removes it from browser history", () => {
  assert.match(worker, /new URL\("\/verify-email\.html", origin\)/);
  assert.match(worker, /link\.hash = token/);
  assert.match(verificationPage, /fetch\("\/api\/auth\/verify-email"/);
  assert.match(verificationPage, /url\.hash\.slice\(1\)/);
  assert.match(verificationPage, /name="referrer" content="no-referrer"/);
  assert.match(verificationPage, /history\.replaceState/);
  assert.match(verificationPage, /startsWith\("de"\)/);
  assert.match(verificationPage, /startsWith\("en"\)/);
});

test("resend form remains functional when the verification link is missing or malformed", () => {
  const resendHandler = verificationPage.indexOf('resendForm.addEventListener("submit"');
  const invalidTokenGuard = verificationPage.indexOf('if (!/^[A-Za-z0-9_-]{43}$/.test(token))');
  assert.notEqual(resendHandler, -1, "resend form handler must exist");
  assert.notEqual(invalidTokenGuard, -1, "invalid-token guard must exist");
  assert.ok(resendHandler < invalidTokenGuard, "resend handler must be registered before the invalid-token early return");
});
