const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  },
});

export async function onRequest({ request, env }) {
  if (request.method !== "GET") {
    return json({ error: "Method not allowed" }, 405, { Allow: "GET" });
  }
  if (!env?.WOE_API || typeof env.WOE_API.fetch !== "function") {
    return json({ error: "Health service is not configured" }, 503);
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL("/api/health" + incomingUrl.search, "https://world-exchange-api.internal");
  const headers = new Headers(request.headers);
  headers.delete("host");

  try {
    const upstream = await env.WOE_API.fetch(new Request(upstreamUrl, {
      method: "GET",
      headers,
      redirect: "manual",
    }));
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("Cache-Control", "no-store");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return json({ error: "Health service is temporarily unavailable" }, 502);
  }
}
