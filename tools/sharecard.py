#!/usr/bin/env python3
"""The link cards (Tooling 197): what a shared link to the site shows, 1200x630, in the Book look.

Each card is tools/share-card/card.html, drawn from the site's own stylesheet, plates, fonts and mark, opened through a
local server in headless Chrome or Edge and saved as a JPEG under img/share/. The file is named after what went into it
(`<slug>-<hash>.jpg`): change a card's words or picture and it gets a new name, so chat apps and social sites, which
keep a preview by its image's address, fetch the new one. A card whose inputs have not changed is not redrawn; of the
stylesheet, only the rules and colours a card draws with are its inputs, so a rule for another page renames nothing.

Used by tools/make-characters.py (the character pages and /game/) and tools/make-share-cards.py (the front
page, the other pages and every devlog post). Set CHROME to the browser's path if it is not found.
"""
import functools
import hashlib
import http.server
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from html import escape
from pathlib import Path

from PIL import Image
from PIL.PngImagePlugin import PngInfo

from game_name import FULL, GAME, TITLE_MARK

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://projecttrinity.dev"
OUT = ROOT / "img" / "share"
TEMPLATE = ROOT / "tools" / "share-card" / "card.html"
W, H = 1200, 630


def _browser():
    for p in (os.environ.get("CHROME"),
              r"C:\Program Files\Google\Chrome\Application\chrome.exe",
              r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              shutil.which("google-chrome"), shutil.which("chromium"), shutil.which("chrome")):
        if p and Path(p).exists():
            return p
    raise SystemExit("No Chrome or Edge found: set CHROME to its path.")


def _files(spec):
    """The pictures a card draws on, so a changed picture renames the card."""
    found = set(re.findall(r'/img/[\w./-]+\.(?:webp|svg|jpg|png)', TEMPLATE.read_text(encoding="utf-8")))
    for v in json.dumps(spec).split('"'):
        if v.startswith("/img/"):
            found.add(v)
    for pid in spec.get("faces", []) + [p[0] for p in spec.get("heroes", []) + spec.get("bosses", [])]:
        found.add(f"/img/party/{pid}.webp")
    return sorted(found)


def _bytes(path):
    """A file's bytes, text with LF line endings, so a checkout's CRLF conversion never renames a card."""
    data = path.read_bytes()
    return data.replace(b"\r\n", b"\n") if path.suffix in (".html", ".css", ".svg") else data


def _rules(css):
    """The stylesheet's rules in order, as (what stands before the brace, what is inside it)."""
    at = 0
    while (start := css.find("{", at)) >= 0:
        depth, end = 1, start + 1
        while depth:
            depth += {"{": 1, "}": -1}.get(css[end], 0)
            end += 1
        yield css[at:start].strip(), css[start + 1:end - 1].strip()
        at = end


def _used(css, words):
    """The rules of css that can reach a page made only of these words (its tags, classes, ids and attributes)."""
    kept = []
    for head, body in _rules(css):
        if head.startswith(("@media", "@supports")):
            body = _used(body, words)
        elif not head.startswith("@"):
            head = ",".join(one.strip() for one in head.split(",")
                            if set(re.findall(r"[A-Za-z][\w-]*", re.sub(r"=\"[^\"]*\"|::?[\w-]+", " ", one))) <= words)
        if head and body:
            kept.append(f"{head}{{{body}}}")
    return "\n".join(kept)


def _style(spec):
    """What of css/site.css this card draws with: the rules its page can match, and of the colours and sizes the ones named."""
    page = TEMPLATE.read_text(encoding="utf-8")
    css = re.sub(r"/\*.*?\*/", "", _bytes(ROOT / "css" / "site.css").decode("utf-8"), flags=re.S)
    css = _used(css, set(re.findall(r"[A-Za-z][\w-]*", page)))
    declared = re.compile(r"(--[\w-]+)\s*:\s*([^;{}]*);?")
    values = {}
    for name, value in declared.findall(css):
        values.setdefault(name, []).append(value)
    named = set(re.findall(r"--[\w-]+", page + declared.sub("", css))) | {"--" + w for w in re.findall(r"[\w-]+", json.dumps(spec))}
    reach = list(named)
    while reach:  # a colour can be made of another
        for value in values.get(reach.pop(), []):
            new = set(re.findall(r"--[\w-]+", value)) - named
            named |= new
            reach += new
    return re.sub(r"\s+", "", declared.sub(lambda m: m.group(0) if m.group(1) in named else "", css))


def _hash(spec):
    h = hashlib.sha256(_bytes(TEMPLATE))
    h.update(_style(spec).encode())
    h.update(json.dumps(spec, sort_keys=True).encode())
    for f in _files(spec):
        h.update(_bytes(ROOT / f.lstrip("/")))
    return h.hexdigest()[:10]


