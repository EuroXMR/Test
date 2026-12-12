// One structured log line per AI run (/api/validate, /api/ask, /api/lithology),
// written to the Worker's console. Workers Logs indexes JSON lines, so runs can
// be filtered by route, outcome or model in the Cloudflare dashboard, or watched
// live with `wrangler tail --format json`. Nothing is written to KV (free-plan
// write limits), and nothing about the visitor is logged: no IP, no question
// text, no file or image content. Only sizes, counts, timings and tokens.
// The short run id also goes back to the browser (x-run-id header), so a
// visitor reporting a problem can quote it.

export type Route = "validate" | "ask" | "lithology";
/** ok: complete · partial: some batches failed or were past the cap · cached: no model call · limited: rate or budget limit · refused: the model declined · error: the call failed */
export type Outcome = "ok" | "partial" | "cached" | "limited" | "refused" | "error";

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/**
 * US$ per million tokens, Anthropic list prices for the models this site uses (as of November 2026).
 * Cache reads: listed for Sonnet 5.5; assumed at 0.1× input for Haiku 5.5 (the site doesn't use caching today).
 * The logged cost is an estimate for spotting trends, not a bill: the spend limit on the API key is
 * the real backstop. Haiku 5.5 charges more above 100K input tokens per request, so cost is worked
 * out per call, not on the run's totals.
 */
export const PRICES: Record<string, { input: number; output: number; cacheRead: number; long?: { above: number; input: number; output: number } }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, long: { above: 100_000, input: 0.5, output: 2.5 } },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
};
const CACHE_WRITE = 1.25; // 5-minute cache writes cost 1.25× the input price

/** Estimated cost of one call in US$, or null for a model without a price here. */
export function callCost(model: string, u: Usage): number | null {
  const p = PRICES[model];
  if (!p) return null;
  const write = u.cache_creation_input_tokens ?? 0, read = u.cache_read_input_tokens ?? 0;
  const long = p.long && u.input_tokens + write + read > p.long.above ? p.long : null;
  const input = long?.input ?? p.input, output = long?.output ?? p.output;
  const cacheRead = long ? p.cacheRead * (long.input / p.input) : p.cacheRead;
  return (u.input_tokens * input + write * input * CACHE_WRITE + read * cacheRead + u.output_tokens * output) / 1e6;
}

export interface RunLine {
  evt: "ai_run";
  route: Route;
  run: string;
  model: string;
  outcome: Outcome;
  ms: number;
  calls: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  cost_usd: number | null;
  [extra: string]: unknown;
}

// Keys a caller must never add: they could carry what a visitor typed or uploaded.
const FORBIDDEN = new Set(["ip", "question", "answer", "text", "csv", "image", "rows_data", "content", "email"]);

export function startRun(route: Route, model: string, now: () => number = Date.now) {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const t0 = now();
  const t = { calls: 0, input: 0, output: 0, read: 0, write: 0, cost: 0 as number | null };
  let ended: RunLine | null = null;
  return {
    id,
    /** milliseconds since the run started (Workers' clock only advances across I/O, which is what matters here) */
    elapsed: () => now() - t0,
    /** add one model call's usage */
    call(u: Usage) {
      t.calls++;
      t.input += u.input_tokens; t.output += u.output_tokens;
      t.read += u.cache_read_input_tokens ?? 0; t.write += u.cache_creation_input_tokens ?? 0;
      const c = callCost(model, u);
      t.cost = t.cost === null || c === null ? null : t.cost + c;
    },
    /** write the line once; later calls return the first line unchanged */
    end(outcome: Outcome, extra: Record<string, unknown> = {}): RunLine {
      if (ended) return ended;
      const safe = Object.fromEntries(Object.entries(extra).filter(([k, v]) => !FORBIDDEN.has(k) && v !== undefined));
      ended = {
        evt: "ai_run", route, run: id, model, outcome, ms: now() - t0, calls: t.calls,
        input_tokens: t.input, output_tokens: t.output, cache_read_tokens: t.read, cache_write_tokens: t.write,
        cost_usd: t.cost === null ? null : Math.round(t.cost * 1e6) / 1e6,
        ...safe,
      };
      (outcome === "error" ? console.error : console.log)(JSON.stringify(ended));
      return ended;
    },
  };
}
export type Run = ReturnType<typeof startRun>;

/** A short, content-free description of an error for the log. */
export function errorKind(e: unknown): string {
  if (e instanceof Error && "status" in e && typeof e.status === "number") return `${e.name} ${e.status}`;
  return e instanceof Error ? `${e.name}: ${e.message.slice(0, 120)}` : "unknown";
}
