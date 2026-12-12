/**
 * Single source of truth for every fact and every line of copy on the site
 * and in the CV PDF. Rules (see CLAUDE.md §3–4):
 *  - Only facts from the brief's fact sheet. Nothing invented.
 *  - Anything unknown is a literal TODO-marker string (square brackets, "TODO:", text). Components render it
 *    visibly, and `npm run todos` collects every one into TODO.md.
 *  - No employer/client data, no addresses, phone or document numbers.
 */

export type Status = "Active" | "In trial" | "In development" | "Concept" | "Under negotiation" | "Tender in progress" | "Stopped early" | "Simulation" | "Rules on real data";

export interface CaseCard {
  id: string;
  title: string;
  badge?: Status;
  stat?: string;
  problem: string;
  whatIDid: string;
  result?: string;
  note?: string;
  cta?: { label: string; href: string };
}

export interface Venture {
  name: string;
  whatItIs: string;
  role: string;
  status: Status;
  proof: string;
  link?: { label: string; href: string };
  /** Short form for the one-page CV. Same facts, fewer words. */
  cvLine: string;
}

export interface Role {
  url?: string;
  title: string;
  org: string;
  place: string;
  dates: string;
  notes?: string[];
}

export interface Interval {
  n: string; // "01"
  slug: string;
  label: string;
  accent: "iron" | "basalt" | "quartz" | "ochre" | "slate";
  from: number; // depth in metres, used for the core log + rail
  to: number;
}

// ---------------------------------------------------------------- identity
export const identity = {
  // Confirmed 2026-11-27: his name is Santiago. ("Deo" in the original brief was wrong.)
  shortName: "Santiago",
  displayName: "Santiago Puig",
  fullName: "Santiago Puig",
  location: "Perth, Western Australia",
  locationShort: "Perth, WA",
  workRights: "Work rights: Australia (full, no sponsorship), EU, UK, Switzerland, US, Chile, Mercosur · Open to relocation",
  // Confirmed by Santiago 2026-11-29.
  workRightsDetail: [
    // Santiago, 2026-12-02: 2031 was the bridging visa's end date, not a limit on his rights; say "full work rights", no date.
    "Australia: full work rights, no sponsorship needed",
    "European Union: Spanish citizen",
    "United Kingdom: through his British father",
    "Switzerland: raised in Basel",
    "Chile and Mercosur (South America): Chilean citizen",
    "United States: work visa valid to 2027; as a Chilean national, also eligible for the H-1B1 visa",
  ],
  // Forwarding address on sk1.au → Gmail (Cloudflare Email Routing). No LinkedIn: not used.
  email: "santiago@sk1.au",
  linkedin: "https://www.linkedin.com/in/santiago-puig-sk1/",
  emailNote: "",
  languages: [
    "Spanish (native)",
    "English (fluent)",
    "Italian (A2)",
    "Chinese (learning)",
  ],
  countries: ["Spain", "Chile", "Switzerland", "Australia", "Norway", "South Korea", "Italy", "Greece", "Monaco", "Cyprus"],
  background: "Born in Santiago, Chile, to a Spanish family; raised in Basel, Switzerland.",
  interests: "Sailing (instructed at a Barcelona nautical club), kendo, aviation, stoic philosophy, motorcycles, calisthenics, silver jewellery making.",
};

// ---------------------------------------------------------------- hero
// The five-second version, under the headline (2026-12-01).
export const atAGlance = [
  { k: "Now", v: "Lead Geology Technician, WA" },
  { k: "Degree", v: "Visual Design, U-tad Madrid" },
  { k: "Founder", v: "MEPA · PolarVector · Perth web studio" },
  { k: "Tickets", v: "BOSIET · STCW · Cert IV WHS" },
  { k: "Work rights", v: "Australia (full), EU, UK, US" },
];

// Repositioned 2026-12-03 (Santiago's brief): a general builder pitch, with
// mining as the hardest proving ground rather than the topic. Copy is final.
// House style keeps em dashes out, so the brief's dashes became parentheses.
export const hero = {
  metaDescription:
    "Santiago Puig turns slow, manual, error-prone work into software that works, built with AI and proved with a number. Live demos, real results, and what didn't work.",
  headline: "Not tomorrow. Not today. Yesterday.",
  subheadline:
    "I find the work that's slow, manual or error-prone (on mine sites, ships, labs and small businesses), build the fix myself with AI, prove it with a number, and kill what doesn't work. Fast.",
  byline: "Santiago Puig · Builder · Perth → open to relocation · EU & Chilean citizen",
  currently: "Now: Lead Geology Technician, Western Australia · Founder, MEPA and PolarVector · Director, Saint & Saint Studio · Building with Claude",
  ctas: [
    { label: "See the proof", href: "#proof" },
    { label: "CV (PDF)", href: "/cv.pdf" },
    { label: "Contact", href: "#contact" },
  ],
};

export const pitch = {
  proof: {
    heading: "Proof, not promises.",
    cards: [
      { title: "Field data QA", problem: "Hand-typed drilling data, errors found weeks too late.", built: "I built an AI-assisted validator: deterministic checks first, Claude only explains.", result: "Rule checks on real site data flagged 1–2 errors per hole; the AI layer runs only on synthetic data.", link: { label: "Try the demo →", href: "#demo-validator" } },
      { title: "Websites in days", problem: "Local businesses with no web presence.", built: "I build their sites with Claude Code and sell them face to face.", result: "9 clients so far." },
      { title: "Open-data research", problem: "Companies, vessels and supply chains: scattered public data, slow manual research.", built: "PolarVector turns it into structured research workflows.", link: { label: "polarvector.uk →", href: "https://polarvector.uk" } },
    ],
  },
  slogans: {
    manual: "Every week a process stays manual, someone pays for it.",
    bureaucracy: "Bureaucracy is a bug. I ship the patch.",
    final: "The best time to fix it was yesterday. The second best is now.",
  },
  how: {
    heading: "Find it. Build it. Prove it. Ship it or kill it.",
    steps: [
      { k: "Find it.", v: "I sit with the people doing the work and map where time and quality leak." },
      { k: "Build it.", v: "First version in days, by me. Deterministic code first; AI only where it earns its place." },
      { k: "Prove it.", v: "One number that matters: errors caught, hours saved, people still using it a month later. Plus honest limits." },
      { k: "Ship it or kill it.", v: "Hand it to engineers to harden, or stop it fast and move on." },
    ],
  },
  tested: {
    heading: "Tested where it's hardest.",
    // Santiago, 2026-12-03: his mining employers are publicly listed companies.
    text: "Remote mine sites of publicly listed companies, with strict data rules (Lynas Rare Earths, Gold Fields, Northern Star). Superyachts and offshore. Cargo inspection. A UK research company. A marine monitoring not-for-profit. Small businesses in Perth.",
    kicker: "If it works on a drill pad at 45°C with no signal, it works in your finance team.",
  },
  contactLine: "Got a process everyone hates?",
};

