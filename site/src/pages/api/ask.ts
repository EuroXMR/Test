// POST /api/ask — { question } → a short answer from the site's own content,
// streamed as server-sent events: "delta" events with text as Claude writes it,
// then one "done" event with the full answer, the sections it came from and two
// follow-up questions. A cached answer comes back as plain JSON instead.
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import { askStream, parseAnswer, MAX_QUESTION, KNOWLEDGE, TRAILER } from "../../lib/ask";
import { clientIp } from "../../lib/ratelimit";
import { admit, cacheGet, cachePut, cacheKey, limitsFrom, recordUsage } from "../../lib/budget";
import { json, readCapped } from "../../lib/http";
import { startRun, errorKind } from "../../lib/runlog";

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
  const key = await cacheKey("ask-v5", model, `${KNOWLEDGE}\n${question.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "")}`);
  // logged: the question's length, never its text
  const run = startRun("ask", model);
  const cached = await cacheGet(env.RATE_LIMIT, key);
  if (cached) { run.end("cached", { question_chars: question.length }); return json(200, { ...cached, cached: true }, { "x-run-id": run.id }); }

  const verdict = await admit(env.RATE_LIMIT, "ask", clientIp(request), limitsFrom(env));
  if (!verdict.ok) { run.end("limited", { question_chars: question.length }); return json(429, { error: verdict.message }, { "retry-after": String(verdict.retryAfterSec), "x-run-id": run.id }); }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (event: string, data: unknown) => ctrl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      let full = "", sent = 0;
      let ttft: number | undefined;
      try {
        const s = askStream(env.ANTHROPIC_API_KEY!, model, question);
        for await (const ev of s) {
          if (ev.type !== "content_block_delta" || ev.delta.type !== "text_delta") continue;
          ttft ??= run.elapsed();
          full += ev.delta.text;
          // never show the trailer: stop at "§§", and hold back a trailing "§" until we know
          const cut = full.indexOf(TRAILER);
          const end = cut >= 0 ? cut : full.length - (full.endsWith(TRAILER[0]) ? 1 : 0);
          if (end > sent) { send("delta", { t: full.slice(sent, end) }); sent = end; }
        }
        const final = await s.finalMessage();
        run.call(final.usage);
        if (final.stop_reason === "refusal") throw new Error("refusal");
        const answer = parseAnswer(full);
        send("done", { answer, run: run.id });
        await Promise.all([cachePut(env.RATE_LIMIT, key, { answer }), recordUsage(env.RATE_LIMIT, final.usage)]);
        // found = whether the site's content held the answer: a rising "false" rate points at gaps in the content
        run.end("ok", { question_chars: question.length, answer_chars: answer.answer.length, found: answer.found, sections: answer.sections, ttft_ms: ttft });
      } catch (e) {
        const refused = e instanceof Error && e.message === "refusal";
        run.end(refused ? "refused" : "error", { question_chars: question.length, ttft_ms: ttft, error: refused ? undefined : errorKind(e) });
        send("error", { error: e instanceof Anthropic.RateLimitError ? "Busy right now. Try again in a minute." : "Couldn't answer that one. Try rephrasing." });
      }
      ctrl.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-run-id": run.id },
  });
};

export const ALL: APIRoute = () => json(405, { error: "Use POST." }, { allow: "POST" });
