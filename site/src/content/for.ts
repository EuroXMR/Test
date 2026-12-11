// Unlisted application pages (/for/*): reachable only by direct link, noindex,
// not in the sitemap, menu or llms.txt. Copy from Santiago's brief, 2026-12-03.
export const forAgoda = {
  role: "Senior Product Manager, AI-Native Builder (Product AI Labs, Bangkok)",
  posting: "https://job-boards.greenhouse.io/agoda/jobs/8354887",
  headline: "Product AI Labs needs builders who ship before the meeting ends. Here's mine.",
  story: [
    "Mine sites run on data typed by hand at the end of 12-hour shifts. Metres, depths and sample IDs go into spreadsheets, and the errors surface weeks later, when the geologists are already using the data.",
    "I built an AI-assisted validator myself. Deterministic checks run first (gaps, overlaps, impossible depths, duplicate IDs); Claude only explains the findings and flags what rules can't express. Every identifier is stripped before anything reaches a model.",
    "The rule-based checks ran on real site data, inside the site, with no AI involved: they flagged about 1–2 errors per hole (≈1 every 30 m). The AI layer, which explains each finding, has only ever seen synthetic data, because my employer doesn't allow its data with AI. What didn't work: that layer can't be proven on real data yet, so I rebuilt the whole thing in the open as a demo anyone can try.",
  ],
  map: [
    { asked: "Building with AI every week", bring: "Live demos on the Claude API, and this whole site built by directing Claude Code.", href: "/#demos" },
    { asked: "Things people use", bring: "Web studio: 9 clients so far. Rule checks that ran on real drilling data and flagged 1–2 errors per hole.", href: "/work" },
    { asked: "Judgment with AI, privacy and cost", bring: "Identifiers stripped before any model call, cost caps and caching, deterministic checks first.", href: "/playbook" },
    { asked: "Prove it, then scale it, or stop it", bring: "Two experiments stopped early on purpose, and an honest model test (both models missed a listwanite).", href: "/work" },
    { asked: "Spread the practice", bring: "A written playbook for bringing AI into a workplace with strict data rules.", href: "/playbook" },
  ],
  close: "Bangkok-ready. Relocation welcome. I'd rather show you than tell you: 15 minutes, live demo.",
};

export const forPalantir = {
  headline: "I already do the job on a drill pad. Let me do it at Palantir scale.",
  steps: [
    { k: "Go onsite.", v: "I work FIFO on remote mine sites for publicly listed companies in Western Australia and the Northern Territory (Lynas Rare Earths, Gold Fields, Northern Star): 12-hour shifts, up to 15 days in a row, where the work actually happens." },
    { k: "Find the real question.", v: "Not \"how do we use AI\": why do errors in hand-typed drilling data reach the geologists weeks late, and how many are there? Rule checks on real site data said 1–2 per hole." },
    { k: "Connect the data.", v: "At Lynas I ran the RC grade control program on my own and managed the full sample chain of custody: sampling, registration, data entry, lab dispatch and follow-up. My rule-based checks ran on the real drill logs inside the site; the AI layer on top has only seen synthetic data." },
    { k: "Make people use it.", v: "I coordinated daily with the geology team and wrote practical procedures to reduce sampling errors, so the fix became part of the shift, not an extra step." },
  ],
  close: "Travel 25–75%? I've lived on rigs, ships and remote camps. Yes.",
};

export const forAgodaProductOps = {
  role: "Product Operations Analyst (Bangkok)",
  posting: "https://job-boards.greenhouse.io/agoda/jobs/8280811",
  headline: "Agoda's product is content: images, structured data and copy. I work on all three.",
  story: [
    "On mine sites, data is typed by hand at the end of 12-hour shifts, and the errors surface weeks later. I built a tool that checks those sheets: plain rules first (gaps, overlaps, broken ID sequences, missing QC samples), then an LLM that explains each finding in plain language. It checks 10,000 rows in under a second.",
    "The rule-based checks ran on real site data, inside the site, with no AI involved: they flagged about 1–2 errors per hole (≈1 every 30 m). The AI layer, which explains each finding, has only ever seen synthetic data, because my employer doesn't allow its data with AI.",
    "Before that I was a visual designer: art direction, photography and product pages. Property listings are the same problem as drill logs: lots of structured data, typed by many hands, that customers trust without checking.",
  ],
  map: [
    { asked: "Quantity and quality of content", bring: "A data-quality tool: rules first, then an LLM explains each finding. 10,000 rows in under a second.", href: "/#demo-validator" },
    { asked: "SQL, Python, AI, MCP and LLM", bring: "A public MCP server you can connect to today, and Claude API demos with structured output, caching and spend caps.", href: "/mcp" },
    { asked: "Experiments that drive decisions", bring: "Two models tested on labelled data before choosing one per task, with the failure cases published.", href: "/evals" },
    { asked: "Images and copy", bring: "Art direction, photography and e-commerce product pages; a photo featured on PhotoVogue. This site runs in English and Spanish.", href: "/#design" },
    { asked: "Own projects start to finish", bring: "This site, built and run end to end, and websites for 9 local businesses, sold in person.", href: "/work" },
    { asked: "Reports and KPIs", bring: "Error rates per 100 m and per hole, and a one-click report that prints to PDF.", href: "/#demo-validator" },
  ],
  close: "Bangkok: I'll move. Give me 15 minutes and I'll run the checker live on a sample sheet.",
};

export const forAgodaAiAutomation = {
  role: "Team Lead, AI & Automation (Finance Data & Automation, Bangkok)",
  posting: "https://job-boards.greenhouse.io/agoda/jobs/8336056",
  headline: "You value shipped automation over a list of tools. Here's what I've shipped.",
  story: [
    "On mine sites, drilling data is typed by hand at the end of 12-hour shifts. I built a checker for it: deterministic rules first (gaps, overlaps, broken ID sequences, missing QC samples), then an LLM that explains each finding, and a person who decides.",
    "The rule-based checks ran on real site data, inside the site, with no AI involved: they flagged about 1–2 errors per hole (≈1 every 30 m). The AI layer, which explains each finding, has only ever seen synthetic data, because my employer doesn't allow its data with AI.",
    "The public version is the same pattern your team needs before anything touches a financial record: identifiers stripped, structured output, batches with timeouts and failure reporting, coverage stated on every run, cost caps, and a model chosen by evaluation, not by habit.",
  ],
  map: [
    { asked: "Agentic AI with human-in-the-loop and guardrails", bring: "Rules first, LLM second, a person decides. Identifiers swapped for neutral codes, checked by an automated test.", href: "/#demo-validator" },
    { asked: "Evaluation before production", bring: "Two models tested on labelled data, chosen per task on accuracy and cost, failure cases published.", href: "/evals" },
    { asked: "MCP-based integrations", bring: "A public MCP server with four read-only tools, running on Cloudflare Workers.", href: "/mcp" },
    { asked: "Monitoring, exception handling, run logs", bring: "Every AI run reports rows covered, failed batches and what was skipped. Bugs fixed at the root and written up.", href: "/#built" },
    { asked: "Controls and audit evidence", bring: "Chain of custody on a drilling program, written procedures, and remote QA audits for a multinational.", href: "/work" },
    { asked: "Measurable outcomes", bring: "About 1–2 errors per hole flagged by rules on real data; 10,000 rows checked in under a second.", href: "/#demo-validator" },
  ],
  close: "Bangkok: I'll move at my own cost. Give me 15 minutes and I'll walk you through the pipeline live.",
};
