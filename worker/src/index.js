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
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

async function rateLimit(request, env, identity) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = await sha256(`${env.PASSWORD_PEPPER}:${ip}:${identity}`);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT window_started_at, attempts FROM auth_rate_limits WHERE bucket_key = ?")
    .bind(key).first();

  if (!row || now - row.window_started_at >= RATE_WINDOW_SECONDS) {
    await env.DB.prepare(
      "INSERT INTO auth_rate_limits (bucket_key, window_started_at, attempts) VALUES (?, ?, 1) ON CONFLICT(bucket_key) DO UPDATE SET window_started_at = excluded.window_started_at, attempts = 1",
    ).bind(key, now).run();
    return true;
  }

  if (row.attempts >= RATE_MAX_ATTEMPTS) return false;
  await env.DB.prepare("UPDATE auth_rate_limits SET attempts = attempts + 1 WHERE bucket_key = ?").bind(key).run();
  return true;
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
  const token = readCookie(request, "woe_session");
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    "SELECT u.id, u.email_normalized AS email, u.status, p.display_name, p.first_name, p.last_name, p.country_code, p.locale, s.id AS session_id FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN user_profiles p ON p.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1",
  ).bind(tokenHash, new Date().toISOString()).first();
  if (!row) return null;
  await env.DB.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), row.session_id).run();
  return row;
}

async function handleRegister(request, env) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
    return json({ error: "Vyplňte e-mail a heslo." }, 400);
  }

  const email = body.email.trim().toLowerCase();
  const password = body.password;
  const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : null;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Zadejte platnou e-mailovou adresu." }, 400);
  }
  if (password.length < 12 || password.length > 128) {
    return json({ error: "Heslo musí mít 12 až 128 znaků." }, 400);
  }
  if (!(await rateLimit(request, env, email))) {
    return json({ error: "Příliš mnoho pokusů. Zkuste to později." }, 429);
  }

  const salt = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = await derivePassword(password, salt, env.PASSWORD_PEPPER);
  const userId = crypto.randomUUID();

  try {
    await env.DB.prepare(
      "INSERT INTO users (id, email_normalized, password_hash, password_salt, password_iterations, display_name, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')",
    ).bind(userId, email, passwordHash, salt, PASSWORD_ITERATIONS, displayName).run();
  } catch (error) {
    if (String(error).toLowerCase().includes("unique")) {
      return json({ error: "Účet s tímto e-mailem už existuje." }, 409);
    }
    throw error;
  }

  await env.DB.prepare("INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)")
    .bind(userId, displayName).run();
  await audit(env, userId, "account.created", "user", userId, { status: "pending" });

  const token = await createSession(userId, env);
  return json({
    user: { id: userId, email, displayName, status: "pending" },
    notice: "Účet byl vytvořen. Před obchodováním bude nutné ověřit e-mail.",
  }, 201, { "Set-Cookie": `woe_session=${token}; ${cookieOptions(SESSION_TTL_SECONDS)}` });
}

async function handleLogin(request, env) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
    return json({ error: "Zkontrolujte přihlašovací údaje." }, 400);
  }
  const email = body.email.trim().toLowerCase();
  if (!(await rateLimit(request, env, email))) {
    return json({ error: "Příliš mnoho pokusů. Zkuste to později." }, 429);
  }

  const user = await env.DB.prepare(
    "SELECT id, email_normalized AS email, password_hash, password_salt, password_iterations, status FROM users WHERE email_normalized = ? LIMIT 1",
  ).bind(email).first();

  if (!user) {
    const dummySalt = base64url(new Uint8Array(16));
    await derivePassword(body.password.slice(0, 128), dummySalt, env.PASSWORD_PEPPER);
    return json({ error: "Neplatný e-mail nebo heslo." }, 401);
  }

  if (body.password.length > 128) return json({ error: "Neplatný e-mail nebo heslo." }, 401);\n  const candidate = await derivePassword(body.password, user.password_salt, env.PASSWORD_PEPPER, user.password_iterations || PASSWORD_ITERATIONS);
  if (!safeEqual(candidate, user.password_hash) || user.status === "suspended" || user.status === "closed") {
    await audit(env, user.id, "auth.login_failed", "user", user.id);
    return json({ error: "Neplatný e-mail nebo heslo." }, 401);
  }

  const token = await createSession(user.id, env);
  await audit(env, user.id, "auth.login", "user", user.id);
  return json({ user: { id: user.id, email: user.email, status: user.status } }, 200, {
    "Set-Cookie": `woe_session=${token}; ${cookieOptions(SESSION_TTL_SECONDS)}`,
  });
}

async function handleLogout(request, env) {
  const token = readCookie(request, "woe_session");
  if (token) {
    const tokenHash = await sha256(token);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": `woe_session=; ${cookieOptions(0)}` });
}

export default {
  async fetch(request, env) {
    try {
      if (!env.DB || !env.PASSWORD_PEPPER) {
        return json({ error: "Server není nakonfigurován. Chybí databáze nebo bezpečnostní tajemství." }, 503);
      }

      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, "") || "/";
      if (request.method === "OPTIONS") return new Response(null, { status: 204 });
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && !checkOrigin(request)) {
        return json({ error: "Požadavek z nedůvěryhodného původu byl odmítnut." }, 403);
      }

      if (request.method === "GET" && path === "/api/health") {
        return json({ ok: true, service: "world-of-exchange-api" });
      }
      if (request.method === "POST" && path === "/api/auth/register") return await handleRegister(request, env);
      if (request.method === "POST" && path === "/api/auth/login") return await handleLogin(request, env);
      if (request.method === "POST" && path === "/api/auth/logout") return await handleLogout(request, env);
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