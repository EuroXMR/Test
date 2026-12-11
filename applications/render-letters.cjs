// Render every *-cover-letter.md in this folder to a one-page PDF next to it.
// Usage: node applications/render-letters.cjs   (fonts come from site/node_modules)
// The lines above the first "---" (posting, CV link) are notes for Santiago, not part of the letter.
// [TODO: ...] stays visible and highlighted, so an unfinished letter can't be sent by mistake.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const dir = __dirname;
const fonts = path.join(dir, "..", "site", "node_modules");
const inter = "file://" + path.join(fonts, "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2");
const mono = "file://" + path.join(fonts, "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) => esc(s).replace(/\[TODO:[^\]]*\]/g, (m) => `<mark>${m}</mark>`);

function toHtml(md) {
  const title = (md.match(/^#\s+(.+)$/m) || [, ""])[1].replace(/^Cover letter:\s*/i, "");
  const body = md.split(/^---\s*$/m).slice(1).join("---").trim();
  const blocks = body.split(/\n\s*\n/);
  const sign = blocks.findIndex((b) => /^Thank you|^Kind regards|^Best/i.test(b.trim()));
  const main = blocks.slice(0, sign < 0 ? blocks.length : sign);
  const rest = sign < 0 ? [] : blocks.slice(sign);
  const date = new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Inter; src: url("${inter}") format("woff2"); font-weight: 100 900; }
@font-face { font-family: Mono; src: url("${mono}") format("woff2"); }
@page { size: A4; margin: 18mm 20mm; }
body { font-family: Inter, sans-serif; color: #1c1b19; font-size: 10.6pt; line-height: 1.55; margin: 0; }
header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #d8d2c6; padding-bottom: 8px; }
h1 { font-size: 22pt; letter-spacing: -0.02em; margin: 0; font-weight: 700; }
.contact { font-size: 9pt; color: #57534c; text-align: right; }
.meta { font-family: Mono, monospace; font-size: 8pt; letter-spacing: .14em; text-transform: uppercase; color: #9a4a2f; margin: 14px 0 18px; display: flex; justify-content: space-between; }
p { margin: 0 0 10px; }
.sign p { margin: 0; }
.sign { margin-top: 16px; }
mark { background: #ffe58a; padding: 0 2px; }
</style></head><body>
<header><h1>Santiago Puig</h1><div class="contact">santiago@sk1.au · sk1.au<br>linkedin.com/in/santiago-puig-sk1</div></header>
<div class="meta"><span>${esc(title)}</span><span style="white-space:nowrap;margin-left:16px">${date}</span></div>
${main.map((b) => `<p>${inline(b.trim()).replace(/\n/g, " ")}</p>`).join("\n")}
<div class="sign">${rest.map((b) => b.trim().split("\n").filter((l) => !/@|sk1\.au/.test(l) || /^P\.S\./.test(l)).map((l) => `<p>${inline(l)}</p>`).join("")).join('<p style="margin-top:12px"></p>')}</div>
</body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith("-cover-letter.md"))) {
    const html = path.join(dir, ".tmp-letter.html");
    fs.writeFileSync(html, toHtml(fs.readFileSync(path.join(dir, f), "utf8")));
    await page.goto("file://" + html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const out = path.join(dir, f.replace(/\.md$/, ".pdf"));
    await page.pdf({ path: out, format: "A4", printBackground: true });
    const pages = (fs.readFileSync(out, "latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
    console.log(`${path.basename(out)}: ${pages} page(s)${/\[TODO:/.test(fs.readFileSync(path.join(dir, f), "utf8")) ? "  (has TODOs)" : ""}`);
    fs.unlinkSync(html);
  }
  await browser.close();
})();
