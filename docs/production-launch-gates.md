# WORLD OF EXCHANGE — production launch gates

Last verified: 2026-12-19 (Europe/Prague)

This is an evidence-based release checklist. A deployed resource is not the same as a production-ready public feature. Keep the marketplace read-only until the gates below are satisfied.

## Current release status

- [x] Five GitHub Actions workflows pass on PR #11 integration head `f01365f0224662a9b6d124745a1738fb2b886df5`.
- [x] Independent Codex security review receipt exists for the preceding code head `95dd80908a97e3c91c09ff903513fdabe31f690c` ("Didn't find any major issues"). A fresh review is still required for the exact current head.
- [x] Production API Worker `world-exchange-api` exists and is bound to production D1 and the private production email adapter.
- [x] Production D1 schema and migration ledger verified directly by SQL.
- [x] Preview Pages deployment exists and its latest known build/deploy completed successfully.
- [ ] PR #11 reviewed on exact current HEAD, marked ready, and merged to main.
- [ ] PR #12 documentation reviewed and merged.
- [ ] PR #15 seller draft feature rebased onto current PR #11 integration head, reviewed, and merged in the correct order.
- [ ] Production Pages `WOE_API` binding changed from test Worker to production Worker only after code integration and controlled release checks.
- [ ] Production Resend API key and verified sender address configured; controlled real email test passed.
- [ ] Canonical domain selected, owned, connected to Cloudflare, and DNS/TLS verified.
- [ ] Full public marketplace lifecycle, media handling, moderation, auctions, payments and operational/legal controls implemented and independently tested before those features are advertised or enabled.

## GitHub state

### PR #11 — secure registration and email verification

- URL: https://github.com/Tymcox/World-Exchange-/pull/11
- State: open, Draft, unmerged; base `main`.
- Current PR head reported by GitHub: `f01365f0224662a9b6d124745a1738fb2b886df5`.
- Five Actions workflows passed on that exact head: main CI, Worker API CI, Auth Proxy CI, Email Verification Migration CI, and Email Verification Implementation CI.
- The previous exact code head `95dd80908a97e3c91c09ff903513fdabe31f690c` received an independent Codex "no major issues" receipt. The later `f01365f` commit includes deployment/readiness documentation; request a fresh review for the current exact head before merging.
- Registration, password setup after mailbox verification, rate limiting, session controls, same-origin auth proxy, and the 335-row read-only source directory are implemented in this integration branch.
- The integration branch is not yet in `main`. Do not point production Pages at its API until the code is merged and a controlled production deployment is completed.

### PR #12 — this launch-gate documentation

- URL: https://github.com/Tymcox/World-Exchange-/pull/12
- State: open, Draft, documentation-only.
- This document has been refreshed against the latest GitHub and Cloudflare evidence. Older conflicting statements have been replaced.

### PR #13 — authentication timing hardening

- URL: https://github.com/Tymcox/World-Exchange-/pull/13
- State: closed, merged into PR #11 integration branch, not directly into `main`.

### PR #15 — seller private-draft workspace

- URL: https://github.com/Tymcox/World-Exchange-/pull/15
- State: open, Draft; stacked on `integration/auth-email-launch`.
- Head: `b7ceead59764b91c5ec9fdf532c47f9412f8bc59`.
- All five GitHub Actions workflows passed on this head.
- GitHub currently reports the PR as not mergeable. Its base SHA is older than the current PR #11 integration head. Reconcile/rebase before review or merge.
- Implements private seller drafts, seller-scoped reads, editing and soft removal, with verified-account checks, rate limits, audit events and same-origin proxy routes.
- Does not implement public listing publication, image upload/moderation, admin review/publish, public listing search, orders, live auctions, payments or commissions.

## Verified Cloudflare state

### Pages

- Project: `world-of-exchange`, connected to `Tymcox/World-Exchange-`, production branch `main`.
- Configured domain: `world-of-exchange.pages.dev` only. No custom domain is configured.
- Preview `WOE_API` points to `world-exchange-api-staging`.
- Production `WOE_API` still points to `world-exchange-api-test`. This is a release blocker. Do not leave production pointed at the test Worker.
- Latest observed deployment was a successful preview for commit `f01365f0224662a9b6d124745a1738fb2b886df5`: https://a021b829.world-of-exchange.pages.dev
- Read-only smoke checks recorded for the preview: homepage, source directory and anonymous auth endpoint.

### Production API and email adapter

