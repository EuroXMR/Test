// Lab assay QA/QC: checks the results that come back from the lab against the
// QA/QC samples that were sent with them.
//   Standards (certified reference materials, CRMs): against their certified
//     mean and SD. Beyond 2 SD warns, beyond 3 SD fails, two in a row beyond
//     2 SD on the same side is drift. A failing value that fits another CRM
//     (or a blank) is flagged as a likely swapped or mislabelled standard.
//   Blanks: against multiples of the detection limit, with a carry-over check
//     when the blank comes straight after a high-grade sample.
//   Duplicates: against their original sample, by relative difference
//     |a − b| ÷ mean(a, b), with separate limits for field, coarse and pulp
//     duplicates; pairs too close to the detection limit aren't judged.
// Lab codes are read the way labs write them: "<0.005" and negative values are
// below detection, ">10" is over the method's range, IS / LNR / NR mean no result.
// Every threshold is a setting: typical starting points, not a real program's QA/QC plan.

export type QcType = "PRIMARY" | "STANDARD" | "BLANK" | "FIELD_DUP" | "COARSE_DUP" | "PULP_DUP";
export type DupType = "FIELD_DUP" | "COARSE_DUP" | "PULP_DUP";
export const DUP_TYPES: DupType[] = ["FIELD_DUP", "COARSE_DUP", "PULP_DUP"];
export const QC_COLUMNS = ["sample_id", "sample_type", "value", "ref", "batch"] as const;
export type QcColumn = (typeof QC_COLUMNS)[number];
export const QC_REQUIRED: QcColumn[] = ["sample_id", "sample_type", "value"];

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const TYPE_ALIASES: Record<string, QcType> = Object.fromEntries(Object.entries({
  PRIMARY: ["primary", "prim", "sample", "orig", "original", "routine", "p"],
  STANDARD: ["standard", "std", "crm", "ref", "refmat", "certified", "s"],
  BLANK: ["blank", "blk", "bl", "b", "fieldblank", "coarseblank", "pulpblank"],
  FIELD_DUP: ["fielddup", "fieldduplicate", "fdup", "fd", "dup", "duplicate", "d", "twin", "quarter"],
  COARSE_DUP: ["coarsedup", "coarseduplicate", "cdup", "crushdup", "crd", "crusherdup", "prepdup", "coarsereject", "rejectdup"],
  PULP_DUP: ["pulpdup", "pulpduplicate", "pdup", "labdup", "repeat", "rpt", "re", "pulp", "labrepeat"],
}).flatMap(([t, names]) => names.map((n) => [n, t as QcType])));

const HEADER_ALIASES: Record<QcColumn, string[]> = {
  sample_id: ["sampleid", "sample", "sampleno", "samplenumber", "sampno", "ticket", "ticketno", "bagno", "labid", "clientid", "sampleidclient"],
  sample_type: ["sampletype", "type", "qctype", "qaqc", "qaqctype", "qc", "category", "class", "sampcat"],
  value: ["value", "result", "assay", "grade", "au", "auppm", "augt", "augpt", "aug/t", "auppb", "aufa", "au1", "cu", "cupct", "cuppm", "ni", "nipct", "fe", "fepct", "li2o", "li2opct", "ppm", "gt"],
  ref: ["ref", "reference", "standard", "standardid", "stdid", "crm", "crmid", "parent", "parentid", "parentsample", "original", "originalsample", "origsample", "dupof", "duplicateof", "pair", "pairid"],
  batch: ["batch", "batchno", "job", "jobno", "jobnumber", "labjob", "workorder", "wo", "dispatch", "dispatchno", "submission"],
};

export type QcMapping = Partial<Record<QcColumn, string>>;
export function detectQc(headers: string[]): QcMapping {
  const out: QcMapping = {};
  const used = new Set<string>();
  for (const col of QC_COLUMNS) {
    const h = headers.find((x) => !used.has(x) && (squash(x) === squash(col) || HEADER_ALIASES[col].includes(squash(x))))
      // an element column like "Au_ppm" or "Cu %" counts as the value
      ?? (col === "value" ? headers.find((x) => !used.has(x) && /^(au|ag|cu|ni|zn|pb|fe|li2?o?|co|mo|u3o8)[\s_(]*(ppm|ppb|pct|%|g\/?t)?\)?$/i.test(x.trim())) : undefined);
    if (h !== undefined) { out[col] = h; used.add(h); }
  }
  return out;
}

