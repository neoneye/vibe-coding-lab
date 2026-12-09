#!/usr/bin/env python3
"""Rebuild the gallery grid in index.html from project subdirectories."""

import os
import re
import glob as globmod
import hashlib
import html
import struct
from urllib.parse import urljoin

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
INDEX_PATH = os.path.join(SCRIPT_DIR, "index.html")
SITEMAP_PATH = os.path.join(SCRIPT_DIR, "sitemap.xml")
YAML_PATH = os.path.join(SCRIPT_DIR, "gallery.yaml")
TAGS_PATH = os.path.join(SCRIPT_DIR, "gallery-tags.yaml")
# Where GitHub Pages serves this repo. Every page names its address here as <link rel="canonical">, so that
# foo/ and foo/index.html count as one page for search engines and link previews.
SITE_URL = "https://neoneye.github.io/vibe-coding-lab/"
# folders that are not served (see exclude in _config.yml) or are build output
SITE_NAME = "Vibe Coding Lab"
SKIP_DIRS = {"docs", "vendor", "node_modules", "target", "venv", ".venv", "__pycache__"}
# 404.html is what GitHub Pages serves for every address that does not exist. It has no address of its own, so it gets
# no canonical link and stays out of the sitemap.
SKIP_PAGES = {"404.html"}

# Words that should stay uppercase
UPPERCASE_WORDS = {"2d", "3d", "fft", "dag", "oeis", "ai", "api", "css", "html", "js", "ui", "ux"}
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


def load_tags():
    """Read gallery-tags.yaml: the pinned folders, the tags in button order (id -> label), each folder's tag ids
    and the teasers shown on pinned cards."""
    pinned, labels, tags, teasers = [], {}, {}, {}
    if not os.path.exists(TAGS_PATH):
        return pinned, labels, tags, teasers
    with open(TAGS_PATH, encoding="utf-8") as f:
        for number, line in enumerate(f, 1):
            line = line.strip()
            if not line or line.startswith("#") or ":" not in line:
                continue
            key, value = (part.strip() for part in line.split(":", 1))
            items = [v.strip() for v in value.split(",") if v.strip()]
            if key == "pinned":
                pinned = items
            elif key.startswith("tag "):
                labels[key[4:].strip()] = value
            elif key.startswith("teaser "):
                teasers[key[7:].strip()] = value
            else:
                tags[key] = items
    return pinned, labels, tags, teasers


def check_tags(projects, pinned, labels, tags):
    """Warn about anything in gallery-tags.yaml that does not match the folders, so nothing drops out unnoticed."""
    dirs = {p["dir"] for p in projects}
    for p in projects:
        if not tags.get(p["dir"]):
            print(f"WARNING: {p['dir']} has no tags in gallery-tags.yaml")
    for dirname, ids in tags.items():
        if dirname not in dirs:
            print(f"WARNING: gallery-tags.yaml has tags for {dirname}, which is not a project folder")
        for tag in ids:
            if tag not in labels:
                print(f"WARNING: gallery-tags.yaml: {dirname} has unknown tag '{tag}'")
    for dirname in pinned:
        if dirname not in dirs:
            print(f"WARNING: gallery-tags.yaml pins {dirname}, which is not a project folder")


def read_description(dirname):
    """The project's <meta name="description">, unescaped, or ''."""
    with open(os.path.join(SCRIPT_DIR, dirname, "index.html"), encoding="utf-8") as f:
        match = DESCRIPTION_RE.search(f.read())
    return html.unescape(match.group(1)) if match else ""


def card_html(project, title, ids, labels, pinned=False, teaser=None):
    dirname, screenshot = project["dir"], project["screenshot"]
    esc = html.escape(title, quote=True)
    src = f"{dirname}/{screenshot}" if screenshot else ""
    tag_text = " · ".join(html.escape(labels[t]) for t in ids if t in labels)
    lines = [
        f'  <a class="card" href="{dirname}/" data-tags="{" ".join(ids)}">',
        f'    <img src="{src}" alt="{esc}" loading="{"eager" if pinned else "lazy"}">',
        f'    <div class="label">{esc}</div>',
    ]
    if pinned:
        description = teaser or read_description(dirname)
        if description:
            lines.append(f'    <p class="about">{html.escape(description)}</p>')
    if tag_text:
        lines.append(f'    <div class="tags">{tag_text}</div>')
    lines.append("  </a>")
    return "\n".join(lines)


