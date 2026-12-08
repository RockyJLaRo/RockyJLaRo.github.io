/*
 * Stand-ins for other scripts that run on a wiki page (site scripts, gadgets, the
 * skin), for the wiki-like test page. The tests check that the Outfitter leaves
 * them alone: their globals keep their values and their event handlers keep
 * running after the Outfitter starts, restarts or is removed.
 */
(function (window, $) {
    'use strict';
    var H = window.HARNESS;

    // global names that wiki scripts commonly use (and that the old Outfitter script
    // also used): the Outfitter must not change them
    window.ns = 'site-ns';
    window.settings = { owner: 'site' };
    window.outfiter_settings = 'site-value';
    window.OutfiterSettings = 'site-value';
    window.OutfiterAssets = 'site-value';

    H.siteEvents = { click: 0, keydown: 0, resize: 0, scroll: 0 };
    $(document).on('click.site', function () { H.siteEvents.click++; });
    $(document).on('keydown.site', function () { H.siteEvents.keydown++; });
    $(window).on('resize.site', function () { H.siteEvents.resize++; });
    $(window).on('scroll.site', function () { H.siteEvents.scroll++; });

    // a sticky header that slides in once the page is scrolled (like Fandom's)
    $(window).on('scroll.site-sticky', function () {
        $('.fandom-sticky-header').toggleClass('is-visible', window.pageYOffset > 200);
    });
}(window, window.jQuery));
