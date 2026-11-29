// Site-wide motion: reveals, decoding interval labels, count-ups and
// scroll-linked scan bands. Everything here is progressive enhancement:
// without JS, or with reduced motion, the page is complete and still.
const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const KEY = "sk1-motion-paused";
const paused = () => root.classList.contains("motion-paused");
const still = () => reduce.matches || paused();

if (!still()) root.classList.add("js-motion");

// --- pause control ---------------------------------------------------------
const toggle = document.querySelector<HTMLButtonElement>("[data-motion-toggle]");
function setPaused(p: boolean) {
  root.classList.toggle("motion-paused", p);
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(p));
    toggle.querySelector("[data-motion-label]")!.textContent = p ? "Play motion" : "Pause motion";
  }
  try { localStorage.setItem(KEY, p ? "1" : "0"); } catch { /* storage unavailable */ }
  if (p) document.querySelectorAll<HTMLElement>(".reveal-pending").forEach((el) => el.classList.add("reveal-in"));
  window.dispatchEvent(new Event("motionchange"));
}
try { if (localStorage.getItem(KEY) === "1") setPaused(true); } catch { /* ignore */ }
toggle?.addEventListener("click", () => setPaused(!paused()));

// --- reveal on enter ---------------------------------------------------------
const revealTargets = document.querySelectorAll<HTMLElement>(
  "main section article, main section li, main section dl, main section > div > p, main section h3",
);
if (!still()) {
  // The observer's first report says which elements start off-screen, without
  // forcing a layout; only those get hidden, so nothing visible ever flashes.
  const seen = new WeakSet<Element>();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (!seen.has(el)) {
        seen.add(el);
        if (e.isIntersecting || el.closest("#hero")) { io.unobserve(el); continue; }
        el.classList.add("reveal-pending");
        continue;
      }
      if (e.isIntersecting) { el.classList.add("reveal-in"); io.unobserve(el); }
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  revealTargets.forEach((el, i) => {
    el.style.setProperty("--reveal-delay", `${(i % 4) * 60}ms`);
    io.observe(el);
  });
}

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

// --- scroll-linked scan bands ------------------------------------------------
const bands = [...document.querySelectorAll<HTMLElement>("[data-band]")].map((el) => ({
  el, strip: el.querySelector<HTMLElement>("[data-band-strip]")!, dir: Number(el.dataset.dir) || 1, on: false,
}));
let queued = false;
function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function frame() {
  queued = false;
  if (still()) { bands.forEach((b) => (b.strip.style.transform = "")); return; }
  const vh = innerHeight;
  for (const b of bands) {
    if (!b.on) continue;
    const r = b.el.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height))); // 0 entering → 1 leaving
    const x = b.dir > 0 ? -p * 28 : -28 + p * 28; // strip is 140% wide: travel 28% of it
    b.strip.style.transform = `translate3d(${x}%,0,0) scale(${1.04 + p * 0.06})`;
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
