export async function onRequest(context) {
  const api = context.env.WOE_API;
  if (!api) {
    return new Response(JSON.stringify({ error: "API service binding is not configured." }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return api.fetch(context.request);
}
