// Site-wide motion: reveals, decoding interval labels, count-ups and
// scroll-linked scan bands. Everything here is progressive enhancement:
// without JS, or with reduced motion, the page is complete and still.
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const KEY = "sk1-motion-paused";
const paused = () => root.classList.contains("motion-paused");
const still = () => reduce.matches || paused();

if (!still()) root.classList.add("js-motion");

// --- smooth wheel scrolling (desktop) --------------------------------------
// A mouse wheel moves the page in ~100 px notches, so every scroll-linked
// animation jumps with it. Lenis turns each notch into continuous motion.
// Desktop pointers only (phones already scroll smoothly), never with reduced
// motion or "Pause motion", and not while the opening animation runs.
// Loaded on demand, so phones (which never use it) don't download or parse it.
import "lenis/dist/lenis.css";
type LenisT = import("lenis").default;
let lenis: LenisT | null = null, loading = false;
async function startLenis() {
  if (lenis || loading || still() || !matchMedia("(pointer: fine)").matches || root.classList.contains("intro-on")) return;
  loading = true;
  const { default: Lenis } = await import("lenis");
  loading = false;
  if (still()) return;
  lenis = new Lenis({
    lerp: 0.11, smoothWheel: true, anchors: true,
    // let dialogs (gallery viewer) and horizontal sliders scroll natively
    prevent: (node: HTMLElement) => !!node.closest?.("dialog, [data-track]"),
  });
  const loop = (t: number) => { if (!lenis) return; lenis.raf(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
function stopLenis() { lenis?.destroy(); lenis = null; }
if (root.classList.contains("intro-on")) {
  const mo = new MutationObserver(() => { if (!root.classList.contains("intro-on")) { mo.disconnect(); startLenis(); } });
  mo.observe(root, { attributes: true, attributeFilter: ["class"] });
} else startLenis();

// --- pause control ---------------------------------------------------------
const toggle = document.querySelector<HTMLButtonElement>("[data-motion-toggle]");
function setPaused(p: boolean) {
  root.classList.toggle("motion-paused", p);
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(p));
    toggle.querySelector("[data-motion-label]")!.textContent = p ? "Play motion" : "Pause motion";
  }
  try { localStorage.setItem(KEY, p ? "1" : "0"); } catch { /* storage unavailable */ }
  if (p) stopLenis(); else startLenis();
  window.dispatchEvent(new Event("motionchange"));
}
try { if (localStorage.getItem(KEY) === "1") setPaused(true); } catch { /* ignore */ }
toggle?.addEventListener("click", () => setPaused(!paused()));

// --- agentic build ---------------------------------------------------------
// Sections are built in front of the visitor by a swarm of cursor agents
// (replaces the old fade-up reveal). See agentic.ts.
import "./agentic";

// --- decode interval labels ------------------------------------------------
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·–/#";
function decode(el: HTMLElement) {
  const final = el.dataset.text ?? el.textContent ?? "";
  el.dataset.text = final;
  el.closest(".interval-label")?.classList.add("reveal-in");
  if (still()) { el.textContent = final; return; }
  const start = performance.now(), dur = 700;
  const step = (t: number) => {
    const k = Math.min(1, (t - start) / dur);
    const shown = Math.floor(final.length * k);
    el.textContent = final.slice(0, shown) + [...final.slice(shown)].map((c) => (c === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("");
    if (k < 1) requestAnimationFrame(step); else el.textContent = final;
  };
  requestAnimationFrame(step);
}
const decodeIo = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { decode(e.target as HTMLElement); decodeIo.unobserve(e.target); }
}, { threshold: 0.6 });
document.querySelectorAll<HTMLElement>("[data-decode]").forEach((el) => decodeIo.observe(el));

// --- count up numbers in big stats ----------------------------------------
const countIo = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    countIo.unobserve(e.target);
    const el = e.target as HTMLElement, final = el.textContent ?? "";
    if (still()) continue;
    const start = performance.now(), dur = 1100;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / dur), ease = 1 - Math.pow(1 - k, 3);
      el.textContent = final.replace(/\d+/g, (n) => String(Math.round(Number(n) * ease)));
      if (k < 1) requestAnimationFrame(step); else el.textContent = final;
    };
    requestAnimationFrame(step);
  }
}, { threshold: 0.8 });
document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => countIo.observe(el));

