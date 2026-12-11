// Map a file's own headers to the canonical columns (rules.ts). Common names
// are detected automatically; the user can correct the mapping in the demo,
// and it's remembered per browser for files with the same headers.
import { ALL_COLUMNS, type Column, type RawRow } from "./rules.ts";

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Known header names for each column, already squashed (lowercase, no spaces or punctuation). */
const ALIASES: Record<Column, string[]> = {
  hole_id: ["holeid", "hole", "holename", "holeno", "holenumber", "bhid", "drillhole", "drillholeid", "dhid", "collarid", "siteid"],
  from_m: ["fromm", "from", "depthfrom", "fromdepth", "mfrom", "frommetres", "frommeters", "start", "startdepth", "depthfromm"],
  to_m: ["tom", "to", "depthto", "todepth", "mto", "tometres", "tometers", "end", "enddepth", "depthtom"],
  interval_m: ["intervalm", "interval", "length", "lengthm", "len", "sampleinterval", "samplelength", "intervallength", "width", "metres", "meters"],
  sample_id: ["sampleid", "sample", "sampleno", "samplenumber", "sampnum", "sampno", "ticket", "ticketno", "ticketnumber", "bagno", "tag", "tagno"],
  sample_type: ["sampletype", "type", "sampcat", "samplecategory", "qctype", "qaqc", "qaqctype", "qc", "category", "class"],
  recovery_pct: ["recoverypct", "recovery", "recoverypercent", "rec", "recpct", "corerecovery", "recperc", "recoveryperc"],
  eoh_m: ["eohm", "eoh", "endofhole", "eohdepth", "totaldepth", "maxdepth", "holedepth", "finaldepth", "td"],
};

export type Mapping = Partial<Record<Column, string>>;

/** Best guess at which header holds each column. */
export function detect(headers: string[]): Mapping {
  const out: Mapping = {};
  const used = new Set<string>();
  for (const col of ALL_COLUMNS) {
    const exact = headers.find((h) => !used.has(h) && squash(h) === squash(col));
    const alias = exact ?? headers.find((h) => !used.has(h) && ALIASES[col].includes(squash(h)));
    if (alias !== undefined) { out[col] = alias; used.add(alias); }
  }
  return out;
}

/** Rename to canonical columns; unmapped columns are dropped (they never leave the browser). */
export function apply(records: RawRow[], map: Mapping): RawRow[] {
  const pairs = ALL_COLUMNS.flatMap((c) => (map[c] ? [[c, map[c]!] as const] : []));
  return records.map((r) => Object.fromEntries(pairs.map(([c, h]) => [c, String(r[h] ?? "")])));
}

/** Compact transport: one header row and arrays, instead of repeating keys on every row. */
export function pack(records: RawRow[]) {
  const columns = records.length ? Object.keys(records[0]) : [];
  return { columns, data: records.map((r) => columns.map((c) => r[c] ?? "")) };
}
export function unpack(columns: unknown, data: unknown): RawRow[] {
  if (!Array.isArray(columns) || !Array.isArray(data)) throw new Error("bad payload");
  const cols = columns.map(String).filter((c) => (ALL_COLUMNS as readonly string[]).includes(c));
  if (cols.length !== columns.length) throw new Error("bad columns");
  return data.map((row) => {
    if (!Array.isArray(row)) throw new Error("bad row");
    return Object.fromEntries(cols.map((c, i) => [c, String(row[i] ?? "")]));
  });
}

/** Key for remembering a mapping: the file's headers, sorted. */
export const signature = (headers: string[]) => [...headers].map((h) => h.trim()).sort().join("|");
