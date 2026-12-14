# Initial system architecture

## 1. System boundaries

WORLD OF EXCHANGE (WOE) is an independent project. It must remain separate from the Zakázkomat repositories, databases, deployments, and credentials.

The platform has three product modes:

- **WORLD AUCTIONS:** discovery and indexing of external auction listings through permitted APIs, partner feeds, or explicit agreements. The original source and URL remain visible.
- **LIVE BIDDING:** an external auction may be bid on through WOE only when the auction operator has authorized the integration and the technical workflow has been verified.
- **WOE AUCTIONS:** auctions created and operated directly on WOE.

An external listing is not a WOE-hosted auction. The interface and data model must preserve that distinction.

## 2. Proposed Cloudflare deployment

The intended initial deployment is:

- **Pages:** public web application.
- **Workers:** API, authentication orchestration, integrations, and scheduled jobs.
- **D1:** relational application data.
- **R2:** listing images and documents.
- **Durable Objects / WebSockets:** coordination of live auction rooms and real-time updates, after concurrency and failure behavior are tested.

This is a proposed architecture only. No Cloudflare account, resource, domain, secret, or deployment has been verified or changed by this repository initialization.

## 3. Main application domains

1. Identity, profiles, organizations, and permissions.
2. Categories, countries, locales, and currencies.
3. Listings, media, documents, and search.
4. Auctions, lots, bids, extensions, and bid history.
5. External sources, partners, feed imports, and source attribution.
6. Orders, payments, fees, refunds, and invoices.
7. Seller verification, reports, disputes, and audit records.
8. Notifications, messaging, translations, and administration.

## 4. Data model direction

The first relational schema should be normalized and migration-based. Candidate entities include:

- users, user_profiles, organizations, organization_members
- categories, countries, locales, currencies, exchange_rates
- listings, listing_images, listing_documents
- auctions, auction_lots, bids, bid_limits
- auction_sources, external_auction_events, partners
- orders, payments, commissions, invoices
- verifications, reports, disputes, messages, notifications
- translations, reviews, audit_logs

The exact schema and constraints must be decided before production migrations are applied. Store money as integer minor units plus an ISO currency code, or use an explicitly documented decimal representation. Never use floating-point values for financial amounts.

## 5. Auction integrity

All bids must be validated on the server. The bid operation must be atomic and enforce:

- auction status and server-authoritative time;
- bidder authorization and any required verification;
- minimum increment and current price;
- configured reserve and anti-sniping rules;
- idempotency for retried requests;
- immutable or append-only bid audit history.

A browser timer is display-only and must never decide the auction winner. Real-time messages are notifications; the server-side persisted state is authoritative.

## 6. External integrations

Each source integration must document:

- partner and source identity;
- permission basis and applicable terms;
- supported categories and countries;
- import frequency, rate limits, and data freshness;
- field mapping and currency/time-zone handling;
- source URL and attribution requirements;
- error handling, retries, and removal procedure.

Do not scrape sites or reuse images and descriptions without checking the source's terms and permissions.

## 7. Security and compliance

Plan for role-based access, secure sessions, MFA for privileged accounts, rate limiting, input validation, CSRF protection where applicable, secret management, audit logs, backups, and monitoring.

Identity verification, payments, escrow, consumer rights, taxes, sanctions screening, and real-estate transaction requirements vary by jurisdiction. Use qualified providers and local legal review before enabling regulated flows. Do not store raw card details.

## 8. Operational principles

- Separate development, staging, and production.
- Keep secrets out of Git.
- Use reviewed database migrations and tested rollback/restore procedures.
- Add automated tests before enabling bidding or payment flows.
- Monitor imports, API errors, auction deadlines, and payment webhooks.
- Document data retention and account deletion policies.
