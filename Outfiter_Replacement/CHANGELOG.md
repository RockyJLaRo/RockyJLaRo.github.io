# Changelog

All changes are relative to the original Outfitter in the repository root (the
GitHub page, commit `0fa3b41`), which is unchanged, and, where it says so, to the
Outfitter that was on TibiaWiki on 7 December 2026 (`tests/legacy/`).

## 2.0.0 - not yet installed

The first version of `Outfiter_Replacement/`: the GitHub interface as a drop-in
replacement for TibiaWiki's `MediaWiki:Outfiter.js` / `MediaWiki:Outfiter.css`,
updated by replacing pages, with no build step.

### Compared with the Outfitter on TibiaWiki

- The GitHub interface replaces the old two-column one.
- New: 803 creatures (option `cr`), 13 mounts, 3 other outfits, the player outfit
  Omega Knight. Every old outfit and mount keeps its number and settings; link
  defaults, option names and colours are the same, so old links show the same.
- New page `Template:CreatureLink`. `Template:OutfiterLink` and `Template:MountLink`
  are made by the update page instead of the old script's button. Fixed in the
  process: names with more than one underscore (`Lion of_War` never matched), and
  MountLink's missing space before its link text.
- Removed: the button "Update OutfiterLink and MountLink Templates" the old script
  added under the Outfitter. It was shown to every visitor (its rights check never
  ran) and wrote the broken names above.
- The old script's `alert()` pop-ups and its jQuery 4-incompatible `:eq()` are gone
  (see below); images no longer come from wiki files.

### Interface

- **Unchanged.** Same layout, controls, texts, images, colours, keyboard use, links
  and template code as the GitHub page. Checked pixel by pixel against the original
  at 9 window sizes from 320 x 640 to 1920 x 1080 and 4 views (default, outfit with
  addons/mount/floor/HP bar/name, creature, advanced options open): identical
  (`tests/e2e/parity.spec.js`).
- On the wiki the layout follows the width of the content column instead of the
  window, so the Outfitter fits next to Fandom's right rail. On the GitHub-style page
  the switch happens at the same window width as before (1181 px).
- Narrow layout on the wiki: the pinned preview starts below Fandom's sticky header
  (setting `sticky_offset_selectors`) and follows it while the header slides in and
  out.

### Wiki integration (new)

- One plain-ES5 script (`MediaWiki:Outfiter.js`) with settings, item lists, asset
  rules, the app and the start-up code; one stylesheet (`MediaWiki:Outfiter.css`).
- No build step: the build (`scripts/lib/bundle-core.js`) runs in the browser too. The
  update page (`tools/wiki-update/`) makes every wiki page from the files on GitHub
  with Copy buttons, and the standalone page builds itself from `src/`. Both give
  byte-for-byte what `npm run build` gives (tested). Nothing built is committed.
- The update page also makes the three link templates and has a sprite page tool:
  pasted into the console of a TibiaWiki page, it lists the missing sprite pages and,
  if you confirm, creates them from the files on GitHub (never changing existing
  pages).
- A typo in `src/js/outfitter-new-assets.js` (e.g. made on the GitHub website) leaves
  only the new items out, with the usual notice; the update page refuses to hand out
  pages until it is fixed.
- Only one global name, `window.TibiaOutfitter` (`version`, `build`, `init`,
  `destroy`). The original put `OutfiterSettings`, `OutfiterAssets`,
  `OutfiterNewAssets` and `OutfiterAssetRules` on `window`; they are now private.
- Starts through `mw.hook('wikipage.content')` (after `mediawiki.util` is loaded), so
  it also starts when the script arrives late, and again after the wiki re-renders
  the content (edit preview); the old instance is destroyed first.
- `destroy()` removes the interface and every event handler, timer and download the
  instance started outside its container.
- Loading the script twice does nothing the second time (console warning). Without
  jQuery it does nothing (console warning).
- Sprite sheets come from the wiki pages `Outfiter:<Folder>/<Name>` (`action=raw`,
  cache time setting `wiki_cache_seconds`, default 1 hour), with `#REDIRECT` pages
  followed (up to 2), on the GitHub page from `base64/` as before. The last 24 sheets
  are kept in memory (`memory_cache_items`).
- All interface images, the loading and the error image are built into the files
  (data: URIs). No relative URLs, nothing loaded from outside the wiki. (The
  original CSS used 13 `url('../images/...')` paths, the script `images/...` paths.)
