# WORLD OF EXCHANGE

WORLD OF EXCHANGE is a global marketplace and auction-discovery platform for buyers, sellers, auction houses, and specialist marketplaces.

## Product model

The platform separates three activities:

1. **WORLD AUCTIONS** — discovery of third-party listings through feeds or APIs that the source owner has authorized. Every imported item must retain attribution and a link to its original source.
2. **LIVE BIDDING** — bidding through WOE only where the auction operator has explicitly authorized the integration and the complete technical flow has been tested.
3. **WOE AUCTIONS** — auctions created and operated directly by WORLD OF EXCHANGE.

A directory entry is not proof of a commercial partnership. External listings must never be presented as import-enabled or bid-enabled without documented permission.

## Initial product areas

- Real estate and commercial property
- Cars, trucks, motorcycles, boats, and classic vehicles
- Art, antiques, jewelry, gems, and luxury goods
- Coins, banknotes, and collectibles
- Industrial, construction, and agricultural machinery
- Electronics, technology, and businesses

The initial interface supports Czech, English, and German. Country, category, currency, and locale coverage must be validated before each market is enabled.

## Verified implementation status — 2026-12-22

The integrated account, email-verification and private seller-draft code is now merged into `main`, but the platform is **not production-launched**.

- PR #15 was merged into the integration branch; PR #11 was then merged into `main` at `c57610d1644f06b6717a9f4cc3e032daeed3c624`.
- Five required CI workflows passed on integrated PR head `b0739afdbb72e34e36f4442f7432a1f1e61eabc7`; the main-branch CI run passed on merge commit `c57610d1644f06b6717a9f4cc3e032daeed3c624`.
- A general Codex code review found no major issues on the integrated commit. A separate independent security-review receipt for the exact full SHA has not been verified.
- The source registry contains 335 records, all research-only. Imports and direct bidding are not authorized; commissions are not agreed.
- Private seller drafts are implemented, but they are not public listings and cannot receive bids.
- The Pages preview works and is connected to staging. The canonical production Pages URL currently returns HTTP 404, with zero production deployments.
- Production Pages `WOE_API` now points to the production API Worker. Automatic production deployments are disabled until release gates pass; no production Pages deployment exists.
- The production API Worker is bound to production D1, but the production email adapter lacks `RESEND_API_KEY` and `EMAIL_FROM`; email delivery remains fail-closed.
- Production D1 migration history is behind TEST for migrations `0006_seed_categories.sql` and `0010_seller_draft_lookup_index.sql`; do not apply them until schema/history reconciliation and release gates are complete.
- Public listing publication, external imports, live bidding, orders, payments, payouts and commissions remain disabled.

See [docs/current-status.md](docs/current-status.md) for the verified environment state, remaining blockers and release sequence.
 
## Technical foundation

The deployed foundation uses Cloudflare Pages, Workers, and D1. R2 media storage, real-time auction coordination, and other services must be added only when their product requirements and security controls are defined.

## Non-negotiable delivery and safety rules

- Keep this repository, its credentials, databases, and deployments independent from the Zakázkomat project.
- Never scrape or republish external listings, images, or descriptions without checking source terms and obtaining required permission.
- Keep research-only sources separate from authorized partners.
- Validate every bid on the server and preserve an auditable bid history.
- Store money as integer minor units plus an ISO currency code; never use floating-point values for financial amounts.
- Do not store raw payment-card details.
- Complete identity, seller-authority, consumer-protection, sanctions, tax, payment, escrow, and jurisdiction-specific legal reviews before enabling regulated transactions.
- Keep development, staging, and production isolated; review migrations, backups, and restore procedures before production changes.
- Do not merge or deploy a release candidate until its exact commit has passed CI, code review, security review, and environment-specific end-to-end checks.
