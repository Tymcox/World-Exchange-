import { handleCreateDraftListing, handleListMyDrafts, handleUpdateDraftListing, handleDeleteDraftListing } from "./listings-api.js";

const PASSWORD_ITERATIONS = 310000;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const RATE_WINDOW_SECONDS = 15 * 60;
const RATE_MAX_ATTEMPTS = 10;

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });

function cookieOptions(maxAge) {
  return `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return null;
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return base64url(new Uint8Array(digest));
}

async function derivePassword(password, salt, pepper, iterations = PASSWORD_ITERATIONS) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password + pepper),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64url(salt), iterations },
    material,
    256,
  );
  return base64url(new Uint8Array(bits));
}

function safeEqual(a, b) {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

async function audit(env, actorId, action, entityType, entityId, metadata = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(crypto.randomUUID(), actorId, action, entityType, entityId, JSON.stringify(metadata)).run();
}

function checkOrigin(request) {
  const origin = request.headers.get("Origin");
  return Boolean(origin) && origin === new URL(request.url).origin;
}

async function incrementRateLimit(env, bucketKey) {
  const now = Math.floor(Date.now() / 1000);
  // One atomic UPSERT prevents parallel requests from all observing the same
  // counter value and slipping past the configured limit.
  const row = await env.DB.prepare(
    "INSERT INTO auth_rate_limits (bucket_key, window_started_at, attempts) VALUES (?, ?, 1) ON CONFLICT(bucket_key) DO UPDATE SET window_started_at = CASE WHEN excluded.window_started_at - auth_rate_limits.window_started_at >= ? THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END, attempts = CASE WHEN excluded.window_started_at - auth_rate_limits.window_started_at >= ? THEN 1 ELSE auth_rate_limits.attempts + 1 END RETURNING attempts",
  ).bind(bucketKey, now, RATE_WINDOW_SECONDS, RATE_WINDOW_SECONDS).first();
  // Use a five-minute, database-gated cleanup window. The fixed maintenance
  // bucket makes concurrent requests in the same window elect only one pruner;
  // unlike a modulo-equals-zero check, cleanup does not depend on a request
  // arriving during a single second. The 24-hour retention is far beyond the
  // 15-minute enforcement window and does not affect active throttles.
  const cleanupWindow = Math.floor(now / 300) * 300;
  const cleanupGate = await env.DB.prepare(
    "INSERT INTO auth_rate_limits (bucket_key, window_started_at, attempts) VALUES ('__maintenance__:auth-rate-limit-prune', ?, 1) ON CONFLICT(bucket_key) DO UPDATE SET window_started_at = excluded.window_started_at, attempts = 1 WHERE auth_rate_limits.window_started_at < excluded.window_started_at RETURNING bucket_key",
  ).bind(cleanupWindow).first().catch(() => null);
  if (cleanupGate) {
    const tokenRetentionCutoff = new Date((now - 7 * 86400) * 1000).toISOString();
    await Promise.all([
      env.DB.prepare(
        "DELETE FROM auth_rate_limits WHERE bucket_key <> '__maintenance__:auth-rate-limit-prune' AND window_started_at < ?",
      ).bind(now - 86400).run().catch(() => {}),
      env.DB.prepare(
        "DELETE FROM email_verification_tokens WHERE (consumed_at IS NOT NULL AND consumed_at < ?) OR expires_at < ?",
      ).bind(tokenRetentionCutoff, tokenRetentionCutoff).run().catch(() => {}),
      env.DB.prepare(
        "DELETE FROM password_setup_tokens WHERE (consumed_at IS NOT NULL AND consumed_at < ?) OR expires_at < ?",
      ).bind(tokenRetentionCutoff, tokenRetentionCutoff).run().catch(() => {}),
      // Remove only expired sessions, in bounded batches. The expiry predicate
      // makes concurrent cleanup safe and never touches a still-valid session.
      env.DB.prepare(
        "DELETE FROM sessions WHERE id IN (SELECT id FROM sessions WHERE expires_at < ? ORDER BY expires_at LIMIT 100)",
      ).bind(new Date(now * 1000).toISOString()).run().catch(() => {}),
    ]);
  }
  return Number(row?.attempts || 0) <= RATE_MAX_ATTEMPTS;
}

async function rateLimit(request, env, identity) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = await sha256(`${env.PASSWORD_PEPPER}:ip:${ip}:${identity}`);
  return await incrementRateLimit(env, key);
}

async function rateLimitIdentity(env, identity) {
  const key = await sha256(`${env.PASSWORD_PEPPER}:identity:${identity}`);
  return await incrementRateLimit(env, key);
}

async function rateLimitPair(request, env, scope, identity) {
  if (!(await rateLimit(request, env, `${scope}:ip`))) return false;
  return await rateLimitIdentity(env, `${scope}:${identity}`);
}

async function createSession(userId, env) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = base64url(tokenBytes);
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  await env.DB.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
  ).bind(crypto.randomUUID(), userId, tokenHash, expiresAt).run();
  return token;
}

async function currentUser(request, env) {
  const token = readCookie(request, "__Host-woe_session");
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    "SELECT u.id, u.email_normalized AS email, u.status, u.email_verified_at, p.display_name, p.first_name, p.last_name, p.country_code, p.locale, s.id AS session_id FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN user_profiles p ON p.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1",
  ).bind(tokenHash, new Date().toISOString()).first();
  // Invalidate legacy sessions created before email verification was introduced.
  if (!row || row.status !== "active" || !row.email_verified_at) return null;
  await env.DB.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), row.session_id).run();
  return row;
}


const VERIFICATION_TTL_SECONDS = 60 * 60 * 24;
const VERIFICATION_RESEND_COOLDOWN_SECONDS = 60;

function verificationOrigin(env) {
  if (typeof env.APP_ORIGIN !== "string") return null;
  try {
    const url = new URL(env.APP_ORIGIN);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

async function issueVerificationEmail(user, env) {
  const origin = verificationOrigin(env);
  if (!origin || !env.EMAIL_DELIVERY_TOKEN || !env.EMAIL_DELIVERY || typeof env.EMAIL_DELIVERY.fetch !== "function") return false;

  const cooldown = new Date(Date.now() - VERIFICATION_RESEND_COOLDOWN_SECONDS * 1000).toISOString();

  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_SECONDS * 1000).toISOString();
  const link = new URL("/verify-email.html", origin);
  link.hash = token;

  try {
    const issuance = await env.DB.batch([
      env.DB.prepare(
        "UPDATE email_verification_tokens SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL AND NOT EXISTS (SELECT 1 FROM email_verification_tokens WHERE user_id = ? AND created_at > ?)",
      ).bind(createdAt, user.id, user.id, cooldown),
      env.DB.prepare(
        "INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at, created_at) SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM email_verification_tokens WHERE user_id = ? AND created_at > ?)",
      ).bind(crypto.randomUUID(), user.id, tokenHash, expiresAt, createdAt, user.id, cooldown),
    ]);
    if (Number(issuance?.[1]?.meta?.changes || 0) !== 1) return false;

    const response = await env.EMAIL_DELIVERY.fetch(new Request("https://email-delivery.internal/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.EMAIL_DELIVERY_TOKEN || ""}`,
      },
      body: JSON.stringify({
        to: user.email,
        subject: "Ověření e-mailu | WORLD OF EXCHANGE",
        text: `Dokončete ověření e-mailu otevřením tohoto odkazu: ${link.toString()}\nOdkaz platí 24 hodin a lze jej použít pouze jednou.`,
        html: `<p>Dokončete ověření e-mailu kliknutím na odkaz:</p><p><a href="${link.toString()}">Ověřit e-mail</a></p><p>Odkaz platí 24 hodin a lze jej použít pouze jednou.</p>`,
      }),
    }));
    return response.ok;
  } catch {
    // Never log provider errors here: they may echo the verification URL/token.
    return false;
  }
}

