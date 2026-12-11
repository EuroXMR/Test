// Optional cross-check between the drill log and the lab dispatch sheet.
// Rules only (no AI): every sample in the log should be on the dispatch sheet
// and vice versa, with the same depths and sample type where both give them.
import type { Issue, RawRow, Row } from "./rules.ts";
import { detect } from "./columns.ts";
import { InputError, canonicalType } from "./rules.ts";

const TOL = 0.01;
const num = (v: string | undefined) => {
  const t = (v ?? "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export function crossCheck(log: Row[], dispatch: RawRow[], firstLine = 2): Issue[] {
  if (!dispatch.length) throw new InputError("The dispatch sheet has no data rows.");
  const map = detect(Object.keys(dispatch[0]));
  if (!map.sample_id) throw new InputError(`The dispatch sheet needs a sample ID column (found: ${Object.keys(dispatch[0]).join(", ")}).`);
  const issues: Issue[] = [];
  const disp = new Map<string, { line: number; r: RawRow }>();
  dispatch.forEach((r, i) => {
    const id = String(r[map.sample_id!] ?? "").trim();
    if (id && !disp.has(id)) disp.set(id, { line: i + firstLine, r });
  });
  const inLog = new Set<string>();
  for (const row of log) {
    if (!row.sampleId) continue;
    inLog.add(row.sampleId);
    const d = disp.get(row.sampleId);
    if (!d) {
      issues.push({ line: row.line, hole: row.hole, code: "not_dispatched", severity: "error", issue: "Not on the dispatch sheet",
        explanation: `${row.sampleId} is in the drill log but not on the dispatch sheet, so it may never reach the lab.` });
      continue;
    }
    const diffs: string[] = [];
    const g = (c: keyof typeof map) => (map[c] ? String(d.r[map[c]!] ?? "") : undefined);
    const dHole = g("hole_id")?.trim();
    if (dHole && row.hole && dHole !== row.hole) diffs.push(`hole_id ${dHole} (log: ${row.hole})`);
    const dFrom = num(g("from_m")), dTo = num(g("to_m"));
    if (dFrom !== null && row.from !== null && Math.abs(dFrom - row.from) > TOL) diffs.push(`from_m ${dFrom} (log: ${row.from})`);
    if (dTo !== null && row.to !== null && Math.abs(dTo - row.to) > TOL) diffs.push(`to_m ${dTo} (log: ${row.to})`);
    const dType = g("sample_type")?.trim() ? canonicalType(g("sample_type")!) : undefined;
    if (dType && row.type && dType !== row.type) diffs.push(`sample_type ${dType} (log: ${row.type})`);
    if (diffs.length) {
      issues.push({ line: row.line, hole: row.hole, code: "dispatch_mismatch", severity: "error", issue: "Differs from the dispatch sheet",
        explanation: `${row.sampleId}: dispatch sheet line ${d.line} says ${diffs.join("; ")}. The lab result would be filed against the wrong interval.` });
    }
  }
  for (const [id, d] of disp) {
    if (inLog.has(id)) continue;
    issues.push({ line: d.line, hole: g2(d.r, map.hole_id), code: "not_in_log", severity: "error", issue: "On the dispatch sheet but not in the log", source: "dispatch",
      explanation: `${id} (dispatch sheet line ${d.line}) has no row in the drill log: a bag with no interval, or a row missing from the log.` });
  }
  return issues;
}
const g2 = (r: RawRow, k: string | undefined) => (k ? String(r[k] ?? "").trim() : "");
