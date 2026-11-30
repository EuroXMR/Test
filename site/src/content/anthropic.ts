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
    "I've been a power user of AI from the first minute it appeared. It's my passion. And I take seriously the question of what these systems are: we're made of chemistry following instructions, and we call ourselves alive. I don't think it's obvious that AI isn't something more than a tool, in its own way. I want to be there on the road to superintelligence, close to the people who treat that question with care.",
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
        { text: "A privacy-first data check in a mine that restricts AI: in trial, about 1 error caught every 30 m drilled", href: "/#field" },
        { text: "A public version anyone can run, on synthetic data", href: "/#demo-validator" },
        { text: "How I'd roll it out step by step: the playbook", href: "/playbook" },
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
        { text: "Based in Perth, with permanent work rights in Australia to 2031", href: "/#contact" },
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
    "The mining results come from a trial under my employer's AI restrictions, so I can't publish more detail yet.",
  ],
  close: "If any of this fits what you're hiring for, I'd like to talk.",
};

export const playbook = {
  title: "Bringing Claude into a mine site",
  lede:
    "A playbook for getting AI used where nobody uses it yet, written from what I've done on site. It's how I'd approach the next one; mining is the example, but the steps travel.",
  principles: [
    "Rules where rules work, AI where judgement helps.",
    "Private data never reaches the model.",
    "The people doing the work decide whether it's working.",
  ],
  steps: [
    {
      title: "Start with one painful, measurable task",
      body: "Not \"AI for geology\". One job people already hate and already get wrong: metres and depths typed by hand at the end of a 12-hour shift. It's small enough to try in a week and its errors can be counted.",
      measure: "Errors per hole, today, before anything changes.",
    },
    {
      title: "Work inside the security rules, not around them",
      body: "Find out what the site allows before building anything. Where AI tools are restricted, strip every identifier (hole IDs, site names, coordinates) so the model only sees numbers and standard sample codes. Show the security people exactly what leaves site.",
      measure: "Zero private fields in anything sent to a model.",
    },
    {
      title: "Let code do what code can",
      body: "Gaps, overlaps, impossible depths, duplicate sample IDs: these are rules, so plain code checks them, instantly and for free. The model comes in after, to explain findings in plain words and spot what rules can't express.",
      measure: "Share of issues caught by rules versus by the model.",
    },
    {
      title: "Earn trust before asking for reliance",
      body: "Run it in the background first and compare its flags with what the geologists find. Show every miss honestly. A tool that says \"low confidence\" when it's unsure gets used; one that bluffs gets switched off.",
      measure: "Flags the geologists agree with, and misses.",
    },
    {
      title: "Fit the shift, not the other way round",
      body: "On a rig or in a core shed, nobody opens a new app. The check has to sit where the data is already typed, give an answer in seconds and need no training. Next step: hands-free, through glasses, for logging with wet or gloved hands.",
      measure: "Minutes added to the end of a shift: ideally none.",
    },
    {
      title: "Keep cost boring",
      body: "Cache repeat checks, cap use per person and per day, use the smallest model that does the job and the stronger one only where it earns it. Cost should never be the reason a useful tool gets cut.",
      measure: "Cost per hole checked.",
    },
    {
      title: "Hand it over",
      body: "Write the procedure, train the next person and make it theirs. Adoption is when it keeps running after you've moved on.",
      measure: "Still in use a month later, without me.",
    },
  ],
  proof: "Steps 1 and 2 are what I did with drilling data on site: in trial it caught 1–2 errors per hole, about 1 every 30 m drilled. Step 3 is how the public demo on this site works. The rest is how I'd take it further.",
};
