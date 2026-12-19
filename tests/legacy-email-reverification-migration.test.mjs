import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../migrations/0007_reverify_legacy_accounts.sql", import.meta.url), "utf8");

test("legacy active accounts without a persisted verification marker must re-verify", () => {
  assert.match(migration, /UPDATE users/i);
  assert.match(migration, /SET status = 'pending'/i);
  assert.match(migration, /WHERE status = 'active'/i);
  assert.match(migration, /email_verified_at IS NULL/i);
  assert.doesNotMatch(migration, /DELETE FROM|DROP TABLE|email_verified_at\s*=\s*CURRENT_TIMESTAMP/i);
});
