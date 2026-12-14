# WORLD OF EXCHANGE

Global marketplace and auction discovery platform connecting buyers, sellers, auction houses, and specialist marketplaces.

## Product vision

WORLD OF EXCHANGE brings worldwide auctions and trading opportunities into one searchable platform across multiple legal categories, countries, languages, and currencies.

The platform has three clearly separated auction modes:

1. **WORLD AUCTIONS** – listings imported from external auction partners through authorized APIs, feeds, or agreements. Each external listing retains a link to its original auction.
2. **LIVE BIDDING** – bidding from WORLD OF EXCHANGE only where the external partner explicitly supports and authorizes it.
3. **WOE AUCTIONS** – auctions hosted and operated directly by WORLD OF EXCHANGE.

External auctions must never be presented as directly bid-enabled unless the relevant integration is authorized and technically verified.

## Initial product areas

- Real estate: homes, apartments, land, hotels, and commercial property
- Vehicles: cars, trucks, motorcycles, boats, and classic vehicles
- Gems, precious metals, jewelry, and luxury goods
- Art, antiques, and collectibles
- Coins, banknotes, and historical objects
- Industrial machinery, construction equipment, and agricultural machinery
- Electronics and technology
- Businesses, operating assets, and other lawful property

Categories are intended to be hierarchical and extensible.

## Planned technical foundation

The initial architecture is designed around Cloudflare:

- Cloudflare Pages: web application
- Cloudflare Workers: API and backend services
- Cloudflare D1: relational data
- Cloudflare R2: images and documents
- Durable Objects and WebSockets: real-time auction coordination where appropriate

These are planned components, not yet deployed or connected. Provider choices will be validated during implementation.

## Delivery principles

- Keep this repository independent from the Zakázkomat project.
- Never scrape or republish external auction data without checking permissions and source terms.
- Keep a clear distinction between imported listings and auctions operated by WOE.
- Validate bids server-side and record an auditable bid history.
- Treat identity checks, seller authority, payments, escrow, consumer protection, and property transactions according to applicable local laws.
- Do not store payment card details directly.
- Build in small, testable stages with documented migrations and backups.

## Project status

**Stage 2 – authentication foundation deployed to the test Worker.** The responsive frontend prototype is in place. A D1 schema for users, profiles, sessions, rate limits, and audit logs has been applied to the existing `world-exchange-test` database. The `world-exchange-api-test` Worker now contains registration, login, logout, and session endpoints and is bound to that database. Its `PASSWORD_PEPPER` is stored as a Cloudflare Worker secret. The frontend-to-API Pages service binding is configured in Cloudflare. The GitHub branch `feature/auth-d1-foundation` contains the implementation. Public Pages deployment and end-to-end browser testing are still pending; email verification, account recovery, live feeds, bidding, and payments are not implemented.

See [docs/architecture.md](docs/architecture.md) for the initial system design and [docs/roadmap.md](docs/roadmap.md) for delivery stages.
