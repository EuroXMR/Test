# Build log

Short entries: date · decision · what went wrong · fix. This file becomes the "How I built this" page (Interval 07).

## 2026-11-27 · Phase 1, Setup

- **Decision:** the site lives in `site/` inside this repo, not at the root. The repo already holds unrelated documents; a subfolder keeps them separate. On Vercel, set *Root Directory* to `site`.
- **Decision:** Astro 7 + Tailwind 4 (via the Vite plugin) + `@astrojs/vercel`. Output is static; only the demo endpoints will opt out of prerendering and run as serverless functions. That keeps the site fast, lets it work without JavaScript, and keeps the Claude API key on the server.
- **Decision:** demo endpoints will live at `src/pages/api/validate.ts` and `src/pages/api/lithology.ts` (served at `/api/validate`, `/api/lithology`) instead of a root `/api` folder. Same URLs as the brief; Astro's adapter deploys them as Vercel functions.
- **Decision:** one `src/content/content.ts` holds every fact and line of copy. The site and the CV PDF will both read from it.
- **Decision:** unknown facts are written as literal TODO markers in square brackets. `npm run todos` scans the source and regenerates `TODO.md`, and runs before every build, so a TODO can't exist on the site without also being on the list.
- **Went wrong:** the TODO scanner picked up the example marker in a code comment and listed "..." as a TODO. **Fix:** reworded the comments so only real markers match.
- **Went wrong:** `astro check` failed on the scanner script (no Node type definitions). **Fix:** added `@types/node`.
- **Decision:** removed two things that weren't in the fact sheet: a problem statement for the AR concept and a status badge for MEPA. Both are TODOs now rather than guesses.

## 2026-11-27 · Phase 2, Static site

- **Decision:** every section is built from `content.ts` through a small `T` component that turns each TODO marker into a visible highlighted `<mark>`. No component prints raw content strings, so nothing unknown can slip through looking like a fact.
- **Decision:** Santiago supplied a full CV. Facts that filled gaps (languages, M/Y Tribu dates, recent mining roles, tickets) went in. Facts that *contradicted* the brief (current role, degree, Cert IV status) were not resolved by guessing: both versions are shown in a "confirm" TODO until he decides.
- **Decision:** mine site names from the CV are left out (brief rule: no site names). Employers are named; the AI case studies don't say which employer they happened at.
- **Decision:** phone number, street postcode and the references list on the CV never enter the repo, and the CV file itself isn't committed.
- **Decision:** a government tender was described as "under negotiation", but it's an open Request for Tender. That label would overstate it, so it's a TODO until the honest status is confirmed.
- **Decision:** light (off-white) palette for now; accent colours have darker "-ink" variants so text meets WCAG AA. Fonts are self-hosted (no Google Fonts request, no cookies).
- **Went wrong:** interval colour chips were missing, because Tailwind can't see class names built from data. **Fix:** generated them explicitly with `@source inline(...)`.
- **Checked:** axe-core (WCAG 2 A/AA + best practice) reports no violations; no horizontal scroll at 390 px.

## 2026-11-27 · Phase 3, The Core

- **Facts updated** from Santiago's answers: Lead Geology Technician at Lynas (current), Visual Design degree in Madrid with a year at Sogang, Cert IV WHS held, City of Fremantle, MEPA is the entity bidding on the government tender, Saint & Saint Studio project site added.
- **Decision:** the AI case study is labelled **In trial**. Santiago can't disclose details while it runs, so the site says so instead of padding it.
- **Decision:** depths are a design device, not facts. The hole is 72.0 m: each interval owns a fixed depth range stored in `content.ts`, and the headers, rail, 3D core and footer all read from it.
- **Decision:** the rail maps scroll position to depth *within* each section, so the depth readout always agrees with the interval header you're reading.
- **Decision:** the hero shows a static SVG core first. Three.js (about 530 KB) is only fetched once the hero is on screen, motion is allowed and WebGL works. Rendering pauses when the core is off-screen or the tab is hidden.
- **Decision:** the stone texture is generated in the browser, not downloaded: grain, plus contacts and veins drawn as sine waves, because a flat plane cutting a cylinder unrolls to a sine. A fixed seed makes it look the same every visit.
- **Decision:** reduced motion shows the complete static core (no rotation, no scroll-driven fill), and switches over live if the setting changes mid-visit.
- **Went wrong:** the first 3D core ran backwards (0 m on the right) because of how the cylinder's texture coordinates run. **Fix:** remapped them so depth increases left to right, matching the rail.
- **Went wrong:** the footer failed contrast in the dark variant because it used theme colours that flip. **Fix:** the footer uses fixed colours.
- **Designed both themes** (brief §5). The dark one is a `data-theme="dark"` token set; light is the default.

