/*
 * The standalone (GitHub-style) page: builds the Outfitter from the source files
 * on this website with scripts/lib/bundle-core.js - the very same build that makes
 * MediaWiki:Outfiter.js and MediaWiki:Outfiter.css - and starts it. So a change
 * committed to src/ (e.g. a new item in src/js/outfitter-new-assets.js, added on
 * the GitHub website) shows here without any build step, and what this page shows
 * is what the update page (tools/wiki-update/) gives you for the wiki.
 */
(function () {
    'use strict';
    var container = document.getElementById('outfiter_container'),
        me = document.currentScript,
        fail = function (message) {
            if (container) {
                container.textContent = message;
                container.className += ' outfiter_page_error';
            }
            if (window.console && console.error) { console.error('[Outfitter] ' + message); }
        };

    if (location.protocol === 'file:') {
        fail('This page was opened directly from disk, so it cannot load its files. Start a local server ("npm start") and open http://localhost:8080/, or use the page on the website.');
        return;
    }
    if (!window.OutfitterBundle || !window.jQuery) {
        fail('The Outfitter could not start: ' + (window.jQuery ? 'scripts/lib/bundle-core.js' : 'vendor/jquery.min.js') + ' did not load.');
        return;
    }

    // this file is src/site/standalone.js: the project folder is two levels up
    window.OutfitterBundle.assembleFromSite(new URL('../../', me ? me.src : location.href).href).then(function (result) {
        var style = document.createElement('style'), script = document.createElement('script');
        result.problems.forEach(function (p) { if (window.console && console.warn) { console.warn('[Outfitter] ' + p); } });
        // the stylesheet = MediaWiki:Outfiter.css
        style.id = 'outfiter-page-styles';
        style.textContent = result.css;
        document.head.appendChild(style);
        // the script = MediaWiki:Outfiter.js (a blob: address, so it runs like a normal script)
        script.src = URL.createObjectURL(new Blob([result.js + '\n//# sourceURL=MediaWiki-Outfiter.js\n'], { type: 'text/javascript' }));
        script.onload = function () { URL.revokeObjectURL(script.src); };
        document.body.appendChild(script);
    }, function (error) {
        fail('The Outfitter could not start: ' + error.message);
    });
}());