// ---------------------------------------------------------------- intervals
// Depth ranges are a design device (the site is a drill hole), not facts.
export const intervals: Interval[] = [
  // Order follows the page: the pitch, then experience and qualifications early (2026-11-30).
  { n: "01", slug: "field", label: "AI in the field", accent: "iron", from: 0, to: 12.4 },
  { n: "02", slug: "operations", label: "Field operations", accent: "basalt", from: 12.4, to: 27.0 },
  { n: "03", slug: "ventures", label: "Ventures", accent: "ochre", from: 27.0, to: 38.2 },
  { n: "04", slug: "demos", label: "Live demos", accent: "slate", from: 38.2, to: 47.6 },
  { n: "05", slug: "design", label: "Design", accent: "quartz", from: 47.6, to: 55.2 },
  { n: "06", slug: "lab", label: "Local AI lab", accent: "slate", from: 55.2, to: 60.9 },
  { n: "07", slug: "built", label: "How I built this site", accent: "basalt", from: 60.9, to: 68.3 },
  { n: "08", slug: "learning", label: "Currently learning", accent: "ochre", from: 68.3, to: 72.0 },
];

// ---------------------------------------------------------------- 01 AI in the field
export const field = {
  intro:
    "Mining runs on spreadsheets typed by hand at the end of long shifts. I built checks that catch the errors before they reach the geologists: plain rules on the real data, inside the site, and an AI layer that I only ever run on synthetic data, because my employer doesn't allow its data with AI.",
  cases: [
    {
      id: "validation",
      title: "Drilling data validation",
      badge: "Rules on real data",
      stat: "~1 error every 30 m",
      problem: "Metres and depths typed by hand in a grade control program, with errors found weeks later, after the data reached the geologists.",
      whatIDid:
        "Two layers. First, rule-based checks in plain code: gaps, overlaps, impossible depths, duplicate IDs. Second, an AI layer that explains each finding in plain words and flags what the rules can't express. To build and test the AI layer I made simulations: randomised, anonymised logs with the same structure as the real data and errors at the rates I see in the field.",
      result:
        "The rule-based checks ran on real site data, inside the site, with no AI involved: they flagged about 1–2 errors per hole (≈1 every 30 m). The AI layer, which explains each finding, has only ever seen synthetic data, because my employer doesn't allow its data with AI.",
      note: "Data note: no data from Lynas or any other employer has been used with an AI tool. The rule checks are ordinary code and never left the site; the AI layer and the demo below run on synthetic data I generated myself.",
      cta: { label: "Try a version of this →", href: "#demo-validator" },
    },
    {
      id: "dispatch",
      title: "Lab dispatch lists",
      badge: "Stopped early",
      problem: "Dispatch lists to the lab are built by hand, with the same error risk.",
      whatIDid:
        "The next step for the same workflow: cross-check the sample codes on a dispatch list against the drilling log before samples leave site.",
    },
    {
      id: "lithology",
      title: "Lithology identification",
      problem: "Lithology calls depend on experience. A second opinion helps, but only if it's honest about what it doesn't know.",
      whatIDid:
        "AI vision as a second pair of eyes, tested in the open. On four labelled public core photos, Claude Sonnet 5.5 named a WA spinifex komatiite that Haiku 5.5 called hornfels; both missed a listwanite, but said so with low confidence. Physical checks and a geologist still make the call.",
      cta: { label: "Try it →", href: "#demo-lithology" },
      // full results: /evals
    },
    {
      id: "ar",
      title: "AR core logging",
      badge: "Concept",
      problem: "Logging core means stopping to write, often with wet or gloved hands.",
      whatIDid:
        "Hands-free logging through smart glasses, with an assistant that knows the project's procedures and documents. The path is already open source: VisionClaude (by MR Dula Solutions, MIT licence) connects Ray-Ban Meta glasses to Claude Code and its MCP tools, so a site's own procedures could sit behind an MCP server like the one this site runs.",
      cta: { label: "See VisionClaude on GitHub →", href: "https://github.com/mrdulasolutions/visionclaude" },
    },
  ] satisfies CaseCard[],
};

// ---------------------------------------------------------------- 02 demos
export const demos = {
  banner: "Demo with synthetic data. Don't upload confidential company data.",
  validator: {
    title: "Drill log validator",
    blurb:
      "Rules where rules work, AI where judgment helps: deterministic checks run in code first (intervals, QA/QC spacing, skipped tickets, low recovery, an optional dispatch cross-check), then Claude reviews the whole sheet hole by hole, explains each finding in plain language and flags anything unusual the rules missed.",
  },
  lithology: {
    title: "Lithology helper",
    blurb:
      "Upload a core photo or pick a public sample image. Claude returns the likely lithology, the visual features it relied on and a confidence level.",
    disclaimer: "An assistant, not a geologist. Always verified by a qualified person.",
  },
};

// ---------------------------------------------------------------- 03 ventures
export const ventures = {
  intro: "I start things and get people to sign. Some of what I've built:",
  items: [
    {
      // Source: mepa.ngo (about, funders, projects, team pages), read 2026-11-27.
      name: "MEPA",
      whatItIs:
        "Mediterranean Environmental Protection Agency: an independent not-for-profit in Perth (incorporated association, WA). It's building a system that uses satellite radar, ship tracking and AI-assisted screening to find marine pollution and illegal fishing, then hands verified evidence to the authorities who can act.",
      role: "Founder · Director and Principal Investigator",
      cvLine: "Independent not-for-profit (WA) building satellite- and AI-assisted monitoring of marine pollution and illegal fishing. Bid submitted for an Australian Government marine-parks tender.",
      status: "Active",
      proof:
        "Bid submitted for an Australian Government tender for technology to monitor compliance in marine parks.",
      link: { label: "mepa.ngo", href: "https://www.mepa.ngo" },
    },
    {
      // Source: polarvector.uk/company + Companies House, read 2026-11-27.
      name: "PolarVector (UK)",
      whatItIs:
        "Open-source research on companies, vessels and supply chains: connecting maritime, corporate, sanctions and public data into one entity graph, with on-the-ground verification when the record isn't enough. Also does security testing.",
      role: "Founder and director",
      cvLine: "Open-source research on companies, vessels and supply chains from maritime, corporate and sanctions data. PolarVector Limited, England and Wales, 2024.",
      status: "Active",
      proof:
        "PolarVector Limited, registered in England and Wales on 2 April 2024 (company no. 15608431). Investigations partner to MEPA for vessel, ownership and sanctions research.",
      link: { label: "polarvector.uk", href: "https://polarvector.uk" },
    },
    {
      name: "Saint & Saint Studio (Cyprus)",
      // Santiago, 2026-11-30: the company holds properties; building permits in progress.
      whatItIs: "Real-estate development company in Cyprus. We hold properties there, with building permits in progress.",
      role: "Director",
      cvLine: "Real-estate development in Paphos, Cyprus: properties held, building permits in progress (company no. HE 467457; hermeshills.com).",
      status: "Active",
      proof: "Registered in Cyprus, company no. HE 467457, based in Paphos.",
      link: { label: "Project site: hermeshills.com", href: "https://hermeshills.com" },
    },
    {
      name: "Perth web studio",
      whatItIs:
        "Websites for local businesses: I find them, build their sites with Claude Code and sell them in person.",
      role: "Sole trader",
      cvLine: "Sites for local businesses, built with Claude Code and sold in person: 9 clients.",
      status: "Active",
      proof: "9 clients so far.",
    },
  ] satisfies Venture[],
};

