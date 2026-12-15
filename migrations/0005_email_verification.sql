-- Email verification foundation.
-- Apply only after review and backup. This file is not applied automatically.

ALTER TABLE users ADD COLUMN email_verified_at TEXT;

CREATE TABLE email_verification_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_email_verification_tokens_user
  ON email_verification_tokens(user_id);

CREATE INDEX idx_email_verification_tokens_expiry
  ON email_verification_tokens(expires_at);

-- At most one outstanding token per account. Resend must consume/revoke
-- the previous token before inserting a replacement.
CREATE UNIQUE INDEX idx_email_verification_tokens_one_outstanding
  ON email_verification_tokens(user_id)
  WHERE consumed_at IS NULL;
