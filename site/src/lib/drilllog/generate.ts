// Seeded generator of synthetic grade-control logs, with a ground-truth list
// of planted errors. Used by the tests and by the demo's "large sample" button.
// Everything is made up: fake hole IDs, fake tickets, random recoveries.
import type { IssueCode, RawRow } from "./rules.ts";

export type PlantKind = "gap" | "overlap" | "interval_mismatch" | "depth_typo" | "duplicate_id" | "low_recovery" | "reversed" | "past_eoh";
export const PLANT_KINDS: PlantKind[] = ["gap", "overlap", "interval_mismatch", "depth_typo", "duplicate_id", "low_recovery", "reversed", "past_eoh"];
/** The rule finding each planted error must produce, at the planted line. */
export const EXPECT: Record<PlantKind, IssueCode[]> = {
  gap: ["gap"], overlap: ["overlap"], interval_mismatch: ["interval_mismatch"], depth_typo: ["interval_mismatch"],
  duplicate_id: ["duplicate_id"], low_recovery: ["low_recovery"], reversed: ["to_before_from"], past_eoh: ["deeper_than_eoh"],
};

export interface Planted { line: number; hole: string; kind: PlantKind; expect: IssueCode[] }
export interface Generated { records: RawRow[]; planted: Planted[]; metres: number; holes: number }

export interface GenOptions {
  rows?: number;            // approximate target row count (100–10,000)
  seed?: number;
  errorsPer30m?: number;    // mean planted errors per 30 m drilled; 0 = clean log
  standardEvery?: number;   // primaries between standards
  duplicateEvery?: number;  // primaries between field duplicates
}

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function poisson(lambda: number, rnd: () => number) {
  // Knuth for small λ; normal approximation for large
  if (lambda > 50) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd())));
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > L);
  return k - 1;
}

interface P { hole: string; from: number; to: number; interval: number; id: string; type: string; rec: string; eoh: string }

