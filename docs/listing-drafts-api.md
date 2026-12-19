# Seller draft listings API

This is an integration-stage capability, not a production launch claim.

## Endpoint

\`POST /api/listings/drafts\`

Requires a valid same-origin session cookie belonging to an active, email-verified account. The Worker also enforces its normal same-origin mutation check and applies a per-account/IP rate limit.

Example request:

\`\`\`json
{
  "title": "Vintage mechanical wristwatch",
  "description": "Condition, provenance and known defects are described here.",
  "categoryId": "luxury_goods",
  "countryCode": "CZ",
  "currency": "CZK",
  "priceMinor": 125000,
  "saleType": "fixed_price",
  "locale": "cs",
  "region": "South Bohemia",
  "city": "Ceske Budejovice"
}
\`\`\`

\`priceMinor\` is an integer in the currency's minor unit (for example, haléře for CZK). Supported locales are \`cs\`, \`en\` and \`de\`. The category must exist and be active.

## Safety properties

- Every successful request creates a seller-owned listing with \`status='draft'\` and \`source_kind='woe'\`.
- Only active accounts can create drafts. The insert repeats the active-account check inside SQL to guard against a concurrent account suspension.
- The listing and its audit event are written in one D1 batch.
- Request bodies are capped at 16 KiB; title, description, region and city are bounded.
- The endpoint does not publish listings, accept bids, import third-party listings, create orders, or start payments.
- No listing media is uploaded by this endpoint.

## Not yet implemented

- Seller-facing form and draft-management screen.
- Image/media upload and moderation.
- Admin review and publish/reject workflow.
- Public active-listing search/detail endpoint.
- Seller identity/authority verification and jurisdiction-specific rules.
- Live bidding and payments remain disabled pending separate security, legal and provider gates.
