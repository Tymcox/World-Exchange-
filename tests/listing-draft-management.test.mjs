import test from "node:test";
import assert from "node:assert/strict";
import { handleUpdateDraftListing, handleDeleteDraftListing } from "../workers/listings-api.js";

const user = { id: "seller-1", status: "active", email_verified_at: "2026-12-19T00:00:00.000Z" };
const listingId = "7f2a4c10-1d3e-4a5b-8c6d-123456789abc";
const payload = {
  title: "Updated vintage mechanical wristwatch",
  description: "Updated details, condition, provenance and known defects are described here.",
  categoryId: "luxury_goods", countryCode: "CZ", currency: "CZK",
  priceMinor: 130000, saleType: "fixed_price", locale: "cs",
  region: "South Bohemia", city: "Ceske Budejovice",
};

function db(changes = 1) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      const call = { sql, values: [] };
      calls.push(call);
      return { bind(...values) { call.values = values; return { sql, values: call.values }; } };
    },
    async batch(statements) {
      calls.push(...statements);
      return [{ meta: { changes } }, { meta: { changes } }];
    },
  };
}

test("seller can update only their own private draft with verified active account", async () => {
  const DB = db();
  const request = new Request("https://example.test/api/listings/drafts/" + listingId, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  const response = await handleUpdateDraftListing(request, { DB }, user, listingId);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "draft");
  const sql = DB.calls.map(x => x.sql || "").join("\n");
  assert.match(sql, /UPDATE listings SET category_id/);
  assert.match(sql, /seller_id = \? AND status = 'draft' AND source_kind = 'woe'/);
  assert.match(sql, /email_verified_at IS NOT NULL/);
  assert.match(sql, /categories WHERE id = \? AND active = 1/);
  assert.match(sql, /listing\.draft_updated/);
  assert.doesNotMatch(sql, /SET status = 'active'/);
});

test("draft update refuses missing or unverified accounts before database access", async () => {
  const DB = db();
  const request = new Request("https://example.test/api/listings/drafts/" + listingId, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  const response = await handleUpdateDraftListing(request, { DB }, { ...user, email_verified_at: null }, listingId);
  assert.equal(response.status, 401);
  assert.equal(DB.calls.length, 0);
});

test("draft update returns not found when seller ownership or draft status does not match", async () => {
  const DB = db(0);
  const request = new Request("https://example.test/api/listings/drafts/" + listingId, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  const response = await handleUpdateDraftListing(request, { DB }, user, listingId);
  assert.equal(response.status, 404);
});

test("seller removal is a soft delete restricted to their own draft and is audited", async () => {
  const DB = db();
  const request = new Request("https://example.test/api/listings/drafts/" + listingId, { method: "DELETE" });
  const response = await handleDeleteDraftListing(request, { DB }, user, listingId);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).deleted, true);
  const sql = DB.calls.map(x => x.sql || "").join("\n");
  assert.match(sql, /SET status = 'removed'.*source_kind = 'woe'/);
  assert.match(sql, /seller_id = \? AND status = 'draft'/);
  assert.match(sql, /listing\.draft_removed/);
  assert.doesNotMatch(sql, /DELETE FROM listings/);
});

test("seller removal refuses a non-owned or non-draft listing", async () => {
  const DB = db(0);
  const request = new Request("https://example.test/api/listings/drafts/" + listingId, { method: "DELETE" });
  const response = await handleDeleteDraftListing(request, { DB }, user, listingId);
  assert.equal(response.status, 404);
});
