// POST /api/ask — { question } → a short answer from the site's own content.
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import { ask, MAX_QUESTION, KNOWLEDGE } from "../../lib/ask";
import { clientIp } from "../../lib/ratelimit";
import { admit, cacheGet, cachePut, cacheKey, limitsFrom, recordUsage } from "../../lib/budget";
import { json, readCapped } from "../../lib/http";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const body = await readCapped(request);
  if (body === null) return json(413, { error: "That question is too long." });
  let question: string;
  try {
    question = String((JSON.parse(body) as { question?: unknown }).question ?? "").replace(/\s+/g, " ").trim();
  } catch {
    return json(400, { error: "Couldn't read the question. Try again." });
  }
  if (question.length < 3) return json(400, { error: "Ask a question about Santiago or his work." });
  if (question.length > MAX_QUESTION) return json(400, { error: `Keep it under ${MAX_QUESTION} characters.` });

  if (!env.ANTHROPIC_API_KEY) return json(503, { error: "The question box isn't switched on yet." });
  const model = env.CLAUDE_MODEL || "claude-haiku-5-5";
  // Same question (ignoring case and punctuation) → cached answer, no model call.
  // The site's content is part of the key: edit the content and old answers stop matching.
  const key = await cacheKey("ask-v4", model, `${KNOWLEDGE}\n${question.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "")}`);
  const cached = await cacheGet(env.RATE_LIMIT, key);
  if (cached) return json(200, { ...cached, cached: true });

  const verdict = await admit(env.RATE_LIMIT, "ask", clientIp(request), limitsFrom(env));
  if (!verdict.ok) return json(429, { error: verdict.message }, { "retry-after": String(verdict.retryAfterSec) });

  try {
    const { answer, usage } = await ask(env.ANTHROPIC_API_KEY, model, question);
    await Promise.all([cachePut(env.RATE_LIMIT, key, { answer }), recordUsage(env.RATE_LIMIT, usage)]);
    return json(200, { answer });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json(503, { error: "Busy right now. Try again in a minute." });
    console.error("ask", e);
    return json(502, { error: "Couldn't answer that one. Try rephrasing." });
  }
};

export const ALL: APIRoute = () => json(405, { error: "Use POST." }, { allow: "POST" });
