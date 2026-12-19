import test from "node:test";
import assert from "node:assert/strict";
import worker from "../workers/world-exchange-api.js";

const pepper = "test-pepper-only";
const base64url = (bytes) => Buffer.from(bytes).toString("base64url");
const tokenHash = async (token) => base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

class FakeStatement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.values = []; }
  bind(...values) { this.values = values; return this; }
  async first() {
    const s = this.sql;
    const v = this.values;
    if (s.includes("FROM sessions s JOIN users u")) return this.db.legacySessionUser || null;
    if (s.startsWith("INSERT INTO auth_rate_limits")) {
      if (this.db.forceRateLimit) return this.db.forceRateLimit;
      const current = this.db.rateLimits.get(v[0]);
      const expired = !current || v[1] - current.window_started_at >= v[2];
      const next = expired
        ? { window_started_at: v[1], attempts: 1 }
        : { window_started_at: current.window_started_at, attempts: current.attempts + 1 };
      this.db.rateLimits.set(v[0], next);
      return { attempts: next.attempts };
    }
    if (s.includes("SELECT id, email_normalized AS email, status FROM users WHERE email_normalized")) {
      const user = [...this.db.users.values()].find((item) => item.email_normalized === v[0]);
      return user ? { id: user.id, email: user.email_normalized, status: user.status } : null;
    }
    if (s.includes("SELECT id FROM users WHERE id = (SELECT user_id FROM password_setup_tokens")) {
      const token = this.db.passwordSetupTokens.find((item) => item.token_hash === v[0] && item.created_at === v[1]);
      return token ? { id: token.user_id } : null;
    }
    if (s.includes("SELECT id FROM email_verification_tokens WHERE user_id = ? AND created_at > ?")) {
      return this.db.tokens.find((item) => item.user_id === v[0] && item.created_at > v[1]) || null;
    }
    if (s.includes("SELECT id FROM users WHERE id = (SELECT user_id FROM email_verification_tokens")) {
      const token = this.db.tokens.find((item) => item.token_hash === v[0] && item.consumed_at === v[1]);
      return token ? { id: token.user_id } : null;
    }
    if (s.includes("SELECT id, email_normalized AS email, password_hash")) {
      const user = [...this.db.users.values()].find((item) => item.email_normalized === v[0]);
      return user || null;
    }
    return null;
  }
  async run() {
    const s = this.sql;
    const v = this.values;
    if (s.startsWith("INSERT INTO sessions")) {
      this.db.sessions.push({ id: v[0], user_id: v[1], token_hash: v[2], expires_at: v[3] });
    } else if (s.startsWith("INSERT INTO audit_logs")) {
      this.db.auditRows.push(v);
    } else if (s.startsWith("DELETE FROM auth_rate_limits")) {
      for (const [key, row] of this.db.rateLimits) {
        if (key !== "__maintenance__:auth-rate-limit-prune" && row.window_started_at < v[0]) this.db.rateLimits.delete(key);
      }
    } else if (s.startsWith("DELETE FROM email_verification_tokens")) {
      this.db.tokens = this.db.tokens.filter((item) =>
        !((item.consumed_at !== null && item.consumed_at < v[0]) || item.expires_at < v[1])
      );
    } else if (s.startsWith("DELETE FROM password_setup_tokens")) {
      this.db.passwordSetupTokens = this.db.passwordSetupTokens.filter((item) =>
        !((item.consumed_at !== null && item.consumed_at < v[0]) || item.expires_at < v[1])
      );
    } else if (s.startsWith("UPDATE sessions SET last_seen_at")) {
      this.db.sessionTouchCount = (this.db.sessionTouchCount || 0) + 1;
    } else if (s.startsWith("DELETE FROM sessions WHERE id IN")) {
      const expired = this.db.sessions.filter((item) => item.expires_at < v[0])
        .sort((a, b) => a.expires_at.localeCompare(b.expires_at)).slice(0, 100);
      const removed = new Set(expired);
      this.db.sessions = this.db.sessions.filter((item) => !removed.has(item));
    } else if (s.startsWith("DELETE FROM sessions")) {
      this.db.sessions = this.db.sessions.filter((item) => item.token_hash !== v[0]);
    }
    return { meta: { changes: 1 } };
  }
}

