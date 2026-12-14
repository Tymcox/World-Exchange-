/**
 * WORLD OF EXCHANGE: read-only source directory route.
 *
 * Integration in the existing Worker:
 *   import { handleSourcesRequest } from "./sources-api.js";
 *   if (request.method === "GET" && path === "/api/sources") {
 *     return await handleSourcesRequest(request, env);
 *   }
 *
 * Requires the existing D1 binding: env.DB.
 * No writes, external fetches, or partner integrations are performed here.
 */
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;
const MAX_QUERY_LENGTH = 120;
const MAX_FILTER_LENGTH = 80;

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      ...headers,
    },
  });

function boundedInteger(value, fallback, min, max) {
  if (value === null || value === "") return fallback;
  if (!/^[0-9]+$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) return null;
  return number;
}

function boundedText(value, maxLength) {
  if (value === null || value === "") return "";
  if (value.length > maxLength) return null;
  return value.trim();
}

export async function handleSourcesRequest(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Accept, Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (request.method !== "GET") {
    return json({ error: "Method not allowed", allowed: ["GET", "OPTIONS"] }, 405, {
      Allow: "GET, OPTIONS",
    });
  }

  if (!env.DB) return json({ error: "Source database is not configured" }, 503);

  const url = new URL(request.url);
  const limit = boundedInteger(url.searchParams.get("limit"), DEFAULT_LIMIT, 1, MAX_LIMIT);
  const page = boundedInteger(url.searchParams.get("page"), 1, 1, 1000000);
  const offsetParam = url.searchParams.get("offset");
  const offset = offsetParam === null
    ? (page === null ? null : (page - 1) * (limit || DEFAULT_LIMIT))
    : boundedInteger(offsetParam, 0, 0, 100000000);
  const q = boundedText(url.searchParams.get("q"), MAX_QUERY_LENGTH);
  const region = boundedText(url.searchParams.get("region"), MAX_FILTER_LENGTH);
  const type = boundedText(url.searchParams.get("type"), MAX_FILTER_LENGTH);

  if (limit === null || page === null || offset === null || q === null || region === null || type === null) {
    return json({
      error: "Invalid query parameter",
      limits: { limit: [1, MAX_LIMIT], page: [1, 1000000], queryLength: MAX_QUERY_LENGTH },
    }, 400);
  }

  const conditions = [];
  const values = [];
  if (region) {
    conditions.push("region = ?");
    values.push(region);
  }
  if (type) {
    conditions.push("source_type = ?");
    values.push(type);
  }
  if (q) {
    conditions.push("(name LIKE ? ESCAPE '\\' OR region LIKE ? ESCAPE '\\' OR source_type LIKE ? ESCAPE '\\')");
    const escaped = q.replace(/[\\%_]/g, "\\$&");
    values.push(`%${escaped}%`, `%${escaped}%`, `%${escaped}%`);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
  const countSql = `SELECT COUNT(*) AS total FROM sources${where}`;
  const listSql = `SELECT id, name, region, source_type, access_method, access_status, listing_import, direct_bidding, commission_status, public_url, updated_at FROM sources${where} ORDER BY region ASC, name COLLATE NOCASE ASC LIMIT ? OFFSET ?`;

  try {
    const [countResult, listResult] = await Promise.all([
      env.DB.prepare(countSql).bind(...values).first(),
      env.DB.prepare(listSql).bind(...values, limit, offset).all(),
    ]);
    const total = Number(countResult?.total || 0);
    const sources = listResult?.results || [];
    return json({
      data: sources,
      pagination: {
        page: Math.floor(offset / limit) + 1,
        limit,
        offset,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: offset + sources.length < total,
        hasPreviousPage: offset > 0,
      },
      filters: { q: q || null, region: region || null, type: type || null },
      meta: { readOnly: true, source: "WORLD OF EXCHANGE D1 registry" },
    });
  } catch (error) {
    console.error("WOE sources query failed", error);
    return json({ error: "Unable to read source directory" }, 500, {
      "Cache-Control": "no-store",
    });
  }
}
