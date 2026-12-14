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