async function readAuthJson(request) {
  const reader = request.body?.getReader();
  const chunks = [];
  let totalBytes = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > 16384) {
        await reader.cancel();
        const error = new Error("request_body_too_large");
        error.code = "REQUEST_BODY_TOO_LARGE";
        throw error;
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

async function parseAuthBody(request) {
  try {
    return { body: await readAuthJson(request), tooLarge: false };
  } catch (error) {
    if (error?.code === "REQUEST_BODY_TOO_LARGE") return { body: null, tooLarge: true };
    return { body: null, tooLarge: false };
  }
}

async function handleVerifyEmail(request, env) {
  const parsed = await parseAuthBody(request);
  if (parsed.tooLarge) return json({ error: "Požadavek je příliš velký." }, 413);
  const body = parsed.body;
  const token = typeof body?.token === "string" ? body.token : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return json({ error: "Odkaz není platný nebo již vypršel." }, 400);

  const tokenHash = await sha256(token);
  if (!(await rateLimitPair(request, env, "verify", tokenHash))) {
    return json({ error: "Příliš mnoho pokusů. Zkuste to později." }, 429);
  }

  const now = new Date().toISOString();
  // consumed_at doubles as a per-request marker. A random 128-bit fractional
  // suffix prevents concurrent redemptions from sharing token-consumption ownership.
  const consumptionMarker = now.replace(/\.(\d{3})Z$/, (_, millis) => `.${millis}${crypto.randomUUID().replace(/-/g, "")}Z`);
  const setupToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const setupTokenHash = await sha256(setupToken);
  const setupExpiresAt = new Date(Date.now() + PASSWORD_SETUP_TTL_SECONDS * 1000).toISOString();
  const results = await env.DB.batch([
    env.DB.prepare("UPDATE email_verification_tokens SET consumed_at = ? WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ? AND EXISTS (SELECT 1 FROM users WHERE users.id = email_verification_tokens.user_id AND users.status = 'pending')").bind(consumptionMarker, tokenHash, now),
    env.DB.prepare("UPDATE users SET email_verified_at = ? WHERE status = 'pending' AND id = (SELECT user_id FROM email_verification_tokens WHERE token_hash = ? AND consumed_at = ?)").bind(now, tokenHash, consumptionMarker),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = (SELECT user_id FROM email_verification_tokens WHERE token_hash = ? AND consumed_at = ?)").bind(tokenHash, consumptionMarker),
    env.DB.prepare("DELETE FROM password_setup_tokens WHERE user_id = (SELECT user_id FROM email_verification_tokens WHERE token_hash = ? AND consumed_at = ?) AND consumed_at IS NULL").bind(tokenHash, consumptionMarker),
    env.DB.prepare("INSERT INTO password_setup_tokens (id, user_id, token_hash, expires_at, created_at) SELECT ?, user_id, ?, ?, ? FROM email_verification_tokens WHERE token_hash = ? AND consumed_at = ? AND EXISTS (SELECT 1 FROM users WHERE users.id = email_verification_tokens.user_id AND users.status = 'pending' AND users.email_verified_at = ?)").bind(crypto.randomUUID(), setupTokenHash, setupExpiresAt, now, tokenHash, consumptionMarker, now),
  ]);

  if (Number(results?.[0]?.meta?.changes || 0) !== 1 ||
      Number(results?.[1]?.meta?.changes || 0) !== 1 ||
      Number(results?.[4]?.meta?.changes || 0) !== 1) {
    return json({ error: "Odkaz není platný nebo již vypršel." }, 400);
  }

  const user = await env.DB.prepare("SELECT id FROM users WHERE id = (SELECT user_id FROM password_setup_tokens WHERE token_hash = ? AND created_at = ?) LIMIT 1").bind(setupTokenHash, now).first();
  if (user) {
    try { await audit(env, user.id, "account.email_verified", "user", user.id); }
    catch { console.error("WOE verification audit write failed"); }
  }
  return json({ ok: true, passwordSetupRequired: true, passwordSetupToken: setupToken, notice: "E-mail byl ověřen. Nyní si nastavte vlastní heslo." });
}

const PASSWORD_SETUP_TTL_SECONDS = 60 * 60 * 24;

async function handleSetPassword(request, env) {
  const parsed = await parseAuthBody(request);
  if (parsed.tooLarge) return json({ error: "Požadavek je příliš velký." }, 413);
  const body = parsed.body;
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || password.length < 12 || password.length > 128) {
    return json({ error: "Odkaz nebo heslo není platné. Heslo musí mít 12 až 128 znaků." }, 400);
  }
  const tokenHash = await sha256(token);
  if (!(await rateLimitPair(request, env, "password-setup", tokenHash))) {
    return json({ error: "Příliš mnoho pokusů. Ověřte e-mail znovu." }, 429);
  }

  const salt = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = await derivePassword(password, salt, env.PASSWORD_PEPPER);
  const now = new Date().toISOString();
  // Give this redemption exclusive ownership of the consumed token. A shared
  // millisecond timestamp would let a concurrent batch match another request.
  const consumptionMarker = now.replace(/\.(\d{3})Z$/, (_, millis) => `.${millis}${crypto.randomUUID().replace(/-/g, "")}Z`);
  const results = await env.DB.batch([
    env.DB.prepare("UPDATE password_setup_tokens SET consumed_at = ? WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ? AND EXISTS (SELECT 1 FROM users WHERE users.id = password_setup_tokens.user_id AND users.status = 'pending' AND users.email_verified_at IS NOT NULL)").bind(consumptionMarker, tokenHash, now),
    env.DB.prepare("UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ?, status = 'active' WHERE status = 'pending' AND email_verified_at IS NOT NULL AND id = (SELECT user_id FROM password_setup_tokens WHERE token_hash = ? AND consumed_at = ?)").bind(passwordHash, salt, PASSWORD_ITERATIONS, tokenHash, consumptionMarker),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = (SELECT user_id FROM password_setup_tokens WHERE token_hash = ? AND consumed_at = ?)").bind(tokenHash, consumptionMarker),
    env.DB.prepare("INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) SELECT ?, user_id, 'account.password_set', 'user', user_id, '{}', ? FROM password_setup_tokens WHERE token_hash = ? AND consumed_at = ? AND EXISTS (SELECT 1 FROM users WHERE users.id = password_setup_tokens.user_id AND users.status = 'active')").bind(crypto.randomUUID(), now, tokenHash, consumptionMarker),
  ]);
  if (Number(results?.[0]?.meta?.changes || 0) !== 1 || Number(results?.[1]?.meta?.changes || 0) !== 1) {
    return json({ error: "Odkaz pro nastavení hesla není platný nebo již vypršel. Ověřte e-mail znovu." }, 400);
  }
  return json({ ok: true, notice: "Heslo bylo nastaveno. Nyní se můžete přihlásit." });
}

