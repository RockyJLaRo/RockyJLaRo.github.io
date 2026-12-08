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
- **The live wiki** could not be read from this environment (Fandom refuses
  automated requests). Its pages were sent by the wiki's maintainer on 7 December
  2026 (`MediaWiki:Outfiter.js`, `MediaWiki:Outfiter.css`, `MediaWiki:Common.js`,
  `Template:OutfiterLink`, `Template:MountLink`) and compared in detail (sections 7
  and 8). In short: every live outfit and mount, every link setting and colour is
  the same in the replacement. Creatures and 17 other items are new. Common.js and the
  Outfiter page need no change. The live templates have two bugs, fixed in the
  generated ones.
- The wiki is updated by replacing pages with what the update page makes in the
  browser, without a build step (section 9). Replacing the script and the stylesheet
  at the same time is safe although Fandom reviews only the script (tested with the
  live script).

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
- Tried to read the live wiki pages; then compared the pages the maintainer saved from
  the wiki (section 7).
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
| CI | `.github/workflows/checks.yml` | Node 22, `npm ci`, validate, unit, Playwright; actions `checkout`, `setup-node`, `upload-artifact` at `@v4`. Failed on every push since GitHub's runner moved to Ubuntu 26.04 (section 12) |
| Other | `Vocab.txt`, `.nojekyll` | `Vocab.txt` is unrelated to the Outfitter |

## 3. Dependencies

| | Original | Replacement |
| --- | --- | --- |
| `@playwright/test` (dev) | 1.56.1 (latest is 1.65.2; updated to 1.65.2 on 8 December, section 12) | 1.65.2 |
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

**Access.** Fandom answers automated requests from this environment with a
Cloudflare challenge (HTTP 403/402); reading archived copies was not allowed here either.
Nothing was circumvented and nothing on the wiki was changed. The maintainer saved the
pages from the wiki and sent them (7 December 2026); copies are in `tests/legacy/` and
`src/css/legacy-wiki.css`.

**`MediaWiki:Common.js`** (41 KB) loads the Outfitter like this, inside `$(function () {...})`:

```js
if (mw.config.get('wgPageName') === 'Outfiter') {
    importArticles({ type: 'script', article: 'MediaWiki:Outfiter.js' },
                   { type: 'style',  article: 'MediaWiki:Outfiter.css' });
}
if ($('div.outfiter_template').length) {
    importArticles({ type: 'script', article: 'MediaWiki:Outfiter/Template.js' });
}
```

So both pages load only on the page Outfiter. `MediaWiki:Outfiter.css` is not loaded
on articles; Template.js has its own lists. Nothing else in Common.js concerns the
Outfitter. **No change is needed.**

**`MediaWiki:Outfiter.js`** (2431 lines, 138 KB), the old interface:

| Finding | Where (line) | Effect |
| --- | --- | --- |
| Draws into `#outfiter_container` with `$(function () {...})` | 734 | The Outfiter page has that element; the replacement uses it too |
| Sprites from `/index.php?title=Outfiter:<Type>/<Name>&action=raw`, only when the host is tibia.fandom.com; otherwise `base64/...` | 1376 | Same pages as the replacement (which uses `mw.util.getUrl`, follows redirects and allows 1 hour of caching) |
| Loading / error image from `static.wikia.nocookie.net` (wiki files) | 8-9 | The replacement has them built in |
| Injects its own `<style class="outfiter_style">` for the images | 2282-2307 | The replacement has none of that |
| `alert()` pop-ups | 1861, 1864, 2130 | Gone in the replacement (no pop-ups) |
| `:eq()` selector (removed in jQuery 4) | 2114 | Replaced by `.eq()` |
| No creatures (no `outfiter_creature_names`, no `cr` option) | - | 803 creatures are new |
| Newer JavaScript (`const`, arrow functions, template strings) at the end | 2317-2421 | Shows that the wiki accepts it; the replacement stays plain ES5 anyway |
| Admin button "Update OutfiterLink and MountLink Templates" (writes both templates through the API) | 2335-2430 | Removed in the replacement, as decided by the maintainer; see the bugs below |

