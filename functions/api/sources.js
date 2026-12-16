const json = (body, status = 200, extraHeaders = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  },
});

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (!["GET", "OPTIONS"].includes(request.method)) {
    return json({ error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });
  }
  if (!env?.WOE_API || typeof env.WOE_API.fetch !== "function") {
    return json({ error: "Source directory is not configured" }, 503);
  }

  // Route through the Pages environment's WOE_API service binding. Preview
  // and production can therefore target different Workers without hardcoded
  // test hostnames in browser code.
  const upstreamUrl = new URL(url.pathname + url.search, "https://world-exchange-api.internal");
  const headers = new Headers(request.headers);
  headers.delete("host");
  const init = { method: request.method, headers, redirect: "manual" };

  try {
    const response = await env.WOE_API.fetch(new Request(upstreamUrl, init));
    const responseHeaders = new Headers(response.headers);
    responseHeaders.set("Cache-Control", "no-store");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch {
    return json({ error: "Source directory is temporarily unavailable" }, 502);
  }
}
