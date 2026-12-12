// POST /api/validate — runs the rule checks server-side (never trusting the
// browser's results), then asks Claude to explain them, hole by hole, for the
// whole sheet. Progress streams back as server-sent events:
//   plan    { batches, skipped, rowsTotal, rowsPlanned, holesTotal, findings, maxBatches }
//   batch   { i, holes, rows, explanations, observations, notes }   (one per batch, as each finishes)
//   failed  { i, holes, rows, error }                              (a batch that didn't come back)
//   summary { summary }
//   done    { coverage }
// A cached review comes back as plain JSON instead. Nothing is stored except
// that cached review (keyed by a hash of the sheet); the sheet itself lives
// only in this request's memory. `nocache: true` skips the cache read (demos).
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import { normalise, validate, cleanOptions, mostlyUnreadable, InputError, type RawRow } from "../../lib/drilllog/rules";
import { unpack } from "../../lib/drilllog/columns";
import { plan, codes, reviewBatch, mergeSummary, pool, CONCURRENCY, MAX_BATCHES, type BatchResult } from "../../lib/drilllog/explain";
import { clientIp } from "../../lib/ratelimit";
import { admit, cacheGet, cachePut, cacheKey, limitsFrom, recordUsage } from "../../lib/budget";
import { json, readCapped } from "../../lib/http";
import { startRun, errorKind } from "../../lib/runlog";

export const prerender = false;

const friendly = (e: unknown) =>
  e instanceof Anthropic.RateLimitError ? "The AI service is busy."
  : e instanceof Anthropic.APIError ? "The AI call failed."
  : e instanceof Error && e.message.startsWith("The ") ? e.message
  : "The AI returned something unexpected.";

