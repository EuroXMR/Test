// Cost controls for the AI demos. Four layers, cheapest first:
//  1. Cache: identical requests (e.g. everyone clicking "Load sample data" or a
//     sample photo) are answered from KV and never reach the model.
//  2. Per visitor: N requests per hour per demo, and M per day across demos.
//  3. Global: at most G model calls per day for the whole site.
//  4. Hard backstop outside the code: the spend limit on the Anthropic key.
// KV is eventually consistent, so the counters are approximate under bursts;
// layer 4 is the guarantee.

export interface Limits { perHour: number; perVisitorDay: number; globalDay: number }
export type Verdict = { ok: true } | { ok: false; message: string; retryAfterSec: number };

const mem = new Map<string, string>(); // local dev without KV
const kvGet = (kv: KVNamespace | undefined, k: string) => (kv ? kv.get(k) : Promise.resolve(mem.get(k) ?? null));
// A failed write (e.g. KV's free plan allows 1,000 writes a day, account-wide)
// must not take the demos down: the answer still goes out, uncounted/uncached.
// The spend limit on the Anthropic key (layer 4) still caps the cost.
const kvPut = (kv: KVNamespace | undefined, k: string, v: string, ttl: number) =>
  kv ? kv.put(k, v, { expirationTtl: ttl }).catch((e) => console.warn("kv put failed", k, String(e))) : (mem.set(k, v), Promise.resolve());

export async function cacheKey(route: string, model: string, payload: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${route}\n${model}\n${payload}`));
  return `cache:${route}:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
export const cacheGet = async (kv: KVNamespace | undefined, key: string) => {
  const v = await kvGet(kv, key);
  return v ? JSON.parse(v) : null;
};
export const cachePut = (kv: KVNamespace | undefined, key: string, value: unknown) =>
  kvPut(kv, key, JSON.stringify(value), 60 * 60 * 24 * 30);

/** Check all three counters, then count this request against each. */
/** `weight` counts one request as several model calls against the global daily cap. */
export async function admit(kv: KVNamespace | undefined, route: string, ip: string, l: Limits, weight = 1): Promise<Verdict> {
  const now = new Date();
  const hour = now.toISOString().slice(0, 13), day = now.toISOString().slice(0, 10);
  const keys = { hour: `rl:${route}:${ip}:${hour}`, visitor: `rl:all:${ip}:${day}`, global: `rl:global:${day}` };
  const [h, v, g] = await Promise.all([kvGet(kv, keys.hour), kvGet(kv, keys.visitor), kvGet(kv, keys.global)]).then((r) => r.map((x) => Number(x ?? 0)));
  const toNextHour = (60 - now.getUTCMinutes()) * 60;
  const toMidnight = Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000);
  if (g >= l.globalDay) return { ok: false, message: "Today's AI budget for this site is used up. The rule checks still work, and the AI is back tomorrow.", retryAfterSec: toMidnight };
  if (v >= l.perVisitorDay) return { ok: false, message: "You've used today's AI requests for this site. Thanks for trying it so thoroughly!", retryAfterSec: toMidnight };
  if (h >= l.perHour) return { ok: false, message: `You've used this hour's AI requests for this demo. Try again in about ${Math.ceil(toNextHour / 60)} min.`, retryAfterSec: toNextHour };
  await Promise.all([
    kvPut(kv, keys.hour, String(h + 1), 3700),
    kvPut(kv, keys.visitor, String(v + 1), 90000),
    kvPut(kv, keys.global, String(g + weight), 90000),
  ]);
  return { ok: true };
}

/** Running daily token totals, for keeping an eye on spend (`wrangler kv key get`). */
export async function recordUsage(kv: KVNamespace | undefined, usage: { input_tokens: number; output_tokens: number }) {
  const key = `usage:${new Date().toISOString().slice(0, 10)}`;
  const cur = JSON.parse((await kvGet(kv, key)) ?? '{"calls":0,"input":0,"output":0}');
  cur.calls++; cur.input += usage.input_tokens; cur.output += usage.output_tokens;
  await kvPut(kv, key, JSON.stringify(cur), 60 * 60 * 24 * 90);
}

export function limitsFrom(env: { RATE_LIMIT_PER_HOUR?: string; DAILY_LIMIT_PER_VISITOR?: string; DAILY_LIMIT_GLOBAL?: string }): Limits {
  return {
    perHour: Number(env.RATE_LIMIT_PER_HOUR) || 10,
    perVisitorDay: Number(env.DAILY_LIMIT_PER_VISITOR) || 25,
    globalDay: Number(env.DAILY_LIMIT_GLOBAL) || 400,
  };
}
