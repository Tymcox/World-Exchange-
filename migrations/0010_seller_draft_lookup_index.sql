-- WORLD OF EXCHANGE 0010: efficient seller-owned private draft listing reads.
-- Equality filters (seller_id, source_kind, status) precede the newest-first sort key.
CREATE INDEX IF NOT EXISTS idx_listings_seller_source_status_created
ON listings (seller_id, source_kind, status, created_at DESC);
