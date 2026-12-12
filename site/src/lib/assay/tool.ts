// The assay QA/QC checks as a single call, for agents (the MCP server) and tests:
// CSV text in, findings out. Same parsing as the browser demo, no model call,
// nothing stored.
import Papa from "papaparse";
import { fromGrid } from "../drilllog/parse.ts";
import { checkQc, detectQc, readRows, parseCrms, DEFAULT_QC, QC_REQUIRED, QC_LABELS, DUP_TYPES, type QcOptions, type DupType, type Crm } from "./qaqc.ts";
import { generateQc, SYNTHETIC_CRMS, SYNTHETIC_DL } from "./generate.ts";

export const MAX_QC_CHARS = 900_000;
export const MAX_QC_ROWS = 20_000;
const MAX_LISTED = 300;

export class QcInputError extends Error {}

const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined;
};

/** Accepts partial, loosely typed options (from an agent) and keeps only sane values. */
export function cleanQcOptions(raw: Record<string, unknown> | undefined): QcOptions {
  const o: QcOptions = { ...DEFAULT_QC, dupLimit: { ...DEFAULT_QC.dupLimit } };
  if (!raw || typeof raw !== "object") return o;
  o.detectionLimit = num(raw.detectionLimit, 1e-9, 1e6) ?? o.detectionLimit;
  o.warnSd = num(raw.warnSd, 0.5, 10) ?? o.warnSd;
  o.failSd = Math.max(o.warnSd, num(raw.failSd, 0.5, 10) ?? o.failSd);
  o.blankWarn = num(raw.blankWarn, 1, 1000) ?? o.blankWarn;
  o.blankFail = Math.max(o.blankWarn, num(raw.blankFail, 1, 1000) ?? o.blankFail);
  o.dupMinMultiple = num(raw.dupMinMultiple, 0, 1000) ?? o.dupMinMultiple;
  o.highGrade = num(raw.highGrade, 0, 1e6) ?? o.highGrade;
  o.biasPct = num(raw.biasPct, 0.1, 100) ?? o.biasPct;
  const d = raw.dupLimit as Record<string, unknown> | undefined;
  if (d && typeof d === "object") for (const t of DUP_TYPES) o.dupLimit[t as DupType] = num(d[t], 1, 500) ?? o.dupLimit[t as DupType];
  return o;
}

export function checkAssayCsv(input: { csv: string; standards?: string; options?: Record<string, unknown> }) {
  if (typeof input.csv !== "string" || !input.csv.trim()) throw new QcInputError("csv is empty: pass the lab results as CSV text with a header row.");
  if (input.csv.length > MAX_QC_CHARS) throw new QcInputError(`csv is over ${MAX_QC_CHARS.toLocaleString("en")} characters.`);
  const parsed = Papa.parse<string[]>(input.csv.replace(/^﻿/, ""), { header: false, skipEmptyLines: false });
  const p = fromGrid(parsed.data, 0, detectQc);
  const headers = Object.keys(p.records[0] ?? {});
  const mapping = detectQc(headers);
  const missing = QC_REQUIRED.filter((c) => !mapping[c]);
  if (missing.length) throw new QcInputError(`Couldn't find these columns: ${missing.join(", ")}. Found headers: ${headers.join(", ") || "(none)"}.`);
  if (p.records.length > MAX_QC_ROWS) throw new QcInputError(`${p.records.length.toLocaleString("en")} rows is over the ${MAX_QC_ROWS.toLocaleString("en")}-row limit.`);

  let crms: Crm[] = SYNTHETIC_CRMS, crmErrors: string[] = [];
  if (typeof input.standards === "string" && input.standards.trim()) ({ crms, errors: crmErrors } = parseCrms(input.standards));
  const o = cleanQcOptions(input.options);
  const res = checkQc(readRows(p.records, mapping, p.firstLine, o.detectionLimit), crms, o);
  const errors = res.issues.filter((i) => i.severity === "error").length;
  const byType = Object.entries(res.issues.reduce<Record<string, number>>((a, i) => ((a[i.code] = (a[i.code] ?? 0) + 1), a), {}))
    .map(([code, count]) => ({ code, label: QC_LABELS[code as keyof typeof QC_LABELS], count })).sort((a, b) => b.count - a.count);
  return {
    summary: res.issues.length ? `${res.issues.length} QA/QC finding${res.issues.length === 1 ? "" : "s"} in ${res.rows} rows: ${errors} error${errors === 1 ? "" : "s"}, ${res.issues.length - errors} warning${res.issues.length - errors === 1 ? "" : "s"}.` : `No QA/QC findings in ${res.rows} rows.`,
    rows: res.rows,
    firstLine: p.firstLine,
    mapping,
    standardsUsed: crms.map((c) => c.id),
    standardsTableErrors: crmErrors,
    counts: res.counts,
    standards: res.crms.map(({ points, ...c }) => ({ ...c, mean: c.mean === null ? null : round(c.mean, 4), biasPct: c.biasPct === null ? null : round(c.biasPct, 2) })),
    blanks: res.blanks,
    duplicates: res.dups.map(({ points, ...d }) => ({ ...d, pct: d.pct === null ? null : round(d.pct, 1) })),
    byType,
    issues: res.issues.slice(0, MAX_LISTED),
    truncated: res.issues.length > MAX_LISTED,
    notes: res.notes,
  };
}

/** A synthetic batch as CSV, with the made-up standards table it was generated against. */
export function syntheticAssayCsv(o: { primaries?: unknown; seed?: unknown; plants?: unknown }) {
  const primaries = Math.min(1500, Math.max(60, Math.round(Number(o.primaries) || 300)));
  const seed = Number.isFinite(Number(o.seed)) ? Math.trunc(Number(o.seed)) : 11;
  const plants = Math.min(60, Math.max(0, Math.round(Number(o.plants ?? Math.round(primaries / 40)))));
  const g = generateQc({ primaries, seed, plants });
  return {
    csv: Papa.unparse(g.records),
    rows: g.records.length,
    standards: SYNTHETIC_CRMS.map((c) => `${c.id}, ${c.expected}, ${c.sd}`).join("\n"),
    detectionLimit: SYNTHETIC_DL,
    planted: g.planted,
  };
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
