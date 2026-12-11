// Worker entry for the embedded deploy: static files come from manifest.mjs,
// /api/* goes to the Astro handler (the demo endpoints).
import astro from "../dist/server/entry.mjs";
import { files } from "./manifest.mjs";

// CSP: everything is same-origin except Cloudflare Web Analytics. Inline
// scripts/styles are allowed because Astro inlines small ones (theme, intro).
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");
const SECURITY = {
  "content-security-policy": CSP,
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-frame-options": "DENY",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-site",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
};

function lookup(pathname) {
  if (pathname.endsWith("/")) return files[pathname + "index.html"];
  return files[pathname] ?? files[pathname + "/index.html"];
}

const MEDIA_CACHE_V = "3";

/** Large images live in KV; cache them at the edge so KV is read rarely. */
async function media(request, url, env, ctx) {
  const cache = caches.default;
  // versioned cache key: bump MEDIA_CACHE_V to drop every edge copy (e.g. after removing an image)
  const key = new Request(`${url.origin}/__media/${MEDIA_CACHE_V}${url.pathname}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  // KV first; media not yet uploaded (daily write limit) is embedded instead
  const body = (await env.MEDIA.get(url.pathname, "arrayBuffer")) ?? files[url.pathname]?.body
    ?? files[url.pathname.replace(/-lg\.webp$/, ".webp")]?.body; // large version not uploaded yet
  if (!body) return new Response("Not found", { status: 404, headers: SECURITY });
  const res = new Response(body, {
    headers: { "content-type": "image/webp", "cache-control": "public, max-age=604800", ...SECURITY },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // never serve over plain HTTP (the zone doesn't force it; the Worker does)
    if (url.protocol === "http:") { url.protocol = "https:"; return Response.redirect(url.toString(), 301); }
    if (url.hostname === "www.sk1.au") {
      url.hostname = "sk1.au";
      return Response.redirect(url.toString(), 301);
    }
    // MCP endpoint: machines POST to /mcp; people get the explainer page at /mcp/
    if (url.pathname === "/mcp" && request.method !== "GET" && request.method !== "HEAD") {
      url.pathname = "/api/mcp";
      request = new Request(url.toString(), request);
    }
    if (url.pathname.startsWith("/api/")) {
      // first line of defence for the AI endpoints: Cloudflare's rate-limit
      // binding, which works even when KV can't be written (see BUILD_LOG)
      if (request.method === "POST" && env.API_LIMIT && url.pathname !== "/api/mcp") {
        const ip = request.headers.get("cf-connecting-ip") ?? "anon";
        const { success } = await env.API_LIMIT.limit({ key: `${ip}:${url.pathname}` });
        if (!success) return new Response(JSON.stringify({ error: "Too many requests. Try again in a minute." }), { status: 429, headers: { "content-type": "application/json", "retry-after": "60", ...SECURITY } });
      }
      const res = await astro.fetch(request, env, ctx);
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
      return out;
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    if (/^\/(motion|design)\/[\w.-]+\.webp$/.test(url.pathname)) return media(request, url, env, ctx);
    // A path with a trailing-slash index page: redirect /cv → /cv/ like static hosting does.
    if (!url.pathname.endsWith("/") && !files[url.pathname] && files[url.pathname + "/index.html"]) {
      url.pathname += "/";
      return Response.redirect(url.toString(), 308);
    }
    const f = lookup(url.pathname);
    if (!f) {
      const nf = files["/404.html"];
      return new Response(nf ? nf.body : "Not found", { status: 404, headers: { "content-type": nf ? nf.type : "text/plain; charset=utf-8", "cache-control": "public, max-age=300", ...SECURITY } });
    }
    const immutable = url.pathname.startsWith("/_astro/");
    // application pages and role CVs: reachable by direct link only, never indexed
    const hidden = /^\/(cv-[\w-]+\.pdf|cv-[\w-]+\/?|anthropic\/?|community-plan\/?|for\/.*)$/.test(url.pathname);
    return new Response(request.method === "HEAD" ? null : f.body, {
      headers: {
        "content-type": f.type,
        "cache-control": immutable ? "public, max-age=31536000, immutable" : "public, max-age=300",
        ...(hidden ? { "x-robots-tag": "noindex, nofollow" } : {}),
        ...SECURITY,
      },
    });
  },
};
