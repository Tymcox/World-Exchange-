# Verified deployment update — 2026-12-19

This current-state note supersedes older environment/deployment statements later in this document wherever they conflict. The older sections remain as implementation history and design contract.

- The reviewed integration branch is deployed to an isolated Cloudflare Pages preview at `https://121acf7a.world-of-exchange.pages.dev`.
- Preview `WOE_API` targets `world-exchange-api-staging`, which uses only `world-exchange-test` D1 and a private service binding to `world-of-exchange-email-delivery-test`.
- The production D1 database has been initialized from the reviewed migration chain through `0009_legacy_account_reverification.sql`. A Time Travel bookmark was captured first. It currently has zero users and sessions.
- The 335 public source catalogue records were copied into production with every row still research-only and with imports, direct bidding, and commissions unauthorized.
- Separate production API and Resend adapter Workers are deployed. Both have public workers.dev and preview URLs disabled. The API Worker binds only to production D1 and its private delivery adapter.
- Staging and production adapter Workers are fail-closed until a real `RESEND_API_KEY` and `EMAIL_FROM` on a verified sender domain are configured. No real email has been sent.
- `APP_ORIGIN` is configured on the API Workers. The production Pages binding has not been changed; production Pages still points to the legacy test Worker until release checks are complete.
- The preferred `worldofexchange.com` domain is registered at GoDaddy and listed for sale. It is not available for normal registration. No substitute domain has been purchased and no DNS zone is connected.
- No production Pages deployment, custom domain, payment, partner integration, external listing import, or live bidding has been activated.

The production D1 migration chain was applied only after confirming the target database was empty and capturing a Time Travel bookmark. Migration 0009 therefore revoked no users or sessions. The source catalogue copy contained no user or transaction data.

## Remaining release dependencies

1. Obtain a domain the project can legally use, then connect its DNS to Cloudflare and publish the exact SPF/DKIM records Resend provides.
2. Create/authorize the Resend account and a domain-scoped sending-only API key; set it as the `RESEND_API_KEY` Cloudflare secret on the production adapter and set `EMAIL_FROM` to an address on the verified domain.
3. Run a real end-to-end verification email test using an explicitly controlled test mailbox; confirm delivery, expiry, replay rejection, and password setup.
4. Switch production Pages to the production API only after preview and production-origin checks pass.
5. Keep payments, external source imports, live bidding, and commissions disabled until their legal, contractual, security, and operational prerequisites are independently verified.

---

# Email verification: implementation contract

## Current verified behavior

The previously deployed test Worker created accounts with `users.status = 'pending'` and immediately created a seven-day session; it also allowed pending users to log in. The implementation in this branch changes that behavior. The current deployment and migration state is recorded in the verified deployment update at the top of this document; that update supersedes this historical description.

## Security requirements

1. A newly registered account remains `pending` and has no password credential stored. Registration must not create an authenticated session or permit bidding, selling, listing publication, or other privileged actions.
2. Generate at least 32 cryptographically random bytes for each verification token. Send the raw token only in the verification email. Store only SHA-256(token) in D1.
3. Tokens are single-use and expire after 24 hours. Reissuing a token invalidates prior unconsumed tokens for that user.
4. Verify using a parameterized lookup by token hash and expiry. Replayed, expired, unknown, or concurrently consumed tokens fail closed. In one D1 batch, consume the email token, set `email_verified_at`, and issue a separate short-lived password-setup token. Email verification alone must never activate the account. The mailbox owner must choose a new password using that one-time token; only then may the account become `active`.
5. Pending users cannot log in. Return a consistent response that does not reveal whether an email address is registered. Rate-limit registration and token redemption by source IP plus the applicable identity/token controls. Resend requests are throttled by source IP; the atomic per-account delivery cooldown prevents repeated email issuance without allowing unauthenticated callers to exhaust a mailbox-wide request bucket. Login blocking must be IP-scoped only so an unauthenticated caller cannot lock a victim's account.
6. Do not put raw tokens in logs, analytics, query strings, referrer headers, or database rows. Carry the token in the URL fragment only, then clear it from browser history before submitting it in a POST body. Redact query strings from request logs.
7. Verification links must use the configured canonical application origin, not an untrusted Host or Origin header. Use HTTPS.
8. Add a resend path with generic responses and a cooldown. An email-provider failure must not activate the account; allow safe retry without creating unlimited valid tokens.
9. Keep verification and account activation separate from identity/KYC checks. Email confirmation alone must never authorize high-risk marketplace actions.
10. Add tests for expired token, unknown token, replay, concurrent redemption, pending login denial, rate limiting, email-provider failure, and successful one-time password setup followed by activation.

## Implementation added in the review branch