async function handleResendVerification(request, env, ctx) {
  const parsed = await parseAuthBody(request);
  if (parsed.tooLarge) return json({ error: "Požadavek je příliš velký." }, 413);
  const body = parsed.body;
  if (typeof body?.email !== "string" || body.email.length > 254) {
    return json({ notice: "Pokud účet vyžaduje ověření, pošleme na uvedenou adresu další instrukce." }, 202);
  }

  const email = body.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ notice: "Pokud účet vyžaduje ověření, pošleme na uvedenou adresu další instrukce." }, 202);
  }
  if (!(await rateLimit(request, env, "resend"))) {
    return json({ notice: "Pokud účet vyžaduje ověření, pošleme na uvedenou adresu další instrukce." }, 202);
  }

  // Resolve the account and send mail after the generic response is returned.
  // This prevents response latency from revealing whether an address is pending.
  const deliveryTask = (async () => {
    const user = await env.DB.prepare(
      "SELECT id, email_normalized AS email, status FROM users WHERE email_normalized = ? AND status = 'pending' LIMIT 1",
    ).bind(email).first();
    if (user) await issueVerificationEmail(user, env);
  })();
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(deliveryTask);
  else deliveryTask.catch(() => {});

  return json({ notice: "Pokud účet vyžaduje ověření, pošleme na uvedenou adresu další instrukce." }, 202);
}