class FakeD1 {
  constructor({ user, token, passwordSetupToken, rateLimitRow } = {}) {
    this.users = new Map(user ? [[user.id, { ...user }]] : []);
    this.tokens = token ? [{ ...token }] : [];
    this.passwordSetupTokens = passwordSetupToken ? [{ ...passwordSetupToken }] : [];
    this.rateLimits = new Map();
    this.auditRows = [];
    this.sessions = [];
    if (rateLimitRow) this.forceRateLimit = rateLimitRow;
  }
  prepare(sql) {
    const statement = new FakeStatement(this, sql);
    if (this.forceRateLimit && sql.startsWith("INSERT INTO auth_rate_limits")) {
      statement.first = async () => this.forceRateLimit;
    }
    return statement;
  }
  async batch(statements) {
    const results = [];
    for (const statement of statements) {
      const s = statement.sql;
      const v = statement.values;
      if (s.startsWith("INSERT INTO users")) {
        const user = {
          id: v[0], email_normalized: v[1], display_name: v[2],
          password_hash: null, password_salt: null, password_iterations: null, status: "pending",
        };
        this.users.set(user.id, user);
        results.push({ meta: { changes: 1 } });
      } else if (s.startsWith("INSERT INTO user_profiles")) {
        results.push({ meta: { changes: 1 } });
      } else if (s.startsWith("INSERT INTO audit_logs")) {
        this.auditRows.push(v);
        results.push({ meta: { changes: 1 } });
      } else if (s.startsWith("UPDATE email_verification_tokens SET consumed_at = ? WHERE user_id = ?")) {
        const recent = this.tokens.some((item) => item.user_id === v[2] && item.created_at > v[3]);
        let changes = 0;
        if (!recent) {
          for (const item of this.tokens) {
            if (item.user_id === v[1] && item.consumed_at === null) {
              item.consumed_at = v[0];
              changes += 1;
            }
          }
        }
        results.push({ meta: { changes } });
      } else if (s.startsWith("INSERT INTO email_verification_tokens")) {
        const recent = s.includes("SELECT") && this.tokens.some((item) => item.user_id === v[5] && item.created_at > v[6]);
        if (!recent) {
          this.tokens.push({
            id: v[0], user_id: v[1], token_hash: v[2],
            expires_at: v[3], created_at: v[4], consumed_at: null,
          });
        }
        results.push({ meta: { changes: recent ? 0 : 1 } });
      } else if (s.startsWith("UPDATE email_verification_tokens SET consumed_at = ? WHERE token_hash = ?")) {
        const item = this.tokens.find((entry) =>
          entry.token_hash === v[1] && entry.consumed_at === null &&
          entry.expires_at > v[2] && this.users.get(entry.user_id)?.status === "pending"
        );
        if (item) item.consumed_at = v[0];
        results.push({ meta: { changes: item ? 1 : 0 } });
      } else if (s.startsWith("UPDATE users SET email_verified_at = ?")) {
        const item = this.tokens.find((entry) => entry.token_hash === v[1] && entry.consumed_at === v[2]);
        const user = item ? this.users.get(item.user_id) : null;
        if (user && user.status === "pending") { user.email_verified_at = v[0]; results.push({ meta: { changes: 1 } }); }
        else results.push({ meta: { changes: 0 } });
      } else if (s.startsWith("DELETE FROM password_setup_tokens WHERE user_id =")) {
        const item = this.tokens.find((entry) => entry.token_hash === v[0] && entry.consumed_at === v[1]);
        const before = this.passwordSetupTokens.length;
        this.passwordSetupTokens = this.passwordSetupTokens.filter((entry) => entry.user_id !== item?.user_id || entry.consumed_at !== null);
        results.push({ meta: { changes: before - this.passwordSetupTokens.length } });
      } else if (s.startsWith("INSERT INTO password_setup_tokens")) {
        const item = this.tokens.find((entry) => entry.token_hash === v[4] && entry.consumed_at === v[5]);
        const user = item ? this.users.get(item.user_id) : null;
        const valid = Boolean(user && user.status === "pending" && user.email_verified_at === v[6]);
        if (valid) this.passwordSetupTokens.push({ id: v[0], user_id: item.user_id, token_hash: v[1], expires_at: v[2], created_at: v[3], consumed_at: null });
        results.push({ meta: { changes: valid ? 1 : 0 } });
      } else if (s.startsWith("UPDATE password_setup_tokens SET consumed_at = ?")) {
        const item = this.passwordSetupTokens.find((entry) => entry.token_hash === v[1] && entry.consumed_at === null && entry.expires_at > v[2] && this.users.get(entry.user_id)?.status === "pending");
        if (item) item.consumed_at = v[0];
        results.push({ meta: { changes: item ? 1 : 0 } });
      } else if (s.startsWith("UPDATE users SET password_hash =")) {
        const item = this.passwordSetupTokens.find((entry) => entry.token_hash === v[3] && entry.consumed_at === v[4]);
        const user = item ? this.users.get(item.user_id) : null;
        if (user && user.status === "pending" && user.email_verified_at) {
          user.password_hash = v[0]; user.password_salt = v[1]; user.password_iterations = v[2]; user.status = "active";
          results.push({ meta: { changes: 1 } });
        } else results.push({ meta: { changes: 0 } });
      } else if (s.startsWith("DELETE FROM sessions WHERE user_id = (SELECT user_id FROM password_setup_tokens")) {
        const item = this.passwordSetupTokens.find((entry) => entry.token_hash === v[0] && entry.consumed_at === v[1]);
        const before = this.sessions.length;
        this.sessions = this.sessions.filter((session) => session.user_id !== item?.user_id);
        results.push({ meta: { changes: before - this.sessions.length } });
      } else if (s.startsWith("INSERT INTO audit_logs")) {
        this.auditRows.push(v);
        results.push({ meta: { changes: 1 } });
      } else if (s.startsWith("DELETE FROM sessions WHERE user_id = (SELECT user_id FROM email_verification_tokens")) {
        const item = this.tokens.find((entry) => entry.token_hash === v[0] && entry.consumed_at === v[1]);
        const userId = item?.user_id;
        const before = this.sessions.length;
        this.sessions = this.sessions.filter((session) => session.user_id !== userId);
        results.push({ meta: { changes: before - this.sessions.length } });
      } else {
        throw new Error("Unhandled fake D1 batch statement: " + s);
      }
    }
    return results;
  }
}

