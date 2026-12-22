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

WORLD OF EXCHANGE is **not production-launched**. PR #15 has been merged into `integration/auth-email-launch`, but that merge is not a production release.

- PR #15 merged commit: `b0739afdbb72e34e36f4442f7432a1f1e61eabc7`; merged head: `8916a7d7899b1c358bf22438fed4ed6ef4f907a7`.
- All five required GitHub Actions checks passed on the exact PR head. A Codex code-review receipt reports no major issues for that SHA. A separate independent security-review receipt for that exact SHA has not yet been observed.
- Private seller listing drafts can be created, listed, edited, and removed by authenticated, active, email-verified sellers. Drafts remain private and are not published listings.
- An isolated Pages preview from the PR head passed basic health, anonymous-session, unauthenticated seller-draft denial, and read-only source-catalogue smoke checks. The preview is not production.
- Production Pages has no canonical production deployment. Its `WOE_API` binding still points to `world-exchange-api-test`, not the production API Worker.
- The production API Worker remains on an older deployment. Production D1 has not received migrations `0006_seed_categories.sql` or `0010_seller_draft_lookup_index.sql`; the production category table currently contains zero rows.
- A production D1 SQL export completed, but an isolated restore rehearsal and independent dump-content verification are not complete. The Cloudflare R2 API currently returns that R2 must be enabled before its bucket objects can be listed through the connected API.
- Production email delivery is not ready: the email Worker is missing `RESEND_API_KEY` and `EMAIL_FROM`. No live registration-email flow has been verified.
- The 335 source records remain research-only. External imports, direct bidding, payments, and partner commissions are not authorized or enabled.

See [docs/current-status.md](docs/current-status.md), [docs/architecture.md](docs/architecture.md), and [docs/roadmap.md](docs/roadmap.md) for the verified environment state, architecture, and remaining delivery work.

## Technical foundation

The current foundation uses Cloudflare Pages, Workers, and D1. R2 media storage, real-time auction coordination, and other services must be added only when their product requirements and security controls are defined.

## Non-negotiable delivery and safety rules

- Keep this repository, its credentials, databases, and deployments independent from the Zakázkomat project.
- Never scrape or republish external listings, images, or descriptions without checking source terms and obtaining required permission.
- Keep research-only sources separate from authorized partners.
- Validate every bid on the server and preserve an auditable bid history.
- Store money as integer minor units plus an ISO currency code; never use floating-point values for financial amounts.
- Do not store raw payment-card details.
- Complete identity, seller-authority, consumer-protection, sanctions, tax, payment, escrow, and jurisdiction-specific legal reviews before enabling regulated transactions.
- Keep development, staging, and production isolated; review migrations, backups, and restore procedures before production changes.
- Do not deploy a release candidate until its exact commit has passed CI, code review, independent security review, and environment-specific end-to-end checks.
