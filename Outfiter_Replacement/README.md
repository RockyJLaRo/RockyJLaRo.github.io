# TibiaWiki Outfitter - replacement (Outfiter_Replacement)

A drop-in replacement for the Outfitter on TibiaWiki
([tibia.fandom.com/wiki/Outfiter](https://tibia.fandom.com/wiki/Outfiter)): the
interface of the GitHub page (rockyjlaro.github.io), built to run inside a wiki page.

Preview any outfit, mount or creature, choose addons, gender, colours and facing
direction, show it walking on a floor with a name and HP bar, then download it as
PNG, GIF or animated PNG, or copy a link / `{{Outfitter}}` template code.

**Status:** ready to install. Nothing has been changed on the wiki. The original
Outfitter in the folder above (the GitHub page) is untouched.

| Document | For |
| --- | --- |
| [INSTALLATION.md](INSTALLATION.md) | Updating TibiaWiki: the pages to replace, the first update, checking, rolling back |
| [docs/MAINTAINING.md](docs/MAINTAINING.md) | Adding creatures, mounts and outfits; which files to edit; developer notes |
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | What the audit found (GitHub version and live wiki), the test results, what was not verified |
| [CHANGELOG.md](CHANGELOG.md) | What changed compared with the original |

## Updating TibiaWiki: replace pages, no build

The Outfitter on TibiaWiki is updated by replacing pages: `MediaWiki:Outfiter.js`,
`MediaWiki:Outfiter.css`, `Template:OutfiterLink`, `Template:MountLink`,
`Template:CreatureLink`, plus a sprite page `Outfiter:<Folder>/<Name>` for every new
item. The **update page** makes all of them from the files in this folder as they
are on GitHub at that moment. It has Copy buttons, and a tool that creates missing
sprite pages in bulk:

https://rockyjlaro.github.io/Outfiter_Replacement/tools/wiki-update/ (once this folder
is on the `main` branch)

Steps: [INSTALLATION.md](INSTALLATION.md).

About the files:
- `MediaWiki:Outfiter.js` (about 450 KB) is plain ES5 and uses the wiki's own jQuery.
  It has its item lists and images built in, loads nothing from outside the wiki,
  adds only `window.TibiaOutfitter` to the page, and reads the sprite sheets from the
  wiki pages `Outfiter:<Folder>/<Name>`.
- `MediaWiki:Outfiter.css` (about 105 KB) styles only the Outfitter of its own
  version. It also carries the old wiki stylesheet for the old script, so both pages
  can be replaced at the same time, although Fandom reviews the script before readers
  get it.

The GitHub-style page (`index.html`) and the update page make these files in the
browser, with the same build as `npm run build` (scripts/lib/bundle-core.js;
byte-for-byte the same, tested). So nothing built is committed, and an item added on
the GitHub website shows on the GitHub page and on the update page without any build
step.

## Quick start

You need [Node.js](https://nodejs.org) 22 or newer. In this folder:

```bash
npm ci
```

```bash
npm start
```

Then open:

| Address | What |
| --- | --- |
| http://localhost:8080/ | the standalone page (looks exactly like the GitHub page) |
| http://localhost:8080/tools/wiki-update/ | the update page (every TibiaWiki page to copy) |
| http://localhost:8080/wiki/Outfitter | a page that imitates a TibiaWiki article and loads the files the way the wiki does ([tests/harness/README.md](tests/harness/README.md)) |
| http://localhost:8080/tools/asset-helper/ | the Asset Helper (prepare and check a new item) |
| http://localhost:8080/original/ | the original Outfitter from the folder above, for comparison |

Stop the server with **Ctrl+C**. Port busy: `npm start -- 8081`. Every page builds the
Outfitter fresh from `src/`, so an edit shows after a reload.

## Commands

| Command | What it does | Time |
| --- | --- | --- |
| `npm run build` | Writes every wiki page into `dist/wiki/` (not committed; the update page gives the same) and `vendor/jquery.min.js`. | ~1 s |
| `npm run build:check` | Fails if the build fails (e.g. not plain ES5) or `vendor/jquery.min.js` is outdated. | ~1 s |
| `npm run validate` | Checks every name, rule, new-item block and sprite file. Changes nothing. | ~5 s |
| `npm run test:unit` | Unit tests: build, checker, asset rules, tools. | ~5 s |
| `npm run test:e2e` | Browser tests (Playwright + Chromium): every feature on desktop and phone sizes, the wiki-like page, the changeover from the old wiki script, the update page, pixel comparison with the original. | ~2.5 min |
| `npm test` | All of the above (except `build`). | ~3 min |
| `npm run compare:production -- <file>` | Compares a saved copy of the live `MediaWiki:Outfiter.js` with this version (items, IDs, link settings). | ~1 s |
| `npm run wiki:sprites -- check` | Checks that every sprite page exists on TibiaWiki and matches (read-only). | a few min |

The browser tests need Chromium once: `npx playwright install chromium`. To use a
Chromium you already have: `PW_CHROMIUM_PATH=/path/to/chromium npm run test:e2e`.

## Folder layout

```
index.html                  the standalone (GitHub-style) page
src/js/outfitter-new-assets.js  <- NEW creatures / mounts / outfits, one block each
src/js/outfitter-assets.js  all published items and their sprite rules (fixes only)
src/js/outfitter-settings.js    <- small adjustable settings (safe to edit)
src/js/outfitter-asset-rules.js rules shared by the Outfitter, Asset Helper and checker
src/js/outfitter-app.js     the Outfitter (one instance per container)
src/js/outfitter-boot.js    start-up, wiki integration, sprite loading, stylesheet check
src/css/outfitter.css       the Outfitter's look (all rules inside #outfiter_container)
src/css/legacy-wiki.css     the stylesheet TibiaWiki had before (for the old script)
src/site/page.css           header and footer of the standalone page (not on the wiki)
src/site/standalone.js      builds and starts the Outfitter on the standalone page
src/images/                 loading / error image and interface images (built in)
base64/<Folder>/<Name>.txt  sprite sheets (= the wiki pages Outfiter:<Folder>/<Name>)
vendor/jquery.min.js        jQuery 3.8.0 for the standalone page (the wiki has its own)
tools/wiki-update/          the update page: every TibiaWiki page to copy
tools/asset-helper/         the Asset Helper page
scripts/lib/bundle-core.js  the build (runs in Node.js and in the browser)
scripts/                    build, local server, checker, add-asset, sprite file
                            converter, production comparison, wiki sprite check/upload
tests/unit/, tests/e2e/     unit and browser tests
tests/harness/              the wiki-like test page
tests/legacy/               the Outfitter pages TibiaWiki had before (7 December 2026)
dist/wiki/                  made by npm run build on your computer (not committed)
docs/MAINTAINING.md         maintenance guide
```

## Keyboard

After picking an outfit, mount or creature (in a list or with the arrow buttons under
the preview), the **Left / Right** arrow keys step to the previous / next item of that
list; in the list itself **Up / Down** work too. A search filter is respected. Tab
moves between all controls; in the colour palette the arrow keys pick colours.

## Links into the Outfitter

Every view has a shareable link, for example `?o=3&a1&a2&m=5&c1=20` (Knight with
both addons on a mount, custom head colour). Short and long option names both work
(`o` / `outfit`, `m` / `mount`, `cr` / `creature`, `fm` / `female`, `a1` / `addon1`,
`f` / `facing`, `c1`-`c4`, `mc1`-`mc4`, `a` / `animate`, `fl` / `floor`, `n` / `charn`
...). Invalid or outdated values fall back to the defaults. The option names,
defaults and item numbers are unchanged from the original, so existing links and
`{{Outfitter}}` template code keep working.

## Browsers

Chrome / Edge 105+, Firefox 121+, Safari 16+ (CSS container queries; the original
already needed `:has()`). Tested here with Chromium only; see AUDIT_REPORT.md.

## Credits

Based on the TibiaWiki Outfiter (MediaWiki:Outfiter.js), developed collaboratively by
the TibiaWiki team. Maintained by RockyJLaRo. Tibia is a trademark of
[CipSoft GmbH](https://cipsoft.com/).