export function generate(opts: GenOptions = {}): Generated {
  const target = Math.min(9990, Math.max(50, opts.rows ?? 1000));
  const rnd = mulberry32(opts.seed ?? 7);
  const stdEvery = opts.standardEvery ?? 20, dupEvery = opts.duplicateEvery ?? 25;
  const rate = opts.errorsPer30m ?? 1;
  const f = (n: number) => n.toFixed(2).replace(/0$/, "");

  // 1. Holes and their primary intervals (36–120 m, 1 m runs, some 0.5 m).
  const rows: P[] = [];
  const holeOf: { name: string; start: number; end: number; prims: number[] }[] = [];
  let ticket = 41000 + Math.floor(rnd() * 1000);
  let h = 0;
  while (rows.length < target) {
    h++;
    const name = `SYN-${String(h).padStart(3, "0")}`;
    const depth = 36 + Math.floor(rnd() * 85);
    const start = rows.length, prims: number[] = [];
    let d = 0, nP = 0;
    while (d < depth - 1e-9 && rows.length < target) {
      const len = rnd() < 0.1 && depth - d >= 0.5 ? 0.5 : Math.min(1, depth - d);
      const rec = String(88 + Math.floor(rnd() * 13)); // 88–100: clean logs raise no recovery flags
      prims.push(rows.length);
      rows.push({ hole: name, from: d, to: d + len, interval: len, id: `SMP-${ticket++}`, type: "PRIMARY", rec, eoh: "" });
      nP++;
      if (nP % dupEvery === 0) rows.push({ hole: name, from: d, to: d + len, interval: len, id: `SMP-${ticket++}`, type: "DUPLICATE", rec, eoh: "" });
      if (nP % stdEvery === 0) rows.push({ hole: name, from: NaN, to: NaN, interval: NaN, id: `SMP-${ticket++}`, type: "STANDARD", rec: "", eoh: "" });
      d += len;
    }
    for (let i = start; i < rows.length; i++) rows[i].eoh = f(d);
    holeOf.push({ name, start, end: rows.length, prims });
    if (rows.length >= target) break;
  }
  const metres = holeOf.reduce((a, x) => a + Number(rows[x.start].eoh), 0);

  // 2. Plant errors on distinct primaries, never adjacent, never a hole's first or last primary.
  const n = rate > 0 ? poisson((metres / 30) * rate, rnd) : 0;
  const candidates = holeOf.flatMap((x) => x.prims.slice(1, -1).map((ri) => ({ ri, hole: x })));
  const taken = new Set<number>(), eohHoles = new Set<string>(), typoHoles = new Set<string>();
  const planted: { ri: number; hole: typeof holeOf[number]; kind: PlantKind }[] = [];
  for (let tries = 0; planted.length < n && tries < n * 20 && candidates.length; tries++) {
    const c = candidates[Math.floor(rnd() * candidates.length)];
    if ([-3, -2, -1, 0, 1, 2, 3].some((k) => taken.has(c.ri + k))) continue;
    let kind = PLANT_KINDS[Math.floor(rnd() * PLANT_KINDS.length)];
    // one EOH error per hole, and keep depth typos out of those holes so the deepest row is predictable
    if (kind === "past_eoh" && (eohHoles.has(c.hole.name) || typoHoles.has(c.hole.name))) continue;
    if (kind === "depth_typo" && eohHoles.has(c.hole.name)) continue;
    if (kind === "past_eoh") eohHoles.add(c.hole.name);
    if (kind === "depth_typo") typoHoles.add(c.hole.name);
    taken.add(c.ri);
    planted.push({ ri: c.ri, hole: c.hole, kind });
  }

  const shiftHole = (x: typeof holeOf[number], fromRi: number, by: number) => {
    for (let i = fromRi; i < x.end; i++) if (rows[i].type !== "STANDARD") { rows[i].from += by; rows[i].to += by; }
  };
  // geometry first (gaps shift the rest of the hole down)
  for (const p of planted) {
    const r = rows[p.ri];
    if (p.kind === "gap") shiftHole(p.hole, p.ri, [0.5, 1, 2][Math.floor(rnd() * 3)]);
    if (p.kind === "overlap") { const o = 0.5; r.from -= o; r.interval += o; }
  }
  for (const x of holeOf) { // EOH follows the (shifted) last depth
    const last = rows[x.prims[x.prims.length - 1]];
    for (let i = x.start; i < x.end; i++) rows[i].eoh = f(last.to);
  }
  for (const p of planted) {
    const r = rows[p.ri];
    switch (p.kind) {
      case "interval_mismatch": r.interval = r.interval + (rnd() < 0.5 ? 0.4 : 0.6); break;
      case "depth_typo": r.to += 10; break; // wrong decade; interval_m keeps the true length
      case "reversed": [r.from, r.to] = [r.to, r.from]; break;
      case "duplicate_id": { // copy the ticket of an earlier row that isn't itself planted
        let src = Math.floor(rnd() * p.ri);
        while (taken.has(src) && src > 0) src--;
        r.id = rows[src].id;
        break;
      }
      case "low_recovery": r.rec = String(30 + Math.floor(rnd() * 35)); break;
      case "past_eoh": {
        const stated = Number(rows[p.hole.start].eoh) - (1 + Math.floor(rnd() * 4));
        for (let i = p.hole.start; i < p.hole.end; i++) rows[i].eoh = f(stated);
        break;
      }
    }
  }

  const records: RawRow[] = rows.map((r) => ({
    hole_id: r.hole,
    from_m: Number.isNaN(r.from) ? "" : f(r.from),
    to_m: Number.isNaN(r.to) ? "" : f(r.to),
    interval_m: Number.isNaN(r.interval) ? "" : f(r.interval),
    sample_id: r.id, sample_type: r.type, recovery_pct: r.rec, eoh_m: r.eoh,
  }));
  // Ground truth. For an EOH error the rule reports the deepest primary of the hole.
  const out: Planted[] = planted.map((p) => {
    let ri = p.ri;
    if (p.kind === "past_eoh") {
      ri = p.hole.prims.reduce((a, i) => (Math.max(rows[i].from, rows[i].to) > Math.max(rows[a].from, rows[a].to) ? i : a), p.hole.prims[0]);
    }
    return { line: ri + 2, hole: p.hole.name, kind: p.kind, expect: EXPECT[p.kind] };
  }).sort((a, b) => a.line - b.line);
  return { records, planted: out, metres, holes: holeOf.length };
}
