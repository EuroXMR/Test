// Turn a CSV or spreadsheet grid into records, the way real logs come:
// title rows above the header, blank rows, several sheets. The header is the
// row (among the first 20) with the most recognisable column names; line
// numbers keep matching the file so a finding can be found in the spreadsheet.
import { detect } from "./columns.ts";
import type { RawRow } from "./rules.ts";

export interface Parsed { records: RawRow[]; firstLine: number; headerLine: number; recognised: number }

const cell = (c: unknown) => (c === null || c === undefined ? "" : String(c).trim());

/** `rowOffset`: how many sheet rows come before grid[0] (a sheet whose data starts at row 3 has 2). */
/** `detector`: what counts as a recognisable header (the drill-log columns by default). */
export function fromGrid(grid: unknown[][], rowOffset = 0, detector: (headers: string[]) => object = detect): Parsed {
  let best = -1, bestScore = 0;
  for (let i = 0; i < Math.min(20, grid.length); i++) {
    const cells = (grid[i] ?? []).map(cell).filter(Boolean);
    const score = Object.keys(detector(cells)).length;
    if (score > bestScore) { best = i; bestScore = score; }
  }
  if (best < 0) best = Math.max(0, grid.findIndex((r) => (r ?? []).some((c) => cell(c) !== "")));
  const seen = new Map<string, number>();
  const headers = (grid[best] ?? []).map((c, j) => {
    const h = cell(c) || `column_${j + 1}`;
    const n = seen.get(h) ?? 0;
    seen.set(h, n + 1);
    return n ? `${h}_${n + 1}` : h;
  });
  const body = grid.slice(best + 1);
  while (body.length && !(body[body.length - 1] ?? []).some((c) => cell(c) !== "")) body.pop();
  const records = body.map((row) => Object.fromEntries(headers.map((h, j) => [h, cell((row ?? [])[j])])));
  return { records, firstLine: rowOffset + best + 2, headerLine: rowOffset + best + 1, recognised: bestScore };
}
