import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";

const migration = await readFile(new URL("../migrations/0010_seller_draft_lookup_index.sql", import.meta.url), "utf8");

test("seller draft query plan uses the composite index without a temporary sort", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE listings (
        id TEXT PRIMARY KEY,
        seller_id TEXT NOT NULL,
        source_kind TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        title TEXT NOT NULL
      );
      CREATE INDEX ix_listings_source_kind ON listings(source_kind, status);
    `);
    db.exec(migration);
    const plan = db.prepare(`
      EXPLAIN QUERY PLAN
      SELECT id, title, created_at
      FROM listings
      WHERE seller_id = ? AND status = 'draft' AND source_kind = 'woe'
      ORDER BY created_at DESC
      LIMIT 50
    `).all("seller-1");
    const details = plan.map(row => row.detail).join(" | ");
    assert.match(details, /idx_listings_seller_source_status_created/);
    assert.doesNotMatch(details, /USE TEMP B-TREE FOR ORDER BY/i);
  } finally {
    db.close();
  }
});
