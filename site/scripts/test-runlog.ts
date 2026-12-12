// Run logs: one JSON line per AI run, cost worked out per call, nothing about
// the visitor. Run: npm test
import { readFileSync } from "node:fs";
import { callCost, startRun, errorKind, PRICES } from "../src/lib/runlog.ts";

let failed = 0;
const check = (cond: boolean, msg: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };
const near = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-12;

// --- cost per call
check(near(callCost("claude-haiku-5-5", { input_tokens: 100_000, output_tokens: 0 }), 0.01) && near(callCost("claude-haiku-5-5", { input_tokens: 0, output_tokens: 100_000 }), 0.05), "Haiku 5.5 up to 100K input tokens: $0.10 in / $0.50 out per million");
check(near(callCost("claude-haiku-5-5", { input_tokens: 150_000, output_tokens: 1000 }), (150_000 * 0.5 + 1000 * 2.5) / 1e6), "Haiku 5.5 above 100K input tokens in one call: the higher price applies");
check(near(callCost("claude-sonnet-5-5", { input_tokens: 1000, output_tokens: 500 }), (1000 * 2 + 500 * 10) / 1e6), "Sonnet 5.5: $2 in / $10 out per million");
check(near(callCost("claude-sonnet-5-5", { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000 }), 0.1 + 2 * 1.25), "cache reads and writes priced separately");
check(callCost("some-other-model", { input_tokens: 10, output_tokens: 10 }) === null, "a model without a price gives null, not a guess");

// --- the configured models all have a price (else every logged cost would be null)
const wrangler = readFileSync(new URL("../deploy/wrangler.jsonc", import.meta.url), "utf8");
const models = [...wrangler.matchAll(/"(?:CLAUDE_MODEL|LITHOLOGY_MODEL)":\s*"([^"]+)"/g)].map((m) => m[1]);
check(models.length === 2 && models.every((m) => m in PRICES), `deployed models are priced (${models.join(", ")})`);

// --- the log line
const out: { level: string; line: string }[] = [];
const [log, err] = [console.log, console.error];
console.log = (s: string) => out.push({ level: "log", line: s });
console.error = (s: string) => out.push({ level: "error", line: s });
let clock = 1000;
const run = startRun("ask", "claude-haiku-5-5", () => clock);
run.call({ input_tokens: 2000, output_tokens: 300 });
clock += 40;
run.call({ input_tokens: 1000, output_tokens: 100 });
clock += 60;
const line = run.end("ok", { question: "what's his phone number?", ip: "203.0.113.9", question_chars: 24, found: false });
run.end("error", { extra: 1 }); // a second end is ignored
const errRun = startRun("lithology", "claude-sonnet-5-5", () => clock);
errRun.end("error", { error: "x" });
const unpriced = startRun("validate", "mystery-model", () => clock);
unpriced.call({ input_tokens: 5, output_tokens: 5 });
const u = unpriced.end("ok");
[console.log, console.error] = [log, err];

const parsed = JSON.parse(out[0].line);
check(out.length === 3 && out[0].level === "log" && out[1].level === "error", "one line per run; errors go to console.error; a second end() writes nothing");
check(parsed.evt === "ai_run" && parsed.route === "ask" && parsed.outcome === "ok" && parsed.ms === 100 && parsed.calls === 2, "line has route, outcome, latency and call count");
check(parsed.input_tokens === 3000 && parsed.output_tokens === 400 && near(parsed.cost_usd, (3000 * 0.1 + 400 * 0.5) / 1e6), `tokens summed across calls, cost $${parsed.cost_usd}`);
check(!("question" in parsed) && !("ip" in parsed) && parsed.question_chars === 24 && parsed.found === false, "visitor content (question text, IP) is dropped even if a caller passes it; sizes and flags stay");
check(/^[0-9a-f]{12}$/.test(run.id) && parsed.run === run.id && line.run === run.id, "short run id in the line (also sent to the browser as x-run-id)");
check(u.cost_usd === null, "unpriced model: cost null for the whole run");

// --- errors are described without content
const apiErr = Object.assign(new Error("Overloaded: request body was ..."), { name: "RateLimitError", status: 429 });
check(errorKind(apiErr) === "RateLimitError 429", `API errors logged as class and status (${errorKind(apiErr)})`);

// --- every AI route logs, and never passes visitor content
for (const f of ["validate", "ask", "lithology"]) {
  const src = readFileSync(new URL(`../src/pages/api/${f}.ts`, import.meta.url), "utf8");
  const ends = [...src.matchAll(/run\.end\(([^;]*)\);/g)].map((m) => m[1]);
  check(src.includes(`startRun("${f}"`) && ends.length >= 3 && !ends.some((e) => /\b(question|image|records|body)\b(?!_)/.test(e.replace(/question_chars|question\.length|image_kb/g, ""))), `/api/${f}: logs cached, limited and finished runs (${ends.length} end() calls), no content passed`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
