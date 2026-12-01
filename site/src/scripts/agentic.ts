// "Agentic build": as you scroll, a small swarm of cursor agents builds the
// page in front of you. One types each section headline, the others trace
// the outline of each card and sweep paragraphs into place.
//
// Progressive enhancement only: every word is in the HTML from the start (so
// search engines, screen readers and no-JS visitors get the full page), and
// nothing here runs with reduced motion or "Pause motion". Elements already on
// screen when the page loads are never hidden, so nothing flashes.

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const paused = () => root.classList.contains("motion-paused") || (() => { try { return localStorage.getItem("sk1-motion-paused") === "1"; } catch { return false; } })();
const still = () => reduce.matches || paused();

const SECTIONS = "main > section:not(#hero)";
const BOX = "article, .ticket, .venture, .timeline-item, .gal-pair, [data-gallery] > ul > li, .gal-more-btn";
const TEXT = "p, li, dl, h3, form, fieldset, details, figure, table";
const COLORS = ["#c1583d", "#2aa5b3", "#a88b5c", "#6f8aa0"];

type Kind = "type" | "draw" | "sweep";
interface Job { el: HTMLElement; kind: Kind }

if (!still()) start();

function start() {
  // --- mark what the agents will build -------------------------------------
  const items: Job[] = [];
  document.querySelectorAll<HTMLElement>(SECTIONS).forEach((sec) => {
    const h2 = sec.querySelector<HTMLElement>("header h2");
    if (h2 && h2.children.length === 0) items.push({ el: h2, kind: "type" });
    const boxes = [...sec.querySelectorAll<HTMLElement>(BOX)].filter((b) => !b.parentElement?.closest(BOX));
    boxes.forEach((b) => items.push({ el: b, kind: "draw" }));
    sec.querySelectorAll<HTMLElement>(TEXT).forEach((t) => {
      if (t.closest(BOX) || t.closest("header") || t.closest("dialog")) return;
      const parentText = t.parentElement?.closest(TEXT);
      if (parentText && sec.contains(parentText)) return;
      items.push({ el: t, kind: "sweep" });
    });
  });
  const jobFor = new Map(items.map((j) => [j.el, j]));

  // --- the agents -------------------------------------------------------------
  const layer = document.createElement("div");
  layer.className = "ab-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  const count = innerWidth < 640 ? 3 : 4;
  const agents = Array.from({ length: count }, (_, i) => {
    const el = document.createElement("div");
    el.className = "ab-agent";
    el.style.setProperty("--c", COLORS[i % COLORS.length]);
    el.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14"><path d="M2 1.5v12l3.4-3.1 2.3 4.9 2-1-2.3-4.8H12z"/></svg><span>agent ${String(i + 1).padStart(2, "0")}</span>`;
    layer.append(el);
    return { el, x: 0, y: 0, busy: false, shown: false, idle: 0 as unknown as ReturnType<typeof setTimeout> };
  });
  type Agent = (typeof agents)[number];

  const page = (r: DOMRect) => ({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function moveTo(a: Agent, x: number, y: number, ms: number) {
    if (!a.shown) { // enter from the nearest side of the screen
      a.x = x < scrollX + innerWidth / 2 ? scrollX - 30 : scrollX + innerWidth + 30;
      a.y = y + (Math.random() - 0.5) * 120;
      a.el.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`;
      a.el.classList.add("on"); a.shown = true;
    }
    const anim = a.el.animate([{ transform: `translate3d(${a.x}px, ${a.y}px, 0)` }, { transform: `translate3d(${x}px, ${y}px, 0)` }],
      { duration: ms, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    a.x = x; a.y = y;
    await anim.finished.catch(() => {});
    a.el.style.transform = `translate3d(${x}px, ${y}px, 0)`; anim.cancel();
  }
  async function path(a: Agent, pts: [number, number][], ms: number) {
    const anim = a.el.animate(pts.map(([x, y]) => ({ transform: `translate3d(${x}px, ${y}px, 0)` })), { duration: ms, easing: "linear", fill: "forwards" });
    await anim.finished.catch(() => {});
    const [x, y] = pts[pts.length - 1];
    a.x = x; a.y = y; a.el.style.transform = `translate3d(${x}px, ${y}px, 0)`; anim.cancel();
  }

  const done = (el: HTMLElement) => { el.classList.remove("ab-wait"); el.classList.add("ab-done"); };

  // type a headline letter by letter, the agent riding the caret
  async function type(a: Agent, el: HTMLElement) {
    const full = el.textContent ?? "";
    const range = document.createRange(); range.selectNodeContents(el);
    const lines = [...range.getClientRects()].map(page).filter((r) => r.w > 2);
    if (!lines.length) return done(el);
    await moveTo(a, lines[0].x - 4, lines[0].y + lines[0].h * 0.55, 320);
    a.el.classList.add("typing");
    el.setAttribute("aria-label", full);
    el.classList.remove("ab-wait");
    el.classList.add("ab-caret");
    const total = Math.min(1100, Math.max(450, full.length * 26));
    const steps = full.length, per = total / steps;
    const pts: [number, number][] = lines.flatMap((l) => [[l.x, l.y + l.h * 0.55], [l.x + l.w, l.y + l.h * 0.55]] as [number, number][]);
    const ride = path(a, pts, total);
    for (let i = 1; i <= steps; i++) { el.textContent = full.slice(0, i); await wait(per); }
    await ride;
    el.textContent = full; el.removeAttribute("aria-label");
    a.el.classList.remove("typing");
    setTimeout(() => el.classList.remove("ab-caret"), 700);
    done(el);
  }

  // trace a card's outline, then let its content appear inside
  async function draw(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    if (r.h < 4) return done(el);
    await moveTo(a, r.x, r.y, 280);
    const cs = getComputedStyle(el);
    if (cs.position === "static") el.style.position = "relative";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ab-draw"); svg.setAttribute("aria-hidden", "true");
    svg.style.setProperty("--c", a.el.style.getPropertyValue("--c"));
    const rx = parseFloat(cs.borderTopLeftRadius) || 2;
    svg.innerHTML = `<rect x="0.75" y="0.75" width="calc(100% - 1.5px)" height="calc(100% - 1.5px)" rx="${rx}" pathLength="1" />`;
    el.append(svg);
    const ms = Math.min(560, 260 + (r.w + r.h) * 0.18);
    const per = 2 * (r.w + r.h);
    const off = (d: number) => d / per;
    const outline = svg.firstElementChild!.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ms, easing: "linear", fill: "forwards" });
    const ride = a.el.animate([
      { transform: `translate3d(${r.x}px, ${r.y}px, 0)`, offset: 0 },
      { transform: `translate3d(${r.x + r.w}px, ${r.y}px, 0)`, offset: off(r.w) },
      { transform: `translate3d(${r.x + r.w}px, ${r.y + r.h}px, 0)`, offset: off(r.w + r.h) },
      { transform: `translate3d(${r.x}px, ${r.y + r.h}px, 0)`, offset: off(2 * r.w + r.h) },
      { transform: `translate3d(${r.x}px, ${r.y}px, 0)`, offset: 1 },
    ], { duration: ms, easing: "linear", fill: "forwards" });
    setTimeout(() => done(el), ms * 0.55); // content fills in while the outline closes
    await Promise.all([outline.finished, ride.finished]).catch(() => {});
    a.el.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`; ride.cancel(); a.x = r.x; a.y = r.y;
    svg.classList.add("out");
    setTimeout(() => svg.remove(), 700);
  }

  // sweep a paragraph or list into place, left to right
  async function sweep(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x, r.y + Math.min(r.h, 24) * 0.6, 220);
    const ms = Math.min(460, 200 + r.w * 0.25);
    el.classList.remove("ab-wait");
    const reveal = el.animate([{ clipPath: "inset(-4px 100% -4px 0)", opacity: 0.2 }, { clipPath: "inset(-4px 0% -4px 0)", opacity: 1 }], { duration: ms, easing: "cubic-bezier(.4,0,.2,1)" });
    const ride = path(a, [[r.x, r.y + Math.min(r.h, 24) * 0.6], [r.x + r.w, r.y + Math.min(r.h, 24) * 0.6]], ms);
    await Promise.all([reveal.finished, ride]).catch(() => {});
    done(el);
  }

  // --- scheduling -----------------------------------------------------------
  const queue: Job[] = [];
  let ready = !root.classList.contains("intro-on");
  function release(a: Agent) {
    a.busy = false;
    clearTimeout(a.idle);
    a.idle = setTimeout(() => { if (!a.busy) { a.el.classList.remove("on"); a.shown = false; } }, 1400);
  }
  function pump() {
    if (!ready) return;
    while (queue.length) {
      const job = queue[0];
      const rect = job.el.getBoundingClientRect();
      // scrolled past already, or a big backlog: just show it, no agent
      if (still() || rect.bottom < 0 || queue.length > 10) { queue.shift(); done(job.el); continue; }
      const a = agents.find((x) => !x.busy);
      if (!a) return;
      queue.shift(); a.busy = true; clearTimeout(a.idle);
      const run = job.kind === "type" ? type : job.kind === "draw" ? draw : sweep;
      run(a, job.el).catch(() => done(job.el)).finally(() => { release(a); pump(); });
    }
  }

  const seen = new WeakSet<Element>();
  const io = new IntersectionObserver((entries) => {
    const fresh: Job[] = [];
    for (const e of entries) {
      const el = e.target as HTMLElement, job = jobFor.get(el)!;
      if (!seen.has(el)) { // first report: hide only what starts off screen
        seen.add(el);
        if (e.isIntersecting) { io.unobserve(el); continue; }
        el.classList.add("ab-wait");
        continue;
      }
      if (e.isIntersecting) { io.unobserve(el); fresh.push(job); }
    }
    fresh.sort((x, y) => x.el.getBoundingClientRect().top - y.el.getBoundingClientRect().top
      || (x.kind === "type" ? -1 : y.kind === "type" ? 1 : 0));
    queue.push(...fresh); pump();
  }, { rootMargin: "0px 0px -12% 0px" });
  items.forEach((j) => io.observe(j.el));

  // wait for the opening animation; stop everything if motion is paused
  if (!ready) {
    const mo = new MutationObserver(() => { if (!root.classList.contains("intro-on")) { mo.disconnect(); ready = true; pump(); } });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
  }
  addEventListener("motionchange", () => {
    if (!still()) return;
    io.disconnect(); queue.length = 0;
    document.querySelectorAll<HTMLElement>(".ab-wait").forEach(done);
    agents.forEach((a) => a.el.classList.remove("on"));
  });
}
