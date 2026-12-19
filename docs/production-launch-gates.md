# WORLD OF EXCHANGE — production launch gates

Last verified: 2026-12-19 (Europe/Prague)

This checklist records verified release gates, not a claim that production is ready. A checkbox is complete only when evidence is recorded.

## Release status

- [ ] Independent security review passed on the exact integration commit.
- [ ] Production API Worker created separately from the test Worker.
- [x] Separate production D1 database created in the EU jurisdiction; application schema is not applied.
- [ ] Production Pages service binding points only to the production API Worker.
- [ ] Production secrets and email service bindings configured and verified without exposing secret values.
- [ ] Production database migrations reviewed, applied in order and verified.
- [ ] Verified sender domain and production email delivery configured.
- [ ] \`worldofexchange.com\` connected to the intended Cloudflare account; DNS/TLS verified.
- [ ] Controlled production deployment, smoke tests and rollback procedure completed.
- [ ] Legal, contractual and provider permissions verified before imports, bidding, payments or commissions are enabled.

## GitHub state

### PR #11 — secure account registration and email verification

- URL: https://github.com/Tymcox/World-Exchange-/pull/11
- State: open, Draft, unmerged; base \`main\`.
- Current head: \`82443f729a562b2410df49492800f0f3fc3dcae3\`.
- All five GitHub Actions workflows passed for this exact head: main CI, Worker API CI, Auth Proxy CI, Email Verification Implementation CI and Email Verification Migration CI.
- The integration branch includes email verification, deferred registration work, asynchronous failed-login audit, rate-limit cleanup, localized auth dialog (CS/EN/DE), responsive logout fix and the empty core marketplace schema migration.
- A fresh independent code/security review was requested against this exact SHA. No completed review receipt for this SHA has been recorded. PR #11 remains Draft.

### PR #12 — this launch-gate documentation

- URL: https://github.com/Tymcox/World-Exchange-/pull/12
- State: open, Draft, documentation-only.
- This document must remain synchronized with the latest PR #11, PR #14 and Cloudflare evidence.

### PR #14 — superseded

- URL: https://github.com/Tymcox/World-Exchange-/pull/14
- State: closed, unmerged. It was superseded because its feature branch had diverged from the integration base and GitHub reported it unmergeable.
- The replacement is PR #15, which is based on the latest integration head and is clean/mergeable.

### PR #15 — seller draft listing workspace

- URL: https://github.com/Tymcox/World-Exchange-/pull/15
- State: open, Draft; stacked on `integration/auth-email-launch`, not targeted at `main`.
- Current head: `dd012160569190bda91c6f8e4a76ef0038eef8f6`; all five GitHub Actions workflows passed on this exact commit.
- Base: latest integration head `98a3b380de11e9827f4cf60928c6c03b0d83d784`; GitHub reports the PR as clean/mergeable.
- Adds `POST /api/listings/drafts` for active verified accounts, with bounded validation, category check, per-account/IP rate limiting and an audit event in the same D1 batch.
- Adds `GET /api/listings/mine`, scoped to the current seller and `status='draft'`, with a hard limit of 50.
- Adds a responsive seller workspace to the website, localized in Czech, English and German. It creates private drafts and displays only the signed-in seller's drafts; user text is rendered safely as text.
- Adds a same-origin Pages proxy for seller routes. It allowlists exact paths and methods, validates Origin for writes, forwards the Pages session cookie through `WOE_API`, and enforces a 16 KiB streaming body limit.
- Requires a non-null persisted `email_verified_at` marker in session lookup, login, draft reads and the draft insert. Migration `0007_reverify_legacy_accounts.sql` moves legacy active accounts without that marker to `pending`, where they can use the existing resend-verification flow.
- Login failure displays a generic re-verification link for any 401, without revealing whether the entered address exists or is pending.
- Registration rejects malformed email addresses before deferring persistence.
- Adds idempotent migration `0006_seed_categories.sql` for six first-party platform categories. It imports no third-party catalogue records.
- No publishing, partner imports, bids, orders, payments, image upload or commissions are enabled.
- Draft editing/deletion, image upload/moderation and admin review/publish workflow remain unimplemented.
- A fresh Codex code review is running on code-equivalent head `7fae489c12e146dd0fe67b8d4b9cf35727ec3c61`; subsequent `dd012...` changes only remove temporary branch-specific workflow triggers. No independent security review receipt has been recorded.

### Related history

- PR #13 was merged into PR #11's integration branch, not into \`main\`. Its head was \`aa9471ce583935f0f5d77f7f106e1481448e0482\`; merge commit \`06e9b22c99b390c978cae2f8864136fbcf33803c\`.
- PR #11 and PR #14 must not be merged or deployed until their required reviews and release gates are complete.

## Verified Cloudflare state

Read-only inspection on 2026-12-19:

- Pages project: \`world-of-exchange\`; connected to \`Tymcox/World-Exchange-\`; production branch \`main\`.
- Configured domain: \`world-of-exchange.pages.dev\` only. No custom domain is configured.
- \`canonical_deployment\` is null. The latest known deployment is an older preview from \`feature/auth-flow-frontend\`, commit \`5e25817e23d08936c5792b3795ff9f3a9dd61647\`.
- Both Pages preview and production service bindings point to test Worker \`world-exchange-api-test\`.
- No separate production WORLD OF EXCHANGE API Worker exists.
- Production D1 \`world-exchange-production\`, UUID \`079e44e9-a214-4898-b97e-7538a1933c53\`, is in EU jurisdiction and has zero application tables.
- Test D1 \`world-exchange-test\`, UUID \`4efdf91f-a74d-4ff6-93fe-bd98673ad691\`, contains the marketplace, auth, partner and email-verification tables. Read-only counts: 6 categories, 0 users, 0 listings, 0 bids.
- Test D1 has 335 source records. The last source audit found 285 without a public URL; all records remain research-only, with imports and direct bidding unauthorized and commissions not agreed.
- Test D1 migration history currently records \`0001_initial_schema.sql\`, \`0002_add_password_derivation_columns.sql\`, \`0002_source_metadata.sql\`, \`0003_auction_safety.sql\`, \`0004_partner_commissions.sql\` and \`0005_email_verification.sql\`.
- The new \`0002_core_marketplace.sql\` migration exists in PR #11's integration branch. It creates empty core marketplace tables and defaults external imports, direct bidding and commissions to disabled. It has not been applied to production.
- No Cloudflare zone for \`worldofexchange.com\` was found in the connected account.
- Worker query-string redaction is enabled. No secret values were read or exposed.
- No production Worker deployment, Pages production deployment, production D1 migration, production binding change, DNS change or paid-service activation was performed.

## Marketplace and compliance limits

- Homepage listing cards are demonstration content only, clearly labelled as samples.
- The live source directory is read-only. Source catalogue membership does not establish a right to import, republish or bid.
- The standalone auction bid core has tests but is not routed through the deployed Worker.
- External listing imports, direct partner bidding, WOE live auctions, payments, escrow and commissions remain disabled.
- A draft-listing API is under review in PR #14; it is not a public seller workflow.

## Required environment separation

| Component | Existing test environment | Production requirement |
|---|---|---|
| Pages | \`world-of-exchange\` | Verify canonical production deployment and custom-domain routing |
| API Worker | \`world-exchange-api-test\` | Separate production Worker |
| D1 | \`world-exchange-test\` | \`world-exchange-production\` created, still empty |
| Pages service binding | Preview and production point to test Worker | Production binding must target production Worker |
| Email | Test service configuration not fully verified | Verified sender domain, production credentials and private service binding |
| Domain | \`world-of-exchange.pages.dev\` only | Add \`worldofexchange.com\`, verify DNS and TLS |

## Safe release sequence

1. Complete independent security review on the exact PR #11 head; resolve all findings and rerun focused regression tests.
2. Finish PR #14 review and verify all workflows on its exact latest head.
3. Deploy reviewed integration only to an isolated Pages preview. Verify registration, login, cookies, resend, email verification and failure behavior without creating real customer records.
4. Finish seller draft UI, draft ownership/listing management, media handling and moderation before accepting public seller listings.
5. Create a separate production API Worker, disconnected from public Pages traffic while configuration is tested.
6. Review migration order against the empty production database, take a backup, apply migrations in order and verify by read-back.
7. Configure production origin, private email-delivery binding, verified sender domain and production credentials. Never print secret values.
8. Add and verify custom domain, DNS, TLS and canonical redirects after confirming domain ownership and account access.
9. Point Pages production binding to the production Worker only after API smoke tests pass.
10. Deploy in a controlled release, run smoke tests, monitor logs and retain a tested rollback path. A code rollback does not roll back database changes.
11. Keep imports, live bidding, WOE-hosted auctions, payments, escrow and commissions disabled until separate legal, contractual, provider and technical gates are met.

## Evidence log

Record each gate with date, operator, exact resource name, result and a link to the relevant CI run, PR, deployment or verification output. Never record secret values, session tokens, personal data or payment data.
