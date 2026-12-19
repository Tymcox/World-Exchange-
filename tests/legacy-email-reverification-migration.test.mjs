import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../migrations/0009_legacy_account_reverification.sql", import.meta.url), "utf8");

test("legacy accounts without a persisted verification marker must re-verify and lose old credentials", () => {
  assert.match(migration, /UPDATE users/i);
  assert.match(migration, /SET status = 'pending'/i);
  assert.match(migration, /email_verified_at IS NULL/i);
  assert.match(migration, /password_hash = NULL/i);
  assert.match(migration, /password_salt = NULL/i);
  assert.match(migration, /password_iterations = NULL/i);
  assert.match(migration, /DELETE FROM sessions/i);
  assert.doesNotMatch(migration, /email_verified_at\s*=\s*CURRENT_TIMESTAMP/i);
});
