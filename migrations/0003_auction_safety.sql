-- WORLD OF EXCHANGE 0003: auction safety and bid idempotency.
-- Existing listings/bids remain the core model. This adds the missing controls.
ALTER TABLE listings ADD COLUMN source_kind TEXT NOT NULL DEFAULT 'woe'
  CHECK(source_kind IN ('woe','external_import'));
ALTER TABLE listings ADD COLUMN reserve_price_minor INTEGER
  CHECK(reserve_price_minor IS NULL OR reserve_price_minor >= 0);
ALTER TABLE listings ADD COLUMN buy_now_price_minor INTEGER
  CHECK(buy_now_price_minor IS NULL OR buy_now_price_minor >= 0);
ALTER TABLE listings ADD COLUMN bid_extension_seconds INTEGER NOT NULL DEFAULT 0
  CHECK(bid_extension_seconds >= 0 AND bid_extension_seconds <= 3600);
ALTER TABLE listings ADD COLUMN winner_user_id TEXT REFERENCES users(id);
ALTER TABLE listings ADD COLUMN closed_at TEXT;
ALTER TABLE listings ADD COLUMN auction_terms_version TEXT;
ALTER TABLE bids ADD COLUMN idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS ux_bids_idempotency
  ON bids(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_bids_listing_amount
  ON bids(listing_id, amount_minor DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_listings_auction_state
  ON listings(sale_type, status, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS ix_listings_source_kind
  ON listings(source_kind, status);
