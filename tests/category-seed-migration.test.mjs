import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../migrations/0006_seed_categories.sql", import.meta.url), "utf8");

test("first-party marketplace taxonomy seeds only the six verified category IDs", () => {
  for (const id of ["collectibles", "gemstones", "industrial_equipment", "luxury_goods", "minerals_specimens", "vehicles"]) {
    assert.match(migration, new RegExp("\\('" + id + "', NULL, 1\\)"));
  }
  assert.equal((migration.match(/\('(?:collectibles|gemstones|industrial_equipment|luxury_goods|minerals_specimens|vehicles)', NULL, 1\)/g) || []).length, 6);
  assert.match(migration, /INSERT OR IGNORE INTO categories/i);
  assert.doesNotMatch(migration, /INSERT INTO listings|INSERT INTO sources|UPDATE |DELETE FROM|DROP TABLE/i);
});
