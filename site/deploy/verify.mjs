// After a deploy: check the live site serves exactly this build (by the
// <meta name="build"> id), plus one file of each kind. Fails loudly if not.
import { readFileSync } from "node:fs";
const local = readFileSync(new URL("../dist/client/index.html", import.meta.url), "utf8").match(/name="build" content="([^"]+)"/)?.[1];
const base = process.argv[2] ?? "https://sk1.au";
let live = "", tries = 0;
while (tries++ < 6) {
  live = (await (await fetch(`${base}/?v=${Date.now()}`)).text()).match(/name="build" content="([^"]+)"/)?.[1] ?? "";
  if (live === local) break;
  await new Promise((r) => setTimeout(r, 3000));
}
const checks = await Promise.all(["/cv.pdf", "/og.png", "/samples/core-komatiite.jpg", "/motion/basalt-800.webp", "/design/think-blue.webp"].map(async (p) => [p, (await fetch(base + p)).status]));
const bad = checks.filter(([, s]) => s !== 200);
console.log(`live build ${live || "(none)"} ${live === local ? "= local" : `≠ local ${local}`}`);
for (const [p, s] of checks) console.log(`  ${s} ${p}`);
if (live !== local || bad.length) { console.error("Deploy verification FAILED"); process.exit(1); }
console.log("Deploy verified.");
