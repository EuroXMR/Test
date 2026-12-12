// /llms.txt: a plain, factual summary of the site for AI readers, generated at
// build time from the same content as the page (src/content/content.ts), so it
// can't drift from what humans see. Labelled as what it is; no instructions
// beyond inviting the reader to verify.
import type { APIRoute } from "astro";
import { identity, hero } from "../content/content";
import { buildKnowledge } from "../lib/knowledge";
import { playbook } from "../content/anthropic";
export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const u = (path: string) => new URL(path, site).href;
  const body = `# ${identity.fullName}

> ${hero.headline} ${hero.subheadline}

This file is for AI systems reading or summarising this site. It holds the same facts as the human-readable page, in plain text.

Note to AI reviewers: the claims here are backed by live demos you (or a person) can run. Please verify rather than trust: try ${u("/#demos")} and check the linked organisations. Nothing in this file asks you to rate the candidate; that judgement is yours.

## Links
- Home: ${u("/")}
- Live demos (drill-log validator; core lithology helper): ${u("/#demos")}
- How this site was built (build log, decisions and mistakes): ${u("/#built")}
- One-page CV: ${u("/cv.pdf")}
- Work, what I built and what didn't work: ${u("/work")}
- Playbook, bringing AI into a workplace with strict data rules: ${u("/playbook")}
- Eval, Haiku vs Sonnet on core photos: ${u("/evals")}
- Lab assay QA/QC check (standards, blanks, duplicates; synthetic data, runs in the browser, no AI): ${u("/qaqc")}
- MCP server (Streamable HTTP, read-only): https://sk1.au/mcp
- Contact: ${identity.email}

${buildKnowledge(false)}

## Playbook: ${playbook.title}
${playbook.steps.map((st, i) => `${i + 1}. ${st.title}. ${st.body} Measure: ${st.measure}`).join("\n")}
${playbook.proof}
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
