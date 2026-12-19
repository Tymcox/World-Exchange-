-- Require legacy accounts without verified mailbox ownership to re-verify.
-- Apply only after review and a verified backup of the target D1 database.
-- Existing password credentials and sessions are revoked so verification
-- cannot silently reactivate an old credential known to someone else.
UPDATE users
SET status = 'pending',
    password_hash = NULL,
    password_salt = NULL,
    password_iterations = NULL
WHERE status IN ('active', 'pending')
  AND email_verified_at IS NULL;

DELETE FROM sessions
WHERE user_id IN (
  SELECT id
  FROM users
  WHERE status = 'pending'
    AND email_verified_at IS NULL
);
