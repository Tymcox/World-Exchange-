import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const initialMigration = await readFile(new URL("../migrations/0001_initial_schema.sql", import.meta.url), "utf8");
const passwordMigration = await readFile(new URL("../migrations/0002_add_password_derivation_columns.sql", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/0005_email_verification.sql", import.meta.url), "utf8");
const passwordSetupMigration = await readFile(new URL("../migrations/0008_password_setup_after_verification.sql", import.meta.url), "utf8");
const legacyRecoveryMigration = await readFile(new URL("../migrations/0009_legacy_account_reverification.sql", import.meta.url), "utf8");
const contract = await readFile(new URL("../docs/email-verification.md", import.meta.url), "utf8");
const workerSource = await readFile(new URL("../workers/world-exchange-api.js", import.meta.url), "utf8");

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

test("password setup tokens are hashed, expiring, single-use, and one-per-account", () => {
  assert.match(passwordSetupMigration, /CREATE TABLE password_setup_tokens/i);
  assert.match(passwordSetupMigration, /token_hash TEXT NOT NULL UNIQUE/i);
  assert.match(passwordSetupMigration, /expires_at TEXT NOT NULL/i);
  assert.match(passwordSetupMigration, /consumed_at TEXT/i);
  assert.match(passwordSetupMigration, /REFERENCES users\(id\) ON DELETE CASCADE/i);
  assert.match(passwordSetupMigration, /CREATE UNIQUE INDEX idx_password_setup_tokens_one_outstanding[\s\S]*WHERE consumed_at IS NULL/i);
  assert.doesNotMatch(passwordSetupMigration, /raw_token|token_value/i);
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

test("core marketplace migration creates empty marketplace structures before dependent safety migrations", async () => {
  const core = await readFile(new URL("../migrations/0002_core_marketplace.sql", import.meta.url), "utf8");
  for (const table of ["categories","sources","listings","bids","offers","orders","payment_records","seller_profiles","listing_media","disputes","country_market_settings"]) {
    assert.match(core, new RegExp("CREATE TABLE IF NOT EXISTS " + table + "\\b", "i"));
  }
  assert.match(core, /REFERENCES users\(id\)/i);
  assert.match(core, /listing_import TEXT NOT NULL DEFAULT 'not_authorized'/i);
  assert.match(core, /direct_bidding TEXT NOT NULL DEFAULT 'not_authorized'/i);
  assert.match(core, /commission_status TEXT NOT NULL DEFAULT 'not_agreed'/i);
  assert.doesNotMatch(core, /INSERT INTO|UPDATE\s+sources|DROP TABLE/i);
});


test("legacy active accounts are moved to mailbox re-verification and their old sessions and passwords are revoked", () => {
  assert.match(legacyRecoveryMigration, /UPDATE users\s+SET status = 'pending'/i);
  assert.match(legacyRecoveryMigration, /email_verified_at IS NULL/i);
  assert.match(legacyRecoveryMigration, /password_hash = NULL/i);
  assert.match(legacyRecoveryMigration, /password_salt = NULL/i);
  assert.match(legacyRecoveryMigration, /password_iterations = NULL/i);
  assert.match(legacyRecoveryMigration, /DELETE FROM sessions/i);
  assert.doesNotMatch(legacyRecoveryMigration, /DROP TABLE/i);
});


test("legacy unverified active and pending accounts both lose old password credentials", () => {
  assert.match(legacyRecoveryMigration, /status IN \('active', 'pending'\)/i);
  assert.match(legacyRecoveryMigration, /email_verified_at IS NULL/i);
  assert.match(legacyRecoveryMigration, /password_hash = NULL/i);
  assert.match(legacyRecoveryMigration, /password_salt = NULL/i);
  assert.match(legacyRecoveryMigration, /password_iterations = NULL/i);
});

test("rate-limit pruning uses a five-minute deduplicated database gate, not a one-second modulo", () => {
  assert.match(workerSource, /Math\.floor\(now \/ 300\) \* 300/);
  assert.match(workerSource, /__maintenance__:auth-rate-limit-prune/);
  assert.match(workerSource, /RETURNING bucket_key/);
  assert.doesNotMatch(workerSource, /now % 300 === 0/);
});