class _Server:
    def __enter__(self):
        handler = functools.partial(_Quiet, directory=str(ROOT))
        self.httpd = _Many(("127.0.0.1", 0), handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        return self

    def __exit__(self, *a):
        self.httpd.shutdown()


class _Many(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # several browsers ask at once; the default of 5 turns some away, and a picture goes missing


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


# What every drawing says of the game: its name, and its title mark while that is drawn for this name. Each picture also
# keeps the name inside its file (a JPEG or PNG comment), which is how game_name.py --check knows what it says.
NAMED = {"game": GAME, "full": FULL, "mark": TITLE_MARK}


def _shoot(browser, url, png, w=W, h=H):
    for _ in range(3):  # a busy machine can make Chrome leave without a picture and without an error
        _shoot_once(browser, url, png, w, h)
        if Path(png).exists():
            return
    raise SystemExit(f"{browser} drew nothing, three times over: {url[:120]}")


def _shoot_once(browser, url, png, w, h):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        subprocess.run([browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                        f"--user-data-dir={profile}", f"--window-size={w},{h}", "--virtual-time-budget=10000",
                        f"--screenshot={png}", url], check=True, capture_output=True, timeout=120)


def draw(template, spec, dest, w, h):
    """Draws one page of tools/share-card/ (template, a file name there) at w x h into dest (PNG or JPEG by suffix)."""
    with _Server() as srv, tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "shot.png"
        q = urllib.parse.quote(json.dumps({**NAMED, **spec}))
        _shoot(_browser(), f"{srv.base}/tools/share-card/{template}?c={q}", png, w, h)
        img = Image.open(png).convert("RGB").crop((0, 0, w, h))
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.suffix == ".png":
            said = PngInfo()
            said.add_text("comment", GAME)
            img.save(dest, "PNG", optimize=True, pnginfo=said)
        else:
            img.save(dest, "JPEG", quality=90, optimize=True, progressive=True, comment=GAME)
    print("drew", dest.as_posix())


def render(cards):
    """cards: {slug: spec}. Draws each card that is new or changed; returns {slug: absolute image URL}."""
    OUT.mkdir(parents=True, exist_ok=True)
    cards = {slug: {**NAMED, **spec} for slug, spec in cards.items()}
    urls, todo = {}, []
    for slug, spec in cards.items():
        name = f"{slug}-{_hash(spec)}.jpg"
        urls[slug] = f"{SITE}/img/share/{name}"
        for old in OUT.glob(f"{slug}-*.jpg"):
            if old.name != name and re.fullmatch(rf"{re.escape(slug)}-[0-9a-f]{{10}}\.jpg", old.name):
                old.unlink()
        if not (OUT / name).exists():
            todo.append((slug, spec, OUT / name))
    if todo:
        browser = _browser()
        with _Server() as srv, tempfile.TemporaryDirectory() as tmp:
            def one(item):
                slug, spec, dest = item
                png = Path(tmp) / f"{slug}.png"
                q = urllib.parse.quote(json.dumps(spec))
                _shoot(browser, f"{srv.base}/tools/share-card/card.html?c={q}", png)
                img = Image.open(png).convert("RGB")
                if img.size != (W, H):
                    img = img.crop((0, 0, W, H))
                buf = io.BytesIO()
                img.save(buf, "JPEG", quality=86, optimize=True, progressive=True, comment=GAME)
                dest.write_bytes(buf.getvalue())
                print("drew", dest.as_posix())

            with ThreadPoolExecutor(4) as four:  # four browsers at once: a change of name redraws every card
                list(four.map(one, todo))
    return urls


def tags(url, alt, indent="  "):
    """The link card's image tags, for og: and for X (twitter:), with its size and alt text."""
    a = escape(alt, quote=True)
    return "\n".join(indent + t for t in (
        f'<meta property="og:image" content="{url}">',
        f'<meta property="og:image:width" content="{W}">',
        f'<meta property="og:image:height" content="{H}">',
        f'<meta property="og:image:alt" content="{a}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:image" content="{url}">',
        f'<meta name="twitter:image:alt" content="{a}">',
    ))


_OLD = re.compile(r'^[ \t]*<meta (?:property="og:image[^"]*"|name="twitter:(?:card|image[^"]*)")[^>]*>\r?\n', re.M)


def apply(page, url, alt):
    """Writes a hand-made page's link-card image tags (after its og:url), replacing whatever it had."""
    path = ROOT / page
    raw = path.read_bytes().decode("utf-8")
    nl = "\r\n" if "\r\n" in raw else "\n"
    html = raw.replace("\r\n", "\n")
    old = re.search(r'<meta property="og:image" content="([^"]+)"', html)
    if old:  # the structured data names the same picture
        html = html.replace(old.group(1), url)
    html = _OLD.sub("", html)
    m = re.search(r'^([ \t]*)<meta property="og:url"[^>]*>\r?\n', html, re.M)
    if not m:
        raise SystemExit(f"{page}: no og:url to put the card after")
    html = html[:m.end()] + tags(url, alt, m.group(1)) + "\n" + html[m.end():]
    path.write_bytes(html.replace("\n", nl).encode("utf-8"))
