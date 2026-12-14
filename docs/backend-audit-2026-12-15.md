# WORLD OF EXCHANGE — backend and integration audit

Checked: 2026-12-15
Scope: read-only inspection of the deployed Cloudflare Worker, GitHub source, frontend integration and D1 test database. No user records or production data were changed.

## Executive result

The deployed test Worker is not empty: it contains working route implementations for health, account registration, login, logout, current session lookup and the read-only source directory. However, the public website is still a frontend prototype. The account buttons are placeholder notices, the visible listings are hard-coded demo data, and the website does not call the authentication routes. There are no listing CRUD routes in the deployed Worker. The auction bid handler is committed as a separate module but is not wired into the deployed Worker.

The D1 test database currently contains 335 source registry rows, all with `access_status=research`, `listing_import=not_authorized`, `direct_bidding=not_authorized`, and `commission_status=not_agreed`. It contains 0 users, 0 listings, 0 bids and 0 partner agreements.

## Confirmed deployed Worker behavior

Worker: `world-exchange-api-test`
Public hostname: `world-exchange-api-test.safry-jan1986.workers.dev`
D1 binding: `DB`
Secret binding: `PASSWORD_PEPPER`

Routes found in the deployed Worker source:
- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET|OPTIONS /api/sources`

Authentication implementation details observed in source:
- PBKDF2-HMAC-SHA-256 password derivation with 310,000 iterations and a per-user random 16-byte salt.
- A server-side pepper is read from the `PASSWORD_PEPPER` secret binding.
- Session tokens are random 32-byte values; only their SHA-256 hashes are stored in D1.
- Session lifetime is seven days.
- Session cookie is `HttpOnly; Secure; SameSite=Lax; Path=/`.
- Rate limit is 10 attempts per 15-minute window, keyed by a hash of IP address and identity.
- Mutating requests with an Origin header are checked against the request URL's origin.

## High-priority gaps

1. **No email verification flow.** Registration creates users with `status='pending'` and immediately creates a session. The schema has no email-verification token or verified-at field, and the Worker has no verification endpoint or email sender.
2. **Pending users can log in.** Login blocks suspended and closed accounts but does not require `status='active'`. The separate bid handler requires an active account, so a newly registered user has no visible or implemented path to become eligible to bid.
3. **No frontend authentication integration.** `index.html` sign-in and create-account controls only show placeholder toast messages. `app.js` does not call `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` or `/api/auth/me`.
4. **No live marketplace CRUD.** The listing cards are hard-coded demo content. The deployed Worker has no listing creation, editing, publishing, offer, seller moderation or media routes.
5. **Auction handler is isolated.** `workers/auction-core.js` is not imported or called by the deployed Worker. No live bidding is available.
6. **Registration is not one atomic operation.** User insertion, profile insertion, audit insertion and session creation are separate D1 operations. A failure part-way through can leave a partially created account.
7. **Origin validation allows missing Origin.** This may be intentional for non-browser clients, but state-changing cookie-authenticated endpoints should use an explicit CSRF strategy and JSON content-type enforcement. Test the chosen policy before changing it.
8. **Email enumeration.** Registration returns a distinct conflict response when an email already exists. Consider a privacy-preserving response and a verification/recovery flow.
9. **No password recovery, account closure, email change, role-management or admin review endpoints were found in the deployed Worker.**

## Frontend-to-backend wiring

- The only live API call found in `app.js` is the read-only `GET /api/sources` request.
- Source directory cards are created with DOM APIs and use textContent for source names and metadata. External links are accepted only when their URL begins with HTTPS and use `rel="noopener noreferrer"`.
- The six visible marketplace cards are local demo data, not D1 listings.
- The standalone `workers/sources-api.js` module duplicates the read-only source route that is currently inlined in the deployed Worker. Keep the two implementations synchronized or make the deployed Worker import the module in a controlled future release.

## Recommended implementation order

1. Add automated tests for all deployed authentication routes, cookie behavior, origin/CSRF policy, rate limiting, duplicate accounts and failure recovery.
2. Design and implement email verification and a safe account activation process. Do not silently mark accounts active.
3. Make registration's user/profile/audit/session creation atomic where supported and tested.
4. Add frontend registration/login/session/logout screens and connect them to the existing API.
5. Implement listing CRUD with seller authorization, draft/review/published states, validation, audit history and safe media upload.
6. Add moderation/admin authorization and operational logging.
7. Only then integrate the isolated auction handler, with concurrency/idempotency tests and no external-lot bidding.
8. Keep payments, escrow, external imports and partner commissions disabled until security, legal, contractual and provider checks are complete.

## Verification limits

- The Worker source and deployed bindings were read from the Cloudflare API.
- D1 checks were read-only SELECT queries.
- Public endpoint requests through the available webpage fetch path were not accessible during this check; historical project notes record earlier smoke tests, but this audit does not claim a fresh successful HTTP smoke test.
- No live registration was submitted, no test user was created, no secret was read, and no deployment or database mutation was performed.
