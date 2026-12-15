import test from "node:test";
import assert from "node:assert/strict";
import { handleSourcesRequest } from "../workers/sources-api.js";

function createDatabase({ total = 2, rows = [] } = {}) {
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
            first: async () => ({ total }),
            all: async () => ({ results: rows }),
          };
        },
      };
    },
  };
}

test("OPTIONS is answered without touching the database", async () => {
  const response = await handleSourcesRequest(
    new Request("https://example.test/api/sources", { method: "OPTIONS" }),
    {},
  );
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Methods"), "GET, OPTIONS");
});

test("non-GET methods are rejected before database access", async () => {
  const response = await handleSourcesRequest(
    new Request("https://example.test/api/sources", { method: "POST" }),
    {},
  );
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("Allow"), "GET, OPTIONS");
});

test("missing D1 binding returns a controlled service error", async () => {
  const response = await handleSourcesRequest(
    new Request("https://example.test/api/sources"),
    {},
  );
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Source database is not configured" });
});

test("invalid query parameters are rejected before SQL is prepared", async () => {
  const db = createDatabase();
  const response = await handleSourcesRequest(
    new Request("https://example.test/api/sources?limit=101"),
    { DB: db },
  );
  assert.equal(response.status, 400);
  assert.equal(db.calls.length, 0);
});

test("GET uses bound filters, bounded pagination and read-only SQL", async () => {
  const rows = [{ id: "source-1", name: "Example Auction" }];
  const db = createDatabase({ total: 25, rows });
  const response = await handleSourcesRequest(
    new Request("https://example.test/api/sources?limit=10&page=2&region=Europe&type=auction_house&q=Example"),
    { DB: db },
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  const body = await response.json();
  assert.deepEqual(body.data, rows);
  assert.deepEqual(body.pagination, {
    page: 2,
    limit: 10,
    offset: 10,
    total: 25,
    totalPages: 3,
    hasNextPage: true,
    hasPreviousPage: true,
  });
  assert.deepEqual(body.filters, { q: "Example", region: "Europe", type: "auction_house" });
  assert.equal(body.meta.readOnly, true);
  assert.equal(db.calls.length, 2);
  assert.match(db.calls[0].sql, /^SELECT COUNT\(\*\)/);
  assert.match(db.calls[1].sql, /^SELECT /);
  assert.doesNotMatch(db.calls.map((call) => call.sql).join("\n"), /\b(?:INSERT INTO|UPDATE\s+sources|DELETE FROM)\b/i);
  assert.deepEqual(db.calls[0].values, ["Europe", "auction_house", "%Example%", "%Example%", "%Example%"]);
  assert.deepEqual(db.calls[1].values, ["Europe", "auction_house", "%Example%", "%Example%", "%Example%", 10, 10]);
});

test("oversized search text is rejected", async () => {
  const db = createDatabase();
  const query = "x".repeat(121);
  const response = await handleSourcesRequest(
    new Request("https://example.test/api/sources?q=" + query),
    { DB: db },
  );
  assert.equal(response.status, 400);
  assert.equal(db.calls.length, 0);
});
