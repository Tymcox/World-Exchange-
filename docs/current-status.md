# Production readiness update — 2026-12-19

This section supersedes older snapshots below wherever they conflict. Verified against GitHub and the connected Cloudflare account on 2026-12-19.

## GitHub and preview
- PR #11 remains open and Draft; current reviewed code commit at the time of this update is `95dd80908a97e3c91c09ff903513fdabe31f690c`.
- Five CI workflows passed and all 21 review threads were resolved on that commit. An independent Codex review found no major issues.
- A Pages preview was deployed from that exact commit: `https://121acf7a.world-of-exchange.pages.dev`.
- Read-only smoke checks passed for the homepage, `GET /api/sources?limit=1` (335 records), and anonymous `GET /api/auth/me` (`{"user":null}`).

## Cloudflare environments
- Preview Pages binding `WOE_API` targets `world-exchange-api-staging`.
- Staging API Worker uses only `world-exchange-test` D1 and a private service binding to `world-of-exchange-email-delivery-test`.
- Production D1 `world-exchange-production` has the full schema and nine migration records: `0001_initial_schema.sql`, `0002_add_password_derivation_columns.sql`, `0002_core_marketplace.sql`, `0002_source_metadata.sql`, `0003_auction_safety.sql`, `0004_partner_commissions.sql`, `0005_email_verification.sql`, `0008_password_setup_after_verification.sql`, and `0009_legacy_account_reverification.sql`.
- A D1 Time Travel bookmark was captured before production schema initialization.
- Only the 335 public catalogue rows were copied from staging to production. No user, session, order, bid, or account data was copied.
- All 335 production source rows remain `research`, with listing import `not_authorized`, direct bidding `not_authorized`, and commissions `not_agreed`.
- Separate production Workers `world-exchange-api` and `world-of-exchange-email-delivery` are deployed with unique production secrets. Both have workers.dev and preview URLs disabled. The API binds only to production D1 and the private email adapter.
- Production Pages binding has deliberately not been changed and still targets the legacy test Worker. No production Pages deployment, custom domain, DNS change, live email, payment, or live bidding has been enabled.

## Email and domain blockers
- Resend adapter code and separate staging/production adapter Workers are deployed. Actual delivery is disabled until a Resend API key and verified sender domain are configured.
- The adapter needs `RESEND_API_KEY` and `EMAIL_FROM`; the API Worker needs the existing internal `EMAIL_DELIVERY_TOKEN` and `APP_ORIGIN` settings.
- `worldofexchange.com` is registered at GoDaddy and listed for sale; it is not available for ordinary registration.
- Cloudflare Registrar reports `worldofexchange.net`, `worldofexchange.org`, and `worldofexchange.exchange` as available at the checked time. No alternative domain has been purchased.
- No Cloudflare DNS zone is connected to this account.

## Release decision
Keep PR #11 Draft and production Pages unchanged until a sender domain and Resend credentials are configured, production Pages can be tested end-to-end against the production API, and the remaining marketplace feature/security work is reviewed. External source imports, direct bidding, partner commissions, and payments remain disabled unless separately authorized and contractually verified.

---

# Current verified snapshot — 2026-12-16

This snapshot supersedes older notes below wherever they differ. It records read-back evidence from GitHub and the connected Cloudflare account. No production deployment, production database, payment, or live auction has been enabled.

## GitHub

