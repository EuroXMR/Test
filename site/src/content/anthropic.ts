// Content for /anthropic (why this site exists) and /playbook (how Santiago
// would bring Claude into a site like a mine). Same rules as content.ts: only
// facts already on the site; everything else is clearly an approach or a plan.
// Role families only, no job titles (brief §1).

export const forAnthropic = {
  title: "For Anthropic",
  lede:
    "This site exists to show Anthropic what I'd bring. Here is the short version, with each claim linked to the evidence on the site.",
  // Santiago's own reasons (2026-11-30), lightly edited from Spanish.
  whyOwn: [
    "Honestly, this is the first company I've ever seen where I feel I could belong, and use everything I can do at full stretch. It's where I think I can make a difference to the future: not mine, but a lot of people's.",
    "I've been a power user of AI from the first minute it appeared; it's my passion. And I have an insatiable thirst for knowledge. It's almost a sentence: I always need to know more, about everything. I turn my study material into my own podcasts with Google NotebookLM, to learn subjects like geology and security. AI is the best tool for learning ever made, and I want to help build it.",
  ],
  why: [
    "I've already been doing, at small scale and inside strict rules, the work of getting AI used where nobody used it: a mine site that restricts AI for security reasons, where I found a privacy-first way to check our data.",
    "I care about the same things the work needs: being honest about what a model can't do, keeping private data out, and getting people to trust a new tool before asking them to rely on it.",
    "I built this site by directing Claude Code, and its demos run on Claude. I chose Claude for them when a cheaper model was on the table.",
  ],
  areas: [
    {
      kind: "Helping organisations adopt Claude",
      needs: "Finding the slow, error-prone work in a real organisation, earning trust, and getting a tool used day to day, not just trialled.",
      evidence: [
        { text: "Rule checks on real site data flagged about 1 error every 30 m drilled; the AI layer runs only on synthetic data, as the site requires", href: "/#field" },
        { text: "A public version anyone can run, on synthetic data", href: "/#demo-validator" },
        { text: "How I'd roll it out step by step: the playbook", href: "/playbook" },
        { text: "Connect your own Claude to this site through its MCP server", href: "/mcp/" },
      ],
    },
    {
      kind: "Partnerships and community in Australia",
      needs: "Getting people from very different worlds to sign up to something new, and keeping them on board.",
      evidence: [
        { text: "MEPA: founded it; a bid submitted for an Australian Government marine-parks tender", href: "/#ventures" },
        { text: "Perth web studio: finding local businesses and selling to them in person", href: "/#ventures" },
        // Santiago, 2026-11-30: good relations with the agencies; keen to bring Claude into their systems.
        { text: "Good working relationships with the mining recruitment agencies I've worked through (Mining International People, Silverstone): a ready next place to bring Claude in, and one I'd gladly start with" },
        // Santiago, 2026-11-30: knows the founders of FIFO Australia.
        { text: "I know the founders of FIFO Australia personally" },
        { text: "Based in Perth, with full work rights in Australia: no sponsorship needed", href: "/#contact" },
      ],
    },
    {
      kind: "Data-centre and field operations",
      needs: "Safety-critical, procedure-driven work in harsh, remote places, on long rosters, without cutting corners.",
      evidence: [
        { text: "FIFO mining on 12-hour shifts, up to 15 days in a row; offshore and superyacht crews", href: "/#operations" },
        { text: "Certificate IV in WHS, BOSIET, STCW and site tickets", href: "/#operations" },
        { text: "Local models on my own GPUs", href: "/#lab" },
      ],
    },
  ],
  gaps: [
    "I'm not a software engineer. I script in Python and build with Claude Code; this site is the proof of how far that goes, and where it stops.",
    "My degree is in visual design, not computer science.",
    "My employer doesn't allow its data with AI, so the AI layer of the validator has only seen synthetic data; the rule-based checks are the part proven on real data.",
  ],
  close: "If any of this fits what you're hiring for, I'd like to talk.",
  // The roles applied for (open on Anthropic's careers page, 2026-11-30).
  // "asks" paraphrases the posting; "fit" points to evidence; "gap" is honest.
  roles: [
    {
      id: "community",
      title: "Community Engagement Manager, Data Centres (Australia)",
      url: "https://job-boards.greenhouse.io/anthropic/jobs/5391999008",
      cv: "/cv-community-engagement.pdf",
      fit: [
        { asks: "Earn trust with councils, state government and communities", has: "Worked inside a council (City of Fremantle); MEPA has a bid in for an Australian Government marine-parks tender; building permits in progress with local authorities in Cyprus.", href: "/#ventures" },
        { asks: "Understand how regional communities actually work", has: "Years on remote WA and NT mine sites on FIFO rosters; good relationships with the recruitment agencies; I know the founders of FIFO Australia.", href: "/#operations" },
        { asks: "Turn complex plans into plain language", has: "A visual designer by training; this site turns drilling-data checks into a demo anyone can run in 30 seconds.", href: "/#demos" },
        { asks: "Work independently, based in Australia, travel the region", has: "Perth-based, full work rights in Australia (no sponsorship), used to long rosters far from home.", href: "/#contact" },
      ],
      gap: "I haven't held a formal public-affairs or data-centre community role; my community and government work has come through my own ventures and on-site jobs.",
      extra: { label: "Read my 90-day plan for this role", href: "/community-plan" },
    },
    {
      id: "applied-ai",
      title: "Applied AI Architect, Beneficial Deployment (Sydney)",
      url: "https://job-boards.greenhouse.io/anthropic/jobs/5486780008",
      cv: "/cv-applied-ai-architect.pdf",
      fit: [
        { asks: "Get skeptical, slow-moving teams to adopt technology and keep using it", has: "Rule checks on real site data flagged ~1 error every 30 m drilled; the AI layer runs only on synthetic data, inside the site's rules. The method is written up as a playbook.", href: "/playbook" },
        { asks: "Build and evaluate prototypes with LLM APIs", has: "Two public Claude demos, a Haiku vs Sonnet eval on labelled core photos that decided which model reads photos, and an MCP server so Claude can read this site directly.", href: "/evals" },
        { asks: "Earn specialists' trust by showing where it fails", has: "The lithology demo shows confidence, alternatives, physical checks and the photo's own label next to Claude's reading.", href: "/#demo-lithology" },
        { asks: "Mission-driven partners, more than one country, multilingual", has: "Founded MEPA, a not-for-profit; lived, studied or worked in ten countries; Spanish native, English fluent.", href: "/#ventures" },
      ],
      gap: "Fewer years in customer-facing technical roles than the posting asks, and I'm not a software engineer; I build with Claude Code and the API.",
    },
    {
      id: "support",
      title: "Product Support Specialist (Sydney)",
      url: "https://job-boards.greenhouse.io/anthropic/jobs/5409551008",
      cv: "/cv-product-support.pdf",
      fit: [
        { asks: "Familiar with APIs and technical products; reads technical docs with ease", has: "Two working Claude API demos with structured outputs, caching and rate limits, built from the docs.", href: "/#demos" },
        { asks: "Persistent and curious; delights in the hunt for a bug", has: "I run this site in production and fixed what broke: a stale answer cache, platform write limits, streaming. Written up in the build story.", href: "/#built" },
        { asks: "Help build the foundations of a new support team", has: "At Lynas I ran a program on my own and wrote practical procedures to reduce sampling errors.", href: "/#operations" },
        { asks: "Crisp, kind writing and real user empathy", has: "The question box answers in the visitor's language, says when it doesn't know, and points to the evidence. I wrote its rules.", href: "/#main" },
      ],
      gap: "I haven't worked in a formal support team with CSAT or SLA targets; my troubleshooting has been on site and on my own products.",
    },
  ],
};

