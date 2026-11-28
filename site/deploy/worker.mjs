// Worker entry for the embedded deploy: static files come from manifest.mjs,
// /api/* goes to the Astro handler (the demo endpoints).
import astro from "../dist/server/entry.mjs";
import { files } from "./manifest.mjs";

const SECURITY = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

function lookup(pathname) {
  if (pathname.endsWith("/")) return files[pathname + "index.html"];
  return files[pathname] ?? files[pathname + "/index.html"];
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === "www.sk1.au") {
      url.hostname = "sk1.au";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname.startsWith("/api/")) {
      const res = await astro.fetch(request, env, ctx);
      const out = new Response(res.body, res);
      for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
      return out;
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    // A path with a trailing-slash index page: redirect /cv → /cv/ like static hosting does.
    if (!url.pathname.endsWith("/") && !files[url.pathname] && files[url.pathname + "/index.html"]) {
      url.pathname += "/";
      return Response.redirect(url.toString(), 308);
    }
    const f = lookup(url.pathname);
    if (!f) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", ...SECURITY } });
    const immutable = url.pathname.startsWith("/_astro/");
    return new Response(request.method === "HEAD" ? null : f.body, {
      headers: {
        "content-type": f.type,
        "cache-control": immutable ? "public, max-age=31536000, immutable" : "public, max-age=300",
        ...SECURITY,
      },
    });
  },
};
