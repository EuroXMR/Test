# Cover letter: Product Operations Analyst (Agoda, Bangkok)

Posting: https://job-boards.greenhouse.io/agoda/jobs/8280811
CV: https://sk1.au/cv-product-operations.pdf
One-page case for this role (unlisted): https://sk1.au/for/agoda-product-ops/

---

Dear Agoda Product Operations team,

A hotel listing and a drill log have more in common than you'd think. Both are structured data typed by many hands, both are full of small errors, and in both cases someone downstream trusts the data without checking it. I've worked on the drill-log side since 2025, and I'd like to work on yours.

I'm a Lead Geology Technician on mine sites in Western Australia. Drilling data there is entered by hand at the end of 12-hour shifts, so I built a checker. Plain rules run first: gaps, overlaps, broken ID sequences, missing quality-control samples. On real site data, with no AI involved, they flagged about one or two errors per hole. An LLM then explains each finding in plain language; that layer has only ever seen synthetic data, because my employer doesn't allow its data with AI. The public version checks 10,000 rows in under a second, cross-checks a second sheet, and prints a report. You can try it at sk1.au.

Your posting asks for AI, MCP and LLM experience. My site runs a public MCP server you can connect to today, and Claude-powered tools with structured output, caching and daily spend caps. Before choosing a model for each task, I tested two on labelled data and published where they fail (sk1.au/evals). That's how I'd want to work with your experiments on images, structured data and copy: test, measure, then decide.

The images and copy side isn't new to me either. I have a degree in Visual Design from Madrid and have worked in art direction, photography and e-commerce product pages. I also build websites for local businesses and sell them in person: nine clients so far, each one a small project I own from start to finish.

My honest gap is SQL: [TODO: Santiago, your real SQL level, e.g. "I use it for basic queries and I'm practising daily"].

You're looking for people based in Bangkok. I'll move: [TODO: confirm, e.g. "at my own cost, and I can start within X weeks"]. I've lived and worked in ten countries, so building travel for the world is a mission I already live.

Thank you for your time,
Santiago Puig
santiago@sk1.au · sk1.au · linkedin.com/in/santiago-puig-sk1

P.S. If you have 15 minutes, I'll run the checker live on a sample sheet and show you how the same approach could catch errors in property content before a guest sees them.
