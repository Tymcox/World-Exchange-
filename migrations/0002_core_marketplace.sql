-- WORLD OF EXCHANGE core marketplace schema.
-- This migration creates empty application tables only. It imports no source
-- catalogue records and does not authorize external imports, bidding or fees.

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES categories(id),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  source_type TEXT NOT NULL,
  access_method TEXT NOT NULL DEFAULT 'to_be_verified',
  access_status TEXT NOT NULL DEFAULT 'research',
  listing_import TEXT NOT NULL DEFAULT 'not_authorized',
  direct_bidding TEXT NOT NULL DEFAULT 'not_authorized',
  commission_status TEXT NOT NULL DEFAULT 'not_agreed',
  public_url TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS country_market_settings (
  country_code TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  default_locale TEXT NOT NULL DEFAULT 'en',
  default_currency TEXT NOT NULL,
  legal_review_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK(legal_review_status IN ('not_started','in_review','approved','blocked')),
  payments_tested INTEGER NOT NULL DEFAULT 0,
  shipping_tested INTEGER NOT NULL DEFAULT 0,
  support_ready INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id),
  category_id TEXT NOT NULL REFERENCES categories(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  country_code TEXT NOT NULL,
  region TEXT,
  city TEXT,
  locale TEXT NOT NULL DEFAULT 'en',
  currency TEXT NOT NULL,
  price_minor INTEGER NOT NULL CHECK(price_minor >= 0),
  sale_type TEXT NOT NULL CHECK(sale_type IN ('auction','fixed_price','make_offer')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','pending_review','active','sold','ended','rejected','removed')),
  starts_at TEXT,
  ends_at TEXT,
  current_price_minor INTEGER,
  min_increment_minor INTEGER NOT NULL DEFAULT 100 CHECK(min_increment_minor >= 1),
  bid_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bids (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  bidder_id TEXT NOT NULL REFERENCES users(id),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'accepted'
    CHECK(status IN ('accepted','rejected','withdrawn')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  buyer_id TEXT NOT NULL REFERENCES users(id),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  currency TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','accepted','declined','cancelled','expired')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  buyer_id TEXT NOT NULL REFERENCES users(id),
  seller_id TEXT NOT NULL REFERENCES users(id),
  amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','awaiting_payment','paid','shipped','completed','cancelled','disputed','refunded')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_records (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  provider TEXT NOT NULL,
  provider_reference TEXT,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_started',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS seller_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  seller_type TEXT NOT NULL DEFAULT 'individual'
    CHECK(seller_type IN ('individual','business')),
  legal_name TEXT,
  business_name TEXT,
  country_code TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK(verification_status IN ('not_started','pending','verified','rejected','expired')),
  verification_reviewed_at TEXT,
  payout_provider TEXT,
  payout_account_ref TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS listing_media (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  media_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK(moderation_status IN ('pending','approved','rejected'))
);

CREATE TABLE IF NOT EXISTS disputes (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  opened_by TEXT NOT NULL REFERENCES users(id),
  reason_code TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open','investigating','resolved','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bids_listing_time ON bids(listing_id, created_at);
CREATE INDEX IF NOT EXISTS idx_listings_auction_end ON listings(status, ends_at);
CREATE INDEX IF NOT EXISTS idx_listings_market ON listings(country_code, category_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_sources_region ON sources(region);
CREATE INDEX IF NOT EXISTS idx_sources_status ON sources(access_status);
CREATE INDEX IF NOT EXISTS idx_sources_type ON sources(source_type);
