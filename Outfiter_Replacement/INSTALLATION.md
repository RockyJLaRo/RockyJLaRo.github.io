# Installing the Outfitter on TibiaWiki

This replaces the Outfitter on TibiaWiki (tibia.fandom.com) with this version: the
interface of the GitHub page (rockyjlaro.github.io), built to run inside a wiki page.

**Nothing here has been done on the wiki.** Every step below is for you (a wiki
administrator) to review and carry out. Read section 1 before changing anything.

What could not be checked from here: the live wiki could not be read from this
environment (Fandom refused automated requests), so the current
`MediaWiki:Outfiter.js`, how it is loaded, and which sprite pages exist were not
compared with this version. Section 2 has the commands that do that comparison on
your computer, read-only.

What is known about the live wiki comes from search-engine excerpts of its pages
(not verified): the Outfitter page is [Outfiter](https://tibia.fandom.com/wiki/Outfiter);
the old page `Outfiter/Code` says it is no longer used and points to
`MediaWiki:Outfiter.js` and `MediaWiki:Outfiter.css`; `Category:Outfiter` holds the
sprite pages (`Outfiter:Male/...`, `Outfiter:Female/...`, `Outfiter:Mount/...`) and
also lists an older `MediaWiki:Custom Scripts/Outfiter/Outfiter.js`; pages such as
`NPC Outfitter Codes` link to the Outfitter with `Outfiter?o=...&c1=...`.

Contents:

1. [What changes on the wiki](#1-what-changes-on-the-wiki)
2. [Before you start (read-only checks)](#2-before-you-start-read-only-checks)
3. [Optional: try it on the wiki without affecting readers](#3-optional-try-it-on-the-wiki-without-affecting-readers)
4. [Install](#4-install)
5. [Check on the wiki](#5-check-on-the-wiki)
6. [Roll back](#6-roll-back)
7. [Later updates and new items](#7-later-updates-and-new-items)
8. [Fandom limitations and things to know](#8-fandom-limitations-and-things-to-know)

---

## 1. What changes on the wiki

| Wiki page | What to do | Copy from (this folder) |
| --- | --- | --- |
| `MediaWiki:Outfiter.js` | **Replace** the whole page | `dist/wiki/MediaWiki-Outfiter.js` |
| `MediaWiki:Outfiter.css` | **Replace** the whole page (create it if it does not exist) | `dist/wiki/MediaWiki-Outfiter.css` |
| `Outfiter` (the page that shows the Outfitter) | Make sure it contains the element below | `dist/wiki/Outfitter-page.wikitext` |
| `MediaWiki:Common.js` (or `MediaWiki:ImportJS`) | **Only if** nothing loads `MediaWiki:Outfiter.js` yet, or it is loaded on every page (section 4.4) | code in section 4.4 |
| `Outfiter:<Folder>/<Name>` sprite pages | **Create** the ones that are missing (section 2.4) | `base64/<Folder>/<Name>.txt` |
| `MediaWiki:Outfiter/NewItems.json` | Optional, new: add items without a script change (section 7.2) | `[]` to start with |
| `MediaWiki:Outfiter/Template.js` | Not replaced. Update its item lists only if items were added (section 7.3) | `dist/wiki/Outfiter-Template-data.js` |

The element the Outfitter page needs (the id must stay exactly like this):

```html
<div id="outfiter_container">Loading the Outfitter... (it needs JavaScript)</div>
```

Nothing has to be deleted. Do **not** delete sprite pages or the redirect pages
among them: old links and the `{{Outfitter}}` template use them.

### What the two files are

- `MediaWiki-Outfiter.js` (about 450 KB) is **one** script: settings, all item lists,
  the Outfitter, and the interface images and stylesheet built in. Plain ES5
  JavaScript (every MediaWiki version accepts it), no other files, no outside
  addresses. It adds one global name, `window.TibiaOutfitter`; everything else stays
  inside. It starts through `mw.hook('wikipage.content')`, so it also works after the
  page is re-rendered (edit preview), and it finds its sprite sheets on the pages
  `Outfiter:<Folder>/<Name>` with `action=raw` (redirects between sprite pages are
  followed, as before).
- `MediaWiki-Outfiter.css` (about 80 KB) is the stylesheet, images included. Every
  rule is inside `#outfiter_container`, so it cannot change the rest of the wiki
  (exceptions: the floating help text `.outfiter_help_tip`, `.outfiter_template`
  kept from the old stylesheet, and two classes the script puts on `<html>` while
  the Outfitter is shown). The layout follows the width of the Outfitter's own box
  (the content column), not the window.

If `MediaWiki:Outfiter.css` is missing or from another version, the script uses the
copy of the stylesheet that is built into it (and says so in the browser console).
So the Outfitter still looks right if only the script is updated, but install both.

`dist/wiki/BUILD-INFO.json` has the version, build id and SHA-256 checksums of both
files.

## 2. Before you start (read-only checks)

You need: a copy of this project, [Node.js](https://nodejs.org) 22 or newer, and in
this folder (`Outfiter_Replacement/`) once: `npm ci`.

### 2.1 Save what is live now (this is also your way back)

Open each address, save it (Ctrl+S) into a folder of your own, and note the
**revision id** of each page from its history (`?action=history`):

```
https://tibia.fandom.com/wiki/MediaWiki:Outfiter.js?action=raw
https://tibia.fandom.com/wiki/MediaWiki:Outfiter.css?action=raw
https://tibia.fandom.com/wiki/MediaWiki:Outfiter/Template.js?action=raw
https://tibia.fandom.com/wiki/MediaWiki:Common.js?action=raw
https://tibia.fandom.com/wiki/MediaWiki:Common.css?action=raw
https://tibia.fandom.com/wiki/MediaWiki:ImportJS?action=raw
https://tibia.fandom.com/wiki/Outfiter?action=raw
```

(the last one is the Outfitter page itself). Some of these pages may not exist; note
which ones do.

Also take screenshots of the Outfitter page and of 3-4 links into it (for example
from the page `NPC Outfitter Codes`), to compare after the change (section 5).

### 2.2 Find out how the Outfitter is loaded today

Search the saved `MediaWiki:Common.js`, `MediaWiki:ImportJS` and `MediaWiki:Common.css`
for `Outfiter`. Note:

- what loads `MediaWiki:Outfiter.js` (and on which pages: all pages, or only the
  Outfitter page), and whether the older `MediaWiki:Custom Scripts/Outfiter/Outfiter.js`
  is still loaded anywhere (it must not run next to the new script);
- where the Outfitter's styles are: `MediaWiki:Outfiter.css`, or rules like
  `.outfiter ...` inside `MediaWiki:Common.css`;
- whether the Outfitter page holds `<div id="outfiter_container">`. (The repository's
  first version, taken from the wiki script, used this id.) If the page uses a
  different element, use the one in section 1 instead.

### 2.3 Compare the item lists (nothing may be lost or renumbered)

The numbers in share links (`?o=3&m=5&cr=37`) and in the `{{Outfitter}}` template
are positions in the item lists. Compare the live script with this version:

```bash
npm run compare:production -- path/to/saved/MediaWiki-Outfiter.js
```

```bash
npm run compare:production -- path/to/saved/Template.js
```

- `OK: every live item is in the replacement with the same ID and settings, and the
  link settings are the same` - good.
- `PROBLEM(S)`: an item of the live wiki would be missing, have another number, or
  other frame settings. **Stop and look at each one** before installing. (Run against
  the repository's very first version, the tool lists the frame-count corrections
  made in the repository since then, e.g. `Omniphant` 8 -> 13 standing frames; the
  wiki may still have the old values.)
- Problems in `outfiter_def`, `outfiter_def_template`, `outfiter_opt_names` or
  `outfiter_color_t` are **link settings**: a link leaves out every value that equals
  the default, so if, for example, the live script has `facing: 1` and this version
  `facing: 2` (the default of the GitHub page), every old link without `f=` would
  show the outfit facing another way. A search excerpt of the old `Outfiter/Code` page
  shows `facing: 1` and `soft: true`; whether the live script still has them is
  unknown. If the live values differ: change `outfiter_def` and
  `outfiter_def_template` in `src/js/outfitter-app.js` to the live values (this also
  changes the GitHub page's starting view; the parity tests then report it), run
  `npm run build` and `npm test`, and compare again.
- `same ID but another name`: names corrected in the repository (e.g.
  `Liqour_Spirit` -> `Liquor_Spirit`). Links keep working, but this version asks for
  the sprite page with the **new** name, which must exist (next step).

### 2.4 Check the sprite pages

This version can ask for 1440 sprite pages. Check that each exists on the wiki and
shows the same picture as the file here (read-only, no account needed):

```bash
npm run wiki:sprites -- check
```

It ends with exit code 0 if every page can be used. It lists pages that are
**missing** (the item would show "could not be loaded"), not readable, broken
redirects, and pages whose picture differs (the wiki's picture is shown; decide
which one is right). If Fandom blocks the script ("not API data"), check a few pages
by hand: `https://tibia.fandom.com/wiki/Outfiter:Creature/Liquor_Spirit?action=raw`.

### 2.5 Test this version on your computer

```bash
npm test
```

runs the checks, unit tests and browser tests (they need Chromium:
`npx playwright install chromium` once). Then `npm start` and open:

- http://localhost:8080/ - the standalone page (looks exactly like the GitHub page),
- http://localhost:8080/wiki/Outfitter - a page that imitates a TibiaWiki article and
  loads the files the way the wiki does (`tests/harness/README.md` says what it can
  and cannot imitate).

## 3. Optional: try it on the wiki without affecting readers

To see this version on the real wiki before readers do, use your own user pages. This
only affects you (personal JavaScript must be enabled in your Fandom preferences).

1. Create `User:<You>/Outfitter.js` with the content of `dist/wiki/MediaWiki-Outfiter.js`
   and `User:<You>/Outfitter.css` with `dist/wiki/MediaWiki-Outfiter.css`.
2. Create `User:<You>/Outfitter test` with the element from section 1.
3. Add to `User:<You>/common.js`:

   ```js
   /* Outfitter test: only on my test page */
   if (mw.config.get('wgPageName') === 'User:<You>/Outfitter_test') {
       mw.loader.using('mediawiki.util').then(function () {
           mw.loader.load(mw.util.getUrl('User:<You>/Outfitter.css', { action: 'raw', ctype: 'text/css' }), 'text/css');
           mw.loader.load(mw.util.getUrl('User:<You>/Outfitter.js', { action: 'raw', ctype: 'text/javascript' }));
       });
   }
   ```

   (replace `<You>` with your user name; spaces become `_` in `wgPageName`).
4. Open the test page and go through section 5.

If the current site script is loaded on **every** page, it also runs on your test page
and both scripts draw into the same element; then this test does not work as is.

## 4. Install

Do the steps in this order. Use an edit summary such as
`Outfitter 2.0.0 (build e1001b053994) from Outfiter_Replacement` (the numbers are in
`dist/wiki/BUILD-INFO.json`).

### 4.1 Sprite pages first

Create the pages that section 2.4 listed as missing: for each, create
`Outfiter:<Folder>/<Name with spaces>` with the full text of
`base64/<Folder>/<Name>.txt` (it ends with `[[Category:Outfiter]]`).

With a bot password (Special:BotPasswords, "edit existing pages" and "create pages"):

```bash
npm run wiki:sprites -- upload
```

shows what it would create (a dry run). Then, with the bot password in the environment
(never in a file in the project):

```bash
WIKI_USER='YourName@BotName' WIKI_PASSWORD='...' npm run wiki:sprites -- upload --write
```

It only creates pages that do not exist (`--update` would also replace pages whose
picture differs; it never changes redirects), at most 50 per run (`--max`), one every
5 seconds (`--delay`). Fandom may ask scripts to identify themselves: set
`WIKI_USER_AGENT` (e.g. `TibiaOutfitterSprites/2.0 (User:YourName)`).

### 4.2 The stylesheet

Replace the whole content of `MediaWiki:Outfiter.css` with
`dist/wiki/MediaWiki-Outfiter.css` (create the page if it does not exist).

If section 2.2 found Outfitter rules in another place (e.g. `.outfiter ...` rules in
`MediaWiki:Common.css`), remove them there: the new stylesheet has everything, and old
rules could still reach the new interface (it uses the same class names). Keep rules
for `.outfiter_template` if the `{{Outfitter}}` images on articles need them and
`MediaWiki:Outfiter.css` is not loaded on articles.

### 4.3 The script

Replace the whole content of `MediaWiki:Outfiter.js` with
`dist/wiki/MediaWiki-Outfiter.js`. Copy the file exactly (open it in a text editor,
Ctrl+A, Ctrl+C); do not change it on the wiki - make changes in `src/` and build again.

On Fandom, site JavaScript is reviewed by Fandom staff before readers get it (see
Special:JSPages). Until the new revision is approved, readers keep getting the last
approved one, so the old Outfitter keeps working in the meantime.

### 4.4 Loading

If section 2.2 found that `MediaWiki:Outfiter.js` is already loaded **only** on the
Outfitter page, **change nothing here**.

If nothing loads it, or it is loaded on **every** page (for example through
`MediaWiki:ImportJS`), add this to `MediaWiki:Common.js`. The script is about 450 KB
(about 120 KB compressed), so it should only be loaded on pages that show the
Outfitter. (On other pages it would do nothing, but every reader would download it.)

```js
/* TibiaWiki Outfitter: load it only on pages that show it (Outfiter_Replacement/INSTALLATION.md) */
(function () {
    var loaded = false;
    mw.hook('wikipage.content').add(function ($content) {
        if (loaded || !$content.find('#outfiter_container').length) { return; }
        loaded = true;
        importArticles({ type: 'style', articles: ['MediaWiki:Outfiter.css'] });
        importArticles({ type: 'script', articles: ['MediaWiki:Outfiter.js'] });
    });
}());
```

`importArticles` is Fandom's loader. On a MediaWiki without it, replace the two
`importArticles` lines with:

```js
        mw.loader.using('mediawiki.util').then(function () {
            mw.loader.load(mw.util.getUrl('MediaWiki:Outfiter.css', { action: 'raw', ctype: 'text/css' }), 'text/css');
            mw.loader.load(mw.util.getUrl('MediaWiki:Outfiter.js', { action: 'raw', ctype: 'text/javascript' }));
        });
```

`MediaWiki:Common.js` is site JavaScript too, so this edit also goes through Fandom's
review.

Then remove the old loading line (from `MediaWiki:ImportJS` or `MediaWiki:Common.js`),
so the script is not loaded twice. (If it is loaded twice, the second copy does
nothing and says "loaded twice" in the console; it does no harm.) Remove it only once
the new loader is approved, so the Outfitter is never without a loader.

### 4.5 The Outfitter page

Make sure the page contains the element from section 1 (or copy
`dist/wiki/Outfitter-page.wikitext`). Text and templates around it can stay.

## 5. Check on the wiki

After the script is approved (or with Special:JSPages' test mode, or on your test page
from section 3). Reload the Outfitter page with **Ctrl+F5**, then:

1. Open the browser console (F12) and type `TibiaOutfitter.build`. It must show the
   build id from `dist/wiki/BUILD-INFO.json` (e.g. `e1001b053994`). No red errors
   from the Outfitter in the console.
2. `document.getElementById('outfiter-builtin-styles')` must give `null` - otherwise
   `MediaWiki:Outfiter.css` is not loaded or is another version (the console then says
   which).
3. Click through: an outfit with both addons, female, a mount, a creature, colours,
   the arrow buttons, zoom, Animation, Show Floor, name and HP bar, the Download
   buttons (PNG, GIF), Copy link, Template Code.
4. Open some old links, e.g. `?o=3&a1&a2&m=5`, `?o=105&cr=37`, and links from wiki
   articles (e.g. the page `NPC Outfitter Codes`). They must show the same item,
   facing and colours as before (compare with screenshots taken before the change).
5. Items whose names were corrected (section 2.3), e.g. Liquor Spirit, Devovorga
   (Immune), Mooh'tah Warrior, Noble Lion (Mount), Urmahlullu The Immaculate: they
   must show a picture, not "could not be loaded".
6. Narrow the window (or open the page on a tablet): the layout switches to the
   one-list-at-a-time layout when the content column is narrower than 1151 px, and
   the preview stays visible below Fandom's sticky header while scrolling.
7. On an article with `{{Outfitter}}` images: they still show (Template.js was not
   changed).
8. On a phone: Fandom's mobile skin is not expected to run site JavaScript, so the
   page may only show "Loading the Outfitter..." there, as with the old version.
   Check what it did before and after.

## 6. Roll back

Everything is a normal page edit, so every step can be undone from the page history:

1. `MediaWiki:Outfiter.js`: open the history, open the revision you noted in section
   2.1, **Edit**, **Save** (or "undo" the new edit). Fandom reviews this revision too;
   it was approved before, so ask for the review again if needed.
2. `MediaWiki:Outfiter.css`: restore the noted revision the same way (or delete the
   page if it did not exist before).
3. `MediaWiki:Common.js` / `MediaWiki:Common.css` / `MediaWiki:ImportJS`: restore the
   noted revisions, if you changed them.
4. The Outfitter page: restore the noted revision, if you changed it.
5. Sprite pages created in 4.1 can stay: the old version did not use them and they do
   no harm.

## 7. Later updates and new items

### 7.1 A change to the Outfitter itself

Change the files in `src/`, then `npm run build` (writes `dist/wiki/`) and `npm test`,
and replace `MediaWiki:Outfiter.js` / `MediaWiki:Outfiter.css` again (sections 4.2
and 4.3). `npm run build:check` tells you whether `dist/wiki/` matches `src/`.

### 7.2 New creatures, mounts and outfits

1. Prepare the item with the Asset Helper (`npm start`, then
   http://localhost:8080/tools/asset-helper/) or `node scripts/add-asset.js` - see
   `docs/MAINTAINING.md`.
2. Create its sprite page(s) `Outfiter:<Folder>/<Name>` on the wiki (section 4.1).
3. Make the item appear, either
   - **in the script**: add the block to `src/js/outfitter-new-assets.js`, run
     `npm run validate` and `npm run build`, and replace `MediaWiki:Outfiter.js`
     (needs Fandom's script review); or
   - **without a script change**: add `data-new-items-page="MediaWiki:Outfiter/NewItems.json"`
     to the element on the Outfitter page once:

     ```html
     <div id="outfiter_container" data-new-items-page="MediaWiki:Outfiter/NewItems.json">Loading the Outfitter... (it needs JavaScript)</div>
     ```

     and create `MediaWiki:Outfiter/NewItems.json` holding a JSON list (`[]` to start
     with). Each new item is one block in that list - the Asset Helper shows it as
     "JSON". Only pages in the MediaWiki namespace are accepted (only administrators
     can edit them). The blocks are checked like the ones in
     `src/js/outfitter-new-assets.js`: a broken block is skipped with a notice above
     the Outfitter; everything else keeps working. Move the items into
     `src/js/outfitter-new-assets.js` at the next script update and empty the list.
     (That this JSON page needs no script review is expected, because it is data and
     not JavaScript, but check it with Fandom.)
4. Keep the wiki's own lists in step, as before: `MediaWiki:Outfiter/Template.js` (the
   `{{Outfitter}}` images; `dist/wiki/Outfiter-Template-data.js` has all lists in its
   format - compare with `npm run compare:production -- <saved Template.js>`) and the
   templates the old script mentions (`Template:OutfiterLink`, `Template:MountLink`,
   `Template:CreatureLink`).

## 8. Fandom limitations and things to know

- **Script review.** Changes to `MediaWiki:*.js` reach readers only after Fandom's
  review. CSS pages are not reviewed (as far as known). Plan updates with that delay.
- **Mobile skin.** FandomMobile does not run site JavaScript (as far as known): the
  Outfitter works in the desktop view, on tablets and phones too, but not in the
  mobile skin. Nothing in a site script can change that.
- **Caching.** Sprite pages are read with `maxage`/`smaxage` = 3600 s (setting
  `wiki_cache_seconds` in `src/js/outfitter-settings.js`), so a corrected sprite page
  can take up to an hour to reach everyone. Each visitor also keeps the last 24
  sprite sheets in memory while the page is open (`memory_cache_items`).
- **Browsers.** The layout uses CSS container queries (Chrome/Edge 105+, Firefox
  110+, Safari 16+). The original already needed `:has()` (Chrome/Edge 105+,
  Firefox 121+, Safari 15.4+), so only Safari 15.4-15.6 is newly left out; there the
  Outfitter works but the layout is not arranged.
- **jQuery.** It uses the wiki's own jQuery. Tested with jQuery 3.6.4, 3.7.1, 3.8.0
  and 4.1.0 (the local test suite).
- **Skin styles.** The stylesheet undoes common skin rules inside the Outfitter (so it
  looks like the GitHub page; tested against an imitation skin). A Fandom rule that is
  more specific than `#outfiter_container div`, or uses `!important`, would still get
  through - check the look in section 5.
- **Sticky header.** In the narrow layout the preview is pinned below fixed bars at
  the top of the window. Which bars count is the setting `sticky_offset_selectors`
  (`.fandom-sticky-header, .global-top-navigation`); if Fandom renames them, the
  preview may slide under the header until the setting is updated. If a column of
  the page hides overflow, the preview simply scrolls with the page.
- **Wide layout.** The side-by-side layout needs 1151 px of content width. With
  Fandom's right rail the content column is usually narrower, so most desktop readers
  get the narrow layout; with the rail collapsed or a wide window they get the wide
  one. This follows the column automatically.
- **Outfitter page name.** Share links point to the page the Outfitter is on
  (`location`), so they keep working if the page is moved; old links to the old name
  keep working through the redirect MediaWiki leaves.