- The stylesheet is built into the script as well: if `MediaWiki:Outfiter.css` is
  missing or from another version (`--outfiter-css-build` marker), the script adds
  its own copy and says so in the console.
- Safe to replace script and stylesheet at the same time, though Fandom reviews only
  the script: every rule of the new stylesheet is limited to an Outfitter of exactly
  its build (`#outfiter_container.ob-<build>`), and the old wiki stylesheet
  (`src/css/legacy-wiki.css`) is appended for the old script only. Tested pixel by
  pixel with the old wiki script (`tests/e2e/legacy.spec.js`).
- Optional: new items from a JSON page in the MediaWiki namespace
  (`data-new-items-page="MediaWiki:Outfiter/NewItems.json"` on the container), checked
  with the same rules as `outfitter-new-assets.js`; problems are shown, never fatal.

### CSS

- Every rule is scoped to `#outfiter_container` (exceptions: the floating help text
  `.outfiter_help_tip`, `.outfiter_template`, and the `html.outfiter-layout-*`
  classes), so nothing leaks into the wiki.
- Viewport `@media` breakpoints (1181 / 600 / 480 px) became container queries on
  the Outfitter's own box (1151 / 589 / 469 px - on the GitHub page the box is
  narrower than the window by the page padding, so the layout switches at the same
  window widths as before).
- The raised grey frame (from `css/page.css`, which is not on the wiki) is part of the
  Outfitter's stylesheet now (`.outfiter_frame`), with its own text styles.
- A block of `revert` rules undoes common skin styles (fonts, line height, margins,
  borders, button and input styles) inside the Outfitter, so it looks like the
  GitHub page inside a wiki skin.

### JavaScript fixes and clean-ups

- `:eq()` selector replaced by `.eq()` (removed in jQuery 4). Tested with jQuery
  3.6.4, 3.7.1, 3.8.0 and 4.1.0.
- "Browser not compatible" (no canvas support) is shown in the page instead of a
  blocking `alert()`.
- The help text is appended to `<body>` (so no `overflow: hidden` box of the skin
  clips it) and removed on `destroy()`.
- The layout check reads the stylesheet's decision (`--outfiter-layout`) instead of a
  second copy of the breakpoint in the script, and also notices the content column
  changing width without a window resize.
- Settings in `src/js/outfitter-settings.js` for the sprite source (`auto` / `wiki`
  / `files`), wiki page prefix, cache time, memory cache, sticky header selectors.

### Data

- Item lists, IDs, rules and all 1685 sprite files are identical to the original
  (275 mounts, 803 creatures, 216 outfits).
- `npm run build` also writes `dist/wiki/Outfiter-Template-data.js`: all lists in the
  old `MediaWiki:Outfiter.js` variable format, for comparison with
  `MediaWiki:Outfiter/Template.js`.

### Tools

- `scripts/compare-production.js` (`npm run compare:production`): compares a saved
  live `MediaWiki:Outfiter.js` / `Template.js` with this version: lost, renumbered or
  changed items, corrected names, link defaults, option names, colour table.
- `scripts/wiki-sprites.js` (`npm run wiki:sprites`): checks (read-only) that every
  sprite page exists on the wiki and matches; `upload` creates missing pages with a
  bot password (dry run unless `--write`, never touches redirects).
- `scripts/serve.js`: also serves the wiki-like test page (`/wiki/Outfitter`), the
  files the way MediaWiki's `action=raw` does, and the original at `/original/`.
- The Asset Helper (`tools/asset-helper/`) lists the steps on the GitHub website and
  on TibiaWiki (upload, paste the block, sprite page, update page).
- Tool scripts moved from `tools/` to `scripts/`; the app from `js/` to `src/js/`.

### Dependencies and tooling

- `@playwright/test` 1.56.1 -> 1.65.2; new dev dependencies `acorn` 8.19.0 (parsing
  for the ES5 check and the production comparison) and `jquery` 3.8.0 (the standalone
  page's copy, was a vendored 3.7.0). No runtime dependency on the wiki besides its
  own jQuery and `mediawiki.util`.
- Node.js 22 or newer (was 18; 18 and 20 are end-of-life).
- Tests: 66 unit tests and 192 browser tests (the ported originals plus the wiki-like
  page, the changeover from the old wiki script, the update page and the pixel
  comparison).
