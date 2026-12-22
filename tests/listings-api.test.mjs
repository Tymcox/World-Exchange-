import test from "node:test";
import assert from "node:assert/strict";
import { handleCreateDraftListing, handleListMyDrafts } from "../workers/listings-api.js";

const activeUser = { id: "seller-1", status: "active", email_verified_at: "2026-12-19T00:00:00.000Z" };
const validListing = {
  title: "Vintage mechanical wristwatch",
  description: "A carefully described vintage watch with its known condition and provenance.",
  categoryId: "luxury_goods",
  countryCode: "CZ",
  currency: "CZK",
  priceMinor: 125000,
  saleType: "fixed_price",
  locale: "cs",
  region: "South Bohemia",
  city: "Ceske Budejovice",
};

function request(body, method = "POST") {
  return new Request("https://example.test/api/listings/drafts", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

function database({ category = { id: "luxury_goods" }, insertChanges = 1, drafts = [] } = {}) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      const call = { sql, values: [] };
      calls.push(call);
      return {
        bind(...values) {
          call.values = values;
          return {
            first: async () => category,
            all: async () => ({ results: drafts }),
          };
        },
      };
    },
    async batch(statements) {
      calls.push(...statements.map((statement, index) => ({ statement, index })));
      return [{ meta: { changes: insertChanges } }, { meta: { changes: insertChanges } }];
    },
  };
}

test("draft creation rejects non-POST requests before database access", async () => {
  const DB = database();
  const response = await handleCreateDraftListing(request(null, "GET"), { DB }, activeUser);
  assert.equal(response.status, 405);
  assert.equal(DB.calls.length, 0);
});

test("draft creation requires an active verified account", async () => {
  const DB = database();
  const response = await handleCreateDraftListing(request(validListing), { DB }, { id: "pending-1", status: "pending" });
  assert.equal(response.status, 401);
  assert.equal(DB.calls.length, 0);
});

test("invalid listing fields are rejected before database access", async () => {
  const DB = database();
  const response = await handleCreateDraftListing(request({ ...validListing, priceMinor: -1 }), { DB }, activeUser);
  assert.equal(response.status, 400);
  assert.equal(DB.calls.length, 0);
});

test("unavailable categories are rejected without writes", async () => {
  const DB = database({ category: null });
  const response = await handleCreateDraftListing(request(validListing), { DB }, activeUser);
  assert.equal(response.status, 400);
  assert.equal(DB.calls.length, 1);
});

test("oversized request bodies are rejected", async () => {
  const DB = database();
  const response = await handleCreateDraftListing(
    new Request("https://example.test/api/listings/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validListing, description: "x".repeat(17000) }),
    }),
    { DB },
    activeUser,
  );
  assert.equal(response.status, 413);
  assert.equal(DB.calls.length, 0);
});

test("valid listing is saved as private draft with audit and no publish or payment", async () => {
  const DB = database();
  const response = await handleCreateDraftListing(request(validListing), { DB }, activeUser);
  assert.equal(response.status, 201);
  const payload = await response.json();
  assert.equal(payload.listing.status, "draft");
  assert.equal(payload.listing.sourceKind, "woe");
  assert.equal(payload.listing.sellerId, activeUser.id);
  assert.match(payload.notice, /not public/i);
  const sql = DB.calls.map(call => call.sql || call.statement?.sql || "").join("\n");
  assert.match(sql, /INSERT INTO listings/);
  assert.match(sql, /'draft', 'woe'/);
  assert.match(sql, /status = 'active'/);
  assert.ok(sql.includes("categories WHERE id = ? AND active = 1"));
  assert.ok(sql.includes("email_verified_at IS NOT NULL"));
  assert.match(sql, /INSERT INTO audit_logs/);
  assert.doesNotMatch(sql, /INSERT INTO bids|INSERT INTO orders|INSERT INTO payment_records|status = 'active'.*UPDATE listings/i);
});

test("listing insert is refused if the account was suspended between session check and write", async () => {
  const DB = database({ insertChanges: 0 });
  const response = await handleCreateDraftListing(request(validListing), { DB }, activeUser);
  assert.equal(response.status, 403);
});


test("seller draft list requires an active verified account", async () => {
  const DB = database();
  const response = await handleListMyDrafts(
    new Request("https://example.test/api/listings/mine"),
    { DB },
    { id: "pending-1", status: "pending" },
  );
  assert.equal(response.status, 401);
  assert.equal(DB.calls.length, 0);
});

test("seller draft list is scoped to the current seller and returns only draft fields", async () => {
  const draft = {
    id: "draft-1", category_id: "luxury_goods", title: "Private seller draft",
    description: "Not yet published", country_code: "CZ", region: "South Bohemia",
    city: "Ceske Budejovice", locale: "cs", currency: "CZK", price_minor: 125000,
    sale_type: "fixed_price", status: "draft", source_kind: "woe",
    created_at: "2026-12-19T00:00:00.000Z", updated_at: "2026-12-19T00:00:00.000Z",
  };
  const DB = database({ drafts: [draft] });
  const response = await handleListMyDrafts(
    new Request("https://example.test/api/listings/mine"),
    { DB },
    activeUser,
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.drafts.length, 1);
  assert.equal(payload.drafts[0].id, "draft-1");
  assert.equal(payload.drafts[0].status, "draft");
  assert.match(DB.calls[0].sql, /WHERE seller_id = \? AND status = 'draft'/);
  assert.deepEqual(DB.calls[0].values, [activeUser.id, activeUser.id]);
  assert.match(DB.calls[0].sql, /email_verified_at IS NOT NULL/);
  assert.match(DB.calls[0].sql, /source_kind = 'woe'/);
  assert.match(DB.calls[0].sql, /LIMIT 50/);
});


test("legacy active account without email verification marker cannot create drafts", async () => {
  const DB = database();
  const response = await handleCreateDraftListing(
    request(validListing),
    { DB },
    { id: "legacy-1", status: "active", email_verified_at: null },
  );
  assert.equal(response.status, 401);
  assert.equal(DB.calls.length, 0);
});

test("legacy active account without email verification marker cannot read drafts", async () => {
  const DB = database();
  const response = await handleListMyDrafts(
    new Request("https://example.test/api/listings/mine"),
    { DB },
    { id: "legacy-1", status: "active", email_verified_at: null },
  );
  assert.equal(response.status, 401);
  assert.equal(DB.calls.length, 0);
});
