-- WORLD OF EXCHANGE 0004: contract-backed partner and commission records.
-- A draft or unsigned agreement never enables commission or external access.
CREATE TABLE IF NOT EXISTS partner_agreements (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(id),
  partner_legal_name TEXT NOT NULL,
  contract_reference TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','review','active','suspended','expired','terminated')),
  signed_at TEXT,
  valid_from TEXT,
  valid_until TEXT,
  payer TEXT CHECK(payer IS NULL OR payer IN ('partner','seller','buyer','other')),
  commission_basis TEXT
    CHECK(commission_basis IS NULL OR commission_basis IN ('percentage','fixed','none')),
  commission_rate_bps INTEGER
    CHECK(commission_rate_bps IS NULL OR commission_rate_bps BETWEEN 0 AND 10000),
  commission_fixed_minor INTEGER
    CHECK(commission_fixed_minor IS NULL OR commission_fixed_minor >= 0),
  commission_currency TEXT,
  attribution_window_seconds INTEGER
    CHECK(attribution_window_seconds IS NULL OR attribution_window_seconds BETWEEN 0 AND 7776000),
  listing_import_allowed INTEGER NOT NULL DEFAULT 0 CHECK(listing_import_allowed IN (0,1)),
  direct_bidding_allowed INTEGER NOT NULL DEFAULT 0 CHECK(direct_bidding_allowed IN (0,1)),
  document_url TEXT,
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(status <> 'active' OR (signed_at IS NOT NULL AND valid_from IS NOT NULL)),
  CHECK(direct_bidding_allowed = 0 OR listing_import_allowed = 1)
);
CREATE INDEX IF NOT EXISTS ix_partner_agreements_source_status
  ON partner_agreements(source_id, status, valid_until);
CREATE TABLE IF NOT EXISTS commission_ledger (
  id TEXT PRIMARY KEY,
  agreement_id TEXT NOT NULL REFERENCES partner_agreements(id),
  source_id TEXT NOT NULL REFERENCES sources(id),
  external_transaction_ref TEXT,
  attribution_ref TEXT,
  gross_amount_minor INTEGER NOT NULL CHECK(gross_amount_minor >= 0),
  commission_amount_minor INTEGER NOT NULL CHECK(commission_amount_minor >= 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','eligible','invoiced','paid','reversed','disputed')),
  eligible_at TEXT,
  settled_at TEXT,
  reversal_of TEXT REFERENCES commission_ledger(id),
  evidence_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(agreement_id, external_transaction_ref)
);
CREATE INDEX IF NOT EXISTS ix_commission_ledger_status
  ON commission_ledger(status, created_at);
CREATE TABLE IF NOT EXISTS source_verification_log (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(id),
  checked_url TEXT,
  verification_method TEXT NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('confirmed','redirected','unavailable','blocked','needs_manual_review')),
  checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes TEXT,
  checked_by TEXT REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS ix_source_verification_source_date
  ON source_verification_log(source_id, checked_at DESC);
