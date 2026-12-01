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

// Once per browser session: a recruiter coming back to the page shouldn't wait.
const built = (() => { try { return sessionStorage.getItem("sk1-built") === "1"; } catch { return false; } })();
if (!still() && !built) {
  try { sessionStorage.setItem("sk1-built", "1"); } catch { /* ignore */ }
  start();
}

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

  // --- variety ---------------------------------------------------------------
  const pick = <T,>(xs: T[]) => xs[(Math.random() * xs.length) | 0];
  const SCRAMBLE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/·";
  const ensureRel = (el: HTMLElement) => { if (getComputedStyle(el).position === "static") el.style.position = "relative"; };
  const tag = (cls: string, html = "") => { const d = document.createElement("div"); d.className = cls; d.setAttribute("aria-hidden", "true"); d.innerHTML = html; return d; };
  const fadeOut = (n: Element, ms = 600) => { n.classList.add("out"); setTimeout(() => n.remove(), ms); };

  // headline, decoded from scrambled characters
  async function decode(a: Agent, el: HTMLElement) {
    const full = el.textContent ?? "";
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x - 4, r.y + 12, 300);
    a.el.classList.add("typing");
    el.setAttribute("aria-label", full);
    el.classList.remove("ab-wait");
    const total = Math.min(1000, 420 + full.length * 14), t0 = performance.now();
    const range = document.createRange(); range.selectNodeContents(el);
    const w = Math.min(r.w, range.getBoundingClientRect().width || r.w);
    const ride = path(a, [[r.x, r.y + 12], [r.x + w, r.y + 12]], total);
    await new Promise<void>((res) => {
      const f = (t: number) => {
        const k = Math.min(1, (t - t0) / total), n = Math.floor(full.length * k);
        el.textContent = full.slice(0, n) + [...full.slice(n)].map((c) => (c === " " ? " " : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0])).join("");
        if (k < 1) requestAnimationFrame(f); else res();
      };
      requestAnimationFrame(f);
    });
    await ride;
    el.textContent = full; el.removeAttribute("aria-label");
    a.el.classList.remove("typing");
    done(el);
  }

  // crop marks in the corners, then the frame snaps out from them
  async function corners(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x + r.w, r.y + r.h, 300);
    ensureRel(el);
    const c = tag("ab-corners", "<i></i><i></i><i></i><i></i>");
    c.style.setProperty("--c", a.el.style.getPropertyValue("--c"));
    el.append(c);
    await wait(380);
    c.classList.add("grow");
    await path(a, [[r.x + r.w, r.y + r.h], [r.x, r.y]], 420);
    done(el);
    await wait(250); fadeOut(c);
  }

  // drag a selection from corner to corner, showing W × H
  async function select(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x, r.y, 300);
    ensureRel(el);
    const s = tag("ab-select", `<b>${Math.round(r.w)} × ${Math.round(r.h)}</b>`);
    s.style.setProperty("--c", a.el.style.getPropertyValue("--c"));
    el.append(s);
    const ms = Math.min(620, 280 + (r.w + r.h) * 0.2);
    s.animate([{ clipPath: "inset(0 100% 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: ms, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    await path(a, [[r.x, r.y], [r.x + r.w, r.y + r.h]], ms);
    done(el);
    await wait(300); fadeOut(s);
  }

  // DevTools-style inspect: margin (orange) and padding (green), then build
  async function inspect(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x + r.w * 0.5, r.y + r.h * 0.5, 300);
    ensureRel(el);
    const cs = getComputedStyle(el), px = (v: string) => parseFloat(v) || 0;
    const [mt, mr, mb, ml] = [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].map(px);
    const [pt, pr, pb, pl] = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(px);
    const i = tag("ab-inspect", `<span class="m" style="inset:${-mt}px ${-mr}px ${-mb}px ${-ml}px"></span><span class="p" style="--pt:${pt}px;--pr:${pr}px;--pb:${pb}px;--pl:${pl}px"></span><b>${el.tagName.toLowerCase()} · ${Math.round(r.w)} × ${Math.round(r.h)}${pt ? ` · padding ${Math.round(pt)}` : ""}</b>`);
    el.append(i);
    await wait(620);
    done(el);
    await wait(380); fadeOut(i);
  }

  // grey skeleton bars, then the real text
  async function skeleton(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x, r.y + 8, 240);
    ensureRel(el);
    const lines = Math.max(1, Math.min(6, Math.round(r.h / 22)));
    const sk = tag("ab-skel", Array.from({ length: lines }, (_, k) => `<i style="width:${k === lines - 1 && lines > 1 ? 55 + Math.random() * 30 : 92 + Math.random() * 8}%"></i>`).join(""));
    el.append(sk);
    el.classList.remove("ab-wait"); el.classList.add("ab-hidetext");
    await path(a, [[r.x, r.y + 8], [r.x + r.w * 0.8, r.y + r.h - 6]], 420);
    el.classList.remove("ab-hidetext");
    fadeOut(sk, 400);
    done(el);
  }

  // highlight as if selected, then the text fills the selection
  async function highlight(a: Agent, el: HTMLElement) {
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x, r.y + 6, 240);
    ensureRel(el);
    const h = tag("ab-hl");
    el.append(h);
    el.classList.remove("ab-wait"); el.classList.add("ab-hidetext");
    const ms = Math.min(460, 200 + r.w * 0.2);
    h.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: ms, easing: "ease-out", fill: "forwards" });
    await path(a, [[r.x, r.y + 6], [r.x + r.w, r.y + r.h - 6]], ms);
    el.classList.remove("ab-hidetext");
    await wait(160); fadeOut(h, 450);
    done(el);
  }

  // word by word
  async function words(a: Agent, el: HTMLElement) {
    if (el.querySelector("a, button, input, img, svg")) return sweep(a, el);
    const r = page(el.getBoundingClientRect());
    await moveTo(a, r.x, r.y + 8, 240);
    const html = el.innerHTML;
    const parts = (el.textContent ?? "").split(/(\s+)/);
    el.setAttribute("aria-label", el.textContent ?? "");
    el.innerHTML = parts.map((w) => (/\s+/.test(w) ? w : `<span class="ab-w">${w.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!))}</span>`)).join("");
    el.classList.remove("ab-wait");
    const spans = [...el.querySelectorAll<HTMLElement>(".ab-w")];
    const per = Math.max(8, Math.min(28, 520 / spans.length));
    const ride = path(a, [[r.x, r.y + 8], [r.x + r.w, r.y + r.h - 6]], per * spans.length);
    spans.forEach((sp, k) => setTimeout(() => sp.classList.add("in"), k * per));
    await ride; await wait(220);
    el.innerHTML = html; el.removeAttribute("aria-label");
    done(el);
  }

  // column guides with measurements, once per section, when it starts building
  const guided = new WeakSet<Element>();
  function guides(el: HTMLElement) {
    const sec = el.closest<HTMLElement>("main > section");
    if (!sec || guided.has(sec)) return;
    guided.add(sec);
    const col = sec.querySelector<HTMLElement>(":scope > div") ?? sec;
    const sr = sec.getBoundingClientRect(), cr = col.getBoundingClientRect();
    const padL = Math.round(cr.left - sr.left), w = Math.round(cr.width);
    const g = tag("ab-guides", `<i style="left:${cr.left - sr.left}px"></i><i style="left:${cr.right - sr.left}px"></i>
      <b style="left:${cr.left - sr.left}px;width:${cr.width}px"><span>max-width ${w}</span></b>
      <em style="left:0;width:${cr.left - sr.left}px"><span>${padL}</span></em>`);
    sec.append(g);
    setTimeout(() => fadeOut(g, 900), 2600);
  }

  const BOXES = [draw, draw, corners, select, inspect];
  const TEXTS = [sweep, skeleton, highlight, words];
  const HEADS = [type, type, decode];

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
      guides(job.el);
      const run = job.kind === "type" ? pick(HEADS) : job.kind === "draw" ? pick(BOXES) : pick(TEXTS);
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
