const ALLOWED_LISTING_ROUTES = new Map([
  ["/api/listings/drafts", "POST"],
  ["/api/listings/mine", "GET"],
]);

const json = (body, status, extra = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  },
});

export async function onRequest({ request, env }) {
  const incomingUrl = new URL(request.url);
  const expectedMethod = ALLOWED_LISTING_ROUTES.get(incomingUrl.pathname);
  if (!expectedMethod) return json({ error: "Endpoint nebyl nalezen." }, 404);
  if (request.method !== expectedMethod) {
    return json({ error: "Method not allowed" }, 405, { Allow: expectedMethod });
  }

  if (request.method === "POST" && request.headers.get("Origin") !== incomingUrl.origin) {
    return json({ error: "Požadavek z nedůvěryhodného původu byl odmítnut." }, 403);
  }
  if (!env?.WOE_API || typeof env.WOE_API.fetch !== "function") {
    return json({ error: "Listing service is not configured" }, 503);
  }

  const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, "https://world-exchange-api.internal");
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("Origin", upstreamUrl.origin);
  const init = { method: request.method, headers, redirect: "manual" };

  if (request.method === "POST") {
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (Number.isFinite(contentLength) && contentLength > 16384) {
      return json({ error: "Požadavek je příliš velký." }, 413);
    }
    const reader = request.body?.getReader();
    if (reader) {
      const chunks = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > 16384) {
          await reader.cancel();
          return json({ error: "Požadavek je příliš velký." }, 413);
        }
        chunks.push(value);
      }
      const body = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
      }
      init.body = body;
    } else {
      init.body = new ArrayBuffer(0);
    }
  }

  try {
    const upstream = await env.WOE_API.fetch(new Request(upstreamUrl, init));
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("Cache-Control", "no-store");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return json({ error: "Listing service is temporarily unavailable" }, 502);
  }
}
