// Proposed fixes: only where the sheet shows the answer, never anything new
// broken, and a person decides. Run: npm test
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { normalise, validate, type RawRow } from "../src/lib/drilllog/rules.ts";
import { proposeFixes, applyEdits, changeLog, formatLike, type Decision } from "../src/lib/drilllog/fixes.ts";
import { detect, apply } from "../src/lib/drilllog/columns.ts";
import { generate } from "../src/lib/drilllog/generate.ts";
import { checkCsv } from "../src/lib/drilllog/tool.ts";

let failed = 0;
const check = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };
const key = (i: { line: number; code: string }) => `${i.line}:${i.code}`;
const n = (s: string) => Number(s.replace(",", "."));

// --- the sample file: the two findings with one clear answer get a proposal, nothing else does
const csv = readFileSync(new URL("../public/sample-drill-log.csv", import.meta.url), "utf8");
const rows = Papa.parse<RawRow>(csv, { header: true, skipEmptyLines: false }).data;
const res = validate(normalise(rows, 2));
const props = proposeFixes(res, rows, 2);
check(props.length === 2, `sample: 2 proposals (got ${props.length})`);
const swap = props.find((p) => p.clears.some((c) => c.code === "to_before_from"));
check(!!swap && swap.edits.length === 2 && swap.edits[0].after === swap.edits[1].before && swap.edits[1].after === swap.edits[0].before, "reversed depths: swapped back, typed text kept");
const iv = props.find((p) => p.clears.some((c) => c.code === "interval_mismatch"));
check(!!iv && iv.edits.length === 1 && iv.edits[0].field === "interval_m" && iv.edits[0].after === "1.0", "interval mismatch: interval_m recomputed in the row's own format");
check(!props.some((p) => p.clears.some((c) => ["gap", "overlap", "deeper_than_eoh"].includes(c.code))), "gap, overlap and EOH left to a person (more than one number could be wrong)");

// --- synthetic logs: every fixable planted error gets the exact original value back; nothing else is touched
const fixable = { reversed: 0, depth_typo: 0, interval_mismatch: 0 };
let found = 0, exact = 0, off = 0, total = 0, newFindings = 0, cleared = 0, drop = 0;
for (const seed of [1, 2, 3, 4, 5, 6]) {
  const g = generate({ rows: 3000, seed, errorsPer30m: 2 });
  const r = validate(normalise(g.records, 2));
  const P = proposeFixes(r, g.records, 2);
  total += P.length;
  const byLine = new Map(P.map((p) => [p.line, p]));
  const planted = new Set(g.planted.map((p) => p.line));
  off += P.filter((p) => !planted.has(p.line)).length;
  for (const pl of g.planted) {
    if (!(pl.kind in fixable)) continue;
    fixable[pl.kind as keyof typeof fixable]++;
    const p = byLine.get(pl.line);
    if (!p) continue;
    found++;
    const rec = g.records[pl.line - 2];
    const e = Object.fromEntries(p.edits.map((x) => [x.field, n(x.after)]));
    const ok =
      pl.kind === "reversed" ? e.from_m === n(rec.to_m) && e.to_m === n(rec.from_m) :
      pl.kind === "depth_typo" ? Math.abs(e.to_m - (n(rec.to_m) - 10)) < 1e-9 && Object.keys(e).length === 1 :
      Math.abs(e.interval_m - (n(rec.to_m) - n(rec.from_m))) < 1e-9 && Object.keys(e).length === 1;
    if (ok) exact++;
  }
  // accept everything, re-check: findings only go away
  const fixed = applyEdits(g.records, detect(Object.keys(g.records[0])), 2, P.flatMap((p) => p.edits));
  const after = validate(normalise(fixed, 2));
  const before = new Set(r.issues.map(key));
  newFindings += after.issues.filter((i) => !before.has(key(i))).length;
  cleared += new Set(P.flatMap((p) => p.clears.map(key))).size;
  drop += r.issues.length - after.issues.length;
}
const nFix = fixable.reversed + fixable.depth_typo + fixable.interval_mismatch;
check(found === nFix, `synthetic (6 logs, 18,000 rows): a proposal for all ${nFix} fixable planted errors (found ${found}: ${JSON.stringify(fixable)})`);
check(exact === found, `each proposal restores the exact original value (${exact}/${found})`);
check(off === 0, `no proposal away from a planted error (${off} of ${total})`);
check(newFindings === 0, "accepting every proposal adds no new finding");
check(drop === cleared, `findings drop by exactly what the proposals said they'd clear (${drop})`);

