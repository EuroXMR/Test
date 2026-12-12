// Lab assay QA/QC checks: every planted problem found at its line with the
// right code, and nothing else flagged on clean synthetic data. Run: npm test
import { checkQc, detectQc, readRows, readValue, parseCrms, DEFAULT_QC, type QcIssue } from "../src/lib/assay/qaqc.ts";
import { generateQc, SYNTHETIC_CRMS, SYNTHETIC_DL, QC_PLANTS } from "../src/lib/assay/generate.ts";
import { checkAssayCsv, syntheticAssayCsv, cleanQcOptions, QcInputError } from "../src/lib/assay/tool.ts";

let failed = 0;
const check = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };
const opts = { ...DEFAULT_QC, detectionLimit: SYNTHETIC_DL };
const run = (records: Record<string, string>[]) => {
  const map = detectQc(Object.keys(records[0] ?? {}));
  return checkQc(readRows(records, map, 2, opts.detectionLimit), SYNTHETIC_CRMS, opts);
};
const key = (i: { line: number; code: string }) => `${i.line}:${i.code}`;

// --- reading lab values the way labs write them
const rv = (s: string) => readValue(s, 0.005);
check(rv("1.23").flag === "ok" && rv("1.23").value === 1.23, `"1.23" is a number`);
check(rv("1,23").value === 1.23, `"1,23" (decimal comma) is 1.23`);
check(rv("<0.005").flag === "below" && rv("<0.005").value === 0.0025, `"<0.005" is below detection, counted as half`);
check(rv("-0.005").flag === "below" && rv("-0.005").value === 0.0025, `"-0.005" is below detection (lab convention)`);
check(rv(">10").flag === "over" && rv(">10").value === 10, `">10" is over range`);
check(["IS", "LNR", "NR", "", "-", "n/a"].every((s) => rv(s).flag === "missing"), "IS, LNR, NR, empty, -, n/a are no result");
check(rv("abc").flag === "unreadable", `"abc" is unreadable`);
check(rv("0.002").flag === "below", "a value under the detection limit is below detection");
check(rv("2.5 ppm").value === 2.5, "a trailing unit is ignored");

// --- headers and the standards table
const m = detectQc(["Sample No", "QC Type", "Au_ppm", "Parent ID", "Job No"]);
check(m.sample_id === "Sample No" && m.sample_type === "QC Type" && m.value === "Au_ppm" && m.ref === "Parent ID" && m.batch === "Job No", "header aliases map to the right columns");
check(detectQc(["id", "type", "Cu %"]).value === "Cu %", `an element column like "Cu %" is the value`);
const pc = parseCrms("# id, expected, sd\nCRM-A, 1.5, 0.05\nCRM-B; 0,8; 0,03\nbad line\nCRM-C, 2, 0");
check(pc.crms.length === 2 && pc.crms[1].expected === 0.8 && pc.errors.length === 2, "standards table: comma/semicolon, decimal comma; bad lines and SD 0 reported");

// --- types
const t = (s: string) => readRows([{ sample_id: "x", sample_type: s, value: "1" }], { sample_id: "sample_id", sample_type: "sample_type", value: "value" }, 2, 0.005)[0].type;
check(t("STD") === "STANDARD" && t("crm") === "STANDARD" && t("Blk") === "BLANK" && t("Field Dup") === "FIELD_DUP" && t("Pulp-Dup") === "PULP_DUP" && t("Crush Dup") === "COARSE_DUP" && t("Routine") === "PRIMARY", "sample type aliases");

// --- clean synthetic data: nothing flagged
for (const seed of [1, 2, 3, 4, 5]) {
  const g = generateQc({ primaries: 1000, seed, plants: 0 });
  const res = run(g.records as unknown as Record<string, string>[]);
  check(res.issues.length === 0, `clean seed ${seed}: 0 issues in ${res.rows} rows (got ${res.issues.length}${res.issues.length ? ": " + res.issues.slice(0, 3).map(key).join(", ") : ""})`);
}

// --- planted problems: each found at its line with its code, nothing off a planted line
let planted = 0, hit = 0, off = 0;
const kinds = new Map<string, number>();
const misses: string[] = [], extras: string[] = [];
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const g = generateQc({ primaries: 1500, seed, plants: 40 });
  const res = run(g.records as unknown as Record<string, string>[]);
  const got = new Set(res.issues.map(key));
  const want = new Set(g.planted.map((p) => `${p.line}:${p.expect}`));
  for (const p of g.planted) {
    planted++;
    kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
    if (got.has(`${p.line}:${p.expect}`)) hit++;
    else misses.push(`seed ${seed} line ${p.line} ${p.kind} (got ${res.issues.filter((i) => i.line === p.line).map((i) => i.code).join("/") || "nothing"})`);
  }
  for (const i of res.issues) if (!want.has(key(i))) { off++; extras.push(`seed ${seed} ${key(i)}: ${i.explanation.slice(0, 90)}`); }
}
check(hit === planted, `planted problems found: ${hit}/${planted}`);
for (const x of misses.slice(0, 8)) console.log("     missed", x);
check(off === 0, `findings that weren't planted: ${off}`);
for (const x of extras.slice(0, 8)) console.log("     extra", x);
check(QC_PLANTS.every((k) => (kinds.get(k) ?? 0) >= 3), `every kind planted at least 3 times (${[...kinds].map(([k, n]) => `${k} ${n}`).join(", ")})`);

