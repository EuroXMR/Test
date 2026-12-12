// Measures what the AI layer of the drill-log validator adds beyond the rules:
// plants anomalies the rules can't catch (src/lib/drilllog/subtle.ts) in clean
// synthetic logs, sends each log to the live /api/validate like the page does,
// and scores Claude's extra observations against the answer key. Control logs
// with nothing planted measure how often it raises something anyway.
// Runs inside the normal per-visitor limits (stops at a 429; no bypass).
//   node scripts/measure-ai.ts [--base https://sk1.au] [--logs 4] [--controls 2] [--seed 101]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { subtleLog, scoreObservations, type SubtlePlant, type AiObservation } from "../src/lib/drilllog/subtle.ts";
import { pack } from "../src/lib/drilllog/columns.ts";

const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("base", "https://sk1.au");
const LOGS = Number(arg("logs", "4")), CONTROLS = Number(arg("controls", "2")), SEED = Number(arg("seed", "101"));
const FILE = new URL("../src/content/ai-layer-results.json", import.meta.url);

interface Obs extends AiObservation { why_it_matters?: string }
interface Stored {
  seed: number; perKind: number; rows: number; plants: SubtlePlant[]; run: string | null; at: string; ms: number;
  observations: Obs[]; notes: { hole: string; note: string }[]; summary: string; failedBatches: number;
  score: ReturnType<typeof scoreObservations>;
  /** filled in by hand: for each observation not on a plant, was it a fair point anyway? */
  manual?: { note: string; fairElsewhere?: number } | null;
}
const db: { base: string; runs: Record<string, Stored> } = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { base: BASE, runs: {} };

async function validate(records: Record<string, string>[]) {
  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/validate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...pack(records), options: {}, nocache: true, firstLine: 2 }) });
  if (res.status === 429) return { limited: true as const };
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const out = { observations: [] as Obs[], notes: [] as { hole: string; note: string }[], summary: "", run: null as string | null, failed: 0 };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let k;
    while ((k = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, k); buf = buf.slice(k + 2);
      const event = /^event: (.*)$/m.exec(chunk)?.[1];
      const data = JSON.parse(/^data: (.*)$/m.exec(chunk)?.[1] ?? "{}");
      if (event === "batch") { out.observations.push(...data.observations); out.notes.push(...data.notes); }
      else if (event === "failed") out.failed++;
      else if (event === "summary") out.summary = data.summary;
      else if (event === "done") out.run = data.run ?? null;
    }
  }
  return { limited: false as const, ...out, ms: Date.now() - t0 };
}

const jobs = [
  ...Array.from({ length: LOGS }, (_, i) => ({ seed: SEED + i, perKind: 2 })),
  ...Array.from({ length: CONTROLS }, (_, i) => ({ seed: SEED + 100 + i, perKind: 0 })),
];
for (const j of jobs) {
  const key = `${j.seed}:${j.perKind}`;
  if (db.runs[key]) { console.log(`skip ${key} (already run)`); continue; }
  const g = subtleLog({ rows: 400, seed: j.seed, perKind: j.perKind });
  const r = await validate(g.records);
  if (r.limited) { console.log("429: visitor limit reached; run again later"); break; }
  const score = scoreObservations(g.plants, r.observations);
  db.runs[key] = { seed: j.seed, perKind: j.perKind, rows: g.records.length, plants: g.plants, run: r.run, at: new Date().toISOString(), ms: r.ms,
    observations: r.observations, notes: r.notes, summary: r.summary, failedBatches: r.failed, score, manual: null };
  writeFileSync(FILE, JSON.stringify(db, null, 2) + "\n");
  console.log(`${key}: ${g.plants.length} planted, ${score.found} found, ${r.observations.length} observations (${score.elsewhere.length} elsewhere, ${score.holeWide.length} hole-wide), run ${r.run}, ${r.ms} ms`);
}

const all = Object.values(db.runs);
const planted = all.reduce((a, s) => a + s.score.total, 0), found = all.reduce((a, s) => a + s.score.found, 0);
console.log(`\nTotal: ${found}/${planted} planted anomalies found; ${all.filter((s) => s.perKind === 0).reduce((a, s) => a + s.observations.length, 0)} observations on control logs.`);
