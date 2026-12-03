#!/usr/bin/env python3
"""Rebuild the gallery grid in index.html from project subdirectories."""

import os
import re
import glob as globmod
from urllib.parse import urljoin

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
INDEX_PATH = os.path.join(SCRIPT_DIR, "index.html")
SITEMAP_PATH = os.path.join(SCRIPT_DIR, "sitemap.xml")
YAML_PATH = os.path.join(SCRIPT_DIR, "gallery.yaml")
# Where GitHub Pages serves this repo. Every page names its address here as <link rel="canonical">, so that
# foo/ and foo/index.html count as one page for search engines and link previews.
SITE_URL = "https://neoneye.github.io/vibe-coding-lab/"
# folders that are not served (see exclude in _config.yml) or are build output
SKIP_DIRS = {"docs", "vendor", "node_modules", "target", "venv", ".venv", "__pycache__"}

# Words that should stay uppercase
UPPERCASE_WORDS = {"2d", "3d", "fft", "dag", "ai", "api", "css", "html", "js", "ui", "ux"}
# Words that should stay lowercase (unless first word)
LOWERCASE_WORDS = {"a", "an", "the", "and", "but", "or", "nor", "for", "in", "on", "at", "to", "of"}


def load_title_overrides():
    """Load title overrides from gallery.yaml (simple key: value parsing)."""
    overrides = {}
    if not os.path.exists(YAML_PATH):
        return overrides
    with open(YAML_PATH) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if ":" in line:
                key, value = line.split(":", 1)
                overrides[key.strip()] = value.strip()
    return overrides


def auto_title(dirname):
    """Generate a display title from a directory name like 'torus-shooter'."""
    words = dirname.split("-")
    result = []
    for i, word in enumerate(words):
        if word.lower() in UPPERCASE_WORDS:
            result.append(word.upper())
        elif i > 0 and word.lower() in LOWERCASE_WORDS:
            result.append(word.lower())
        else:
            result.append(word.capitalize())
    return " ".join(result)


def find_projects():
    """Find all subdirectories that contain an index.html."""
    projects = []
    for entry in sorted(os.listdir(SCRIPT_DIR)):
        subdir = os.path.join(SCRIPT_DIR, entry)
        if not os.path.isdir(subdir) or entry.startswith(("_", ".")):  # _site is Jekyll's build output
            continue
        if not os.path.isfile(os.path.join(subdir, "index.html")):
            continue
        # old paths kept only to forward visitors to a renamed project
        with open(os.path.join(subdir, "index.html"), encoding="utf-8") as f:
            if 'http-equiv="refresh"' in f.read(2000):
                continue
        # Find screenshot (screenshot1.jpg, .jpeg, .png, .webp, .gif)
        screenshots = globmod.glob(os.path.join(subdir, "screenshot1.*"))
        screenshot = None
        for s in screenshots:
            if s.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".gif")):
                screenshot = os.path.basename(s)
                break
        projects.append({"dir": entry, "screenshot": screenshot})
    return projects


def build_grid_html(projects, overrides):
    """Build the HTML for the gallery grid."""
    cards = []
    for project in projects:
        dirname = project["dir"]
        title = overrides.get(dirname, auto_title(dirname))
        screenshot = project["screenshot"]
        if screenshot:
            img = f'    <img src="{dirname}/{screenshot}" alt="{title}" loading="lazy">'
        else:
            img = f'    <img src="" alt="{title}" loading="lazy">'
        card = (
            f'  <a class="card" href="{dirname}/index.html">\n'
            f'{img}\n'
            f'    <div class="label">{title}</div>\n'
            f'  </a>'
        )
        cards.append(card)
    return (
        "<!-- BEGIN GALLERY -->\n"
        '<div class="grid">\n'
        + "\n".join(cards)
        + "\n</div>\n"
        "<!-- END GALLERY -->"
    )


BEGIN_MARKER = "<!-- BEGIN GALLERY -->"
END_MARKER = "<!-- END GALLERY -->"


def rebuild_index(grid_html):
    """Replace the section between gallery markers in index.html."""
    with open(INDEX_PATH) as f:
        content = f.read()

    begin = content.find(BEGIN_MARKER)
    end = content.find(END_MARKER)

    if begin == -1 or end == -1:
        print("ERROR: Could not find gallery markers in index.html")
        print(f"  {BEGIN_MARKER} found: {begin != -1}")
        print(f"  {END_MARKER} found: {end != -1}")
        raise SystemExit(1)

    new_content = content[:begin] + grid_html + content[end + len(END_MARKER):]

    with open(INDEX_PATH, "w") as f:
        f.write(new_content)


