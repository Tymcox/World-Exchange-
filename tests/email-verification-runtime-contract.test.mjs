import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../workers/world-exchange-api.js", import.meta.url), "utf8");
const verificationPage = await readFile(new URL("../verify-email.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles.css", import.meta.url), "utf8");

test("registration creates a pending account without an authenticated session", () => {
  const start = worker.indexOf("async function handleRegister");
  const end = worker.indexOf("\nasync function handleLogin", start);
  const register = worker.slice(start, end);
  assert.match(register, /status\) VALUES[\s\S]*'pending'/);
  assert.match(register, /const registrationTask = \(async \(\) => \{/);
  assert.match(register, /await env\.DB\.batch\(\[/);
  assert.match(register, /SELECT id, email_normalized AS email, status FROM users WHERE email_normalized/);
  assert.match(register, /issueVerificationEmail\(candidate, env\)/);
  assert.match(register, /ctx\.waitUntil\(registrationTask\)/);
  assert.match(register, /else registrationTask\.catch\(\(\) => \{\}\)/);
  assert.doesNotMatch(register, /await registrationTask/);
  assert.doesNotMatch(register, /createSession|Set-Cookie/);
});

test("session cookies are host-only __Host cookies", () => {
  assert.match(worker, /readCookie\(request, "__Host-woe_session"\)/);
  assert.match(worker, /Set-Cookie": \`__Host-woe_session=/);
  assert.match(worker, /HttpOnly; Secure; SameSite=Lax; Path=\//);
  assert.doesNotMatch(worker, /Domain=/);
});

test("sessions and login require the persisted email verification marker", () => {
  assert.match(worker, /u\.email_verified_at, p\.display_name/);
  assert.match(worker, /row\.status !== "active" \|\| !row\.email_verified_at/);
  assert.match(worker, /password_iterations, status, email_verified_at FROM users/);
  assert.match(worker, /!user\.email_verified_at/);
});

test("pending, suspended, and closed accounts cannot log in", () => {
  assert.match(worker, /user\.status !== "active"/);
  assert.ok(worker.includes('user.status !== "active" || !user.email_verified_at'));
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

test("verification redemption uses a unique per-request marker and maintenance prunes token history", () => {
  const start = worker.indexOf("async function handleVerifyEmail");
  const end = worker.indexOf("const PASSWORD_SETUP_TTL_SECONDS", start);
  const verify = worker.slice(start, end);
  assert.match(verify, /const consumptionMarker = now\.replace/);
  assert.ok(verify.includes('crypto.randomUUID().replace(/-/g, "")'));
  assert.ok(verify.includes(".bind(tokenHash, consumptionMarker)"));
  assert.match(verify, /consumptionMarker, tokenHash, now/);
  assert.ok(verify.includes("WHERE token_hash = ? AND consumed_at = ?)"));
  const cleanupStart = worker.indexOf("async function incrementRateLimit");
  const cleanupEnd = worker.indexOf("async function rateLimit", cleanupStart);
  const cleanup = worker.slice(cleanupStart, cleanupEnd);
  assert.match(cleanup, /tokenRetentionCutoff/);
  assert.match(cleanup, /DELETE FROM email_verification_tokens/);
  assert.match(cleanup, /DELETE FROM password_setup_tokens/);
  assert.match(cleanup, /DELETE FROM sessions WHERE id IN/);
  assert.match(cleanup, /ORDER BY expires_at LIMIT 100/);
  assert.match(cleanup, /consumed_at IS NOT NULL AND consumed_at < \?/);
  assert.match(cleanup, /expires_at < \?/);
});

test("verification and resend routes are wired and rate limited", () => {
  assert.match(worker, /path === "\/api\/auth\/verify-email"/);
  assert.match(worker, /path === "\/api\/auth\/resend-verification"/);
  assert.match(worker, /path === "\/api\/auth\/set-password"/);
  assert.match(worker, /rateLimitPair\(request, env, "verify"/);
  assert.match(worker, /rateLimitPair\(request, env, "password-setup"/);
  assert.match(worker, /rateLimit\(request, env, "resend"\)/);
  assert.doesNotMatch(worker, /rateLimitPair\(request, env, "resend"/);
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
test("email verification token is not redeemed until the visitor explicitly clicks", () => {
  assert.match(verificationPage, /<button id="verifyButton" type="button" hidden>/);
  const clickHandler = verificationPage.indexOf('verifyButton.addEventListener("click"');
  const redeemCall = verificationPage.indexOf('fetch("/api/auth/verify-email"');
  assert.notEqual(clickHandler, -1, "verification requires an explicit click handler");
  assert.ok(redeemCall > clickHandler, "token redemption must be inside the click handler");
  assert.match(verificationPage, /Do not redeem on page load/);
  assert.match(verificationPage, /explicit click by the mailbox owner/);
});

test("resend form remains functional when the verification link is missing or malformed", () => {
  const resendHandler = verificationPage.indexOf('resendForm.addEventListener("submit"');
  const invalidTokenGuard = verificationPage.indexOf('if (!/^[A-Za-z0-9_-]{43}$/.test(token))');
  assert.notEqual(resendHandler, -1, "resend form handler must exist");
  assert.notEqual(invalidTokenGuard, -1, "invalid-token guard must exist");
  assert.ok(resendHandler < invalidTokenGuard, "resend handler must be registered before the invalid-token early return");
});


test("email verification does not activate credentials and instead issues a one-time password setup token", () => {
  const start = worker.indexOf("async function handleVerifyEmail");
  const end = worker.indexOf("async function handleResendVerification", start);
  const verify = worker.slice(start, end);
  assert.match(verify, /DELETE FROM sessions WHERE user_id = \(SELECT user_id FROM email_verification_tokens/);
  assert.match(verify, /INSERT INTO password_setup_tokens/);
  assert.match(verify, /passwordSetupRequired: true/);
  assert.doesNotMatch(verify, /UPDATE users SET status = 'active'/);
  const setupStart = worker.indexOf("async function handleSetPassword");
  const setupEnd = worker.indexOf("async function handleResendVerification", setupStart);
  const setup = worker.slice(setupStart, setupEnd);
  assert.match(setup, /UPDATE users SET password_hash = .*status = 'active'/);
  assert.match(setup, /password_setup_tokens/);
});

test("resend and registration delivery run through waitUntil to avoid account-status timing leaks", () => {
  assert.match(worker, /async function handleResendVerification\(request, env, ctx\)/);
  assert.match(worker, /async function handleRegister\(request, env, ctx\)/);
  assert.match(worker, /ctx\.waitUntil\(deliveryTask\)/);
  assert.match(worker, /ctx\.waitUntil\(registrationTask\)/);
  assert.match(worker, /async fetch\(request, env, ctx\)/);
  assert.match(worker, /handleResendVerification\(request, env, ctx\)/);
});

test("registration stores no password and login throttling is IP-only", () => {
  const start = worker.indexOf("async function handleRegister");
  const end = worker.indexOf("async function handleLogin", start);
  const register = worker.slice(start, end);
  assert.match(register, /INSERT INTO users \(id, email_normalized, display_name, status\)/);
  assert.doesNotMatch(register, /password_hash|password_salt/);
  const loginEnd = worker.indexOf("async function handleLogout", worker.indexOf("async function handleLogin"));
  const login = worker.slice(worker.indexOf("async function handleLogin"), loginEnd);
  assert.match(login, /rateLimit\(request, env, "login"\)/);
  assert.doesNotMatch(login, /rateLimitPair\(request, env, "login"/);
});

test("overlength passwords perform dummy PBKDF2 work before the generic login failure", () => {
  const start = worker.indexOf("async function handleLogin");
  const end = worker.indexOf("async function handleLogout", start);
  const login = worker.slice(start, end);
  assert.match(login, /if \(!user \|\| body\.password\.length > 128 \|\| user\.status !== "active" \|\| !user\.password_hash \|\| !user\.password_salt \|\| !user\.email_verified_at\) \{[\s\S]*?await derivePassword\(body\.password\.slice\(0, 128\), dummySalt, env\.PASSWORD_PEPPER\)/);
});

test("registration exposes a resend link and the verification page pre-fills the email", () => {
  assert.match(app, /verify-email\.html\?email=/);
  assert.match(app, /Znovu poslat ověřovací e-mail/);
  assert.match(verificationPage, /url\.searchParams\.get\("email"\)/);
  assert.match(verificationPage, /resendEmail\.value = emailFromQuery/);
});

test("auth controls respect the native hidden attribute", () => {
  assert.match(styles, /\[hidden\]\{display:none!important\}/);
});

test("account dialog localizes its dynamic copy in all supported locales", () => {
  for (const locale of ["cs:", "en:", "de:"]) assert.ok(app.includes(locale), `Missing auth locale ${locale}`);
  assert.match(app, /function applyAuthLanguage\(\)/);
  assert.match(app, /window\.addEventListener\("woe:language-change", applyAuthLanguage\)/);
  assert.match(app, /currentAuthCopy\(\)\.registrationSent/);
  assert.match(app, /currentAuthCopy\(\)\.pendingLogin/);
});

test("tablet header keeps the signed-in logout control visible", () => {
  assert.match(styles, /#auth-login-open,\.language\{display:none\}/);
  assert.doesNotMatch(styles, /\.header-actions \.button-quiet,\.language\{display:none\}/);
});

test("legacy users receive a generic email re-verification recovery link after login failure", () => {
  assert.match(app, /loginRecovery/);
  assert.match(app, /error\.status = response\.status/);
  assert.match(app, /authMode === "login" && error\.status === 401/);
  assert.match(app, /verify-email\.html\?email=/);
});

test("registration rejects malformed email before scheduling any persistence", () => {
  const start = worker.indexOf("async function handleRegister");
  const end = worker.indexOf("\nasync function handleLogin", start);
  const register = worker.slice(start, end);
  assert.ok(register.includes("/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/"));
  assert.ok(register.indexOf("test(email)") < register.indexOf("const registrationTask"));
});


test("successful email verification reveals password setup and keeps its one-time token in memory", () => {
  assert.ok(verificationPage.includes('typeof result.passwordSetupToken !== "string"'));
  assert.ok(verificationPage.includes("passwordSetupToken = result.passwordSetupToken"));
  assert.ok(verificationPage.includes("passwordForm.hidden = false"));
  assert.ok(verificationPage.includes('passwordForm.dataset.visible = "true"'));
  assert.ok(verificationPage.includes("copy.passwordPending"));
  assert.ok(verificationPage.includes("passwordSetupToken = null"));
});