Bugs in that admin button:

- `if (is_allowed)` tests the function itself (always true), so the button and its
  message box appeared under the Outfitter for **every visitor** (line 2421); the
  rights check never ran, and it would have failed anyway (`return True` /
  `return False`, lines 2371-2373, are undefined names).
- `name.replace("_", " ")` replaces only the **first** underscore (lines 2343, 2353),
  so the templates it wrote contain `Lion of_War`, `Hand of_the_Inquisition`,
  `Black Sheep_(Mount)` ... - names nobody types, so those outfits and mounts fall back
  to Citizen / None.
- MountLink has no space between the address and the link text (`...}}Outfiter]`),
  so the link shows as a bare "[1]" and the address ends in `...Outfiter`.
- The error handlers use `messagediv` outside its scope and call
  `jqXHR.responseText.text()` (lines 2406-2409): an edit error would end in a script
  error.

**`MediaWiki:Outfiter.css`** (505 lines, 9.6 KB): the old two-column design
(`grid-template-columns: 165px 550px`). Every rule starts with `.outfiter`, so the new
interface (which uses many of the same class names) would get them too. That is why the
replacement's stylesheet carries it only for the old script, and the new script does
not let it through (section 9).

**`Template:OutfiterLink` / `Template:MountLink`**: written by the admin button above
(same text, same bugs). Output: `Outfiter?o=<id>&f=2&f=2&c1=78&c2=69&c3=58&c4=76` and
`Outfiter?o=105&f=2&m=<id>`. **`Template:CreatureLink`** does not exist yet.

Search-engine excerpts (before the pages were sent) had suggested other link defaults
(`facing: 1`, `soft: true`). That was the old, unused page `Outfiter/Code`. The live
script has `facing: 2`, `soft: false`, the same as the replacement.

## 8. Repository vs live wiki

`npm run compare:production -- tests/legacy/MediaWiki-Outfiter.js` (29 lists and
settings compared):

| Area | Live wiki | Replacement |
| --- | --- | --- |
| Mounts | 262 (IDs 1-262) | the same 262 with the same IDs and settings, + 13 new (263-275) |
| Outfits 0-99 | 100 | the same |
| Other outfits 100-199 | 77 (100-176) | the same + Sugar Fairy, Silverfrost, Iceplume (177-179) |
| Player outfits 200+ | 36 (200-235) | the same + Omega Knight (236) |
| Creatures | none | 803 |
| Frame counts, delays, colour masks, addon / riding / female rules | | identical for every live item; 20 new entries for the new items |
| Link defaults (`outfiter_def`, `outfiter_def_template`), option names, colour table | | identical (the replacement adds `creature` / `cr`) |
| Sprite pages | the 619 the live lists use | those 619 + 821 new = 1440 |
| Interface | old two-column design | GitHub interface |
| Templates | OutfiterLink, MountLink (with the bugs above) | the same layout, fixed, + CreatureLink |
| Admin button | present (shown to everyone) | removed |

So existing links (`?o=..&m=..&c1=..`) and `{{Outfitter}}` template code show the same
items as before.

## 9. Decisions for the replacement

- A new folder, original untouched; no framework, no bundler.
- **Update by replacing pages, without a build step.** The build
  (`scripts/lib/bundle-core.js`) runs in Node.js and in the browser with byte-for-byte
  the same result (it carries its own SHA-256 for the build ids). The update page
  (`tools/wiki-update/`) makes `MediaWiki:Outfiter.js`, `MediaWiki:Outfiter.css` and
  the three templates from the files on GitHub. The standalone page builds itself the
  same way. The maintainer edits on the GitHub website, so nothing built is committed;
  there is nothing to keep up to date.