function request(path, body) {
  return new Request("https://api.example" + path, {
    method: "POST",
    headers: { Origin: "https://api.example", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("registration creates a pending account without issuing a session, even if email delivery fails", async () => {
  const db = new FakeD1();
  const env = {
    DB: db,
    PASSWORD_PEPPER: pepper,
    APP_ORIGIN: "https://woe.example",
    EMAIL_DELIVERY: { fetch: async () => new Response("provider unavailable", { status: 503 }) },
  };
  const backgroundTasks = [];
  const ctx = { waitUntil(task) { backgroundTasks.push(task); } };
  const originalBatch = db.batch.bind(db);
  let releasePersistence;
  const persistenceGate = new Promise((resolve) => { releasePersistence = resolve; });
  db.batch = async (statements) => {
    await persistenceGate;
    return originalBatch(statements);
  };
  const response = await worker.fetch(request("/api/auth/register", {
    email: "new@example.com",
    password: "A-long-test-password-123",
    displayName: "Test User",
  }), env, ctx);
  assert.equal(response.status, 202);
  assert.equal(response.headers.get("Set-Cookie"), null);
  assert.equal(db.users.size, 0, "HTTP response must not wait for account persistence");
  assert.equal(backgroundTasks.length, 1);
  releasePersistence();
  await Promise.all(backgroundTasks);
  assert.equal(db.users.size, 1);
  assert.equal([...db.users.values()][0].status, "pending");
  assert.equal([...db.users.values()][0].password_hash, null, "registration must not store a password before mailbox ownership is proven");
  assert.equal(db.sessions.length, 0);
});

test("pending users cannot log in even with the correct password", async () => {
  const salt = base64url(new Uint8Array(16).fill(7));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode("A-long-test-password-123" + pepper), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(salt, "base64url"), iterations: 310000 }, material, 256);
  const user = {
    id: "user-1", email_normalized: "pending@example.com",
    password_hash: base64url(new Uint8Array(bits)), password_salt: salt,
    password_iterations: 310000, status: "pending",
  };
  const db = new FakeD1({ user });
  const response = await worker.fetch(request("/api/auth/login", {
    email: user.email_normalized, password: "A-long-test-password-123",
  }), { DB: db, PASSWORD_PEPPER: pepper });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("Set-Cookie"), null);
  assert.equal(db.sessions.length, 0);
});

test("login rate limiting is IP-scoped and another caller cannot lock a victim by email", async () => {
  const salt = base64url(new Uint8Array(16).fill(5));
  const password = "A-correct-test-password-456";
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password + pepper), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(salt, "base64url"), iterations: 310000 }, material, 256);
  const user = { id:"user-login-throttle", email_normalized:"victim@example.com", password_hash:base64url(new Uint8Array(bits)), password_salt:salt, password_iterations:310000, status:"active", email_verified_at:new Date().toISOString() };
  const db = new FakeD1({ user });
  for (let n=0;n<10;n++) {
    const response = await worker.fetch(new Request("https://api.example/api/auth/login", {
      method:"POST", headers:{Origin:"https://api.example","Content-Type":"application/json","CF-Connecting-IP":"192.0.2.10"},
      body:JSON.stringify({email:user.email_normalized,password:"wrong-password-123"}),
    }), {DB:db,PASSWORD_PEPPER:pepper});
    assert.equal(response.status,401);
  }
  const victimLogin = await worker.fetch(new Request("https://api.example/api/auth/login", {
    method:"POST", headers:{Origin:"https://api.example","Content-Type":"application/json","CF-Connecting-IP":"198.51.100.20"},
    body:JSON.stringify({email:user.email_normalized,password}),
  }), {DB:db,PASSWORD_PEPPER:pepper});
  assert.equal(victimLogin.status,200,"another IP must not exhaust the victim's login bucket");
});