- `POST /api/auth/verify-email` accepts the raw email token in a JSON body, hashes it, applies rate limiting, and uses a conditional D1 batch to consume the token, mark the mailbox verified, and issue a separate one-time password-setup token. It does not activate the account.
- `verify-email.html` is the Czech/English/German confirmation page. The verification token is carried in the URL fragment (not sent in the HTTP request), read by the browser, removed from browser history immediately, and retained only in page memory until the visitor explicitly presses the **Verify email** button. Only that user action submits it in a same-origin POST body. Merely loading the page, including by an email security scanner, does not consume the token. The page also sets a no-referrer policy.
- `POST /api/auth/resend-verification` returns the same generic 202 response for existing, missing, and non-pending accounts. Requests are throttled by source IP only, so an unauthenticated caller cannot exhaust a mailbox-wide bucket across multiple IPs. Actual email issuance is separately protected by an atomic per-account 60-second cooldown in the D1 batch. Rate-limit counters use a single atomic D1 upsert, and stale-bucket pruning uses a five-minute window marker that elects one cleanup request per window.
- Registration now creates the pending user, profile, and audit record in one D1 batch, stores no password credential, creates no session, and returns a generic 202 response. The registration form asks for no password. Registration has per-IP and per-email throttles; login blocking is per-IP only. Duplicate addresses do not receive a distinct response.
- Login and session lookup both require `status='active'`, a persisted `email_verified_at` marker, and a stored password credential. Migration `0009_legacy_account_reverification.sql` moves legacy active and pending accounts without the marker to pending, clears their old password credentials, and revokes their sessions. They can request a fresh verification email from `/verify-email.html?email=...` and must set a new password after proving mailbox ownership. Login and resend request throttling are source-IP scoped, avoiding attacker-triggered per-email lockout.
- Email tokens use 32 cryptographically random bytes, only SHA-256 hashes are stored, and tokens expire after 24 hours. Password-setup tokens are separately random, hashed, single-use, and expire after 24 hours. The 60-second cooldown is enforced inside the token-issuance helper, including duplicate-registration requests, so it cannot be bypassed through another route.
- Verification email delivery is behind the `EMAIL_DELIVERY` Worker service binding. The adapter sends a JSON POST to `https://email-delivery.internal/send` with `to`, `subject`, `text`, and `html`. The binding must be a trusted internal Worker adapter that performs actual provider delivery and must not log message bodies.
- `APP_ORIGIN` must be a configured HTTPS origin. No email is sent when the origin or service binding is absent. Provider failures do not activate accounts; the user remains pending and can request a resend after the cooldown.
- The Pages auth proxy allowlist includes the verification, password-setup, and resend endpoints. Both proxy and Worker require exact same-origin validation for state-changing requests.
- The Worker independently caps request bodies for registration, login, verification, password setup, and resend at 16 KiB, enforcing the limit while streaming and returning HTTP 413 before JSON parsing or D1 access. The Pages proxy has its own independent streaming byte limit.

## Remaining delivery dependencies

- The Resend adapter is implemented in `workers/email-delivery-resend.js`. It validates recipient/sender/message fields, uses the Resend REST API, sanitizes provider errors, and requires a shared secret for internal service-binding calls.
- Resend currently advertises a free allowance of 3,000 transactional emails/month with a 100/day cap. A verified sending domain and DNS authentication records are required. The free quota is sufficient for an initial low-volume verification flow, but not a promise of production deliverability.
- Before deployment, configure the API Worker with `APP_ORIGIN`, the `EMAIL_DELIVERY` service binding, and an `EMAIL_DELIVERY_TOKEN` secret. Configure the isolated adapter Worker with the same `EMAIL_DELIVERY_TOKEN`, a `RESEND_API_KEY` secret, and an `EMAIL_FROM` address on the verified domain. Keep the adapter Worker without a public route or workers.dev endpoint.
- Verify the sending domain in Resend and publish the exact SPF/DKIM records Resend provides. Do not invent DNS records.
- Cloudflare account/profile selection is still unconfirmed. No account settings, service bindings, variables, or secrets have been changed.
- Mocked Worker runtime tests cover registration with provider failure, pending-login denial, legacy-session rejection, successful activation, replay, expired/unknown tokens, concurrent redemption, parallel rate-limit attempts, and rate limiting across changing IPs. These tests use a fake D1 implementation and do not replace a real Cloudflare D1 integration test.
- Apply migrations `0005_email_verification.sql`, `0008_password_setup_after_verification.sql`, and `0009_legacy_account_reverification.sql` only after review, backup, and confirmation of the exact target D1 database. Migration 0009 intentionally requires legacy users without a verified-email marker to re-verify and choose a new password.
- Deploy only after CI passes and the provider adapter is verified in a non-production environment.

## Database migration

`migrations/0005_email_verification.sql` adds `users.email_verified_at` and a token table containing only token hashes, expiry, consumption state, and ownership. It has not been applied to any database.

The two historical migrations `0001_initial_schema.sql` and `0002_add_password_derivation_columns.sql` were recovered from the original `feature/auth-d1-foundation` history and restored to the root `migrations/` folder in PR #5. A clean-database replay has not yet been executed.


## Branch safety status

The Worker, Resend adapter, tests, and verification-page changes are committed to `work/email-verification-implementation-v3` for review. The Pages proxy allowlist change is in PR #4 and must be merged before the verification page can call the new routes through Pages. No Cloudflare Worker deployment, Pages deployment, D1 write, migration application, email-provider configuration, or secret change has been performed.