// ---------------------------------------------------------------- 04 field operations
export const operations = {
  callout:
    "Safety-critical environments: offshore vessels, superyachts, diamond and RC drilling. Certificate IV in Work Health and Safety. Mining work here is FIFO (fly-in, fly-out): you fly to a remote site and work 12-hour shifts every day of the rotation, up to 15 days in a row, then fly home.",
  themes: [
    "Safety-critical operations",
    "Strict procedures",
    "Heavy equipment",
    "Multidisciplinary crews",
    "Remote and harsh conditions",
  ],
  // Most recent first. Source: Santiago's CV (2026-11-27) + brief §4.
  // Mine site names are left out on purpose (brief §3.2: no site names).
  roles: [
    {
      title: "Lead Geology Technician",
      org: "Lynas Rare Earths (via Mining International People)",
      url: "https://lynasrareearths.com/",
      place: "Western Australia · FIFO, 8 days on / 6 off, 12-hour shifts",
      dates: "06/2026 – present",
      notes: [
        "Ran the RC grade control program on my own, without a Senior Geology Technician, coordinating daily with the geology team.",
        "Managed the full sample chain of custody: sampling, registration, data entry, lab dispatch and follow-up.",
        "Blast-hole and grade-control sampling.",
        "Identified transitional (TR) geology while drilling: when asbestos-bearing carbonatite appears, the rig is stopped, sometimes on my own call.",
        "Wrote practical procedures to reduce sampling errors.",
      ],
    },
    {
      title: "Geology Technician",
      org: "Gold Fields (via Mining International People)",
      url: "https://www.goldfields.com/",
      place: "Western Australia · FIFO, 8 days on / 6 off, 12-hour shifts",
      dates: "11/2025 – 06/2026",
      notes: ["Core logging (marking, measuring, orienting, cutting, photographing), RC and DD sampling, lab dispatch in acQuire, pit operations."],
    },
    {
      title: "Geology Technician, Exploration",
      org: "Northern Star Resources (via Silverstone)",
      url: "https://www.nsrltd.com/",
      place: "Northern Territory · FIFO, 15 days on / 12 off, 12-hour shifts",
      dates: "06/2025 – 10/2025",
      notes: ["RC and DD sample handling and dispatch, RQD and core tray preparation for geologist review."],
    },
    {
      title: "Exploration Driller Offsider (diamond core)",
      org: "West Core Drilling",
      place: "Western Australia · FIFO, 2 weeks on / 1 off, 12-hour shifts",
      dates: "04/2025 – 06/2025",
    },
    {
      title: "Recycling Auditor",
      org: "City of Fremantle",
      url: "https://www.fremantle.wa.gov.au/",
      place: "Perth, WA",
      dates: "01/2025 – 04/2025",
    },
    {
      // Santiago, 2026-11-30/12-03: Echelon I, Limassol, Cyprus, 03/2024 – 07/2024.
      title: "Deckhand / Engineering Crew",
      org: "M/Y Echelon I (32 m Sanlorenzo motor yacht, built 2022)",
      place: "Limassol, Cyprus",
      dates: "03/2024 – 07/2024",
    },
    {
      title: "Offshore Deckhand & Junior Officer",
      org: "M/Y Younan (33 m superyacht)",
      place: "Athens, Greece",
      dates: "01/2024 – 03/2024",
    },
    {
      title: "Offshore Deckhand & Engineering Assistant",
      org: "M/Y Tribu (55 m exploration yacht)",
      place: "Savona, Italy · Europe",
      dates: "08/2023 – 01/2024",
      notes: ["Assisted the Chief Engineer with maintenance, troubleshooting and refits; rigging; bridge watch on international voyages."],
    },
    {
      title: "Industrial Inspector / QA Auditor",
      org: "Verify Cargo",
      place: "Part-time, remote · multinational, on call",
      dates: "09/2022 – 12/2024",
      notes: ["Cargo and container compliance audits; reports to stakeholders."],
    },
  ] satisfies Role[],
  // Each credential links to the official body that defines it (links checked 2026-11-29).
  certifications: [
    { group: "Maritime", name: "STCW Basic Safety Training", detail: "STCW 95, 2010 amendments", issuer: "IMO convention", url: "https://www.imo.org/en/ourwork/humanelement/pages/stcw-conv-link.aspx" },
    { group: "Maritime", name: "Designated Security Duties", detail: "Ship security under the ISPS Code", issuer: "IMO / STCW", url: "https://www.imo.org/en/OurWork/Security/Pages/SOLAS-XI-2%20ISPS%20Code.aspx" },
    { group: "Maritime", name: "STCW Cyber Security Risk", detail: "Maritime cyber awareness", issuer: "STCW" },
    { group: "Maritime", name: "Yachtmaster Offshore theory", detail: "Theory exam passed", issuer: "RYA", url: "https://www.rya.org.uk/course-finder/coastal-skipperyachtmaster-offshore-theory-course/" },
    { group: "Maritime", name: "Powerboat Level 2", detail: "2024", issuer: "RYA", url: "https://www.rya.org.uk/course-finder/level-2-powerboat-handling/" },
    // Confirmed by Santiago 2026-11-29: BOSIET with HUET and CA-EBS, plus TSbB.
    { group: "Offshore", name: "BOSIET with CA-EBS", detail: "Basic offshore safety induction, incl. HUET (helicopter underwater escape) with compressed-air emergency breathing", issuer: "OPITO", url: "https://opito.com/for-learners-opito/training-standards-qualifications-opito" },
    { group: "Offshore", name: "Travel Safely by Boat (TSbB)", detail: "Vessel transfer and sea survival for offshore workers", issuer: "OPITO", url: "https://opito.com/for-learners-opito/training-standards-qualifications-opito" },
    { group: "Offshore", name: "Advanced firefighting", issuer: "OPITO" },
    { group: "Offshore", name: "Oil & gas medical, First Aid + CPR", issuer: "Offshore fitness and first aid" },
    { group: "Safety", name: "Certificate IV in Work Health and Safety", detail: "BSB41419", issuer: "Australian qualification", url: "https://training.gov.au/Training/Details/BSB41419" },
    { group: "Site", name: "White Card", detail: "CPCCWHS2001 construction induction", issuer: "WorkSafe WA", url: "https://www.worksafe.wa.gov.au/construction-induction-training" },
    { group: "Site", name: "High Risk Work Licence: forklift", detail: "TLILIC0003", issuer: "National licence", url: "https://training.gov.au/Training/Details/TLILIC0003" },
    { group: "Site", name: "Enter and work in confined spaces", detail: "RIIWHS202E", issuer: "Australian unit", url: "https://training.gov.au/Training/Details/RIIWHS202E" },
    { group: "Site", name: "Work safely at heights", detail: "RIIWHS204E", issuer: "Australian unit", url: "https://training.gov.au/Training/Details/RIIWHS204E" },
    { group: "Site", name: "Remove non-friable asbestos", detail: "CPCCDE3014", issuer: "Australian unit", url: "https://training.gov.au/Training/Details/CPCCDE3014" },
    { group: "Site", name: "Demolition", detail: "CPCCCM2009", issuer: "Australian unit", url: "https://training.gov.au/Training/Details/CPCCCM2009" },
    { group: "Driving", name: "WA driver licence", issuer: "Western Australia" },
    { group: "Driving", name: "Heavy Rigid (HR)", detail: "On L-plates", issuer: "Western Australia" },
    { group: "Driving", name: "EU driving licence", issuer: "European Union" },
  ] as { group: "Maritime" | "Offshore" | "Safety" | "Site" | "Driving"; name: string; detail?: string; issuer: string; url?: string }[],
  software: [
    { name: "acQuire", what: "Geoscience data management, sample registration and lab dispatch", url: "https://www.acquire.com.au/" },
    { name: "Imago", what: "Core photography and image-based logging", url: "https://www.seequent.com/products-solutions/imago/" },
    { name: "acQuire Arena", what: "acQuire's web platform for geoscience data", url: "https://www.acquire.com.au/" },
    { name: "Leapfrog Geo", what: "3D geological modelling", url: "https://www.seequent.com/products-solutions/leapfrog-geo/" },
    { name: "QGIS", what: "Open-source GIS mapping", url: "https://qgis.org/" },
  ] as { name: string; what: string; url?: string }[],
  study: "Certificate IV in Work Health and Safety (BSB41419)",
};

