# Delivery roadmap

This roadmap is a staged plan, not a claim that the listed features already exist.

## Stage 0: repository foundation
- [x] Confirm the independent WORLD OF EXCHANGE repository.
- [x] Add the initial project README.
- [x] Add architecture and delivery documentation.
- [ ] Establish code style, contribution rules, and CI checks.

## Stage 1: product definition
- Define user roles and permissions.
- Define listing, auction, and lot lifecycles.
- Confirm launch countries, languages, currencies, and legal constraints.
- Decide the first launch categories and search/filter requirements.
- Define moderation, seller verification, disputes, and support workflows.

## Stage 2: secure MVP foundation
- [x] Implement initial application shell and responsive navigation (frontend prototype).
- [x] Implement initial registration, login, logout, and session endpoints (test Worker; email verification and recovery pending).
- Add category and location taxonomy.
- Add listing creation, editing, media upload, moderation, and search.
- [x] Add initial audit logs and authentication rate limits.\n- Add admin tools and automated tests.

## Stage 3: external auction discovery
- Select partners with documented permission and supported feeds/APIs.
- Build source-specific import adapters and scheduled synchronization.
- Preserve original source links, attribution, timestamps, and freshness.
- Clearly label external listings and route users to the source when bidding is not integrated.

## Stage 4: WOE-hosted auctions
- Implement auction creation, lots, reserve rules, and scheduling.
- Implement atomic server-side bidding and auditable bid history.
- Add real-time updates, anti-sniping rules, and failure recovery.
- Test concurrency, duplicate requests, clock boundaries, and outages.

## Stage 5: payments and internationalization
- Integrate a suitable regulated payment provider.
- Define fees, refunds, invoices, chargebacks, and seller payouts.
- Add verified translations, currency display, and time-zone handling.
- Complete jurisdiction-specific legal and operational reviews before launch.

## Stage 6: controlled launch
- Run security and load testing.
- Test backups and restoration.
- Launch a limited pilot with selected categories and partners.
- Monitor fraud, disputes, conversion, uptime, and support load.
- Expand countries and categories based on evidence.

## Release gate

Do not enable real-money bidding or payment processing until security, legal, payment-provider, operational, and end-to-end test requirements have been signed off.
