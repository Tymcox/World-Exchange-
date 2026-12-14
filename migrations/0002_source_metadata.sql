-- WORLD OF EXCHANGE: source metadata fields.
-- Nullable by design: values must be researched and verified per source.
ALTER TABLE sources ADD COLUMN country_code TEXT;
ALTER TABLE sources ADD COLUMN locale TEXT;
ALTER TABLE sources ADD COLUMN currency_code TEXT;
ALTER TABLE sources ADD COLUMN categories_json TEXT;
ALTER TABLE sources ADD COLUMN verified_at TEXT;
