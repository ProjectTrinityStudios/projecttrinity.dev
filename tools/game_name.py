#!/usr/bin/env python3
"""The game's name, kept in one place: the first of `names` in tools/game.json.

    python tools/game_name.py            write the name everywhere the site says it, redraw what it is drawn in, check
    python tools/game_name.py --check    change nothing; list every place an old name is left, and exit 1 if there is one

Writing puts the name into every page, mail, script and note, sets the front page's title (the title mark while it is
drawn for this name, type otherwise), writes the pages and pictures that answer at old addresses, then runs the site's
other tools (character pages, link cards, banner, sitemap, stamps). Run it again and nothing changes.

A devlog post's own text (from its post-body to the end of the article) is the past: it keeps the name it was written
with, and its first use of an old name is followed by "(the game is now called ...)", which this writes and keeps true.
Everything round that text, the title, the link preview and the page data included, says the name of today.
"""
import json
import re
import shutil
import subprocess
import sys
from html import escape, unescape
from pathlib import Path
from urllib.parse import urljoin

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://projecttrinity.dev"
CONFIG = json.loads((ROOT / "tools" / "game.json").read_text(encoding="utf-8"))
NAMES = CONFIG["names"]
GAME = NAMES[0]
FORMER = [n for n in dict.fromkeys(NAMES) if n != GAME]  # going back to an earlier name is a change like any other
FULL = f"Project Trinity: {GAME}"
MOVED = CONFIG["moved"]
KEEPS = CONFIG["keeps_an_old_name"]
MARK_FILE = CONFIG["title_mark"]["file"]
TITLE_MARK = MARK_FILE if CONFIG["title_mark"]["name"] == GAME else None

NOT_SERVED = ("worker/", "tools/", "email/", "drafts/")
BODY = re.compile(r'<div class="post-body">.*?</article>', re.S)
NOTE = re.compile(r' <span class="name-now">[^<]*</span>')
HERO = re.compile(r"(<!--game-title-->).*?(<!--/game-title-->)", re.S)


def loose(name):
    """The name however it is written: any case, and split, hyphened or underscored anywhere."""
    return r"[\s_-]*".join(re.escape(c) for c in name if not c.isspace())


# Every name, longest first, so that a name inside another one (today's inside an old one, or the other way) is read whole.
ANY = re.compile("|".join(f"({loose(n)})" for n in sorted([GAME, *FORMER], key=len, reverse=True)), re.I)
IS_OLD = [n != GAME for n in sorted([GAME, *FORMER], key=len, reverse=True)]
PLAIN = re.compile("|".join(re.escape(n) for n in sorted([GAME, *FORMER], key=len, reverse=True)))
SHOUTED = re.compile("|".join(re.escape(n.upper()) for n in sorted([GAME, *FORMER], key=len, reverse=True)))


def old_names(text):
    """Every old name in a text, as matches."""
    return [m for m in ANY.finditer(text) if IS_OLD[m.lastindex - 1]]


def text_of(path):
    """A file's text, or None for a picture, film or font."""
    try:
        text = (ROOT / path).read_bytes().decode("utf-8")
    except UnicodeDecodeError:
        return None
    return None if "\0" in text else text


def files():
    """Every file of the site that is in Git or about to be, as /-separated paths."""
    out = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=ROOT, capture_output=True, check=True)
    return sorted(p for p in out.stdout.decode("utf-8").split("\0") if p and (ROOT / p).is_file())


def is_post(path):
    return re.fullmatch(r"devlog/[^/]+/index\.html", path) is not None


def old_file(address):
    """The file an old address is served from."""
    return address.lstrip("/") + ("index.html" if address.endswith("/") else "")


# ---- writing --------------------------------------------------------------------------------------------------------

def rename(text):
    for old in sorted(MOVED, key=len, reverse=True):
        text = text.replace(old, MOVED[old])
    return SHOUTED.sub(GAME.upper(), PLAIN.sub(GAME, text))


