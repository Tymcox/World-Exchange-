# WORLD OF EXCHANGE — 20-step implementation roadmap

Status date: 2026-12-14

## Verified foundation
- Unified source registry committed at `data/sources.json`: 285 candidate sources from the original 200 plus 85 Asia-Pacific candidates.
- Cloudflare D1 test database seeded and verified: 285 rows across 8 regions.
- Website language selector added for Czech, English and German.
- First interface translation layer added. This is not yet a complete translation of every dynamic label, legal text or future listing.
- Existing Worker currently contains health and authentication routes only. A public source-list API is still outstanding.
- Cloudflare Pages project is linked to GitHub, but a successful production deployment has not been verified.
- Registry entries are research candidates, not live integrations. No import, direct bidding or commission is enabled without authorization and agreement.

## Next 20 steps, in execution order

1. Add read-only `GET /api/sources` with pagination, search, region and source-type filters.
2. Test the endpoint against the deployed Worker, including empty results, invalid filters, limits and error responses.
3. Complete source metadata: official website, country, locale, currency, categories and verification timestamp.
4. Normalize country and region identifiers using stable codes.
5. Add localized source names and descriptions, keeping canonical names unchanged.
6. Finish Czech, English and German interface translations, including dynamic listing cards, form errors, notices, legal text and email templates.
7. Publish a searchable source directory with original-source links and clear status labels.
8. Add source detail pages with market, category, access route and verification history.
9. Build a protected admin workflow to review, approve, pause and update sources.
10. Implement a common connector interface with timeouts, retries, rate limits, structured logs and secret storage.
11. Prioritize a first partner cohort based on business value and feasible official access.
12. Add partner onboarding records for contacts, technical requirements, agreement scope and renewal dates.
13. Enforce a permission gate: no feed import or direct bidding before documented authorization.
14. Build ingestion and normalization with deduplication and original URL retention.
15. Add listing lifecycle states, freshness timestamps and stale-listing handling.
16. Create partner attribution and commission rules, including payer, eligible event and settlement evidence.
17. Add transaction reconciliation, refunds, chargebacks and partner reporting.
18. Design user accounts, watchlists, saved searches and multilingual notifications.
19. Complete security, privacy, consumer-law, tax and regulated-finance reviews for the relevant markets.
20. Run end-to-end tests, stage deployment, production rollout, monitoring and rollback rehearsal.

## Release gates
- A source is not marked connected until a real authorized feed/API has passed a successful sync test.
- Direct bidding is disabled unless the partner explicitly authorizes it and the integration is tested.
- Commission is recorded only where a signed partner agreement defines attribution and payment terms.
- Stock, derivatives and crypto execution remain separate regulated workstreams.
- Public browsing remains free as the product principle.
