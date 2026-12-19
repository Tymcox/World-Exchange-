import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../migrations/0010_seller_draft_lookup_index.sql", import.meta.url), "utf8");
const listingApi = await readFile(new URL("../workers/listings-api.js", import.meta.url), "utf8");

test("seller draft lookup has a composite index matching filters and newest-first ordering", () => {
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_listings_seller_source_status_created/i);
  assert.match(migration, /ON listings\s*\(\s*seller_id\s*,\s*source_kind\s*,\s*status\s*,\s*created_at DESC\s*\)/i);
  assert.match(listingApi, /WHERE seller_id = \? AND status = 'draft' AND source_kind = 'woe'.*ORDER BY created_at DESC LIMIT 50/);
  assert.match(listingApi, /sellerId: user\.id/);
});
