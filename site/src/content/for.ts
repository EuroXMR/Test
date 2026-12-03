// Unlisted application pages (/for/*): reachable only by direct link, noindex,
// not in the sitemap, menu or llms.txt. Copy from Santiago's brief, 2026-12-03.
export const forAgoda = {
  role: "Senior Product Manager, AI-Native Builder (Product AI Labs, Bangkok)",
  posting: "https://job-boards.greenhouse.io/agoda/jobs/8354887",
  headline: "Product AI Labs needs builders who ship before the meeting ends. Here's mine.",
  story: [
    "Mine sites run on data typed by hand at the end of 12-hour shifts. Metres, depths and sample IDs go into spreadsheets, and the errors surface weeks later, when the geologists are already using the data.",
    "I built an AI-assisted validator myself. Deterministic checks run first (gaps, overlaps, impossible depths, duplicate IDs); Claude only explains the findings and flags what rules can't express. Every identifier is stripped before anything reaches a model.",
    "My employer doesn't allow its data to be used with AI, so I tested it on my own simulations: randomised, anonymised logs shaped like the real data, with errors at the rate I see on site (1–2 per hole). It finds them far faster than a manual review. What didn't work: it isn't proven on real data yet, so I rebuilt it in the open as a demo anyone can try.",
  ],
  map: [
    { asked: "Building with AI every week", bring: "Live demos on the Claude API, and this whole site built by directing Claude Code.", href: "/#demos" },
    { asked: "Things people use", bring: "Web studio: 9 clients so far. The validator, tested on simulations built from real site experience.", href: "/work" },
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
    { k: "Find the real question.", v: "Not \"how do we use AI\": why do errors in hand-typed drilling data reach the geologists weeks late, and how many are there? From my own work on site, 1–2 per hole." },
    { k: "Connect the data.", v: "At Lynas I ran the RC grade control program on my own and managed the full sample chain of custody: sampling, registration, data entry, lab dispatch and follow-up. The validator I built (tested on my own simulations, never on employer data) checks a drill log against itself, with identifiers stripped first." },
    { k: "Make people use it.", v: "I coordinated daily with the geology team and wrote practical procedures to reduce sampling errors, so the fix became part of the shift, not an extra step." },
  ],
  close: "Travel 25–75%? I've lived on rigs, ships and remote camps. Yes.",
};
