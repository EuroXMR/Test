// Seeded generator of synthetic lab results with QA/QC samples, plus the
// answer key of planted problems. Everything is made up: fake sample IDs,
// fake standards ("CRM-LOW" etc., not real reference materials), random grades.
// Clean QC data is generated inside the limits (standards within 1.8 SD,
// duplicates inside their tolerance, blanks below 4× detection), so on a
// clean file every finding is a planted one.
import type { Crm, QcCode } from "./qaqc.ts";

export const SYNTHETIC_CRMS: Crm[] = [
  { id: "CRM-LOW", expected: 0.52, sd: 0.02 },
  { id: "CRM-MID", expected: 1.85, sd: 0.06 },
  { id: "CRM-HIGH", expected: 7.6, sd: 0.22 },
];
export const SYNTHETIC_DL = 0.005;

export type QcPlant = "standard_fail" | "standard_swap" | "standard_drift" | "blank_carryover" | "blank_fail" | "duplicate_diff" | "no_result" | "over_range" | "duplicate_id";
export const QC_PLANTS: QcPlant[] = ["standard_fail", "standard_swap", "standard_drift", "blank_carryover", "blank_fail", "duplicate_diff", "no_result", "over_range", "duplicate_id"];
export const QC_EXPECT: Record<QcPlant, QcCode> = {
  standard_fail: "standard_fail", standard_swap: "standard_swap", standard_drift: "standard_drift",
  blank_carryover: "blank_carryover", blank_fail: "blank_fail", duplicate_diff: "duplicate_diff",
  no_result: "no_result", over_range: "over_range", duplicate_id: "duplicate_id",
};

export interface QcRow { batch: string; sample_id: string; sample_type: string; ref: string; au_ppm: string }
export interface QcGenerated { records: QcRow[]; planted: { line: number; kind: QcPlant; expect: QcCode }[] }

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface R { batch: string; id: string; type: string; ref: string; v: number; raw?: string }

