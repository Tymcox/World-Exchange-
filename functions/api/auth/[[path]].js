const ALLOWED_AUTH_PATHS = new Set([
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/verify-email",
  "/api/auth/set-password",
  "/api/auth/resend-verification"
]);

export async function onRequest({ request, env }) {
  const incomingUrl = new URL(request.url);
  const targetPath = incomingUrl.pathname;

  if (!ALLOWED_AUTH_PATHS.has(targetPath)) {
    return new Response(JSON.stringify({ error: "Endpoint nebyl nalezen." }), {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
    });
  }

  if (!["GET", "POST"].includes(request.method)) {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8", "Allow": "GET, POST", "Cache-Control": "no-store" }
    });
  }

  // This proxy is browser-facing. Require an exact same-origin marker for
  // every state-changing request, including requests with no Origin header.
  const incomingOrigin = request.headers.get("Origin");
  if (request.method === "POST" && incomingOrigin !== incomingUrl.origin) {
    return new Response(JSON.stringify({ error: "Požadavek z nedůvěryhodného původu byl odmítnut." }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
    });
  }

  const upstreamUrl = new URL(targetPath + incomingUrl.search, "https://world-exchange-api.internal");
  const headers = new Headers(request.headers);
  headers.delete("host");
  // The Worker validates Origin against its own origin. This function has
  // already validated the browser Origin against the Pages site's origin.
  headers.set("Origin", upstreamUrl.origin);

  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };
  if (request.method !== "GET") {
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (Number.isFinite(contentLength) && contentLength > 16384) {
      return new Response(JSON.stringify({ error: "Požadavek je příliš velký." }), {
        status: 413,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
      });
    }

    // Enforce the limit while reading, not only from Content-Length: streamed
    // requests may omit that header or provide an untrustworthy value.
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
          return new Response(JSON.stringify({ error: "Požadavek je příliš velký." }), {
            status: 413,
            headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
          });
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
    if (!env?.WOE_API || typeof env.WOE_API.fetch !== "function") {
      return new Response(JSON.stringify({ error: "Přihlašovací služba není nakonfigurována." }), {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    const upstreamResponse = await env.WOE_API.fetch(new Request(upstreamUrl, init));
    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set("Cache-Control", "no-store");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders
    });
  } catch {
    return new Response(JSON.stringify({ error: "Přihlašovací služba je dočasně nedostupná." }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}
