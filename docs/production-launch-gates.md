# WORLD OF EXCHANGE — production launch gates

Last verified: 2026-12-19 (Europe/Prague)

This checklist records release gates, not a claim that production is ready. A checkbox may be marked complete only after evidence is linked or recorded.

## Release status

- [ ] Production API Worker is created separately from the test Worker.
- [x] Separate production D1 database has been created in the EU jurisdiction; application schema and migrations are not yet applied.
- [ ] Production Pages service binding points only to the production API Worker.
- [ ] Production secrets and service bindings are configured and verified without exposing secret values.
- [ ] The production database migrations are applied in order and verified.
- [ ] Email delivery uses a verified sending domain and production credentials.
- [ ] `worldofexchange.com` is added to the intended Cloudflare account and DNS/TLS are verified.
- [ ] A successful production deployment and rollback procedure are documented.
- [ ] Smoke tests pass against the production hostname without creating real user or marketplace records.
- [ ] Independent security review findings are resolved and the full CI suite is green.
- [ ] Legal, contractual and provider permissions are verified before external listing imports, direct bidding, payments or commissions are enabled.

## Verified GitHub state (2026-12-19)

- PR #11, “Integrate secure account registration and email verification”, remains open and in draft. It is the integration branch; do not merge or deploy it before all review gates are satisfied.
- PR #13, “Fix authentication timing side channels”, is based on PR #11 head `3938a54273b66e2a513c7b370ef2c616ac34f26e`. Its current head is `e8f59e65f9557dfce698249b6dfca4051a79b70b` and it remains a draft.
- PR #13 queues duplicate pending-registration verification delivery with `ctx.waitUntil`, removes the account-specific failed-login audit write from the response path, and adds regression tests for both. The latest hardening also removes synchronous email-delivery waits from all registration/resend fallback paths when `ctx.waitUntil` is unavailable; in that unusual runtime case delivery is best-effort.
- Five GitHub Actions workflows passed for the earlier PR #13 head `0e8a091d31c1324d78ac5014b3db530a35a26eb7`. For the current head `e8f59e65f9557dfce698249b6dfca4051a79b70b`, all five workflows have been triggered and are still queued or running; do not treat the earlier green run as validation of the latest changes.
- The latest recorded Codex code review for PR #13 found no unresolved code-review findings. An independent Codex security review has been requested again for the current head `e8f59e65f9557dfce698249b6dfca4051a79b70b` and is still a release gate; do not treat code review as a completed security review.
- PR #12 is this documentation-only launch-gate checklist. Its branch is `docs/production-launch-gates`.

## Verified Cloudflare state (read-only inspection, 2026-12-19)

- Cloudflare account contains Pages project `world-of-exchange`, connected to GitHub repository `Tymcox/World-Exchange-`, with production branch `main`.
- The Pages project has only the default `world-of-exchange.pages.dev` domain. No `worldofexchange.com` custom domain is configured.
- The Pages project has no canonical production deployment (`canonical_deployment` is null). Its latest deployment is a successful preview from `feature/auth-flow-frontend`, commit `5e25817e23d08936c5792b3795ff9f3a9dd61647`, created 2026-12-15.
- Both Pages preview and production service configurations currently bind `WOE_API` to `world-exchange-api-test`. Production must not remain pointed at the test Worker.
- The only WORLD OF EXCHANGE API Worker found in the account is `world-exchange-api-test`. It is bound to D1 `world-exchange-test`; its workers.dev hostname is enabled. No separate production API Worker was found.
- The account's D1 database inventory contains `world-exchange-test`, `world-exchange-production`, and an unrelated `zakazkomat` database.
- New production D1 database: `world-exchange-production`, UUID `079e44e9-a214-4898-b97e-7538a1933c53`, jurisdiction `eu` (created in EEUR), read replication disabled. It is intentionally empty: no application tables or migrations have been applied. It is not bound to a Worker or Pages project.
- The account's zone list returned no zones; the intended custom domain is therefore not currently connected in this account.
- The test D1 database has the `0005_email_verification.sql` migration recorded in `d1_migrations` and the `email_verification_tokens` table plus its expected indexes. This verifies the test database only, not the new production database.
- Worker query-string redaction is enabled. No secret values were read or exposed.

## Test catalogue and marketplace limits

- The source catalogue contains 335 records. The last verified audit recorded 285 without a public URL; all records remain research-only and unauthorized for listing imports, direct bidding and commissions.
- Public marketplace cards remain demonstration content. The project has not been verified as having production-ready listing creation, seller moderation, payment processing, escrow, or live partner bidding.
- Keep external imports, direct bidding, WOE-hosted auctions, payments, escrow and commissions disabled until technical, legal, contractual and provider permissions are independently verified.

## Required environment separation

| Component | Existing test environment | Production requirement |
|---|---|---|
| Pages | `world-of-exchange` | Confirm a canonical production deployment and custom-domain routing |
| API Worker | `world-exchange-api-test` | Separate production Worker |
| D1 | `world-exchange-test` | `world-exchange-production` created, still empty |
| Pages service binding | Preview and production both point to test Worker | Production binding must target production Worker |
| Email | Test delivery configuration not fully verified | Verified sender domain, production credentials and private service binding |
| Domain | `world-of-exchange.pages.dev` only | Add `worldofexchange.com`, verify DNS and TLS |

## Safe release sequence

1. Complete PR #13's independent security review. Resolve any findings and rerun all CI workflows.
2. Integrate the reviewed PR #13 changes into PR #11's integration branch; keep both changes unmerged from `main` until the complete integration has passed review and preview tests.
3. Deploy the reviewed integration only to an isolated Pages preview. Verify authentication, cookies, registration, resend, email verification, and failure behavior without creating real customer records.
4. Create a separate production API Worker. Keep it disconnected from public Pages traffic while configuring and testing.
5. Review the migration sequence against the new production database, take a backup, apply migrations in order, and verify by read-back before routing any production traffic.
6. Configure production origin, private email-delivery service binding, verified sender domain and production credentials. Verify configuration presence and behavior without printing secret values.
7. Add and verify the custom domain, DNS, TLS and canonical redirects.
8. Point the Pages production service binding to the production Worker only after production API smoke tests pass.
9. Deploy in a controlled release, run smoke tests, monitor logs and retain a tested rollback path. A code rollback does not roll back database changes.
10. Keep imports, live partner bidding, WOE-hosted auctions, payments, escrow and commissions disabled until their separate legal, contractual, provider and technical gates are met.

## Evidence log

Record each gate with date, operator, exact resource name, result, and a link to the relevant CI run, PR, deployment or verification output. Never record secret values, session tokens, personal data or payment data.