CANONICAL_RE = re.compile(r'<link\s+rel="canonical"\s+href="([^"]*)"\s*/?>', re.IGNORECASE)
TITLE_RE = re.compile(r"^([ \t]*)<title[^>]*>.*?</title>[^\n]*\n", re.IGNORECASE | re.MULTILINE | re.DOTALL)


def page_url(relpath):
    """The public address of a served file: a folder's index.html is served at the folder itself."""
    relpath = relpath.replace(os.sep, "/")
    if relpath == "index.html":
        return SITE_URL
    if relpath.endswith("/index.html"):
        return SITE_URL + relpath[: -len("index.html")]
    return SITE_URL + relpath


def ensure_canonical(path, relpath):
    """Give a page an absolute <link rel="canonical">. A page that already has one keeps where it points
    (the stubs of renamed projects point at the new folder), but a relative address is made absolute.
    Returns True if the file changed."""
    with open(path, encoding="utf-8") as f:
        content = f.read()
    own = page_url(relpath)
    match = CANONICAL_RE.search(content)
    if match:
        target = urljoin(own, match.group(1))
        new_tag = f'<link rel="canonical" href="{target}">'
        new_content = content[: match.start()] + new_tag + content[match.end():]
    else:
        title = TITLE_RE.search(content)
        if not title:
            print(f"WARNING: no <title> line in {relpath}, canonical link not added")
            return False
        tag = f'{title.group(1)}<link rel="canonical" href="{own}">\n'
        new_content = content[: title.end()] + tag + content[title.end():]
    if new_content == content:
        return False
    with open(path, "w", encoding="utf-8") as f:
        f.write(new_content)
    return True


NOINDEX_RE = re.compile(r'<meta\s+name="robots"\s+content="[^"]*noindex', re.IGNORECASE)


def ensure_all_canonicals():
    """Walk every served .html page and make sure it has an absolute canonical link.
    Returns the pages that changed, and the addresses that belong in the sitemap: pages whose canonical
    link is their own address and that are not marked noindex (so not the stubs of renamed projects,
    nor riemann-stab/dev/template.html, whose canonical is the page built from it)."""
    changed = []
    sitemap_urls = []
    for root, dirs, files in os.walk(SCRIPT_DIR):
        rel_root = os.path.relpath(root, SCRIPT_DIR)
        dirs[:] = sorted(d for d in dirs if not d.startswith(("_", ".")) and d not in SKIP_DIRS)
        for name in sorted(files):
            if not name.endswith(".html"):
                continue
            relpath = name if rel_root == "." else os.path.join(rel_root, name)
            path = os.path.join(root, name)
            if ensure_canonical(path, relpath):
                changed.append(relpath)
            with open(path, encoding="utf-8") as f:
                content = f.read()
            match = CANONICAL_RE.search(content)
            if match and match.group(1) == page_url(relpath) and not NOINDEX_RE.search(content):
                sitemap_urls.append(match.group(1))
    return changed, sorted(sitemap_urls)


def write_sitemap(urls):
    """Write sitemap.xml at the site root, one <url> per canonical page. No <lastmod>: it would go stale
    whenever a page is committed without rerunning this script, and a wrong date is worse than none."""
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    lines += [f"  <url><loc>{url}</loc></url>" for url in urls]
    lines.append("</urlset>")
    with open(SITEMAP_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def main():
    overrides = load_title_overrides()
    projects = find_projects()

    print(f"Found {len(projects)} projects:")
    for p in projects:
        title = overrides.get(p["dir"], auto_title(p["dir"]))
        marker = " (override)" if p["dir"] in overrides else ""
        screenshot_status = p["screenshot"] or "NO SCREENSHOT"
        print(f"  {p['dir']:40s} -> {title}{marker}  [{screenshot_status}]")

    grid_html = build_grid_html(projects, overrides)
    rebuild_index(grid_html)
    print(f"\nRebuilt index.html with {len(projects)} gallery entries.")

    changed, sitemap_urls = ensure_all_canonicals()
    print(f"Canonical links added or fixed in {len(changed)} pages.")
    for relpath in changed:
        print(f"  {relpath}")
    write_sitemap(sitemap_urls)
    print(f"Wrote sitemap.xml with {len(sitemap_urls)} pages.")


if __name__ == "__main__":
    main()
