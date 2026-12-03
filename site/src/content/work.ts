// /work: things built, what happened, what didn't work (brief 2026-12-03 §5).
// Only real numbers: 1–2 errors per hole (≈1 per 30 m) and the Haiku vs Sonnet
// test. Anything not yet known is a visible TODO.
export const work = {
  title: "Things I built. What happened. What didn't work.",
  cases: [
    {
      name: "Drill-log validator",
      problem: "Hand-typed drilling data (metres, depths, sample IDs) with errors found weeks too late, after the data reached the geologists.",
      built: "An AI-assisted validator: deterministic checks first (gaps, overlaps, impossible depths, duplicate IDs), then Claude explains each finding in plain words and flags what the rules can't express. Identifiers are stripped before anything reaches a model.",
      evidence: [{ label: "Live demo on synthetic data", href: "/#demo-validator" }, { label: "Playbook", href: "/playbook" }],
      result: "1–2 errors caught per hole on real data (about 1 every 30 m drilled).",
      didnt: "The public version runs only on synthetic data, because my employer restricts AI tools.",
    },
    {
      name: "Lithology helper and model test",
      problem: "Lithology calls from core photos depend on experience; a second opinion only helps if it's honest about what it doesn't know.",
      built: "A photo reader on the Claude API that returns the likely rock, alteration and veining, a confidence, alternatives and the physical checks that would settle it. I chose the model with a test: Haiku vs Sonnet on labelled core photos.",
      evidence: [{ label: "Try it", href: "/#demo-lithology" }, { label: "The full eval", href: "/evals" }],
      result: "Sonnet named a komatiite that Haiku called hornfels; both missed a listwanite.",
      didnt: "Small test, honest result: not ready to replace a geologist.",
    },
    {
      name: "Web studio",
      problem: "Local businesses in Perth with no web presence.",
      built: "I find them, build their sites with Claude Code, and sell them face to face.",
      evidence: [],
      result: "[TODO: number of client sites live, and one example site with permission]",
      didnt: "[TODO: what didn't work in the web studio]",
    },
    {
      name: "sk1.au itself",
      problem: "A CV can't show how someone works.",
      built: "This site, built by directing Claude Code: live demos on the Claude API with cost caps and caching, a question box grounded only in the site's content, and a public MCP server.",
      evidence: [{ label: "How it was built", href: "/#built" }, { label: "MCP server", href: "/mcp/" }],
      result: "Live, with Lighthouse scores of 90+ on mobile and 100 for accessibility.",
      didnt: "One busy day of updates used up the hosting plan's daily storage writes and the question box went down; it now keeps answering if that happens.",
    },
  ],
  stopped: {
    heading: "Experiments I stopped",
    items: [
      { name: "Cross-checking the lab dispatch list against the drill log", note: "Not enough value yet. Stopped early on purpose." },
      { name: "AR core-logging concept (smart glasses)", note: "Not enough value yet. Stopped early on purpose." },
    ],
  },
};
