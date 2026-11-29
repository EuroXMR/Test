# Embedded deploy

`npm run deploy` is the normal path: Astro's Cloudflare adapter uploads the
static files as Workers Static Assets.

`npm run deploy:embedded` exists because the cloud build environment this site
was made in routes Cloudflare API calls through a proxy that replaces every
`Authorization` header with a saved API token. The Static Assets upload
authenticates with a short-lived per-deploy token instead, so it fails there
with 401. This variant bundles the files from `dist/client` into the Worker
script (`manifest.mjs`, generated) and serves them from `worker.mjs`; `/api/*`
still goes to the Astro handler. Same Worker name, bindings and domains.

Trade-off: every deploy uploads the whole site (~1.7 MB gzipped, under the
3 MB free-plan limit). Fine for a one-page site; use the normal path elsewhere.

Large images (`motion/`, `design/`; ~1.6 MB of WebP that doesn't compress
further) would push the script past 3 MB, so `upload-media.mjs` puts them in
the `sk1-cv-media` KV namespace and `worker.mjs` serves them from there,
cached at the edge. R2 would be the usual choice, but it has to be enabled in
the dashboard first.
