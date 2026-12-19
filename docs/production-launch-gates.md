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
- [ ] A successful production deployment and rollback procedure are documented.
- [ ] Smoke tests pass against the production hostname without creating real user or marketplace records.
- [ ] Independent security review findings are resolved and the full CI suite is green.
- [ ] Legal, contractual and provider permissions are verified before external listing imports, direct bidding, payments or commissions are enabled.

## Verified GitHub state (2026-12-19)

- PR #11, “Integrate secure account registration and email verification”, is open and in draft. It is the integration branch; do not merge or deploy before all review gates are satisfied.
- PR #13, “Fix authentication timing side channels”, is open and in draft, based on PR #11 integration head `3938a54273b66e2a513c7b370ef2c616ac34f26e`. Its verified current head at this check is `3c047bf850dee9ea5039eb0b0049cac035c59be4`.
- All five GitHub Actions workflows passed for that exact PR #13 head. This confirms CI only, not security approval.
- The latest Codex code review on that head reported two unresolved P2 findings: (1) duplicate registration still performs different response-path work for existing versus new addresses; (2) failed-login audit events were removed rather than preserved asynchronously. Both findings remain open as of this verification. A request to Codex to address both was posted, but no resulting fix commit or completed independent security review has yet been verified.
- PR #12 is this documentation-only launch-gate checklist. Its latest documentation commit passed the main WORLD OF EXCHANGE CI workflow.
- Keep PRs #11, #12 and #13 in draft until their applicable review and integration gates are complete. Do not merge or deploy based only on green CI.

## Verified Cloudflare state (read-only inspection, 2026-12-19)

- Pages project `world-of-exchange` is connected to GitHub repository `Tymcox/World-Exchange-`, with production branch `main`.
- The Pages project has only the default `world-of-exchange.pages.dev` domain. No `worldofexchange.com` custom domain is configured.
- The Pages project has no canonical production deployment (`canonical_deployment` is null). Its latest deployment is a successful preview from `feature/auth-flow-frontend`, commit `5e25817e23d08936c5792b3795ff9f3a9dd61647`, created 2026-12-15.
- Both Pages preview and production service configurations currently bind `WOE_API` to `world-exchange-api-test`. Production must not remain pointed at the test Worker.
- The only WORLD OF EXCHANGE API Worker found in the account is `world-exchange-api-test`. It is bound to D1 `world-exchange-test`; its workers.dev hostname is enabled. No separate production API Worker was found.
- D1 inventory contains `world-exchange-test`, `world-exchange-production`, and unrelated `zakazkomat`.
- Production D1 `world-exchange-production` (UUID `079e44e9-a214-4898-b97e-7538a1933c53`) is in the EU jurisdiction and currently has zero application tables. It is not bound to a Worker or Pages project.
- Test D1 `world-exchange-test` contains 22 application tables, including the email-verification table and migration history. This verifies test only, not production.
- The account's zone list returned no zones; the intended custom domain is therefore not currently connected in this account.
- Worker query-string redaction is enabled. No secret values were read or exposed.

## Catalogue and marketplace limits

- The source catalogue contains 335 records. The last verified audit recorded 285 without a public URL; all records remain research-only and unauthorized for listing imports, direct bidding and commissions.
- Public marketplace cards remain demonstration content. Production readiness of listing creation, seller moderation, payment processing, escrow and live partner bidding has not been verified.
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

1. Resolve both open PR #13 review findings, add focused regression tests, rerun all five CI workflows and complete an independent security review on the exact resulting commit.
2. Integrate the reviewed PR #13 changes into PR #11's integration branch; keep changes off `main` until the complete integration has passed review and preview tests.
3. Deploy the reviewed integration only to an isolated Pages preview. Verify authentication, cookies, registration, resend, email verification and failure behavior without creating real customer records.
4. Create a separate production API Worker. Keep it disconnected from public Pages traffic while configuring and testing.
5. Review the migration sequence against the new production database, take a backup, apply migrations in order, and verify by read-back before routing production traffic.
6. Configure production origin, private email-delivery service binding, verified sender domain and production credentials. Verify configuration presence and behavior without printing secret values.
7. Add and verify the custom domain, DNS, TLS and canonical redirects.
8. Point the Pages production service binding to the production Worker only after production API smoke tests pass.
9. Deploy in a controlled release, run smoke tests, monitor logs and retain a tested rollback path. A code rollback does not roll back database changes.
10. Keep imports, live partner bidding, WOE-hosted auctions, payments, escrow and commissions disabled until their separate legal, contractual, provider and technical gates are met.

## Evidence log

Record each gate with date, operator, exact resource name, result and a link to the relevant CI run, PR, deployment or verification output. Never record secret values, session tokens, personal data or payment data.
