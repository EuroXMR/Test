# Cover letter: Team Lead, AI & Automation (Agoda, Bangkok)

Posting: https://job-boards.greenhouse.io/agoda/jobs/8336056
CV: https://sk1.au/cv-ai-automation.pdf
One-page case for this role (unlisted): https://sk1.au/for/agoda-ai-automation/

---

Dear Finance Data & Automation team,

Your posting ends with a line I took seriously: you value evidence that someone shipped and ran real automation, more than a long list of tools. So this letter is mostly evidence.

I work as a Lead Geology Technician on mine sites in Western Australia, where drilling data is typed by hand at the end of 12-hour shifts. I built a checker for it, in the same shape you describe for finance: deterministic rules first, an LLM only where judgment helps, and a person who makes the final call. On real site data, the rules alone flagged about one or two errors per hole. The AI layer has only ever seen synthetic data, because my employer doesn't allow its data with AI. I drew that line myself, and I think it's the kind of control your team builds into every process.

The public version, at sk1.au, runs that pipeline in production. It checks 10,000 rows in under a second, sends findings to Claude in batches with timeouts, reports any batch that fails, and states exactly which rows the AI covered. Identifiers are swapped for neutral codes before anything reaches the model, and an automated test checks that nothing slips through. Every call goes through rate limits, a daily cap and a cache. I chose the model by testing two on labelled data and publishing where they fail. The site also runs a public MCP server, and I built all of it by directing Claude Code, with Git, test suites and a deploy script that verifies each release.

Controls aren't new to me. I manage the sample chain of custody on a drilling program, wrote procedures to reduce sampling errors, and worked as a remote QA Auditor for Verify Cargo, a multinational, writing audit reports for stakeholders.

My honest gaps: I don't have seven years as a software engineer, I haven't led a team of engineers, and I haven't worked under SOX, with Blue Prism or with frameworks like LangGraph. I learn fast and I build every week. If the team lead level is too far, I'd gladly be considered at whichever level fits, and grow into it.

I'll move to Bangkok at my own cost. I've lived and worked in ten countries.

Thank you for your time,
Santiago Puig
santiago@sk1.au · sk1.au · linkedin.com/in/santiago-puig-sk1

P.S. Give me 15 minutes and I'll walk you through the pipeline live: rules, batches, failure handling and the coverage report.
