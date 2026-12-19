const listingJson = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  },
});

async function readListingBody(request) {
  const reader = request.body?.getReader();
  const chunks = [];
  let total = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 16384) {
        await reader.cancel();
        return { tooLarge: true, body: null };
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { tooLarge: false, body: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) };
  } catch {
    return { tooLarge: false, body: null };
  }
}

function optionalText(value, maxLength) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text.length <= maxLength ? (text || null) : undefined;
}

/**
 * Create a seller-owned draft only. This endpoint never publishes a listing,
 * accepts bids, imports partner content, or starts a payment.
 */
export async function handleCreateDraftListing(request, env, user) {
  if (request.method !== "POST") return listingJson({ error: "Method not allowed" }, 405);
  if (!user || user.status !== "active" || !user.email_verified_at) return listingJson({ error: "Active verified account required" }, 401);
  if (!env.DB) return listingJson({ error: "Listing database is not configured" }, 503);

  const parsed = await readListingBody(request);
  if (parsed.tooLarge) return listingJson({ error: "Request body is too large" }, 413);
  const body = parsed.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return listingJson({ error: "Invalid listing payload" }, 400);
  }

  const title = optionalText(body.title, 120);
  const description = optionalText(body.description, 5000);
  const categoryId = optionalText(body.categoryId, 80);
  const countryCode = typeof body.countryCode === "string" ? body.countryCode.trim().toUpperCase() : "";
  const currency = typeof body.currency === "string" ? body.currency.trim().toUpperCase() : "";
  const region = optionalText(body.region, 100);
  const city = optionalText(body.city, 100);
  const locale = body.locale === undefined ? "en" : body.locale;
  const saleType = body.saleType;
  const priceMinor = body.priceMinor;

  if (title === undefined || !title || title.length < 5 ||
      description === undefined || !description || description.length < 20 ||
      categoryId === undefined || !categoryId ||
      !/^[A-Z]{2}$/.test(countryCode) ||
      !/^[A-Z]{3}$/.test(currency) ||
      !Number.isSafeInteger(priceMinor) || priceMinor < 0 ||
      !["auction", "fixed_price", "make_offer"].includes(saleType) ||
      !["cs", "en", "de"].includes(locale) ||
      region === undefined || city === undefined) {
    return listingJson({ error: "Invalid or incomplete listing details" }, 400);
  }

  const category = await env.DB.prepare(
    "SELECT id FROM categories WHERE id = ? AND active = 1 LIMIT 1",
  ).bind(categoryId).first();
  if (!category) return listingJson({ error: "Category is unavailable" }, 400);

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO listings (id, seller_id, category_id, title, description, country_code, region, city, locale, currency, price_minor, sale_type, status, source_kind, created_at, updated_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 'woe', ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'active' AND email_verified_at IS NOT NULL) AND EXISTS (SELECT 1 FROM categories WHERE id = ? AND active = 1)",
      ).bind(id, user.id, categoryId, title, description, countryCode, region, city, locale, currency, priceMinor, saleType, createdAt, createdAt, user.id, categoryId),
      env.DB.prepare(
        "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) SELECT ?, ?, 'listing.draft_created', 'listing', ?, ?, ? WHERE changes() = 1",
      ).bind(crypto.randomUUID(), user.id, id, JSON.stringify({ categoryId, countryCode, currency, saleType }), createdAt),
    ]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return listingJson({ error: "Account is not eligible to create a draft listing" }, 403);
    }
    return listingJson({
      listing: {
        id, sellerId: user.id, categoryId, title, description, countryCode,
        region, city, locale, currency, priceMinor, saleType,
        status: "draft", sourceKind: "woe", createdAt,
      },
      notice: "Draft saved. It is not public and cannot receive bids until reviewed and published.",
    }, 201);
  } catch (error) {
    console.error("WOE draft listing creation failed", error);
    return listingJson({ error: "Draft listing could not be saved" }, 500);
  }
}


/**
 * Update an existing private draft owned by the authenticated seller.
 * Only draft rows can be changed; publishing is deliberately out of scope.
 */
