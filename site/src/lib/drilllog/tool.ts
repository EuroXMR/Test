// The rule engine as a single call, for agents (the MCP server) and tests:
// CSV text in, findings out. Same parsing as the browser (header row found
// among the first 20 rows, aliases mapped, line numbers kept), same rules,
// no model call and nothing stored.
import Papa from "papaparse";
import { generate, type GenOptions } from "./generate.ts";
import { fromGrid } from "./parse.ts";
import { detect, apply } from "./columns.ts";
import { normalise, validate, cleanOptions, summarise, mostlyUnreadable, ISSUE_LABELS, REQUIRED_COLUMNS, MAX_ROWS, InputError, type Issue, type Options, type Column } from "./rules.ts";
import { crossCheck } from "./dispatch.ts";
import { rates, perHole } from "./stats.ts";
import { proposeFixes } from "./fixes.ts";

export const MAX_CSV_CHARS = 900_000;   // per sheet; both together stay under the 2 MB request cap
export const MAX_LISTED = 300;          // findings listed in full; counts always cover all

export interface CheckInput { csv: string; dispatchCsv?: string; options?: Partial<Record<keyof Options, unknown>> }

export interface CheckOutput {
  summary: string;
  rows: number;
  firstLine: number;
  mapping: Partial<Record<Column, string>>;
  notes: string[];
  rates: { metres: number; holes: number; issues: number; per100m: number | null; perHole: number | null };
  byType: { code: string; label: string; count: number }[];
  holes: { hole: string; metres: number; samples: number; errors: number; warnings: number }[];
  issues: { line: number; hole: string; code: string; severity: string; issue: string; explanation: string; source: string }[];
  truncated: boolean;
  /** suggested depth and interval fixes; nothing is applied, a person decides */
  proposals: { line: number; hole: string; edits: { field: string; column: string; before: string; after: string }[]; clears: { line: number; code: string }[]; reason: string }[];
  unreadable: boolean;
}

function grid(text: string) {
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { header: false, skipEmptyLines: false });
  return fromGrid(parsed.data);
}

export function checkCsv(input: CheckInput): CheckOutput {
  if (typeof input.csv !== "string" || !input.csv.trim()) throw new InputError("csv is empty: pass the drill log as CSV text with a header row.");
  if (input.csv.length > MAX_CSV_CHARS || (input.dispatchCsv?.length ?? 0) > MAX_CSV_CHARS) throw new InputError(`csv is over ${MAX_CSV_CHARS.toLocaleString("en")} characters.`);

  const p = grid(input.csv);
  const headers = Object.keys(p.records[0] ?? {});
  const mapping = detect(headers);
  const missing = REQUIRED_COLUMNS.filter((c) => !mapping[c]);
  if (missing.length) throw new InputError(`Couldn't find these columns: ${missing.join(", ")}. Found headers: ${headers.join(", ") || "(none)"}.`);
  if (p.records.length > MAX_ROWS) throw new InputError(`${p.records.length.toLocaleString("en")} rows is over the ${MAX_ROWS.toLocaleString("en")}-row limit.`);

  const canonical = apply(p.records, mapping);
  const res = validate(normalise(canonical, p.firstLine), cleanOptions(input.options));
  let issues: Issue[] = res.issues;
  if (input.dispatchCsv?.trim()) {
    const d = grid(input.dispatchCsv);
    issues = [...issues, ...crossCheck(res.rows, d.records, d.firstLine)].sort((a, b) => a.line - b.line);
  }
  const r = rates(res, issues);
  const all = { ...res, issues };
  return {
    summary: summarise(all),
    rows: res.rows.length,
    firstLine: p.firstLine,
    mapping,
    notes: res.notes,
    rates: { metres: round(r.metres), holes: r.holes, issues: r.issues, per100m: r.per100m === null ? null : round(r.per100m), perHole: r.perHole === null ? null : round(r.perHole) },
    byType: r.byType.map((t) => ({ code: t.code, label: ISSUE_LABELS[t.code], count: t.count })),
    holes: perHole(all).map((h) => ({ hole: h.hole, metres: round(h.metres), samples: h.samples, errors: h.errors, warnings: h.warnings })),
    issues: issues.slice(0, MAX_LISTED).map((i) => ({ line: i.line, hole: i.hole, code: i.code, severity: i.severity, issue: i.issue, explanation: i.explanation, source: i.source ?? "log" })),
    truncated: issues.length > MAX_LISTED,
    proposals: mostlyUnreadable(all) ? [] : proposeFixes(res, canonical, p.firstLine).slice(0, MAX_LISTED).map((x) => ({
      line: x.line, hole: x.hole, clears: x.clears, reason: x.reason,
      edits: x.edits.map((e) => ({ field: e.field, column: mapping[e.field] ?? e.field, before: e.before, after: e.after })),
    })),
    unreadable: mostlyUnreadable(all),
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

/** A synthetic log as CSV (for agents that want something to check). Capped small: it goes back in a tool result. */
export function syntheticCsv(o: GenOptions & { rows?: number }) {
  const rows = Math.min(2000, Math.max(50, Math.round(Number(o.rows) || 300)));
  const seed = Number.isFinite(Number(o.seed)) ? Math.trunc(Number(o.seed)) : 7;
  const errorsPer30m = Math.min(5, Math.max(0, Number(o.errorsPer30m ?? 1)));
  const g = generate({ rows, seed, errorsPer30m });
  return { csv: Papa.unparse(g.records), rows: g.records.length, holes: g.holes, metres: Math.round(g.metres), planted: g.planted.map((p) => ({ line: p.line, hole: p.hole, kind: p.kind })) };
}