export const POST: APIRoute = async ({ request }) => {
  const body = await readCapped(request);
  if (body === null) return json(413, { error: "That file is over the 2 MB limit for this demo." });

  let records: RawRow[];
  let options;
  let nocache = false;
  let firstLine = 2;
  try {
    const parsed = JSON.parse(body) as { columns?: unknown; data?: unknown; options?: Record<string, unknown>; nocache?: unknown; firstLine?: unknown };
    const fl = Number(parsed.firstLine);
    if (Number.isInteger(fl) && fl >= 2 && fl <= 1000) firstLine = fl;
    records = unpack(parsed.columns, parsed.data);
    options = cleanOptions(parsed.options);
    nocache = parsed.nocache === true;
  } catch {
    return json(400, { error: "Couldn't read the request. Reload the page and try again." });
  }

  let result;
  try {
    result = validate(normalise(records, firstLine), options);
  } catch (e) {
    if (e instanceof InputError) return json(422, { error: e.message });
    throw e;
  }

  if (mostlyUnreadable(result)) {
    return json(422, { error: "Most rows couldn't be read, which usually means a column is mapped wrongly. Check the mapping under \"File format and settings\"; Claude's review runs once the rows read cleanly." });
  }

  if (!env.ANTHROPIC_API_KEY) {
    return json(503, { error: "The AI review isn't switched on for this deployment. The rule checks above still work." });
  }
  const apiKey = env.ANTHROPIC_API_KEY;
  const model = env.CLAUDE_MODEL || "claude-haiku-5-5";
  const run = startRun("validate", model);
  const size = { rows: result.rows.length, findings: result.issues.length };
  const key = await cacheKey("validate-v3", model, JSON.stringify({ rows: result.rows, options: result.options }));
  if (!nocache) {
    const cached = await cacheGet(env.RATE_LIMIT, key);
    if (cached) { run.end("cached", size); return json(200, { ...cached, cached: true }, { "x-run-id": run.id }); }
  }

  const p = plan(result);
  const calls = p.batches.length + (p.batches.length > 1 ? 1 : 0);
  const verdict = await admit(env.RATE_LIMIT, "validate", clientIp(request), limitsFrom(env), calls);
  if (!verdict.ok) { run.end("limited", { ...size, planned_calls: calls }); return json(429, { error: verdict.message }, { "retry-after": String(verdict.retryAfterSec), "x-run-id": run.id }); }

  const c = codes(result.rows);
  const holeRows = new Map<string, number>();
  for (const r of result.rows) holeRows.set(r.hole, (holeRows.get(r.hole) ?? 0) + 1);

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (event: string, data: unknown) =>
        ctrl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data).replace(/\s*—\s*/g, ", ")}\n\n`));
      const usage = { input_tokens: 0, output_tokens: 0 };
      const add = (u: { input_tokens: number; output_tokens: number }) => { usage.input_tokens += u.input_tokens; usage.output_tokens += u.output_tokens; };
      const rowsPlanned = p.batches.reduce((a, b) => a + b.rows.length, 0);
      send("plan", { batches: p.batches.length, skipped: p.skipped.length, rowsTotal: p.rowsTotal, rowsPlanned, holesTotal: p.holesTotal, findings: p.findings, maxBatches: MAX_BATCHES });

      const ok: BatchResult[] = [];
      const failed: { i: number; holes: string[]; rows: number; error: string }[] = [];
      const batchMs: number[] = [];
      const errors: string[] = [];
      try {
        await pool(p.batches, CONCURRENCY, (b) => { const t = run.elapsed(); return reviewBatch(apiKey, model, b, c, holeRows).then((r) => ({ ...r, ms: run.elapsed() - t })); }, (r, b) => {
          if (r instanceof Error) {
            console.error("validate batch", run.id, b.i, r.message);
            errors.push(errorKind(r));
            const f = { i: b.i, holes: b.holes, rows: b.rows.length, error: friendly(r) };
            failed.push(f); send("failed", f);
          } else {
            add(r.usage); run.call(r.usage); batchMs.push(r.ms); ok.push(r.result); send("batch", r.result);
          }
        });
        ok.sort((a, b) => a.i - b.i);

        let summary = ok[0]?.summary ?? "";
        if (ok.length > 1) {
          try { const m = await mergeSummary(apiKey, model, result, ok, c); add(m.usage); run.call(m.usage); summary = m.summary; }
          catch (e) { console.error("validate merge", run.id, e); errors.push(`merge: ${errorKind(e)}`); summary = ok.map((r) => r.summary).join(" "); }
        }
        if (summary) send("summary", { summary });

        const reviewed = ok.reduce((a, r) => a + r.rows, 0);
        const holesDone = new Set(ok.flatMap((r) => r.holes));
        const coverage = {
          rowsReviewed: reviewed, rowsTotal: p.rowsTotal,
          holesReviewed: [...holesDone].filter((h) => !failed.some((f) => f.holes.includes(h)) && !p.skipped.some((s) => s.holes.includes(h))).length,
          holesTotal: p.holesTotal,
          explained: ok.reduce((a, r) => a + r.explanations.length, 0), findings: p.findings,
          batches: p.batches.length, failedBatches: failed.length,
          skippedRows: p.skipped.reduce((a, s) => a + s.rows.length, 0) + failed.reduce((a, f) => a + f.rows, 0),
          skippedHoles: [...new Set([...p.skipped.flatMap((s) => s.holes), ...failed.flatMap((f) => f.holes)])],
          cap: MAX_BATCHES,
        };
        send("done", { coverage, run: run.id });

        // before closing: the Worker may stop once the response ends
        const writes: Promise<unknown>[] = [];
        if (usage.input_tokens) writes.push(recordUsage(env.RATE_LIMIT, usage));
        // cache only complete reviews, so a hiccup isn't replayed to the next visitor
        const complete = !failed.length && !p.skipped.length && ok.length > 0;
        if (complete) writes.push(cachePut(env.RATE_LIMIT, key, { batches: ok, summary, coverage }));
        await Promise.all(writes);
        batchMs.sort((a, b) => a - b);
        run.end(complete ? "ok" : ok.length ? "partial" : "error", {
          ...size, holes: p.holesTotal, batches: p.batches.length, failed_batches: failed.length,
          rows_reviewed: coverage.rowsReviewed, rows_not_reviewed: coverage.skippedRows,
          explained: coverage.explained, observations: ok.reduce((a, r) => a + r.observations.length, 0),
          batch_ms_p50: batchMs.length ? batchMs[Math.floor(batchMs.length / 2)] : undefined, batch_ms_max: batchMs.at(-1),
          errors: errors.length ? [...new Set(errors)] : undefined, nocache: nocache || undefined,
        });
      } catch (e) {
        run.end("error", { ...size, error: errorKind(e) });
        send("failed", { i: -1, holes: [], rows: 0, error: friendly(e) });
      }
      ctrl.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-run-id": run.id },
  });
};

export const ALL: APIRoute = () => json(405, { error: "Use POST." }, { allow: "POST" });
