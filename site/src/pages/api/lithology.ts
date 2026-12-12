// POST /api/lithology — { image: base64, mediaType } → Claude's reading of a
// core photo. The image only exists in this request's memory; nothing is stored.
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import { readCore, ALLOWED_TYPES, type ImageType } from "../../lib/lithology";
import { clientIp } from "../../lib/ratelimit";
import { admit, cacheGet, cachePut, cacheKey, limitsFrom, recordUsage } from "../../lib/budget";
import { json, readCapped, MAX_BODY_BYTES } from "../../lib/http";
import { startRun, errorKind } from "../../lib/runlog";

export const prerender = false;

/** Check the bytes really are the image type claimed, not just the label. */
function sniff(b64: string): ImageType | null {
  let head: string;
  try { head = atob(b64.slice(0, 24)); } catch { return null; }
  const c = (i: number) => head.charCodeAt(i);
  if (c(0) === 0xff && c(1) === 0xd8 && c(2) === 0xff) return "image/jpeg";
  if (head.startsWith("\x89PNG")) return "image/png";
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

export const POST: APIRoute = async ({ request }) => {
  const body = await readCapped(request);
  if (body === null) return json(413, { error: "That image is over the 2 MB limit for this demo." });

  let image: string, mediaType: string;
  try {
    ({ image, mediaType } = JSON.parse(body) as { image: string; mediaType: string });
    if (typeof image !== "string" || typeof mediaType !== "string") throw new Error();
  } catch {
    return json(400, { error: "Couldn't read the request. Reload the page and try again." });
  }
  if (!(ALLOWED_TYPES as readonly string[]).includes(mediaType) || sniff(image) !== mediaType) {
    return json(415, { error: "Please use a JPEG, PNG or WebP photo." });
  }
  if ((image.length * 3) / 4 > MAX_BODY_BYTES) return json(413, { error: "That image is over the 2 MB limit for this demo." });

  if (!env.ANTHROPIC_API_KEY) {
    return json(503, { error: "The AI reading isn't switched on for this deployment yet." });
  }
  const model = env.LITHOLOGY_MODEL || "claude-sonnet-5-5";
  const key = await cacheKey("lithology-v2", model, image); // v2: adds alteration
  // logged: the image's size and type, never the image
  const run = startRun("lithology", model);
  const shape = { image_kb: Math.round((image.length * 3) / 4 / 1024), media_type: mediaType };
  const h = { "x-run-id": run.id };
  const cached = await cacheGet(env.RATE_LIMIT, key);
  if (cached) { run.end("cached", shape); return json(200, { ...cached, cached: true }, h); }

  const verdict = await admit(env.RATE_LIMIT, "lithology", clientIp(request), limitsFrom(env));
  if (!verdict.ok) { run.end("limited", shape); return json(429, { error: verdict.message }, { "retry-after": String(verdict.retryAfterSec), ...h }); }

  try {
    const { reading, usage } = await readCore(env.ANTHROPIC_API_KEY, model, image, mediaType as ImageType);
    run.call(usage);
    await Promise.all([cachePut(env.RATE_LIMIT, key, { reading }), recordUsage(env.RATE_LIMIT, usage)]);
    run.end("ok", { ...shape, confidence: reading.confidence });
    return json(200, { reading }, h);
  } catch (e) {
    const refused = e instanceof Error && e.message === "The model declined this request.";
    run.end(refused ? "refused" : "error", { ...shape, error: refused ? undefined : errorKind(e) });
    if (e instanceof Anthropic.RateLimitError) return json(503, { error: "The AI service is busy. Try again in a minute." }, h);
    if (e instanceof Anthropic.APIError) return json(502, { error: "The reading failed this time. Try again." }, h);
    return json(502, { error: e instanceof Error && e.message.startsWith("The ") ? e.message : "The reading came back in an unexpected shape. Try again." }, h);
  }
};

export const ALL: APIRoute = () => json(405, { error: "Use POST." }, { allow: "POST" });
