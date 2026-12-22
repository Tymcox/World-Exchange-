# Production readiness update — 2026-12-22

This top section is the current verified snapshot. The dated historical snapshots below are retained for audit history and are not current where they conflict with this section.

## GitHub

- Repository: `Tymcox/World-Exchange-`.
- PR #15 was merged into `integration/auth-email-launch` on 2026-12-22.
- Merge commit: `b0739afdbb72e34e36f4442f7432a1f1e61eabc7`; merged PR head: `8916a7d7899b1c358bf22438fed4ed6ef4f907a7`.
- Five required CI workflows passed on that exact PR head.
- A Codex code-review receipt reports no major issues for the exact PR head. A separate independent security-review receipt for that SHA has been requested but has not yet been read back.
- PR #15 merge is an integration milestone, not a production release. The Pages production branch remains `main`.

## Preview

- Successful isolated Pages preview: [https://ea5e161a.world-of-exchange.pages.dev](https://ea5e161a.world-of-exchange.pages.dev).
- Deployment commit: `8916a7d7899b1c358bf22438fed4ed6ef4f907a7`.
- Preview is wired to `world-exchange-api-staging`, which uses TEST D1 and a non-delivering email sink.
- Previously verified preview smoke checks: `GET /api/health` returned success; `GET /api/auth/me` returned an anonymous user; unauthenticated `GET /api/listings/mine` returned HTTP 401; `GET /api/sources?limit=1` returned the read-only source catalogue (335 records).
- Live registration, email verification, and seller-draft end-to-end tests with a test mailbox are not yet complete.

## Production database and backup

- Production D1: `world-exchange-production`.
- Current read-only migration-history check shows migrations through `0009_legacy_account_reverification.sql`; `0006_seed_categories.sql` and `0010_seller_draft_lookup_index.sql` are absent.
- Production `categories` table currently has zero rows.
- TEST D1 has the six expected first-party categories and the composite seller-draft index; its query plan uses the index without a temporary ORDER BY B-tree.
- A fresh D1-compatible production SQL export was completed during this continuation, bookmark `00000016-00000000-00005149-3f4af7ad4aa7cdd5c82581ce12089f4a` (supersedes the earlier export bookmark).
- Restore rehearsal and independent dump-content verification remain incomplete. The new export is complete and Cloudflare returned a short-lived signed download URL, but the file could not yet be transferred into the isolated restore workflow. Listing R2 buckets through the Cloudflare API returned error 10042, asking to enable R2 through the Cloudflare Dashboard. No restore was attempted and no production data was changed.
- Do not use production time-travel restore as a substitute. Any rehearsal must restore into a newly created isolated D1 database.

## Production Pages, Workers, and email

- Pages project: `world-of-exchange`; production branch: `main`.
- No canonical production deployment is present in the deployment list.
- Production Pages `WOE_API` still points to `world-exchange-api-test`, not `world-exchange-api`.
- Production API Worker remains on its older version 3.
- Production email-delivery Worker has `EMAIL_DELIVERY_TOKEN`, but is missing `RESEND_API_KEY` and `EMAIL_FROM`. Real production email delivery is not configured.
- No production Pages deployment, production Worker deployment, production binding change, or production D1 migration was performed during this audit.

## Product and authorization boundaries

- Private seller drafts are not published listings and cannot be bid on.
- All 335 source records remain research-only. External imports and direct bidding are not authorized; commissions are not agreed.
- Payments, public listing publication, live bidding, and partner commissions remain disabled.
- A production launch additionally requires moderation, operational controls, legal/partner permissions, a verified sender/domain, and end-to-end testing appropriate to the actual launch scope.

## Release decision

**Do not deploy to production yet.** The remaining gates are:

1. Enable/access R2 or obtain the SQL export file through a secure supported path, verify its contents, and rehearse import into an isolated D1 database.
2. Read back the independent security review for exact SHA `8916a7d7899b1c358bf22438fed4ed6ef4f907a7`; address findings and rerun CI if needed.
3. Complete isolated staging end-to-end registration, email verification, login, and seller-draft ownership tests.
4. Configure and verify production sender domain and email provider credentials.
5. Reconcile production Pages binding, production Worker code, and production migration history only after all backup and review gates pass.
6. Keep imports, bidding, payments, and commissions disabled until their permissions, legal controls, and technical workflows are separately approved.

---

# Production readiness update — 2026-12-19

This is the latest verified status. Older snapshots below are historical and must not be treated as current where they differ.

## GitHub release candidates

- Repository: `Tymcox/World-Exchange-`.
- PR #11 remains open and Draft, based on `main`. Current HEAD: `9df8a800e512fc3ec7670a7413edb0fe541c748c`.
- PR #15 remains open and Draft, based on `integration/auth-email-launch`. Its seller-draft implementation has been synchronized with the latest integration-base changes; fresh validation is required on the resulting HEAD.
- All five required GitHub Actions workflows must be re-run and confirmed against the resulting post-integration PR #15 HEAD.
- Previous Codex review receipts refer to older commits and are not valid release evidence for the resulting PR #15 HEAD.
- Fresh code review and independent security review are required for the exact resulting PR #15 full SHA; neither is considered complete until a matching receipt and findings state are read back.
- PR #11 has no unresolved review threads after read-back. PR #15 has no unresolved review threads after read-back; the stale-response and seller-eligibility findings have been fixed and their threads resolved.
- No PR has been merged. No production deployment or production binding change has been performed.

## Preview and API verification

- An isolated Pages preview exists at `https://d5e0123d.world-of-exchange.pages.dev`, deployed from the earlier PR #15 commit `7c606ac001e0823df31cdc773168e4752026d6a2`.
- The preview uses `world-exchange-api-staging` and TEST D1, not production.
- Read-only preview checks previously confirmed homepage delivery, API health, source catalogue response (335 research-only records), anonymous auth state, and denial of anonymous seller-draft access.
- The preview has not yet been redeployed from the latest post-integration PR #15 HEAD; browser/API smoke tests for that exact build remain pending.

## Database and migration status

- Production D1 has migration records through `0009_legacy_account_reverification.sql`; it has 335 source records, zero users, zero sessions, zero listings, and zero seeded categories.
- TEST D1 has the same source catalogue and six seeded categories from migration `0006_seed_categories.sql`; it has zero users, zero sessions, and zero listings.
- Migration `0006_seed_categories.sql` inserts six first-party categories with `INSERT OR IGNORE`. It has been applied and verified in TEST D1 only.
- Production D1 has a different recorded migration history, including `0002_core_marketplace.sql`, and does not show migration 0006. Do not apply 0006 to production until the production schema and migration history have been reconciled and the release/security gates have passed.
- No production data was modified during this update.

## Cloudflare production blockers

- Pages project: `world-of-exchange`; no canonical production deployment or project-controlled custom domain is confirmed.
- Production Pages `WOE_API` still targets the legacy test Worker `world-exchange-api-test`, not the production API Worker. This is a release blocker.
- The separate production API Worker is bound to production D1 and the private production email adapter. Staging remains isolated on TEST D1.
- Real email delivery is fail-closed until a verified sender domain and provider credentials are configured and tested.
- No production email, public listing publication, authorized external-feed import, direct bidding, payments, or partner commissions are enabled.

## Implemented capability versus remaining product work

- Authentication, email verification, password setup, same-origin auth proxy, and seller-only private listing drafts are present in the open PR stack.
- Seller drafts are not published listings. There is no complete public listing moderation/publication workflow, media upload pipeline, admin operations console, real auction lifecycle, atomic live bidding, or payment/payout system ready for launch.
- All 335 source records remain research-only; imports and direct bidding are not authorized, and commissions are not agreed.
- Legal, partner-permission, identity, consumer-protection, payment-provider, tax, and operational approvals remain separate launch gates.

## Release decision

Keep both PRs Draft and do not merge or deploy production until:
1. Fresh code review and independent security review are recorded against the exact current full HEAD SHAs.
2. Any new findings are fixed and CI is rerun on the resulting commits.
3. The latest PR #15 code is deployed to an isolated preview and browser/API smoke-tested.
4. Production Pages bindings, production D1 migration history, backups/restore, and production API behavior are reconciled and verified.
5. A project-controlled domain and verified email sender/provider are configured and end-to-end tested.
6. The public listing, moderation, auction, payments, legal, and operational scope is genuinely ready for the launch being claimed.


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