test("mailbox verification issues a one-time password setup token but does not activate the account", async () => {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(token);
  const now = new Date().toISOString();
  const user = { id: "user-2", email_normalized: "verify@example.com", status: "pending" };
  const db = new FakeD1({
    user,
    token: { id: "token-1", user_id: user.id, token_hash: hash, expires_at: new Date(Date.now() + 60000).toISOString(), created_at: now, consumed_at: null },
  });
  const env = { DB: db, PASSWORD_PEPPER: pepper };
  db.sessions.push({ id: "legacy-session-1", user_id: user.id, token_hash: "legacy-hash" });
  db.sessions.push({ id: "legacy-session-2", user_id: user.id, token_hash: "legacy-hash-2" });
  const first = await worker.fetch(request("/api/auth/verify-email", { token }), env);
  assert.equal(first.status, 200);
  const result = await first.json();
  assert.equal(result.ok, true);
  assert.equal(result.passwordSetupRequired, true);
  assert.match(result.passwordSetupToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(db.sessions.length, 0, "legacy sessions must be revoked");
  assert.equal(db.users.get(user.id).status, "pending", "email verification alone must not activate credentials");
  assert.ok(db.users.get(user.id).email_verified_at);
  assert.equal(db.passwordSetupTokens.length, 1);
  assert.equal(db.passwordSetupTokens[0].token_hash, await tokenHash(result.passwordSetupToken));
  const replay = await worker.fetch(request("/api/auth/verify-email", { token }), env);
  assert.equal(replay.status, 400);
});

test("concurrent password setup redemptions cannot overwrite the winning password", async () => {
  const setupToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const user = { id:"user-password-race", email_normalized:"race-password@example.com", status:"pending", email_verified_at:"2026-12-19T00:00:00.000Z", password_hash:null, password_salt:null };
  const setupRow = { id:"setup-race", user_id:user.id, token_hash:await tokenHash(setupToken), expires_at:"2026-12-20T00:00:00.000Z", created_at:"2026-12-19T00:00:00.000Z", consumed_at:null };
  const db = new FakeD1({ user, passwordSetupToken:setupRow });
  const NativeDate = Date;
  const fixedNow = NativeDate.parse("2026-12-19T12:00:00.000Z");
  globalThis.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  };
  try {
    const env = { DB:db, PASSWORD_PEPPER:pepper };
    const [first, second] = await Promise.all([
      worker.fetch(request("/api/auth/set-password",{token:setupToken,password:"First-valid-password-123"}),env),
      worker.fetch(request("/api/auth/set-password",{token:setupToken,password:"Second-valid-password-456"}),env),
    ]);
    assert.deepEqual([first.status,second.status].sort(),[200,400]);
    assert.equal(db.users.get(user.id).status,"active");
    const winner = db.users.get(user.id).password_hash;
    const salt = db.users.get(user.id).password_salt;
    const derive = async (password) => {
      const material = await crypto.subtle.importKey("raw",new TextEncoder().encode(password+pepper),"PBKDF2",false,["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:Buffer.from(salt,"base64url"),iterations:310000},material,256);
      return base64url(new Uint8Array(bits));
    };
    assert.ok(winner === await derive("First-valid-password-123") || winner === await derive("Second-valid-password-456"));
    assert.match(db.passwordSetupTokens[0].consumed_at,/T12:00:00\.000[0-9a-f]{32}Z$/);
  } finally {
    globalThis.Date = NativeDate;
  }
});

test("only the mailbox owner can activate credentials by setting a fresh password", async () => {
  const setupToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const user = { id:"user-password-setup", email_normalized:"owner@example.com", status:"pending", email_verified_at:new Date().toISOString(), password_hash:null, password_salt:null };
  const setupRow = { id:"setup-1", user_id:user.id, token_hash:await tokenHash(setupToken), expires_at:new Date(Date.now()+86400000).toISOString(), created_at:new Date().toISOString(), consumed_at:null };
  const db = new FakeD1({ user, passwordSetupToken:setupRow });
  const password = "A-new-owner-selected-password-123";
  const first = await worker.fetch(request("/api/auth/set-password",{token:setupToken,password}),{DB:db,PASSWORD_PEPPER:pepper});
  assert.equal(first.status,200);
  assert.equal(db.users.get(user.id).status,"active");
  assert.ok(db.users.get(user.id).password_hash);
  assert.ok(db.users.get(user.id).password_salt);
  assert.ok(db.passwordSetupTokens[0].consumed_at);
  const replay = await worker.fetch(request("/api/auth/set-password",{token:setupToken,password:"Another-valid-password-456"}),{DB:db,PASSWORD_PEPPER:pepper});
  assert.equal(replay.status,400);
});

test("expired and unknown verification tokens are rejected", async () => {
  const expiredToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(expiredToken);
  const user = { id: "user-3", email_normalized: "expired@example.com", status: "pending" };
  const db = new FakeD1({
    user,
    token: { id: "token-2", user_id: user.id, token_hash: hash, expires_at: new Date(Date.now() - 60000).toISOString(), created_at: new Date(Date.now() - 86400000).toISOString(), consumed_at: null },
  });
  const env = { DB: db, PASSWORD_PEPPER: pepper };
  const expired = await worker.fetch(request("/api/auth/verify-email", { token: expiredToken }), env);
  assert.equal(expired.status, 400);
  const unknown = await worker.fetch(request("/api/auth/verify-email", { token: base64url(crypto.getRandomValues(new Uint8Array(32))) }), env);
  assert.equal(unknown.status, 400);
  assert.equal(db.users.get(user.id).status, "pending");
});

test("rate limits verification attempts before token redemption", async () => {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(token);
  const db = new FakeD1();
  const now = Math.floor(Date.now() / 1000);
  const ipKey = base64url(new Uint8Array(await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(`${pepper}:ip:unknown:verify:ip`)
  )));
  const identityKey = base64url(new Uint8Array(await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(`${pepper}:identity:verify:${hash}`)
  )));
  db.rateLimits.set(ipKey, { window_started_at: now, attempts: 10 });
  db.rateLimits.set(identityKey, { window_started_at: now, attempts: 10 });
  const response = await worker.fetch(request("/api/auth/verify-email", { token }), { DB: db, PASSWORD_PEPPER: pepper });
  assert.equal(response.status, 429);
});


