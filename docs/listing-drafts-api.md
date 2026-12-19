# Seller draft listings

This is an integration-stage capability, not a production launch claim.

## Seller workspace

The public site now contains a seller workspace. It is visible only to a signed-in account whose status is \`active\` (email verified). It provides:
- A form for a first-party listing draft.
- A seller-only list of up to 50 drafts.
- Localized labels and status messages in Czech, English and German.
- Safe text rendering for seller-supplied title and description.

The form uses the first-party categories seeded by \`migrations/0006_seed_categories.sql\`. This taxonomy is not imported source catalogue data.

## API

### \`POST /api/listings/drafts\`

Requires a valid same-origin session cookie belonging to an active, email-verified account. The Pages Function proxies the route through the configured `WOE_API` service binding, enforces an exact same-origin `Origin` check and a 16 KiB streaming body limit, then the Worker enforces the same-origin marker and a per-account/IP rate limit. Registration also rejects malformed email addresses before any account persistence is queued.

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

\`priceMinor\` is an integer in the currency's minor unit. The current UI supports CZK, EUR and USD with two decimal places. Supported locales are \`cs\`, \`en\` and \`de\`. The category must exist and be active.

### \`GET /api/listings/mine\`

Requires the same active verified session. Returns only rows where \`seller_id\` equals the current account and \`status='draft'\`, with a hard limit of 50. It never returns another seller's drafts or public/partner listings.

### \`PUT /api/listings/drafts/:id\`

Updates only the specified seller-owned row while its status is still \`draft\`. The Worker repeats the active, verified-user and active-category checks in the SQL write, uses parameterized values, and writes an audit event in the same D1 batch. It cannot change listing status or publish the listing. The same-origin Pages proxy accepts only a UUID path, checks \`Origin\`, and enforces the 16 KiB streaming body limit.

### \`DELETE /api/listings/drafts/:id\`

Removes only the specified seller-owned draft by changing its status to \`removed\`. This is a soft delete, not a physical row deletion, so the record remains available for audit. Only an active, verified owner can perform the change; the operation is rate-limited and audited.

## Safety properties

- Every successful create request writes a seller-owned listing with \`status='draft'\` and \`source_kind='woe'\`.
- Only active accounts with a non-null persisted `email_verified_at` can create or read drafts. The insert repeats both the verified-account and active-category checks inside SQL to close race windows.
- The listing and its audit event are written in one D1 batch. The active seller and active category are both rechecked in the insert statement to close race windows.
- Request bodies are capped at 16 KiB; title, description, region and city are bounded.
- These endpoints do not publish listings, accept bids, import third-party listings, create orders or start payments.
- No listing media is uploaded by this endpoint.
- All seller routes are explicitly allowlisted in the Pages proxy; mutation paths require a UUID and session cookies stay on the same-origin Pages host.
- Seller draft rendering uses DOM text nodes, not untrusted HTML.

## Regression coverage

The automated test suite covers seller ownership, verified-account race checks, draft-only edits, audited soft removal, UUID route allowlisting, same-origin enforcement and the 16 KiB proxy body limit.

## Not yet implemented

- Editing and deleting existing drafts.
- Image/media upload, storage and moderation.
- Admin review and publish/reject workflow.
- Public active-listing search/detail endpoint.
- Seller identity/authority verification and jurisdiction-specific rules.
- Live bidding and payments remain disabled pending separate security, legal and provider gates.