async function handleRegister(request, env, ctx) {
  const parsed = await parseAuthBody(request);
  if (parsed.tooLarge) return json({ error: "Požadavek je příliš velký." }, 413);
  const body = parsed.body;
  if (!body || typeof body.email !== "string") {
    return json({ error: "Vyplňte e-mailovou adresu." }, 400);
  }

  const email = body.email.trim().toLowerCase();
  const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : null;

  if (typeof body?.email !== "string" || body.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Zadejte platnou e-mailovou adresu." }, 400);
  }
  if (!(await rateLimitPair(request, env, "register", email))) {
    return json({ error: "Příliš mnoho pokusů. Zkuste to později." }, 429);
  }

  // Keep the response path independent of account existence. No password
  // is accepted or stored until the mailbox owner completes verification.
  const dummySalt = base64url(crypto.getRandomValues(new Uint8Array(16)));
  await derivePassword("registration-response-work", dummySalt, env.PASSWORD_PEPPER);
  const userId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  const registrationTask = (async () => {
    try {
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO users (id, email_normalized, display_name, status) VALUES (?, ?, ?, 'pending')",
        ).bind(userId, email, displayName),
        env.DB.prepare("INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)").bind(userId, displayName),
        env.DB.prepare(
          "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).bind(crypto.randomUUID(), userId, "account.created", "user", userId, JSON.stringify({ status: "pending" }), createdAt),
      ]);
    } catch (error) {
      if (!String(error).toLowerCase().includes("unique")) throw error;
      // Duplicate registration intentionally follows the same background path.
    }

    const candidate = await env.DB.prepare(
      "SELECT id, email_normalized AS email, status FROM users WHERE email_normalized = ? LIMIT 1",
    ).bind(email).first();
    if (candidate?.status === "pending") await issueVerificationEmail(candidate, env);
  })();

  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(registrationTask);
  else registrationTask.catch(() => {});
  return json({
    notice: "Pokud lze účet vytvořit, pošleme na uvedenou adresu instrukce k ověření.",
  }, 202);
}
async function handleLogin(request, env, ctx) {
  const parsed = await parseAuthBody(request);
  if (parsed.tooLarge) return json({ error: "Požadavek je příliš velký." }, 413);
  const body = parsed.body;
  if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
    return json({ error: "Zkontrolujte přihlašovací údaje." }, 400);
  }
  const email = body.email.trim().toLowerCase();
  // IP-only blocking prevents an attacker from locking a victim out by email.
  if (!(await rateLimit(request, env, "login"))) {
    return json({ error: "Příliš mnoho pokusů. Zkuste to později." }, 429);
  }

  const user = await env.DB.prepare(
    "SELECT id, email_normalized AS email, password_hash, password_salt, password_iterations, status, email_verified_at FROM users WHERE email_normalized = ? LIMIT 1",
  ).bind(email).first();

  if (!user || body.password.length > 128 || user.status !== "active" || !user.password_hash || !user.password_salt || !user.email_verified_at) {
    const dummySalt = base64url(new Uint8Array(16));
    await derivePassword(body.password.slice(0, 128), dummySalt, env.PASSWORD_PEPPER);
    if (user) {
      const auditTask = audit(env, user.id, "auth.login_failed", "user", user.id).catch(() => {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(auditTask);
    }
    return json({ error: "Neplatný e-mail nebo heslo." }, 401);
  }
  const candidate = await derivePassword(body.password, user.password_salt, env.PASSWORD_PEPPER, user.password_iterations || PASSWORD_ITERATIONS);
  if (!safeEqual(candidate, user.password_hash) || user.status !== "active") {
    // Preserve the security audit trail without adding account-specific D1
    // work to the HTTP response path.
    const auditTask = audit(env, user.id, "auth.login_failed", "user", user.id)
      .catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(auditTask);
    return json({ error: "Neplatný e-mail nebo heslo." }, 401);
  }

  const token = await createSession(user.id, env);
  await audit(env, user.id, "auth.login", "user", user.id);
  return json({ user: { id: user.id, email: user.email, status: user.status } }, 200, {
    "Set-Cookie": `__Host-woe_session=${token}; ${cookieOptions(SESSION_TTL_SECONDS)}`,
  });
}

async function handleLogout(request, env) {
  const token = readCookie(request, "__Host-woe_session");
  if (token) {
    const tokenHash = await sha256(token);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": `__Host-woe_session=; ${cookieOptions(0)}` });
}

/**
 * WORLD OF EXCHANGE: read-only source directory route.
 *
 * Integration in the existing Worker:
 *   import { handleSourcesRequest } from "./sources-api.js";
 *   if (request.method === "GET" && path === "/api/sources") {
 *     return await handleSourcesRequest(request, env);
 *   }
 *
 * Requires the existing D1 binding: env.DB.
 * No writes, external fetches, or partner integrations are performed here.
 */
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;
const MAX_QUERY_LENGTH = 120;
const MAX_FILTER_LENGTH = 80;

const sourcesJson = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      ...headers,
    },
  });

