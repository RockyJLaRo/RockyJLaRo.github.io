/*
 * =============================================================================
 *  TibiaWiki Outfitter - SETTINGS                       (safe to edit)
 * =============================================================================
 *  Small adjustable values. If a value is removed or mistyped, the Outfitter
 *  falls back to the default shown in the comment.
 *
 *  This file is built into the one Outfitter script: the GitHub page uses a change
 *  at once; on TibiaWiki it needs a new MediaWiki:Outfiter.js from the update page
 *  (see INSTALLATION.md).
 *
 *  Not here on purpose: the default outfit/colours. Shared links and
 *  {{Outfitter}} template code leave out values that equal the defaults, so
 *  changing them would change what every existing link shows.
 * =============================================================================
 */
window.OutfiterSettings = {
    // Where the sprite sheets come from:
    //   'auto'  - on TibiaWiki (any MediaWiki page): the wiki pages
    //             Outfiter:<Folder>/<Name>, e.g. Outfiter:Male/Citizen;
    //             anywhere else: the files in asset_folder
    //   'wiki'  - always the wiki pages (needs MediaWiki)
    //   'files' - always the files in asset_folder
    sprite_source: 'auto',                         // default 'auto'

    // 'files': folder that holds the Creature / Female / Male / Mount / Other
    // sprite folders, relative to the page.
    asset_folder: 'base64/',                       // default 'base64/'

    // 'wiki': the sprite pages are named <wiki_page_prefix><Folder>/<Name>.
    wiki_page_prefix: 'Outfiter:',                 // default 'Outfiter:'
    // 'wiki': how long (seconds) browsers and the wiki's cache may keep a
    // downloaded sprite page. 0 = always ask the wiki (as plain page views do).
    // After a sprite page is edited, readers may see the old sprite for this long.
    wiki_cache_seconds: 3600,                      // default 3600

    // How many downloaded sprite sheets are kept in memory, so switching back to a
    // recent item (e.g. male / female) needs no new download. 0 = none.
    memory_cache_items: 24,                        // default 24

    // Preview zoom steps (1 = smallest). The preview opens at default_zoom.
    default_zoom: 2,                               // default 2
    min_zoom: 1,                                   // default 1
    max_zoom: 4,                                   // default 4
    // Wide layout: the preview opens bigger, up to this zoom, when the sprite fits.
    // Set it to the same number as default_zoom to always open at default_zoom.
    auto_zoom_max: 3,                              // default 3

    // How often a failed sprite download is retried before showing the error image.
    download_retries: 1,                           // default 1
    retry_wait_ms: 500,                            // default 500 (milliseconds)

    // Narrow layout on the wiki: the pinned preview starts below fixed bars at the
    // top of the window that match these CSS selectors (Fandom's sticky header).
    sticky_offset_selectors: '.fandom-sticky-header, .global-top-navigation',

    // Text stored inside downloaded GIF / PNG files.
    file_comment: 'Created using the TibiaWiki Outfitter, developed collaboratively by the TibiaWiki Team.'
};
