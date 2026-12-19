-- Password setup after mailbox verification.
-- The raw setup token is never stored; only its SHA-256 hash is persisted.
CREATE TABLE password_setup_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_password_setup_tokens_user
  ON password_setup_tokens(user_id);

CREATE INDEX idx_password_setup_tokens_expiry
  ON password_setup_tokens(expires_at);

CREATE UNIQUE INDEX idx_password_setup_tokens_one_outstanding
  ON password_setup_tokens(user_id)
  WHERE consumed_at IS NULL;