function boundedInteger(value, fallback, min, max) {
  if (value === null || value === "") return fallback;
  if (!/^[0-9]+$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) return null;
  return number;
}

function boundedText(value, maxLength) {
  if (value === null || value === "") return "";
  if (value.length > maxLength) return null;
  return value.trim();
}

async function handleSourcesRequest(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Accept, Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (request.method !== "GET") {
    return sourcesJson({ error: "Method not allowed", allowed: ["GET", "OPTIONS"] }, 405, {
      Allow: "GET, OPTIONS",
    });
  }

  if (!env.DB) return sourcesJson({ error: "Source database is not configured" }, 503);

  const url = new URL(request.url);
  const limit = boundedInteger(url.searchParams.get("limit"), DEFAULT_LIMIT, 1, MAX_LIMIT);
  const page = boundedInteger(url.searchParams.get("page"), 1, 1, 1000000);
  const offsetParam = url.searchParams.get("offset");
  const offset = offsetParam === null
    ? (page === null ? null : (page - 1) * (limit || DEFAULT_LIMIT))
    : boundedInteger(offsetParam, 0, 0, 100000000);
  const q = boundedText(url.searchParams.get("q"), MAX_QUERY_LENGTH);
  const region = boundedText(url.searchParams.get("region"), MAX_FILTER_LENGTH);
  const type = boundedText(url.searchParams.get("type"), MAX_FILTER_LENGTH);

  if (limit === null || page === null || offset === null || q === null || region === null || type === null) {
    return sourcesJson({
      error: "Invalid query parameter",
      limits: { limit: [1, MAX_LIMIT], page: [1, 1000000], queryLength: MAX_QUERY_LENGTH },
    }, 400);
  }

  const conditions = [];
  const values = [];
  if (region) {
    conditions.push("region = ?");
    values.push(region);
  }
  if (type) {
    conditions.push("source_type = ?");
    values.push(type);
  }
  if (q) {
    conditions.push("(name LIKE ? OR region LIKE ? OR source_type LIKE ?)");
    values.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
  const countSql = `SELECT COUNT(*) AS total FROM sources${where}`;
  const listSql = `SELECT id, name, region, source_type, access_method, access_status, listing_import, direct_bidding, commission_status, public_url, country_code, locale, currency_code, categories_json, verified_at, updated_at FROM sources${where} ORDER BY region ASC, name COLLATE NOCASE ASC LIMIT ? OFFSET ?`;

  try {
    const [countResult, listResult] = await Promise.all([
      env.DB.prepare(countSql).bind(...values).first(),
      env.DB.prepare(listSql).bind(...values, limit, offset).all(),
    ]);
    const total = Number(countResult?.total || 0);
    const sources = listResult?.results || [];
    return sourcesJson({
      data: sources,
      pagination: {
        page: Math.floor(offset / limit) + 1,
        limit,
        offset,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: offset + sources.length < total,
        hasPreviousPage: offset > 0,
      },
      filters: { q: q || null, region: region || null, type: type || null },
      meta: { readOnly: true, source: "WORLD OF EXCHANGE D1 registry" },
    });
  } catch (error) {
    console.error("WOE sources query failed", error);
    return sourcesJson({ error: "Unable to read source directory" }, 500, {
      "Cache-Control": "no-store",
    });
  }
}


export default {
  async fetch(request, env, ctx) {
    try {
      if (!env.DB || !env.PASSWORD_PEPPER) {
        return json({ error: "Server není nakonfigurován. Chybí databáze nebo bezpečnostní tajemství." }, 503);
      }

      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, "") || "/";
      if (path === "/api/sources" && (request.method === "GET" || request.method === "OPTIONS")) return await handleSourcesRequest(request, env);
      if (request.method === "OPTIONS") return new Response(null, { status: 204 });
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && !checkOrigin(request)) {
        return json({ error: "Požadavek z nedůvěryhodného původu byl odmítnut." }, 403);
      }

      if (request.method === "GET" && path === "/api/health") {
        return json({ ok: true, service: "world-of-exchange-api" });
      }
      if (request.method === "GET" && path === "/api/listings/mine") {
        const user = await currentUser(request, env);
        if (!user) return json({ error: "Active verified account required" }, 401);
        if (user.status !== "active" || !user.email_verified_at) return json({ error: "Active verified account required" }, 403);
        if (!(await rateLimitPair(request, env, "listing-read", user.id))) {
          return json({ error: "Too many listing requests. Try again later." }, 429);
        }
        return await handleListMyDrafts(request, env, user);
      }

      if (request.method === "POST" && path === "/api/listings/drafts") {
        const user = await currentUser(request, env);
        if (!user) return json({ error: "Active verified account required" }, 401);
        if (!(await rateLimitPair(request, env, "listing-draft", user.id))) {
          return json({ error: "Too many listing attempts. Try again later." }, 429);
        }
        return await handleCreateDraftListing(request, env, user);
      }

      const draftMatch = path.match(/^\/api\/listings\/drafts\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i);
      if (draftMatch && ["PUT", "DELETE"].includes(request.method)) {
        const user = await currentUser(request, env);
        if (!user) return json({ error: "Active verified account required" }, 401);
        if (!(await rateLimitPair(request, env, "listing-draft-mutate", user.id))) {
          return json({ error: "Too many listing changes. Try again later." }, 429);
        }
        const listingId = draftMatch[1];
        return request.method === "PUT"
          ? await handleUpdateDraftListing(request, env, user, listingId)
          : await handleDeleteDraftListing(request, env, user, listingId);
      }

      if (request.method === "POST" && path === "/api/auth/register") return await handleRegister(request, env, ctx);
      if (request.method === "POST" && path === "/api/auth/login") return await handleLogin(request, env, ctx);
      if (request.method === "POST" && path === "/api/auth/logout") return await handleLogout(request, env);
      if (request.method === "POST" && path === "/api/auth/verify-email") return await handleVerifyEmail(request, env);
      if (request.method === "POST" && path === "/api/auth/set-password") return await handleSetPassword(request, env);
      if (request.method === "POST" && path === "/api/auth/resend-verification") return await handleResendVerification(request, env, ctx);
      if (request.method === "GET" && path === "/api/auth/me") {
        const user = await currentUser(request, env);
        if (!user) return json({ user: null }, 200);
        return json({ user: {
          id: user.id, email: user.email, status: user.status,
          displayName: user.display_name, firstName: user.first_name,
          lastName: user.last_name, countryCode: user.country_code, locale: user.locale,
        } });
      }
      return json({ error: "Endpoint nebyl nalezen." }, 404);
    } catch (error) {
      console.error("WOE API error", error);
      return json({ error: "Interní chyba serveru." }, 500);
    }
  },
};
