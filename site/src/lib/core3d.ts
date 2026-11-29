// Three.js hero core. Loaded on demand by Core3D.astro, never on first paint.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry,
  MeshStandardMaterial, CanvasTexture, AmbientLight, DirectionalLight,
  SRGBColorSpace, RepeatWrapping, Color, Raycaster, Vector2, MeshBasicMaterial, DoubleSide,
} from "three";
import { intervals } from "../content/content";
import { TOTAL_DEPTH, ROCK, BREAKS } from "./core";

// Small deterministic PRNG so the stone looks the same on every visit.
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Unrolled core surface: x = around the circumference, y = along the hole. */
function makeTextures(small: boolean) {
  // Smaller texture on phones: the core is ~90 px tall there anyway.
  const W = small ? 256 : 512, H = small ? 1024 : 2048;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const b = document.createElement("canvas");
  b.width = W; b.height = H;
  const gb = b.getContext("2d")!;
  gb.fillStyle = "#808080"; gb.fillRect(0, 0, W, H);
  const rand = rng(7);
  const y = (m: number) => (m / TOTAL_DEPTH) * H;

  g.fillStyle = ROCK[intervals[0].accent];
  g.fillRect(0, 0, W, H);
  for (const iv of intervals.slice(1)) {
    // A contact between two rock units is a plane; on the unrolled core it's a sine.
    const amp = 10 + rand() * 30, phase = rand() * Math.PI * 2;
    g.fillStyle = ROCK[iv.accent];
    g.beginPath();
    g.moveTo(0, H);
    for (let px = 0; px <= W; px += 4) g.lineTo(px, y(iv.from) + amp * Math.sin((px / W) * Math.PI * 2 + phase));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
  }
  // Grain: one pass over the pixels (fast even on phones), with occasional
  // brighter or darker specks. The bump map gets the same grain.
  const img = g.getImageData(0, 0, W, H), bimg = gb.getImageData(0, 0, W, H);
  const px = img.data, bp = bimg.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = rand();
    const n = r > 0.985 ? 55 : r < 0.015 ? -55 : (r - 0.5) * 26;
    px[i] += n; px[i + 1] += n; px[i + 2] += n;
    bp[i] = bp[i + 1] = bp[i + 2] = 128 + n * 1.6;
  }
  g.putImageData(img, 0, 0);
  gb.putImageData(bimg, 0, 0);
  // Veins: a plane cutting a cylinder unrolls to a sine wave.
  for (let k = 0; k < 7; k++) {
    const y0 = rand() * H, amp = 8 + rand() * 35, phase = rand() * Math.PI * 2;
    const w = 1 + rand() * 2.5;
    for (const [ctx, col] of [[g, "rgba(239,233,220,0.55)"], [gb, "rgba(255,255,255,0.9)"]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (let px = 0; px <= W; px += 4) {
        const py = y0 + amp * Math.sin((px / W) * Math.PI * 2 + phase);
        px ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.anisotropy = 4;
  map.flipY = false;
  const bump = new CanvasTexture(b);
  bump.wrapS = RepeatWrapping;
  bump.flipY = false;
  return { map, bump };
}

export function mountCore(root: HTMLElement) {
  const canvas = root.querySelector("canvas")!;
  const svg = root.querySelector("svg");
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  const small = root.clientWidth < 640;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));

  const scene = new Scene();
  const camera = new PerspectiveCamera(22, 4, 0.1, 100);
  camera.position.set(0, 0.6, 14);
  camera.lookAt(0, 0, 0);

  scene.add(new AmbientLight(new Color("#fff6ea"), 1.1));
  const key = new DirectionalLight(new Color("#fff3e0"), 2.6);
  key.position.set(-4, 6, 6);
  scene.add(key);
  const rim = new DirectionalLight(new Color("#cfdbe6"), 0.9);
  rim.position.set(5, -2, -4);
  scene.add(rim);

  const { map, bump } = makeTextures(small);
  // One material for every piece: each piece shows its own slice through UVs,
  // so the texture is uploaded to the GPU once.
  const pieces: Mesh[] = [];
  const mat = new MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.4, roughness: 0.82, metalness: 0 });
  const LEN = 10.5, RADIUS = 0.62, GAP = 0.07;
  const outer = new Group();
  outer.rotation.z = Math.PI / 2; // lie the core down, like in a core tray
  outer.rotation.x = 0.18;        // slight tilt toward the viewer
  const spin = new Group();
  outer.add(spin);

  const cuts = [0, ...BREAKS, TOTAL_DEPTH];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i] / TOTAL_DEPTH, b = cuts[i + 1] / TOTAL_DEPTH;
    const h = (b - a) * LEN - GAP;
    const geo = new CylinderGeometry(RADIUS, RADIUS, h, 40, 1);
    // Remap V so each piece shows its own slice of the hole.
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, a + (1 - uv.getY(k)) * (b - a));
    uv.needsUpdate = true;
    const mesh = new Mesh(geo, mat);
    // Depth 0 at the left: cylinder +y points left after the z-rotation.
    mesh.position.y = LEN / 2 - (a + b) / 2 * LEN;
    mesh.rotation.y = i * 1.3; // pieces don't line up perfectly, like real core
    spin.add(mesh);
    pieces.push(mesh);
  }
  scene.add(outer);

  const resize = () => {
    const w = root.clientWidth, h = root.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the whole core in width on any aspect ratio.
    const vFov = (camera.fov * Math.PI) / 180;
    const fitW = (LEN * 1.08) / 2 / Math.tan(vFov / 2) / camera.aspect;
    camera.position.z = Math.max(fitW, 7);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(root);
  resize();

  // Motion model: scrolling = drilling, so scroll turns the core (with
  // inertia) and it settles when you stop. Large screens also keep a slow idle
  // turn; on phones the loop stops entirely when nothing is moving, so the core
  // costs no CPU or battery while you read.
  const idleTurn = matchMedia("(min-width: 1024px)").matches;
  const IDLE = idleTurn ? 0.18 : 0; // rad/s
  const FRAME_MS = 1000 / 30;
  let visible = true, last = performance.now(), raf = 0, velocity = 0, lastY = scrollY;
  const paused = () => document.documentElement.classList.contains("motion-paused");
  const frame = (t: number) => {
    const dt = Math.min((t - last) / 1000, 0.1);
    if (t - last >= FRAME_MS) {
      last = t;
      if (!paused()) spin.rotation.y += dt * (IDLE + velocity);
      velocity *= Math.pow(0.04, dt); // inertia: ~96% of the spin gone after 1 s
      if (Math.abs(velocity) < 0.01) velocity = 0;
      renderer.render(scene, camera);
    }
    const moving = !paused() && (IDLE > 0 || velocity !== 0);
    raf = visible && !document.hidden && moving ? requestAnimationFrame(frame) : 0;
  };
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  addEventListener("scroll", () => {
    const dy = scrollY - lastY;
    lastY = scrollY;
    if (paused()) return;
    velocity = Math.max(-4, Math.min(4, velocity + dy * 0.004));
    if (visible) start();
  }, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(root);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible) start(); });
  addEventListener("motionchange", () => { if (!paused()) start(); });

  // Drag to turn (mouse, pen or finger). Turning follows the pointer directly,
  // and the release speed carries on as inertia. Vertical page scroll on touch
  // screens still works (touch-action: pan-y on the container).
  let dragging = false, lastX = 0, lastT = 0, dragV = 0;
  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true; lastX = e.clientX; lastT = performance.now(); dragV = 0; velocity = 0;
    root.setPointerCapture(e.pointerId);
    root.classList.add("is-dragging");
  });
  root.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX, dt = Math.max(1, now - lastT) / 1000;
    spin.rotation.y += dx * 0.012;
    dragV = Math.max(-8, Math.min(8, (dx * 0.012) / dt));
    lastX = e.clientX; lastT = now;
    renderer.render(scene, camera);
  });
  const release = () => {
    if (!dragging) return;
    dragging = false; root.classList.remove("is-dragging");
    if (!paused() && performance.now() - lastT < 80) { velocity = dragV; start(); }
  };
  root.addEventListener("pointerup", release);
  root.addEventListener("pointercancel", release);
  // Keyboard: ← → turn the core when it has focus.
  root.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    spin.rotation.y += e.key === "ArrowRight" ? 0.25 : -0.25;
    renderer.render(scene, camera);
  });
  root.dataset.interactive = "true";

  // Hover a band of the core: it's a section of this site. A translucent sleeve
  // shows exactly how far that interval reaches, a tooltip names it, and a
  // click (or a second tap on touch screens) goes there.
  const ray = new Raycaster(), ndc = new Vector2();
  const sleeve = new Mesh(
    new CylinderGeometry(RADIUS * 1.06, RADIUS * 1.06, 1, 48, 1, true),
    new MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0.42, side: DoubleSide, depthWrite: false }),
  );
  sleeve.visible = false;
  outer.add(sleeve);
  // Bright rings marking where the interval starts and ends.
  const ringMat = new MeshBasicMaterial({ color: 0xffffff });
  const ringA = new Mesh(new CylinderGeometry(RADIUS * 1.09, RADIUS * 1.09, 0.035, 48, 1, true), ringMat);
  const ringB = ringA.clone();
  ringA.visible = ringB.visible = false;
  outer.add(ringA, ringB);
  const tip = document.createElement("div");
  tip.className = "core-tip";
  tip.setAttribute("aria-hidden", "true");
  root.append(tip);
  let hoverIv: (typeof intervals)[number] | null = null;
  let downX = 0, downY = 0;

  function pick(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pieces, false)[0];
    if (!hit) return null;
    const y = spin.worldToLocal(hit.point.clone()).y;       // along the core's axis
    const depth = Math.min(TOTAL_DEPTH - 0.001, Math.max(0, ((LEN / 2 - y) / LEN) * TOTAL_DEPTH));
    return intervals.find((iv) => depth >= iv.from && depth < iv.to) ?? null;
  }
  function show(iv: (typeof intervals)[number] | null, e?: PointerEvent) {
    if (iv !== hoverIv) {
      hoverIv = iv;
      sleeve.visible = ringA.visible = ringB.visible = !!iv;
      if (iv) {
        const a = iv.from / TOTAL_DEPTH, b = iv.to / TOTAL_DEPTH;
        sleeve.position.y = LEN / 2 - ((a + b) / 2) * LEN;
        sleeve.scale.y = (b - a) * LEN;
        ringA.position.y = LEN / 2 - a * LEN;
        ringB.position.y = LEN / 2 - b * LEN;
        tip.innerHTML = "";
        const k = document.createElement("span"); k.className = "core-tip-k";
        k.textContent = `INTERVAL ${iv.n} · ${iv.from.toFixed(1)}–${iv.to.toFixed(1)} m`;
        const l = document.createElement("span"); l.className = "core-tip-l"; l.textContent = iv.label;
        const g = document.createElement("span"); g.className = "core-tip-g"; g.textContent = e?.pointerType === "touch" ? "Tap again to go there" : "Click to go there";
        tip.append(k, l, g);
      }
      root.classList.toggle("is-picking", !!iv);
      renderer.render(scene, camera);
    }
    if (iv && e) {
      const rect = root.getBoundingClientRect();
      tip.style.left = `${Math.min(rect.width - 200, Math.max(0, e.clientX - rect.left + 14))}px`;
      tip.style.top = `${e.clientY - rect.top + 14}px`;
    }
  }
  const go = (iv: (typeof intervals)[number]) =>
    document.getElementById(iv.slug)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

  root.addEventListener("pointermove", (e) => { if (!dragging && e.pointerType !== "touch") show(pick(e), e); });
  root.addEventListener("pointerleave", () => show(null));
  root.addEventListener("pointerdown", (e) => { downX = e.clientX; downY = e.clientY; });
  root.addEventListener("pointerup", (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return; // that was a drag
    const iv = pick(e);
    if (!iv) { show(null); return; }
    if (e.pointerType === "touch" && iv !== hoverIv) { show(iv, e); return; } // first tap: show
    go(iv);
  });
  // If the user switches on reduced motion mid-visit, go back to the static core.
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
    if (e.matches) { visible = false; canvas.style.opacity = "0"; if (svg) svg.style.opacity = "1"; }
  });

  renderer.render(scene, camera);
  canvas.style.opacity = "1";
  if (svg) svg.style.opacity = "0";
  start();
}