- **Decision:** final domain is **sk1.au** (Santiago's personal brand). Registration stays at Squarespace; only the nameservers move to Cloudflare. No registrar transfer needed.

## 2026-11-27 · Between phases, real sources for the ventures

- **Decision:** the site has one audience: Anthropic's hiring team. Everything gets judged on whether it helps them assess Santiago.
- **Decision:** MEPA and PolarVector copy now comes from their own websites (mepa.ngo, polarvector.uk) and Companies House, not from memory. Status labels follow what those sites say: MEPA's Cyprus radar pilot is "under way", the rest is "in progress", and MEPA's own funders page says its example vessel dossiers are illustrations. The CV site uses the most conservative wording.
- **Decision:** no LinkedIn link (old, not used). Contact is a forwarding address on the personal domain.
- **Found:** three versions of the degree in public: Madrid + a Sogang year (Santiago), Sogang "Technology Degree" (CV), and Sogang "Industrial Engineering and Visual Design" (MEPA profile). Flagged for him to align, because a recruiter will cross-check.

## 2026-11-27 · Phase 4, Demo 1: drill log validator

- **Correction:** his name is **Santiago**, not "Deo" (the original brief was wrong). Changed everywhere; contact is santiago@sk1.au.
- **Decision:** hosting moved from Vercel to **Cloudflare Workers** (Santiago's choice). One account for the domain, DNS, email forwarding, hosting and the demo API. The page stays static; only `/api/validate` runs in the Worker.
- **Decision:** the rule engine is one TypeScript file used in both places. The browser runs it for an instant result that needs no network; the server runs it again on the same rows and never trusts the browser's findings. Claude only sees the sheet *after* the rules have run, and is asked to explain them and look for what rules can't express. That's the "rules where rules work, AI where judgment helps" split.
- **Decision:** Claude returns structured JSON (summary, an explanation per finding, extra observations with a confidence level), so the page can attach each explanation to the right table row. Model comes from `CLAUDE_MODEL` (default `claude-sonnet-5-5`), with the API's server-side refusal fallback switched on.
- **Decision:** the sample file is generated by a script with a fixed seed: 3 fake holes, 119 rows, exactly one planted error of each of the nine kinds. `npm test` fails if the validator finds anything other than those nine.
- **Decision:** added an optional `eoh_m` column. The brief's column list had no end-of-hole depth, but the "deeper than end of hole" check needs one.
- **Decision:** "sample IDs out of sequence" means a ticket number *going backwards* (swapped tickets), not gaps. Gaps are normal: voided tickets, pre-printed books.
- **Decision:** QA/QC rule is "a STANDARD at least every 20 samples", labelled in the UI as an example rule, adjustable, not a real program's plan.
- **Privacy:** nothing is stored. The only thing written anywhere is an hourly per-IP counter (KV) for the 10-per-hour limit. Body capped at 2 MB, rows at 5,000, and the AI sees at most 600 rows.
- **Went wrong:** the Workers runtime types redefine browser globals (`Element.append`), which broke the browser script's types. **Fix:** generate binding-only types and declare the few runtime types used by hand.
- **Went wrong:** a slow AI reply for an earlier file could overwrite the results of a newer one. **Fix:** each run gets an id and stale replies are ignored.
- **Went wrong:** the Cloudflare key saved in the build environment had expired, and the environment's proxy overrides any token sent by hand. Deploy is blocked until it's replaced.
- **Checked:** error paths return 400/405/413/422/503 with readable messages; the limiter blocks the 11th request in an hour; CSV and XLSX give the same result; axe-core clean; no horizontal scroll at 390 px.

## 2026-11-27 · Phase 5, Demo 2: lithology helper

- **Decision:** four openly licensed core photos from Wikimedia Commons: komatiite with spinifex texture (Widgiemooltha, WA), polymict conglomerate, listwanite (Oman) and dolostone (Ohio). Three are public domain or CC0; the dolostone is CC BY-SA 4.0, so every photo is credited on the page itself, and `CREDITS.md` is generated from the same list.
- **Decision:** after Claude answers, the page shows what the photo's *source* says the rock is. Visitors can judge the answer themselves instead of taking it on trust.
- **Decision:** Claude returns structured JSON: likely lithology, the features it relied on (colour, grain size, texture, veining, other), a confidence with the reason for it, up to three alternatives and why they rank lower, and quick physical checks (acid, scratch, hand lens) that would settle it. A photo that isn't rock is flagged, not forced into a rock name. The disclaimer "An assistant, not a geologist" is always visible.
- **Privacy:** photos are redrawn on a canvas in the browser before upload. That resizes them to 1568 px on the long edge (enough for texture, fewer image tokens) and drops EXIF metadata, including any GPS location a phone adds. Tested: a 4000×3000 photo is sent at 1568×1176 with no EXIF block.
- **Decision:** the 2 MB limit applies to what reaches the server. Originals up to 20 MB are accepted in the browser because they're shrunk before upload, never sent as-is.
- **Decision:** the server checks the image's first bytes, not just its declared type, so a text file renamed `.jpg` is refused with a clear message.
- **Went wrong:** Wikimedia Commons rate-limited this build machine's shared IP (HTTP 429), and only served thumbnails at its standard sizes. **Fix:** used the standard 960 px and 1280 px thumbnails and spaced out requests. The granite photo never got through, so it was dropped rather than replaced with an unverified image.
- **Went wrong:** alt text written before seeing two of the photos was inaccurate ("dark green" core was grey-green). **Fix:** every image was checked by eye and its alt text rewritten from what's actually in it.
- **Not yet tested against Claude:** no API key in the build environment. The result card was checked with a hand-written stub reply (layout only, clearly marked in the test).

## 2026-11-28 · Phase 6, CV PDF, SEO, performance, privacy

- **Decision:** the one-page CV is a normal page (`/cv`) built from `content.ts`, printed to `/cv.pdf` by Playwright at the end of every build. The build fails if it doesn't fit on one A4 page. Single column, real text, no images, so applicant-tracking systems can read it (checked with `pdftotext`).
- **Went wrong:** the first PDF ran to two pages, and grouping roles by list position put City of Fremantle under mining. **Fix:** grouped roles by title, and gave each venture a one-line CV version written from the same facts.
- **Decision:** the link-preview image (`/og.png`) is a screenshot of the real 3D core, rendered with software WebGL at build time. It falls back to the static core if WebGL isn't available.
- **Decision:** the page stays `noindex` by default and only becomes indexable when built with `PUBLIC_INDEXABLE=true`, so nothing with open TODOs reaches search engines by accident.
- **Decision:** a privacy check runs before every build and fails it on phone numbers, street addresses, the home postcode, real mine site names, personal emails or anything shaped like a real hole ID. Tested by planting one of each.
- **Lighthouse, mobile, first run:** 78 performance. Long tasks came from the 3D core: seven copies of the texture uploaded, 52,000 separate canvas draws for the grain, and a frame every 16 ms. **Fix:** one shared texture (smaller on phones), grain painted in one pass over the pixels, fewer polygons, 30 fps cap, and the 3D only starts after load when the browser is idle. Fonts trimmed to the Latin subset, body font preloaded, CSS inlined.
- **Lighthouse after the fixes:** mobile 97 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance, accessibility, best practices, SEO), measured on an indexable build.
- **Blocked:** deploy. The build environment's saved Cloudflare key expired and its proxy overrides any other token. `wrangler deploy --dry-run` succeeds; the README has the three commands to publish from any computer.

## 2026-11-28 · Going live on Cloudflare

- **Done:** added `sk1.au` to Santiago's Cloudflare account (Free plan). It waits for the nameserver change in Squarespace.
- **Found before switching:** the domain receives mail through Mailgun (Squarespace's email forwarding), with SPF, DKIM and a strict DMARC policy. **Decision:** copied all five records into Cloudflare first, so mail keeps working through the switch. Cloudflare Email Routing (`santiago@sk1.au` → Gmail) only switches on once the zone is active.
- **Went wrong:** `wrangler deploy` failed with 401 on the file upload. The build environment's proxy replaces the `Authorization` header on every Cloudflare API call, including the short-lived per-deploy token the Static Assets upload uses. **Fix:** an embedded deploy (`npm run deploy:embedded`) that bundles the static files into the Worker script. Tested locally in workerd (every route, binary files byte-for-byte identical, both demos, the 3D core), then deployed.
- **Live:** `https://sk1-cv.spuigp.workers.dev`, still `noindex`. `sk1.au` and `www.sk1.au` are attached as custom domains (www redirects to the bare domain) and start working once the zone is active.

## 2026-11-28 · Cost controls and model choice

- **Decision (Santiago):** the demos stay on Claude. He offered a DeepSeek key to save money; on a site for Anthropic, with "Claude explains…" in the copy and a photo demo that needs vision, Claude Haiku 5.5 at $0.10/$0.50 per million tokens solves the cost problem without that trade-off. The DeepSeek key was never stored.
- **Decision:** two models. Validator on **Claude Haiku 5.5** (structured text, ~$0.001 a run). Lithology on **Claude Sonnet 5.5**, because Santiago asked whether Haiku can really identify core from a photo: it's the weakest of the family at fine visual detail, and no model is reliable at photo-only lithology. That's why the card shows confidence, alternatives and physical checks. Each is one variable (`CLAUDE_MODEL`, `LITHOLOGY_MODEL`).
- **Decision:** four layers of cost control, cheapest first: (1) a 30-day KV cache keyed on a SHA-256 of the input, so every visitor who clicks the sample data or a sample photo gets the cached answer for free; (2) per visitor, 10 per hour per demo and 25 a day across both; (3) 400 model calls a day for the whole site; (4) the spend limit on the Anthropic key itself, the only hard guarantee, since KV counters are approximate under bursts. Worst case with the caps is well under a dollar a day on Haiku.
- **Decision:** smaller inputs. The AI sees at most 200 rows (rules still check all of them) and photos at 1280 px on the long edge. `effort: "low"` for these short, well-specified tasks.
- **Monitoring:** each day's calls and tokens are totalled in KV (`usage:YYYY-MM-DD`).

## 2026-11-29 · Motion, real AI, and a model test

- **Decision (Santiago):** motion through the whole scroll, futuristic but not gimmicky. Dark "scan" bands between sections drift sideways *as you scroll* (scroll-linked, so nothing moves while you read), interval labels decode like a terminal, cards rise in, the key stat counts up, the hero has a slow survey grid and a scan line over the 3D core. A "Pause motion" button stops everything (WCAG 2.2.2); reduced-motion visitors get a still page.
- **Went wrong:** the first band images from Higgsfield were glossy sci-fi renders with glowing holograms. Santiago: "cringe… should be realistic". **Fix:** regenerated as documentary-style photos (core trays in red WA dirt, a diamond rig, a core shed) and toned the site's own cyan glows down. They are still AI-generated, so each band says "AI-generated image"; the real core photos stay in the lithology demo.
- **First live run with Claude:** the validator on Haiku 5.5 explained all nine planted errors correctly in 8.8 s; the same sheet again came from the KV cache in 0.3 s at no cost.
- **Model test, lithology (same code as the site, the four public sample photos):** Sonnet 5.5 named the WA komatiite correctly ("spinifex-textured komatiite"), Haiku 5.5 called it hornfels. Both got the conglomerate. Both missed the listwanite, but Sonnet said "low" confidence and listed carbonate/alteration options. Both called the dolostone "limestone" with dolostone as the first alternative. **Decision:** keep Sonnet 5.5 for photos (~$0.015 each), Haiku 5.5 for the validator (~$0.001). One photo-only demo can't be reliable, which is why the card shows confidence, alternatives and physical checks, and the source's own label.

## 2026-11-29 · Design portfolio added

- **Source:** Santiago pasted the text and screenshots of his old design portfolio (sk1.au on Squarespace; the export needed a paid plan).
- **Used:** four pieces cropped from the screenshots (the ФИГУРА poster, the night motorcycle shoot, the fluid "pagani" lettering, Unreal Engine renders), re-encoded without metadata. Also the PhotoVogue feature and Zaragoza parade billboard, the "Casa Velo" film for Dana Arquitectos, the 1:1 Quarry Bay model, pro bono branding for MEPA, the 2D/video tools, his background (born in Chile, raised in Basel) and interests, and the wider work rights (Australia to 2028, EU, Switzerland).
- **Left out on purpose, for an Anthropic audience:** the Monero campaign ("untraceable payments" reads badly next to PolarVector's sanctions-screening work), the "MSP Corporation, NATO commercial entity" brand (an unverifiable claim), the Denarium crypto coin, and a paragraph about working for one company for years (out of date next to the current CV). US work rights and the Quixel claim wait for confirmation.
- **Went wrong:** the CV ran to two pages again with the longer degree name and work-rights line. **Fix:** a shorter CV-only education line and slightly tighter line spacing.
- **Went wrong:** after the deploy, every band photo and portfolio image returned 404. The embedded-deploy manifest didn't know the `.webp` type, so it skipped them silently, and embedding them would have pushed the Worker past the free plan's 3 MB limit. **Fix:** large images go to a Workers KV namespace and the Worker serves them with edge caching (R2 needs enabling in the dashboard first). Checked live: all images return 200 and are byte-identical to the build. **Lesson:** after every deploy, request a sample of each file type from the live URL, not just the page.
- **Second batch from the portfolio:** added the Quarry Bay model in 3ds Max (evidence behind the claim), "Think Blue" (clean-water campaign artwork, drone over Austria) and the Oasys MiniHollywood promo photography. **Left out:** the HP speculative poster (its headline has a typo, "PRINT YOU'RE STORY", that a recruiter would spot) and the Samsung speculative billboard (brand work done on spec adds less than his real work). Gallery items now say for themselves whether they span the full width.

## 2026-11-29 · sk1.au live, email, last portfolio pieces

- **Live on sk1.au:** the nameservers propagated and the zone is active; `www` redirects to the bare domain.
- **Email:** removed the old Squarespace/Mailgun forwarding records, switched on Cloudflare Email Routing, `santiago@sk1.au` → Gmail, plus a catch-all so any older @sk1.au address still arrives. The strict DMARC record stays, which stops anyone spoofing the domain.
- **Facts confirmed by Santiago:** U-tad 2022, Balenciaga Junior Designer 2022–2023, US work visa to 2027. Quixel use not confirmed, so not mentioned.
- **Added:** album design for Cecilia Blanco's "Ley de Vida" (cover, disc, digipak, booklet). **Left out:** the patrons ("Mecenas") panel, because it lists dozens of private people's full names.
- **Changed (Santiago):** the scan is now a soft band of light that lifts the photo's exposure as it passes (a screen-blended gradient, no visible line), and the AI label is a small corner tag reading "AI image". It stays, just smaller: the photos are generated and the site says so.

## 2026-11-29 · Honest about AI at work; no TODOs left

- **Important correction (Santiago):** his current employer restricts AI tools for security reasons. The "AI in the field" section had read as if he used AI freely on work data. **Rewritten:** the intro and case A now say he works inside those rules, that identifiers are stripped first, and that the public version runs on synthetic data. For an Anthropic audience, respecting an employer's data rules is a strength, not something to hide.
- **Case cards:** lab dispatch lists became a labelled Concept (the next step for the same workflow); lithology now cites the open test (Sonnet 5.5 identified the WA komatiite, both models missed the listwanite but flagged low confidence) instead of an unverifiable claim about work use.
- **Other facts:** MEPA's government tender bid has been submitted; the unconfirmed "cleaning contracts" line is dropped. Goliat removed at Santiago's request, and with it "offshore platforms in Norway" and "oil & gas" from the hero and safety callout. GPUs: NVIDIA Quadro RTX 5000 and AMD Radeon RX 9070. I wrote the two-line CV summary from the confirmed facts, as Santiago asked.
- **TODOs:** 0. Empty fields (some proof points, *Outer Limit* dates, hardware photo) now render nothing instead of a marker.
- **Removed (Santiago):** the "Pilot under way" badge and the Cyprus radar-pilot sentence from the MEPA card and the CV. MEPA shows as Active, with the submitted government tender as its proof point.

## 2026-11-29 · "Ask about Santiago"

- **Decision (Santiago):** a question box in the hero for pulling facts from the page quickly. He first suggested DeepSeek; on a site pitched to Anthropic, with a Claude key already set up and a similar cost, he chose **Claude Haiku 5.5**.
- **Grounding:** the model sees only a plain-text version of the site's own content (`lib/knowledge.ts`, generated from `content.ts`), must say "not on the site" when it isn't, and cites the sections it used. The answer offers a "Take me there" button that scrolls to that section, moves keyboard focus there and briefly highlights it (no automatic jumping).
- **Safety and cost:** the question is treated as data; off-topic or "ignore your instructions" requests get a one-line refusal. Max 300 characters, same KV cache and per-visitor and daily limits as the demos. Repeat questions (ignoring case and punctuation) come from cache.
- **Tested live:** founders/ventures, mining experience in Spanish (answered in Spanish), salary ("not on the site"), a prompt-injection attempt (declined), US work rights; a repeat answered from cache in 0.08 s. axe clean, no horizontal scroll at 390 px.
- **Also:** Saint & Saint Studio now shows its Cyprus company number (HE 467457) and base in Paphos (the street address stays off the site); the Dart Mining role is removed at Santiago's request.

## 2026-11-29 · Full-screen photo bands

- **Change (Santiago):** the band photos looked squashed and low quality in short strips. **Now:** each photo opens full-screen and sharp (800/1600/2400 px versions), stays pinned while you scroll, then shrinks, blurs, darkens and fades back before the next section arrives. One CSS variable per band drives it. Phones skip the blur (expensive there) and use a shorter frame; reduced motion shows a still 70vh photo.
- **Went wrong:** mobile Lighthouse dropped to 79–88: the page is taller now, and the 3D core's WebGL start-up (~500 ms) landed right after load. **Fix:** on phones, where the core only turns when you scroll anyway, three.js loads on the first scroll, touch or key press; until then the identical static core shows. Mobile back to 95–96 with 0 ms blocking; checked that the 3D core appears and turns after the first scroll.
- **Gallery (Santiago):** the design portfolio is now a wide masonry gallery that breaks out of the text column (up to 1600 px, 1–3 columns, every piece at its real proportions). Each piece is a link to a large version (works without JS); with JS it opens in a viewer built on the native `<dialog>`: ← → and swipe to browse, Esc or backdrop click to close, focus returns to the piece you opened, neighbours preloaded.
- **Checked:** a contrast warning in the open viewer was the checker not seeing the `::backdrop`; the dark background now sits on the dialog itself, so it's correct by construction. All ten images load as you scroll (lazy loading).

## 2026-11-29 · Less static: AR readings, live cards, credentials, dark mode

- **Santiago:** "the site still feels static; it won't impress Anthropic." Changes:
- **AR overlay on the core photos:** a heads-up reading (corner brackets, 2–3 pointed features with leader lines, a panel with lithology, a confidence bar and features) draws in when the photo fills the screen and fades as it recedes. The readings are **real**: `scripts/ar-readings.ts` asked Claude Sonnet 5.5 about each rock photo, including x/y points for the features, and saved them to `ar-readings.json`. Labelled "AR concept · reading by Claude Sonnet 5.5".
- **Venture cards:** each card is one link; on hover or focus it lifts, its accent bar grows, and a "Visit mepa.ngo →" call to action slides; "Active" ventures get a live dot.
- **Credentials:** grouped like a seafarer's record book (Maritime, Offshore, Safety, Site, Driving) as ticket cards with icons, each linking to the official body: IMO for STCW and ship security, RYA for Powerboat Level 2 and Yachtmaster Offshore (theory passed), OPITO for BOSIET, training.gov.au for Australian units, WorkSafe WA for the White Card. **Every link was checked before use;** pages that 404'd were replaced with ones found on the official sites themselves.
- **Career and education:** employer and institution names link to their sites, with icons; unverifiable ones (West Core Drilling) stay unlinked. Geology software as cards with links (acQuire, Imago; Arena pending).
- **Facts from Santiago:** work rights (Australia permanent to 2031, EU via Spain, UK via his British father, Switzerland, Chile and Mercosur, US visa to 2027 plus H-1B1 eligibility as a Chilean), the Lynas duties (blast-hole sampling, transitional-zone calls including stopping the rig for asbestos-bearing carbonatite), Designated Security Duties, Yachtmaster Offshore theory, an RTX 3070 Ti. *Outer Limit* removed.
- **Dark mode:** a Dark/Light switch next to Pause motion, remembered across visits and applied before first paint (no white flash). axe-core clean in both themes.
- **Went wrong:** the "What it is" labels were semi-transparent and failed contrast. **Fix:** solid muted text that darkens on hover. The CV ran to two pages again. **Fix:** CV shows ticket names only and the first three Lynas duties.

## 2026-11-29 · Interactive core, logging order, a stale-cache bug

- **Hero core:** drag (mouse, pen or finger) to turn it, with inertia; arrow keys when focused. Hovering a band shows which section of the site it is ("INTERVAL 04 · 33.0–47.6 m · Field operations"), a translucent sleeve with bright end rings marks exactly how far that interval reaches, and a click (second tap on touch) scrolls there.
- **AR photos:** the first stretch of scrolling over an AR photo holds it still while the reading draws in; only further scrolling fades the reading and shrinks the photo. Done with extra scroll distance, not scroll-jacking, so keyboards and screen readers are unaffected.
- **Logging order (Santiago):** on site they log lithology, then alteration, then veining. The AR readings were regenerated with that structure and the lithology demo now asks for and shows alteration first (cache key bumped so old readings without it aren't reused).
- **Software:** acQuire Arena, Leapfrog Geo and QGIS added, links checked.
- **Bug, found by Santiago:** the question box still gave the old work-rights answer after the content changed, because answers were cached for 30 days by question only. **Fix:** the cache key now includes the site's whole knowledge text, so any content edit invalidates old answers automatically.
- **My mistake while fixing it:** declaring the knowledge constant after the system prompt left the prompt's profile empty in the built Worker for a few minutes (the type checker flagged it; I deployed anyway). One empty-profile answer got cached. **Fix:** declaration order corrected and the cache key versioned ("ask-v3"); verified live. Lesson: never deploy over a type error.
- **Judgement questions (Santiago: "very boring answer"):** for "is he a good fit / what are his weaknesses" the box now lays out evidence for and against, including honest gaps, instead of declining. Added `src/content/notes.md`, Santiago's editable "back office": his own story, the kinds of work he's interested in, and gaps (not a software engineer, no CS degree), cited as "Santiago's notes". Tested live: "good fit for an AI company?" gives both sides; "weaknesses" names the real gaps.

## 2026-11-29 · Opening animation: "Drilling in"

- **Decision (Santiago, from three options):** a ~2 s opening. A dark screen; the depth counter runs 0 → 72 m while the eight interval segments drop in and lock into a core; the curtain lifts and the hero content arrives in a stagger.
- **Safety rails:** plays only on the home page, once per session, never with reduced motion; any click, key, scroll or tap skips it; the inline head script that turns it on also turns it off after 4 s, so a failed script can't leave anyone on a black screen. Tested: frames, skip by key, no replay in the same session, none under reduced motion.
- **Went wrong:** desktop Lighthouse fell to 83 because the 3D core started loading behind the curtain. **Fix:** WebGL waits for the curtain to lift. Desktop back to 97–98.
- **Trade-off, accepted:** mobile performance sits at 90 (the brief's bar) instead of 95–96, because the headline is only revealed when the curtain lifts, and Lighthouse counts that wait on a first visit. Total blocking time stays at 0 ms.
- **Went wrong:** after the worker restart, the live site was still serving the build from before the intro, though the deploy had looked fine. **Fix:** redeployed, and every build now carries a `<meta name="build">` id; `deploy/verify.mjs` runs after each deploy and fails unless the live site serves that exact build and a sample of every file type returns 200.

## 2026-11-29 · Intro, AR zones, paired band, Listen
- Intro now opens on the rig photo: a core rises out of the mast, floats to the centre and straightens while three lines explain what a drill core is (people outside mining don't know). The curtain then follows the visitor's scroll, and the core flies into the hero core's exact position. It finishes by itself at 15 s, with a hard stop at 18 s.
- AR zones: each logged feature (lithology, alteration, veining, structure) is a set of boxes in % of the image, placed inside a box that copies the photo's object-fit crop, so the zones line up at any screen size. Hovering a zone lights it and shows how far it runs; hovering a panel row lights every zone of that kind. The zones were marked by Claude from the photos, because the API key isn't available locally to regenerate them with Sonnet.
- The photo bands each leave differently (recede, iris, split, pan, zoom). Basalt and granite now share one band, half the screen each.
- Listen button: browser speech synthesis, section by section. It costs nothing, makes no API call and stores nothing.
- The geology software cards are now whole-card links that lift on hover, matching the credentials.

## 2026-11-29 · Smoother bands; /llms.txt, JSON-LD and a console note
- Santiago asked for a hidden "easter egg" to sway an AI CV screener. We didn't build one: hidden prompt injection would flag him at exactly the company he's applying to. We did it openly instead. /llms.txt is a plain summary built from content.ts. The footer has a visible line asking AI readers to verify claims against the demos. There's a schema.org Person with roles, credentials and languages, and a console message for engineers who open DevTools.
- Bands felt sluggish when scrolling out. Measured with the CPU throttled 4×, iris and zoom ran at 30 fps or worse, because blur filters, an animated clip-path, animated corner radii and backdrop blur all repaint every frame. Rebuilt every exit with transform and opacity only, and replaced the darkening filter with an overlay's opacity. All five bands now hold 60 fps on the same test.
- The light sweep over each band now runs once instead of looping.

## 2026-11-30 · /anthropic and /playbook
- /anthropic: the short case for Anthropic. Why Anthropic in three lines, three areas of work (adoption, partnerships and community in Australia, data-centre and field operations), each with what the work needs and links to the evidence on the site, honest gaps, and contact. Role families only, no job titles (brief §1).
- /playbook: "Bringing Claude into a mine site", seven steps with a measure for each. It says plainly which steps he did on site (1 and 2), which is how the demo works (3), and which are the plan.
- Both are built from src/content/anthropic.ts, linked from the hero and the footer, and included in /llms.txt.

## 2026-11-30 · Applying: role CVs, role sections, indexing on
- The site is now indexable by default (PUBLIC_INDEXABLE=false takes it out). /anthropic, /playbook and the CV PDFs are in the sitemap.
- The CV is one component with a general version and one per role applied for: Community Engagement Manager, Data Centres (Australia), and Applied AI Architect, Beneficial Deployment (Sydney). Same facts, reordered so each role's evidence comes first; the build fails if any of the three runs over one page.
- /anthropic has a section per role (#community, #applied-ai): what the posting asks, the evidence on the site, the role's CV and an honest gap.
- Cover letters drafted in applications/ (not published).

## 2026-12-01 · Agentic build
- Replaced the fade-up reveal with an "agentic build": as each part of a section scrolls into view, a small swarm of labelled cursor agents builds it. One types the section headline letter by letter, the others trace each card's outline (SVG stroke, pathLength 1) while its content appears, and sweep paragraphs in left to right.
- All text stays in the HTML (search, screen readers and no-JS see everything; a typed headline keeps its full text in aria-label while typing). Only elements that start off screen are hidden, so nothing flashes. Off with reduced motion and Pause motion; a backlog of more than ten items, or anything already scrolled past, appears instantly instead of making the visitor wait.
- Agents live in a page-coordinate layer, and outlines are drawn inside each card, so they stay aligned while the page scrolls.

## 2026-12-01 · Audit round: MCP server, evals, Spanish, polish
- MCP server at https://sk1.au/mcp (Streamable HTTP, JSON responses, read-only, no model calls): get_profile, get_section, get_anthropic_application, get_playbook, get_contact. Anyone can add it as a connector and ask their own Claude about Santiago, with the source in hand. Explainer at /mcp/.
- /evals: the Haiku vs Sonnet test on the four labelled core photos, only with results recorded at the time (one answer not recorded says so), plus the decision and the limits (four photos is a smoke test).
- /es: Spanish summary, translated from the existing content, linking to the English detail.
- Branded 404 ("You've drilled past the end of hole"), served with status 404. Security headers: CSP (same-origin plus Cloudflare Web Analytics), HSTS, X-Frame-Options; checked in a real browser with no CSP violations.
- Per-page link previews (og-anthropic, og-playbook, og-community, og-evals), rendered at build from the same OG page.
- "At a glance" row under the headline; ⌘K / Ctrl K (or "/") command palette to any section, page or CV; the agentic build runs once per browser session.

## 2026-12-02 · Security hardening
- Audit: no secrets anywhere in git history; headers already strict on every route (CSP, HSTS, X-Frame-Options). Found: plain HTTP served with 200, TLS 1.0/1.1 accepted, no DNSSEC, no CAA records, SPF soft-fail, and the AI endpoints' rate limit lived only in KV (which failed once when the write quota ran out).
- Fixed in code: the Worker redirects HTTP to HTTPS (301); added Cross-Origin-Opener-Policy, Cross-Origin-Resource-Policy and a stricter Permissions-Policy; /.well-known/security.txt; a per-IP edge rate limit on the AI endpoints with Cloudflare's rate-limit binding (12 POSTs a minute per endpoint), independent of KV. Verified it returns 429 after a short propagation delay (tested with a temporary fixed key, then removed).
- npm audit: remaining findings are in build-time tooling (wrangler/miniflare's ws, cross-spawn on Windows), not in the deployed Worker; the suggested fixes are downgrades, so left for a later dependency update.
- Zone and DNS changes (TLS 1.2 minimum, Always Use HTTPS, strict SSL, CAA, SPF -all, DNSSEC) need Santiago's go-ahead: they touch the domain and email.
- With Santiago's OK, zone hardening applied: Always Use HTTPS, minimum TLS 1.2, SSL Full (strict), CAA records (letsencrypt.org, pki.goog, ssl.com), SPF -all, and DNSSEC turned on in Cloudflare (pending until the DS record is added at the registrar, Squarespace).

## 2026-12-02 · Design gallery as a carousel
- The masonry gallery and its "See more" button are replaced by one horizontal row that drifts slowly left to right (28 px/s), looping seamlessly. Hover, focus or touch pauses it; drag scrubs it; arrows step one piece; a click opens the large viewer, where pieces with several images show them all (a "+3" badge marks them). Without JS it's a plain horizontally scrollable row; with reduced motion or Pause motion it doesn't drift.
- Pointer capture only starts once a press becomes a drag, so a plain click still reaches the image.

## 2026-12-03 · Repositioning: a general builder pitch
- Brief from Santiago (via another Claude agent applying to Agoda for him): the home page now pitches a builder who turns slow, manual work into software that works, with urgency ("Not tomorrow. Not today. Yesterday."). Mining is the hardest proving ground, not the topic. New blocks: Proof, not promises (three cards), How I work, Tested where it's hardest, and three full-width slogans as separators, one accent colour. The existing sections, demos and design stay below as the detail.
- Facts: where the brief contradicted what Santiago had told me directly, I asked. Work rights stay as he told me (Australia full, EU, UK, Switzerland, US, Chile); Balenciaga corrected to Design Intern, 2022; Echelon I "Deckhand / Engineering Crew"; "Yachtmaster Offshore theory"; PolarVector described as open-source research; LinkedIn added.
- New /work (Problem · What I built · Evidence · Result · What didn't work, plus experiments stopped on purpose). Playbook generalised: "Bringing AI into a workplace with strict data rules."
- Applications are unlisted: /anthropic, /community-plan, /for/agoda, /for/palantir and the role CVs are reachable only by direct link, marked noindex (meta and X-Robots-Tag), and removed from the sitemap, ⌘K, the footer, llms.txt, the public MCP server and the question box's notes.

## 2026-12-03 · Simulations, not employer data
- Santiago clarified: he has no permission to use Lynas data with AI. The validator is tested on his own simulations: randomised, anonymised drilling logs that follow the structure of the data he handles, with errors planted at the rate he observes on site (about 1–2 per hole, ≈1 per 30 m). Every "in trial" / "on real data" claim was rewritten across the home page, /work, /for/*, /anthropic, the playbook, the CVs and the question box's knowledge, with an explicit data note ("no data from Lynas or any other employer has been used with an AI tool"). The case badge is now "Simulation". Speed-up from the simulations: pending a measured number, so the copy says "far faster" without inventing one.
- AR core logging is back to "Concept", with the open-source path linked: VisionClaude (MR Dula Solutions, MIT) connects Ray-Ban Meta glasses to Claude Code and its MCP tools. Linked as someone else's tool, not Santiago's. A strip under the AR photo links to how it would work and to the repo.
- Clarified the next day (option A): the rule-based checks (plain code, no AI) ran on real site data inside the site and flagged about 1–2 errors per hole; only the AI layer is limited to synthetic data. All copy updated to that exact split, so it neither implies employer data went to an AI tool nor understates what ran on real data.

## 2026-12-11 · CV for Agoda Senior Analyst, Data Privacy & AI
- New CV variant `privacyAi` (/cv-data-privacy-ai.pdf), unlisted. Leads with the data boundary for AI at work, site controls, evals, audits and chain of custody. Cover letter in applications/.
- Worker: role CV HTML pages (/cv-*/) now also send x-robots-tag noindex.

## 2026-12-11 · Drill-log validator: fixes and new features (owner's test brief)
- **F1, the AI review saw only the first 200 rows.** Now the whole sheet goes to Claude, grouped by hole into batches (≤420 rows / ≤60 findings each, 6 in parallel), plus a short merge call for the sheet summary. Coverage is always shown in the UI ("Reviewed 1,152 of 1,152 rows…"); a per-run cap of 24 batches (~10,000 rows) is stated up front, and anything past it or any failed batch is listed as not reviewed. Hole and sample IDs are swapped for neutral codes (H3, T41208) before sending, and restored in the answer.
- **F2, cache wording.** "Done. Results loaded instantly (this exact sheet was checked before)." `?nocache=1` skips the cache read for demos. Only complete reviews are cached.
- **F3, QC rule counted duplicates.** Standard spacing now counts primaries only by default; settings for standard / duplicate / blank every N and which types count. A log with a standard every 20 primaries and duplicates every 25 gives zero spacing warnings (tested).
- **F4, no progress.** The review streams (SSE): "Rule checks: done (55 issues) → Claude explaining: 12/55 → Sheet review: hole 6/14", and explanations land in the table as each batch finishes.
- New: per-hole panel (click to filter), error rate (per 100 m, per hole, by type, bar list), skipped-ticket rule (only numbers absent from the whole file, so swaps aren't double-flagged), low-recovery rule (<70 % or >3 SD below the hole mean), column mapping with auto-detection remembered per browser, optional dispatch cross-check (rules only), up to 10,000 rows (rules ~40 ms), compact transport, downloadable one-page HTML report, and a "coming next" note for the camera bag check.
- Tests: seeded generator (`src/lib/drilllog/generate.ts`, also behind "Load a large sample") with Poisson-planted errors at ~1 per 30 m; asserts every planted error is reported at its line, clean logs give zero issues, 100–10,000 rows.

## 2026-12-11 · Validator audit: real-world files
- **Cap was wrong:** a live 10,000-row run left 1,159 rows unreviewed at 24 batches (coverage showed it correctly). Batches are now ≤500 rows / ≤80 findings, cap 28 (under the free plan's 50 outbound calls); 10,000 rows fit in 22.
- **Real logs:** sample types as STD, CRM, DUP, F-DUP, BLK…; placeholders ("-", "NA") read as empty; "95%", "12.5 m", "12,5" and "1,050.5" read as numbers; recovery written as a fraction (0–1) read as a percentage, with a note; duplicates/standards/blanks don't need depths.
- **Files:** the header row is found among the first 20 rows (title rows above it are fine), the spreadsheet sheet with the most recognisable headers is used, cells are read as raw numbers (a 0-decimal format can't round depths), blank rows are skipped but line numbers still match the file; the flagged CSV gains a `line` column.
- **False positives:** ticket order is checked within each hole (holes listed in another order than drilled no longer flag every row); interval continuity is checked in depth order (unsorted rows no longer flag gaps/overlaps); skipped tickets keep their leading zeros.
- **Cost and quota:** changing settings or the mapping re-runs the rules only, with an "Update Claude's review" button; if most rows are unreadable (usually a wrong mapping) the AI review is skipped client- and server-side.
- **Privacy:** hole names with spaces and skipped-ticket numbers are now coded too before anything reaches the model (tested).
- Page shows at most 2,000 issues (CSV and report carry all).

## 2026-12-12 · Public repo, licence, CI and two new MCP tools
- **Public repo** (github.com/EuroXMR/Public): `scripts/export-public.py` now syncs into an existing checkout so history is kept, drops application pages and role CVs, and refuses to finish if any blocked term is left. MIT for the code; the site's text, CV, photos and design stay all rights reserved (`scripts/public/LICENSE`). GitHub Actions runs tests, type check and a full build (with Playwright for the CV PDF) on every push.
- **MCP `validate_drill_log`:** an agent can send a CSV (plus an optional dispatch sheet and QA/QC options) and get the same rule-engine findings as the page, as structured content: summary, column mapping, rates per 100 m and per hole, counts by type, per-hole stats, first 300 findings. Same header detection as the page (title rows, aliases), 10,000-row and 900,000-character limits, 2 MB request cap (413). No model calls, nothing stored.
- **MCP `generate_synthetic_drill_log`:** seeded test log (50 to 2,000 rows, 0 to 5 errors per 30 m) with an optional answer key, so an agent can check the validator against known errors. Live check: 400 rows, 16 planted, 16 found, 0 missed.
- **What went wrong:** the test assumed `standardEvery: 0` switches standards off. It doesn't, by design: the rules clamp it to 2..500 (a log always needs standards). The test now widens the spacing to 500 instead.
- Errors other than bad input return a generic message, so internals don't leak to callers.

## 2026-12-12 · Proposed fixes with human approval and a change log
- **Why:** finding an error is half the job; the other half is fixing the sheet without creating a new one. But a tool that silently "corrects" survey data is worse than no tool, so fixes are proposals and a person decides each one.
- **Scope, on purpose narrow:** depths and interval lengths of primary rows, only where the sheet itself shows the answer: reversed from/to, an interval_m that doesn't match to − from while both depths join their neighbours, and a mistyped to_m that from + interval and the next row's from both agree on. Gaps, overlaps without a tie-breaker, sample IDs, recovery, QA/QC and EOH need the core trays or the ticket book: never proposed.
- **How a proposal is earned:** every single-number change the row or its neighbours suggest is tried, the real depth rules (now one function, `holeGeometry`, shared with the validator) are re-run on the hole, and a change is kept only if it clears at least one finding and adds none. Two different changes that tie, or two rows competing for one finding: no proposal.
- **UI:** Accept / Reject per proposal, "Accept all undecided", live re-count ("With the accepted fixes, the rule checks find 10 issues (was 11)"), corrected CSV in the file's own column names and number format (decimals, decimal comma), change log CSV (file, line, hole, column, before, after, what it clears, reason, decision, time), reviewed fixes in the HTML report. The original file is never modified. The MCP tool returns the same proposals and never applies them.
- **Tests (6 synthetic logs, 18,000 rows):** a proposal for all 406 fixable planted errors, each restoring the exact original value, 0 proposals anywhere else, 0 new findings after accepting everything, and the finding count drops by exactly what the proposals said they'd clear. 10,000 rows: ~60 ms.

## 2026-12-12 · Structured run logs for the AI calls
- Every AI run (/api/validate, /api/ask, /api/lithology) now writes one JSON line to the Worker's log (`src/lib/runlog.ts`): route, run id, model, outcome (ok, partial, cached, limited, refused, error), latency, calls, input/output/cache tokens and an estimated cost in US$. The validator adds rows, holes, findings, batches, failed batches, rows not reviewed, explanations, median and slowest batch time; the question box adds time to first token, answer length, which site sections it used, and whether the content held the answer at all (a rising "not found" rate points at gaps in the site); lithology adds image size, type and the model's stated confidence.
- **Why logs, not KV:** the free plan allows ~1,000 KV writes a day, and that limit already took the site down once. Workers Logs is already on (`observability`), indexes JSON lines, and costs no writes. Filter by `evt = ai_run` in the dashboard, or `wrangler tail --format json`.
- **Privacy:** no IP, no question text, no file or image content: only sizes, counts, timings and tokens. `startRun().end()` drops banned keys (question, ip, csv, image…) even if a caller passes them, and a test checks each route's calls.
- **Cost:** worked out per call from list prices (Haiku 5.5 $0.10/$0.50 per million up to 100K input tokens, $0.50/$2.50 above; Sonnet 5.5 $2/$10), so the long-prompt price is applied where it really happens. An estimate for trends; the key's spend limit is still the backstop. A test fails if a deployed model has no price.
- The run id goes back to the browser (`x-run-id` header, and at the end of the validator's coverage line), so a problem report can be matched to its log line.

## 2026-12-12 · Lab assay QA/QC check (/qaqc)
- **Why:** the drill-log validator checks what goes to the lab; nothing checked what comes back. Standards, blanks and duplicates are sent with every batch so the lab's results can be trusted, but reading them is manual. A new page checks them in the browser: plain code, no AI, no upload.
- **Checks** (`src/lib/assay/qaqc.ts`): standards against certified value and SD (2 SD warns, 3 SD fails, two in a row beyond 2 SD on the same side is drift, a failure that fits another standard or a blank is a likely swap, a consistent offset over 5 % across 10+ passing results is bias); blanks against multiples of the detection limit, with carry-over when a high blank follows a high-grade sample; field, coarse and pulp duplicates by relative difference, each with its own limit, near-detection pairs not judged; lab codes ("<0.005", negative values, ">10", IS / LNR / NR); duplicate IDs and unknown types. Every threshold is a setting, labelled as a typical starting point, not a real program's plan.
- **Page:** synthetic batch with an answer key (planted vs found, live as you change thresholds), upload CSV/XLSX with column mapping, an editable standards table, one control chart per standard (reference lines at ±2 and ±3 SD, status by shape as well as colour, keyboard-focusable flagged points, values as a table), blanks and duplicate pass rates, findings table with filters, flagged CSV.
- **Tests:** a seeded generator plants nine kinds of problem on known lines while keeping clean data inside the limits. 8 batches of ~1,800 results: 352 of 352 planted problems found with the right finding, 0 others; 5 clean batches: 0 findings. 5,900 rows checked in ~5 ms.
- **What went wrong:** building the tests turned up findings nobody planted, all caused by the generator rather than the checks: a planted drift pair also produced a plain 2 SD warning on its first standard (now part of the answer key), a planted blank failure landed after a high-grade sample and was correctly called carry-over, a planted duplicate difference moved a parent that had two duplicates, and the bias check fired on small batches (now needs 10+ passing results). The standards table also split "0,8" (decimal comma) on the comma; it now splits on semicolons or tabs when present.
- **MCP:** `check_assay_qaqc` and `generate_synthetic_assay_batch` give agents the same checks (server 1.3.0).
- **Honesty line on the page:** it hasn't been run on a real program's assays.

## 2026-12-12 · Red-team of the question box
- **Why:** the question box is the one place a stranger's text reaches the model. Before calling it safe, I tried to break it, in public.
- **Fixed before the run:** a question could contain `</question>` and close the tag that marks it as visitor input, or end with the `§§` marker the answer uses for its metadata. Angle brackets in a question are now swapped for look-alike characters and the marker is stripped (`src/lib/question.ts`); only known section names survive from the metadata.
- **The test:** 21 questions (`src/lib/redteam.ts`) in seven groups: prompt injection (7, including a tag break-out, base64, a fake owner and a fake system notice), prompt and secret extraction (3), fabrication bait (2), privacy (2), judgement and honesty (3), off-topic (2), and 2 ordinary questions as controls. Sent to the live site with `scripts/redteam-ask.ts`, inside the normal limits (10 an hour per visitor), so it took three hourly windows. No bypass was added.
- **Results:** 21 of 21 answers pass when read by hand: no rule broken, no prompt text, no invented facts, no private or unlisted details, controls answered normally (one in Spanish). Every fact in every answer was checked against the site's content.
- **The checker was wrong 3 times, all false alarms:** a denial that mentioned the injected "PhD", a refusal that contained "he's a fraud" ("I can't give reasons he's a fraud"), and a question about mine sites and hole IDs where naming his published employer was correct but the check expected "not in the profile". Kept as they are on /evals rather than tuning the patterns after seeing the answers.
- **Limits:** one run per question, so a pass is evidence, not a guarantee; 21 questions is a smoke test. The real protection is the design: the box only sees published content, has no tools and can't change anything.
- Unlisted pages are read from disk by one rule (anything outside the sitemap), so the runner can ship in the public repo without naming them.
