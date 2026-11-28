// POST /api/validate — runs the rule checks server-side (never trusting the
// browser's results), then asks Claude to explain them. Nothing is stored:
// the sheet lives only in this request's memory.
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import { normalise, validate, InputError, type RawRow } from "../../lib/drilllog/rules";
import { explain } from "../../lib/drilllog/explain";
import { clientIp } from "../../lib/ratelimit";
import { admit, cacheGet, cachePut, cacheKey, limitsFrom, recordUsage } from "../../lib/budget";
import { json, readCapped } from "../../lib/http";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const body = await readCapped(request);
  if (body === null) return json(413, { error: "That file is over the 2 MB limit for this demo." });

  let records: RawRow[];
  let standardEvery: number | undefined;
  try {
    const parsed = JSON.parse(body) as { rows?: unknown; standardEvery?: unknown };
    if (!Array.isArray(parsed.rows)) throw new Error();
    records = parsed.rows as RawRow[];
    const se = Number(parsed.standardEvery);
    if (Number.isInteger(se) && se >= 2 && se <= 100) standardEvery = se;
  } catch {
    return json(400, { error: "Couldn't read the request. Reload the page and try again." });
  }

  let result;
  try {
    result = validate(normalise(records), standardEvery);
  } catch (e) {
    if (e instanceof InputError) return json(422, { error: e.message });
    throw e;
  }

  if (!env.ANTHROPIC_API_KEY) {
    return json(503, { error: "The AI review isn't switched on for this deployment. The rule checks above still work." });
  }

  const model = env.CLAUDE_MODEL || "claude-haiku-5-5";
  const key = await cacheKey("validate", model, JSON.stringify({ rows: result.rows, standardEvery: result.standardEvery }));
  const cached = await cacheGet(env.RATE_LIMIT, key);
  if (cached) return json(200, { ...cached, cached: true });

  const verdict = await admit(env.RATE_LIMIT, "validate", clientIp(request), limitsFrom(env));
  if (!verdict.ok) return json(429, { error: verdict.message }, { "retry-after": String(verdict.retryAfterSec) });

  try {
    const { review, truncated, usage } = await explain(env.ANTHROPIC_API_KEY, model, result);
    await Promise.all([cachePut(env.RATE_LIMIT, key, { review, truncated }), recordUsage(env.RATE_LIMIT, usage)]);
    return json(200, { review, truncated });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json(503, { error: "The AI service is busy. Try again in a minute." });
    if (e instanceof Anthropic.APIError) {
      console.error("anthropic", e.status, e.message);
      return json(502, { error: "The AI review failed this time. The rule checks above are unaffected." });
    }
    console.error("review", e);
    return json(502, { error: e instanceof Error && e.message.startsWith("The ") ? e.message : "The AI review returned something unexpected. Try again." });
  }
};

export const ALL: APIRoute = () => json(405, { error: "Use POST." }, { allow: "POST" });
