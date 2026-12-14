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

**Stage 1 – frontend prototype committed.** The repository now contains a responsive marketplace landing page with category navigation, client-side demo search and filters, and explicit labels separating external-source discovery from WOE auction concepts. All displayed listings are sample content only. There is still no production backend, authentication, live external feed, real bidding, payment processing, or verified Cloudflare deployment.

See [docs/architecture.md](docs/architecture.md) for the initial system design, [docs/roadmap.md](docs/roadmap.md) for delivery stages, and [docs/current-status.md](docs/current-status.md) for the latest verified implementation status.
