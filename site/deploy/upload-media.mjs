// Uploads the large binary images (dist/client/motion, dist/client/design) to
// the MEDIA KV namespace, so the embedded Worker stays under the 3 MB script
// limit. Keys are the URL paths, e.g. "/motion/core-trays-1600.webp".
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

export const MEDIA_DIRS = ["motion", "design"];
const client = new URL("../dist/client/", import.meta.url).pathname;
const entries = MEDIA_DIRS.flatMap((d) =>
  readdirSync(join(client, d)).map((f) => ({ key: `/${d}/${f}`, value: readFileSync(join(client, d, f)).toString("base64"), base64: true })),
);
const tmp = new URL("media-bulk.json", import.meta.url).pathname;
writeFileSync(tmp, JSON.stringify(entries));
const cfg = JSON.parse(readFileSync(new URL("media.json", import.meta.url), "utf8"));
execFileSync("npx", ["wrangler", "kv", "bulk", "put", tmp, "--namespace-id", cfg.namespaceId, "--remote"], { stdio: "inherit" });
console.log(`media: uploaded ${entries.length} files to KV`);
