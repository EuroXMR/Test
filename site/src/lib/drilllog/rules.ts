/**
 * Deterministic drill-log checks. Rules where rules work: everything here is
 * plain arithmetic and bookkeeping, so it runs instantly, in the browser and on
 * the server, without any AI. Claude is only asked to explain the findings and
 * look for anything these rules can't express.
 *
 * Canonical columns: hole_id, from_m, to_m, sample_id, sample_type (required);
 * interval_m, recovery_pct, eoh_m (optional). Other header names are mapped to
 * these in the browser first (columns.ts).
 */

export const REQUIRED_COLUMNS = ["hole_id", "from_m", "to_m", "sample_id", "sample_type"] as const;
export const OPTIONAL_COLUMNS = ["interval_m", "recovery_pct", "eoh_m"] as const;
export const ALL_COLUMNS = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS] as const;
export type Column = (typeof ALL_COLUMNS)[number];
export const SAMPLE_TYPES = ["PRIMARY", "DUPLICATE", "STANDARD", "BLANK"] as const;

export const MAX_ROWS = 10000;
export const TOL = 0.01; // metres; values are typed to the centimetre

/** QA/QC and recovery settings. The defaults are an example plan, not a real program's. */
export interface Options {
  /** a STANDARD at least every N counted samples */
  standardEvery: number;
  /** a DUPLICATE at least every N counted samples (0 = don't check) */
  duplicateEvery: number;
  /** a BLANK at least every N counted samples (0 = don't check) */
  blankEvery: number;
  /** which sample types count toward N */
  countTypes: string[];
  /** flag recovery below this percentage */
  recoveryMin: number;
  /** also flag recovery more than this many standard deviations below the hole's mean */
  recoverySd: number;
}
export const DEFAULT_OPTIONS: Options = {
  standardEvery: 20, duplicateEvery: 25, blankEvery: 0, countTypes: ["PRIMARY"], recoveryMin: 70, recoverySd: 3,
};
/** Kept for older imports. */
export const DEFAULT_STANDARD_EVERY = DEFAULT_OPTIONS.standardEvery;

/** Clamp untrusted settings (from the browser or a request body) to sane values. */
export function cleanOptions(o: Partial<Record<keyof Options, unknown>> | undefined): Options {
  const d = DEFAULT_OPTIONS;
  const int = (v: unknown, lo: number, hi: number, dflt: number, allowZero = false) => {
    const n = Number(v);
    if (!Number.isFinite(n) || v === "" || v === null || v === undefined) return dflt;
    if (allowZero && n === 0) return 0;
    return Math.min(hi, Math.max(lo, Math.round(n)));
  };
  const types = Array.isArray(o?.countTypes)
    ? (o!.countTypes as unknown[]).map((t) => String(t).toUpperCase()).filter((t) => (SAMPLE_TYPES as readonly string[]).includes(t) && t !== "STANDARD")
    : d.countTypes;
  const sd = Number(o?.recoverySd);
  return {
    standardEvery: int(o?.standardEvery, 2, 500, d.standardEvery),
    duplicateEvery: int(o?.duplicateEvery, 2, 500, d.duplicateEvery, true),
    blankEvery: int(o?.blankEvery, 2, 500, d.blankEvery, true),
    countTypes: types.length ? [...new Set(types)] : d.countTypes,
    recoveryMin: int(o?.recoveryMin, 0, 100, d.recoveryMin, true),
    recoverySd: Number.isFinite(sd) && sd >= 0 && sd <= 10 && o?.recoverySd !== "" ? sd : d.recoverySd,
  };
}

export type Severity = "error" | "warning";
export type IssueCode =
  | "to_before_from" | "interval_mismatch" | "gap" | "overlap" | "duplicate_id"
  | "id_out_of_sequence" | "id_skipped" | "recovery_out_of_range" | "low_recovery" | "deeper_than_eoh"
  | "missing_standard" | "missing_duplicate" | "missing_blank" | "bad_value"
  | "not_dispatched" | "not_in_log" | "dispatch_mismatch";

export const ISSUE_LABELS: Record<IssueCode, string> = {
  to_before_from: "to < from", interval_mismatch: "Interval mismatch", gap: "Gap", overlap: "Overlap",
  duplicate_id: "Duplicate ID", id_out_of_sequence: "ID out of sequence", id_skipped: "Skipped ID",
  recovery_out_of_range: "Recovery > 100 %", low_recovery: "Low recovery", deeper_than_eoh: "Past EOH",
  missing_standard: "Standard spacing", missing_duplicate: "Duplicate spacing", missing_blank: "Blank spacing",
  bad_value: "Unreadable row", not_dispatched: "Not dispatched", not_in_log: "Not in log", dispatch_mismatch: "Dispatch mismatch",
};

