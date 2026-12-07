# TibiaWiki Outfitter - replacement (Outfiter_Replacement)

A drop-in replacement for the Outfitter on TibiaWiki
([tibia.fandom.com/wiki/Outfiter](https://tibia.fandom.com/wiki/Outfiter)): the
interface of the GitHub page (rockyjlaro.github.io), built to run inside a wiki page.

Preview any outfit, mount or creature, choose addons, gender, colours and facing
direction, show it walking on a floor with a name and HP bar, then download it as
PNG, GIF or animated PNG, or copy a link / `{{Outfitter}}` template code.

**Status:** ready for review. Nothing has been changed on the wiki. The original
Outfitter in the folder above (the GitHub page) is untouched.

| Document | For |
| --- | --- |
| [INSTALLATION.md](INSTALLATION.md) | Putting it on TibiaWiki: checks before, exact pages, loading, testing, rollback |
| [docs/MAINTAINING.md](docs/MAINTAINING.md) | Adding creatures, mounts and outfits; which files to edit; developer notes |
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | What the audit of the original found, the test results, and what could not be verified |
| [CHANGELOG.md](CHANGELOG.md) | What changed compared with the original |

## What goes to the wiki

Two files, built from `src/` and committed in `dist/wiki/`:

| File | Wiki page |
| --- | --- |
| `dist/wiki/MediaWiki-Outfiter.js` (about 450 KB) | `MediaWiki:Outfiter.js` |
| `dist/wiki/MediaWiki-Outfiter.css` (about 80 KB) | `MediaWiki:Outfiter.css` |

plus the element `<div id="outfiter_container">` on the Outfitter page
(`dist/wiki/Outfitter-page.wikitext`). The script is plain ES5 (every MediaWiki
accepts it), uses the wiki's own jQuery, has its images built in, loads nothing from
outside the wiki, adds only `window.TibiaOutfitter` to the page, keeps all its CSS
inside `#outfiter_container`, and reads the sprite sheets from the existing wiki
pages `Outfiter:<Folder>/<Name>`. Version, build id and checksums:
`dist/wiki/BUILD-INFO.json`.

The same two files run the standalone page `index.html` (the GitHub-style page), so
what you test locally is what goes to the wiki.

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
| http://localhost:8080/wiki/Outfitter | a page that imitates a TibiaWiki article and loads the files the way the wiki does ([tests/harness/README.md](tests/harness/README.md)) |
| http://localhost:8080/tools/asset-helper/ | the Asset Helper (prepare and check a new item) |
| http://localhost:8080/original/ | the original Outfitter from the folder above, for comparison |

Stop the server with **Ctrl+C**. Port busy: `npm start -- 8081`. The server builds the
script fresh from `src/` on every request, so an edit shows after a reload.

## Commands

| Command | What it does | Time |
| --- | --- | --- |
| `npm run build` | Builds `dist/wiki/` (and `vendor/jquery.min.js`) from `src/`. | ~1 s |
| `npm run build:check` | Fails if `dist/wiki/` is out of date. | ~1 s |
| `npm run validate` | Checks every name, rule, new-item block and sprite file. Changes nothing. | ~5 s |
| `npm run test:unit` | Unit tests: build, checker, asset rules, tools. | ~5 s |
| `npm run test:e2e` | Browser tests (Playwright + Chromium): every feature on desktop and phone sizes, the wiki-like page, pixel comparison with the original. | ~2 min |
| `npm test` | All of the above (except `build`). | ~2 min |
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
src/site/page.css           header and footer of the standalone page (not on the wiki)
src/images/                 loading / error image and interface images (built in)
base64/<Folder>/<Name>.txt  sprite sheets (= the wiki pages Outfiter:<Folder>/<Name>)
dist/wiki/                  BUILT files for the wiki (npm run build; never edit)
vendor/jquery.min.js        jQuery 3.7.1 for the standalone page (the wiki has its own)
tools/asset-helper/         the Asset Helper page
scripts/                    build, local server, checker, add-asset, sprite file
                            converter, production comparison, wiki sprite check/upload
tests/unit/, tests/e2e/     unit and browser tests
tests/harness/              the wiki-like test page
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
