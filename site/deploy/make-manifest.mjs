// Builds deploy/manifest.mjs: every file in dist/client imported as a module,
// so the Worker can serve the site without the separate Static Assets upload.
// Used only by `npm run deploy:embedded` (see deploy/README.md for why).
import { readdirSync, statSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, extname } from "node:path";

const client = new URL("../dist/client/", import.meta.url).pathname;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".csv": "text/csv; charset=utf-8", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
  ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".pdf": "application/pdf",
};
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
// motion/ and design/ are served from KV (see upload-media.mjs), not embedded,
// except media not yet in KV (e.g. KV's daily write limit was hit): those are
// embedded so the deploy still works, and the Worker falls back to them.
const statePath = new URL("media-state.json", import.meta.url).pathname;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
const isMedia = (f) => /^(motion|design)\//.test(relative(client, f));
const pending = (f) => state["/" + relative(client, f)] !== createHash("sha256").update(readFileSync(f)).digest("hex");
// Large "-lg" versions aren't embedded (Worker size limit); until they reach KV
// the Worker serves the normal version in their place.
const files = walk(client).filter((f) => !f.endsWith("_headers") && TYPES[extname(f)] && (!isMedia(f) || (pending(f) && !f.endsWith("-lg.webp"))));
const embeddedMedia = files.filter(isMedia).length;
if (embeddedMedia) console.log(`manifest.mjs: embedding ${embeddedMedia} media files not yet in KV`);

const lines = files.map((f, i) => `import f${i} from ${JSON.stringify("../dist/client/" + relative(client, f))};`);
lines.push("export const files = {");
files.forEach((f, i) => lines.push(`  ${JSON.stringify("/" + relative(client, f))}: { body: f${i}, type: ${JSON.stringify(TYPES[extname(f)])} },`));
lines.push("};");
writeFileSync(new URL("manifest.mjs", import.meta.url), lines.join("\n") + "\n");
console.log(`manifest.mjs: ${files.length} files`);
