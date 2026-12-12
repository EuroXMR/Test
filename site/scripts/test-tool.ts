// The rule engine as one call (what the MCP tool validate_drill_log runs):
// CSV text in, findings out. Run: npm test
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { checkCsv, syntheticCsv } from "../src/lib/drilllog/tool.ts";
import { InputError } from "../src/lib/drilllog/rules.ts";
import { EXPECT } from "../src/lib/drilllog/generate.ts";

let failed = 0;
const check = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };
const throws = (f: () => unknown, msg: string) => { try { f(); check(false, msg); } catch (e) { check(e instanceof InputError, `${msg}: "${(e as Error).message}"`); } };

const csv = readFileSync(new URL("../public/sample-drill-log.csv", import.meta.url), "utf8");
const out = checkCsv({ csv });
check(out.issues.length === 11 && out.rates.issues === 11, `sample: 11 findings (got ${out.issues.length})`);
check(out.holes.length === 3 && out.rates.metres > 0 && out.rates.per100m !== null, `per-hole stats and rates (${out.rates.per100m}/100 m)`);
check(out.byType.reduce((a, t) => a + t.count, 0) === 11 && out.byType.every((t) => t.label), "counts by type add up, with labels");

// Real-world headers: title rows, aliases, different order.
const rows = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true }).data;
const aliased = "Drill log export\n\n" + Papa.unparse(rows.map((r) => ({ Type: r.sample_type, Hole: r.hole_id, SampleID: r.sample_id, From: r.from_m, To: r.to_m, Length: r.interval_m, "Rec%": r.recovery_pct, EOH: r.eoh_m })));
const a = checkCsv({ csv: aliased });
check(a.issues.length === 11, `aliased headers under title rows: same 11 findings (got ${a.issues.length})`);
check(a.firstLine === 4 && a.issues[0].line === out.issues[0].line + 2, `line numbers follow the file (first data line ${a.firstLine})`);
check(a.mapping.hole_id === "Hole" && a.mapping.recovery_pct === "Rec%", "mapping reported");

throws(() => checkCsv({ csv: "" }), "empty csv rejected");
throws(() => checkCsv({ csv: "a,b\n1,2" }), "missing columns named");
throws(() => checkCsv({ csv: "x".repeat(900_001) }), "oversized csv rejected");

// Options reach the rules. Standards can't be switched off (clamped to 2..500), so widen the
// spacing to the maximum: the sample's missing-standard finding goes, the rest stay.
const wide = checkCsv({ csv, options: { standardEvery: 500, duplicateEvery: 0 } });
check(!wide.issues.some((i) => i.code === "missing_standard"), "options are applied (standard spacing 500)");
check(wide.rates.issues < out.rates.issues, `options change the finding count (${out.rates.issues} → ${wide.rates.issues})`);

// Dispatch cross-check: drop one sample from a dispatch sheet built from the log.
const dispatch = Papa.unparse(rows.slice(1).map((r) => ({ sample_id: r.sample_id, sample_type: r.sample_type, from_m: r.from_m, to_m: r.to_m })));
const d = checkCsv({ csv, dispatchCsv: dispatch });
check(d.issues.some((i) => i.code === "not_dispatched"), "dispatch cross-check runs");

// Synthetic log → every planted error found at its line.
const g = syntheticCsv({ rows: 600, seed: 11, errorsPer30m: 1 });
const v = checkCsv({ csv: g.csv });
const missed = g.planted.filter((p) => !v.issues.some((i) => i.line === p.line && EXPECT[p.kind].includes(i.code as never)));
check(g.planted.length > 0 && missed.length === 0, `synthetic log: all ${g.planted.length} planted errors found (missed ${missed.length})`);
check(syntheticCsv({ rows: 99999 }).rows <= 2100, "synthetic size capped for tool results");
check(checkCsv({ csv: syntheticCsv({ rows: 300, seed: 3, errorsPer30m: 0 }).csv }).issues.length === 0, "clean synthetic log: zero findings");

// Listing is capped, counts are not.
const big = syntheticCsv({ rows: 2000, seed: 5, errorsPer30m: 5 });
const b = checkCsv({ csv: big.csv });
check(b.issues.length <= 300 && (b.rates.issues <= 300 || b.truncated), `listing capped at 300, total ${b.rates.issues}`);

process.exit(failed ? 1 : 0);