test("legacy sessions cannot access the API while the account remains pending", async () => {
  const sessionToken = "legacy-session-token";
  const db = new FakeD1();
  db.legacySessionUser = {
    id: "legacy-user", email: "legacy@example.com", status: "pending",
    session_id: "legacy-session",
  };
  const response = await worker.fetch(new Request("https://api.example/api/auth/me", {
    headers: { Cookie: `woe_session=${sessionToken}` },
  }), { DB: db, PASSWORD_PEPPER: pepper });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { user: null });
  assert.equal(db.sessionTouchCount || 0, 0);
});


test("concurrent redemption can issue a password setup token only once", async () => {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(token);
  const user = { id: "user-concurrent", email_normalized: "race@example.com", status: "pending" };
  const db = new FakeD1({
    user,
    token: { id: "token-race", user_id: user.id, token_hash: hash, expires_at: new Date(Date.now() + 60000).toISOString(), created_at: new Date().toISOString(), consumed_at: null },
  });
  const env = { DB: db, PASSWORD_PEPPER: pepper };
  const results = await Promise.all([
    worker.fetch(request("/api/auth/verify-email", { token }), env),
    worker.fetch(request("/api/auth/verify-email", { token }), env),
  ]);
  const statuses = results.map((response) => response.status).sort();
  assert.deepEqual(statuses, [200, 400]);
  assert.equal(db.users.get(user.id).status, "pending");
  assert.ok(db.users.get(user.id).email_verified_at);
  assert.equal(db.passwordSetupTokens.length, 1);
});


test("simultaneous resend requests create and send only one outstanding token", async () => {
  const user = { id: "user-resend", email_normalized: "resend@example.com", status: "pending" };
  const db = new FakeD1({ user });
  let deliveries = 0;
  const env = {
    DB: db,
    PASSWORD_PEPPER: pepper,
    EMAIL_DELIVERY_TOKEN: "test-internal-token",
    APP_ORIGIN: "https://woe.example",
    EMAIL_DELIVERY: {
      fetch: async () => {
        deliveries += 1;
        return new Response("accepted", { status: 202 });
      },
    },
  };
  const backgroundTasks = [];
  const ctx = { waitUntil(task) { backgroundTasks.push(task); } };
  const responses = await Promise.all([
    worker.fetch(request("/api/auth/resend-verification", { email: user.email_normalized }), env, ctx),
    worker.fetch(request("/api/auth/resend-verification", { email: user.email_normalized }), env, ctx),
  ]);
  await Promise.all(backgroundTasks);
  assert.deepEqual(responses.map((response) => response.status), [202, 202]);
  assert.equal(db.tokens.length, 1, JSON.stringify({ deliveries, users: [...db.users.values()], rateLimits: [...db.rateLimits.values()] }));
  assert.equal(deliveries, 1, "exactly one email should be delivered");
  assert.equal(db.tokens.filter((item) => item.consumed_at === null).length, 1);
});