export const playbook = {
  title: "Bringing AI into a workplace with strict data rules.",
  lede:
    "How I get AI used in a team that handles sensitive data and has never used it. The examples come from a mine site, the hardest place I've done it; the method works for any team with private data: finance, operations, health, government.",
  principles: [
    "Rules where rules work, AI where judgement helps.",
    "Private data never reaches the model.",
    "The people doing the work decide whether it's working.",
  ],
  steps: [
    {
      title: "Start with one painful, measurable task",
      body: "Not \"AI for the department\". One job people already hate and already get wrong. On a mine site that was metres and depths typed by hand at the end of a 12-hour shift; in an office it's the spreadsheet everyone re-keys. Small enough to try in a week, with errors you can count.",
      measure: "Errors per batch (per hole, on a mine), today, before anything changes.",
    },
    {
      title: "Work inside the security rules, not around them",
      body: "Find out what the organisation allows before building anything. Where AI tools are restricted, strip every identifier (on a mine: hole IDs, site names, coordinates; elsewhere: names, accounts, customer IDs) so the model only sees what it needs. Show the security people exactly what leaves the building.",
      measure: "Zero private fields in anything sent to a model.",
    },
    {
      title: "Let code do what code can",
      body: "Gaps, overlaps, impossible depths, duplicate sample IDs: these are rules, so plain code checks them, instantly and for free. The model comes in after, to explain findings in plain words and spot what rules can't express.",
      measure: "Share of issues caught by rules versus by the model.",
    },
    {
      title: "Earn trust before asking for reliance",
      body: "Run it in the background first and compare its flags with what the experts find (the geologists, on a mine). Show every miss honestly. A tool that says \"low confidence\" when it's unsure gets used; one that bluffs gets switched off.",
      measure: "Flags the geologists agree with, and misses.",
    },
    {
      title: "Fit the work, not the other way round",
      body: "Nobody opens a new app for this, on a rig or at a desk. The check has to sit where the data is already typed, answer in seconds and need no training.",
      measure: "Minutes added to anyone's day: ideally none.",
    },
    {
      title: "Keep cost boring",
      body: "Cache repeat checks, cap use per person and per day, use the smallest model that does the job and the stronger one only where it earns it. Cost should never be the reason a useful tool gets cut.",
      measure: "Cost per record checked.",
    },
    {
      title: "Hand it over",
      body: "Write the procedure, train the next person and make it theirs. Adoption is when it keeps running after you've moved on.",
      measure: "Still in use a month later, without me.",
    },
  ],
  proof: "Steps 1 to 3 are what I did: the rule-based checks ran on real site data with no AI and flagged about 1–2 errors per hole; the AI layer was built on simulations, because no employer data may be used with AI. Step 3 is how the public demo on this site works. The rest is how I'd take it further.",
};