export function generateQc(opts: { primaries?: number; seed?: number; plants?: number } = {}): QcGenerated {
  const rnd = mulberry32(opts.seed ?? 11);
  const normal = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
  const nPrim = Math.max(60, Math.min(5000, opts.primaries ?? 400));
  const rows: R[] = [];
  let ticket = 88000 + Math.floor(rnd() * 1000);
  const id = () => `LAB-${ticket++}`;
  const prims: number[] = [];
  let crmTurn = 0;
  for (let p = 1; p <= nPrim; p++) {
    const batch = `JOB-${String(Math.ceil(p / 100)).padStart(2, "0")}`;
    const v = Math.exp(Math.log(0.08) + 1.4 * normal()); // most samples low grade, a few high
    prims.push(rows.length);
    rows.push({ batch, id: id(), type: "PRIMARY", ref: "", v });
    if (p % 25 === 0) { // field duplicate of this interval
      const parent = rows[rows.length - 1];
      rows.push({ batch, id: id(), type: "FIELD_DUP", ref: parent.id, v: parent.v * Math.exp(clamp(0.08 * normal(), -0.2, 0.2)) });
    }
    if (p % 40 === 0) {
      const parent = rows[prims[prims.length - 2]];
      rows.push({ batch, id: id(), type: "COARSE_DUP", ref: parent.id, v: parent.v * Math.exp(clamp(0.05 * normal(), -0.15, 0.15)) });
    }
    if (p % 33 === 0) {
      const parent = rows[prims[prims.length - 3]];
      rows.push({ batch, id: id(), type: "PULP_DUP", ref: parent.id, v: parent.v * Math.exp(clamp(0.03 * normal(), -0.07, 0.07)) });
    }
    if (p % 20 === 0) {
      const crm = SYNTHETIC_CRMS[crmTurn++ % SYNTHETIC_CRMS.length];
      rows.push({ batch, id: id(), type: "STANDARD", ref: crm.id, v: crm.expected + crm.sd * clamp(normal(), -1.8, 1.8) });
    }
    if (p % 25 === 12) rows.push({ batch, id: id(), type: "BLANK", ref: "", v: rnd() < 0.7 ? -1 : 0.005 + rnd() * 0.012 }); // -1: "<DL"
  }

  // plant problems on distinct rows, spaced apart
  const nPlants = Math.max(0, opts.plants ?? Math.round(nPrim / 40));
  const taken = new Set<number>();
  const planted: { i: number; kind: QcPlant; expect?: QcCode }[] = [];
  const free = (i: number, span = 3) => { for (let k = -span; k <= span; k++) if (taken.has(i + k)) return false; return true; };
  const pick = (pred: (r: R, i: number) => boolean) => {
    const c = rows.map((r, i) => [r, i] as const).filter(([r, i]) => pred(r, i) && free(i));
    return c.length ? c[Math.floor(rnd() * c.length)][1] : -1;
  };
  const refCount = new Map<string, number>();
  for (const r of rows) if (r.ref) refCount.set(r.ref, (refCount.get(r.ref) ?? 0) + 1);
  const parents = new Set(refCount.keys());
  const crmOf = (r: R) => SYNTHETIC_CRMS.find((c) => c.id === r.ref)!;
  for (let n = 0, tries = 0; n < nPlants && tries < nPlants * 30; tries++) {
    const kind = QC_PLANTS[Math.floor(rnd() * QC_PLANTS.length)];
    let i = -1;
    switch (kind) {
      case "standard_fail": {
        i = pick((r) => r.type === "STANDARD");
        if (i >= 0) { const c = crmOf(rows[i]); rows[i].v = c.expected + (rnd() < 0.5 ? -1 : 1) * 4.5 * c.sd; }
        break;
      }
      case "standard_swap": {
        i = pick((r) => r.type === "STANDARD");
        if (i >= 0) { const c = crmOf(rows[i]); const other = SYNTHETIC_CRMS.find((x) => x !== c && Math.abs(x.expected - c.expected) > 1)!; rows[i].v = other.expected + other.sd * 0.3; }
        break;
      }
      case "standard_drift": { // the next standard of the same CRM in the same batch
        i = pick((r, k) => r.type === "STANDARD" && rows.slice(0, k).some((x, j) => x.type === "STANDARD" && x.ref === r.ref && x.batch === r.batch && free(j)));
        if (i >= 0) {
          const c = crmOf(rows[i]);
          const j = rows.slice(0, i).map((x, k) => [x, k] as const).filter(([x]) => x.type === "STANDARD" && x.ref === rows[i].ref && x.batch === rows[i].batch).at(-1)![1];
          if (!free(j)) { i = -1; break; }
          rows[j].v = c.expected + 2.5 * c.sd; rows[i].v = c.expected + 2.6 * c.sd;
          taken.add(j);
          planted.push({ i: j, kind, expect: "standard_warn" }); // the first of the pair is a plain 2 SD warning
        }
        break;
      }
      case "blank_carryover": {
        i = pick((r, k) => r.type === "BLANK" && k > 0 && rows[k - 1].type === "PRIMARY" && !parents.has(rows[k - 1].id));
        if (i >= 0) { rows[i - 1].v = 28.4; rows[i].v = 0.31; taken.add(i - 1); }
        break;
      }
      case "blank_fail": {
        // not after a high-grade sample (that would be carry-over) or a high standard
        i = pick((r, k) => r.type === "BLANK" && k > 0 && rows[k - 1].type !== "BLANK" && rows[k - 1].v < 5);
        if (i >= 0) rows[i].v = 0.09;
        break;
      }
      case "duplicate_diff": {
        // a parent with only this one duplicate, so no other pair changes
        i = pick((r) => r.type === "FIELD_DUP" && refCount.get(r.ref) === 1 && free(rows.findIndex((x) => x.id === r.ref)));
        if (i >= 0) {
          const parent = rows.find((x) => x.id === rows[i].ref)!;
          parent.v = Math.max(parent.v, 0.6); rows[i].v = parent.v * 2.2;
          taken.add(rows.indexOf(parent));
        }
        break;
      }
      case "no_result":
        i = pick((r) => r.type === "PRIMARY" && !parents.has(r.id));
        if (i >= 0) rows[i].raw = ["IS", "LNR", "NR"][Math.floor(rnd() * 3)];
        break;
      case "over_range":
        i = pick((r) => r.type === "PRIMARY" && !parents.has(r.id));
        if (i >= 0) rows[i].raw = ">10";
        break;
      case "duplicate_id": {
        i = pick((r, k) => r.type === "PRIMARY" && !parents.has(r.id) && k > 10);
        if (i >= 0) {
          const src = rows.slice(0, i - 4).map((x, k) => [x, k] as const).filter(([x, k]) => x.type === "PRIMARY" && !parents.has(x.id) && !taken.has(k));
          if (!src.length) { i = -1; break; }
          rows[i].id = src[Math.floor(rnd() * src.length)][0].id;
        }
        break;
      }
    }
    if (i < 0) continue;
    taken.add(i);
    planted.push({ i, kind });
    n++;
  }

  const fmt = (r: R) => {
    if (r.raw) return r.raw;
    if (r.v < 0 || r.v < SYNTHETIC_DL) return `<${SYNTHETIC_DL}`;
    return r.v >= 10 ? r.v.toFixed(2) : r.v.toFixed(3);
  };
  const records: QcRow[] = rows.map((r) => ({ batch: r.batch, sample_id: r.id, sample_type: r.type, ref: r.ref, au_ppm: fmt(r) }));
  return { records, planted: planted.map((p) => ({ line: p.i + 2, kind: p.kind, expect: p.expect ?? QC_EXPECT[p.kind] })).sort((a, b) => a.line - b.line) };
}