test("verification identity throttling applies across changing IP addresses", async () => {
  const db = new FakeD1();
  const env = { DB: db, PASSWORD_PEPPER: pepper };
  const token = "A".repeat(43);
  for (let index = 0; index < 10; index += 1) {
    const response = await worker.fetch(new Request("https://api.example/api/auth/verify-email", {
      method: "POST",
      headers: {
        Origin: "https://api.example",
        "Content-Type": "application/json",
        "CF-Connecting-IP": `192.0.2.${index + 1}`,
      },
      body: JSON.stringify({ token }),
    }), env);
    assert.equal(response.status, 400);
  }
  const blocked = await worker.fetch(new Request("https://api.example/api/auth/verify-email", {
    method: "POST",
    headers: {
      Origin: "https://api.example",
      "Content-Type": "application/json",
      "CF-Connecting-IP": "198.51.100.77",
    },
    body: JSON.stringify({ token }),
  }), env);
  assert.equal(blocked.status, 429);
});

test("parallel verification attempts cannot race past the identity-wide rate limit", async () => {
  const db = new FakeD1();
  const env = { DB: db, PASSWORD_PEPPER: pepper };
  const token = "B".repeat(43);
  const responses = await Promise.all(Array.from({ length: 20 }, (_, index) =>
    worker.fetch(new Request("https://api.example/api/auth/verify-email", {
      method: "POST",
      headers: {
        Origin: "https://api.example",
        "Content-Type": "application/json",
        "CF-Connecting-IP": `203.0.113.${index + 1}`,
      },
      body: JSON.stringify({ token }),
    }), env)
  ));
  const statuses = responses.map((response) => response.status);
  assert.equal(statuses.filter((status) => status === 400).length, 10);
  assert.equal(statuses.filter((status) => status === 429).length, 10);
});


test("successful email verification stays successful when the secondary audit write fails", async () => {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await tokenHash(token);
  const user = { id: "user-audit-failure", email_normalized: "audit@example.com", status: "pending" };
  const db = new FakeD1({
    user,
    token: {
      id: "token-audit-failure",
      user_id: user.id,
      token_hash: hash,
      expires_at: new Date(Date.now() + 60000).toISOString(),
      created_at: new Date().toISOString(),
      consumed_at: null,
    },
  });
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const statement = originalPrepare(sql);
    if (sql.startsWith("INSERT INTO audit_logs")) {
      statement.run = async () => { throw new Error("audit storage unavailable"); };
    }
    return statement;
  };

  const response = await worker.fetch(request("/api/auth/verify-email", { token }), {
    DB: db,
    PASSWORD_PEPPER: pepper,
  });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
  assert.equal(db.users.get(user.id).status, "pending");
  assert.ok(db.users.get(user.id).email_verified_at);
});


test("auth Worker rejects oversized streamed bodies without Content-Length before touching D1", async () => {
  let databaseTouched = false;
  const env = {
    PASSWORD_PEPPER: pepper,
    DB: {
      prepare() { databaseTouched = true; throw new Error("D1 must not be reached"); },
      batch() { databaseTouched = true; throw new Error("D1 must not be reached"); },
    },
  };
  const request = new Request("https://api.example/api/auth/register", {
    method: "POST",
    headers: {
      Origin: "https://api.example",
      "Content-Type": "application/json",
    },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(16385));
        controller.close();
      },
    }),
    duplex: "half",
  });
  assert.equal(request.headers.get("Content-Length"), null);
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 413);
  assert.equal(databaseTouched, false);
});