// ---------------------------------------------------------------- 05 design
export const design = {
  // Source: Santiago's design portfolio (formerly sk1.au on Squarespace), 2026-11-29.
  line: "Design is how I explain things: I make complex ideas visible.",
  degree: "Degree in Visual Design, U-tad (Centro Universitario de Tecnología y Arte Digital, attached to Universidad Camilo José Cela), Madrid, 2022",
  exchange: "One year at Sogang University, Seoul, South Korea, on a scholarship",
  // Corrected 2026-12-03 (Santiago): an internship in 2022, not Junior Designer 2022–2023.
  balenciaga: "Design Intern, Balenciaga, Madrid, 2022",
  education: [
    { title: "Degree in Visual Design", org: "U-tad", orgFull: "Centro Universitario de Tecnología y Arte Digital, attached to Universidad Camilo José Cela", place: "Madrid", year: "2022", url: "https://u-tad.com/" },
    { title: "Scholarship year", org: "Sogang University", orgFull: "", place: "Seoul, South Korea", year: "", url: "https://www.sogang.ac.kr/" },
    { title: "Design Intern", org: "Balenciaga", orgFull: "", place: "Madrid", year: "2022", url: "https://www.balenciaga.com/" },
  ],
  practice: "Art direction, typography, brand identity, photography, architectural film and real-time 3D.",
  highlights: [
    "Drone photograph of Zaragoza's Pilar Cathedral reflected in the river: featured on PhotoVogue (Condé Nast) and used on the city's summer 2024 parade billboard.",
    "\"Casa Velo\", an architectural film for Dana Arquitectos: shot on a gimbal-stabilised Sony A7, edited in Premiere Pro and After Effects, graded in DaVinci Resolve.",
    "A 1:1 digital replica of Quarry Bay, Hong Kong, modelled from scratch in 3ds Max using satellite measurements, with no bought-in assets; sold on 3D asset libraries.",
    "Promotional photography for Oasys MiniHollywood, the western film set turned theme park in Almería, Spain.",
    "Album design for singer Cecilia Blanco's \"Ley de Vida\": cover, disc, digipak and lyric booklet.",
    "MEPA's brand, marketing and campaigns, done pro bono.",
    "Everything in this gallery was made by hand, before generative AI.",
  ],
  tools: ["Unreal Engine", "Twinmotion", "SketchUp", "3ds Max", "Adobe Dimension", "Autodesk Alias", "AutoCAD"],
  tools2d: ["Illustrator", "Photoshop", "Lightroom", "After Effects", "Premiere Pro", "InDesign", "Figma", "DaVinci Resolve"],
  // Santiago, 2026-11-29: full professional command of the Adobe suite.
  adobe: "Adobe Creative Suite at an expert, professional level: Photoshop, Illustrator, InDesign, Lightroom, After Effects and Premiere Pro.",
  gallery: [
    // Added 2026-11-29 from Santiago: posters made before generative AI, by hand.
    { src: "/design/lytuo-jewelry.webp", w: 787, h: 1400, alt: "Fashion poster: a woman in a black blazer at dusk wearing a large silver hoop earring, with HANDCRAFT PREMIUM JEWELRY at the top and LYTUO set vertically down the side", caption: "LYTUO, handcrafted jewellery: posters, art direction and type. Swipe for the second.",
      slides: [{ src: "/design/lytuo-love.webp", w: 791, h: 1400, alt: "LYTUO poster: a smiling woman in profile wearing LOVE hair clips and long crystal tassel earrings, framed over a larger blurred and colour-shifted copy of the same shot, with LYTUO set vertically three times" }] },
    { src: "/design/mol-flow.webp", w: 800, h: 1195, alt: "Poster: a woman's face lit low in a dark pool, overlaid with fluid pink and white lettering spelling mol and flow", caption: "mol flow: custom liquid lettering over a night pool shoot." },
    { src: "/design/pride-seoul.webp", w: 800, h: 1067, alt: "Night photo looking up past lit trees and a traditional Korean tiled roof, with PRIDE and the Korean word 자부심 set vertically, and a red crest bearing IHS", caption: "PRIDE / 자부심: a poster from my year in Seoul, photo and Hangul typography." },
    { src: "/design/balenciaga-moto.webp", w: 800, h: 1000, alt: "Overhead photo of a rider on a red Ducati carrying bunches of flowers, torn through by a grey textured layer, with the Balenciaga logo in white", caption: "Balenciaga: photo collage with a torn-paper reveal." },
    { src: "/design/czechia-skoda.webp", w: 1000, h: 595, alt: "A Skoda Octavia at dusk on a dirt track, headlights on and a door open, with CZECHIA in tall thin white letterforms and SKODA spaced out below", caption: "Czechia: night photography and a display typeface drawn around the car's headlights." },
    { src: "/design/sivana-verano.webp", w: 787, h: 1400, alt: "Red summer poster with black and white palm leaves and the word VERANO stacked in tall rough black letters, under ES and above SIVANA BEACH CLUB", caption: "\"Es verano\": summer poster for Sivana Beach Club, type and layout. Phone number blurred here." },
    { full: true, src: "/design/melk-abbey-drone.webp", w: 1400, h: 1049, alt: "Straight-down drone photo at golden hour of Melk Abbey in Austria: green copper domes, orange roofs, a courtyard garden and the town below", caption: "Melk Abbey, Austria, straight down at golden hour, shot on my DJI Mavic Pro." },
    { src: "/design/activewear-pages.webp", w: 1000, h: 1244, alt: "Two e-commerce product pages side by side for loose drawstring trousers, in burgundy and red, each with six photos of a model in a bright studio", caption: "Product pages for a Korean activewear label: photography, art direction and layout, in two colourways." },
    { src: "/design/kawasaki-night.webp", w: 1400, h: 721, alt: "Red-lit night shoot of a motorcycle and a rider in a helmet, with tall thin white letterforms and cropped strips of the rider's eyes", caption: "Night shoot: art direction, photography and display type." },
    { src: "/design/pagani-type.webp", w: 1400, h: 854, alt: "Black-and-white photo of a raised chin and throat with fluid black lettering spelling pagani flowing across it", caption: "Typography that moves with the image: custom fluid lettering over photography." },
    { src: "/design/think-blue.webp", w: 1400, h: 787, alt: "Aerial photo of small sailing boats scattered on turquoise water, with the words THINK BLUE in thin white lettering", caption: "Think Blue: campaign artwork for Europe's clean bathing waters. Drone photo over Austria, shot on a Mavic 3's Hasselblad camera." },
    { src: "/design/ley-de-vida-cover.webp", w: 1000, h: 1000, alt: "Album cover: a woman seen from behind holding an acoustic guitar upright along her back against black, with the title LEY DE VIDA and CECILIA BLANCO in thin white capitals", caption: "\"Ley de Vida\", Cecilia Blanco: album cover and lettering." },
    { src: "/design/ley-de-vida-digipak.webp", w: 1400, h: 574, alt: "Open CD digipak: a studio mixing desk photo, a red marbled disc printed LEY DE VIDA, and a photo of the singer playing a red guitar", caption: "The same album as a digipak: disc, inner panels and photography." },
    { full: true, src: "/design/quarry-bay-render.webp", w: 1200, h: 675, alt: "3D render looking up between dense teal, grey and yellow Hong Kong apartment towers covered in balconies and air-conditioning units", caption: "Quarry Bay, Hong Kong: a 1:1 model built by hand in 3ds Max, every balcony and pipe, rendered in Arnold. Swipe for the viewport, a close-up and a poster.",
      slides: [
        { src: "/design/quarry-bay-3dsmax.webp", w: 1400, h: 793, alt: "3ds Max viewports showing a dense model of Hong Kong apartment towers with balconies, air-conditioning units and hanging laundry" },
        { src: "/design/quarry-bay-arnold.webp", w: 1200, h: 628, alt: "Close-up in 3ds Max of a modelled facade with an air-conditioning unit, pipes and a TV aerial, with the Arnold render settings window open" },
        { src: "/design/quarry-bay-future.webp", w: 1200, h: 675, alt: "Black-and-white poster made from the Quarry Bay render, with large translucent letterforms and the word FUTURE" },
      ] },
    { src: "/design/minihollywood-1.webp", w: 707, h: 669, alt: "Black-and-white photo of a cowboy walking down a dusty western film-set street towards a sheriff and a horse", caption: "Promotional photography for Oasys MiniHollywood, Almería." },
    { src: "/design/minihollywood-2.webp", w: 1054, h: 922, alt: "Black-and-white photo of a gunfight staged on a western film-set street, a revolver in the foreground", caption: "\"Trying to be as quick-handed with the camera as these guys with the handgun.\"" },
    { src: "/design/beach-house-aerial.webp", w: 1200, h: 618, alt: "3D render from above of a white beach house with two folded roofs around an open courtyard, sand and moored sailing boats beyond, orange trees in the foreground", caption: "Beach house: architecture and interiors modelled and rendered in 3D. Swipe for the courtyard bathroom.",
      slides: [
        { src: "/design/beach-house-courtyard.webp", w: 1200, h: 675, alt: "3D render looking down into the courtyard bathroom: sand floor, a red mosaic circle with a potted palm, a freestanding tub, an outdoor shower and climbing plants lit at dusk" },
        { src: "/design/beach-house-bath.webp", w: 1200, h: 675, alt: "3D render of the freestanding bath in front of slatted timber screens and bamboo, with the sea visible through the slats" },
      ] },
    { src: "/design/barcelona-chair.webp", w: 1200, h: 675, alt: "3D render of a black leather Barcelona chair on a square of dry grass on white marble, with BARCELONA in huge white letters and HOGAR DE DISEÑO AHORA AL 50% on the right", caption: "Barcelona: 3D render and type for a design-furniture sale." },
    { src: "/design/unreal-renders.webp", w: 1400, h: 390, alt: "Two architectural renders: a bright living-dining room with floor-to-ceiling windows to a beach, and a house exterior at dusk with warm lighting", caption: "Interior and exterior renders, real-time in Unreal Engine." },
  ] as { full?: boolean; src: string; w: number; h: number; alt: string; caption: string; slides?: { src: string; w: number; h: number; alt: string }[] }[],
};