// --- clean log: nothing to propose
const clean = generate({ rows: 2000, seed: 11, errorsPer30m: 0 });
check(proposeFixes(validate(normalise(clean.records, 2)), clean.records, 2).length === 0, "clean log: zero proposals");

// --- ambiguity: no interval column, an overlap could be either row's fault → no proposal
const amb: RawRow[] = [
  { hole_id: "T-1", from_m: "0", to_m: "1", sample_id: "S1", sample_type: "PRIMARY" },
  { hole_id: "T-1", from_m: "1", to_m: "2.2", sample_id: "S2", sample_type: "PRIMARY" },
  { hole_id: "T-1", from_m: "2", to_m: "3", sample_id: "S3", sample_type: "PRIMARY" },
  { hole_id: "T-1", from_m: "3", to_m: "4", sample_id: "S4", sample_type: "PRIMARY" },
];
const ambRes = validate(normalise(amb, 2), { standardEvery: 500 });
check(ambRes.issues.some((i) => i.code === "overlap") && proposeFixes(ambRes, amb, 2).length === 0, "overlap with no interval_m to break the tie: no proposal");
// …and with interval_m, the row's own length settles it
const withIv = amb.map((r) => ({ ...r, interval_m: "1" }));
withIv[1].interval_m = "1";
const ivRes = validate(normalise(withIv, 2), { standardEvery: 500 });
const ivP = proposeFixes(ivRes, withIv, 2);
check(ivP.length === 1 && ivP[0].line === 3 && ivP[0].edits[0].field === "to_m" && ivP[0].edits[0].after === "2.0", `with interval_m: to_m 2.2 → 2.0 proposed (${ivP.map((p) => p.reason).join(" ")})`);

// --- formatting and applying
check(formatLike(1, ["12,5", "13,5"]) === "1,0" && formatLike(1.25, ["12.0"]) === "1.25" && formatLike(3, ["2", "3"]) === "3", "new values follow the row's own format (decimals, decimal comma)");
const aliased = rows.map((r) => ({ Hole: r.hole_id, From: r.from_m, To: r.to_m, Len: r.interval_m, Sample: r.sample_id, Type: r.sample_type }));
const map = detect(Object.keys(aliased[0]));
const aRes = validate(normalise(apply(aliased, map), 2));
const aP = proposeFixes(aRes, apply(aliased, map), 2);
const fixedA = applyEdits(aliased, map, 2, aP.flatMap((p) => p.edits));
check(fixedA !== aliased && aliased[iv!.line - 2].Len === "1.6" && fixedA[iv!.line - 2].Len === "1.0", "edits land in the file's own column names; the original isn't modified");

// --- the change log: every proposal, with the decision and when
const dec = new Map<string, { decision: Decision; at: string }>([[props[0].id, { decision: "accepted", at: "2026-12-12T01:00:00Z" }]]);
const log = changeLog("sample", props, dec, detect(Object.keys(rows[0])));
check(log.length === 3 && log[0].decision === "accepted" && log[0].decided_at !== "" && log[2].decision === "not reviewed", "change log lists every edit with its decision (accepted / not reviewed)");
check(log.every((l) => l.before !== l.after && l.column && l.reason && l.clears), "each log row has column, before, after, reason and what it clears");

// --- MCP: proposals come back, nothing is applied
const t = checkCsv({ csv });
check(t.proposals.length === 2 && t.issues.length === 11, "validate_drill_log returns the 2 proposals alongside the 11 findings");

// --- speed: 10,000 rows
const big = generate({ rows: 9990, seed: 5, errorsPer30m: 3 });
const t0 = performance.now();
const bigP = proposeFixes(validate(normalise(big.records, 2)), big.records, 2);
const ms = performance.now() - t0;
check(ms < 1500, `10,000 rows with ${bigP.length} proposals in ${ms.toFixed(0)} ms`);

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