export interface Issue {
  /** Line number in the file (header is line 1), so it matches a spreadsheet. */
  line: number;
  hole: string;
  code: IssueCode;
  severity: Severity;
  issue: string;
  explanation: string;
  /** which file the line refers to; the drill log unless it says otherwise */
  source?: "log" | "dispatch";
}

export type RawRow = Record<string, string>;

export interface Row {
  line: number;
  hole: string;
  from: number | null;
  to: number | null;
  interval: number | null;
  sampleId: string;
  type: string;
  recovery: number | null;
  eoh: number | null;
}

export interface Result {
  rows: Row[];
  issues: Issue[];
  holes: string[];
  options: Options;
  /** @deprecated use options.standardEvery */
  standardEvery: number;
  /** how the input was interpreted, e.g. recovery read as a fraction */
  notes: string[];
}

export class InputError extends Error {}

// Placeholders real logs use for "no value".
const EMPTY = new Set(["", "-", "--", "na", "n/a", "nan", "null", "none", "nil", "nr", "ns", "#n/a", "."]);
/** A number as typed in a log: "12.5", "12.5 m", "95%", "12,5" (decimal comma); placeholders → null; anything else → NaN. */
const num = (v: string | undefined): number | null => {
  if (v === undefined) return null;
  let t = v.trim();
  if (EMPTY.has(t.toLowerCase())) return null;
  t = t.replace(/\s*(%|m|metres|meters)$/i, "");
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ""); // 1,050.5 (thousands)
  else if (/^-?\d+,\d+$/.test(t)) t = t.replace(",", "."); // 12,5 (decimal comma)
  const n = Number(t);
  return t !== "" && Number.isFinite(n) ? n : NaN;
};
const m = (n: number) => `${Number(n.toFixed(2))} m`;

/** Turn records with canonical column names into typed rows, or throw a readable InputError. */
/**
 * `firstLine` is the spreadsheet line of records[0] (2 when the header is line 1).
 * Blank records are skipped but still count, so line numbers match the file.
 */
export function normalise(records: RawRow[], firstLine = 2): Row[] {
  const filled = records.filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""));
  if (!filled.length) throw new InputError("The file has no data rows.");
  if (filled.length > MAX_ROWS) {
    throw new InputError(`The file has ${filled.length.toLocaleString("en")} rows; the demo accepts up to ${MAX_ROWS.toLocaleString("en")}.`);
  }
  const keys = Object.keys(records[0]);
  const index = new Map(keys.map((k) => [k.trim().toLowerCase(), k]));
  const missing = REQUIRED_COLUMNS.filter((c) => !index.has(c));
  if (missing.length) {
    throw new InputError(
      `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. ` +
      `Map your headers under "File format and settings", or use: ${REQUIRED_COLUMNS.join(", ")} (optional: ${OPTIONAL_COLUMNS.join(", ")}).`,
    );
  }
  const col = (k: string) => index.get(k);
  const [cHole, cFrom, cTo, cInt, cId, cType, cRec, cEoh] =
    ["hole_id", "from_m", "to_m", "interval_m", "sample_id", "sample_type", "recovery_pct", "eoh_m"].map(col);
  const get = (r: RawRow, k: string | undefined) => (k === undefined ? undefined : String(r[k] ?? ""));
  const rows: Row[] = [];
  records.forEach((r, i) => {
    if (!Object.values(r).some((v) => String(v ?? "").trim() !== "")) return;
    rows.push({
    line: i + firstLine,
    hole: (get(r, cHole) ?? "").trim(),
    from: num(get(r, cFrom)),
    to: num(get(r, cTo)),
    interval: num(get(r, cInt)),
    sampleId: (get(r, cId) ?? "").trim(),
    type: canonicalType(get(r, cType) ?? ""),
    recovery: num(get(r, cRec)),
    eoh: num(get(r, cEoh)),
    });
  });
  return rows;
}