// --- full-screen photo bands ----------------------------------------------
// While a band is pinned, --p runs 0 → 1: the photo shrinks, blurs and fades
// back (the CSS does the drawing; this only sets one number per band).
const bands = [...document.querySelectorAll<HTMLElement>("[data-band]")].map((el) => ({ el, on: false, last: {} as Record<string, string> }));
function set(b: (typeof bands)[number], k: string, v: number) {
  const str = v.toFixed(3);
  if (b.last[k] !== str) { b.last[k] = str; b.el.style.setProperty(k, str); }
}
let queued = false;
function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function frame() {
  queued = false;
  if (still()) { bands.forEach((b) => { ["--p", "--q", "--ar", "--e"].forEach((v) => b.el.style.removeProperty(v)); b.last = {}; }); return; }
  const vh = innerHeight;
  for (const b of bands) {
    if (!b.on) continue;
    const r = b.el.getBoundingClientRect();
    const travel = Math.max(1, r.height - vh * (vh < 700 || innerWidth <= 640 ? 0.72 : 1));
    const p = Math.min(1, Math.max(0, -r.top / travel));
    // hold: the first part of the pinned scroll keeps the photo still while
    // the AR reading is shown; only after that does the photo shrink (--q).
    const hold = Number(b.el.dataset.hold) || 0;
    const q = hold ? Math.max(0, (p - hold) / (1 - hold)) : p;
    // the AR reading leaves well before the photo does: gone within the first
    // ~5% of the photo's exit (it used to linger for 12%)
    const ar = !hold ? 0 : p < 0.015 ? 0 : p <= hold - 0.01 ? Math.min(1, (p - 0.015) / 0.08) : Math.max(0, 1 - (p - (hold - 0.01)) / 0.05);
    // entry: 0 when the band's top meets the bottom of the screen, 1 once it's pinned
    const e = Math.min(1, Math.max(0, 1 - r.top / vh));
    // write only what changed: each write restyles the band and its AR layer
    set(b, "--p", p); set(b, "--q", q); set(b, "--ar", ar); set(b, "--e", e);
    // the light sweep runs once, when the band first fills the screen
    if (r.top <= vh * 0.15) b.el.dataset.scanned = "";
    // start the AR draw-in animation once, when the photo has settled
    if (hold && p > 0.015 && p <= hold) b.el.dataset.ar = "on";
    else if (r.top > vh * 0.5 || r.bottom < 0) delete b.el.dataset.ar;
  }
}
const bandIo = new IntersectionObserver((entries) => {
  for (const e of entries) { const b = bands.find((x) => x.el === e.target); if (b) b.on = e.isIntersecting; }
  queue();
}, { rootMargin: "100px 0px" });
bands.forEach((b) => bandIo.observe(b.el));
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
addEventListener("motionchange", queue);
reduce.addEventListener("change", queue);
queue();

// --- hero headline, word by word (once) -------------------------------------
const heroH = document.querySelector<HTMLElement>("[data-words]");
if (heroH && !still()) {
  let i = 0;
  const wrapWords = (node: Node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        (n.textContent ?? "").split(/(\s+)/).forEach((w) => {
          if (!w.trim()) { frag.append(w); return; }
          const sp = document.createElement("span"); sp.className = "w"; sp.style.setProperty("--i", String(i++)); sp.textContent = w; frag.append(sp);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) wrapWords(n);
    });
  };
  wrapWords(heroH);
}

// --- "Websites in days" → "in minutes": strike once, when the card is seen ----
document.querySelectorAll<HTMLElement>("[data-strike]").forEach((el) => {
  if (still()) { el.classList.add("st-in"); return; }
  const io = new IntersectionObserver((e) => {
    if (!e[0].isIntersecting) return;
    io.disconnect();
    setTimeout(() => el.classList.add("st-in"), 700);
  }, { threshold: 1 });
  io.observe(el);
});