test("duplicate pending registration queues verification delivery without waiting for the mail provider", async () => {
  const user = {
    id: "user-duplicate",
    email_normalized: "duplicate@example.com",
    status: "pending",
  };
  const db = new FakeD1({ user });
  const originalBatch = db.batch.bind(db);
  let firstBatch = true;
  db.batch = async (statements) => {
    if (firstBatch && statements[0]?.sql.startsWith("INSERT INTO users")) {
      firstBatch = false;
      throw new Error("UNIQUE constraint failed: users.email_normalized");
    }
    return originalBatch(statements);
  };

  let releaseDelivery;
  const deliveryGate = new Promise((resolve) => { releaseDelivery = resolve; });
  let deliveryStarted = false;
  const env = {
    DB: db,
    PASSWORD_PEPPER: pepper,
    EMAIL_DELIVERY_TOKEN: "test-internal-token",
    APP_ORIGIN: "https://woe.example",
    EMAIL_DELIVERY: {
      fetch: async () => {
        deliveryStarted = true;
        await deliveryGate;
        return new Response("accepted", { status: 202 });
      },
    },
  };
  const backgroundTasks = [];
  const ctx = { waitUntil(task) { backgroundTasks.push(task); } };

  const response = await worker.fetch(request("/api/auth/register", {
    email: user.email_normalized,
    password: "A-long-test-password-123",
    displayName: "Duplicate User",
  }), env, ctx);

  assert.equal(response.status, 202);
  assert.equal(backgroundTasks.length, 1);
  // The response must be available before the provider is released. The
  // waitUntil task is then allowed to finish and must reach the provider.
  releaseDelivery();
  await Promise.all(backgroundTasks);
  assert.equal(deliveryStarted, true);
});

test("failed login for an existing account does not perform a response-path audit write", async () => {
  const salt = base64url(new Uint8Array(16).fill(9));
  const correctPassword = "A-correct-test-password-123";
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(correctPassword + pepper),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: Buffer.from(salt, "base64url"),
    iterations: 310000,
  }, material, 256);
  const user = {
    id: "user-wrong-password",
    email_normalized: "known@example.com",
    password_hash: base64url(new Uint8Array(bits)),
    password_salt: salt,
    password_iterations: 310000,
    status: "active",
    email_verified_at: new Date().toISOString(),
  };
  const db = new FakeD1({ user });
  const originalPrepare = db.prepare.bind(db);
  let releaseAudit;
  const auditGate = new Promise((resolve) => { releaseAudit = resolve; });
  db.prepare = (sql) => {
    const statement = originalPrepare(sql);
    if (sql.startsWith("INSERT INTO audit_logs")) {
      const originalRun = statement.run.bind(statement);
      statement.run = async () => {
        await auditGate;
        return originalRun();
      };
    }
    return statement;
  };
  const backgroundTasks = [];
  const ctx = { waitUntil(task) { backgroundTasks.push(task); } };
  const response = await worker.fetch(request("/api/auth/login", {
    email: user.email_normalized,
    password: "A-wrong-test-password-123",
  }), { DB: db, PASSWORD_PEPPER: pepper }, ctx);

  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "Neplatný e-mail nebo heslo.");
  assert.equal(backgroundTasks.length, 1, "failed-login audit must be scheduled outside the response path");
  assert.equal(db.auditRows.length, 0, "the HTTP response must not wait for the audit write");
  releaseAudit();
  await Promise.all(backgroundTasks);
  assert.equal(db.auditRows.length, 1, "failed login must remain available in the audit trail");
  assert.equal(db.auditRows[0][2], "auth.login_failed");
});

test("overlength login performs dummy PBKDF2 for both known and unknown email addresses", async () => {
  const originalDeriveBits = crypto.subtle.deriveBits.bind(crypto.subtle);
  let derivations = 0;
  crypto.subtle.deriveBits = async (...args) => {
    derivations += 1;
    return originalDeriveBits(...args);
  };
  try {
    const knownUser = {
      id: "user-overlength",
      email_normalized: "known-overlength@example.com",
      password_hash: "not-used-for-overlength",
      password_salt: base64url(new Uint8Array(16).fill(3)),
      password_iterations: 310000,
      status: "active",
      email_verified_at: new Date().toISOString(),
    };
    const db = new FakeD1({ user: knownUser });
    const env = { DB: db, PASSWORD_PEPPER: pepper };
    const tooLongPassword = "x".repeat(129);

    const knownResponse = await worker.fetch(request("/api/auth/login", {
      email: knownUser.email_normalized,
      password: tooLongPassword,
    }), env);
    assert.equal(knownResponse.status, 401);
    assert.equal((await knownResponse.json()).error, "Neplatný e-mail nebo heslo.");
    assert.equal(derivations, 1, "known account must perform dummy PBKDF2 before rejecting");

    const unknownResponse = await worker.fetch(request("/api/auth/login", {
      email: "unknown-overlength@example.com",
      password: tooLongPassword,
    }), env);
    assert.equal(unknownResponse.status, 401);
    assert.equal((await unknownResponse.json()).error, "Neplatný e-mail nebo heslo.");
    assert.equal(derivations, 2, "unknown account must perform the same dummy PBKDF2 work");
  } finally {
    crypto.subtle.deriveBits = originalDeriveBits;
  }
});