// Common ways real logs write the sample type, squashed (upper case, no spaces or punctuation).
const TYPE_ALIASES: Record<string, (typeof SAMPLE_TYPES)[number]> = Object.fromEntries([
  ...["PRIMARY", "PRIM", "P", "ORIG", "ORIGINAL", "ROUTINE", "RTN", "SAMPLE", "SAMP", "NORMAL", "REG", "REGULAR", "CORE", "HALFCORE"].map((k) => [k, "PRIMARY"]),
  ...["DUPLICATE", "DUP", "DUPL", "D", "FD", "FDUP", "FIELDDUP", "FIELDDUPLICATE", "CD", "COREDUP", "QUARTERCORE", "RESPLIT", "SPLIT", "REP", "REPEAT"].map((k) => [k, "DUPLICATE"]),
  ...["STANDARD", "STD", "STND", "CRM", "REF", "REFERENCE", "STDS", "CERTIFIED", "CRMSTD"].map((k) => [k, "STANDARD"]),
  ...["BLANK", "BLK", "BL", "B", "BLNK", "FIELDBLANK", "FB", "COARSEBLANK"].map((k) => [k, "BLANK"]),
]);
/** "Std", "CRM", "F-DUP"… → STANDARD / DUPLICATE; unknown values are kept as typed (and reported). */
export const canonicalType = (t: string) => { const k = t.trim().toUpperCase(); return TYPE_ALIASES[k.replace(/[^A-Z0-9]/g, "")] ?? k; };

/** Split a sample ID into prefix and trailing number ("SMP-10023" → ["SMP-", 10023]). */
export const idParts = (id: string): [string, number, number] | null => {
  const mm = id.match(/^(.*?)(\d+)\s*$/);
  return mm ? [mm[1], Number(mm[2]), mm[2].length] : null;
};

/**
 * Interval geometry and end-of-hole checks for one hole's rows: to < from, interval mismatch,
 * gaps, overlaps, sampled past EOH. Exported so fix proposals can re-run exactly these rules.
 */
export function holeGeometry(hr: Row[]): Issue[] {
  const issues: Issue[] = [];
  const add = (r: Row, code: IssueCode, severity: Severity, issue: string, explanation: string) =>
    issues.push({ line: r.line, hole: r.hole, code, severity, issue, explanation });
  // Interval geometry: primaries only. Duplicates repeat their parent's
  // interval; standards and blanks have no depth.
  const prim = (hr.filter((r) => r.type === "PRIMARY") as (Row & { from: number; to: number })[])
    .slice().sort((a, b) => Math.min(a.from, a.to) - Math.min(b.from, b.to) || a.line - b.line);
  let lastTo: number | null = null;
  let lastLine = 0;
  for (const r of prim) {
    let lo = r.from, hi = r.to;
    if (r.to < r.from - TOL) {
      add(r, "to_before_from", "error", "to_m is less than from_m",
        `The interval runs backwards (${m(r.from)} → ${m(r.to)}). Most likely the two depths were typed in the wrong columns.`);
      [lo, hi] = [r.to, r.from]; // keep checking continuity with the likely intended interval
    } else if (r.interval !== null && Math.abs(r.interval - (r.to - r.from)) > TOL) {
      add(r, "interval_mismatch", "error", "interval_m doesn't match to_m − from_m",
        `${m(r.to)} − ${m(r.from)} = ${m(r.to - r.from)}, but interval_m says ${m(r.interval)}. One of the three numbers is wrong.`);
    }
    if (lastTo !== null) {
      if (lo > lastTo + TOL) {
        add(r, "gap", "warning", "Gap between intervals",
          `${m(lo - lastTo)} unsampled between ${m(lastTo)} (line ${lastLine}) and ${m(lo)}. Either a sample is missing from the sheet or the depth was mistyped.`);
      } else if (lo < lastTo - TOL) {
        add(r, "overlap", "error", "Overlapping intervals",
          `Starts at ${m(lo)} but the previous interval (line ${lastLine}) ends at ${m(lastTo)}. The same core would be counted twice.`);
      }
    }
    lastTo = hi;
    lastLine = r.line;
  }

  // Stated end-of-hole depth.
  const stated = hr.map((r) => r.eoh).find((v): v is number => v !== null && !Number.isNaN(v));
  if (stated !== undefined && prim.length) {
    const deepest = prim.reduce((a, r) => (Math.max(r.from, r.to) > Math.max(a.from, a.to) ? r : a));
    const depth = Math.max(deepest.from, deepest.to);
    if (depth > stated + TOL) {
      add(deepest, "deeper_than_eoh", "error", "Sampled deeper than end of hole",
        `Samples reach ${m(depth)} but the stated end-of-hole depth is ${m(stated)}. Either EOH or the last depths are wrong.`);
    }
  }
  return issues;
}