// ---------------------------------------------------------------- 06 local AI lab
// Gallery order, most relevant first (a piece marked full: true takes two thirds of the width, next to the following portrait piece); the first `designFeatured` show
// straight away and the rest sit behind "See more".
export const designOrder = [
  "quarry-bay-render", "think-blue", "balenciaga-moto", "lytuo-jewelry", "pagani-type", "ley-de-vida-cover", "czechia-skoda", "beach-house-aerial",
  "melk-abbey-drone", "kawasaki-night", "activewear-pages", "mol-flow", "pride-seoul", "barcelona-chair", "ley-de-vida-digipak", "sivana-verano",
  "unreal-renders", "minihollywood-1", "minihollywood-2",
];
export const designFeatured = 8;
export const designPreviewNote = "A small preview: a fraction of everything I've designed, shot and built.";

export const lab = {
  intro: "I run local LLMs on my own hardware.",
  models: "Open-weight models such as Qwen and DeepSeek",
  hardware: "NVIDIA Quadro RTX 5000, NVIDIA GeForce RTX 3070 Ti and AMD Radeon RX 9070",
  photo: "",
  skills: "Self-taught: Python scripting, APIs, automation, AI-assisted development with Claude Code.",
  // Security investigation (smart projector) is deliberately NOT shown until written up (brief §4).
};