test("expired authentication buckets and stale verification tokens are periodically pruned", async () => {
  const db = new FakeD1();
  db.rateLimits.set("stale-bucket", { window_started_at: -90000, attempts: 2 });
  db.tokens.push({ id: "expired-email-token", user_id: "u1", token_hash: "expired", expires_at: new Date(-700000000).toISOString(), consumed_at: null });
  db.tokens.push({ id: "old-consumed-email-token", user_id: "u1", token_hash: "old-consumed", expires_at: new Date(100000000).toISOString(), consumed_at: new Date(-700000000).toISOString() });
  db.tokens.push({ id: "fresh-email-token", user_id: "u1", token_hash: "fresh", expires_at: new Date(100000000).toISOString(), consumed_at: null });
  db.passwordSetupTokens.push({ id: "expired-setup-token", user_id: "u1", token_hash: "expired-setup", expires_at: new Date(-700000000).toISOString(), consumed_at: null });
  db.passwordSetupTokens.push({ id: "fresh-setup-token", user_id: "u1", token_hash: "fresh-setup", expires_at: new Date(100000000).toISOString(), consumed_at: null });
  const originalNow = Date.now;
  Date.now = () => 300000;
  try {
    const response = await worker.fetch(request("/api/auth/login", {
      email: "unknown@example.com",
      password: "A-long-test-password-123",
    }), { DB: db, PASSWORD_PEPPER: pepper });
    assert.equal(response.status, 401);
    assert.equal(db.rateLimits.has("stale-bucket"), false, "expired identity buckets must be removed");
    assert.equal(db.tokens.some((item) => item.id === "expired-email-token"), false, "expired email tokens must be removed");
    assert.equal(db.tokens.some((item) => item.id === "old-consumed-email-token"), false, "old consumed email tokens must be removed");
    assert.equal(db.tokens.some((item) => item.id === "fresh-email-token"), true, "fresh outstanding email tokens must be retained");
    assert.equal(db.passwordSetupTokens.some((item) => item.id === "expired-setup-token"), false, "expired password-setup tokens must be removed");
    assert.equal(db.passwordSetupTokens.some((item) => item.id === "fresh-setup-token"), true, "fresh password-setup tokens must be retained");
  } finally {
    Date.now = originalNow;
  }
});

test("maintenance prunes expired sessions in bounded batches and retains valid sessions", async () => {
  const db = new FakeD1();
  db.sessions = [
    ...Array.from({ length: 101 }, (_, index) => ({
      id: `expired-${index}`, user_id: "u1", token_hash: `expired-${index}`,
      expires_at: new Date(-700000000).toISOString(),
    })),
    { id: "valid-session", user_id: "u1", token_hash: "valid", expires_at: new Date(100000000).toISOString() },
  ];
  const originalNow = Date.now;
  Date.now = () => 300000;
  try {
    await worker.fetch(request("/api/auth/login", {
      email: "unknown@example.com",
      password: "A-long-test-password-123",
    }), { DB: db, PASSWORD_PEPPER: pepper });
    assert.equal(db.sessions.length, 2, "one expired row remains for the next bounded maintenance pass");
    assert.equal(db.sessions.some((item) => item.id === "valid-session"), true, "valid sessions must never be pruned");
    assert.equal(db.sessions.filter((item) => item.id.startsWith("expired-")).length, 1, "one hundred expired rows are pruned per pass");
  } finally {
    Date.now = originalNow;
  }
});

test("resend throttling is IP-scoped and cannot let one caller exhaust a mailbox-wide bucket", async () => {
  const db = new FakeD1();
  const email = "victim@example.com";
  for (let index = 0; index < 11; index += 1) {
    const req = new Request("https://api.example/api/auth/resend-verification", {
      method: "POST",
      headers: {
        Origin: "https://api.example",
        "Content-Type": "application/json",
        "CF-Connecting-IP": `198.51.100.${index + 1}`,
      },
      body: JSON.stringify({ email }),
    });
    const backgroundTasks = [];
    const response = await worker.fetch(req, { DB: db, PASSWORD_PEPPER: pepper }, {
      waitUntil(task) { backgroundTasks.push(task); },
    });
    assert.equal(response.status, 202);
    await Promise.all(backgroundTasks);
  }
  const mailboxBucket = base64url(new Uint8Array(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${pepper}:identity:resend:${email}`),
  )));
  assert.equal(db.rateLimits.has(mailboxBucket), false, "resend requests must not create a caller-exhaustible email bucket");
});
