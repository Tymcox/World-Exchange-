# WORLD OF EXCHANGE — Auction and bid safety

## Scope
The first bid engine applies only to auctions created and operated by WORLD OF EXCHANGE (`listings.source_kind = 'woe'`). Imported third-party lots remain display/link-out records. Direct bidding on partner platforms is disabled unless separately authorized in a signed agreement and supported by the partner API.

## Bid acceptance rules
- Authenticated account must be active.
- Seller cannot bid on their own lot.
- Listing must be an active auction in its scheduled time window.
- Bid currency must match the listing currency.
- First bid must meet the starting price; subsequent bids must meet current price plus minimum increment.
- Amounts are integer minor units (for example, cents or haléře), never floating-point values.
- A client idempotency UUID prevents duplicate bid submissions.
- Listing price, bid count, bid row and audit event are written as one D1 batch transaction.
- Closed, not-yet-started, imported or otherwise ineligible listings are rejected.

## Important release limitations
- The handler in `workers/auction-core.js` is prepared but not yet integrated into the deployed Worker.
- No payment capture, escrow, payout, identity verification vendor or dispute workflow is activated by this bid handler.
- Anti-sniping extensions are represented by `bid_extension_seconds` in the schema but are not yet applied by the handler.
- Auction terms, consumer disclosures, cancellation rules and country-specific legal review must be completed before a public auction launch.
- No external partner bidding is enabled by this code.

## Partner commissions
Partner commission is not a universal platform default. It is eligible only under an active, signed agreement with a defined payer, basis, rate or fixed amount, currency, attribution window and transaction evidence. Unsigned or expired agreements cannot be treated as commission entitlement. Reversals and disputes remain explicit ledger states.
