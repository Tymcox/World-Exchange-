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

## Verified implementation status — 2026-12-19

The project has moved beyond the original static prototype, but it is **not production-launched**.

- A responsive Pages frontend and a read-only source-directory API are implemented.
- The source registry contains 335 records. All 335 are marked `research`; listing import and direct bidding are `not_authorized`, and commissions are `not_agreed`.
- The email-verification and password-setup flow is implemented in the open integration PR #11.
- Private seller listing drafts are implemented in the stacked PR #15. Drafts are not published listings and cannot be bid on.
- The current PR #11 and PR #15 commits each have five successful CI workflows and a Codex code-review receipt reporting no major issues. Both PRs remain open and Draft; neither is merged.
- An isolated Pages preview exists. Read-only checks of its homepage, API health, source directory, and anonymous session endpoint returned successfully.
- Separate staging and production API/email Workers and D1 databases exist. The production API is bound to the production D1 database and a private email-delivery Worker.
- Production Pages has no canonical deployment. Its configured API service binding still points to the legacy test Worker, not the production API.
- Real email delivery is disabled until a verified sender domain and provider credentials are configured.
- There is no verified custom domain, live payment flow, authorized external-feed integration, or live bidding.

See [docs/current-status.md](docs/current-status.md), [docs/architecture.md](docs/architecture.md), and [docs/roadmap.md](docs/roadmap.md) for the verified environment state, architecture, and remaining delivery work.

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