def build_grid_html(projects, overrides, pinned=(), labels=None, tags=None, teasers=None):
    """Build the HTML for the gallery: the pinned projects, a row of tag filters and the grid of every project.
    The filters work by the data-tags on each card (script in index.html); without script every card shows."""
    labels, tags, teasers = labels or {}, tags or {}, teasers or {}
    by_dir = {p["dir"]: p for p in projects}
    title_of = lambda d: overrides.get(d, auto_title(d))
    pinned_cards = [card_html(by_dir[d], title_of(d), tags.get(d, []), labels, pinned=True, teaser=teasers.get(d)) for d in pinned if d in by_dir]
    cards = [card_html(p, title_of(p["dir"]), tags.get(p["dir"], []), labels) for p in projects]
    counts = {t: sum(1 for p in projects if t in tags.get(p["dir"], [])) for t in labels}
    buttons = [f'  <button type="button" data-tag="" aria-pressed="true">All <span>{len(projects)}</span></button>']
    buttons += [f'  <button type="button" data-tag="{t}" aria-pressed="false">{html.escape(label)} <span>{counts[t]}</span></button>'
                for t, label in labels.items() if counts[t]]
    parts = ["<!-- BEGIN GALLERY -->"]
    if pinned_cards:
        parts += ['<section class="pinned" aria-label="Pinned">', '<h2>Pinned</h2>', '<div class="grid pinned-grid">',
                  *pinned_cards, "</div>", "</section>"]
    if labels:
        parts += ['<nav class="filters" aria-label="Filter by tag">', *buttons, "</nav>"]
    parts += ['<div class="grid" id="all">', *cards, "</div>", "<!-- END GALLERY -->"]
    return "\n".join(parts)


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


# A page that sends the visitor on at once (the stub left where a renamed project used to be) or that asks not to be
# indexed. The stubs carry no noindex: a search engine reads the instant refresh as a redirect to the new address,
# and a noindex would tell it to drop the old address instead of following it.
NOINDEX_RE = re.compile(r'<meta\s+name="robots"\s+content="[^"]*noindex|<meta\s+http-equiv="refresh"', re.IGNORECASE)


PREVIEW_BEGIN = "<!-- link preview (generated by build_gallery.py) -->"
PREVIEW_END = "<!-- /link preview -->"
PREVIEW_RE = re.compile(r"[ \t]*" + re.escape(PREVIEW_BEGIN) + r".*?" + re.escape(PREVIEW_END) + r"[^\n]*\n", re.DOTALL)
TITLE_TEXT_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.IGNORECASE | re.DOTALL)
DESCRIPTION_RE = re.compile(r'<meta\s+name="description"\s+content="([^"]*)"', re.IGNORECASE)


def image_size(path):
    """(width, height) of a PNG, GIF or JPEG file, or None."""
    with open(path, "rb") as f:
        data = f.read()
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", data[16:24])
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return struct.unpack("<HH", data[6:10])
    if data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7 or marker == 0xFF:
                i += 1 if marker == 0xFF else 2
                continue
            length = struct.unpack(">H", data[i + 2:i + 4])[0]
            if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):  # start of frame
                height, width = struct.unpack(">HH", data[i + 5:i + 9])
                return width, height
            i += 2 + length
    return None


def find_screenshot(folder):
    """The folder's screenshot1.* picture, the same one the gallery card shows."""
    for s in sorted(globmod.glob(os.path.join(folder, "screenshot1.*"))):
        if s.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".gif")):
            return s
    return None


def preview_block(content, canonical, indent):
    """Open Graph and Twitter tags, so a link pasted into a chat or a post shows the page's screenshot.
    The picture is the screenshot1.* in the folder of the page the canonical link names; its URL carries
    a hash of the file, so a retaken screenshot is fetched afresh instead of from a preview cache."""
    rel = canonical[len(SITE_URL):] if canonical.startswith(SITE_URL) else None
    if rel is None:
        return None
    folder = os.path.join(SCRIPT_DIR, os.path.dirname(rel) if not rel.endswith("/") else rel)
    title_match = TITLE_TEXT_RE.search(content)
    title = html.unescape(re.sub(r"\s+", " ", title_match.group(1)).strip()) if title_match else SITE_NAME
    tags = [
        ("property", "og:type", "website"),
        ("property", "og:site_name", SITE_NAME),
        ("property", "og:title", title),
        ("property", "og:url", canonical),
    ]
    description = DESCRIPTION_RE.search(content)
    if description:
        tags.append(("property", "og:description", html.unescape(description.group(1))))
    screenshot = find_screenshot(folder)
    if screenshot:
        with open(screenshot, "rb") as f:
            digest = hashlib.sha1(f.read()).hexdigest()[:8]
        image_rel = os.path.relpath(screenshot, SCRIPT_DIR).replace(os.sep, "/")
        tags.append(("property", "og:image", f"{SITE_URL}{image_rel}?v={digest}"))
        size = image_size(screenshot)
        if size:
            tags.append(("property", "og:image:width", str(size[0])))
            tags.append(("property", "og:image:height", str(size[1])))
        tags.append(("property", "og:image:alt", f"Screenshot of {title}"))
        tags.append(("name", "twitter:card", "summary_large_image"))
    else:
        tags.append(("name", "twitter:card", "summary"))
    lines = [indent + PREVIEW_BEGIN]
    lines += [f'{indent}<meta {attr}="{key}" content="{html.escape(value, quote=True)}">' for attr, key, value in tags]
    lines.append(indent + PREVIEW_END)
    return "\n".join(lines) + "\n"


