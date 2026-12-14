# WORLD OF EXCHANGE — Sources API

## Route
`GET /api/sources` — public, read-only source registry.

The route is implemented in `workers/sources-api.js`. Integrate it into the existing `world-exchange-api-test` Worker by importing `handleSourcesRequest` and routing GET `/api/sources` to it. It uses the existing D1 binding named `DB`; it does not alter authentication routes or write to the database.

## Query parameters
- `limit`: 1–100, default 20.
- `page`: 1-based page number, default 1.
- `offset`: optional zero-based offset; overrides page when supplied.
- `q`: case-insensitive substring search across source name, region and source type (maximum 120 characters).
- `region`: exact region filter (maximum 80 characters).
- `type`: exact `source_type` filter (maximum 80 characters).

## Response
Returns `data`, `pagination` (total, totalPages, hasNextPage, hasPreviousPage), normalized `filters`, and read-only `meta`. Each source retains its original registry status fields and public URL. No source is represented as connected or authorized unless the registry says so.

## Safety
- SELECT statements only; no writes.
- Prepared SQL parameters for every user-supplied value.
- Maximum page size 100 and bounded input lengths.
- Public CORS for read-only GET/OPTIONS.
- 60-second shared-cache freshness with stale-while-revalidate.
- Errors do not expose SQL or internal exception details.

## Deployment gate
This code is committed but is not live until the existing Worker is updated and deployed. Before deployment, preserve the current `DB` D1 binding and `PASSWORD_PEPPER` secret binding, then test pagination, filters, invalid inputs, CORS and error handling against the deployed Worker.
