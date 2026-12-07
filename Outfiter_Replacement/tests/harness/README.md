# The wiki-like test page

`fandom.html` imitates a TibiaWiki (Fandom) article that shows the Outfitter, so the
Outfitter can be tried and tested the way the wiki runs it, without touching the
wiki. Open it with `npm start` at http://localhost:8080/wiki/Outfitter (any
`/wiki/<Title>` address shows it). The options are listed at the top of
`fandom.html` (e.g. `/wiki/Outfitter?css=0&js=late`).

`tests/e2e/fandom.spec.js` runs on it.

## What it imitates

| Part of the wiki | Here |
| --- | --- |
| How the files are loaded | `MediaWiki:Outfiter.css` as a stylesheet and `MediaWiki:Outfiter.js` as an async script added after the page is ready (like `importArticles` / `mw.loader.load`), both from `/w/index.php?title=...&action=raw&ctype=...`. Options: script early, late, twice, or no stylesheet; `js=legacy` / `css=legacy` use the script / stylesheet TibiaWiki had before (`tests/legacy/`, `src/css/legacy-wiki.css`) to test the changeover. |
| The sprite pages | `/w/index.php?title=Outfiter:<Folder>/<Name>&action=raw` - `scripts/serve.js` answers with `base64/<Folder>/<Name>.txt` (and 404 for pages that do not exist, like MediaWiki). |
| Other wiki pages | `MediaWiki:Outfiter/NewItems.json` etc. from `tests/harness/wiki/<Title>.txt` (`:` and `/` written as `__`). |
| MediaWiki's JavaScript | `mw-stub.js`: `mw.config`, `mw.loader.using/load`, `mw.util.getUrl` (same URLs as MediaWiki), `mw.hook` with memory, and `wikipage.content` fired when the page is ready and again on "re-render". |
| Other scripts on the page | `site-scripts.js`: globals with names the old Outfitter used, event handlers on `document` and `window`, a sticky header that slides in while scrolling. |
| The skin | `skin.css`: top navigation, fixed sticky header (46 px), a content column next to a 300 px right rail (so at 1440 px the column is only 984 px wide), and general rules for buttons, inputs, labels, images and `div`s that an embedded tool must not inherit. |

## What it cannot tell you

It is **not** Fandom. These things can only be checked on the real wiki (see
`INSTALLATION.md`, "Check on the wiki"):

- Fandom's real skin, its CSS rules and their specificity (a skin rule that is more
  specific than `#outfiter_container div`, or uses `!important`, would still get in).
- Fandom's real scripts, gadgets, ads and their timing.
- How TibiaWiki actually loads `MediaWiki:Outfiter.js` today (`MediaWiki:ImportJS`,
  `MediaWiki:Common.js`, a gadget, ...).
- Fandom's JavaScript review, caching (CDN) and content security rules.
- The FandomMobile skin, which does not run site JavaScript as far as is known: there
  the Outfitter page would only show its "Loading the Outfitter..." text.
- Whether every `Outfiter:<Folder>/<Name>` page exists on the wiki - use
  `npm run wiki:sprites -- check` for that.
