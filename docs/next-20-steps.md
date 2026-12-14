# WORLD OF EXCHANGE — 20-step implementation roadmap

Status date: 2026-12-14

## Verified foundation
- Unified source registry committed at `data/sources.json`: 335 candidate sources, including 50 additional Asia-Pacific candidates added on 2026-12-14.
- Cloudflare D1 test database seeded and verified: 335 rows after the 50-record expansion.
- Website language selector added for Czech, English and German.
- First interface translation layer added. This is not yet a complete translation of every dynamic label, legal text or future listing.
- Existing Worker currently contains health and authentication routes only. A reusable read-only source API route is now committed in `workers/sources-api.js`, with its contract in `docs/sources-api.md`; it is not yet integrated into or deployed on the Worker.
- Cloudflare Pages project is linked to GitHub, but a successful production deployment has not been verified.
- D1 migration `0002_source_metadata.sql` is committed and applied: nullable country, locale, currency, category and verification fields are present. They remain empty until researched.
- Registry entries are research candidates, not live integrations. No import, direct bidding or commission is enabled without authorization and agreement.

## Next 20 steps, in execution order

1. [DONE] Read-only `GET /api/sources` deployed on the test Worker with pagination, search, region and source-type filters.
2. [SMOKE TESTED] API health, first page (5 of 335), regional pagination, text/type filters, invalid limit (HTTP 400) and unauthenticated `/api/auth/me` were checked against the live test Worker. Full automated browser/UI tests remain pending.
3. Complete source metadata: official website, country, locale, currency, categories and verification timestamp.
4. Normalize country and region identifiers using stable codes.
5. Add localized source names and descriptions, keeping canonical names unchanged.
6. Finish Czech, English and German interface translations, including dynamic listing cards, form errors, notices, legal text and email templates.
7. [PREVIEW DEPLOYED] Added a live searchable directory UI connected to the read-only API, with region/type filters, pagination, authorization statuses and original-URL handling. Preview is deployed; dynamic browser interaction still needs verification.
8. Add source detail pages with market, category, access route and verification history.
9. Build a protected admin workflow to review, approve, pause and update sources.
10. Implement a common connector interface with timeouts, retries, rate limits, structured logs and secret storage. (Not started.)
11. Prioritize a first partner cohort based on business value and feasible official access.
12. Add partner onboarding records for contacts, technical requirements, agreement scope and renewal dates.
13. [SCHEMA FOUNDATION] Partner agreement fields default listing import and direct bidding to disabled; runtime enforcement across connector jobs remains outstanding.
14. [DATABASE FOUNDATION] Source verification history and metadata columns exist; ingestion, deduplication and URL retention pipeline remains outstanding.
15. Add listing lifecycle states, freshness timestamps and stale-listing handling.
16. [SCHEMA FOUNDATION] Contract-backed partner agreements and commission ledger exist. No live rate is active because no signed partner contract is recorded.
17. Add transaction reconciliation, refunds, chargebacks and partner reporting.
18. [PARTIAL] User/session/profile tables and basic register/login/me/logout routes already exist. Email verification, watchlists, saved searches and notifications remain outstanding.
19. Complete security, privacy, consumer-law, tax and regulated-finance reviews for the relevant markets.
20. [PREVIEW DEPLOYED] Cloudflare Pages preview deployed successfully at `https://preview-source-directory.world-of-exchange.pages.dev`. Production rollout and rollback rehearsal remain outstanding.

## Execution log addendum — 2026-12-14\n
- Existing auction data model was inspected: listings, bids, orders and audit tables already exist. Migration `0003_auction_safety.sql` is committed and applied with WOE-vs-external listing separation, reserve/buy-now fields, bid-extension setting, winner/close metadata, bid idempotency and query indexes.
- Migration `0004_partner_commissions.sql` is committed and applied with partner agreement, contract-gated commission ledger and source verification history tables. No agreement or commission has been fabricated or activated.
- `workers/auction-core.js` is committed as an isolated atomic bid handler for WOE-owned auctions. It rejects external imported lots, inactive accounts, seller self-bids, closed/out-of-window auctions, currency mismatch and bids below the minimum; idempotency prevents duplicate requests. It is not yet wired into the deployed Worker or payment/escrow flow.
\n## Release gates
- A source is not marked connected until a real authorized feed/API has passed a successful sync test.
- Direct bidding is disabled unless the partner explicitly authorizes it and the integration is tested.
- Commission is recorded only where a signed partner agreement defines attribution and payment terms.
- Stock, derivatives and crypto execution remain separate regulated workstreams.
- Public browsing remains free as the product principle.


## Execution log — 2026-12-14
- Rechecked D1 registry: `SELECT COUNT(*)` returned **285** rows. `PRAGMA table_info(sources)` confirmed the expected 12 columns, including the registry access/authorization status fields.
- Inspected the deployed `world-exchange-api-test` Worker: it has the D1 binding `DB` and the `PASSWORD_PEPPER` secret binding. Existing routes cover health and authentication; `/api/sources` is not deployed.
- Committed `workers/sources-api.js` (read-only route implementation) and `docs/sources-api.md` (API contract). The route uses parameterized SELECT queries, page-size limits, bounded filters, CORS and cache headers.
- Verified a sample of registry rows. A count query confirms 285 total rows, 0 populated country codes and 0 populated public URLs; official source URLs and full source metadata still need research and verification.
- Re-read `PRAGMA table_info(sources)` confirms all five nullable metadata columns are present. The API route SELECT list includes those fields.
- Checked Cloudflare Pages deployments for `world-of-exchange`: the API returned zero deployments. A production deployment is therefore not confirmed.
- Deployment is intentionally pending: the existing Worker has a secret binding that must be preserved during any upload. The route has not been represented as live or tested over its public URL.

- Test Worker version 6 is deployed at 100% traffic. Its D1 binding `DB` and secret binding `PASSWORD_PEPPER` were preserved using Cloudflare's version upload binding-retention mechanism. Health and authentication-me endpoints still respond.
- Read-only API smoke tests returned 285 total sources, 57 pages at a page size of 5, 12 Australia/New Zealand sources, 10 Japan marketplace-auction matches, and HTTP 400 for an invalid page size.
- Pages preview deployment `071a17ae` completed all stages successfully and publishes 17 files. It is a preview deployment only, not production.
- A visual browser interaction test was blocked because the connected browser automation wallet is below its required balance. Static preview fetch and live API requests succeeded.
- Auction schema and isolated bid-handler code are committed; there are currently 0 listings and 0 bids in the test database. No real bidding or payment processing is active.
- Partner and commission schema is present; there are 0 partner agreements and 0 commission ledger rows. This is intentional until signed terms exist.


## Latest verified expansion — 2026-12-14
- `data/sources.json` contains 50 records with IDs `asia_expansion_2026_001` through `asia_expansion_2026_050`.
- Cloudflare D1 test database count was verified at **335** rows. All 50 expansion rows have a public URL and country code.
- The 50 additions remain research candidates: `access_status=research`, `listing_import=not_authorized`, `direct_bidding=not_authorized`, `commission_status=not_agreed`.
- This confirms registry coverage only. It does not confirm that the 50 websites, terms, APIs or partner permissions have been individually reviewed.
