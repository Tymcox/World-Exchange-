# Delivery roadmap

This roadmap distinguishes implemented preview capabilities from features that are actually released to production. A checked item means the capability exists in the reviewed integration code or verified Cloudflare environment; it does not mean the public production site is launched.

## Stage 0: repository and delivery foundation

- [x] Keep WORLD OF EXCHANGE in its own repository and separate from other projects.
- [x] Add project README, architecture, status, and delivery documentation.
- [x] Establish GitHub Actions CI for the current integration and seller-draft changes.
- [ ] Add and enforce contribution, code-style, release, and incident-response procedures.
- [ ] Define named owners and operational support responsibilities.

## Stage 1: product definition and launch scope

- [ ] Confirm the first launch countries and the legal entity operating the service.
- [ ] Approve initial categories, seller types, buyer types, and permission matrix.
- [ ] Define complete listing, draft, moderation, publication, auction, lot, order, and dispute lifecycles.
- [ ] Define seller identity and authority checks, buyer verification, fraud controls, and support procedures.
- [ ] Approve terms of service, privacy notice, cookie policy, retention/deletion policy, and jurisdiction-specific consumer rules.
- [ ] Define the launch language and currency policy, including exchange-rate source and time-zone handling.

## Stage 2: secure marketplace MVP

- [x] Responsive public frontend shell and localized navigation.
- [x] Same-origin authentication proxy and email-verification/password-setup implementation in PR #11.
- [x] Private seller draft create/list/edit/soft-remove API implementation in PR #15.
- [x] Server-side seller eligibility checks, ownership checks, audit events, request limits, and regression tests for the draft endpoints.
- [x] Initial category seed migration exists in PR #15 and has been applied to the isolated test D1 database.
- [ ] Merge the reviewed PR stack into the production branch only after all release gates pass.
- [ ] Complete production-ready account recovery, admin account controls, MFA for privileged users, and support tooling.
- [ ] Build media upload, malware/content checks, moderation, storage lifecycle, and image delivery.
- [ ] Build admin review, publish/reject, takedown, dispute, and audit investigation workflows.
- [ ] Build public active-listing search and detail pages; current seller drafts remain private and unpublished.
- [ ] Add accessibility, browser/device, localization, and performance testing.

## Stage 3: external auction discovery

- [x] Implement a read-only source directory API and registry with 335 research records.
- [ ] Verify each source's identity, terms, API/feed availability, data rights, attribution rules, and contact.
- [ ] Obtain written partner permission and agreements before importing or displaying live external inventory.
- [ ] Build source-specific adapters, scheduled synchronization, deduplication, freshness checks, retries, and source removal.
- [ ] Add source health monitoring and clear user-facing labels for external inventory.
- [ ] Keep every source research-only until its permissions and integration tests are approved.

## Stage 4: WOE-hosted auctions and live bidding

- [ ] Define auction formats, reserve prices, increments, start/end rules, extensions, cancellation, and winner settlement.
- [ ] Implement server-authoritative atomic bid acceptance and idempotency.
- [ ] Preserve append-only bid/audit history and protect against race conditions and duplicate submissions.
- [ ] Add real-time updates, reconnect behavior, clock-boundary handling, and outage recovery.
- [ ] Run concurrency, abuse, load, and failure-injection tests.
- [ ] Complete auction-specific terms, seller authority checks, buyer eligibility, and dispute procedures.
- [ ] Keep live bidding disabled until security, legal, partner, and operational sign-off is recorded.

## Stage 5: payments and international operations

- [ ] Select a regulated payment provider and confirm supported countries, currencies, and business model.
- [ ] Implement payment intents, webhook signature verification, idempotency, refunds, chargebacks, invoices, fees, and seller payouts.
- [ ] Define custody/escrow responsibilities; do not imply WOE holds funds unless legally and contractually approved.
- [ ] Complete tax, sanctions, AML/KYC, consumer-protection, privacy, and real-estate-specific reviews where applicable.
- [ ] Add verified translations, locale-aware formatting, currency conversion, and time-zone-safe auction display.
- [ ] Keep payments and commissions disabled until the provider and legal gates are complete.

## Stage 6: production infrastructure and controlled launch

- [x] Separate test and production D1 databases exist; production schema migrations through 0009 are recorded.
- [x] Separate staging and production API Workers exist; production API is bound to production D1 and a private email-delivery Worker.
- [x] A staging Pages preview and read-only API smoke checks are available.
- [ ] Configure a domain controlled by the project, Cloudflare DNS, TLS, canonical origin, and production Pages deployment.
- [ ] Correct the production Pages `WOE_API` binding: it currently points to the legacy test Worker, not the production API.
- [ ] Configure and verify the production email provider, sender domain, DNS records, and delivery-only API key.
- [ ] Run controlled real-mailbox registration, verification, expiry, replay, password setup, login, logout, and recovery tests.
- [ ] Review Pages service-binding failure behavior and remove unsafe fail-open settings if they are not required.
- [ ] Run production-origin end-to-end tests against production API and production D1 without exposing test data.
- [ ] Verify backups, Time Travel restore, migration rollback/recovery, monitoring, alerting, log redaction, and incident response.
- [ ] Complete independent security review and remediate all findings on the exact release commit.
- [ ] Launch a limited pilot only after written product, security, legal, email, and operational sign-off.
- [ ] Monitor uptime, errors, fraud, disputes, support load, and data quality before expanding.

## Current release blockers

1. PR #11 and PR #15 are still open Draft pull requests. CI is green, and Codex code-review receipts for their current commits report no major issues, but they have not been merged.
2. Production Pages has no canonical deployment and its configured API binding targets the legacy test Worker.
3. Production D1 has the core schema through migration 0009 and 335 research-only sources, but it has no seeded categories. The category seed migration exists in PR #15 and is present in test D1 only.
4. Email delivery is deliberately fail-closed until a verified sender domain and provider credentials are configured.
5. No usable project-controlled custom domain/DNS is connected.
6. Public active listings, media, moderation/admin publication, external partner imports, WOE auctions, live bidding, and payments are not launch-ready.

## Release rule

Do not merge or deploy to production just because CI is green. Release only the exact commit that has passed CI, independent code and security review, migration verification, production-binding review, email end-to-end tests, backup/restore checks, and the applicable legal and operational gates. Keep third-party imports, bidding, payments, and commissions disabled until their separate permissions and controls are verified.
