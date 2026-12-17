# WORLD OF EXCHANGE — production launch gates

Last verified: 2026-12-17 (Europe/Prague)

This checklist records release gates, not a claim that production is ready. A checkbox may be marked complete only after evidence is linked or recorded.

## Release status

- [ ] Production API Worker is created separately from the test Worker.
- [ ] Production D1 database is created separately from `world-exchange-test`.
- [ ] Production Pages service binding points only to the production API Worker.
- [ ] Production secrets and service bindings are configured and verified without exposing secret values.
- [ ] The production database migrations are applied in order and verified.
- [ ] Email delivery uses a verified sending domain and production credentials.
- [ ] `worldofexchange.com` is added to the intended Cloudflare account and DNS/TLS are verified.
- [ ] A successful production deployment and rollback procedure are documented.
- [ ] Smoke tests pass against the production hostname without creating real user or marketplace records.
- [ ] Security review findings are resolved and the full CI suite is green.
- [ ] Legal, contractual and provider permissions are verified before external listing imports, direct bidding, payments or commissions are enabled.

## Verified project facts (2026-12-17)

- GitHub PR #11, “Integrate secure account registration and email verification”, is open and remains a draft. It must not be merged or deployed until its review findings are resolved.
- The latest inspected PR head was `3938a54273b66e2a513c7b370ef2c616ac34f26e`. Five CI workflows were reported green for that head; the PR description reports 75/75 tests passing.
- A subsequent Codex review identified two remaining timing findings: duplicate-registration email delivery must be queued with `ctx.waitUntil`, and failed-login audit insertion must not create an account-existence timing signal. A request to fix both and add regression tests was posted on the PR.
- Cloudflare Pages project `world-of-exchange` currently has `world-exchange-api-test` configured as the `WOE_API` service in both preview and production configurations. This is not an acceptable final production arrangement.
- The Pages project currently reports only the `world-of-exchange.pages.dev` hostname. The selected custom domain `worldofexchange.com` was not returned as a zone in the inspected Cloudflare account.
- The deployed test Worker is `world-exchange-api-test`, backed by the test D1 database `world-exchange-test`.
- The 2026-12-15 backend audit found 335 source-directory records, all research-only and unauthorized for listing import, direct bidding or commissions. It found no live listing CRUD or deployed live auction bidding.
- The public marketplace cards are demonstration content, not live listings. Registration and email-verification work in PR #11 must be integrated and tested before representing account access as production-ready.

## Required environment separation

| Component | Test | Production requirement |
|---|---|---|
| Pages | Existing `world-of-exchange` project | Confirm production deployment and custom-domain routing |
| API Worker | `world-exchange-api-test` | Separate production Worker |
| D1 | `world-exchange-test` | Separate production database |
| Pages service binding | Currently points to test Worker in preview and production | Production binding must target production Worker |
| Email | Test configuration not yet confirmed complete | Verified sender, production credentials and service binding |

## Safe release sequence

1. Resolve all open PR #11 review findings; add regression tests; run the complete CI suite; keep the PR draft until review is clean.
2. Create and configure the production Worker and production D1 independently. Do not point public Pages traffic at them yet.
3. Apply and verify migrations against the production database before any production traffic is routed.
4. Configure email delivery and required environment variables/secrets. Verify binding presence and behavior without printing secret values.
5. Add and verify the custom domain, DNS, TLS and canonical redirects.
6. Change the production Pages service binding to the production Worker only after production API smoke tests pass.
7. Deploy in a controlled release, run smoke tests, monitor logs and retain a tested rollback path.
8. Keep external imports, live partner bidding, WOE-hosted auctions, payments, escrow and commissions disabled until authorization, security and legal checks are complete.

## Evidence log

Record each gate with date, operator, exact resource name, result, and a link to the relevant CI run, PR, deployment or verification output. Never record secret values, session tokens, personal data or payment data here.
