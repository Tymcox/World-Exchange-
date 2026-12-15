const AUTH_UPSTREAM = "https://world-exchange-api-test.safry-jan1986.workers.dev";

const ALLOWED_AUTH_PATHS = new Set([
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me"
]);

function jsonError(message, status, extraHeaders = {}) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

export async function onRequest({ request }) {
  const incomingUrl = new URL(request.url);
  const targetPath = incomingUrl.pathname;

  if (!ALLOWED_AUTH_PATHS.has(targetPath)) {
    return jsonError("Endpoint nebyl nalezen.", 404);
  }

  if (!["GET", "POST"].includes(request.method)) {
    return jsonError("Method not allowed", 405, { Allow: "GET, POST" });
  }

  // Every browser-facing state-changing request must carry the exact Pages origin.
  // Missing Origin is rejected as well: accepting it would reopen the CSRF gap.
  const incomingOrigin = request.headers.get("Origin");
  if (request.method === "POST" && incomingOrigin !== incomingUrl.origin) {
    return jsonError("Požadavek z nedůvěryhodného původu byl odmítnut.", 403);
  }

  const upstreamUrl = new URL(targetPath + incomingUrl.search, AUTH_UPSTREAM);
  const headers = new Headers(request.headers);
  headers.delete("host");
  // The Worker validates Origin against its own origin. This function has
  // already validated the browser Origin against the Pages site's origin.
  headers.set("Origin", new URL(AUTH_UPSTREAM).origin);

  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };
  if (request.method !== "GET") init.body = request.body;

  try {
    const upstreamResponse = await fetch(new Request(upstreamUrl, init));
    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set("Cache-Control", "no-store");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders
    });
  } catch {
    return jsonError("Přihlašovací služba je dočasně nedostupná.", 502);
  }
}
