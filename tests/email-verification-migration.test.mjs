import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const initialMigration = await readFile(new URL("../migrations/0001_initial_schema.sql", import.meta.url), "utf8");
const passwordMigration = await readFile(new URL("../migrations/0002_add_password_derivation_columns.sql", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/0005_email_verification.sql", import.meta.url), "utf8");
const contract = await readFile(new URL("../docs/email-verification.md", import.meta.url), "utf8");

test("email verification migration adds a timestamp without changing existing account status values", () => {
  assert.match(migration, /ALTER TABLE users ADD COLUMN email_verified_at TEXT/i);
  assert.doesNotMatch(migration, /UPDATE\s+users|DROP\s+TABLE|DELETE\s+FROM/i);
});

test("verification tokens store only a unique hash and expiry metadata", () => {
  assert.match(migration, /token_hash TEXT NOT NULL UNIQUE/i);
  assert.match(migration, /expires_at TEXT NOT NULL/i);
  assert.match(migration, /consumed_at TEXT/i);
  assert.doesNotMatch(migration, /raw_token|token_value|verification_url/i);
});

test("token ownership cascades and each account has at most one outstanding token", () => {
  assert.match(migration, /user_id TEXT NOT NULL REFERENCES users\(id\) ON DELETE CASCADE/i);
  assert.match(migration, /CREATE UNIQUE INDEX idx_email_verification_tokens_one_outstanding[\s\S]*WHERE consumed_at IS NULL/i);
});

test("verification implementation contract requires one-time, expiring, rate-limited activation", () => {
  for (const phrase of [
    "single-use",
    "24 hours",
    "Pending users cannot log in",
    "Rate-limit registration",
    "email-provider failure",
    "concurrently consumed",
  ]) assert.ok(contract.includes(phrase), `Missing contract requirement: ${phrase}`);
});

test("migration remains explicitly unapplied pending review", () => {
  assert.match(contract, /has not been applied to any database/i);
  assert.match(contract, /backup/i);
});


test("recovered historical migrations are present and define the auth foundation", () => {
  assert.match(initialMigration, /CREATE TABLE IF NOT EXISTS users/i);
  assert.match(initialMigration, /CREATE TABLE IF NOT EXISTS sessions/i);
  assert.match(passwordMigration, /ALTER TABLE users ADD COLUMN password_salt TEXT/i);
  assert.match(passwordMigration, /ALTER TABLE users ADD COLUMN password_iterations INTEGER/i);
});
