// Uploads the large binary images (dist/client/motion, dist/client/design) to
// the MEDIA KV namespace, so the embedded Worker stays under the 3 MB script
// limit. Keys are the URL paths, e.g. "/motion/core-trays-1600.webp".
// Only new or changed files are sent: KV's free plan allows 1,000 writes a
// day, and re-sending every image on every deploy used that up. What's
// already uploaded is tracked by content hash in media-state.json.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

export const MEDIA_DIRS = ["motion", "design"];
const client = new URL("../dist/client/", import.meta.url).pathname;
const statePath = new URL("media-state.json", import.meta.url).pathname;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
const all = MEDIA_DIRS.flatMap((d) => readdirSync(join(client, d)).map((f) => {
  const buf = readFileSync(join(client, d, f));
  return { key: `/${d}/${f}`, buf, hash: createHash("sha256").update(buf).digest("hex") };
}));
const changed = all.filter((e) => state[e.key] !== e.hash);
if (!changed.length) { console.log(`media: all ${all.length} files already in KV`); process.exit(0); }
const tmp = new URL("media-bulk.json", import.meta.url).pathname;
writeFileSync(tmp, JSON.stringify(changed.map((e) => ({ key: e.key, value: e.buf.toString("base64"), base64: true }))));
const cfg = JSON.parse(readFileSync(new URL("media.json", import.meta.url), "utf8"));
try {
  execFileSync("npx", ["wrangler", "kv", "bulk", "put", tmp, "--namespace-id", cfg.namespaceId, "--remote"], { stdio: "inherit" });
} catch {
  // e.g. KV's free daily write limit: the files are embedded in the Worker
  // instead (make-manifest.mjs), so the deploy carries on; next deploy retries.
  console.warn(`media: KV upload failed; the ${changed.length} new files are served from the Worker (large versions fall back to normal size) until a later deploy uploads them`);
  process.exit(0);
}
for (const e of changed) state[e.key] = e.hash;
writeFileSync(statePath, JSON.stringify(state, null, 1) + "\n");
console.log(`media: uploaded ${changed.length} new or changed files (${all.length - changed.length} unchanged)`);