- Production API Worker: `world-exchange-api`.
- Production email adapter: `world-of-exchange-email-delivery`, private service binding from the API.
- API is bound to production D1 `world-exchange-production`.
- Public `workers.dev` endpoints are disabled for both production Workers.
- Production API has `APP_ORIGIN=https://world-of-exchange.pages.dev`, plus `PASSWORD_PEPPER` and internal `EMAIL_DELIVERY_TOKEN` secrets.
- Email adapter has the internal `EMAIL_DELIVERY_TOKEN` secret, but the required Resend `RESEND_API_KEY` and valid `EMAIL_FROM` are not configured. Email delivery therefore fails closed. No real email has been sent.
- Secret values were not read or exposed.

### Production D1

- Database: `world-exchange-production`, UUID `079e44e9-a214-4898-b97e-7538a1933c53`, EU jurisdiction.
- Direct SQL verification confirms 23 application tables, including users, sessions, sources, listings, bids, orders, payments, partner agreements, audit logs, email verification tokens and password setup tokens.
- Migration ledger confirms all 9 migrations through `0009_legacy_account_reverification.sql`.
- `sources`: 335 records.
- `users`: 0.
- `listings`: 0.
- The Cloudflare database-list metadata reported `num_tables: 0`, but direct SQL disproved that summary. Use direct D1 SQL/read-back as the source of truth for schema verification.

### Source catalogue and permissions

- The 335 source records remain research-only.
- External listing imports, direct partner bidding and commissions are not authorized merely because a source appears in the catalogue.
- 285 records were previously found without a public URL. Any future source integration requires individual rights, partner authorization and technical verification.

## Product functionality still incomplete

- Homepage listing cards in `app.js` are explicitly demo/sample content, not live listings.
- The live source directory is read-only.
- PR #15 provides private seller drafts only and is not merged.
- Public listing publication, media upload and moderation, admin review/publish workflow, public listing search, real auction lifecycle/live bidding, order completion, payment provider integration/settlement, disputes and commissions are not yet production-ready features.
- Keep partner imports, direct bidding, WOE auctions, payments, escrow and commissions disabled until legal, contractual, provider and technical prerequisites are independently verified.

## External dependencies

1. A domain the project can legally use. `worldofexchange.com` is registered elsewhere and is not available for ordinary registration in the connected Cloudflare account. No alternative domain has been purchased.
2. A Resend account, domain verification, sending-only API key and sender address on that verified domain.
3. A controlled mailbox for end-to-end verification-email testing.
4. Any payment provider, partner agreements, compliance policies and operational support needed before real transactions.

## Safe release sequence

1. Request fresh independent review of the exact PR #11 head `f01365f0224662a9b6d124745a1738fb2b886df5`; resolve findings and rerun all five workflows.
2. Reconcile PR #15 with the latest PR #11 head; rerun all workflows and obtain independent security review.
3. Complete and review this documentation PR #12.
4. Complete controlled preview tests for registration, login, cookies, resend, email verification, password setup and seller draft ownership after email credentials are available.
5. Verify production D1 schema, migration ledger and backup/Time Travel recovery plan before any further writes.
6. Configure verified sender domain, Resend sending-only key and `EMAIL_FROM` on the production adapter. Never print secret values.
7. Merge reviewed code in dependency order. Do not merge a stacked PR before its base is current.
8. Update Pages production service binding to `world-exchange-api` only after main contains the reviewed integration code and the production Worker has passed smoke tests.
9. Add a verified custom domain only after ownership and DNS access are confirmed; verify TLS and canonical redirects.
10. Run a controlled release, smoke tests, monitoring and rollback rehearsal. Remember that code rollback does not roll back database writes.
11. Do not enable external imports, live bidding, payments, escrow or commissions until separate legal, contractual, provider and operational gates pass.

## Evidence log

Record each gate with date, exact commit/resource, result and a link to the relevant PR, workflow, deployment or verification output. Never record secret values, session tokens, personal data or payment data.


## Live URL smoke check — 2026-12-19

Read-only fetches against the currently published URLs:

- `https://world-of-exchange.pages.dev/` returns HTTP 404. There is no working canonical production Pages deployment at this hostname.
- `https://a021b829.world-of-exchange.pages.dev/` serves the current integration preview.
- Preview `GET /api/sources?limit=1` returns the expected read-only source record and pagination metadata for all 335 catalogue entries.
- Preview `GET /api/auth/me` returns `{"user":null}` for an anonymous visitor.
- The Pages preview does not expose the Worker's `/api/health` endpoint through a Pages proxy route; the API health endpoint was smoke-tested directly on the isolated staging Worker earlier.
- No registration or email was triggered during these checks. No account or transaction data was created.
