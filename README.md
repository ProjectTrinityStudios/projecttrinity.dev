# projecttrinity.dev

The website for Project Trinity: Scatterheart and the Project Trinity research behind it. Plain HTML, CSS and a little
JavaScript: no build step, no framework, no tracking, no cookies, no external scripts or fonts.

## Open it

From this folder:

```
python -m http.server 8176 --bind 127.0.0.1
```

then open http://127.0.0.1:8176/. Links are root-relative (`/css/site.css`), so open it through a server, not as a file.
Add `?theme=dark` or `?theme=light` to force a mode. A visitor's own Day or Night pick is kept in their browser
(`localStorage`, never a cookie) and holds across pages; until they pick, the site follows the system setting.

## What is here

| Path | What |
|---|---|
| `index.html` | The front page, a short scroll: the cinematic first screen (the B-roll over the Old Hunger still, the game's title mark, a taped strip under it saying heroes swap mid-fight, and the email list as the main call with Watch the gameplay beside it), the game in three lines and how it's made, the party, the bosses, the newest post and the Research teaser. Request a build is only in the header, with Join the list beside it (on a phone, both in the menu, which opens over the page without moving the header's first row). |
| `request/` | The Request a build form (the header's button comes here), with the email list's own sign-up beside it. |
| `robots.txt`, `sitemap.xml`, `llms.txt` | Search and AI search: every crawler welcome, the page list (written by `tools/make-sitemap.py`), and a plain account of the game and studio for AI readers (Tooling 187). |
| `video/skills/` | Silent skill loops (960x540, a few seconds), cut from films that already existed on his desk, with a poster each; only skills with a film have one (none for Reaver yet). |
| `video/` | A devlog clip (`healer-steps-out-s8-139.mp4`, side by side, and a `-stacked` copy, before above after, for phones; CSS shows one) and the first screen's silent B-roll loop (19.9 s; 1080p MP4 and WebM, a 720p MP4 for phones), cut from existing films. It plays muted, pauses off screen, and gives way to the still when motion is turned off. |
| `game/` | The heroes by role (Tank, Healer, DPS), each a sticker holding down a scroll that opens on a click (key skills, clips), and the heroes in construction (the rest of the planned ten, `PLANNED`) as question-mark stickers in their role, each a scroll that opens on who they are; the bosses, each walkthrough folded behind a click. Don Fortuna has no render yet, so her pictures are the game's own (`render=False`): her Book sticker, her fight card (`img/fights/fortuna-*.jpg`, the banner and link card) and her Boss Rush still (`img/fights/fortuna-party-*.jpg`, the walkthrough). One page per character, `game/<id>/` (every skill, the clips, the job in each fight; a boss's page is its fight). All of it is written by `tools/make-characters.py`: edit the words there and rerun it, never the pages. |
| `research/` | Three short sections: how the party plays, how the research is done, how the game is built, with the two charts. |
| `devlog/` | The index, newest first, the email sign-up at its foot; one folder per post (`devlog/<slug>/index.html`). The five monthly recaps (July to November 2026) carry the same words as the game repository's drafts, `docs/devlog/recaps/`: a fix to one is made to both. |
| `drafts/` | Not there while no post is withdrawn. Withdrawn posts and their assets, preserving their original relative paths for reposting. Excluded from GitHub Pages and the sitemap. Move the files back to their original paths, update the post date and slug if needed, and follow the devlog publishing steps when its build is out. |
| `email/` | The email list's mail (Tooling 192): Kit's HTML template in the Book look, the welcome email's words, and the sender steps (Kit's domain verification on Cloudflare DNS, DMARC, the hello@ forward). Not served (`_config.yml` excludes it); `python tools/preview-email.py` renders it for a look. |
| `contact/` | "Tell us how it went" (Site 9): the feedback and message form (the Worker's `/contact`). It asks what kind it is (a bug, an idea, thanks, something else), then a few optional run questions (did it run, what was played, how bad) and a field for the game's report code (`report_code`: plain text, one line, at most 1,000 characters; the game's Report a problem button puts it on the clipboard, UI 136). The build key mail points testers here. |
| `privacy/` | What the game sends and keeps on the player's device, and what the list and the forms keep, why, for how long, and how to have it removed, with Kit's, Cloudflare's, GitHub's, Resend's and YouTube's parts named. Linked from every footer. Keep it true when a form, the Worker's tables, a service or what the game sends changes. |
| `terms/` | The terms for the site and every build of the game, in plain words. Linked from every footer beside Privacy. |
| `faq/` | Frequently asked questions, in three sheets (how it plays, playing with others, getting it). Each answer is written twice, on the page and in the `FAQPage` block in its head: change both. `img/faq/auto-switches.webp` is the Party page of the game's Settings with the three Auto switches (`auto-switches-phone.webp` is the same still cut close to them, for a phone). |
| `press/` | The press kit: the fact sheet, the video, screenshots (open each for its full size), the heroes, the studio's and the game's marks (`img/press/`, SVG and 1024 px PNG, copied from the game repository's `art/brand/mark/`), and contact. |
| `404.html` | The page GitHub Pages shows for any address it doesn't have, in the Book look (not indexed). |
| `css/site.css` | All styles, in the game's own look, the Wayfarers' Book: paper on a lilac sky by Day, blue paper on the night sky by Night, Caveat Brush lettering, stickers in each hero's colour, photos taped in, the gold brush for what to press. The colours are the game's tokens (`unity-b/Assets/UI/Theme/TrinityTokens.uss`). |
| `tools/` | The generators below, and `share-card/` (`card.html`, the link cards' template, and `banner.html`, the YouTube banner's; not served). |
| `js/site.js` | The light/dark switch, the header (solid on scroll, the phone menu), the film window, the forms' checks, and the welcome note shown as soon as an email list form goes through (also on `?subscribed=1`). Nothing is sent or stored except what a form sends. |
| `fonts/` | The game's UI fonts (Caveat Brush for names and titles, Source Sans 3 for reading), SIL Open Font License; licences beside them. |
| `img/` | Stills, `share/` (every page's link card, 1200x630, drawn by the tools; see Link cards below), the two flow charts with a still of each for people who turn motion off, `party/` (the game's round portrait stickers, 256 px WebP), `portraits/` (Models 101's renders: the 4:5 cut-outs and the 16:9 banners, from `tools/make-portraits.py`), `fights/` (the game's fight cards, 16:9), `devlog/` (each post's pictures as WebP, a 720 px and an up-to-1200 px copy) and `book/` (the Book's own plates: paper, tape, brush strokes, stamps, clouds, from `unity-b/Assets/UI/Art/Book/`). |

Every page carries the same header and footer: change one, change them all. The address hello@ is written inside `<!--email_off-->` and
`<!--/email_off-->` on every page: without them Cloudflare's Email Address Obfuscation rewrites each mail link into a
`/cdn-cgi/l/email-protection` link (which answers 404 to anyone without its script) and adds its decoding script to the page. Each page has its own link card
(`og:title`, `og:description`, `og:url`, and the card's picture; see Link cards below).

## The game's name

The name lives in one place, `names` in `tools/game.json`, newest first. To change it:

1. Put the new name first in `names`.
2. Run `python tools/game_name.py`. It writes the name into every page, mail and script, redraws the link cards and the
   YouTube banner, sets the title, refreshes the old addresses, runs the sitemap and the stamps, and checks the result.
3. Open the front page, a character page and a post, then do the few things it lists that live outside this repository.

`python tools/game_name.py --check` changes nothing and fails with a list wherever an old name is left: in a page, its
title, description, link preview or page data, in a mail or a script, in a file's name, or in a drawn picture (each link
card and the banner keep the name they were drawn with inside the file). It also fails on a link that leads nowhere. Run
it before every pull request.

- **A devlog post's own text is the past** and keeps the name it was written with; its first use of an old name is followed
  by "(the game is now called ...)", which the tool writes and keeps true. The post's title, preview and page data say
  today's name.
- **The title mark** (`img/brand/game/title.svg`, the game's own title lettering) is drawn for one name, `title_mark` in
  `tools/game.json`. With any other name the front page, its link card and the banner set the title in type until a new
  mark is put in its place, and the check fails while the old mark's file is still there.
- **Addresses carry no name**: the game's pages are `/game/...`, so a change of name moves nothing. Every address that did
  carry one still answers (`moved` in `tools/game.json`): a page sends the reader on and shows the new page's link
  preview (a `#hero` or `?ref=` in the address is kept by its script, so not for a reader with JavaScript off); a picture is a copy of the new one. Never delete one.
- A picture with the name painted into it by hand is the one thing the check cannot read. There is none today: keep it so
  (the Research charts say "the game").

## Adding a devlog post

1. Copy `devlog/i-miss-playing-with-my-friends/` to `devlog/<new-slug>/` and replace its title, date, picture, text and
   link-card tags (`og:title`, `og:description`, `og:url`, `canonical`, `article:published_time`, and a one-line
   `og:image:alt` describing the post's first picture: its card is drawn from it in step 4) and its structured data (the `application/ld+json`
   block in the head: `headline`, `description`, `url`, `mainEntityOfPage`, `image`, `datePublished`).
   A picture in the text is `<figure class="post-photo"><span class="photo"><img ...></span><figcaption>...</figcaption></figure>`: taped in at its own shape, at most 540 px tall, with a hand-written line under it (add `tilt-right` to the span to lean it the other way). A silent loop is a `<video data-loop muted loop playsinline preload="none" poster=...>`: it plays only on screen and never for anyone who asked for less motion.
2. Add a `<li class="post-row">` at the top of the list in `devlog/index.html` (newest first): picture, date, title, two lines.
3. On the front page, point the Devlog card at the newest post.
4. Run `python tools/make-share-cards.py` (draws the post's link card and writes its image tags), then
   `python tools/make-sitemap.py` (the new post joins `sitemap.xml`, and the page is checked), add it to `llms.txt`'s
   Devlog section if it is worth an AI reader's time, then `python tools/stamp-assets.py`.

## The portraits and the mark (Tooling 182)

- **The stickers are the game's painted ones** (his pick, 2026-11-25). Models 101's renders are each character page's banner,
  at the top of the page, and its link card. The swap stays in place: `PORTRAITS` near the top of `js/site.js` is `"painted"`;
  `"render"` would put the 4:5 cut-outs on every sticker and the 16:9 renders on the boss walkthroughs, and `?portraits=render`
  previews that.
- The renders are made by `python tools/make-portraits.py <game repo>/art/portraits` (needs the LFS files). Ids: `bastion`,
  `jester`, `oracle`, `reaver`, `asha`, `giant`, `patchwork`, `old-hunger`, `maera`.
- Each character page's link card is drawn from its 16:9 render, with its name on a paper tag (see Link cards below).
- **The role tags** are the game's own: its role glyph (the HUD's `ui-glyph-role-*`) in ink on the Book's round blank stamp, as the
  HUD shows a role (`img/book/role-*.webp`; the glyph alone, `glyph-*.webp`, is the role pill's icon).
- **The mark (Tooling 180):** D, the formation, sits in every page's header (`img/brand/mark-ink.svg` on the paper header,
  `mark-chalk.svg` over the film and by Night). The tab carries A: the studio's `favicon.ico`, `favicon.svg` (it turns light
  in a dark browser) and `apple-touch-icon.png` at the root, and the game's cut (the crack through the boss) from
  `img/brand/game/` on the game's own pages (`game/` and each character). The files come from the game repository's `art/brand/mark/` (the studio's folder and the game's).

## The boxes and the video

- The video is a button until someone presses it; then YouTube's privacy-enhanced player (youtube-nocookie.com) opens in a window over the page.
- The forms post to `https://api.projecttrinity.dev`, the Worker in `worker/` on his Cloudflare account: Turnstile checks
  it's a person, a build request or a Contact message is kept in D1 and mailed to the project mailbox, and the email list goes to Kit's form
  (no confirmation: the address is on the list at once, and the welcome email is a sequence in Kit). The Turnstile site key in `js/site.js` is public by design; the secret lives only in
  Cloudflare (`npx wrangler secret put TURNSTILE_SECRET`).
- Locally: `cd worker`, `npm install` once (wrangler, pinned in `package.json`), put Cloudflare's published test secret in `.dev.vars` (`TURNSTILE_SECRET=1x0000000000000000000000000000000AA`),
  `npx wrangler d1 execute projecttrinity-forms --local --file=./schema.sql`, then `npx wrangler d1 migrations apply projecttrinity-forms --local` (the `migrations/` folder), `npx wrangler dev --local --port 8787 --ip 127.0.0.1`;
  on localhost the page uses the test site key and talks to port 8787.
- `worker/` is not served (`_config.yml` excludes it).

## Feedback from inside the game (UI 284)

The game's own feedback page posts to `/game/feedback` (`worker/src/game.js`): a note is a row of `messages` with `source` `game`,
no email, the game's version and its own number (`ref`), and is mailed to the project mailbox as text. The run's replay, only when the
player switches it on, is kept zipped in `replay_pieces`, at most about 2.8 MB a note and 250 MB in all (a free D1 database holds 500 MB),
for 90 days; when that is full the words are still taken. There is no key in the game, so the route only writes: known fields,
10 posts a sender and 200 good notes in all a day, and it answers only whether it took the note and its replay, or why not. A sender is counted under a hash with
that day's random salt, never as an address, and the daily cron (`wrangler.toml`) deletes the salts, the counts and the old replays.

- From `worker/`: `node tools/feedback.mjs list`, `replay <number> [file]` (the game's `tape-replay` plays the file back) and `delete <number>`
  when a player asks. The mail about a note is deleted by hand.
- `node tools/test-game-feedback.mjs` runs the real Worker locally on a store of its own and checks all of the above. Run it after any change there.
- Switching it on, in this order: `npx wrangler d1 migrations apply projecttrinity-forms --remote`, `npx wrangler deploy`, the privacy
  page live, then the game's `FeedbackLine.SiteTakesNotes`.

## Build keys (Tooling 189)

A build request's mail to him carries an Approve link (`worker/src/keys.js`). Opening it shows the request and sends
nothing; its **Send key** button takes the next unused itch.io key link from D1 (`build_keys`), mails it to the requester
through Resend with their platform's note, and marks the key and the request used (the page never shows a sent key: `keys.mjs sent` does; a send with an unclear answer keeps its key held for that request); at `KEYS_LOW` unused keys or fewer
each send also mails him a warning. The link's secret is stored only as its SHA-256 (`approvals`), and each request sends
one key at most. Each address holds one key at most (Tooling 201): a request from an address whose key already went takes
no key; the Worker mails them their own key's link again ("You already have a ... build", at most once a day) and stores
the request as `repeat` (`repeat-unsent` if that mail did not go, which `list` shows). His mail and its page say so, and
the page offers **Mail their link again** instead of Send key. The platform notes are `PLATFORM_NOTES` at the top of `keys.js`.
Both key mails (the key, and "You already have a ... build") go as HTML in the email list's Book look (`email/kit-template.html`)
with the same words as a plain-text part for mail apps that show no HTML; one list of blocks in `keys.js` writes both.
`node tools/preview-key-mail.mjs` (from `worker/`) renders them into `email/preview/` for a look, sending nothing.

- Keys go in from `worker/` with `node tools/keys.mjs import <file>` (or a pasted list): either export of an itch.io key
  group ("Download keys", the full links, is the one to press; "Download short URLs" also works, each `itch.io/get-...`
  followed to its full link, which is what is stored), any text holding key links, or bare keys with `--page <itch page>`.
  `KEYS_ITCH_ORIGIN` points the short-link check at a local stand-in, for a test only. `count`, `list`, `link <id>` and `sent [email]` (which key went to whom) do the rest; `--local` works on
  `wrangler dev`'s store. It uses wrangler's own login and holds no key.
- The sender's key is `RESEND_API_KEY`, set with `npx wrangler secret put` and nowhere else. Locally, `KEY_SENDER=fake` in
  `.dev.vars` logs the key mail instead of sending it (`fake-fail` is a plain refusal, which gives the key back on a first try and keeps it held on a retry; `fake-lost` an unclear answer, which keeps the key bound to the request until It arrived or Decline), and
  `PUBLIC_API=http://127.0.0.1:8787` points the Approve links at `wrangler dev`. `wrangler dev` reads `.dev.vars` only at
  start: restart it after changing one.
- Switching it on (his steps, also in the game repository's `docs/how-to/itch-io-builds.md`): the Resend account and the
  domain verified (Sign in to Cloudflare), `npx wrangler secret put RESEND_API_KEY`, the schema run with `--remote`,
  `npx wrangler deploy`, then the first batch imported.

## The tools

- `python tools/make-characters.py`: writes `game/` and every character page from the words in it. It also draws their link cards, so it needs Chrome or Edge (`CHROME=<path>` if not found).
- `python tools/make-portraits.py <path>`: the renders' web copies.
- `python tools/make-textures.py`: the Book's paper (a seamless 2048 px tile, Day and Night) and the 4K sky with its fade
  built in, from the game's own plates (`img/book/sky-day.jpg` is kept as the sky's source).
- `python tools/make-share-cards.py`: the front page's link card (shared by Research, Devlog, Contact and Request a
  build) and every devlog post's, and their image tags. `make-characters.py` draws the character pages' and
  `/game/`'s. Both draw through `tools/sharecard.py` (see Link cards below).
- `python tools/make-banner.py`: the YouTube channel banner, `img/brand/youtube-banner.png` (2560x1440), from the link
  cards' parts (`tools/share-card/banner.html`), with everything that matters in YouTube's centre 1546x423, all a phone
  shows. `--check <path.png>` also writes a copy with that area outlined, for looking at only.
- `python tools/make-sitemap.py`: writes `sitemap.xml` from every page's canonical, and stops with a list if a page lacks
  its title, description, canonical, link card, alt text on an image, one `<h1>` or structured data. Run it after adding
  or changing a page.
- `python tools/stamp-assets.py`: last, after any of the above or any CSS or JS change.
- `node tools/shoot.mjs <url> <out.png> [width]`: a full-page screenshot through Chrome's DevTools protocol, at 390
  (a phone, the default) or 1440 (desktop). A plain headless `--screenshot` cannot make a window narrower than about
  500 px, so it is the way to a true phone shot. `CHROME=<path>` if Chrome is not found.
  It exits 1 and names each file that did not load (Python's simple server can refuse a burst): take that shot again.

## Search and AI search (Tooling 187)

- `robots.txt` opens every page to every crawler, search engines and AI search alike, and names `sitemap.xml`.
  Cloudflare sits in front of the site and serves its own managed robots.txt text ahead of this file (content-signal
  comments, no rules today); what it adds is set in the Cloudflare dashboard, not here.
- `llms.txt` says plainly, for AI readers, what the game and the studio are, with the pages worth reading. Keep it true
  when the facts change (a new hero or boss, a new platform, a new kind of page).
- Every page carries structured data (JSON-LD, schema.org): the front page names the studio (`Organization`), the site
  (`WebSite`) and the game (`VideoGame`); posts are `BlogPosting`; character pages are a `WebPage` about the game with a
  breadcrumb (written by `make-characters.py`); the other pages are a `WebPage` (the devlog index a `Blog`). Check a
  change at https://validator.schema.org (paste the page or its URL once live).

### His sign-ups (his accounts; done once)

Google Search Console:
1. Go to https://search.google.com/search-console and sign in with the Google account that should own the site.
2. Add property, choose **Domain**, enter `projecttrinity.dev`.
3. Google shows a TXT record. In Cloudflare, open projecttrinity.dev, DNS, Records, Add record: type TXT, name `@`,
   content the value Google gave, then Save. Back in Search Console press Verify (it can take a few minutes).
4. In Search Console, Sitemaps: submit `https://projecttrinity.dev/sitemap.xml`.
5. URL inspection: paste `https://projecttrinity.dev/` and press Request indexing (once is enough).

Bing Webmaster Tools (it also feeds Copilot and DuckDuckGo):
1. Go to https://www.bing.com/webmasters and sign in.
2. Choose **Import from Google Search Console** and pick projecttrinity.dev (it brings the verification and sitemap
   across); or add the site by hand and verify it with the TXT record Bing shows, the same way as above.
3. Sitemaps: check `https://projecttrinity.dev/sitemap.xml` is listed; submit it if not.
4. Optional: Settings, IndexNow, turn it on so changes reach Bing sooner.

## Link cards (Tooling 197)

What a shared link shows. Every card is `tools/share-card/card.html`, a 1200x630 page drawn from the site's own parts
(its stylesheet, fonts, the Book's plates, the mark and the game's art), opened through a local server in headless Chrome
or Edge (`CHROME=<path>` if it is not found) and saved as `img/share/<name>-<hash>.jpg`. The hash is of what went into
the card, so a card whose words or picture change gets a new file name: chat apps and social sites keep a preview by its
image's address and fetch a new address fresh. A card that has not changed is not redrawn. Each page carries
`og:image` and `twitter:image` with the card's size and alt text, and its structured data names the same picture.

- The front page's card: the game's title mark over Old Hunger, the heroes' stickers on a taped strip.
- Each hero's and boss's card: their 16:9 render, their name and role (or place) on a paper tag. A render whose body
  stands mid-picture slides right on its card (`CARD_SHIFT` in `make-characters.py`).
- `/game/`'s card: the heroes' and bosses' painted stickers.
- Each devlog post's card: its first picture taped in beside its title.

A platform that already holds the old preview refetches it on its own after a while; to refresh one now, paste the
page's address into Facebook's Sharing Debugger (https://developers.facebook.com/tools/debug/, Scrape Again; this also
serves WhatsApp and Instagram) or LinkedIn's Post Inspector (https://www.linkedin.com/post-inspector/). X, Discord,
Slack and iMessage read the card when a link is next shared.

## Cache-busting

After changing any CSS or JS, run `python tools/stamp-assets.py` before committing, so returning visitors get the new files.
