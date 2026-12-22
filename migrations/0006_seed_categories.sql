-- WORLD OF EXCHANGE 0006: minimal first-party category taxonomy.
-- These are platform categories, not imported third-party listings or source data.
-- INSERT OR IGNORE makes this migration safe to re-run in a restored test database.
INSERT OR IGNORE INTO categories (id, parent_id, active) VALUES
  ('collectibles', NULL, 1),
  ('gemstones', NULL, 1),
  ('industrial_equipment', NULL, 1),
  ('luxury_goods', NULL, 1),
  ('minerals_specimens', NULL, 1),
  ('vehicles', NULL, 1);
