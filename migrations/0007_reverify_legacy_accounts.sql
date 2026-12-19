-- WORLD OF EXCHANGE 0007: require re-verification for legacy active accounts.
-- Older accounts predate the email_verified_at marker. Do not silently treat
-- their historical active status as proof of email ownership.
-- These accounts become pending and can use the existing generic resend flow.
UPDATE users
SET status = 'pending'
WHERE status = 'active'
  AND email_verified_at IS NULL;