def past(body):
    """A post's own text: links go to today's addresses, the words stay, the first old name says what it is called now."""
    for old in sorted(MOVED, key=len, reverse=True):
        body = body.replace(f'"{old}', f'"{MOVED[old]}')
    body = NOTE.sub("", body)
    for part in re.finditer(r"(?<=>)[^<>]+(?=<)", body):
        found = old_names(part.group(0))
        if found:
            at = part.start() + found[0].end()
            return body[:at] + f' <span class="name-now">(the game is now called {escape(GAME)})</span>' + body[at:]
    return body


def written(path, text):
    """What this file should say."""
    if is_post(path):
        m = BODY.search(text)
        if not m:
            raise SystemExit(f"{path}: no post-body to keep as it was written")
        return rename(text[:m.start()]) + past(m.group(0)) + rename(text[m.end():])
    return rename(text)


def hero(html):
    if TITLE_MARK:
        svg = (ROOT / TITLE_MARK.lstrip("/")).read_text(encoding="utf-8")
        w, h = re.search(r'<svg[^>]* width="(\d+)" height="(\d+)"', svg).groups()
        inside = (f'<h1 id="game-title" class="game-title game-title-mark"><a href="/game/">'
                  f'<img src="{TITLE_MARK}" width="{w}" height="{h}" alt="{escape(FULL)}"></a></h1>')
    else:
        inside = ('<h1 id="game-title" class="game-title">'
                  '<span class="t-studio title-mark title-star">Project Trinity</span> '
                  f'<span class="t-game"><a href="/game/">{escape(GAME)}</a></span></h1>')
    html, n = HERO.subn(lambda m: f"{m.group(1)}{inside}{m.group(2)}", html)
    if n != 1:
        raise SystemExit("index.html: the game-title markers are gone, so the title cannot be set")
    return html


def forward(address, target):
    """The page at an old address: sends the reader on at once, with the part of the page they asked for, and gives a
    shared link the new page's own preview."""
    html = (ROOT / old_file(target)).read_text(encoding="utf-8")
    title = re.search(r"<title>[^<]*</title>", html).group(0)
    keep = "\n".join("  " + t for t in re.findall(r'<meta (?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>', html))
    name = re.search(r'property="og:title" content="([^"]*)"', html).group(1)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <!-- Written by tools/game_name.py: an old address, kept so that links to it still work. -->
  <script>location.replace("{target}" + location.search + location.hash)</script>
  <meta http-equiv="refresh" content="0; url={target}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  {title}
  <link rel="canonical" href="{SITE}{target}">
{keep}
</head>
<body>
  <h1>This page has moved</h1>
  <p><a href="{target}">{name}</a></p>
