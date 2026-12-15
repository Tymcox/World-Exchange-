import test from "node:test";
import assert from "node:assert/strict";
import { handlePlaceBid } from "../workers/auction-core.js";

const activeUser = { id: "buyer-1", status: "active" };

function makeRequest(body, method = "POST") {
  return new Request("https://example.test/api/listings/listing-1/bids", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

function createDatabase(firstResults = []) {
  const calls = [];
  let batchCalls = 0;
  return {
    calls,
    get batchCalls() { return batchCalls; },
    prepare(sql) {
      const call = { sql, values: [] };
      calls.push(call);
      return {
        bind(...values) {
          call.values = values;
          return { first: async () => firstResults.shift() ?? null };
        },
      };
    },
    async batch() {
      batchCalls++;
      return [];
    },
  };
}

const validBid = {
  amountMinor: 12500,
  currency: "EUR",
  idempotencyKey: "123e4567-e89b-42d3-a456-426614174000",
};

test("auction core rejects non-POST requests before database access", async () => {
  const db = createDatabase();
  const response = await handlePlaceBid(makeRequest(null, "GET"), { DB: db }, "listing-1", activeUser);
  assert.equal(response.status, 405);
  assert.equal(db.calls.length, 0);
});

test("auction core rejects pending accounts before database access", async () => {
  const db = createDatabase();
  const response = await handlePlaceBid(makeRequest(validBid), { DB: db }, "listing-1", { id: "pending-1", status: "pending" });
  assert.equal(response.status, 401);
  assert.equal(db.calls.length, 0);
});

test("auction core rejects invalid bid payloads before database access", async () => {
  const db = createDatabase();
  const response = await handlePlaceBid(makeRequest({ ...validBid, amountMinor: 0 }), { DB: db }, "listing-1", activeUser);
  assert.equal(response.status, 400);
  assert.equal(db.calls.length, 0);
});

test("idempotent replay returns the original bid without a second write", async () => {
  const original = {
    id: "bid-original",
    listing_id: "listing-1",
    bidder_id: "buyer-1",
    amount_minor: validBid.amountMinor,
    currency: validBid.currency,
    status: "accepted",
    created_at: "2026-01-01T00:00:00.000Z",
  };
  const db = createDatabase([original]);
  const response = await handlePlaceBid(makeRequest(validBid), { DB: db }, "listing-1", activeUser);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).bid, original);
  assert.equal(db.calls.length, 1);
  assert.equal(db.batchCalls, 0);
});

test("external partner listings cannot receive direct WOE bids", async () => {
  const db = createDatabase([null, {
    id: "listing-1",
    seller_id: "seller-1",
    currency: "EUR",
    status: "active",
    sale_type: "auction",
    source_kind: "external",
    price_minor: 10000,
    current_price_minor: 10000,
    min_increment_minor: 500,
  }]);
  const response = await handlePlaceBid(makeRequest(validBid), { DB: db }, "listing-1", activeUser);
  assert.equal(response.status, 403);
  assert.equal(db.calls.length, 2);
  assert.equal(db.batchCalls, 0);
});

test("a seller cannot bid on their own WOE auction", async () => {
  const db = createDatabase([null, {
    id: "listing-1",
    seller_id: activeUser.id,
    currency: "EUR",
    status: "active",
    sale_type: "auction",
    source_kind: "woe",
  }]);
  const response = await handlePlaceBid(makeRequest(validBid), { DB: db }, "listing-1", activeUser);
  assert.equal(response.status, 403);
  assert.equal(db.batchCalls, 0);
});

test("bid currency must match the auction currency", async () => {
  const db = createDatabase([null, {
    id: "listing-1",
    seller_id: "seller-1",
    currency: "CZK",
    status: "active",
    sale_type: "auction",
    source_kind: "woe",
  }]);
  const response = await handlePlaceBid(makeRequest(validBid), { DB: db }, "listing-1", activeUser);
  assert.equal(response.status, 409);
  assert.equal(db.batchCalls, 0);
});