def ensure_preview(path):
    """Write (or rewrite) the link-preview block right after the canonical link. Pages that redirect
    (the stubs of renamed projects) or are marked noindex get none. Returns True if the file changed."""
    with open(path, encoding="utf-8") as f:
        content = f.read()
    stripped = PREVIEW_RE.sub("", content)
    match = CANONICAL_RE.search(stripped)
    block = None
    if match and not NOINDEX_RE.search(stripped):
        line_start = stripped.rfind("\n", 0, match.start()) + 1
        indent = re.match(r"[ \t]*", stripped[line_start:]).group(0)
        block = preview_block(stripped, match.group(1), indent)
    if block:
        line_end = stripped.find("\n", match.end()) + 1
        new_content = stripped[:line_end] + block + stripped[line_end:]
    else:
        new_content = stripped
    if new_content == content:
        return False
    with open(path, "w", encoding="utf-8") as f:
        f.write(new_content)
    return True


FOLDER_MARK = "/* folder address (generated by build_gallery.py) */"
FOLDER_RE = re.compile(r"[ \t]*<script>" + re.escape(FOLDER_MARK) + r".*?</script>[^\n]*\n")
# GitHub Pages cannot send a redirect, so a page opened as foo/index.html rewrites its address to foo/, the address its
# canonical link names, without reloading. Only over http(s): opened from disk the file name is part of the path.
FOLDER_SCRIPT = ("<script>" + FOLDER_MARK + "if (/^https?:$/.test(location.protocol) && /\\/index\\.html$/.test(location.pathname)) "
                 "try { history.replaceState(history.state, '', location.pathname.slice(0, -10) + location.search + location.hash); } "
                 "catch (e) { /* an opaque origin */ }</script>")


def ensure_folder_address(path, relpath):
    """Give a folder's index.html, whose canonical link is the folder itself, the FOLDER_SCRIPT right after that link.
    Other pages (the stubs of renamed projects, templates, extra pages) get none. Returns True if the file changed."""
    with open(path, encoding="utf-8") as f:
        content = f.read()
    stripped = FOLDER_RE.sub("", content)
    match = CANONICAL_RE.search(stripped)
    new_content = stripped
    if (match and os.path.basename(relpath) == "index.html" and match.group(1) == page_url(relpath)
            and not NOINDEX_RE.search(stripped)):
        line_start = stripped.rfind("\n", 0, match.start()) + 1
        indent = re.match(r"[ \t]*", stripped[line_start:]).group(0)
        line_end = stripped.find("\n", match.end()) + 1
        preview = PREVIEW_RE.match(stripped, line_end)   # after the link-preview block, so neither keeps moving the other
        if preview:
            line_end = preview.end()
        new_content = stripped[:line_end] + indent + FOLDER_SCRIPT + "\n" + stripped[line_end:]
    if new_content == content:
        return False
    with open(path, "w", encoding="utf-8") as f:
        f.write(new_content)
    return True


def ensure_all_canonicals():
    """Walk every served .html page and make sure it has an absolute canonical link.
    Returns the pages that changed, the addresses that belong in the sitemap, and which of those
    pages have no description. Sitemap addresses are pages whose canonical
    link is their own address and that neither redirect nor are marked noindex (so not the stubs of renamed projects,
    nor riemann-stab/dev/template.html, whose canonical is the page built from it)."""
    changed = []
    sitemap_urls = []
    no_description = []  # listed pages without <meta name="description">, the text under a search result
    for root, dirs, files in os.walk(SCRIPT_DIR):
        rel_root = os.path.relpath(root, SCRIPT_DIR)
        dirs[:] = sorted(d for d in dirs if not d.startswith(("_", ".")) and d not in SKIP_DIRS)
        for name in sorted(files):
            if not name.endswith(".html"):
                continue
            relpath = name if rel_root == "." else os.path.join(rel_root, name)
            if relpath in SKIP_PAGES:
                continue
            path = os.path.join(root, name)
            canonical_changed = ensure_canonical(path, relpath)
            preview_changed = ensure_preview(path)
            folder_changed = ensure_folder_address(path, relpath)
            if canonical_changed or preview_changed or folder_changed:
                changed.append(relpath)
            with open(path, encoding="utf-8") as f:
                content = f.read()
            match = CANONICAL_RE.search(content)
            if match and match.group(1) == page_url(relpath) and not NOINDEX_RE.search(content):
                sitemap_urls.append(match.group(1))
                if not DESCRIPTION_RE.search(content):
                    no_description.append(relpath)
    return changed, sorted(sitemap_urls), no_description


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

    pinned, labels, tags, teasers = load_tags()
    check_tags(projects, pinned, labels, tags)
    grid_html = build_grid_html(projects, overrides, pinned, labels, tags, teasers)
    rebuild_index(grid_html)
    print(f"\nRebuilt index.html with {len(projects)} gallery entries.")

    changed, sitemap_urls, no_description = ensure_all_canonicals()
    print(f"Canonical links, link-preview tags and folder-address scripts added or updated in {len(changed)} pages.")
    for relpath in changed:
        print(f"  {relpath}")
    for relpath in no_description:
        print(f"WARNING: {relpath} has no <meta name=\"description\" content=\"...\"> (one or two sentences, at most ~160 characters)")
    write_sitemap(sitemap_urls)
    print(f"Wrote sitemap.xml with {len(sitemap_urls)} pages.")


if __name__ == "__main__":
    main()