export interface Crm { id: string; expected: number; sd: number }
export interface QcOptions {
  detectionLimit: number;
  /** z-scores for a standard */
  warnSd: number;
  failSd: number;
  /** blank limits, as multiples of the detection limit */
  blankWarn: number;
  blankFail: number;
  /** max relative difference (%) per duplicate type */
  dupLimit: Record<DupType, number>;
  /** pairs whose mean is below this many × the detection limit aren't judged */
  dupMinMultiple: number;
  /** a blank straight after a sample at or above this value is checked for carry-over */
  highGrade: number;
  /** a CRM's mean this far off its certified value (%) is flagged as bias, once it has 10+ passing results */
  biasPct: number;
}
export const DEFAULT_QC: QcOptions = {
  detectionLimit: 0.005, warnSd: 2, failSd: 3, blankWarn: 5, blankFail: 10,
  dupLimit: { FIELD_DUP: 30, COARSE_DUP: 20, PULP_DUP: 10 }, dupMinMultiple: 10, highGrade: 5, biasPct: 5,
};

export type QcCode =
  | "standard_fail" | "standard_warn" | "standard_drift" | "standard_swap" | "standard_bias" | "unknown_standard"
  | "blank_fail" | "blank_warn" | "blank_carryover"
  | "duplicate_diff" | "duplicate_orphan"
  | "no_result" | "over_range" | "unknown_type" | "duplicate_id";
export const QC_LABELS: Record<QcCode, string> = {
  standard_fail: "Standard outside 3 SD", standard_warn: "Standard outside 2 SD", standard_drift: "Standard drift",
  standard_swap: "Likely swapped standard", standard_bias: "Standard bias", unknown_standard: "Unknown standard",
  blank_fail: "Blank failed", blank_warn: "Blank high", blank_carryover: "Blank carry-over",
  duplicate_diff: "Duplicate pair differs", duplicate_orphan: "Duplicate without original",
  no_result: "No result", over_range: "Over range", unknown_type: "Unknown sample type", duplicate_id: "Duplicate sample ID",
};

export interface QcIssue { line: number; sample: string; code: QcCode; severity: "error" | "warning"; issue: string; explanation: string }

export interface Reading {
  line: number;
  sample: string;
  type: QcType | null;
  rawType: string;
  ref: string;
  batch: string;
  /** the value used for checks: below detection → half the limit, over range → the limit */
  value: number | null;
  raw: string;
  flag: "ok" | "below" | "over" | "missing" | "unreadable";
}

const NO_RESULT = new Set(["", "-", "na", "n/a", "nr", "is", "lnr", "ns", "n.s.", "nss", "x", "null", "nan", "#n/a", "lost", "missing"]);

/** A lab result as written: "1.23", "<0.005", "-0.005" (below detection), ">10" (over range), "IS" (no result). */
export function readValue(raw: string, dl: number): Pick<Reading, "value" | "flag"> {
  const t = (raw ?? "").trim().replace(/\s*(ppm|ppb|g\/t|%)$/i, "");
  if (NO_RESULT.has(t.toLowerCase())) return { value: null, flag: "missing" };
  const lt = /^<\s*(\d+(?:[.,]\d+)?)$/.exec(t);
  if (lt) { const lim = Number(lt[1].replace(",", ".")); return { value: lim / 2, flag: "below" }; }
  const gt = /^>\s*(\d+(?:[.,]\d+)?)$/.exec(t);
  if (gt) return { value: Number(gt[1].replace(",", ".")), flag: "over" };
  const n = Number(t.replace(/^(-?\d+),(\d+)$/, "$1.$2"));
  if (!Number.isFinite(n) || t === "") return { value: null, flag: "unreadable" };
  if (n < 0) return { value: Math.abs(n) / 2, flag: "below" }; // labs often write "below 0.005" as -0.005
  if (n < dl) return { value: n, flag: "below" };
  return { value: n, flag: "ok" };
}