- Repository: `Tymcox/World-Exchange-`; production branch: `main`.
- Merged into `main`: baseline CI/static contracts (PR #2), email-verification schema/security contract (PR #5), and hardened email-delivery adapter validation (PR #10).
- Consolidated integration PR: [PR #11](https://github.com/Tymcox/World-Exchange-/pull/11). It contains the account UI, same-origin auth proxy, email-verification flow, Pages service-binding proxy for the source directory, full source filters, and expanded tests.
- PR #11's latest GitHub Actions checks passed after the latest code changes. It remains unmerged and undeployed because production configuration is incomplete.
- The previous stacked PRs #1 and #3 are superseded by the consolidated integration work and should not be merged separately.

## Cloudflare Pages and Workers

- Pages project: `world-of-exchange`; production branch: `main`.
- The project has only the default `world-of-exchange.pages.dev` domain configured. No custom domain or DNS zone is connected.
- No canonical production deployment is present. The default production hostname currently does not serve a production deployment.
- The latest recorded Pages deployment is an older preview from `feature/auth-flow-frontend`; the current integration branch has not been deployed as a preview.
- Both Pages environments currently bind `WOE_API` to `world-exchange-api-test`. Production must be pointed to a separate production API Worker before release.
- The test Worker has D1 binding `DB` and secret `PASSWORD_PEPPER`. It does not yet have the `EMAIL_DELIVERY` service binding or the required email-verification origin configuration.
- Worker observability query-string redaction is now enabled and was verified by reading the settings back.

## Test D1 database and source catalog

- Database: `world-exchange-test`; 21 tables.
- Users: 0. Listings: 0. Bids: 0.
- Source records: 335. Of these, 285 have no public URL and 50 have a URL.
- All 335 source records remain `research`, with listing import `not_authorized`, direct bidding `not_authorized`, and commissions `not_agreed`.
- The email-verification migration `0005_email_verification.sql` is present in source control but has not been applied to the test D1 database.
- The catalog filter controls now cover all 21 regions and all 11 source types represented in D1, with Czech, English and German labels.

## Remaining release blockers

1. Create a separate production D1 database and production API Worker; do not use the test database for live users.
2. Back up the target database, review the migration order, apply the email-verification migration, and verify it by read-back.
3. Configure the production application origin and an internal email-delivery service binding.
4. Provide a verified sending domain and Resend credentials. No verified sender domain or Resend API secret is configured on the API Worker.
5. Verify the source records and their official URLs/terms. Until then, keep every source read-only and unauthorized.
6. Implement and test listing creation, seller moderation, media handling and administration. The visible listing cards remain clearly labelled demo content.
7. Keep payments, partner commissions, external imports and live bidding disabled until legal, contractual, provider and technical checks are complete.
8. Deploy the current integration to preview, run browser end-to-end tests, then create and verify the production deployment.

# Verified implementation status

Last checked: 2026-12-14 (UTC)

This document records only facts verified against the connected GitHub and Cloudflare resources. A resource existing does not mean its feature is production-ready.

## Repository and deployment

- Repository: `Tymcox/World-Exchange-`
- Default branch: `main`
- Frontend: static responsive prototype in `index.html`, `styles.css`, `app.js`, and `i18n.js`.
- Cloudflare Pages project: `world-of-exchange`.
- A preview deployment was reported with successful status on branch `preview/source-directory`.
- No successful production deployment was confirmed in this check.
- Cloudflare Worker: `world-exchange-api-test`.
- Worker settings include a D1 binding named `DB` and a secret binding named `PASSWORD_PEPPER`.
- The Cloudflare API connector did not provide the Worker source body in this check, and direct public endpoint verification was unavailable. Do not infer route behavior from bindings alone.

## D1 database

Database: `4efdf91f-a74d-4ff6-93fe-bd98673ad691`

Verified tables include:

- Identity: `users`, `user_profiles`, `sessions`, `auth_rate_limits`
- Marketplace: `categories`, `listings`, `listing_media`, `offers`
- Auctions: `bids`
- Commerce: `orders`, `payment_records`, `disputes`
- Sources and partners: `sources`, `source_verification_log`, `partner_agreements`, `commission_ledger`
- Operations: `audit_log`, `audit_logs`, `country_market_settings`, `d1_migrations`, `seller_profiles`

Five migration records are present:
`0001_initial_schema.sql`, `0002_add_password_derivation_columns.sql`, `0002_source_metadata.sql`, `0003_auction_safety.sql`, and `0004_partner_commissions.sql`.

At the time of the check:
- Users: 0
- Listings: 0
- External sources: 335, all with `access_status = research`

The presence of auth-related tables does not prove that registration, login, password recovery, session cookies, or role enforcement work. These require code inspection and end-to-end tests.

## Release blockers

1. Inspect and test Worker routes, especially registration, login, logout, current-user/session, listing and bidding endpoints.
2. Verify password hashing, rate limiting, session expiry, secure cookie flags, CSRF protections, and authorization checks.
3. Connect and verify the Pages production branch and deployment.
4. Test listing creation and moderation end to end.
5. Keep all external sources read-only until source terms and partner permissions are verified.
6. Do not enable real-money payments or live bidding until security, legal, provider, and end-to-end checks pass.

## Next implementation order

1. Verify API source and route behavior.
2. Finish authentication and account lifecycle.
3. Add listing CRUD, media handling, and moderation.
4. Add safe auction lifecycle and atomic bid handling.
5. Add partner adapters only where permissions are documented.
6. Complete payments and controlled production launch.

No production readiness is claimed by this status note.

## Backend audit update — 2026-12-15

The earlier notes above are historical snapshots and are superseded where they conflict with the newer inspection:
- The deployed Worker source was successfully retrieved from the Cloudflare API.
- Confirmed deployed routes: health, auth register/login/logout/me, and read-only sources.
- The frontend still does not call the auth routes; its sign-in/create-account controls remain placeholders. Marketplace cards remain hard-coded demo content.
- No listing CRUD routes were found. The auction bid handler remains an isolated module and is not connected to the deployed Worker.
- D1 read-only counts: 0 users, 0 listings, 0 bids, 0 partner agreements, 335 source records. All 335 source records remain research-only and unauthorized for import/direct bidding.
- The auth code uses PBKDF2-HMAC-SHA-256 (310,000 iterations), per-user salts, a pepper secret, hashed session tokens and seven-day HttpOnly/Secure/SameSite=Lax cookies. Important gaps remain: no email-verification/activation flow, pending users can log in, no password recovery, and registration writes are not atomic.
- Full detail and recommended implementation order: [docs/backend-audit-2026-12-15.md](backend-audit-2026-12-15.md).

No test user was created and no production deployment or database mutation was performed.
