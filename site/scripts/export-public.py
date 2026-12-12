#!/usr/bin/env python3
"""Export a clean, public copy of the site source (for a public GitHub repo).

Usage: python3 scripts/export-public.py <out-dir>

If <out-dir> is already a git clone of the public repo, its .git is kept, so the
export lands as a normal diff and can be committed with a message (history stays).

Starts from git-tracked files only (no node_modules, dist, .wrangler, .dev.vars),
then removes what must stay private:
  - application material: cover letters, role CVs, unlisted /anthropic, /community-plan, /for/* pages
  - the private brief (CLAUDE.md) and generated deploy manifest
  - personal details that only appear in build notes (account subdomain, mail forwarding target)
Every patch asserts it applied, so a silent no-op fails loudly.
"""
import os, re, shutil, subprocess, sys

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.abspath(sys.argv[1])

DROP_PREFIXES = ("applications/", "src/pages/for/", "scripts/public/")
DROP_FILES = {
    "CLAUDE.md", "BUILD_LOG.md", "deploy/manifest.mjs", "scripts/export-public.py",
    "src/pages/anthropic.astro", "src/pages/community-plan.astro",
    "src/content/for.ts", "src/content/community-plan.ts",
}
DROP_RE = re.compile(r"^src/pages/cv-[\w-]+\.astro$")  # role CVs; the general /cv stays

files = subprocess.run(["git", "ls-files"], cwd=SITE, capture_output=True, text=True, check=True).stdout.split("\n")
if os.path.exists(out):
    # Keep the clone's history: wipe everything except .git.
    for name in os.listdir(out):
        if name == ".git":
            continue
        p = os.path.join(out, name)
        shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)
kept = 0
for f in filter(None, files):
    if f.startswith(DROP_PREFIXES) or f in DROP_FILES or DROP_RE.match(f):
        continue
    dst = os.path.join(out, f)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(os.path.join(SITE, f), dst)
    kept += 1


def patch(rel, fn):
    p = os.path.join(out, rel)
    s = open(p, encoding="utf-8").read()
    n = fn(s)
    assert n != s, f"patch did nothing: {rel}"
    open(p, "w", encoding="utf-8").write(n)


def sub1(pattern, repl, flags=re.S):
    def f(s):
        n, k = re.subn(pattern, repl, s, count=1, flags=flags)
        assert k == 1, f"pattern not found: {pattern[:60]}"
        return n
    return f


# Role CV variants → none (keeps the CvDoc component and the general CV working).
patch("src/content/content.ts", sub1(
    r"export const cvVariants: Record<[^>]*> = \{.*?\n\};\n",
    "export const cvVariants: Record<string, CvVariant> = {};\n"))
patch("src/content/content.ts", sub1(r"\s*// Forwarding address on sk1\.au → Gmail[^\n]*", ""))

# /anthropic content: keep only the playbook (used by /playbook, llms.txt and the MCP server).
patch("src/content/anthropic.ts", sub1(r"export const forAnthropic = \{.*?\n\};\n", ""))

# Links and previews that pointed at the removed pages.
patch("src/pages/playbook.astro", sub1(r'\s*<a [^>]*href="/anthropic">For Anthropic</a>', ""))
patch("src/pages/404.astro", sub1(r'\s*<a href="/anthropic"[^>]*>For Anthropic</a>', ""))
patch("src/pages/og.astro", sub1(r'var V = \{ anthropic: \[[^\]]*\],\s*', "var V = { "))
patch("src/pages/og.astro", sub1(r'\s*community: \[[^\]]*\],', ""))
patch("src/pages/og.astro", sub1(r"\?p=anthropic \| playbook \| community \| evals", "?p=playbook | evals"))
patch("scripts/render.mjs", sub1(r'for \(const \[path, file\] of \[\["/cv/", "cv\.pdf"\][^\n]*\]\]\) \{',
                                 'for (const [path, file] of [["/cv/", "cv.pdf"]]) {'))
patch("scripts/render.mjs", sub1(r'\["anthropic", "playbook", "community", "evals"\]', '["playbook", "evals"]'))
patch("scripts/render.mjs", sub1(r"og\.png \+ 4 page previews", "og.png + 2 page previews"))

# Rename the playbook's content file so no import path names the removed page.
os.rename(os.path.join(out, "src/content/anthropic.ts"), os.path.join(out, "src/content/playbook.ts"))
for rel in ("src/pages/playbook.astro", "src/pages/llms.txt.ts", "src/pages/api/mcp.ts"):
    patch(rel, sub1(r'content/anthropic"', 'content/playbook"'))

# Comments and the noindex rule that named the removed pages.
patch("src/content/playbook.ts", sub1(r"^// Content for /anthropic \(why this site exists\) and /playbook", "// Content for /playbook", re.M))
patch("src/pages/og.astro", sub1(r"/og/\?p=anthropic etc\. → og-anthropic\.png", "/og/?p=playbook etc. → og-playbook.png"))
patch("src/styles/global.css", sub1(r"/\* /anthropic: a bar", "/* A bar"))
patch("deploy/worker.mjs", sub1(r"\|anthropic\\/\?\|community-plan\\/\?\|for\\/\.\*\)", ")"))

# Public-only files: README (replaces the private one, which points at the brief),
# LICENSE (MIT for code, content reserved) and the GitHub Actions workflow.
pub = os.path.join(SITE, "scripts/public")
for root, _, names in os.walk(pub):
    for n in names:
        src = os.path.join(root, n)
        dst = os.path.join(out, os.path.relpath(src, pub))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)

# Last line of defence: nothing private may remain anywhere in the export.
BANNED = [r"for anthropic", r"/anthropic\b", r"spuigp", r"gmail", r"agoda", r"palantir", r"elevenlabs", r"openai", r"alignerr",
          r"cover letter", r"forAnthropic", r"community-plan", r"/for/", r"4808c36a", r"\b2031\b"]
hits = []
for root, dirs, names in os.walk(out):
    dirs[:] = [d for d in dirs if d not in (".git", "node_modules")]
    for n in names:
        p = os.path.join(root, n)
        try:
            s = open(p, encoding="utf-8").read()
        except (UnicodeDecodeError, IsADirectoryError):
            continue
        for b in BANNED:
            for m in re.finditer(b, s, re.I):
                line = s[: m.start()].count("\n") + 1
                hits.append(f"{os.path.relpath(p, out)}:{line}: {b}")
print(f"exported {kept} files to {out}")
if hits:
    print("BLOCKED: private terms found in the export:")
    print("\n".join(hits))
    sys.exit(1)