export async function handleUpdateDraftListing(request, env, user, listingId) {
  if (request.method !== "PUT") return listingJson({ error: "Method not allowed" }, 405);
  if (!user || user.status !== "active" || !user.email_verified_at) return listingJson({ error: "Active verified account required" }, 401);
  if (!env.DB) return listingJson({ error: "Listing database is not configured" }, 503);
  const parsed = await readListingBody(request);
  if (parsed.tooLarge) return listingJson({ error: "Request body is too large" }, 413);
  const body = parsed.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return listingJson({ error: "Invalid listing payload" }, 400);

  const title = optionalText(body.title, 120);
  const description = optionalText(body.description, 5000);
  const categoryId = optionalText(body.categoryId, 80);
  const countryCode = typeof body.countryCode === "string" ? body.countryCode.trim().toUpperCase() : "";
  const currency = typeof body.currency === "string" ? body.currency.trim().toUpperCase() : "";
  const region = optionalText(body.region, 100);
  const city = optionalText(body.city, 100);
  const locale = body.locale === undefined ? "en" : body.locale;
  const saleType = body.saleType;
  const priceMinor = body.priceMinor;

  if (title === undefined || !title || title.length < 5 ||
      description === undefined || !description || description.length < 20 ||
      categoryId === undefined || !categoryId ||
      !/^[A-Z]{2}$/.test(countryCode) ||
      !/^[A-Z]{3}$/.test(currency) ||
      !Number.isSafeInteger(priceMinor) || priceMinor < 0 ||
      !["auction", "fixed_price", "make_offer"].includes(saleType) ||
      !["cs", "en", "de"].includes(locale) ||
      region === undefined || city === undefined) {
    return listingJson({ error: "Invalid or incomplete listing details" }, 400);
  }

  const updatedAt = new Date().toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(
        "UPDATE listings SET category_id = ?, title = ?, description = ?, country_code = ?, region = ?, city = ?, locale = ?, currency = ?, price_minor = ?, sale_type = ?, updated_at = ? WHERE id = ? AND seller_id = ? AND status = 'draft' AND source_kind = 'woe' AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'active' AND email_verified_at IS NOT NULL) AND EXISTS (SELECT 1 FROM categories WHERE id = ? AND active = 1)",
      ).bind(categoryId, title, description, countryCode, region, city, locale, currency, priceMinor, saleType, updatedAt, listingId, user.id, user.id, categoryId),
      env.DB.prepare(
        "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) SELECT ?, ?, 'listing.draft_updated', 'listing', ?, ?, ? WHERE changes() = 1",
      ).bind(crypto.randomUUID(), user.id, listingId, JSON.stringify({ categoryId, countryCode, currency, saleType }), updatedAt),
    ]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return listingJson({ error: "Draft not found or no longer editable" }, 404);
    }
    return listingJson({ updated: true, id: listingId, status: "draft", updatedAt });
  } catch (error) {
    console.error("WOE draft listing update failed", error);
    return listingJson({ error: "Draft listing could not be updated" }, 500);
  }
}

/**
 * Soft-delete a seller-owned draft. The row remains auditable and cannot be
 * edited or published after its status changes to removed.
 */
export async function handleDeleteDraftListing(request, env, user, listingId) {
  if (request.method !== "DELETE") return listingJson({ error: "Method not allowed" }, 405);
  if (!user || user.status !== "active" || !user.email_verified_at) return listingJson({ error: "Active verified account required" }, 401);
  if (!env.DB) return listingJson({ error: "Listing database is not configured" }, 503);
  const updatedAt = new Date().toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(
        "UPDATE listings SET status = 'removed', updated_at = ? WHERE id = ? AND seller_id = ? AND status = 'draft' AND source_kind = 'woe' AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'active' AND email_verified_at IS NOT NULL)",
      ).bind(updatedAt, listingId, user.id, user.id),
      env.DB.prepare(
        "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) SELECT ?, ?, 'listing.draft_removed', 'listing', ?, '{}', ? WHERE changes() = 1",
      ).bind(crypto.randomUUID(), user.id, listingId, updatedAt),
    ]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return listingJson({ error: "Draft not found or no longer removable" }, 404);
    }
    return listingJson({ deleted: true, id: listingId });
  } catch (error) {
    console.error("WOE draft listing removal failed", error);
    return listingJson({ error: "Draft listing could not be removed" }, 500);
  }
}


/**
 * Return only the authenticated seller's private drafts.
 * No public listing or partner-source records are exposed by this route.
 */
export async function handleListMyDrafts(request, env, user) {
  if (request.method !== "GET") return listingJson({ error: "Method not allowed" }, 405);
  if (!user || user.status !== "active" || !user.email_verified_at) return listingJson({ error: "Active verified account required" }, 401);
  if (!env.DB) return listingJson({ error: "Listing database is not configured" }, 503);

  try {
    const result = await env.DB.prepare(
      "SELECT id, category_id, title, description, country_code, region, city, locale, currency, price_minor, sale_type, status, source_kind, created_at, updated_at FROM listings WHERE seller_id = ? AND status = 'draft' AND source_kind = 'woe' AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'active' AND email_verified_at IS NOT NULL) ORDER BY created_at DESC LIMIT 50",
    ).bind(user.id, user.id).all();
    const drafts = Array.isArray(result?.results) ? result.results : [];
    return listingJson({
      sellerId: user.id,
      drafts: drafts.map(row => ({
        id: row.id,
        categoryId: row.category_id,
        title: row.title,
        description: row.description,
        countryCode: row.country_code,
        region: row.region,
        city: row.city,
        locale: row.locale,
        currency: row.currency,
        priceMinor: row.price_minor,
        saleType: row.sale_type,
        status: row.status,
        sourceKind: row.source_kind,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      limit: 50,
    });
  } catch (error) {
    console.error("WOE seller drafts query failed", error);
    return listingJson({ error: "Draft listings could not be loaded" }, 500);
  }
}
