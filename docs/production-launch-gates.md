# WORLD OF EXCHANGE — production launch gates

Last verified: 2026-12-19 (Europe/Prague)

This checklist records verified release gates, not a claim that production is ready. A checkbox may be marked complete only after evidence is linked or recorded.

## Release status

- [ ] Production API Worker is created separately from the test Worker.
- [x] Separate production D1 database has been created in the EU jurisdiction; application schema and migrations are not yet applied.
- [ ] Production Pages service binding points only to the production API Worker.
- [ ] Production secrets and service bindings are configured and verified without exposing secret values.
- [ ] Production database migrations are applied in order and verified.
- [ ] Email delivery uses a verified sending domain and production credentials.
- [ ] `worldofexchange.com` is added to the intended Cloudflare account and DNS/TLS are verified.
- [ ] A successful production deployment and rollback procedure are documented and tested.
- [ ] Smoke tests pass against the production hostname without creating real user or marketplace records.
- [ ] Independent security review findings are resolved on the exact release commit and the full CI suite is green.
- [ ] Legal, contractual and provider permissions are verified before external listing imports, direct bidding, payments or commissions are enabled.

## Verified GitHub state (2026-12-19)

- PR #11, “Integrate secure account registration and email verification”, is open, unmerged and explicitly in draft. Its current head is `b75ab0ee575dc46db263dc3e97e3dc7aab316e61`; base is `main`. Do not merge or deploy before all review gates are satisfied.
- PR #13, “Fix authentication timing side channels”, is closed and merged into PR #11's integration branch, not into `main`. Its head was `aa9471ce583935f0f5d77f7f106e1481448e0482`; merge commit is `06e9b22c99b390c978cae2f8864136fbcf33803c`.
- All five GitHub Actions workflows passed for the exact PR #13 head `aa9471ce583935f0f5d77f7f106e1481448e0482`. This confirms CI only, not security approval.
- The integration Worker source now queues the account lookup and verification delivery in a background task for both new and duplicate registration attempts, with `ctx.waitUntil` when available. However, the current review thread for duplicate-registration timing remains unresolved; require a fresh reviewer decision and regression-test confirmation before closing the gate.
- The failed-login audit is retained asynchronously via `ctx.waitUntil`; the earlier review finding is outdated after the PR #13 change.
- Session revocation during email verification and the global `[hidden]` CSS rule have code/test evidence in the integration branch. Earlier review comments for those items are resolved.
- Older review threads for resend recovery, overlength login timing, and resend timing are marked outdated. Re-check the current code and tests during the fresh review; do not treat an outdated thread alone as proof that the underlying behavior is safe.
- A fresh independent code and security review has been requested against PR #11's exact current head `b75ab0ee575dc46db263dc3e97e3dc7aab316e61`; no completed review receipt is recorded yet. A new regression test now explicitly counts dummy PBKDF2 derivations for both known and unknown accounts on overlength login attempts; CI is running for this exact head.
- PR #12 is this documentation-only launch-gate checklist. It remains open and in draft.

## Verified Cloudflare state (read-only inspection, 2026-12-19)

- Pages project `world-of-exchange` is connected to GitHub repository `Tymcox/World-Exchange-`, with production branch `main`.
- The Pages project has only the default `world-of-exchange.pages.dev` domain. Its custom-domain list is empty; `worldofexchange.com` is not configured.
- The Pages project has no canonical production deployment (`canonical_deployment` is null). Its latest deployment is a successful preview from `feature/auth-flow-frontend`, commit `5e25817e23d08936c5792b3795ff9f3a9dd61647`, created 2026-12-15.
- Both Pages preview and production service configurations currently bind `WOE_API` to `world-exchange-api-test`. Production must not remain pointed at the test Worker.
- The only WORLD OF EXCHANGE API Worker found in the account is `world-exchange-api-test`. No separate production API Worker was found.
- D1 inventory contains `world-exchange-test`, `world-exchange-production`, and unrelated `zakazkomat`.
- Production D1 `world-exchange-production` (UUID `079e44e9-a214-4898-b97e-7538a1933c53`) is in the EU jurisdiction and currently has zero application tables. It is not bound to a Worker or Pages project.
- The integration branch now includes `migrations/0002_core_marketplace.sql`, which creates the missing empty marketplace base tables required by later source metadata, auction safety and partner-agreement migrations. It inserts no catalogue records and defaults external listing imports, direct bidding and commissions to disabled. The migration is code-only and has not been applied to production.
- Test D1 `world-exchange-test` was previously verified to contain 22 application tables, including the email-verification table and migration history. This verifies test only, not production.
- The account's zone list previously returned no zones; the intended custom domain is therefore not currently connected in this account.
- Worker query-string redaction is enabled. No secret values were read or exposed.
- No production Worker deployment, Pages production deployment, D1 migration, production binding change, or paid service activation was performed during this verification.

## Catalogue and marketplace limits

- The source catalogue contains 335 records. The last verified audit recorded 285 without a public URL; all records remain research-only and unauthorized for listing imports, direct bidding and commissions.
- Public marketplace cards remain demonstration content. Production readiness of listing creation, seller moderation, media handling, payment processing, escrow and live partner bidding has not been verified.
- Keep external imports, direct bidding, WOE-hosted auctions, payments, escrow and commissions disabled until technical, legal, contractual and provider permissions are independently verified.

## Required environment separation

| Component | Existing test environment | Production requirement |
|---|---|---|
| Pages | `world-of-exchange` | Confirm canonical production deployment and custom-domain routing |
| API Worker | `world-exchange-api-test` | Separate production Worker |
| D1 | `world-exchange-test` | `world-exchange-production` created, still empty |
| Pages service binding | Preview and production both point to test Worker | Production binding must target production Worker |
| Email | Test delivery configuration not fully verified | Verified sender domain, production credentials and private service binding |
| Domain | `world-of-exchange.pages.dev` only | Add `worldofexchange.com`, verify DNS and TLS |

## Safe release sequence

1. Complete a fresh independent security review on the exact PR #11 integration head; review the new core marketplace migration, resolve every current finding and rerun focused regression tests.
2. Run the full test suite and all relevant GitHub Actions workflows on the exact reviewed integration commit.
3. Deploy the reviewed integration only to an isolated Pages preview. Verify authentication, cookies, registration, resend, email verification and failure behavior without creating real customer records.
4. Create a separate production API Worker. Keep it disconnected from public Pages traffic while configuring and testing.
5. Review the migration sequence against the new production database, take a backup, apply migrations in order, and verify by read-back before routing production traffic.
6. Configure production origin, private email-delivery service binding, verified sender domain and production credentials. Verify configuration presence and behavior without printing secret values.
7. Add and verify the custom domain, DNS, TLS and canonical redirects after confirming domain ownership and account access.
8. Point the Pages production service binding to the production Worker only after production API smoke tests pass.
9. Deploy in a controlled release, run smoke tests, monitor logs and retain a tested rollback path. A code rollback does not roll back database changes.
10. Keep imports, live partner bidding, WOE-hosted auctions, payments, escrow and commissions disabled until their separate legal, contractual, provider and technical gates are met.

## Evidence log

Record each gate with date, operator, exact resource name, result and a link to the relevant CI run, PR, deployment or verification output. Never record secret values, session tokens, personal data or payment data.
