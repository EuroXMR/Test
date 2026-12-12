# sk1.au: a living CV with working AI demos

[![CI](https://github.com/EuroXMR/Public/actions/workflows/ci.yml/badge.svg)](https://github.com/EuroXMR/Public/actions/workflows/ci.yml)

Source code of [sk1.au](https://sk1.au), my personal site. Instead of describing what I do, it shows it: live demos built on the Claude API that a visitor can try in 30 seconds.

I built it by directing Claude Code from a written brief, one phase at a time, reviewing every step. I'm a self-taught builder, not a software engineer, so the interesting part is less the code style and more the decisions: what runs as plain code, what goes to a model, and what stops it from going wrong.

## What's inside

**Drill-log validator** (`src/lib/drilllog/`, `src/pages/api/validate.ts`)
- Deterministic rules run first, in plain TypeScript, in the browser and again on the server: interval gaps and overlaps, depth mismatches, duplicate and skipped sample IDs, QA/QC insertion spacing, recovery outliers, end-of-hole checks, and an optional cross-check against a lab dispatch sheet. 10,000 rows in under a second.
- Claude only explains the findings and flags what rules can't express. Large sheets are split per hole into batches (500 rows, 6 in parallel, with timeouts), streamed back over server-sent events, and every run reports exactly which rows the AI covered and which batches failed.
- Hole and sample IDs are swapped for neutral codes before anything reaches the model, and restored in the answer. A test checks that nothing identifying slips through.
- Proposed fixes with human approval (`src/lib/drilllog/fixes.ts`): only for depth and interval errors where the sheet itself shows the answer (reversed depths, an interval_m that doesn't match, a mistyped to_m). Every candidate change is re-run through the same rules and kept only if it clears a finding and adds none; if two changes tie, nothing is proposed. Each one is accepted or rejected by a person, and the page exports a corrected copy and a change log (line, column, before, after, reason, decision, time). On synthetic logs it proposes a fix for every planted error of those three kinds, restores the exact original value each time, and proposes nothing anywhere else (tested).
- Column mapping for real-world files (CSV and XLSX, title rows, placeholders such as "NA", decimal commas, fraction recovery) and a printable HTML report.

**Lab assay QA/QC check** (`src/lib/assay/`, `/qaqc`): checks what comes back from the lab against the standards, blanks and duplicates sent with the samples, in the browser, with no AI and no upload. Control chart per standard (2 and 3 SD limits), drift (two in a row beyond 2 SD on one side), likely swapped standards (a failure that fits another standard or a blank), bias, blank failures and carry-over after high-grade samples, field / coarse / pulp duplicate pairs against their own limits, lab codes ("<0.005", negative values, ">10", IS / LNR / NR) and duplicate IDs. Every threshold is a setting. A seeded generator plants each kind of problem on a known line; the tests require every planted problem to be found with the right finding and clean batches to produce none.

**Lithology helper** (`src/pages/api/lithology.ts`): structured JSON output with confidence, alternatives and the physical checks that would settle it. Photos are resized and stripped of location data in the browser.

**Question box** (`src/pages/api/ask.ts`, `src/lib/knowledge.ts`, `src/lib/question.ts`): streams answers grounded only in the site's published content, and treats the question as data, not instructions: angle brackets and the section marker are neutralised before the question is wrapped, so it can't close its own tag or fake the answer's metadata. `src/lib/redteam.ts` holds adversarial cases (prompt injection, prompt extraction, fabrication bait, privacy, off-topic, plus controls) with automatic checks; `scripts/redteam-ask.ts` runs them against the live site inside the normal rate limits. First run: 21 of 21 answers pass when read by hand; the automatic checks raised 3 false alarms, published as they are on `/evals`.

**MCP server** (`src/pages/api/mcp.ts`, `src/lib/drilllog/tool.ts`): a public MCP endpoint at `https://sk1.au/mcp` (Streamable HTTP, JSON-RPC 2.0) with eight tools and no model calls. Four read the site's content; `validate_drill_log` runs the same rule engine on a CSV an agent sends (with optional dispatch-sheet cross-check and QA/QC options) and returns findings as structured content; `generate_synthetic_drill_log` makes a seeded test log with an optional answer key, so an agent can check the validator against known errors; `check_assay_qaqc` and `generate_synthetic_assay_batch` do the same for the lab QA/QC checks. Request bodies are capped at 2 MB, and nothing sent is stored.

**Cost and abuse controls** (`src/lib/budget.ts`): a 30-day cache keyed on a SHA-256 of the input, per-visitor hourly and daily limits, a global daily cap, and the spend limit on the API key as the hard backstop. Storage writes are best-effort, so a platform limit can't take a feature down.

**Run logs** (`src/lib/runlog.ts`): one JSON line per AI run in the Worker's log: route, run id, model, outcome, latency, tokens and an estimated cost worked out per call, plus route details (batches and coverage for the validator, time to first token and whether the content held the answer for the question box). No KV writes, and nothing about the visitor: no IP, no question text, no file content (enforced in code and tested). The run id is returned in an `x-run-id` header.

**Model choice** (`src/content/evals.ts`, `/evals`): Claude Haiku tested against Sonnet on labelled core photos before choosing a model per task, with the failure cases published.

## Stack

Astro 7 and TypeScript, Tailwind 4, Three.js for the 3D core, deployed as a Cloudflare Worker with KV. The one-page CV PDF and link previews are rendered at build time with Playwright from the same content source as the site.

## Tests

```bash
npm test
```

Runs the rule engine against the sample file and seeded synthetic logs with Poisson-planted errors (100 to 10,000 rows), plus messy real-world formats, anonymisation and restore, batching limits, the MCP tool wrappers, the lab QA/QC checks against planted problems, the red-team grader and the budget logic.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # TODO check → credits → privacy check → astro build → cv.pdf + previews
```

For the AI demos, copy `.dev.vars.example` to `.dev.vars` and add your own Anthropic API key. Deploy notes are in `deploy/README.md`.

## Data

All demo data is synthetic, generated by `scripts/make-sample.ts` and `src/lib/drilllog/generate.ts`. My employer doesn't allow its data with AI tools, and none of it is in this repository. A privacy check runs before every build and fails on anything that looks like a real site name, hole ID, address or phone number.

## Licence

The code is MIT licensed. The content (the words about my career, the CV, photos and design work) is not: all rights reserved. See [LICENSE](LICENSE).
