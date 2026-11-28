// Checks the three counters and the cache in budget.ts (memory mode, no KV).
import { admit, cacheKey, cacheGet, cachePut } from "../src/lib/budget.ts";
let failed = 0;
const check = (c: boolean, m: string) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) failed++; };

const L = { perHour: 3, perVisitorDay: 5, globalDay: 8 };
const run = async (route: string, ip: string, n: number) => { const r = []; for (let i = 0; i < n; i++) r.push((await admit(undefined, route, ip, L)).ok); return r; };
check((await run("validate", "a", 4)).join() === "true,true,true,false", "per-visitor hourly limit per demo (3/h)");
check((await run("lithology", "a", 3)).join() === "true,true,false", "per-visitor daily limit across demos (5/day)");
check((await run("validate", "b", 3)).every(Boolean), "another visitor is unaffected");
const last = await admit(undefined, "lithology", "c", L);
check(last.ok === false && /budget/.test((last as { message: string }).message), "global daily limit stops everyone (8/day)");

const k1 = await cacheKey("validate", "m", "same"), k2 = await cacheKey("validate", "m", "same"), k3 = await cacheKey("validate", "m", "other");
check(k1 === k2 && k1 !== k3, "cache key is stable and input-specific");
await cachePut(undefined, k1, { review: "x" });
check((await cacheGet(undefined, k1))?.review === "x" && (await cacheGet(undefined, k3)) === null, "cache returns stored answers only");
process.exit(failed ? 1 : 0);
