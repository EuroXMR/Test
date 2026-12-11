// Seeded synthetic logs (100–10,000 rows) with planted errors at about 1 per
// 30 m. Asserts every planted error is reported by the rules at its line, that
// a clean log gives zero issues, that the QC rule counts primaries only, and
// that 10,000 rows check in well under a second. Run: npm test
import { generate } from "../src/lib/drilllog/generate.ts";
import { normalise, validate, cleanOptions } from "../src/lib/drilllog/rules.ts";
import { detect, apply, pack, unpack } from "../src/lib/drilllog/columns.ts";
import { crossCheck } from "../src/lib/drilllog/dispatch.ts";
import { perHole, rates } from "../src/lib/drilllog/stats.ts";

let failed = 0;
const check = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };

for (const [rows, seed] of [[100, 1], [500, 2], [1152, 3], [2500, 4], [5000, 5], [10000, 6]] as const) {
  const g = generate({ rows, seed });
  const res = validate(normalise(g.records));
  const missed = g.planted.filter((p) => !res.issues.some((i) => i.line === p.line && p.expect.includes(i.code)));
  for (const p of missed) console.log(`     missed line ${p.line} ${p.hole} ${p.kind}`);
  check(missed.length === 0, `${g.records.length} rows, ${g.holes} holes, ${g.metres.toFixed(0)} m: all ${g.planted.length} planted errors reported`);

  const clean = generate({ rows, seed, errorsPer30m: 0 });
  const cr = validate(normalise(clean.records));
  for (const i of cr.issues.slice(0, 5)) console.log(`     unexpected line ${i.line} ${i.code}: ${i.explanation}`);
  check(cr.issues.length === 0, `clean ${clean.records.length}-row log: zero issues (got ${cr.issues.length})`);
}

// Counting all sample types (the old behaviour) would flag a log with a standard
// every 20 primaries and duplicates every 25; counting primaries must not.
{
  const clean = generate({ rows: 1152, seed: 3, errorsPer30m: 0 });
  const all = validate(normalise(clean.records), { countTypes: ["PRIMARY", "DUPLICATE", "BLANK"], duplicateEvery: 0 });
  check(all.issues.some((i) => i.code === "missing_standard"), "counting duplicates toward N does produce standard warnings (control)");
  const prim = validate(normalise(clean.records));
  check(!prim.issues.some((i) => i.code === "missing_standard"), "primaries-only counting: zero standard-spacing warnings");
}

// Speed: rule checks on 10,000 rows
{
  const g = generate({ rows: 10000, seed: 9 });
  const t = performance.now();
  const res = validate(normalise(g.records));
  const ms = performance.now() - t;
  check(ms < 1000, `10,000 rows checked in ${ms.toFixed(0)} ms (${res.issues.length} issues)`);
  const r = rates(res);
  check(r.per100m !== null && r.holes === g.holes && perHole(res).length === g.holes, `metrics: ${r.per100m!.toFixed(1)} issues per 100 m over ${r.holes} holes`);
}

// Column mapping: common header names are detected and renamed.
{
  const m = detect(["HoleID", "Depth_From", "Depth_To", "Length", "SampleID", "SampleType", "Recovery", "EOH", "Geologist"]);
  check(m.hole_id === "HoleID" && m.from_m === "Depth_From" && m.to_m === "Depth_To" && m.sample_id === "SampleID" && m.recovery_pct === "Recovery" && m.eoh_m === "EOH" && m.interval_m === "Length",
    `headers auto-detected: ${JSON.stringify(m)}`);
  const recs = apply([{ HoleID: "A", Depth_From: "0", Depth_To: "1", Length: "1", SampleID: "S1", SampleType: "primary", Recovery: "95", EOH: "1", Geologist: "x" }], m);
  check(!("Geologist" in recs[0]) && validate(normalise(recs)).issues.length === 0, "mapped file validates; unmapped columns are dropped");
  const p = pack(recs);
  check(JSON.stringify(unpack(p.columns, p.data)) === JSON.stringify(recs), "pack/unpack round-trips");
  let threw = false; try { unpack(["evil"], [["x"]]); } catch { threw = true; }
  check(threw, "unknown columns are refused by the server-side unpack");
}

// Dispatch cross-check
{
  const g = generate({ rows: 200, seed: 11, errorsPer30m: 0 });
  const log = normalise(g.records);
  const disp = g.records.map((r) => ({ SampleID: r.sample_id, From: r.from_m, To: r.to_m, Type: r.sample_type }));
  const dropped = disp.splice(10, 1)[0];
  disp.push({ SampleID: "SMP-99999", From: "1", To: "2", Type: "PRIMARY" });
  disp[20] = { ...disp[20], To: "999" };
  const iss = crossCheck(log, disp);
  check(iss.some((i) => i.code === "not_dispatched" && i.explanation.includes(dropped.SampleID)), "sample missing from dispatch is flagged");
  check(iss.some((i) => i.code === "not_in_log" && i.source === "dispatch"), "dispatch-only sample is flagged");
  check(iss.some((i) => i.code === "dispatch_mismatch"), "depth mismatch is flagged");
  check(iss.length === 3, `exactly 3 dispatch issues (got ${iss.length})`);
}

// Settings from the browser are clamped
{
  const o = cleanOptions({ standardEvery: "5000", duplicateEvery: "0", countTypes: ["primary", "STANDARD", "x"], recoveryMin: "-4" });
  check(o.standardEvery === 500 && o.duplicateEvery === 0 && o.countTypes.join() === "PRIMARY" && o.recoveryMin === 0, `options clamped: ${JSON.stringify(o)}`);
}

process.exit(failed ? 1 : 0);