export function readRows(records: Record<string, string>[], mapping: QcMapping, firstLine: number, dl: number): Reading[] {
  const g = (r: Record<string, string>, c: QcColumn) => (mapping[c] ? (r[mapping[c]!] ?? "").trim() : "");
  const out: Reading[] = [];
  records.forEach((r, i) => {
    if (!Object.values(r).some((v) => (v ?? "").trim())) return; // blank row: skipped, lines still match
    const rawType = g(r, "sample_type");
    const raw = g(r, "value");
    out.push({ line: firstLine + i, sample: g(r, "sample_id"), type: TYPE_ALIASES[squash(rawType)] ?? null, rawType, ref: g(r, "ref"), batch: g(r, "batch"), raw, ...readValue(raw, dl) });
  });
  return out;
}

/** "CRM-LOW, 0.52, 0.02" per line → standards table. Lines that don't parse are returned as errors. */
export function parseCrms(text: string): { crms: Crm[]; errors: string[] } {
  const crms: Crm[] = [], errors: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    // semicolons or tabs when present (so "0,8" can be a decimal comma), else commas, else spaces
    const parts = (/[;\t]/.test(t) ? t.split(/\s*[;\t]\s*/) : t.includes(",") ? t.split(/\s*,\s*/) : t.split(/\s+/)).map((x) => x.trim()).filter(Boolean);
    const [id, e, s] = [parts[0], Number(parts[1]?.replace(",", ".")), Number(parts[2]?.replace(",", "."))];
    if (!id || !Number.isFinite(e) || !Number.isFinite(s) || s <= 0) { errors.push(t); continue; }
    crms.push({ id, expected: e, sd: s });
  }
  return { crms, errors };
}

const f = (n: number) => (Math.abs(n) >= 100 ? n.toFixed(0) : Math.abs(n) >= 1 ? n.toFixed(2) : n.toFixed(3));
const keyOf = (s: string) => s.trim().toUpperCase();

export interface CrmStat { id: string; expected: number; sd: number; n: number; mean: number | null; biasPct: number | null; warn: number; fail: number; points: { line: number; sample: string; value: number; z: number; flag: Reading["flag"] }[] }
export interface DupStat { type: DupType; pairs: number; judged: number; within: number; limit: number; pct: number | null; points: { line: number; a: number; b: number; rd: number }[] }
export interface QcResult {
  rows: number;
  issues: QcIssue[];
  crms: CrmStat[];
  blanks: { n: number; max: number | null; warn: number; fail: number };
  dups: DupStat[];
  counts: Record<QcType, number>;
  notes: string[];
}

