# Updating the Outfitter on TibiaWiki

The Outfitter on TibiaWiki (tibia.fandom.com/wiki/Outfiter) is updated by **replacing
pages**. Nothing else on the wiki has to change:

| Page | What to do |
| --- | --- |
| `MediaWiki:Outfiter.js` | replace the whole page |
| `MediaWiki:Outfiter.css` | replace the whole page |
| `Template:OutfiterLink` | replace the whole page |
| `Template:MountLink` | replace the whole page |
| `Template:CreatureLink` | replace the whole page (create it the first time) |
| `Outfiter:<Folder>/<Name>` | create the sprite page of every new outfit, mount and creature |

The text of every page comes from the **update page**. It makes the pages from the
Outfitter's files on GitHub at the moment you open it, so an item added on the GitHub
website a minute ago is included. You don't need to build anything.

> **Update page:** https://rockyjlaro.github.io/Outfiter_Replacement/tools/wiki-update/
> (it exists once this folder is on the `main` branch; GitHub publishes the site from there)

Nothing in this folder changes TibiaWiki by itself. You save every page.

Contents:

1. [The first update (from the old Outfitter)](#1-the-first-update-from-the-old-outfitter)
2. [Every later update](#2-every-later-update)
3. [Check](#3-check)
4. [Roll back](#4-roll-back)
5. [Good to know](#5-good-to-know)
6. [For people with Node.js](#6-for-people-with-nodejs)

---

## 1. The first update (from the old Outfitter)

What is on the wiki now was checked against this version (from the pages saved on
7 December 2026, kept in `tests/legacy/`):

- **Every outfit and mount of the old Outfitter keeps its number and settings**, and the
  link defaults, option names and colours are the same. Existing links such as
  `Outfiter?o=16&f=2&c1=78` and the `{{Outfitter}}` images on articles show the same
  as before.
- **New:** 803 creatures (the old Outfitter had none), 13 mounts, 3 other outfits
  (Sugar Fairy, Silverfrost, Iceplume) and the player outfit Omega Knight. They need
  821 new sprite pages (803 creatures, 13 mounts, 3 others, Omega Knight male and
  female), unless some exist already.
- `MediaWiki:Common.js` loads `MediaWiki:Outfiter.js` and `MediaWiki:Outfiter.css` on the
  page Outfiter. That stays as it is. So do the Outfiter page (its
  `<div id="outfiter_container">` is used as before) and `MediaWiki:Outfiter/Template.js`.
- The button "Update OutfiterLink and MountLink Templates" that the old script added
  under the Outfitter is gone. The templates now come from the update page.
  (The button was shown to every visitor, not only administrators, and it wrote
  names such as `Lion of_War`, which never matched.)

### Step 1: merge this folder into `main`

On GitHub, merge the branch with `Outfiter_Replacement/` into `main` (for example with
a pull request). This changes nothing on the current GitHub page or on TibiaWiki. It
publishes the folder, so the update page exists. Wait 1-2 minutes, then open the update page.

### Step 2: create the sprite pages

Do this first, so the new items work as soon as readers get the new script.

1. On the update page, in "3. Sprite pages", press **Copy the sprite page tool**.
2. Open any TibiaWiki page while logged in, open the browser console (F12 →
   **Console**), paste, press Enter. Chrome may first ask you to type `allow pasting`.
3. The tool checks all 1440 sprite pages and lists the missing ones in the console.
   It asks before creating anything. If you agree, it creates them one every 2
   seconds from the files on GitHub (821 pages take about half an hour). Keep the tab
   open; reload it to stop. It never changes a page that exists, so you can run it
   again at any time. Then it only creates what is still missing.

The pages are created under the account you are logged in with. With a bot account
they stay out of Recent Changes. If the tool says the files cannot be downloaded,
create the pages by hand from the list below the tool ("Copy text", then the page
name, paste, save).

### Step 3: replace the script and the stylesheet

On the update page, for `MediaWiki:Outfiter.js` and `MediaWiki:Outfiter.css`: press
**Copy**, then **Open the page to edit**. On TibiaWiki select everything in the edit
box (Ctrl+A), paste (Ctrl+V) and save. Use an edit summary such as
`Outfitter 2.0.0, build <build>` (the build is shown on the update page).

You can save both at the same time, in either order. Fandom serves a changed script
only after its review (submit it on **Special:JSPages**), while the stylesheet is live
at once. That is safe in both directions:

- the old script with the new stylesheet looks exactly as before: the new stylesheet
  contains the old one, applied to the old script only;
- the new script with any other stylesheet uses the copy of its own stylesheet that is
  built into it.

Both were tested pixel by pixel (`tests/e2e/legacy.spec.js`).

### Step 4: replace the link templates

Same steps for `Template:OutfiterLink` and `Template:MountLink`. Create
`Template:CreatureLink` (a new page, same kind as MountLink:
`{{CreatureLink|Rat}}` links to the Outfitter with the Rat selected). Compared with the
current templates only two things change, besides the new entries:

- names with more than one underscore now match (`Lion of War`, `Hand of the
  Inquisition`, `Black Sheep (Mount)`, ...; they fell back to Citizen / None before);
- MountLink has a space before its link text, so it shows "Outfiter" instead of a
  bare numbered link.

If creature pages should link to the Outfitter, use `{{CreatureLink|...}}` in the
creature infobox the way `Template:Infobox Mount` uses MountLink. That part is up
to you.

### Step 5: check

See section 3, once Fandom has approved the script.

## 2. Every later update

1. Add the new items on GitHub, as before, with the Asset Helper
   (https://rockyjlaro.github.io/Outfiter_Replacement/tools/asset-helper/; guide:
   [docs/MAINTAINING.md](docs/MAINTAINING.md)). It gives you the sprite file to upload
   into `Outfiter_Replacement/base64/<Folder>/` and the block to paste into
   `Outfiter_Replacement/src/js/outfitter-new-assets.js`.
2. Open the update page (wait 1-2 minutes after the commit). If it shows a problem at
   the top (for example a typo in `outfitter-new-assets.js`), fix that first. Until
   then it does not let you copy the pages.
3. Create the new items' sprite pages: the sprite page tool (it only creates what is
   missing), or by hand from the list. The list starts with the items in
   `outfitter-new-assets.js`.
4. Replace `MediaWiki:Outfiter.js`, `MediaWiki:Outfiter.css` and the three templates
   (sections 1.3 and 1.4).

The GitHub page (https://rockyjlaro.github.io/Outfiter_Replacement/) shows a new item
as soon as GitHub has published the commit, without any build step. It runs the same
files the update page gives you, so you can check an item there first.

## 3. Check

1. Open https://tibia.fandom.com/wiki/Outfiter and reload with **Ctrl+F5**.
2. Open the console (F12) and type `TibiaOutfitter.build`. It must show the build the
   update page showed. If it says `TibiaOutfitter is not defined`, the old script is
   still served: Fandom has not approved the new one yet.
3. No red errors from the Outfitter in the console.
4. Click through: an outfit with addons, female, a mount, a creature, colours, the
   arrow buttons, zoom, Animation, Show Floor, name and HP bar, the download buttons,
   Copy link, Template Code.
5. Old links still show the same, e.g. from the page NPC Outfitter Codes, and
   `{{OutfiterLink|Jester}}` / `{{MountLink|Donkey (Mount)}}` on a template preview.
6. A new item shows a picture, not "could not be loaded" (otherwise its sprite page
   is missing; run the sprite page tool again).

## 4. Roll back

Every step is a normal page edit, so each one can be undone from the page history
(open the page's history, the revision before yours, Edit, Save). The pages as they
were before this version are also in `tests/legacy/` and `src/css/legacy-wiki.css`.

- `MediaWiki:Outfiter.js`: restoring the old revision also goes through Fandom's
  review (it was approved before).
- `MediaWiki:Outfiter.css`: you can roll it back alone. The new stylesheet keeps the
  old script's look, and the new script brings its own stylesheet.
- Templates: restore the old revisions; delete `Template:CreatureLink` if no page uses
  it.
- Sprite pages: they can stay. The old script never asks for them.

## 5. Good to know

- **Script review.** Readers get a changed `MediaWiki:Outfiter.js` only after Fandom's
  review. Until then they have the old script, which keeps its look.
- **What the script is.** One file (about 450 KB, about 120 KB compressed) with the
  item lists, the Outfitter and its images built in. It uses the wiki's own jQuery,
  loads nothing from outside the wiki, and adds one global name,
  `window.TibiaOutfitter`. The sprite pages are read with `action=raw` and may be
  cached for up to an hour (`wiki_cache_seconds` in `src/js/outfitter-settings.js`), so
  a corrected sprite page can take that long to reach everyone.
- **What the stylesheet is.** One file (about 105 KB, images built in). Its rules
  reach only the Outfitter of exactly its own version, plus, for the old script, the
  old stylesheet. Nothing else on the wiki is affected.
- **Layout.** The Outfitter follows the width of the content column, not the window:
  side by side from 1151 px of content width, otherwise one list at a time with the
  preview pinned below Fandom's sticky header.
- **Phones.** Fandom's mobile skin does not run site JavaScript, so it shows the
  Outfiter page without the Outfitter (as before). The desktop view works on phones
  and tablets.
- **Browsers.** Chrome / Edge 105+, Firefox 121+, Safari 16+. Tested here: Chromium,
  with jQuery 3.6.4, 3.7.1, 3.8.0 and 4.1.0.
- **Template.js.** `MediaWiki:Outfiter/Template.js` (the `{{Outfitter}}` images on
  articles) keeps its own copy of the lists. The old Outfitter worked the same way, and
  this update does not touch it.
- **The sprite page tool** downloads the files from GitHub Pages
  (`access-control-allow-origin: *`, checked). If a Fandom security rule ever blocks
  that, it stops after three failed downloads and says so; then use the list by hand.

## 6. For people with Node.js

Not needed for updates, but available: `npm ci` once in this folder, then

```bash
npm run build
```

writes every page into `dist/wiki/` (the same files as the update page, byte for byte).

```bash
npm run compare:production -- path/to/saved/MediaWiki-Outfiter.js
```

compares a saved live script with this version (items, numbers, link settings).
Against `tests/legacy/MediaWiki-Outfiter.js` it reports: no item lost or changed.

```bash
npm run wiki:sprites -- check
```

checks the sprite pages through the wiki's API. `upload --write` with a bot password
creates missing ones. Fandom may refuse such scripts; the sprite page tool in the
browser does not have that problem.

```bash
npm test
```

runs all checks and tests (see [README.md](README.md)).
