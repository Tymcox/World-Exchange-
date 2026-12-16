# Email verification: implementation contract

## Current verified behavior

The deployed test Worker creates accounts with `users.status = 'pending'`, but it also creates a seven-day session immediately. Its login route accepts a valid password for a pending account and creates another session. There is no email-verification route, verification timestamp, token table, or mail-provider binding in the inspected Worker source and D1 schema.

## Security requirements

1. A newly registered account remains `pending`. Registration must not create an authenticated session or permit bidding, selling, listing publication, or other privileged actions.
2. Generate at least 32 cryptographically random bytes for each verification token. Send the raw token only in the verification email. Store only SHA-256(token) in D1.
3. Tokens are single-use and expire after 24 hours. Reissuing a token invalidates prior unconsumed tokens for that user.
4. Verify using a parameterized lookup by token hash and expiry. In one D1 batch/transaction, mark the token consumed and set `users.status = 'active'` plus `email_verified_at`. The update must be conditional so replayed, expired, or concurrently consumed tokens cannot activate an account.
5. Pending users cannot log in. Return a consistent response that does not reveal whether an email address is registered. Rate-limit registration, verification requests, and token attempts by IP and normalized email/token bucket.
6. Do not put raw tokens in logs, analytics, URLs outside the verification link, or database rows. Redact query strings from request logs.
7. Verification links must use the configured canonical application origin, not an untrusted Host or Origin header. Use HTTPS.
8. Add a resend path with generic responses and a cooldown. A mail-provider failure must not activate the account; allow safe retry without creating unlimited valid tokens.
9. Keep verification and account activation separate from identity/KYC checks. Email confirmation alone must never authorize high-risk marketplace actions.
10. Add tests for expired token, unknown token, replay, concurrent redemption, pending login denial, rate limiting, email-provider failure, and successful one-time activation.

## Delivery dependencies

- Choose and configure a transactional email provider for the test environment.
- Add its credential as a Cloudflare secret/binding only after explicit account/profile confirmation.
- Keep provider calls behind a small adapter so local tests can mock delivery.
- Implement and test the Worker changes in source control before any deployment.
- Apply migration `0005_email_verification.sql` only after review, backup, and confirmation of the exact target D1 database.

## Database migration

`migrations/0005_email_verification.sql` adds `users.email_verified_at` and a token table containing only token hashes, expiry, consumption state, and ownership. It has not been applied to any database.

## Live test-database compatibility check (2026-12-15)

A read-only inspection of the configured world-exchange-test D1 database confirmed:
- users.id exists and is the table's primary key, so the foreign-key target in this migration exists.
- users.email_verified_at is not present yet.
- email_verification_tokens and its outstanding-token index are not present yet.
- The D1 migration ledger contains the initial schema, password-derivation, source metadata, auction-safety, and partner-commission migrations; none records this email-verification migration.

**Recovery completed in the PR branch:** both historical files were found in the repository's earlier `feature/auth-d1-foundation` history under `worker/migrations/` and restored to the current root `migrations/` directory with their original SQL statements. The filenames now align with the D1 ledger: `0001_initial_schema.sql`, `0002_add_password_derivation_columns.sql`, `0002_source_metadata.sql`, `0003_auction_safety.sql`, and `0004_partner_commissions.sql`. This restores the missing source files, but a clean-database replay has not yet been executed; the original initial migration is additive (`CREATE TABLE IF NOT EXISTS`) because it was designed for a database that could already contain marketplace tables.

This check was read-only. No schema or data was changed.