// ---------------------------------------------------------------- 07 how I built this
export const built = {
  intro:
    "I directed Claude Code to build this site from a written brief. Below, in short: the rules I set, the decisions worth explaining, and what went wrong along the way.",
};

// ---------------------------------------------------------------- 08 learning
export const learning = {
  items: [
    "Geology BSc (Hons), enrolled",
    "Building with the Claude API and Claude Code: this site's demos are where I practise",
    "Chinese",
    "FPV drone flying, working towards the licence",
    "Heavy Rigid truck driving (on L-plates)",
  ],
};

// CV versions for the roles Santiago is applying to (2026-11-30). Same facts,
// reordered: the evidence each role asks for comes first.
export interface CvVariant {
  role: string; file: string; summary: string;
  first?: { heading: string; bullets: string[] };
  aiBullets: string[]; leadNotes?: number; hideVentures?: boolean; compact?: boolean;
}
export const cvVariants: Record<"community" | "appliedAi" | "support" | "privacyAi" | "productOps" | "aiAutomation" | "onboarding" | "techSupport" | "safetyInvestigations" | "translator" | "aiBuilder", CvVariant> = {
  community: {
    role: "Community Engagement Manager, Data Centres (Australia)",
    file: "cv-community-engagement.pdf",
    summary:
      "Perth-based field operator and founder who earns the trust of people from very different worlds: mine crews, a local council, government buyers and small businesses. I turn complex plans into plain language, work independently across remote sites, and know regional Western Australia from years of FIFO work.",
    first: {
      heading: "Community, government and stakeholder work",
      bullets: [
        "Founded MEPA, a not-for-profit for satellite- and AI-assisted monitoring of marine pollution and illegal fishing; MEPA has submitted a bid for an Australian Government marine-parks tender.",
        "Worked inside local government as Recycling Auditor for the City of Fremantle.",
        "Director of a Cyprus real-estate company that holds properties, with building permits in progress through the local authorities.",
        "Years on remote mine sites in Western Australia and the Northern Territory on FIFO rosters; good working relationships with the recruitment agencies, and I know the founders of FIFO Australia.",
        "A visual designer by training: I ran MEPA's brand and campaigns pro bono, and explain technical work so non-specialists can act on it.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 2,
    hideVentures: true,
  },
  appliedAi: {
    role: "Applied AI Architect, Beneficial Deployment (Sydney)",
    file: "cv-applied-ai-architect.pdf",
    summary:
      "Field operator and founder who gets AI adopted where nobody uses it yet. I prototype with the Claude API, evaluate models against labelled data, design for privacy and cost, and earn specialists' trust by showing where a tool fails. A self-taught builder, not a software engineer.",
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
      "Built two public Claude demos on synthetic data: a drill-log validator (rules in code first, Claude explains and flags what rules miss) and a lithology helper that reports confidence, alternatives and physical checks.",
      "Evaluated Claude Haiku 5.5 against Sonnet 5.5 on labelled core photos to choose the model per task, with caching, per-visitor and daily caps to keep cost predictable.",
      "Built sk1.au by directing Claude Code: a streaming question box grounded in the site's content, a public MCP server, and a deployment playbook.",
    ],
    leadNotes: 1,
    compact: true,
  },
  support: {
    role: "Product Support Specialist (Sydney)",
    file: "cv-product-support.pdf",
    summary:
      "Hands-on problem solver who builds with the Claude API and Claude Code and enjoys the hunt: finding why something is wrong, fixing it at the root, and writing it down so it doesn't happen again. Clear, patient writer; used to high-pressure, safety-critical work where details matter.",
    first: {
      heading: "Technical troubleshooting and support",
      bullets: [
        "Run my own Claude-powered site end to end and debug it in production: a stale answer cache, platform write limits, streaming answers. Each fix is written up (sk1.au).",
        "Built two Claude API demos with structured outputs, caching and rate limits; I read API documentation closely and test before I trust.",
        "Wrote practical procedures at Lynas to reduce sampling errors, and managed the full sample chain of custody: the unglamorous foundations that stop problems coming back.",
        "Part-time remote QA Auditor for Verify Cargo (multinational, on call): compliance audits and clear reports to stakeholders.",
        "Build websites for local businesses with Claude Code as a sole trader, finding them and selling to them in person.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 2,
    hideVentures: true,
  },
  privacyAi: {
    role: "Senior Analyst, Data Privacy & AI (Bangkok)",
    file: "cv-data-privacy-ai.pdf",
    summary:
      "I've worked where rules are strict and mistakes are expensive: compliance audits, chain of custody on a mine site, ship security. Now I bring AI into those places without breaking the rules, and I've done it at work, not just in theory: I decide which data may reach a model, which checks stay in plain code, and how results are verified before anyone relies on them. EU citizen, ready to relocate to Bangkok.",
    first: {
      heading: "Data privacy, AI governance and risk in practice",
      bullets: [
        "Set a data boundary for AI at work: my employer doesn't allow its data with AI tools, so the rule-based checks run as ordinary code on site, and the AI layer and public demo use only synthetic data I generated. Written up as a playbook (sk1.au/playbook).",
        "Privacy by design in my drill-log validator: hole and sample IDs are swapped for neutral codes before anything reaches the model (checked by an automated test), the sheet is never stored, and every AI review states exactly which rows it covered.",
        "Designed the controls for my own AI product, sk1.au: API keys kept server-side, per-visitor rate limits and daily spend caps, answers grounded only in published content, and a security baseline (CSP, HSTS, CAA records).",
        "Evaluate before trusting: tested Claude Haiku 5.5 against Sonnet 5.5 on labelled data to choose a model per task, and published the results and failure cases (sk1.au/evals).",
        "Compliance auditing: part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), with audit reports to stakeholders; Recycling Auditor for the City of Fremantle.",
        "Chain of custody and procedures: manage the full sample chain of custody on a grade control program, and wrote procedures at Lynas to reduce sampling errors.",
        "Founder of PolarVector (UK, 2024): open-source research on companies, vessels and supply chains from maritime, corporate and sanctions data. Trained in ship security (ISPS) and STCW cyber security risk.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  productOps: {
    role: "Product Operations Analyst (Bangkok)",
    file: "cv-product-operations.pdf",
    summary:
      "Agoda's product is content: images, structured data and copy. I've worked on all three. A visual designer by training (degree, Madrid), I build data-quality tools that check thousands of rows in under a second, and I use SQL, Python, LLMs and MCP to automate the repetitive parts, with checks before anyone relies on the output. Lived in 10 countries; relocating to Bangkok at my own cost.",
    first: {
      heading: "Content, data and AI for product operations",
      bullets: [
        "Structured data quality: built a public tool (sk1.au) that checks Excel and CSV sheets of up to 10,000 rows in under a second for gaps, overlaps, broken ID sequences and missing QC samples, cross-checks them against a second sheet, and has an LLM explain each finding. Synthetic data only.",
        "LLMs and MCP in production: run a public MCP server and a Claude-powered question box on my own site, with structured JSON output, caching, rate limits and daily spend caps.",
        "Data before opinions: tested two models on labelled data before choosing one per task, and published the results and failure cases (sk1.au/evals).",
        "Images and copy: art direction, photography and layout, including e-commerce product pages for a Korean activewear label; a drone photograph featured on PhotoVogue (Condé Nast) and used on a city billboard. My site runs in English and Spanish.",
        "Owning a process end to end: ran the RC grade control program at Lynas on my own, managed the sample chain of custody from data entry to lab dispatch, and wrote procedures that reduce sampling errors. Data entry and dispatch in the acQuire database at Gold Fields.",
        "Reporting to stakeholders: part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), writing audit reports; I build websites for local businesses with Claude Code and sell them in person (9 clients so far).",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  aiAutomation: {
    role: "Team Lead, AI & Automation (Bangkok)",
    file: "cv-ai-automation.pdf",
    summary:
      "Hands-on builder who ships automation with the controls built in: deterministic checks first, LLMs only where judgment helps, and evaluation and audit trails before anyone relies on the output. Self-taught in TypeScript, Python and SQL; I build with the Claude API, MCP and Claude Code. Background in compliance audits and chain of custody. EU citizen, relocating to Bangkok at my own cost.",
    first: {
      heading: "Shipped and running: AI automation with controls",
      bullets: [
        "Rules first, LLM second, a person decides: my drill-log checker (sk1.au) runs deterministic checks on up to 10,000 rows in under a second, then sends findings to Claude in batches (500 rows, 6 in parallel, timeouts, failed batches reported) and states exactly which rows the AI covered. Synthetic data only.",
        "Guardrails before the model: identifiers swapped for neutral codes (checked by an automated test), structured JSON output, per-visitor rate limits, a daily global cap and a 30-day cache keyed on a SHA-256 of the input.",
        "Evaluation before trust: tested Claude Haiku 5.5 against Sonnet 5.5 on labelled data, chose the model per task on accuracy and cost, and published the failure cases (sk1.au/evals).",
        "MCP: built and run a public MCP server (JSON-RPC, four read-only tools) on Cloudflare Workers.",
        "Engineering practice: Git, automated test suites, scripted deploys with a verification step; production bugs (a stale answer cache, platform write limits) fixed at the root and written up in a public build log. Built with Claude Code.",
        "Controlled environments: managed the sample chain of custody from data entry to lab dispatch and wrote procedures to reduce sampling errors; part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), writing audit reports for stakeholders.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  onboarding: {
    role: "Onboarding Program Manager, APAC (Singapore)",
    file: "cv-onboarding-apac.pdf",
    summary:
      "Operator who makes sure things arrive ready and nothing falls through the cracks: samples reach the lab with an unbroken chain of custody, data is checked before anyone relies on it, exceptions are handled by procedure, not by luck. I've started over in 10 countries, so I know from the receiving end how much a first day sets the tone. I use AI to take the repetitive work off people's plates. EU citizen, ready to relocate to Singapore.",
    first: {
      heading: "Coordination, process and people",
      bullets: [
        "Day-to-day coordination on my own: ran the RC grade control program at Lynas without a Senior Geology Technician, coordinating daily with the geology team on 12-hour FIFO shifts.",
        "Nothing lost in handover: managed the full sample chain of custody (sampling, registration, data entry, lab dispatch and follow-up), and wrote practical procedures to reduce errors.",
        "Often the new hire: since 2022 I've started at four mining companies, on three superyachts and with a multinational inspection company, across Australia, Cyprus, Greece and Italy.",
        "Remote and on call: part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), writing clear reports for stakeholders.",
        "Templated work, automated and checked: I build tools with LLMs that turn messy spreadsheets into clear reports, with plain checks first and a person reviewing before anything goes out (sk1.au).",
        "Writing and design for non-specialists: a degree in Visual Design; I wrote a public playbook on bringing AI into a workplace with strict rules (sk1.au/playbook), and run this site in English and Spanish.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  techSupport: {
    role: "Technical Customer Support Specialist (remote, Australia)",
    file: "cv-technical-support.pdf",
    summary:
      "Builder who debugs from first principles: I find what's actually going wrong, fix it at the root and write it down so it stays fixed. I build with LLM APIs, agents and MCP, and read and troubleshoot TypeScript, JavaScript and Python. Used to remote, international work and to explaining technical problems in plain English. Based in Perth, Australia, with full work rights.",
    first: {
      heading: "Technical troubleshooting, APIs and AI",
      bullets: [
        "Debugging in production on my own AI product (sk1.au): a race where a slow AI reply for an earlier file overwrote a newer result (fixed with run ids), a stale answer cache, and a platform write limit that stopped the question box. Each fixed at the root; the lessons are written up on the site.",
        "APIs and integrations: built on the Claude API with streaming (server-sent events), structured JSON output, batching with timeouts and failure reporting, rate limits and caching; a public MCP server (JSON-RPC) on Cloudflare Workers; a text-to-speech Listen mode.",
        "Patterns into product fixes: load-tested my own tool with 10,000-row and messy real-world files, found where it broke (rows left unreviewed at scale, unusual number formats, title rows) and fixed it, with automated tests so it stays fixed.",
        "LLMs and agents, hands-on: I build every week with Claude Code, and tested two models on labelled data before choosing one per task, publishing the failure cases (sk1.au/evals).",
        "Documentation that helps: a public build log, a playbook for bringing AI into a workplace with strict data rules (sk1.au/playbook), and written procedures at Lynas that reduce sampling errors.",
        "Remote and customer-facing: part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), writing reports for stakeholders; I build websites for local businesses with Claude Code and sell them in person (9 clients).",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  safetyInvestigations: {
    role: "Global Safety Investigations Specialist (Singapore)",
    file: "cv-safety-investigations.pdf",
    summary:
      "Investigator by temperament: I reconstruct what happened from incomplete records, write findings someone else can verify, and escalate on judgment when it matters. I founded an open-source research company (companies, vessels, sanctions) and a marine-monitoring not-for-profit that hands verified evidence to authorities. I build with LLMs, test where they fail, and design the guardrails around them. EU citizen, ready to relocate to Singapore.",
    first: {
      heading: "Investigations, evidence and AI safety in practice",
      bullets: [
        "Founder of PolarVector (UK, 2024): open-source research on companies, vessels and supply chains, connecting maritime, corporate, sanctions and public data into one entity graph, with on-the-ground verification when the record isn't enough.",
        "Director and Principal Investigator, MEPA: a not-for-profit building a system that uses satellite radar, ship tracking and AI-assisted screening to find marine pollution and illegal fishing, and hands verified evidence to the authorities who can act.",
        "Investigating model behaviour: tested Claude Haiku against Sonnet on labelled data and published the failure cases (sk1.au/evals); when my validator's AI started flagging normal QC samples as errors, I traced it to missing context in the prompt, fixed it and re-tested.",
        "Guardrails against misuse: my site's question box treats every question as data, refuses off-topic and \"ignore your instructions\" requests, and has per-visitor and daily limits; identifiers are stripped before anything reaches a model, checked by an automated test.",
        "Evidence and escalation: manage the sample chain of custody on a drilling program; stop the rig on my own call when asbestos-bearing rock appears; wrote procedures to reduce sampling errors.",
        "Findings others can verify: part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), writing audit reports for stakeholders. Comfortable with SQL and Python for case data; trained in ship security (ISPS) and STCW cyber security risk.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  translator: {
    role: "Translator / Linguist, Spanish and English (freelance)",
    file: "cv-translator-spanish.pdf",
    summary:
      "Native Spanish speaker, born in Santiago, Chile, to a Spanish family and educated in Madrid, so at home in both Latin American and European Spanish. Fluent English, my working language in Australia and on yachts in Europe. I've done paid Spanish–English translation, and I work with AI tools every day, so editing AI output for accuracy, tone and natural flow is how I already work.",
    first: {
      heading: "Languages, localisation and AI-assisted editing",
      bullets: [
        "Paid translation between Spanish and English.",
        "Both main variants of Spanish: born and lived in Chile, Spanish family, degree in Madrid; raised in Basel, Switzerland. Italian (A2), Chinese (learning); lived, studied or worked in 10 countries.",
        "AI-assisted workflows every day: I build with Claude and Claude Code, and never ship AI output unchecked: plain checks first, then the model, then a person who reviews.",
        "An eye for how words read and sound: a degree in Visual Design (art direction, typography, photography, product pages and architectural film).",
        "Attention to detail as a habit: manage a sample chain of custody where every label must match, wrote procedures to reduce errors, and worked as a remote QA Auditor for Verify Cargo (multinational, 2022–2024).",
        "Independent and on time: 12-hour FIFO shifts on remote mine sites, and freelance work I find, sell and deliver myself (websites for 9 local businesses).",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
  aiBuilder: {
    role: "Technical Project Builder, AI-assisted development (freelance, remote)",
    file: "cv-ai-builder.pdf",
    summary:
      "Hands-on builder who ships automation with the controls built in: deterministic checks first, LLMs only where judgment helps, and evaluation and audit trails before anyone relies on the output. Self-taught in TypeScript, Python and SQL; I build with the Claude API, MCP and Claude Code. Background in compliance audits and chain of custody. Based in Perth, Australia; available for flexible remote work.",
    first: {
      heading: "Shipped and running: AI automation with controls",
      bullets: [
        "Rules first, LLM second, a person decides: my drill-log checker (sk1.au; code at github.com/EuroXMR/Public) runs deterministic checks on up to 10,000 rows in under a second, then sends findings to Claude in batches (500 rows, 6 in parallel, timeouts, failed batches reported) and states exactly which rows the AI covered. Synthetic data only.",
        "Guardrails before the model: identifiers swapped for neutral codes (checked by an automated test), structured JSON output, per-visitor rate limits, a daily global cap and a 30-day cache keyed on a SHA-256 of the input.",
        "Evaluation before trust: tested Claude Haiku 5.5 against Sonnet 5.5 on labelled data, chose the model per task on accuracy and cost, and published the failure cases (sk1.au/evals).",
        "MCP: built and run a public MCP server (JSON-RPC, four read-only tools) on Cloudflare Workers.",
        "Engineering practice: Git, automated test suites, scripted deploys with a verification step; production bugs (a stale answer cache, platform write limits) fixed at the root and written up in a public build log. Built with Claude Code.",
        "Controlled environments: managed the sample chain of custody from data entry to lab dispatch and wrote procedures to reduce sampling errors; part-time remote QA Auditor for Verify Cargo (multinational, 2022–2024), writing audit reports for stakeholders.",
      ],
    },
    aiBullets: [
      "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    ],
    leadNotes: 1,
    hideVentures: true,
    compact: true,
  },
};

// ---------------------------------------------------------------- EOH
export const contact = {
  footer: "END OF HOLE (EOH) · total depth 72.0 m",
};

// ---------------------------------------------------------------- CV PDF (same source)
export const cv = {
  summary:
    "Geology technician, visual designer and founder who brings AI into work that hasn't had it yet: mining data, marine monitoring, small businesses. I learn new environments fast, get people on board, and work within security and data rules.",
  aiBullets: [
    "Built rule-based checks for hand-entered drilling data that, run on real site data with no AI involved, flagged about 1–2 errors per hole (≈1 every 30 m); the AI layer that explains each finding has only seen synthetic data.",
    "Work within my employer's security limits on AI tools, and built a public version on synthetic data so the method can be shown without company data.",
    "Built two Claude-powered demos with cost caps (drill-log validator, lithology helper) and tested Haiku 5.5 against Sonnet 5.5 on labelled core photos to choose the model.",
  ],
  education: [
    "Degree in Visual Design, U-tad (Universidad Camilo José Cela), Madrid, 2022; scholarship year at Sogang University, Seoul",
    operations.study,
    learning.items[0],
  ],
};
