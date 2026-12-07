# Audit report

Audit of the Outfitter in this repository (the GitHub page, repository root at commit
`0fa3b41`), study of the Outfitter on TibiaWiki (tibia.fandom.com), comparison of the
two, and test results for the replacement in `Outfiter_Replacement/`.

**In short**

- The original is in good shape as a standalone site: no vulnerable dependencies,
  validation passes (0 errors, 1 warning), all its tests pass (35 unit, 118 browser).
  Its data and features were kept completely.
- It was not usable on the wiki as is: relative image and sprite paths, global names,
  layout tied to the window width, a frame defined in a page stylesheet that the wiki
  does not have, no start-up through MediaWiki, no clean-up, an `alert()`, and a
  jQuery selector that jQuery 4 removed. The replacement fixes all of these without
  changing the interface (pixel-identical at 9 sizes and 4 views).
- **The live wiki could not be inspected from this environment.** Fandom refused the
  automated requests. What is known about it comes from the repository's own history
  and from search-engine excerpts. The comparison with the live script and the check of
  the live sprite pages are therefore tools (`npm run compare:production`,
  `npm run wiki:sprites -- check`) for you to run before installing; see section 7 and
  INSTALLATION.md, section 2.

Contents:

1. [Method](#1-method)
2. [Inventory of the original](#2-inventory-of-the-original)
3. [Dependencies](#3-dependencies)
4. [Documented commands](#4-documented-commands)
5. [Code audit (for use on the wiki)](#5-code-audit-for-use-on-the-wiki)
6. [Data audit](#6-data-audit)
7. [The live Outfitter on TibiaWiki](#7-the-live-outfitter-on-tibiawiki)
8. [Repository vs live wiki](#8-repository-vs-live-wiki)
9. [Decisions for the replacement](#9-decisions-for-the-replacement)
10. [Test results](#10-test-results)
11. [Not verified, and how to verify it](#11-not-verified-and-how-to-verify-it)
12. [Suggestions for the original (not done)](#12-suggestions-for-the-original-not-done)

---

## 1. Method

- Read every file of the original: `index.html`, `css/`, `js/`, `tools/`, `tests/`,
  `docs/`, `package.json`, `package-lock.json`, `playwright.config.js`,
  `.github/workflows/checks.yml`, the sprite folders (`base64/`) and images.
- Ran its documented commands and its whole test suite (baseline) in this
  environment: Linux, Node.js 22.23.5, npm 10.9.9, Chromium (Chrome for Testing
  158.0.8127.88).
- Went through the git history (first commit `add07e6`, which was taken from the wiki
  script) to see what the wiki version looked like and what changed since.
- Tried to read the live wiki pages (section 7).
- Built the replacement as a separate folder; the original files were not changed
  (checked with `git status` / `git diff` on every commit).

## 2. Inventory of the original

| Part | Files | Notes |
| --- | --- | --- |
| Page | `index.html` (50 lines), `css/page.css` (212) | Header, footer, and the Outfitter's raised frame (`#outfiter_container`) |
| Outfitter | `js/outfitter.js` (3549), `css/outfitter.css` (2042) | The app; ES5 style, jQuery |
| Data | `js/outfitter-assets.js` (1648), `js/outfitter-new-assets.js` (244), `js/outfitter-settings.js` (35), `js/outfitter-asset-rules.js` (630) | Variable names as in the wiki's `MediaWiki:Outfiter.js` |
| Sprites | `base64/{Creature,Female,Male,Mount,Other}/*.txt` - 1685 files | One sprite sheet per file, as wiki page text (base64 PNG, `[[Category:Outfiter]]`) or `#REDIRECT` |
| Images | `images/` (loading, error), `images/ui/` (13 interface images) | |
| Vendor | `js/vendor/jquery-3.7.0.min.js` | |
| Tools | `tools/asset-helper.html` + `.js`, `add-asset.js`, `validate-assets.js`, `sprite-file.js`, `serve.js` | |
| Tests | `tests/unit/` (35 tests), `tests/e2e/` (118 tests), `playwright.config.js` | |
| Docs | `README.md`, `docs/MAINTAINING.md` | Accurate for the GitHub page |
| CI | `.github/workflows/checks.yml` | Node 22, `npm ci`, validate, unit, Playwright; actions `checkout`, `setup-node`, `upload-artifact` at `@v4` |
| Other | `Vocab.txt`, `.nojekyll` | `Vocab.txt` is unrelated to the Outfitter |

## 3. Dependencies

| | Original | Replacement |
| --- | --- | --- |
| `@playwright/test` (dev) | 1.56.1 (latest is 1.65.2) | 1.65.2 |
| `acorn` (dev) | - | 8.19.0 (latest): ES5 check of the build, parsing of the live script |
| `jquery` | vendored 3.7.0 file | 3.8.0 (latest 3.x) from npm, copied to `vendor/` by the build (standalone page only) |
| Node.js (`engines`) | >= 18 (end-of-life since April 2025) | >= 22 (20 is end-of-life since April 2026; the CI already uses 22) |
| `npm audit` | 0 vulnerabilities | 0 vulnerabilities |
| `npm outdated` | `@playwright/test`; the vendored jQuery is also behind | `jquery` 3.8.0 (latest 4.1.0) - kept on the 3.x line on purpose, see below |

- jQuery: on the wiki the Outfitter uses MediaWiki's own jQuery (MediaWiki ships the
  3.x line). The standalone page uses 3.8.0, the latest 3.x release (17 November
  2026), so local testing matches the wiki's line. The browser suite also passes with
  3.6.4, 3.7.1 and 4.1.0 (section 10).
- All versions are pinned exactly; `package-lock.json` is committed; `npm ci` from a
  clean state installs 5 packages and reports 0 vulnerabilities.
- The replacement has **no runtime dependency** besides the wiki's jQuery and
  `mediawiki.util` (both part of MediaWiki).

## 4. Documented commands

All commands in the original `README.md` and `docs/MAINTAINING.md` were run:

| Command | Result |
| --- | --- |
| `npm ci` / `npm install` | OK |
| `npm start` (`tools/serve.js`) | OK: page, Asset Helper and sprite files served |
| `python3 -m http.server 8080` | OK |
| `npm run validate` | OK: 0 errors, 1 warning (section 6) |
| `npm run test:unit` | 35/35 passed |
| `npm run test:e2e` | 118/118 passed (with the container's Chromium; Playwright 1.56.1 wants its own browser build, `npx playwright install chromium` as documented) |
| `node tools/add-asset.js --help`, `node tools/sprite-file.js` | OK (usage shown) |

The same commands exist in the replacement with the paths of its layout (section 10).

## 5. Code audit (for use on the wiki)

The original works as a standalone page. As `MediaWiki:Outfiter.js` /
`MediaWiki:Outfiter.css` it would have these problems (all fixed in the replacement):

| # | Finding | Where | Effect on the wiki |
| --- | --- | --- | --- |
| 1 | 13 relative image URLs `url('../images/...')` | `css/outfitter.css` | Resolved against the wiki page address: broken images |
| 2 | Image paths `images/...` | `js/outfitter-settings.js:18-19`, `js/outfitter.js` (UI images) | Broken loading / error image and interface images |
| 3 | Sprite sheets from `base64/<Folder>/<Name>.txt` | `js/outfitter.js:1044` | The wiki has the pages `Outfiter:<Folder>/<Name>` instead |
| 4 | Globals `OutfiterSettings`, `OutfiterAssets`, `OutfiterNewAssets`, `OutfiterAssetRules`; the app's `$(function () {...})` | `js/*.js` | Name clashes with other wiki scripts possible; several files to load in order |
| 5 | Layout chosen by window width (`@media` 1181 / 600 / 480 px; the script has its own copy of 1181) | `css/outfitter.css`, `js/outfitter.js` | On Fandom the content column is much narrower than the window (right rail): wrong layout, overflow |
| 6 | The raised frame around the Outfitter is in `css/page.css` | `css/page.css` | Not on the wiki: the interface would lose its frame |
| 7 | Unscoped rules `.list_el:hover` (2x) and `html { scroll-padding-top }` | `css/outfitter.css:269, 1129, 2023` | Can affect other elements of the wiki page |
| 8 | `.outfiter ...` selectors only | `css/outfitter.css` | Skin rules (fonts, line height, inputs, buttons) and old `.outfiter` rules still on the wiki can override them |
| 9 | Starts on document ready, once | `js/outfitter.js` | Does not start when loaded late or after the wiki re-renders the content (edit preview) |
| 10 | No clean-up: handlers on `document` / `window`, timers, downloads | `js/outfitter.js` | A re-render would double handlers and leave timers running |
| 11 | `:eq()` selector | `js/outfitter.js:3127` | Removed in jQuery 4: colour selection would break with a newer MediaWiki jQuery |
| 12 | `alert('Browser not compatible ...')` | `js/outfitter.js:3140` | Blocking pop-up on the wiki |
| 13 | Narrow layout pins the preview at `top: 0` | `css/outfitter.css` | On Fandom it would slide under the sticky header |
| 14 | Five script files that `index.html` loads in a fixed order | `index.html` | The wiki would need five script pages, each reviewed, loaded in that order |

Security review of the replacement's new inputs: item names from the optional JSON
page are checked against a strict pattern (letters, digits, `_ ( ) ' -` only, so they
cannot contain HTML); only pages in the MediaWiki namespace (editable by administrators
only) are accepted as JSON page; sprite pages are only requested under the
`Outfiter:` prefix, redirects are only followed to other `Outfiter:` pages, and the
text of a sprite page is only used as base64 image data (checked before decoding). No
`eval`, nothing loaded from outside the wiki.

Code quality of the original otherwise: consistent ES5 style, the shared asset rules
are tested, the checker and the Asset Helper are thorough. The replacement keeps the
app code almost unchanged (379 changed lines out of 3549, ignoring white space) so it
stays easy to compare with the original.

## 6. Data audit

Nothing was removed. The replacement has exactly the original's lists and all 1685
sprite files (checked byte for byte by the unit tests).

| | Count |
| --- | --- |
| Mounts | 275 |
| Creatures | 803 |
| Outfits | 216 (`outfiter_names0`, `100`, `200`) |
| Sprite sheets the lists use | 1440 (= sprite pages the wiki must have) |
| Sprite files no list uses | 245 (e.g. `Outfit_1.txt`, `Rock_3.txt`, old `#REDIRECT` files; kept) |
| New items in `outfitter-new-assets.js` | 30 |

`npm run validate`: 0 errors, 1 warning - `base64/Creature/Vampiric_Essence.txt` has 23
rows but the rules use 16 (some frames are never shown). Left as it is: changing frame
counts changes the animation, which should be checked against the game sprite.

History since the first commit (`add07e6`, taken from the wiki script) that matters
for the wiki, found with `npm run compare:production` against that commit:

- **5 names were corrected** (commit `8cbed77` "typo fixes"), same IDs:
  `Noble_Lion_(Mount` -> `Noble_Lion_(Mount)`, `Devovorga_(Imune)` ->
  `Devovorga_(Immune)`, `Mooh'tah Warrior` -> `Mooh'tah_Warrior`, `Liqour_Spirit` ->
  `Liquor_Spirit`, `Urmahlullu_the_Immaculate` -> `Urmahlullu_The_Immaculate`. The
  replacement requests the sprite pages with the corrected names; they must exist on
  the wiki (or redirect). Links keep working (same IDs).
- **10 frame settings were corrected**: standing frames of `Grovebeast`, `Moonhunter`,
  `Omniphant` (8 -> 13); walking frames of `Energy_Elemental` (4 -> 3), `Green_Shade`,
  `Devovorga_(Imune)`, `Glooth_Blob` (5 -> 6), `Bonelord_(Nostalgia)` (2 -> 4),
  `Sugar_Cube_Worker` (4 -> 8); `Rafzan` walking delay 300 -> 100 ms.
- 4 creature frame counts moved from `outfiter_sprites_creature_walking` to
  `outfiter_creature_props` with the same values.
- The link defaults (`outfiter_def`: `facing: 2`, `soft: false`, ...), option names and
  colour table are the same in the first commit and now.

If the live wiki script still has the values of the first commit, installing the
replacement applies these corrections on the wiki.

## 7. The live Outfitter on TibiaWiki

**What was tried:** reading `https://tibia.fandom.com/wiki/MediaWiki:Outfiter.js`,
`MediaWiki:Outfiter.css`, the Outfitter page, `MediaWiki:Common.js` / `ImportJS` and
sprite pages with `action=raw`, and the MediaWiki API. Fandom answered with a
Cloudflare challenge / HTTP 402 to automated requests. Reading archived copies
(Internet Archive) was not allowed in this environment either. Nothing was
circumvented, and nothing on the wiki was changed.

**What is known**, from the repository's first commit (taken from the wiki script):

- the script page is `MediaWiki:Outfiter.js`; it shares its item lists with
  `MediaWiki:Outfiter/Template.js` ("shared variables ... START/END" comments) and
  mentions `Template:OutfiterLink`, `Template:MountLink`, `Template:CreatureLink`;
- the Outfitter draws into `#outfiter_container`;
- the loading and error images were wiki files (`Outfiter_Loading.gif`,
  `Outfiter_Error.png` on static.wikia.nocookie.net);
- the sprite files carry `[[Category:Outfiter]]` and `#REDIRECT [[Outfiter:...]]`,
  i.e. they are the text of the wiki pages `Outfiter:<Folder>/<Name>`.

**What search-engine excerpts say** (not verified; the pages could not be opened):

- The Outfitter page is [Outfiter](https://tibia.fandom.com/wiki/Outfiter).
- [Outfiter/Code](https://tibia.fandom.com/wiki/Outfiter/Code) says it is no longer used
  to run the Outfitter and points to `MediaWiki:Outfiter.js` and
  `MediaWiki:Outfiter.css`. Its (old) code has the defaults `facing: 1`, `soft: true`.
- [Category:Outfiter](https://tibia.fandom.com/wiki/Category:Outfiter) lists the sprite
  pages (e.g. `Outfiter:Male/Fiend Slayer`, `Outfiter:Mount/Antelope`) and an older
  `MediaWiki:Custom Scripts/Outfiter/Outfiter.js`.
- [NPC Outfitter Codes](https://tibia.fandom.com/wiki/NPC_Outfitter_Codes) links into the
  Outfitter with `Outfiter?o=...&c1=...`.
- [Category:Pages Using Outfitter](https://tibia.fandom.com/wiki/Category:Pages_Using_Outfitter)
  lists the pages that use `{{Outfitter}}`.
- Fandom: changes to site JavaScript are served only after Fandom's review;
  `MediaWiki:ImportJS` can import MediaWiki-namespace scripts; the FandomMobile skin
  does not run `MediaWiki:Common.js` / `ImportJS`; scripts hosted outside Fandom are
  generally not allowed.

## 8. Repository vs live wiki

| Area | Repository (GitHub page) | Live wiki | Replacement |
| --- | --- | --- | --- |
| Interface | Current GitHub interface (mobile layout, asset helper, new options) | Unknown version, probably older (the repository was adapted from it and improved) | GitHub interface, unchanged |
| Item lists | 275 / 803 / 216, corrected names and frames | Unknown; at least the old typos may still be there | Same as repository; `compare:production` lists every difference |
| Link defaults | `facing: 2`, `soft: false` | Unknown; old `Outfiter/Code` had `facing: 1`, `soft: true` | Same as repository; `compare:production` checks them |
| Sprites | `base64/` files | `Outfiter:<Folder>/<Name>` pages | Wiki pages on the wiki, files elsewhere |
| Images | `images/` files | wiki files | built in (data: URIs) |
| Loading | `<script>` tags in `index.html` | unknown (`ImportJS`, `Common.js` or other) | one script + one stylesheet; loader snippet in INSTALLATION.md if needed |
| Template code / `Template.js` | generates `{{Outfitter}}` code | renders it on articles | unchanged generator; `Template.js` not replaced |

Because the live version is unknown, the replacement keeps everything that links,
templates and other pages rely on (IDs, option names, defaults, colour table,
container id, sprite page names, `Template.js`) exactly as in the repository, and
INSTALLATION.md makes the comparison with the live script the first step.

## 9. Decisions for the replacement

- A new folder, original untouched; no framework, no bundler: two short Node scripts
  (`scripts/build.js`, `scripts/lib/bundle.js`, about 360 lines) wrap the files into
  one ES5 script (checked with acorn), reproducible byte for byte.
- One script page and one stylesheet page, the names the wiki already uses, so the
  existing loader (whatever it is) keeps working.
- The stylesheet decides the layout (container queries) and tells the script; the
  standalone page uses the very same two files.
- The script carries a copy of the stylesheet as a fallback, so a missing or outdated
  `MediaWiki:Outfiter.css` cannot break the look.
- `Template.js` is left alone (it renders `{{Outfitter}}` on many articles; replacing
  it is a separate change). `dist/wiki/Outfiter-Template-data.js` provides its lists.
- New items can come from a JSON page, so adding an item on the wiki does not have to
  wait for a script review.

## 10. Test results

All results below were produced in this environment (Node 22.23.5, Chromium 158 via
Playwright 1.65.2), after `rm -rf node_modules && npm ci`:

| Check | Result |
| --- | --- |
| `npm ci` | 5 packages, 0 vulnerabilities |
| `npm audit` | 0 vulnerabilities |
| `npm run validate` | 0 errors, 1 warning (Vampiric_Essence, section 6) |
| `npm run build:check` | up to date (version 2.0.0, build `e1001b053994`) |
| `npm run test:unit` | **60/60 passed** (add-asset 12, asset rules 7, build 13, production comparison 6, checker 16, sprite pages 6) |
| `npm run test:e2e` | **181/181 passed** in 1.4 min (standalone page with jQuery 3.8.0) |
| `npm test` (all of the above) | passed |
| Browser suite with jQuery 3.6.4, 3.7.1, 4.1.0 (`OUTFITTER_JQUERY_FILE` / earlier default) | 181/181 passed with each |
| Loader code of INSTALLATION.md 4.4 (both variants, taken from the document) on the wiki-like page | starts the Outfitter with `MediaWiki:Outfiter.css` loaded on a page with `#outfiter_container`; requests nothing on a page without it. Fandom's real `importArticles` was not available; a stand-in that loads the pages with `action=raw` was used |
| `npm run compare:production` against the original's `js/outfitter.js` and `js/outfitter-assets.js`, and against the first commit | original: no differences; first commit: the corrections listed in section 6 |
| Folder copied alone (outside the repository), `npm ci && npm test` | passed: 58 unit + 145 browser tests; the 2 + 36 tests that compare with the original were skipped as designed |

The browser tests (`tests/e2e/`):

| File | Tests | What |
| --- | --- | --- |
| `regressions.spec.js` | 38 | The original's regression tests (ported) |
| `workflows.spec.js` | 19 | Every feature: lists, addons, colours, mount, creature, animation, floor, name, HP bar, zoom, downloads, links, template code, keyboard |
| `responsive.spec.js` | 35 + 6 phone | Layouts from 320 px to 1920 px, phone (Pixel 7 emulation): touch targets, pinned preview, swiping |
| `asset-helper.spec.js` | 13 + 1 phone | The Asset Helper for every item type, preview, downloads, collection check |
| `new-assets.spec.js` | 6 | Broken / good blocks in `outfitter-new-assets.js` |
| `fandom.spec.js` | 27 | On the wiki-like page (`tests/harness/`): start-up through `mw.hook`, sprite page names and `action=raw` URLs, only `window.TibiaOutfitter` global, other scripts' globals and handlers untouched, script loaded early / late / twice, page without the element, same pixels as the standalone page despite the skin, layout follows the content column, missing or outdated stylesheet, sticky header, `overflow: hidden` column, re-render (no doubled handlers), `destroy()`, sprite redirects, missing sprite page, memory cache, the JSON page (valid, invalid, missing, wrong namespace) |
| `parity.spec.js` | 36 | Pixel comparison with the original GitHub page at 1920x1080, 1440x1000, 1280x720, 1181x800, 1180x800, 1024x768, 768x1024, 390x844, 320x640 in 4 views: **0 different pixels** (the share-link box, which shows the page address, is masked), no script errors |

## 11. Not verified, and how to verify it

| Not verified | Why | How to verify |
| --- | --- | --- |
| Content of the live `MediaWiki:Outfiter.js`, `MediaWiki:Outfiter.css`, `MediaWiki:Outfiter/Template.js` (items, IDs, link defaults) | Fandom refused automated requests | Save them with `?action=raw`, `npm run compare:production -- <file>` (INSTALLATION.md 2.3) |
| How the live script is loaded (`ImportJS`, `Common.js`, gadget) and on which pages | same | INSTALLATION.md 2.2 |
| That all 1440 sprite pages exist on the wiki, especially the 5 corrected names | same | `npm run wiki:sprites -- check` (INSTALLATION.md 2.4) |
| `scripts/wiki-sprites.js` against the real MediaWiki API (it was tested against a local imitation only); whether Fandom lets it through | not allowed / refused here | Run `check` (read-only) first; if Fandom blocks it, check pages by hand |
| Fandom's real skin and its CSS specificity; Fandom's scripts, ads, gadgets | only an imitation was available (`tests/harness/`) | INSTALLATION.md section 3 (test on your user page) and section 5 |
| Fandom's script review, caching (CDN) and content rules for this script | needs the real wiki | Submit for review; check `TibiaOutfitter.build` after approval |
| FandomMobile skin | needs the real wiki | Expected not to run site JavaScript (as before); check on a phone |
| Fandom's MediaWiki and jQuery versions | needs the real wiki | `mw.config.get('wgVersion')`, `jQuery.fn.jquery` in the console; tested with jQuery 3.6.4-4.1.0 |
| Firefox and Safari | only Chromium is installed here | Open the Outfitter in Firefox (121+) and Safari (16+) once |
| Whether `{{Outfitter}}` images on articles still match | `Template.js` was not changed and not read | INSTALLATION.md 5.7 |
| Whether `MediaWiki:Outfiter/NewItems.json` needs Fandom's review | Fandom policy for JSON pages unknown | Ask Fandom, or test it on the wiki |

## 12. Suggestions for the original (not done)

The original was not changed, as asked. Small improvements it could take over from
the replacement if wanted: Playwright 1.65.2 and Node >= 22 in `package.json`;
jQuery 3.8.0 instead of the vendored `js/vendor/jquery-3.7.0.min.js`;
`.eq()` instead of `:eq()` (`js/outfitter.js:3127`); the in-page message instead of
`alert()` (`js/outfitter.js:3140`); scoping `.list_el:hover` under `.outfiter`
(`css/outfitter.css:269, 1129`); a look at the `Vampiric_Essence` frame counts. The
replacement's tests are not in `.github/workflows/checks.yml` (to keep the original's
files untouched); to run them on GitHub, add a job that runs `npm ci`,
`npx playwright install --with-deps chromium` and `npm test` in
`Outfiter_Replacement/`.