// --- specific behaviours
const base = (rows: [string, string, string, string?][]) => rows.map(([id, type, value, ref]) => ({ sample_id: id, sample_type: type, value, ref: ref ?? "", batch: "B1" }));
const r1 = run(base([["S1", "PRIMARY", "0.2"], ["S2", "STANDARD", "0.005", "CRM-MID"]]));
check(r1.issues.some((i) => i.code === "standard_swap" && /blank/.test(i.explanation)), "a standard reading like a blank is a swap, not a plain failure");
const r2 = run(base([["S1", "PRIMARY", "0.2"], ["S2", "STANDARD", "1.85", "CRM-XYZ"]]));
check(r2.issues.some((i) => i.code === "unknown_standard"), "a standard not in the table is reported, not judged");
const r3 = run(base([["S1", "PRIMARY", "0.004"], ["S2", "FIELD_DUP", "0.009", "S1"]]));
check(r3.issues.length === 0 && r3.dups[0].pairs === 1 && r3.dups[0].judged === 0, "a pair near detection isn't judged");
const r4 = run(base([["S1", "FIELD_DUP", "0.5", "S9"]]));
check(r4.issues.some((i) => i.code === "duplicate_orphan"), "a duplicate whose original is missing is an orphan");
const r5 = run(base([["S1", "PRIMARY", "0.2"], ["S2", "BLANK", "0.04"]]));
check(r5.issues.length === 1 && r5.issues[0].code === "blank_warn", "a blank between 5× and 10× detection warns");
const r6 = run(base([["S1", "PRIMARY", "0.2"], ["S2", "MYSTERY", "0.2"]]));
check(r6.issues.some((i) => i.code === "unknown_type"), "an unknown sample type is reported");
const r7 = run(base(Array.from({ length: 12 }, (_, k) => [`S${k}`, "STANDARD", (1.85 * 1.07).toFixed(3), "CRM-MID"] as [string, string, string, string])));
check(r7.issues.some((i) => i.code === "standard_bias"), "a CRM passing every time but 7 % high is flagged as bias");
const r8 = run(base([["S1", "STANDARD", "1.99", "CRM-MID"], ["S2", "PRIMARY", "0.1"], ["S3", "STANDARD", "1.70", "CRM-MID"]]));
check(r8.issues.filter((i) => i.code === "standard_drift").length === 0, "two 2 SD warnings on opposite sides aren't drift");
const r9 = run(base([["S1", "PRIMARY", ">10"], ["S2", "STANDARD", ">10", "CRM-HIGH"]]));
check(r9.issues.some((i) => i.code === "over_range" && i.line === 2) && !r9.issues.some((i) => i.code === "over_range" && i.line === 3), "over range is flagged on samples, standards are judged on their value");

// --- the agent tool: CSV in, same findings out; bad input is a clear error
const sb = syntheticAssayCsv({ primaries: 300, seed: 5 });
const tc = checkAssayCsv({ csv: sb.csv, standards: sb.standards, options: { detectionLimit: sb.detectionLimit } });
const tk = new Set(tc.issues.map(key));
check(sb.planted.length > 0 && sb.planted.every((p) => tk.has(`${p.line}:${p.expect}`)) && tc.issues.length === sb.planted.length, `tool: synthetic batch round-trip finds all ${sb.planted.length} planted, nothing else`);
check(checkAssayCsv({ csv: syntheticAssayCsv({ primaries: 300, seed: 6, plants: 0 }).csv }).issues.length === 0, "tool: clean batch, default standards: 0 findings");
let threw = "";
try { checkAssayCsv({ csv: "a,b\n1,2" }); } catch (e) { threw = e instanceof QcInputError ? e.message : "wrong error"; }
check(/sample_id/.test(threw), "tool: missing columns named in the error");
const co = cleanQcOptions({ warnSd: 3, failSd: 2, detectionLimit: -1, dupLimit: { FIELD_DUP: 40, PULP_DUP: "x" } });
check(co.failSd === 3 && co.detectionLimit === DEFAULT_QC.detectionLimit && co.dupLimit.FIELD_DUP === 40 && co.dupLimit.PULP_DUP === DEFAULT_QC.dupLimit.PULP_DUP, "tool: options cleaned (fail ≥ warn, bad values ignored)");

// --- size
const big = generateQc({ primaries: 5000, seed: 9, plants: 100 });
const t0 = performance.now();
const rb = run(big.records as unknown as Record<string, string>[]);
const ms = performance.now() - t0;
check(ms < 1000, `${rb.rows} rows checked in ${ms.toFixed(0)} ms`);

const sev = (is: QcIssue[]) => is.every((i) => i.severity === "error" || i.severity === "warning");
check(sev(rb.issues), "every finding has a severity");

if (failed) { console.log(`\n${failed} check(s) failed`); process.exit(1); }
console.log("\nAll QA/QC checks passed.");
