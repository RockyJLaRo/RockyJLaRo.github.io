# The Outfitter as it was on TibiaWiki (7 December 2026)

Copies of the wiki pages before this version, as they were sent from TibiaWiki:

| File | Wiki page |
| --- | --- |
| `MediaWiki-Outfiter.js` | `MediaWiki:Outfiter.js` |
| `Template-OutfiterLink.wikitext` | `Template:OutfiterLink` |
| `Template-MountLink.wikitext` | `Template:MountLink` |

The old `MediaWiki:Outfiter.css` is `src/css/legacy-wiki.css` (it is built into the new
stylesheet, for the old script only).

They are used by the tests (`tests/e2e/legacy.spec.js`: the old script next to the new
stylesheet; `tests/unit/build.test.js`: the templates are made exactly like these, with
two fixes) and by `npm run compare:production -- tests/legacy/MediaWiki-Outfiter.js`.
They are also a record of what was replaced. To roll back, use the page histories on
TibiaWiki (INSTALLATION.md, "Roll back").
