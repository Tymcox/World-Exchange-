const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  },
});

function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

function validAddress(value) {
  return typeof value === "string"
    && value.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validSender(value) {
  if (typeof value !== "string" || value.length > 254 || /[\r\n]/.test(value)) return false;
  const match = value.match(/<([^<>]+)>$/);
  return validAddress(match ? match[1] : value);
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/send") {
      return json({ error: "Not found" }, 404);
    }
    const authorization = request.headers.get("Authorization") || "";
    const suppliedToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!env.EMAIL_DELIVERY_TOKEN || !safeEqual(suppliedToken, env.EMAIL_DELIVERY_TOKEN)) {
      return json({ error: "Unauthorized" }, 401);
    }
    if (!env.RESEND_API_KEY || !validSender(env.EMAIL_FROM)) {
      return json({ error: "Email delivery is not configured" }, 503);
    }

    let body;
    try {
      const reader = request.body?.getReader();
      const chunks = [];
      let totalBytes = 0;
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.byteLength;
          if (totalBytes > 16384) {
            await reader.cancel();
            return json({ error: "Message too large" }, 413);
          }
          chunks.push(value);
        }
      }
      const rawBytes = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        rawBytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBytes));
    } catch {
      return json({ error: "Invalid request" }, 400);
    }

    if (
      !validAddress(body?.to)
      || typeof body?.subject !== "string"
      || !body.subject.trim()
      || body.subject.length > 200
      || /[\r\n]/.test(body.subject)
      || typeof body?.text !== "string"
      || body.text.length > 10000
      || typeof body?.html !== "string"
      || body.html.length > 10000
    ) {
      return json({ error: "Invalid message" }, 400);
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [body.to],
          subject: body.subject,
          text: body.text,
          html: body.html,
        }),
      });

      if (!response.ok) {
        // Provider response bodies are deliberately not returned or logged.
        return json({ error: "Email provider rejected the message" }, 502);
      }
      return json({ accepted: true }, 202);
    } catch {
      return json({ error: "Email provider is unavailable" }, 502);
    }
  },
};
