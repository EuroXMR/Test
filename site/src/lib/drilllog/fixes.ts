// Proposed fixes, for a person to accept or reject. Nothing here changes data
// on its own: it only suggests, and only where the sheet itself shows the
// answer. Scope is deliberately narrow: depths and interval lengths of
// PRIMARY rows. Sample IDs, recovery, QA/QC spacing and end-of-hole depths
// need the core trays or the ticket book, so they're never "fixed" here.
//
// How a proposal is earned:
//   1. For each row involved in a depth finding, try every single-number
//      change the row's own numbers or its neighbours suggest (swap from/to,
//      interval = to − from, to = from + interval, from = to − interval,
//      from = previous to, to = next from).
//   2. Re-run the real depth rules (holeGeometry) on the hole with that
//      change. Keep it only if it clears at least one finding and adds none.
//   3. If two different changes tie for a row, or two rows compete for the
//      same finding, it's ambiguous: no proposal, a person decides.
import { holeGeometry, TOL, type IssueCode, type RawRow, type Result, type Row } from "./rules.ts";
import type { Mapping } from "./columns.ts";

export type DepthField = "from_m" | "to_m" | "interval_m";
export interface Edit { line: number; field: DepthField; before: string; after: string }
export interface Proposal {
  /** stable key for decisions: line, fields and new values */
  id: string;
  line: number;
  hole: string;
  edits: Edit[];
  /** the findings this change clears, re-checked by the rules */
  clears: { line: number; code: IssueCode }[];
  reason: string;
}
export type Decision = "accepted" | "rejected";

const GEOMETRY = new Set<IssueCode>(["to_before_from", "interval_mismatch", "gap", "overlap", "deeper_than_eoh"]);
const MAX_PROPOSALS = 2000;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const near = (a: number, b: number) => Math.abs(a - b) <= TOL;
const m = (n: number) => `${Number(n.toFixed(2))} m`;
const key = (i: { line: number; code: string }) => `${i.line}:${i.code}`;

type Prim = Row & { from: number; to: number };
type Patch = { from?: number; to?: number; interval?: number };

/** Write a number the way the row already writes its depths: same decimals, decimal comma if it uses one. */
export function formatLike(n: number, samples: string[]): string {
  let dec = 0, comma = false;
  for (const s of samples) {
    const t = (s ?? "").trim();
    if (/^-?\d+,\d+$/.test(t)) comma = true;
    const d = /[.,](\d+)\s*(m|%)?$/i.exec(t);
    if (d && !/^-?\d{1,3}(,\d{3})+$/.test(t)) dec = Math.max(dec, d[1].length);
  }
  const need = (String(Number(n.toFixed(3))).split(".")[1] ?? "").length; // never drop real precision
  const out = n.toFixed(Math.min(3, Math.max(dec, need)));
  return comma ? out.replace(".", ",") : out;
}

function describe(r: Prim, patch: Patch, prev: Prim | undefined, next: Prim | undefined): string {
  const from = patch.from ?? r.from, to = patch.to ?? r.to;
  const joinsPrev = !prev || near(prev.to, from), joinsNext = !next || near(next.from, to);
  const joins = joinsPrev && joinsNext ? (prev || next ? " and joins the intervals either side" : "") : "";
  if (patch.from !== undefined && patch.to !== undefined) {
    const fits = r.interval !== null && near(r.interval, to - from) ? `, matches interval_m (${m(r.interval)})` : "";
    return `from_m and to_m look swapped. Swapped back, the interval runs forwards${fits}${joins}.`;
  }
  if (patch.interval !== undefined) {
    return `interval_m should be to_m − from_m = ${m(patch.interval)}. Both depths${joinsPrev && joinsNext ? " join the intervals either side" : " are consistent with the rest of the hole"}, so interval_m is the number that's off.`;
  }
  if (patch.to !== undefined) {
    const own = r.interval !== null && near(r.from + r.interval, to) ? `from_m + interval_m = ${m(to)}` : "";
    const nb = next && near(next.from, to) ? "where the next interval starts" : "";
    return `to_m should be ${m(to)}: ${[own, nb].filter(Boolean).join(", which is also ") || "it then fits the hole"}. Looks like a typo in to_m.`;
  }
  const own = r.interval !== null && near(r.to - r.interval, from) ? `to_m − interval_m = ${m(from)}` : "";
  const nb = prev && near(prev.to, from) ? "where the previous interval ends" : "";
  return `from_m should be ${m(from)}: ${[own, nb].filter(Boolean).join(", which is also ") || "it then fits the hole"}. Looks like a typo in from_m.`;
}

/**
 * Proposals for one validation result. `canonical` is the file mapped to the canonical
 * columns (raw strings), `firstLine` the file line of canonical[0].
 */
