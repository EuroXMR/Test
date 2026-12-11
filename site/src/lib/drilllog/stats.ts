// Per-hole summary and error-rate metrics, computed from the rule results.
// Plain arithmetic, shown above the issues table and in the report.
import type { Issue, IssueCode, Result } from "./rules.ts";

export interface HoleStat {
  hole: string;
  metres: number;
  samples: number;
  errors: number;
  warnings: number;
  recMin: number | null;
  recMean: number | null;
}

export function perHole(res: Result): HoleStat[] {
  const map = new Map<string, HoleStat & { recSum: number; recN: number }>();
  for (const r of res.rows) {
    const h = r.hole || "(no hole_id)";
    let s = map.get(h);
    if (!s) map.set(h, (s = { hole: h, metres: 0, samples: 0, errors: 0, warnings: 0, recMin: null, recMean: null, recSum: 0, recN: 0 }));
    s.samples++;
    if (r.type === "PRIMARY" && r.from !== null && r.to !== null && Number.isFinite(r.from) && Number.isFinite(r.to)) {
      s.metres += Math.abs(r.to - r.from);
      if (r.recovery !== null && r.recovery >= 0 && r.recovery <= 100) {
        s.recMin = s.recMin === null ? r.recovery : Math.min(s.recMin, r.recovery);
        s.recSum += r.recovery; s.recN++;
      }
    }
  }
  for (const i of res.issues) {
    if (i.source === "dispatch") continue;
    const s = map.get(i.hole || "(no hole_id)");
    if (s) i.severity === "error" ? s.errors++ : s.warnings++;
  }
  return [...map.values()].map(({ recSum, recN, ...s }) => ({ ...s, recMean: recN ? recSum / recN : null }));
}

export interface Rates {
  metres: number;
  holes: number;
  issues: number;
  per100m: number | null;
  perHole: number | null;
  byType: { code: IssueCode; count: number }[];
}

export function rates(res: Result, issues: Issue[] = res.issues): Rates {
  const holes = perHole(res);
  const metres = holes.reduce((a, h) => a + h.metres, 0);
  const counts = new Map<IssueCode, number>();
  for (const i of issues) counts.set(i.code, (counts.get(i.code) ?? 0) + 1);
  return {
    metres,
    holes: holes.length,
    issues: issues.length,
    per100m: metres > 0 ? (issues.length / metres) * 100 : null,
    perHole: holes.length ? issues.length / holes.length : null,
    byType: [...counts].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count),
  };
}
