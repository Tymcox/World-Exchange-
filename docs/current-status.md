# Production readiness update — 2026-12-22

This section is the current verified snapshot. Historical snapshots are retained below for audit context and are explicitly superseded by this section.

## GitHub state

- Repository: `Tymcox/World-Exchange-`; default branch: `main`.
- PR #15 (seller draft workspace) was merged into the integration branch as commit `b0739afdbb72e34e36f4442f7432a1f1e61eabc7`.
- PR #11 (account registration, email verification, auth proxy and integrated seller draft work) was merged into `main` by merge commit `c57610d1644f06b6717a9f4cc3e032daeed3c624`.
- All five required CI workflows passed on PR head `b0739afdbb72e34e36f4442f7432a1f1e61eabc7`. The main-branch push run for `WORLD OF EXCHANGE CI` also passed on `c57610d1644f06b6717a9f4cc3e032daeed3c624`.
- A general Codex code-review receipt says no major issues for `b0739afdbb`. No separate independent security-review receipt tied to the exact full SHA `b0739afdbb72e34e36f4442f7432a1f1e61eabc7` was found.
- GitHub `main` currently has branch protection disabled and the repository has no rulesets. Required status checks are therefore not enforced before merges.

## Cloudflare state

- Pages project: `world-of-exchange`; production branch: `main`.
- There are currently zero production Pages deployments and no canonical deployment. The canonical URL `https://world-of-exchange.pages.dev/` returned HTTP 404 in the latest read-only check.
- Production Pages service binding `WOE_API` now targets `world-exchange-api` (read-back verified). Automatic production deployments are disabled while release blockers remain. No production Pages deployment exists yet.
- The latest successful Pages deployment is preview `https://ea5e161a.world-of-exchange.pages.dev`, created 2026-12-22 from branch `feature/listing-drafts-rebased`, commit `8916a7d7899b1c358bf22438fed4ed6ef4f907a7`. Its `WOE_API` binding targets `world-exchange-api-staging`.
- Preview read-only smoke checks: homepage rendered; `/api/health` returned `ok:true`; `/api/sources?limit=1` returned a research-only record and total count 335; `/api/auth/me` returned `{user:null}`; anonymous `GET /api/listings/mine` returned HTTP 401.
- Production API Worker `world-exchange-api` is bound to production D1 `world-exchange-production` and the private production email adapter. Staging Worker `world-exchange-api-staging` is bound to TEST D1 `world-exchange-test` and the non-delivering test email sink.
- The production email adapter currently exposes only its internal authentication-token binding. `RESEND_API_KEY` and `EMAIL_FROM` are not configured, so the adapter intentionally returns 503 and real email delivery remains fail-closed.
- Production API `APP_ORIGIN` is `https://world-of-exchange.pages.dev`. Staging `APP_ORIGIN` points to the stable preview alias `https://feature-listing-drafts-rebas.world-of-exchange.pages.dev`.

## D1 and recovery

- Production D1: `world-exchange-production` (EU). Previous read-only inspection confirmed 23 application tables, 335 source records, 0 users, 0 listings, 0 categories and 9 recorded migrations.
- TEST D1: `world-exchange-test`. Previous read-only inspection confirmed 6 seeded categories and 10 recorded migrations, with 0 users and 0 listings.
- Migrations `0006_seed_categories.sql` and `0010_seller_draft_lookup_index.sql` are present in TEST but not recorded in production. Reconcile the production migration history and schema before applying either migration.
- A fresh production SQL export was restored successfully into a temporary EU D1 database and structurally verified (23 tables, 335 source rows, 9 migration rows). The temporary database was deleted afterwards. Cloudflare denied `PRAGMA integrity_check` with `SQLITE_AUTH`, so this is a successful restore rehearsal, not a full SQLite integrity certification.

## Product scope and release decision

- Seller drafts are private and are not published listings.
- All 335 source records remain research-only. External imports and direct bidding are not authorized; commissions are not agreed.
- Public listing publication, partner imports, bidding, orders, payments, payouts and commissions remain disabled.
- The project is not production-launched. Do not claim production readiness until the exact current code has an independent security review, the Pages binding and deployment are corrected, email delivery is configured and end-to-end tested, D1 migrations are reconciled, and the required product/legal/operational gates are passed.
- Production Pages configuration was adjusted after the earlier snapshot: production `WOE_API` now targets `world-exchange-api`, and automatic production deployments are disabled until release gates pass. No production Pages deployment, Worker version, D1 schema/data/migration, or email secret was changed.

## Required next steps

1. Obtain and record a separate independent security review against the exact integrated full SHA, covering seller-draft ownership/privacy, auth/session/token handling, cross-tab/logout behavior, verified-account eligibility, email delivery trust boundaries and SQL/migration safety.
2. Enable GitHub branch protection and require the relevant CI checks before merge.
3. Keep automatic production deployments disabled until all release gates pass. Then explicitly enable production deployments and deploy the reviewed `main` commit.
4. Reconcile production D1 migration history and schema; test migrations against a disposable restore before any production migration.
5. Configure a verified sender domain and provider credentials for the production email adapter, then run a controlled end-to-end email test.
6. Deploy the exact approved `main` commit to Pages production and verify homepage, API health, auth, seller-draft isolation and error behavior before announcing launch.

---

## Historical snapshots (superseded)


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
