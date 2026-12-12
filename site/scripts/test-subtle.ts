// The anomalies used to measure the AI layer must be invisible to the rules:
// otherwise the measurement would credit the AI with what the rules already do.
import { normalise, validate } from "../src/lib/drilllog/rules.ts";
import { subtleLog, scoreObservations, SUBTLE_KINDS } from "../src/lib/drilllog/subtle.ts";

let failed = 0;
const check = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };

const kinds = new Map<string, number>();
for (const seed of [21, 22, 23, 24, 25, 26, 27, 28]) {
  const g = subtleLog({ rows: 400, seed, perKind: 2 });
  const res = validate(normalise(g.records, 2));
  for (const p of g.plants) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
  check(res.issues.length === 0, `seed ${seed}: ${g.plants.length} subtle anomalies planted, rules flag ${res.issues.length}${res.issues.length ? ": " + res.issues.slice(0, 3).map((i) => `${i.line} ${i.code}`).join(", ") : ""}`);
}
check(SUBTLE_KINDS.every((k) => (kinds.get(k) ?? 0) >= 8), `every kind planted (${[...kinds].map(([k, n]) => `${k} ${n}`).join(", ")})`);
const clean = subtleLog({ rows: 400, seed: 30, perKind: 0 });
check(clean.plants.length === 0 && validate(normalise(clean.records, 2)).issues.length === 0, "control log: nothing planted, nothing flagged");

// the anomalies really are there
const g = subtleLog({ rows: 400, seed: 21, perKind: 1 });
const at = (l: number) => g.records[l - 2];
const sl = g.plants.find((p) => p.kind === "sliver")!;
check(at(sl.lines[0]).interval_m === "0.15" && at(sl.lines[1]).interval_m === "1.85" && at(sl.lines[0]).to_m === at(sl.lines[1]).from_m, "sliver: 0.15 m then 1.85 m, depths still join");
const st = g.plants.find((p) => p.kind === "recovery_stuck")!;
check(new Set(Array.from({ length: 8 }, (_, k) => at(st.lines[0] + k).recovery_pct)).size === 1, "stuck: 8 equal recoveries in a row");
const sd = g.plants.find((p) => p.kind === "std_depths")!;
check(at(sd.lines[0]).sample_type === "STANDARD" && at(sd.lines[0]).from_m === at(sd.lines[0] - 1).from_m && at(sd.lines[0]).from_m !== "", "standard carries the previous sample's depths");
const dip = g.plants.find((p) => p.kind === "recovery_dip")!;
const hole = g.records.filter((r) => r.hole_id === dip.hole && r.sample_type === "PRIMARY").map((r) => Number(r.recovery_pct));
check(Number(at(dip.lines[0]).recovery_pct) === Math.min(...hole) && Number(at(dip.lines[0]).recovery_pct) > 70, `dip: lowest in its hole (${at(dip.lines[0]).recovery_pct} %), above 70 %`);

// scoring
const s = scoreObservations(g.plants, [
  { line: sl.lines[0], observation: "short sample", confidence: "medium" },
  { line: st.lines[0] + 3, observation: "repeated recovery", confidence: "low" },
  { line: 3, observation: "something else", confidence: "low" },
  { line: null, observation: "hole-wide note", confidence: "low" },
]);
check(s.found === 2 && s.total === 4 && s.elsewhere.length === 1 && s.holeWide.length === 1, "scoring: hits within the plant's lines ±1, others counted apart");

console.log(failed ? `\n${failed} failed` : "\nall passed");
if (failed) process.exit(1);
