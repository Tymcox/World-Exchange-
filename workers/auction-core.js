/**
 * WORLD OF EXCHANGE — own-auction bid core.
 *
 * This module is intentionally separate from the deployed Worker until
 * the authentication, bid and payment test suite passes. It handles only
 * listings owned by WOE (source_kind='woe'), never imported third-party lots.
 *
 * Expected caller: resolve the session with currentUser(request, env), then
 * call handlePlaceBid(request, env, listingId, user).
 */
const bidJson = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  },
});

export async function handlePlaceBid(request, env, listingId, user) {
  if (request.method !== "POST") return bidJson({ error: "Method not allowed" }, 405);
  if (!user || user.status !== "active") return bidJson({ error: "Active verified account required" }, 401);

  const body = await request.json().catch(() => null);
  if (!body || !Number.isSafeInteger(body.amountMinor) || body.amountMinor < 1 ||
      typeof body.currency !== "string" || !/^[A-Z]{3}$/.test(body.currency) ||
      typeof body.idempotencyKey !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.idempotencyKey)) {
    return bidJson({ error: "Invalid bid amount, currency or idempotency key" }, 400);
  }

  const previous = await env.DB.prepare(
    "SELECT id, listing_id, bidder_id, amount_minor, currency, status, created_at FROM bids WHERE idempotency_key = ? LIMIT 1",
  ).bind(body.idempotencyKey).first();
  if (previous) {
    if (previous.listing_id !== listingId || previous.bidder_id !== user.id ||
        previous.amount_minor !== body.amountMinor || previous.currency !== body.currency) {
      return bidJson({ error: "Idempotency key was already used for a different bid" }, 409);
    }
    return bidJson({ bid: previous, replayed: true });
  }

  const listing = await env.DB.prepare(
    "SELECT id, seller_id, currency, status, sale_type, source_kind, price_minor, current_price_minor, min_increment_minor, starts_at, ends_at FROM listings WHERE id = ? LIMIT 1",
  ).bind(listingId).first();
  if (!listing) return bidJson({ error: "Auction not found" }, 404);
  if (listing.source_kind !== "woe" || listing.sale_type !== "auction") {
    return bidJson({ error: "Direct bidding is available only for WORLD OF EXCHANGE owned auctions" }, 403);
  }
  if (listing.seller_id === user.id) return bidJson({ error: "Sellers cannot bid on their own auction" }, 403);
  if (listing.currency !== body.currency) return bidJson({ error: "Currency mismatch" }, 409);

  const now = new Date().toISOString();
  const bidId = crypto.randomUUID();
  const update = env.DB.prepare(
    "UPDATE listings SET current_price_minor = ?, bid_count = bid_count + 1, updated_at = ? WHERE id = ? AND source_kind = 'woe' AND sale_type = 'auction' AND status = 'active' AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at > ?) AND currency = ? AND seller_id <> ? AND ? >= CASE WHEN current_price_minor IS NULL THEN price_minor ELSE current_price_minor + min_increment_minor END AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'active')",
  ).bind(body.amountMinor, now, listingId, now, now, body.currency, user.id, body.amountMinor, user.id);

  const insert = env.DB.prepare(
    "INSERT INTO bids (id, listing_id, bidder_id, amount_minor, currency, status, idempotency_key, created_at) SELECT ?, ?, ?, ?, ?, 'accepted', ?, ? WHERE changes() = 1",
  ).bind(bidId, listingId, user.id, body.amountMinor, body.currency, body.idempotencyKey, now);

  const audit = env.DB.prepare(
    "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) SELECT ?, ?, 'auction.bid_accepted', 'listing', ?, ?, ? WHERE changes() = 1",
  ).bind(crypto.randomUUID(), user.id, listingId, JSON.stringify({
    bidId, amountMinor: body.amountMinor, currency: body.currency,
  }), now);

  try {
    const results = await env.DB.batch([update, insert, audit]);
    const changed = Number(results?.[0]?.meta?.changes || 0);
    const inserted = Number(results?.[1]?.meta?.changes || 0);
    if (changed !== 1 || inserted !== 1) {
      return bidJson({
        error: "Bid rejected: auction is closed, not started, invalid, or the amount is below the current minimum",
      }, 409);
    }
    return bidJson({
      bid: {
        id: bidId,
        listingId,
        bidderId: user.id,
        amountMinor: body.amountMinor,
        currency: body.currency,
        status: "accepted",
        createdAt: now,
      },
      replayed: false,
    }, 201);
  } catch (error) {
    if (String(error).toLowerCase().includes("unique")) {
      const replay = await env.DB.prepare(
        "SELECT id, listing_id, bidder_id, amount_minor, currency, status, created_at FROM bids WHERE idempotency_key = ? LIMIT 1",
      ).bind(body.idempotencyKey).first();
      if (replay && replay.listing_id === listingId && replay.bidder_id === user.id &&
          replay.amount_minor === body.amountMinor && replay.currency === body.currency) {
        return bidJson({ bid: replay, replayed: true });
      }
      return bidJson({ error: "Duplicate bid request" }, 409);
    }
    console.error("WOE bid transaction failed", error);
    return bidJson({ error: "Bid could not be processed" }, 500);
  }
}