export function proposeFixes(res: Result, canonical: RawRow[], firstLine: number): Proposal[] {
  const bad = new Set(res.issues.filter((i) => i.code === "bad_value").map((i) => i.line));
  const holes = new Set(res.issues.filter((i) => GEOMETRY.has(i.code) && (i.source ?? "log") === "log").map((i) => i.hole));
  const byHole = new Map<string, Row[]>();
  for (const r of res.rows) if (!bad.has(r.line) && holes.has(r.hole)) (byHole.get(r.hole) ?? byHole.set(r.hole, []).get(r.hole)!).push(r);

  const out: Proposal[] = [];
  for (const [hole, hr] of byHole) {
    const base = holeGeometry(hr);
    if (!base.length) continue;
    const baseKeys = new Set(base.map(key));
    const prim = (hr.filter((r) => r.type === "PRIMARY") as Prim[])
      .slice().sort((a, b) => Math.min(a.from, a.to) - Math.min(b.from, b.to) || a.line - b.line);
    const at = new Map(prim.map((r, k) => [r.line, k]));

    // rows worth trying: every row with a depth finding, and the row before a gap or overlap
    const lines = new Set<number>();
    for (const i of base) {
      lines.add(i.line);
      const k = at.get(i.line);
      if ((i.code === "gap" || i.code === "overlap") && k !== undefined && k > 0) lines.add(prim[k - 1].line);
    }

    type Cand = { r: Prim; patch: Patch; cleared: string[] };
    const best: Cand[] = [];
    for (const line of lines) {
      const k = at.get(line);
      if (k === undefined) continue;
      const r = prim[k], prev = prim[k - 1], next = prim[k + 1];
      const patches: Patch[] = [];
      if (r.to < r.from - TOL) patches.push({ from: r.to, to: r.from });
      if (r.interval !== null) {
        patches.push({ interval: r3(r.to - r.from) }, { to: r3(r.from + r.interval) }, { from: r3(r.to - r.interval) });
      }
      if (prev && prev.to >= prev.from) patches.push({ from: prev.to });
      if (next && next.to >= next.from) patches.push({ to: next.from });

      const seen = new Set<string>();
      const ok: Cand[] = [];
      for (const patch of patches) {
        const sig = JSON.stringify(patch);
        if (seen.has(sig)) continue;
        seen.add(sig);
        if (Object.entries(patch).every(([f, v]) => near(r[f as keyof Patch] ?? NaN, v as number))) continue; // no change
        if ((patch.interval ?? 0) < 0) continue;
        const after = holeGeometry(hr.map((x) => (x.line === r.line ? { ...x, ...patch } : x)));
        const afterKeys = new Set(after.map(key));
        if (after.some((i) => !baseKeys.has(key(i)))) continue; // adds a finding: rejected
        const cleared = [...baseKeys].filter((kk) => !afterKeys.has(kk));
        if (cleared.length) ok.push({ r, patch, cleared });
      }
      if (!ok.length) continue;
      const top = Math.max(...ok.map((c) => c.cleared.length));
      const winners = ok.filter((c) => c.cleared.length === top);
      // two different changes explain the row equally well: a person decides
      const values = new Set(winners.map((c) => JSON.stringify({ ...{ from: r.from, to: r.to, interval: r.interval }, ...c.patch })));
      if (values.size === 1) best.push(winners[0]);
    }

    // two rows competing for the same finding: keep the one that clears more; a tie is ambiguous
    const keep = best.filter((c) => !best.some((o) => o !== c && o.cleared.some((kk) => c.cleared.includes(kk)) && o.cleared.length >= c.cleared.length));
    for (const c of keep) {
      const k = at.get(c.r.line)!;
      const raw = canonical[c.r.line - firstLine] ?? {};
      const style = [raw.from_m, raw.to_m, raw.interval_m].filter((s): s is string => !!s);
      const edits: Edit[] = [];
      if (c.patch.from !== undefined && c.patch.to !== undefined) {
        // a swap moves the typed text across, untouched
        edits.push({ line: c.r.line, field: "from_m", before: raw.from_m ?? "", after: raw.to_m ?? formatLike(c.patch.from, style) });
        edits.push({ line: c.r.line, field: "to_m", before: raw.to_m ?? "", after: raw.from_m ?? formatLike(c.patch.to, style) });
      } else {
        for (const [f, v] of Object.entries(c.patch) as [keyof Patch, number][]) {
          const field = (f === "from" ? "from_m" : f === "to" ? "to_m" : "interval_m") as DepthField;
          edits.push({ line: c.r.line, field, before: raw[field] ?? "", after: formatLike(v, style) });
        }
      }
      out.push({
        id: `${c.r.line}:${edits.map((e) => `${e.field}=${e.after}`).join("+")}`,
        line: c.r.line,
        hole,
        edits,
        clears: c.cleared.map((kk) => { const [l, code] = kk.split(":"); return { line: Number(l), code: code as IssueCode }; }),
        reason: describe(c.r, c.patch, prim[k - 1], prim[k + 1]),
      });
      if (out.length >= MAX_PROPOSALS) break;
    }
    if (out.length >= MAX_PROPOSALS) break;
  }
  return out.sort((a, b) => a.line - b.line);
}

/** The file with the accepted edits applied, in its own headers. The input isn't modified. */
export function applyEdits(raw: RawRow[], mapping: Mapping, firstLine: number, edits: Edit[]): RawRow[] {
  const out = raw.slice();
  for (const e of edits) {
    const header = mapping[e.field];
    const idx = e.line - firstLine;
    if (!header || idx < 0 || idx >= out.length) continue;
    out[idx] = { ...out[idx], [header]: e.after };
  }
  return out;
}

export interface LogRow { file: string; line: number; hole: string; column: string; field: DepthField; before: string; after: string; clears: string; reason: string; decision: string; decided_at: string }

/** The change log: every proposal, what was decided and when. Undecided ones are listed as "not reviewed". */
export function changeLog(file: string, proposals: Proposal[], decisions: Map<string, { decision: Decision; at: string }>, mapping: Mapping): LogRow[] {
  return proposals.flatMap((p) => {
    const d = decisions.get(p.id);
    return p.edits.map((e) => ({
      file, line: e.line, hole: p.hole, column: mapping[e.field] ?? e.field, field: e.field, before: e.before, after: e.after,
      clears: p.clears.map((c) => `${c.code} (line ${c.line})`).join("; "), reason: p.reason,
      decision: d?.decision ?? "not reviewed", decided_at: d?.at ?? "",
    }));
  });
}

