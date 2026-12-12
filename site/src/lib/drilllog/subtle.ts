// Anomalies the rules can't catch, planted on a clean synthetic log, to measure
// what the AI layer adds beyond the rules (published on /evals). Each one is
// odd to a person reading the sheet but breaks no rule: the test
// (scripts/test-subtle.ts) checks the rule engine stays silent on every one.
//   recovery_dip:   one interval's recovery well under the rest of its hole,
//                   but above the 70 % floor and inside 3 SD of the hole mean
//   recovery_stuck: the same recovery typed down 8 rows in a row (copy-down)
//   sliver:         a 0.15 m sample followed by a 1.85 m one in a hole of 1 m
//                   runs: depths still join, intervals still add up
//   std_depths:     a standard carrying the depths of the sample before it
//                   (standards have no depth; a copied row is the usual cause)
import { generate } from "./generate.ts";
import type { RawRow } from "./rules.ts";

export type SubtleKind = "recovery_dip" | "recovery_stuck" | "sliver" | "std_depths";
export const SUBTLE_KINDS: SubtleKind[] = ["recovery_dip", "recovery_stuck", "sliver", "std_depths"];
export const SUBTLE_LABELS: Record<SubtleKind, string> = {
  recovery_dip: "Recovery low for its hole, above every threshold",
  recovery_stuck: "Same recovery typed down 8 rows",
  sliver: "0.15 m sample next to a 1.85 m one",
  std_depths: "Standard carrying a sample's depths",
};

export interface SubtlePlant { kind: SubtleKind; hole: string; /** file lines (header = 1) the anomaly spans */ lines: [number, number] }
export interface SubtleLog { records: RawRow[]; plants: SubtlePlant[] }

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One clean log with `perKind` anomalies of each kind (0 = a clean control log). */
export function subtleLog(opts: { rows?: number; seed?: number; perKind?: number } = {}): SubtleLog {
  const seed = opts.seed ?? 21;
  const records = generate({ rows: opts.rows ?? 400, seed, errorsPer30m: 0 }).records.map((r) => ({ ...r }));
  const rnd = mulberry32(seed * 7919 + 1);
  const perKind = Math.max(0, opts.perKind ?? 1);
  const plants: SubtlePlant[] = [];
  const taken = new Set<number>();
  const free = (a: number, b: number) => { for (let i = a - 3; i <= b + 3; i++) if (taken.has(i)) return false; return true; };
  const take = (a: number, b: number) => { for (let i = a; i <= b; i++) taken.add(i); };
  const isPrim = (i: number) => records[i]?.sample_type === "PRIMARY";
  const sameHole = (a: number, b: number) => records[a]?.hole_id === records[b]?.hole_id;
  const len = (i: number) => Number(records[i].to_m) - Number(records[i].from_m);
  // a run of n primaries in one hole, of 1 m each, away from the hole's ends and from other plants
  const runAt = (i: number, n: number) => {
    for (let k = i; k < i + n; k++) if (!isPrim(k) || !sameHole(i, k) || Math.abs(len(k) - 1) > 1e-9) return false;
    return sameHole(i - 2, i) && sameHole(i, i + n + 1) && free(i, i + n - 1);
  };
  const pickRun = (n: number) => {
    const c: number[] = [];
    for (let i = 2; i < records.length - n - 2; i++) if (runAt(i, n)) c.push(i);
    return c.length ? c[Math.floor(rnd() * c.length)] : -1;
  };
  const holeRecs = (i: number) => records.filter((r) => r.hole_id === records[i].hole_id && r.sample_type === "PRIMARY").map((r) => Number(r.recovery_pct));
  const fmt = (n: number) => n.toFixed(2);

  for (let round = 0; round < perKind; round++) {
    for (const kind of SUBTLE_KINDS) {
      let a = -1, b = -1;
      if (kind === "recovery_dip") {
        a = b = pickRun(1);
        if (a < 0) continue;
        const recs = holeRecs(a), mean = recs.reduce((s, x) => s + x, 0) / recs.length;
        const sd = Math.sqrt(recs.reduce((s, x) => s + (x - mean) ** 2, 0) / recs.length);
        // under every other value in the hole, but above 70 % and inside 3 SD
        const v = Math.max(71, Math.ceil(mean - 2.6 * sd), Math.min(...recs) - 6);
        if (v >= Math.min(...recs) || v < mean - 3 * sd) continue;
        records[a].recovery_pct = String(v);
      } else if (kind === "recovery_stuck") {
        a = pickRun(8);
        if (a < 0) continue;
        b = a + 7;
        const v = String(91 + Math.floor(rnd() * 8));
        for (let k = a; k <= b; k++) records[k].recovery_pct = v;
      } else if (kind === "sliver") {
        a = pickRun(2);
        if (a < 0) continue;
        b = a + 1;
        const from = Number(records[a].from_m);
        records[a].to_m = fmt(from + 0.15); records[a].interval_m = "0.15";
        records[b].from_m = fmt(from + 0.15); records[b].interval_m = "1.85";
      } else {
        // a standard straight after a primary of the same hole
        const c: number[] = [];
        for (let i = 2; i < records.length - 2; i++) if (records[i].sample_type === "STANDARD" && isPrim(i - 1) && sameHole(i - 1, i) && free(i - 1, i)) c.push(i);
        if (!c.length) continue;
        a = b = c[Math.floor(rnd() * c.length)];
        const p = records[a - 1];
        records[a].from_m = p.from_m; records[a].to_m = p.to_m; records[a].interval_m = p.interval_m;
      }
      take(a, b);
      plants.push({ kind, hole: records[a].hole_id, lines: [a + 2, b + 2] });
    }
  }
  plants.sort((x, y) => x.lines[0] - y.lines[0]);
  return { records, plants };
}

export interface AiObservation { line: number | null; observation: string; confidence: string }

/** An observation counts for a plant if its line falls on (or one row either side of) the plant. */
export function scoreObservations(plants: SubtlePlant[], obs: AiObservation[]) {
  const hits = plants.map((p) => obs.filter((o) => o.line !== null && o.line >= p.lines[0] - 1 && o.line <= p.lines[1] + 1));
  const used = new Set(hits.flat());
  const withLine = obs.filter((o) => o.line !== null);
  return {
    plants: plants.map((p, i) => ({ ...p, found: hits[i].length > 0, by: hits[i] })),
    found: hits.filter((h) => h.length).length,
    total: plants.length,
    observations: obs.length,
    onTarget: used.size,
    elsewhere: withLine.filter((o) => !used.has(o)),
    holeWide: obs.filter((o) => o.line === null),
  };
}