</body>
</html>
"""


def old_addresses():
    for old, new in MOVED.items():
        dest = ROOT / old_file(old)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if old.endswith("/"):
            dest.write_text(forward(old, new), encoding="utf-8", newline="\n")
        else:
            shutil.copyfile(ROOT / new.lstrip("/"), dest)


def write():
    for path in files():
        if path in KEEPS or f"/{path}" == MARK_FILE:
            continue
        if path in {old_file(o) for o in MOVED}:
            continue
        raw = text_of(path)
        if raw is None:
            continue
        new = written(path, raw)
        if path == "index.html":
            new = hero(new)
        if new != raw:
            (ROOT / path).write_bytes(new.encode("utf-8"))
            print("wrote", path)
    for tool in ("make-characters.py", "make-share-cards.py", "make-banner.py"):
        run(tool)
    old_addresses()
    run("stamp-assets.py")
    run("make-sitemap.py")


def run(tool):
    if subprocess.run([sys.executable, str(ROOT / "tools" / tool)], cwd=ROOT).returncode:
        raise SystemExit(f"tools/{tool} stopped: fix what it says and run this again")


# ---- checking -------------------------------------------------------------------------------------------------------

def line_of(text, at):
    return text.count("\n", 0, at) + 1


def check():
    """Every place that is wrong, one line each."""
    bad, listed = [], files()
    old_files = {old_file(o): o for o in MOVED}
    for path in listed:
        full = ROOT / path
        if old_names(path) and path not in old_files:
            bad.append(f"{path}: an old name in the file's own name")
        if path in KEEPS:
            continue
        if f"/{path}" == MARK_FILE and not TITLE_MARK:
            bad.append(f"{path}: lettered for {CONFIG['title_mark']['name']}; put the new title mark here and its name in tools/game.json, or delete it")
            continue
        text = text_of(path)
        if text is not None:
            spans = [m.span() for m in [BODY.search(text)] if m] if is_post(path) else []
            for m in old_names(text):
                if not any(a <= m.start() < b for a, b in spans):
                    bad.append(f"{path}:{line_of(text, m.start())}: {m.group(0)}")
            for a, b in spans:
                body = text[a:b]
                if past(body) != body:
                    bad.append(f"{path}: the post's own text does not say, at its first old name, that the game is now called {GAME}")
        elif full.suffix in (".jpg", ".png") and (path.startswith("img/share/") or path == "img/brand/youtube-banner.png"):
            said = drawn_name(full)
            if said != GAME:
                bad.append(f"{path}: drawn with the name {said or '(none kept in the file)'}")
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    if hero(index) != index:
        bad.append("index.html: the title is not the one tools/game.json asks for")
    for old, new in MOVED.items():
        at, to = ROOT / old_file(old), ROOT / old_file(new)
        if not at.is_file():
            bad.append(f"{old}: the old address answers nothing")
        elif not to.is_file():
            bad.append(f"{old}: it leads to {new}, which is not there")
        elif at.read_bytes().replace(b"\r\n", b"\n") != (forward(old, new).encode("utf-8") if old.endswith("/") else to.read_bytes().replace(b"\r\n", b"\n")):
            bad.append(f"{old}: it no longer matches {new}")
    return bad + dead_links(listed)


def drawn_name(path):
    """The name a drawn picture carries, kept in the file by tools/sharecard.py."""
    with Image.open(path) as img:
        said = img.info.get("comment", "")
    return said.decode("utf-8") if isinstance(said, bytes) else said


def dead_links(listed):
    """Links and pictures on the site's own pages that lead nowhere, a missing #part included."""
    have, bad, parts = set(listed), [], {}
    folders = {"/".join(p.split("/")[:n]) for p in listed for n in range(1, p.count("/") + 1)}
    for path in listed:  # an address of the site written in full, wherever it is: pages, mails, scripts, llms.txt
        for ref in re.findall(re.escape(SITE) + r"(/[^\s\"'`<>()\[\]{}\\,|*]*)", text_of(path) or ""):
            where = unescape(ref).partition("#")[0].partition("?")[0].rstrip(".;:")
            if old_file(where) not in have and where.strip("/") not in folders:
                bad.append(f"{path}: {SITE}{where} is not there")
    for path in listed:
        if not path.endswith(".html") or path.startswith(NOT_SERVED):
            continue
        text = (ROOT / path).read_text(encoding="utf-8")
        refs = re.findall(r'\b(?:href|src|poster)="([^"]+)"', text)
        for group in re.findall(r'\bsrcset="([^"]+)"', text):
            refs += [c.split()[0] for c in group.split(",")]
        for ref in map(unescape, refs):
            ref = ref.removeprefix(SITE) if ref.startswith(SITE + "/") else ref
            if re.match(r"[a-z][a-z0-9+.-]*:|//", ref, re.I):
                continue
            if not ref.startswith(("/", "#")):
                ref = urljoin("/" + path, ref)
            where, _, part = ref.partition("#")
            where = where.partition("?")[0]
            target = old_file(where) if where else path
            if target not in have:
                bad.append(f"{path}: {ref} is not there")
            elif part and target.endswith(".html"):
                if target not in parts:
                    parts[target] = set(re.findall(r'\bid="([^"]+)"', (ROOT / target).read_text(encoding="utf-8")))
                if part not in parts[target]:
                    bad.append(f"{path}: {ref}, no such part on that page")
    return bad


def main(argv):
    if argv not in ([], ["--check"]):
        raise SystemExit(__doc__)
    if not argv:
        write()
    bad = check()
    for b in bad:
        print(b)
    print(f"{FULL}: {len(bad)} thing(s) to fix" if bad else f"{FULL}: every page says it, and every old address answers.")
    if not argv:
        if not TITLE_MARK:
            print(f"The title is set in type: {MARK_FILE} is lettered for {CONFIG['title_mark']['name']}.")
        print("Not in this repository, so still to be done by hand:")
        for item in CONFIG["outside_this_repository"]:
            print("  " + item)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
