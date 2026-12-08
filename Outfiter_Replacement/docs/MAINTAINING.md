# Maintaining the Outfitter (Outfiter_Replacement)

This guide explains how to add creatures, mounts and outfits **without editing any
program code**, how to check them, and how to get them onto TibiaWiki and the
GitHub page. It is written for people who are comfortable with a computer but are
not programmers; section 11 has the notes for developers.

Installing this version on the wiki for the first time: [INSTALLATION.md](../INSTALLATION.md).

Contents:

1. [The short version](#1-the-short-version)
2. [Where is my change?](#2-where-is-my-change)
3. [Prepare the sprite sheet](#3-prepare-the-sprite-sheet)
4. [Add an item with the Asset Helper](#4-add-an-item-with-the-asset-helper)
5. [Add an item with one command](#5-add-an-item-with-one-command)
6. [The block in src/js/outfitter-new-assets.js](#6-the-block-in-srcjsoutfitter-new-assetsjs)
7. [Check your work](#7-check-your-work)
8. [Undo a mistake](#8-undo-a-mistake)
9. [Troubleshooting](#9-troubleshooting)
10. [Which files to edit](#10-which-files-to-edit)
11. [For developers](#11-for-developers)

---

## 1. The short version

Every new creature, mount or outfit needs exactly two things:

1. its **sprite sheet** (the picture): in the project the file
   `Outfiter_Replacement/base64/<Folder>/<Name>.txt`, on TibiaWiki the page
   `Outfiter:<Folder>/<Name>` (the same text), and
2. a small **block** of settings at the end of
   `Outfiter_Replacement/src/js/outfitter-new-assets.js`.

The **Asset Helper** makes both for you and checks them:
https://rockyjlaro.github.io/Outfiter_Replacement/tools/asset-helper/
(once this folder is on the `main` branch; or `npm start` on your computer).

1. Prepare a PNG sprite sheet (section 3).
2. Open the Asset Helper. Choose what you are adding, type the name, choose the PNG.
3. Read the checks in step 5 of the page. Fix every line marked "Problem".
4. Press **Show preview** and look at your item in the Outfitter (walking, addons,
   colours, female).
5. Download the sprite file(s) and copy the block (step 6 of the page).
6. On the GitHub website: upload the file(s), paste the block, commit (section 4.3).
7. On TibiaWiki: create the sprite page(s), then replace the Outfitter's pages with
   what the update page gives you
   (https://rockyjlaro.github.io/Outfiter_Replacement/tools/wiki-update/;
   [INSTALLATION.md](../INSTALLATION.md), section 2).

No build step and no Node.js needed. You never edit `src/js/outfitter-app.js` or
`src/js/outfitter-assets.js` for this.

## 2. Where is my change?

| Stage | Where it is | Who sees it |
| --- | --- | --- |
| **Preview** | Only inside the Asset Helper page (lost when you reload it) | Only you |
| **Committed on GitHub** | The repository; on the `main` branch also the GitHub page (`/Outfiter_Replacement/`) and the update page, about 1-2 minutes later | Everyone who opens the GitHub page |
| **Sprite page on TibiaWiki** | `Outfiter:<Folder>/<Name>` saved | Nobody yet: the wiki's script does not list the item until it is replaced |
| **Script on TibiaWiki** | `MediaWiki:Outfiter.js` replaced and **approved** by Fandom's script review | Everyone on the wiki (sprite pages may be cached for up to an hour) |

The Asset Helper and the update page never save or publish anything by themselves.

## 3. Prepare the sprite sheet

A sprite sheet is **one PNG image** made of **64 x 64 pixel frames**.

- **Columns** are the four directions, always in this order:
  **North, East, South, West**.
- **Rows** are the animation frames: first the standing frame(s), then the walking
  frames. A normal sheet has **1 standing + 8 walking = 9 rows**.
- Pure magenta (`#FF00FF`) counts as transparent.
- Only **PNG** is accepted (not JPG, GIF or WebP).

| What | Width | Rows for each animation frame |
| --- | --- | --- |
| Creature / mount | 256 px (4 directions) | 1 |
| Creature / mount that can be recoloured | 512 px (each direction followed by its colour mask) | 1 |
| Creature with addons | 256 or 512 px | base row, then addon 1 row, then addon 2 row (if it has one) |
| Player outfit | 512 px (each direction followed by its colour mask) | 6: base, addon 1, addon 2, then the same three while riding |
| Outfit without addons / without riding | 512 px | 3 without addons; 3 without riding rows; 1 without both |

Colour masks use pure colours to mark the parts that can be recoloured:
yellow = Head, red = Primary, green = Secondary, blue = Detail.

So a normal creature sheet is **256 x 576 px** (9 rows x 64 px) and a normal player
outfit sheet is **512 x 3456 px** (9 frames x 6 rows x 64 px). Player outfits need
**two** sheets: male and female (unless the outfit has no female version).

The Asset Helper reads the size of your sheet and fills in the frame counts, colour
masks, addons and riding rows it can work out. **Always check them in the preview** -
a wrong guess shows as blank or jumping frames.

## 4. Add an item with the Asset Helper

### 4.1 Open it

On the GitHub page: https://rockyjlaro.github.io/Outfiter_Replacement/tools/asset-helper/

Or on your computer: install **Node.js** (the "LTS" version, 22 or newer) from
https://nodejs.org, get a copy of the project (e.g. GitHub Desktop: *File -> Clone
repository*), open a terminal in the folder `Outfiter_Replacement`, run `npm ci` once
and `npm start` each time, then open http://localhost:8080/tools/asset-helper/ (stop
with Ctrl+C). Opening the file by double-clicking does **not** work (browsers block
loading the sprite files).

### 4.2 Prepare it

1. **Step 1:** choose *Creature*, *Mount*, *Player outfit* or *Other outfit*
   (NPC / monster outfits; IDs 100-199, there are only a few free places).
2. **Step 2:** type the name as on TibiaWiki, e.g. `Example Creature`. Spaces become
   underscores (`Example_Creature`); capital letters matter.
3. **Step 3:** choose the PNG sheet (player outfit: male sheet, and the female sheet if
   it has a female version). An existing `.txt` sprite file works too.
4. **Step 4:** check the settings the page filled in (table in section 6).
5. **Step 5:** read the checks. **OK** - fine; **Note** - works, but have a look;
   **Problem** - must be fixed (the save step stays hidden until then).
6. Press **Show preview**. The real Outfitter opens inside the page with your item
   selected and animated. Try the addons, the female version, colours and a mount.

### 4.3 Publish it

Step 6 of the page gives you the sprite file(s) to download and the block to copy, and
lists these steps with links:

**On the GitHub website and TibiaWiki** (you need write access to the repository)

1. Open the folder `Outfiter_Replacement/base64/<Folder>` on GitHub (the page links
   there: **Add file -> Upload files**), drop the downloaded file in and press
   **Commit changes**. A player outfit has two files called `<Name>.txt`: the male one
   goes into `base64/Male`, the female one into `base64/Female` (the buttons say
   which is which; if your browser renamed one to `<Name> (1).txt`, rename it back).
   - **GitHub replaces an existing file without asking.** The Asset Helper warns you
     if the name is taken; then choose another name.
2. Open `Outfiter_Replacement/src/js/outfitter-new-assets.js` on GitHub (pencil =
   edit), paste the block on a new line **just above the last line `];`** and press
   **Commit changes** (message e.g. "Add Example Creature").
3. On TibiaWiki create the sprite page(s) `Outfiter:<Folder>/<Name>` (the page links
   there): paste the whole text of the downloaded `.txt` file and save. For many at
   once: the sprite page tool on the update page.
4. After 1-2 minutes open the update page and replace `MediaWiki:Outfiter.js`,
   `MediaWiki:Outfiter.css` and the link templates (INSTALLATION.md, section 2). If it
   shows a problem at the top, fix that first (section 7).
5. Check: the GitHub page shows the item at once (reload with Ctrl+F5); TibiaWiki once
   Fandom has approved the script.

**On your computer** (Node.js)

1. Save the downloaded file(s) into `Outfiter_Replacement/base64/<Folder>/`.
2. Open `src/js/outfitter-new-assets.js` in a text editor and paste the block on a new
   line **just above the last line `];`**.
3. `npm run validate` (must end with `0 error(s)`), look at it with `npm start`, then
   commit and push the new file(s) and `src/js/outfitter-new-assets.js`. Then steps 3-5
   above.

**Two people adding items at the same time?** Both may get the same ID. The second
one is then skipped with a notice ("uses ID 788, which already belongs to ...").
Change the `id` of the item that is not working yet to the next free number shown in
the notice (it was never shown anywhere, so changing it is safe).

## 5. Add an item with one command

`scripts/add-asset.js` writes the sprite file(s), adds the block and runs the full
checker - and undoes everything if anything is wrong:

```bash
node scripts/add-asset.js --type creature --name "Example Creature" --image path/to/sheet.png
```

```bash
node scripts/add-asset.js --type mount --name Example_Mount --image path/to/mount.png
```

```bash
node scripts/add-asset.js --type outfit --name Example_Outfit --image male.png --female-image female.png --female yes
```

Settings you leave out are worked out from the sheet size and printed. Useful
options: `--standing N --walking N` (frame counts), `--colourisable`,
`--addons none|addon_1|both|one_at_a_time`, `--female yes|no`, `--can-ride yes|no`,
`--female-name NAME`, `--note "where the sprite comes from"`, and `--dry-run` (only
check, write nothing). `node scripts/add-asset.js --help` lists them all. It never
overwrites an existing sprite file. Afterwards: commit and push, then the wiki steps of
section 4.3.

## 6. The block in src/js/outfitter-new-assets.js

Each new item is one block. Text goes in `'single quotes'`; `true`, `false` and
numbers have no quotes; every block ends with `},`. The top of
`src/js/outfitter-new-assets.js` repeats this table.

Creature:

```js
    {
        type: 'creature',
        id: 788,                    // the next free creature ID
        name: 'Example_Creature',   // file: base64/Creature/Example_Creature.txt
    },
```

Mount:

```js
    {
        type: 'mount',
        id: 263,                    // the next free mount ID
        name: 'Example_Mount',      // file: base64/Mount/Example_Mount.txt
        colourisable: true,         // only if the sheet is 512 px wide with colour masks
    },
```

Player outfit:

```js
    {
        type: 'outfit',
        id: 236,                    // the next free outfit ID (200 or more)
        name: 'Example_Outfit',     // files: base64/Male/Example_Outfit.txt + base64/Female/Example_Outfit.txt
        female: true,
        addons: 'both',
        can_ride_mount: true,
    },
```

The IDs above are examples only - the Asset Helper, `scripts/add-asset.js` and the
checker all tell you the next free ID.

| Field | Needed for | Values | Default |
| --- | --- | --- | --- |
| `type` | all, **required** | `'creature'`, `'mount'`, `'outfit'` (player outfit, IDs 200+), `'other_outfit'` (NPC / monster outfit, IDs 100-199) | - |
| `id` | all, **required** | the next free number of that type | - |
| `name` | all, **required** | file name without `.txt`; letters, digits and `_ ( ) ' -`, no spaces | - |
| `standing_frames` | optional | rows of standing animation, `0` or more | `1` |
| `walking_frames` | optional | rows of walking animation | `8` |
| `colourisable` | creature, mount | `true` if the sheet is 512 px wide with colour masks | `false` |
| `addons` | creature: optional | `'none'`, `'addon_1'`, `'both'`, `'one_at_a_time'` | `'none'` |
| `addons` | outfits: **required** | `'both'`, `'none'`, `'one_at_a_time'` | - |
| `female` | outfits: **required** | `true` (has a female sprite) or `false` | - |
| `can_ride_mount` | outfits: **required** | `true` (sheet has riding rows) or `false` | - |
| `female_name` | outfits, optional | female display name, e.g. `'Example_Outfitwoman'` | same name |
| `separate_female_file` | other_outfit, optional | `true` if the female sheet is `<Name>_Female.txt` | `false` |
| `standing_delays_ms` | optional | one delay per standing frame, e.g. `[500, 100, 100]` | normal speed |
| `standing_delay_ms`, `walking_delay_ms` | creature, optional | milliseconds per frame, e.g. `100` | normal speed |
| `walking_delays_ms` | creature, optional | one delay per walking frame | normal speed |
| `note` | optional | any text, e.g. where the sprite comes from (not shown in the Outfitter) | - |

Rules:

- **IDs follow each other**, no gaps, no repeats. **IDs are permanent**: they are used
  in shared links (`?cr=788`) and by the `{{Outfitter}}` template. Never change or
  reuse the ID of a published item.
- **Names are unique within a type** (capital letters do not count). A mount may have
  the same name as a creature; TibiaWiki usually adds `_(Mount)` to the mount.
- **The name must match the sprite file / page exactly**, including capital letters.
  On the wiki, `_` and spaces are the same (`Outfiter:Creature/Example Creature`).
- **Add new blocks at the end**, after the last `},`.

## 7. Check your work

| Where | How | Checks |
| --- | --- | --- |
| Asset Helper, step 5 | automatic while you fill in the page | the new item: name, ID, sheet size, settings |
| Asset Helper, "Check the collection" | **Check new items** (fast) or **Check every sprite file** (downloads about 120 MB) | the items and sprite files of the copy you opened |
| Your computer | `npm run validate` | every list, rule, block and sprite file in the project (changes nothing) |
| Update page | at the top, when you open it | a typo or a broken block in `src/js/outfitter-new-assets.js` (then it does not let you copy the pages) |
| TibiaWiki | the sprite page tool (update page) | which sprite pages are missing on the wiki |
| Your computer | `npm test` | everything above that runs locally, plus the unit and browser tests |

**Problems** (errors) are things users would see broken: a missing or unreadable
file, a sheet that is too small for its settings, a duplicate name or ID. **Notes**
(warnings) still work but deserve a look, e.g. a sheet with more rows than the
settings use.

| Message | What to do |
| --- | --- |
| `uses ID 788, which already belongs to creature '...'` | Use the next free ID the message names. |
| `uses ID 790 but the next free ID is 789` | IDs must follow each other. If a block before it was skipped, fix that one first. |
| `has the same name as existing creature '...'` | Pick another name (TibiaWiki often adds `_(Mount)` etc.). |
| `name contains a space` | Use underscores: `Example_Creature`. |
| `is missing the required field 'female'` | Outfits need `female`, `addons` and `can_ride_mount`. |
| `has the field 'colorisable', which is not used ...` | Spelling mistake in a field name; the message lists the allowed ones. |
| `colourisable must be true or false (without quotes)` | Write `true`, not `'true'`. |
| `base64/Creature/X.txt is missing` | Add the sprite file, or fix the spelling of the name. |
| `the sheet has 2 rows of 64px but the rules need 9` | Frame counts or addon settings do not fit the sheet. |
| `the sheet is 256px wide but should be 512px` | Colour masks / outfit sheets are 512 px wide; plain creature and mount sheets 256 px. |
| `This file is not a PNG image` | Save the sheet as PNG. |
| `has a typo (...), so the new items in it are left out` (update page, browser console) | A missing comma or quote in `src/js/outfitter-new-assets.js`. The Asset Helper's **Check new items** or `npm run validate` names the line. |
| `Out of date (run "npm run build" and commit the result)` (from `npm test` / `npm run build:check`) | After changing the jQuery version: run `npm run build` and commit `vendor/jquery.min.js`. |

## 8. Undo a mistake

**Nothing is lost by a broken block.** The Outfitter skips it, shows a short notice
above the Outfitter and keeps working for all other items. Fix the block (or remove
it) and publish again.

- **Wrong settings:** edit the block; changing settings is safe, the ID stays.
- **Wrong picture:** replace the sprite page / file with the corrected text.
- **The item should not have been added at all, and it is the last one of its type:**
  remove its block (and its file). Only soon after publishing - once people use the
  link (`?cr=788`), that ID will show the next item added instead.
- **On the wiki:** every page has a history; open it and restore the previous
  revision (INSTALLATION.md, section 6).
- **In the project:** revert the commit (GitHub: **Revert** on the merged pull request;
  GitHub Desktop: History -> right-click -> **Revert changes in commit**; command
  line: `git revert <commit-id>`).

Never delete or reorder items in the middle of a list - that changes the IDs of all
items after it and breaks existing links.

## 9. Troubleshooting

| Problem | Likely cause and fix |
| --- | --- |
| A notice above the Outfitter says "newly added item could not be added" | A block has a problem; the notice (or the browser console, F12, or the Asset Helper's **Check new items**) says which. Everything else still works. |
| The item shows the error picture and "could not be loaded" | Its sprite page / file is missing, misspelled (capital letters!) or damaged. On the wiki: run the sprite page tool (update page); it lists every missing page. |
| Some animation frames are blank or jump | Frame counts or addon settings do not fit the sheet. Check the preview and step 5 of the Asset Helper. |
| A change to `MediaWiki:Outfiter.js` is not on the wiki | Fandom has not approved it yet (Special:JSPages), or your browser has the old one: Ctrl+F5. Check `TibiaOutfitter.build` in the console (F12). |
| A corrected sprite page still shows the old picture | Sprite pages may be cached for up to an hour (`wiki_cache_seconds`). |
| The console says "The Outfitter stylesheet on this page is from another version" | `MediaWiki:Outfiter.css` is not from the same update as `MediaWiki:Outfiter.js` (normal while Fandom reviews a new script). Otherwise copy both from the update page again. (The Outfitter still looks right; it uses its built-in copy.) |
| The console says "loaded twice" | Two things load `MediaWiki:Outfiter.js`; remove one (INSTALLATION.md, section 4.4). Harmless. |
| The Asset Helper says "opened directly from disk" | Open it from `npm start` (or the GitHub page), not by double-clicking. |
| `npm start` says the port is already used | `npm start -- 8081`. |
| `npm` is not recognised | Node.js is not installed, or the terminal was opened before installing it. |
| The browser tests cannot find Chromium | `npx playwright install chromium` once (or set `PW_CHROMIUM_PATH` to a Chromium you have). |

## 10. Which files to edit

All paths are inside `Outfiter_Replacement/`.

| File / folder | What it is | Edit? |
| --- | --- | --- |
| `src/js/outfitter-new-assets.js` | **New** creatures, mounts and outfits (one block each) | **Yes** - add new items here |
| `base64/<Folder>/<Name>.txt` | One sprite sheet per file (= the wiki page `Outfiter:<Folder>/<Name>`) | **Add** new files; replace only to fix a picture |
| `src/js/outfitter-settings.js` | Zoom steps, where sprites come from, wiki cache time, sticky header, file comment | Yes, safe |
| `src/js/outfitter-assets.js` | All published items and their sprite rules | Only to fix an existing item (section 11) |
| `src/css/outfitter.css` | The Outfitter's look | Only if you know CSS |
| `src/site/page.css`, `index.html` | The GitHub page around the Outfitter (header, footer) | Only for the GitHub page |
| `src/js/outfitter-app.js`, `outfitter-boot.js`, `outfitter-asset-rules.js` | Program logic, wiki integration, shared checking rules | Developers only |
| `src/images/` | Loading / error image and interface images (built into the files) | Replace only with an image of the same size |
| `src/css/legacy-wiki.css` | The stylesheet the wiki had before 2.0 (kept for the old script during the changeover) | No; it can be emptied once 2.0 is live on the wiki |
| `dist/wiki/` | Made by `npm run build` on your computer (not committed) | Never |
| `vendor/jquery.min.js` | jQuery for the GitHub page (copied by `npm run build`) | **Never** |
| `tools/wiki-update/` | The update page | Use it; developers only |
| `tools/asset-helper/` | The Asset Helper | Use it; developers only |
| `scripts/`, `tests/` | Build, checker, tools, tests | Developers only |

Sprite folders: `Creature`, `Mount`, `Male` (player outfits), `Female` (female
versions of player outfits), `Other` (other outfits, IDs 100-199). The extra `.txt`
files that no list uses (e.g. `Outfit_1.txt`, `Rock_3.txt`, old `#REDIRECT` pages)
are kept on purpose; they do no harm.

Created automatically, never commit them (listed in `.gitignore`): `node_modules/`,
`test-results/`, `playwright-report/`.

## 11. For developers

### How it fits together

- `scripts/lib/bundle-core.js` is the build. It runs in Node.js (`scripts/lib/bundle.js`:
  `npm run build`, the local server, the tests) and in the browser (the standalone
  page `index.html` through `src/site/standalone.js`, and the update page
  `tools/wiki-update/`), and gives byte-for-byte the same files in both (tested).
  So nothing built is committed, and a change on the GitHub website is live on the
  GitHub page and on the update page without a build step.
- It makes **one** ES5 script from `src/js/`: the data files
  (`outfitter-settings.js`, `outfitter-assets.js`, `outfitter-new-assets.js`,
  `outfitter-asset-rules.js`) run inside a private namespace (they assign
  `window.Outfiter...`, but there `window` is the namespace), then
  `outfitter-app.js` and `outfitter-boot.js`. Only `window.TibiaOutfitter`
  (`version`, `build`, `init`, `destroy`) becomes global. Images become data: URIs;
  the stylesheet is built in as a fallback. A typo in `outfitter-new-assets.js` leaves
  only the new items out (and is reported); a typo elsewhere stops the build.
- The link templates (`linkTemplates()`) and the list of sprite pages
  (`spritePages()`) are made from the item lists by the same file.
- `outfitter-boot.js` decides where it runs: on a MediaWiki page (`mw.config` has
  `wgScript`) it waits for `mediawiki.util` and starts on `mw.hook('wikipage.content')`
  for every `#outfiter_container` in the content (again after a re-render, after
  destroying the old instance). Elsewhere it starts on document ready. Sprites come
  from `Outfiter:<Folder>/<Name>` (`action=raw`, redirects followed) on the wiki and
  from `base64/` elsewhere (`sprite_source` in the settings).
- `outfitter-app.js` is the original Outfitter turned into an instance: every DOM
  lookup is inside its container, every event handler and timer is registered so
  `destroy()` removes it, no globals.
- `src/css/outfitter.css`: every rule starts with `#outfiter_container` (exceptions:
  `.outfiter_help_tip`, `.outfiter_template`, `html.outfiter-layout-*`). The build
  limits every rule to an Outfitter of exactly this build
  (`#outfiter_container.ob-<build>`; the script puts `outfiter_v2 ob-<build>` on the
  container), so a stylesheet of another version changes nothing, and appends
  `src/css/legacy-wiki.css` limited to the old wiki script
  (`:where(#outfiter_container:not(.outfiter_v2))`). That makes it safe to save the
  stylesheet and the script at the same time on Fandom. The layout
  follows the container's width with container queries (`@container outfiter`):
  wide from 1151 px, narrow below, phone sizes below 589 and 469 px. The script reads
  `--outfiter-layout` to know which layout is shown. `--outfiter-css-build` tells the
  script whether the right stylesheet is loaded. A block of `revert` rules at the
  start undoes common skin styles inside the Outfitter.
- `tools/asset-helper/` previews an unsaved item by opening `index.html?preview` in a
  frame; the Outfitter then takes the item from the parent page. Nothing is stored.
  Preview is only allowed away from the wiki.
- The variable names in `src/js/outfitter-assets.js` (`outfiter_mount_names`, ...)
  are kept identical to TibiaWiki's `MediaWiki:Outfiter.js`, so
  `npm run compare:production` can compare them and data can be copied between the
  two. `npm run build` also writes `dist/wiki/Outfiter-Template-data.js`: all lists in
  the old format.
- Optional, not used on TibiaWiki today: `data-new-items-page="MediaWiki:<Name>.json"`
  on `#outfiter_container` makes the script add the items listed on that JSON page
  (same blocks as `outfitter-new-assets.js`, as JSON; MediaWiki namespace only).
- Link and template parameters (`outfiter_def`, `outfiter_opt_names`, the colour
  table) are part of the public interface: changing a default changes what every
  existing link shows. `npm run compare:production` checks them against the live
  script.

### Fixing an existing item

`src/js/outfitter-assets.js` holds every published item. Each list is an array: an
item's position is its ID (count from 0; the `//0`, `//5` ... comments help). The
rule tables below the lists change how a sheet is read:

| Table | Use when an outfit / mount / creature ... |
| --- | --- |
| `outfiter_sprites_standing` / `_walking` | outfit has other frame counts than 1 + 8 |
| `outfiter_sprites_mount_standing` / `_walking` | mount has other frame counts |
| `outfiter_sprites_creature_standing` / `_walking`, `outfiter_creature_props` | creature has other frame counts, colour masks, addons or speeds |
| `outfiter_mount_colourisable` | mount sheet has colour masks |
| `outfiter_u_names` | outfit has no female version |
| `outfiter_a_names` | outfit has no addons |
| `outfiter_o_names` | outfit can wear only one addon at a time |
| `outfiter_m_names`, `outfiter_no_ride_names` | outfit cannot ride / sheet has no riding rows |
| `outfiter_f_suffix_inames`, `outfiter_f_names` | female file is `<Name>_Female.txt` / female version has another name |

Copy the quotes and commas of the neighbouring lines exactly, then run
`npm run validate`.

### Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install the exact tool versions from `package-lock.json` (once). |
| `npm start` | Local server: GitHub page at http://localhost:8080/, update page at `/tools/wiki-update/`, Asset Helper at `/tools/asset-helper/`, wiki-like page at `/wiki/Outfitter` (options in `tests/harness/fandom.html`, e.g. `?js=legacy` for the old wiki script), original Outfitter at `/original/`. |
| `npm run build` | Writes every wiki page into `dist/wiki/` (not committed) and `vendor/jquery.min.js`. |
| `npm run build:check` | Fails if the build fails or `vendor/jquery.min.js` is not the installed jQuery. |
| `npm run validate` | Checks every name, rule, block and sprite file. |
| `npm run test:unit` | Unit tests (`node --test`). |
| `npm run test:e2e` | Browser tests (Playwright, Chromium; desktop and phone sizes). Needs `npx playwright install chromium` once, or `PW_CHROMIUM_PATH=/path/to/chromium`. |
| `npm test` | All of the above checks and tests. |
| `npm run compare:production -- <file>` | Compares a saved live `MediaWiki:Outfiter.js` / `Template.js` with this version (e.g. `tests/legacy/MediaWiki-Outfiter.js`). |
| `npm run wiki:sprites -- check` | Checks the sprite pages on TibiaWiki (read-only); `upload` creates missing ones with a bot password (dry run unless `--write`). |

The same checks and tests run on GitHub for every push and pull request (job
`Outfiter_Replacement` in `.github/workflows/checks.yml`); a red cross next to a commit
means one failed - the job's log names it.

The browser tests also run with other jQuery versions:
`OUTFITTER_JQUERY_FILE=/path/to/jquery.min.js npm run test:e2e`.

The tests in `tests/e2e/parity.spec.js` compare this version pixel by pixel with the
original GitHub Outfitter (served from the folder above at `/original/`); they are
skipped when this folder is used on its own.