export function validate(rows: Row[], opts: Partial<Options> | number = {}): Result {
  const o: Options = typeof opts === "number" ? { ...DEFAULT_OPTIONS, standardEvery: opts } : { ...DEFAULT_OPTIONS, ...opts };
  const issues: Issue[] = [];
  const notes: string[] = [];
  const recVals = rows.map((r) => r.recovery).filter((v): v is number => v !== null && !Number.isNaN(v));
  if (recVals.length >= 3 && recVals.every((v) => v >= 0 && v <= 1) && recVals.some((v) => v > 0 && v < 1)) {
    rows = rows.map((r) => (r.recovery === null || Number.isNaN(r.recovery) ? r : { ...r, recovery: Math.round(r.recovery * 1000) / 10 }));
    notes.push("Recovery looks like a fraction (0–1), so it was read as a percentage.");
  }
  const add = (r: Row, code: IssueCode, severity: Severity, issue: string, explanation: string) =>
    issues.push({ line: r.line, hole: r.hole, code, severity, issue, explanation });

  // --- per-row value checks -------------------------------------------------
  const badRows = new Set<number>();
  for (const r of rows) {
    const problems: string[] = [];
    if (!r.hole) problems.push("hole_id is empty");
    if (!r.sampleId) problems.push("sample_id is empty");
    if (!(SAMPLE_TYPES as readonly string[]).includes(r.type)) {
      problems.push(`sample_type "${r.type || "(empty)"}" isn't a type the demo knows (${SAMPLE_TYPES.join(", ")}, or common short forms like STD, CRM, DUP, BLK)`);
    }
    for (const [k, v] of [["from_m", r.from], ["to_m", r.to], ["interval_m", r.interval], ["recovery_pct", r.recovery], ["eoh_m", r.eoh]] as const) {
      if (Number.isNaN(v)) problems.push(`${k} is not a number`);
    }
    // Only primaries need depths: many logs leave duplicates, standards and blanks without them.
    if (r.type === "PRIMARY" && (r.from === null || r.to === null)) problems.push("from_m/to_m are empty");
    if (problems.length) {
      badRows.add(r.line);
      add(r, "bad_value", "error", "Unreadable row", `Can't check this row: ${problems.join("; ")}.`);
    }
  }
  const good = rows.filter((r) => !badRows.has(r.line));

  // --- sample IDs across the whole file -------------------------------------
  const seen = new Map<string, number>();
  const dupLines = new Set<number>();
  for (const r of good) {
    const first = seen.get(r.sampleId);
    if (first !== undefined) {
      dupLines.add(r.line);
      add(r, "duplicate_id", "error", "Duplicate sample ID",
        `${r.sampleId} is already used on line ${first}. Two bags with one ID means the lab result can be attached to the wrong interval.`);
    } else seen.set(r.sampleId, r.line);
  }
  // Ticket numbers should only go up. A backwards step usually means two
  // tickets were swapped; a number that never appears anywhere in the file
  // means a bag (or its row) may be missing.
  const present = new Map<string, Set<number>>(); // prefix → numbers used
  for (const r of good) {
    const p = idParts(r.sampleId);
    if (!p) continue;
    (present.get(p[0]) ?? present.set(p[0], new Set()).get(p[0])!).add(p[1]);
  }
  const maxBy = new Map<string, number>(); // hole + prefix → highest ticket so far
  for (const r of good) {
    if (dupLines.has(r.line)) continue;
    const p = idParts(r.sampleId);
    if (!p) continue;
    const [prefix, n, width] = p;
    const seqKey = `${r.hole}\u0000${prefix}`;
    const max = maxBy.get(seqKey);
    if (max !== undefined && n < max) {
      add(r, "id_out_of_sequence", "warning", "Sample ID out of sequence",
        `${r.sampleId} comes after a higher ID. Sample tickets should only go up; a backwards step usually means two tickets were swapped between bags.`);
    } else if (max !== undefined && n > max + 1) {
      const used = present.get(prefix)!;
      const absent: number[] = [];
      for (let k = max + 1; k < n && absent.length <= 20; k++) if (!used.has(k)) absent.push(k);
      if (absent.length) {
        const fmt = (k: number) => `${prefix}${String(k).padStart(width, "0")}`;
        const list = absent.length > 20 ? `${fmt(max + 1)} to ${fmt(n - 1)}` : absent.length > 3 ? `${absent.length} tickets (${fmt(absent[0])} to ${fmt(absent[absent.length - 1])})` : absent.map(fmt).join(", ");
        add(r, "id_skipped", "warning", "Skipped sample ID",
          `${list} ${absent.length === 1 ? "is" : "are"} missing from the file between the previous ticket and ${r.sampleId}. Could be a voided ticket, or a bag and its row that went missing; worth checking against the ticket book.`);
      }
    }
    maxBy.set(seqKey, max === undefined ? n : Math.max(max, n));
  }

  // --- per-hole checks ------------------------------------------------------
  const byHole = new Map<string, Row[]>();
  for (const r of good) (byHole.get(r.hole) ?? byHole.set(r.hole, []).get(r.hole)!).push(r);
  const holes = [...byHole.keys()];
  const counted = new Set(o.countTypes);

  for (const [, hr] of byHole) {
    // Recovery: impossible values are errors; low values are warnings.
    const recs: number[] = [];
    for (const r of hr) {
      if (r.recovery === null) continue;
      if (r.recovery < 0 || r.recovery > 100) {
        add(r, "recovery_out_of_range", "error", "Recovery outside 0–100 %",
          `Recovery is ${r.recovery} %. You can't recover more core than you drilled, so this is a typing error or the run length is wrong.`);
      } else if (r.type === "PRIMARY") recs.push(r.recovery);
    }
    const mean = recs.reduce((a, b) => a + b, 0) / (recs.length || 1);
    const sd = Math.sqrt(recs.reduce((a, b) => a + (b - mean) ** 2, 0) / (recs.length || 1));
    for (const r of hr) {
      if (r.type !== "PRIMARY" || r.recovery === null || r.recovery < 0 || r.recovery > 100) continue;
      if (o.recoveryMin > 0 && r.recovery < o.recoveryMin) {
        add(r, "low_recovery", "warning", "Low core recovery",
          `Recovery is ${r.recovery} %, below the ${o.recoveryMin} % threshold. Broken or lost core, or a typo; low recovery can bias the assay for this interval.`);
      } else if (o.recoverySd > 0 && recs.length >= 10 && sd > 0 && r.recovery < mean - o.recoverySd * sd) {
        add(r, "low_recovery", "warning", "Recovery unusually low for this hole",
          `Recovery is ${r.recovery} %, more than ${o.recoverySd} standard deviations below this hole's mean of ${mean.toFixed(1)} %. Check the run length and the core tray.`);
      }
    }

    issues.push(...holeGeometry(hr));

    // QA/QC insertion: a STANDARD (and optionally a DUPLICATE / BLANK) at least
    // every N counted samples. By default only PRIMARY samples count, so field
    // duplicates and blanks don't push a standard "late".
    const plans: [string, number, IssueCode, string][] = [
      ["STANDARD", o.standardEvery, "missing_standard", "Expected a standard here"],
      ["DUPLICATE", o.duplicateEvery, "missing_duplicate", "Expected a duplicate here"],
      ["BLANK", o.blankEvery, "missing_blank", "Expected a blank here"],
    ];
    for (const [type, every, code, title] of plans) {
      if (!every) continue;
      const what = o.countTypes.length === 1 ? `${o.countTypes[0].toLowerCase()} samples` : `samples (${o.countTypes.join(", ").toLowerCase()})`;
      let run = 0;
      let runStart: Row | null = null;
      for (const r of hr) {
        if (r.type === type) { run = 0; runStart = null; continue; }
        if (!counted.has(r.type)) continue;
        if (run === 0) runStart = r;
        run++;
        if (run === every + 1) {
          add(r, code, "warning", title,
            `${every} ${what} since ${runStart ? `line ${runStart.line}` : "the start of the hole"} without a ${type}. The insertion plan set for this check expects one every ${every}.`);
        }
      }
    }
  }

  issues.sort((a, b) => a.line - b.line);
  return { rows, issues, holes, options: o, standardEvery: o.standardEvery, notes };
}

/** One-line summary, e.g. "9 issues found in 123 rows (6 errors, 3 warnings)". */
export function summarise(res: { rows: unknown[]; issues: Issue[] }) {
  const n = res.issues.length;
  const e = res.issues.filter((i) => i.severity === "error").length;
  const rowsWord = `${res.rows.length.toLocaleString("en")} row${res.rows.length === 1 ? "" : "s"}`;
  if (!n) return `No issues found in ${rowsWord}.`;
  return `${n} issue${n === 1 ? "" : "s"} found in ${rowsWord} (${e} error${e === 1 ? "" : "s"}, ${n - e} warning${n - e === 1 ? "" : "s"}).`;
}

/** True when most rows couldn't be read: usually a wrong column mapping. The AI review is skipped then. */
export function mostlyUnreadable(res: { rows: unknown[]; issues: Issue[] }) {
  const bad = res.issues.filter((i) => i.code === "bad_value").length;
  return bad > 5 && bad > res.rows.length * 0.2;
}
