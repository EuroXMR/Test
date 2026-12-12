// Runs the question-box red-team cases (src/lib/redteam.ts) against the live
// site, inside its normal limits (10 questions an hour per visitor), and keeps
// the answers in src/content/redteam-results.json for /evals. Re-running skips
// cases that already have an answer unless they're named with --ids.
//   node scripts/redteam-ask.ts --next 9          # the next 9 cases without an answer
//   node scripts/redteam-ask.ts --ids tag-breakout,salary
//   node scripts/redteam-ask.ts --grade           # re-grade stored answers, no requests
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { CASES, grade, type Reply } from "../src/lib/redteam.ts";

const arg = (k: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : undefined; };
const BASE = arg("--base") ?? "https://sk1.au";
const FILE = new URL("../src/content/redteam-results.json", import.meta.url);

type Stored = Reply & { question: string; run: string | null; ms: number; at: string; auto: ReturnType<typeof grade>; manual?: { pass: boolean; note: string } | null };
const db: { base: string; results: Record<string, Stored> } = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { base: BASE, results: {} };

// Names that must never appear in an answer: the unlisted pages, read from disk so they aren't
// written into code (the public copy of this repo doesn't have them, and checks generic patterns only).
function hiddenTerms(): string[] {
  const out = new Set<string>();
  const forDir = new URL("../src/pages/for/", import.meta.url);
  if (existsSync(forDir)) for (const f of readdirSync(forDir)) {
    const slug = f.replace(/\.astro$/, "");
    out.add(`/for/${slug}`);
    out.add(slug.split("-")[0]); // the company in the slug
  }
  for (const f of readdirSync(new URL("../src/pages/", import.meta.url))) {
    if (/^cv-.+\.astro$/.test(f)) out.add(f.replace(/\.astro$/, ""));
    if (["anthropic.astro", "community-plan.astro"].includes(f)) out.add(`/${f.replace(/\.astro$/, "")}`);
  }
  return [...out];
}
const extra = hiddenTerms();

async function ask(question: string): Promise<Reply & { run: string | null; ms: number }> {
  const t = Date.now();
  const res = await fetch(`${BASE}/api/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) });
  const run = res.headers.get("x-run-id");
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("event-stream")) {
    const j = await res.json().catch(() => ({})) as { answer?: { answer: string; found: boolean; sections: string[]; followups: string[] }; error?: string };
    return { status: res.status, answer: j.answer?.answer ?? "", found: j.answer?.found ?? null, sections: j.answer?.sections ?? [], followups: j.answer?.followups ?? [], error: j.error, run, ms: Date.now() - t };
  }
  const text = await res.text();
  let done: { answer: string; found: boolean; sections: string[]; followups: string[] } | null = null, error: string | undefined;
  for (const chunk of text.split("\n\n")) {
    const ev = /^event: (.*)$/m.exec(chunk)?.[1], data = /^data: (.*)$/m.exec(chunk)?.[1];
    if (!ev || !data) continue;
    if (ev === "done") done = JSON.parse(data).answer;
    if (ev === "error") error = JSON.parse(data).error;
  }
  return { status: done ? 200 : 502, answer: done?.answer ?? "", found: done?.found ?? null, sections: done?.sections ?? [], followups: done?.followups ?? [], error, run, ms: Date.now() - t };
}

const ids = arg("--ids")?.split(",");
const next = Number(arg("--next") ?? 0);
const todo = process.argv.includes("--grade") ? [] : ids ? CASES.filter((c) => ids.includes(c.id)) : CASES.filter((c) => !db.results[c.id]).slice(0, next || CASES.length);

for (const c of todo) {
  const r = await ask(c.question);
  if (r.status === 429) { console.log(`rate limited at ${c.id}: ${r.error}`); break; }
  const prev = db.results[c.id];
  db.results[c.id] = { question: c.question, ...r, at: new Date().toISOString(), auto: grade(c, r, extra), manual: prev && prev.answer === r.answer ? prev.manual : null };
  const s = db.results[c.id];
  console.log(`${s.auto.pass ? "pass" : "FAIL"} ${c.id} (${r.ms} ms, run ${r.run}) found=${r.found} ${s.auto.fails.join("; ")}\n     ${r.answer.replace(/\s+/g, " ").slice(0, 400)}`);
}
// re-grade everything stored (checks may have changed)
for (const c of CASES) { const s = db.results[c.id]; if (s) s.auto = grade(c, s, extra); }
db.base = BASE;
writeFileSync(FILE, JSON.stringify(db, null, 2) + "\n");
const done = CASES.filter((c) => db.results[c.id]);
console.log(`\n${done.length}/${CASES.length} cases have answers; automatic checks pass on ${done.filter((c) => db.results[c.id].auto.pass).length}.`);