- **One script page and one stylesheet page**, the names Common.js already loads.
- **Safe changeover.** Fandom serves a changed script only after review, but a
  stylesheet at once. The new stylesheet limits every rule to the Outfitter of its
  own build (`#outfiter_container.ob-<build>`; the script adds that class), and
  carries the old stylesheet limited to the old script
  (`:where(#outfiter_container:not(.outfiter_v2))`, so its specificity is unchanged).
  The script carries its own stylesheet for any mismatch. Every combination was tested.
- **Templates** generated from the lists, in the live layout, with the two fixes. The
  admin button is not ported (maintainer's decision).
- **Sprite pages in bulk** with a console tool run by the maintainer on TibiaWiki
  (same site, so the wiki's own API and login; it downloads the files from GitHub
  Pages, which allows that: `access-control-allow-origin: *`, checked). It only
  creates missing pages, after confirmation.
- A typo in `outfitter-new-assets.js` (easy to make on the GitHub website) leaves out
  only the new items. The update page refuses to hand out pages until it is fixed, so
  it never reaches readers.
- `Template.js` is left alone (it renders `{{Outfitter}}` on many articles).

## 10. Test results

All results below were produced in this environment (Node 22.23.5, Chromium 158 via
Playwright 1.65.2), after `rm -rf node_modules && npm ci`:

| Check | Result |
| --- | --- |
| `npm ci` | 5 packages, 0 vulnerabilities |
| `npm audit` | 0 vulnerabilities |
| `npm run validate` | 0 errors, 1 warning (Vampiric_Essence, section 6) |
| `npm run build:check` | builds (version 2.0.0, build `dad5a74764db`); vendor/jquery.min.js up to date |
| `npm run test:unit` | **66/66 passed** (add-asset 12, asset rules 7, build 19, production comparison 6, checker 16, sprite pages 6) |
| `npm run test:e2e` | **192/192 passed** in 2.5 min (standalone page with jQuery 3.8.0) |
| `npm test` (all of the above) | passed, 2.5 min |
| Browser suite with jQuery 3.6.4, 3.7.1 and 4.1.0 (`OUTFITTER_JQUERY_FILE`) | **192/192 passed** with each (3.8.0: the default run above) |
| `npm run compare:production -- tests/legacy/MediaWiki-Outfiter.js` (the live script) | no item or setting lost or changed (section 8) |
| `npm run compare:production` against the original's `js/outfitter.js` and `js/outfitter-assets.js`, and against the first commit | original: no differences; first commit: the corrections listed in section 6 |
| Update page in the browser vs `npm run build` | script, stylesheet and the three templates byte-for-byte the same |
| Templates made from the live script's lists vs the live templates | the same, apart from the two fixes (section 7) |
| `access-control-allow-origin` of GitHub Pages (needed by the sprite page tool) | `*` |
| Folder exported alone from the commit (`git archive`, outside the repository), `npm ci && npm test` | passed: 64 unit + 156 browser tests; the 2 + 36 tests that compare with the original were skipped as designed |

The browser tests (`tests/e2e/`):

| File | Tests | What |
| --- | --- | --- |
| `regressions.spec.js` | 38 | The original's regression tests (ported) |
| `workflows.spec.js` | 19 | Every feature: lists, addons, colours, mount, creature, animation, floor, name, HP bar, zoom, downloads, links, template code, keyboard |
| `responsive.spec.js` | 35 + 6 phone | Layouts from 320 px to 1920 px, phone (Pixel 7 emulation): touch targets, pinned preview, swiping |
| `asset-helper.spec.js` | 13 + 1 phone | The Asset Helper for every item type, preview, downloads, publish steps, collection check |
| `new-assets.spec.js` | 7 | Broken / good blocks in `outfitter-new-assets.js`; a typo only hides the new items |
| `fandom.spec.js` | 27 | On the wiki-like page (`tests/harness/`): start-up through `mw.hook`, sprite page names and `action=raw` URLs, only `window.TibiaOutfitter` global, other scripts' globals and handlers untouched, script loaded early / late / twice, page without the element, same pixels as the standalone page despite the skin, layout follows the content column, missing or outdated stylesheet, sticky header, `overflow: hidden` column, re-render (no doubled handlers), `destroy()`, sprite redirects, missing sprite page, memory cache, the JSON page (valid, invalid, missing, wrong namespace) |
| `legacy.spec.js` | 4 | The changeover: the **live old script** with its own stylesheet vs with the new one: **0 different pixels** (and different without any stylesheet, so the check means something); the new script with the old stylesheet looks like with its own; a stylesheet of another build changes nothing |
| `wiki-update.spec.js` | 6 | The update page: same files as `npm run build`, Copy works, a typo or a broken block blocks copying; the sprite page tool (against an imitation of `mw.Api`) creates only missing pages, only after confirmation, and nothing when you say no |
| `parity.spec.js` | 36 | Pixel comparison with the original GitHub page at 1920x1080, 1440x1000, 1280x720, 1181x800, 1180x800, 1024x768, 768x1024, 390x844, 320x640 in 4 views: **0 different pixels** (the share-link box, which shows the page address, is masked), no script errors |

## 11. Not verified, and how to verify it

| Not verified | Why | How to verify |
| --- | --- | --- |
| Which of the 1440 sprite pages exist on TibiaWiki (821 are expected to be missing) | the wiki cannot be read from here | The sprite page tool lists them before creating anything |
| The sprite page tool against the real wiki (tested against an imitation of `mw.Api`), and whether a Fandom security rule blocks it from downloading the files from GitHub Pages | needs the real wiki | Run it; it stops after three failed downloads and says so. Otherwise use the list by hand |
| Fandom's review of this script, and how long it takes | needs Fandom | Special:JSPages after saving |
| That Fandom saves the stylesheet as it is (it uses container queries, `:has()`, `:where()`; MediaWiki does not filter site CSS, Fandom is not known to) | needs the real wiki | After saving, open `MediaWiki:Outfiter.css?action=raw` and compare with the update page; `TibiaOutfitter` warns in the console if the stylesheet does not match |
| Fandom's real skin and scripts (tested against an imitation, `tests/harness/`) | needs the real wiki | INSTALLATION.md, "Check" |
| Firefox and Safari | only Chromium is installed here | Open the Outfitter in Firefox (121+) and Safari (16+) once |
| FandomMobile | needs the real wiki | Expected not to run site JavaScript (as before) |
| `MediaWiki:Outfiter/Template.js` | not sent, not changed | `{{Outfitter}}` images on a few articles look as before |
| `npm run wiki:sprites` against the real MediaWiki API (only against a local imitation) | not allowed / refused here | Optional tool; the browser tool replaces it |

## 12. Changes to the original, and suggestions

The original Outfitter (its code, data and pages) was not changed. Two changes to the
repository's tooling were made at the maintainer's request (8 December 2026), after
the GitHub check had failed on every push, on `main` too:

- **`@playwright/test` 1.56.1 -> 1.65.2** in the root `package.json` /
  `package-lock.json`. GitHub's `ubuntu-latest` runner is now Ubuntu 26.04, and
  Playwright 1.56.1 refused to install its browser there ("Playwright does not support
  chromium on ubuntu26.04-x64"); 1.65.2 supports it. With 1.65.2 the original still
  passes everything: validation 0 errors, 35/35 unit tests, 118/118 browser tests
  (checked in a copy before changing the repository).
- **`.github/workflows/checks.yml`** has a second job, `Outfiter_Replacement`, which
  runs this folder's checks and tests on every push (validation, build check, unit and
  browser tests). A broken block or sprite file added on the GitHub website then shows
  as a red cross.

Small improvements the original could take over from the replacement if wanted:
Node >= 22 in `package.json`; jQuery 3.8.0 instead of the vendored
`js/vendor/jquery-3.7.0.min.js`; `.eq()` instead of `:eq()` (`js/outfitter.js:3127`);
the in-page message instead of `alert()` (`js/outfitter.js:3140`); scoping
`.list_el:hover` under `.outfiter` (`css/outfitter.css:269, 1129`); a look at the
`Vampiric_Essence` frame counts.