export function checkQc(rows: Reading[], crms: Crm[], o: QcOptions = DEFAULT_QC): QcResult {
  const issues: QcIssue[] = [];
  const add = (r: Reading, code: QcCode, severity: "error" | "warning", explanation: string) =>
    issues.push({ line: r.line, sample: r.sample, code, severity, issue: QC_LABELS[code], explanation });
  const crmBy = new Map(crms.map((c) => [keyOf(c.id), c]));
  const counts = { PRIMARY: 0, STANDARD: 0, BLANK: 0, FIELD_DUP: 0, COARSE_DUP: 0, PULP_DUP: 0 } as Record<QcType, number>;
  const notes: string[] = [];
  const dl = o.detectionLimit;

  // --- every row: type, ID, result
  const seen = new Map<string, number>();
  for (const r of rows) {
    if (r.type) counts[r.type]++;
    else add(r, "unknown_type", "warning", `"${r.rawType || "(empty)"}" isn't a sample type this check knows (primary, standard/CRM, blank, field/coarse/pulp duplicate). The row is left out of the QC checks.`);
    if (r.sample) {
      const first = seen.get(keyOf(r.sample));
      if (first !== undefined) add(r, "duplicate_id", "error", `${r.sample} already appears on line ${first}. Two results for one ID can't both be right: ask the lab which is which.`);
      else seen.set(keyOf(r.sample), r.line);
    }
    if (r.flag === "missing" || r.flag === "unreadable") {
      add(r, "no_result", "warning", r.flag === "missing"
        ? `No result ("${r.raw || "empty"}"). Codes like IS (insufficient sample) or LNR (listed, not received) mean the lab has nothing for this bag; check whether it was sent and whether it needs re-sampling.`
        : `"${r.raw}" isn't a number the check can read.`);
    }
    if (r.flag === "over" && r.type !== "STANDARD") add(r, "over_range", "warning", `Result reported as "${r.raw}": above the method's upper limit. It needs an over-range re-assay before the grade can be used.`);
  }

  // --- standards
  const stats = new Map<string, CrmStat>();
  const lastZ = new Map<string, { z: number; line: number }>(); // per CRM and batch
  for (const r of rows) {
    if (r.type !== "STANDARD" || r.value === null) continue;
    const crm = crmBy.get(keyOf(r.ref));
    if (!crm) { add(r, "unknown_standard", "warning", r.ref ? `Standard "${r.ref}" isn't in the standards table, so it can't be checked. Add its certified value and SD.` : "This standard has no standard ID in the ref column, so it can't be checked."); continue; }
    const z = (r.value - crm.expected) / crm.sd;
    const st = stats.get(crm.id) ?? stats.set(crm.id, { id: crm.id, expected: crm.expected, sd: crm.sd, n: 0, mean: null, biasPct: null, warn: 0, fail: 0, points: [] }).get(crm.id)!;
    st.n++;
    st.points.push({ line: r.line, sample: r.sample, value: r.value, z, flag: r.flag });
    const k = `${crm.id}\u0000${r.batch}`;
    const prev = lastZ.get(k);
    lastZ.set(k, { z, line: r.line });
    const az = Math.abs(z);
    if (az > o.failSd) {
      st.fail++;
      // does the value fit another standard, or a blank, better? then it's probably a swap
      const other = crms.find((c) => c !== crm && Math.abs((r.value! - c.expected) / c.sd) <= o.warnSd);
      const blankish = r.flag === "below" || r.value <= o.blankWarn * dl;
      if (other || blankish) {
        add(r, "standard_swap", "error", `${f(r.value)} is ${az.toFixed(1)} SD from ${crm.id}'s certified ${f(crm.expected)}, but ${other ? `fits ${other.id} (${f(other.expected)} ± ${f(other.sd)})` : "looks like a blank"}. Most likely the wrong ${other ? "standard" : "sachet"} went in this bag, or the ID was mislabelled; the batch itself may be fine.`);
      } else {
        add(r, "standard_fail", "error", `${f(r.value)} is ${z > 0 ? "+" : ""}${z.toFixed(1)} SD from ${crm.id}'s certified ${f(crm.expected)} (SD ${f(crm.sd)}). Beyond ${o.failSd} SD the batch around it is usually re-assayed.`);
      }
    } else if (az > o.warnSd) {
      st.warn++;
      if (prev && Math.abs(prev.z) > o.warnSd && Math.abs(prev.z) <= o.failSd && Math.sign(prev.z) === Math.sign(z)) {
        add(r, "standard_drift", "error", `Second ${crm.id} in a row beyond ${o.warnSd} SD on the ${z > 0 ? "high" : "low"} side (line ${prev.line}, then here: ${z > 0 ? "+" : ""}${z.toFixed(1)} SD). One could be chance; two in a row points at drift or a calibration problem.`);
      } else {
        add(r, "standard_warn", "warning", `${f(r.value)} is ${z > 0 ? "+" : ""}${z.toFixed(1)} SD from ${crm.id}'s certified ${f(crm.expected)}. Between ${o.warnSd} and ${o.failSd} SD: worth watching, not a failure on its own.`);
      }
    }
  }
  for (const st of stats.values()) {
    const ok = st.points.filter((p) => Math.abs(p.z) <= o.failSd); // swaps and failures would distort the mean
    st.mean = ok.length ? ok.reduce((a, p) => a + p.value, 0) / ok.length : null;
    st.biasPct = st.mean === null ? null : ((st.mean - st.expected) / st.expected) * 100;
    if (st.biasPct !== null && ok.length >= 10 && Math.abs(st.biasPct) > o.biasPct) {
      const last = st.points[st.points.length - 1];
      issues.push({ line: last.line, sample: last.sample, code: "standard_bias", severity: "warning", issue: QC_LABELS.standard_bias,
        explanation: `${st.id} averages ${f(st.mean!)} over ${ok.length} results, ${st.biasPct > 0 ? "+" : ""}${st.biasPct.toFixed(1)} % from its certified ${f(st.expected)}. Each result can pass and the lab still read high or low overall.` });
    }
  }

  // --- blanks
  const blanks = { n: 0, max: null as number | null, warn: 0, fail: 0 };
  rows.forEach((r, idx) => {
    if (r.type !== "BLANK" || r.value === null) return;
    blanks.n++;
    blanks.max = Math.max(blanks.max ?? 0, r.value);
    if (r.flag === "below" || r.value <= o.blankWarn * dl) return;
    const fail = r.value > o.blankFail * dl;
    if (fail) blanks.fail++; else blanks.warn++;
    const before = rows.slice(0, idx).reverse().find((x) => x.type !== "BLANK" && x.value !== null && (!r.batch || x.batch === r.batch));
    if (before && before.value! >= o.highGrade) {
      add(r, "blank_carryover", fail ? "error" : "warning", `Blank reads ${f(r.value)} (${(r.value / dl).toFixed(0)}× the ${dl} detection limit) straight after a high-grade sample (line ${before.line}, ${f(before.value!)}). Classic carry-over in crushing or pulverising: ask for the blank and the next few samples to be re-assayed, and for the equipment to be cleaned with barren material.`);
    } else {
      add(r, fail ? "blank_fail" : "blank_warn", fail ? "error" : "warning", `Blank reads ${f(r.value)}, ${(r.value / dl).toFixed(0)}× the ${dl} detection limit (limit ${fail ? o.blankFail : o.blankWarn}×). Contamination in preparation or the blank material itself; samples next to it may be affected.`);
    }
  });

  // --- duplicates
  const byId = new Map(rows.filter((r) => r.sample).map((r) => [keyOf(r.sample), r]));
  const dups = new Map<DupType, DupStat>(DUP_TYPES.map((t) => [t, { type: t, pairs: 0, judged: 0, within: 0, limit: o.dupLimit[t], pct: null, points: [] }]));
  for (const r of rows) {
    if (!r.type || !(DUP_TYPES as string[]).includes(r.type) || r.value === null) continue;
    const st = dups.get(r.type as DupType)!;
    const parent = r.ref ? byId.get(keyOf(r.ref)) : undefined;
    if (!parent || parent === r || parent.value === null) {
      add(r, "duplicate_orphan", "warning", r.ref ? `Its original, ${r.ref}, isn't in this file${parent && parent.value === null ? " with a result" : ""}, so the pair can't be compared.` : "No original sample in the ref column, so the pair can't be compared.");
      continue;
    }
    st.pairs++;
    const mean = (r.value + parent.value) / 2;
    if (mean < o.dupMinMultiple * dl) continue; // too close to detection to judge
    st.judged++;
    const rd = (Math.abs(r.value - parent.value) / mean) * 100;
    st.points.push({ line: r.line, a: parent.value, b: r.value, rd });
    if (rd <= st.limit) st.within++;
    else add(r, "duplicate_diff", "warning", `${f(parent.value)} (line ${parent.line}) vs ${f(r.value)}: ${rd.toFixed(0)} % apart, over the ${st.limit} % limit for ${r.type.replace("_DUP", "").toLowerCase()} duplicates. ${r.type === "FIELD_DUP" ? "Coarse gold or a heterogeneous interval can do this; so can a sampling error." : r.type === "COARSE_DUP" ? "Points at the crushing or splitting step." : "Points at pulverising or the assay itself."}`);
  }
  for (const st of dups.values()) st.pct = st.judged ? (st.within / st.judged) * 100 : null;

  if (rows.some((r) => r.flag === "below")) notes.push(`Results below detection ("<${dl}" or negative) are counted as half the detection limit.`);
  issues.sort((a, b) => a.line - b.line);
  return { rows: rows.length, issues, crms: [...stats.values()], blanks, dups: [...dups.values()], counts, notes };
}
