/**
 * WORLD OF EXCHANGE Pages gateway.
 * Same-origin /api requests are forwarded to the existing Worker service binding.
 * All other requests are served by Pages static assets.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      if (!env.WOE_API) {
        return new Response(JSON.stringify({ error: "API service binding WOE_API is not configured." }), {
          status: 503,
          headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
      return env.WOE_API.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
