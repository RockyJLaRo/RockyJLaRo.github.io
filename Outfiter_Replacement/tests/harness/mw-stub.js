/*
 * A small imitation of the MediaWiki JavaScript environment, for the wiki-like test
 * page (tests/harness/fandom.html). Only what the Outfitter and typical wiki
 * scripts use:
 *
 *   mw.config.get()      wgScript, wgArticlePath, wgPageName, ...
 *   mw.loader.using()    resolves on the next tick (like MediaWiki: always async)
 *   mw.loader.load()     adds a <script> or <link> (like importArticles / mw.loader.load)
 *   mw.util.getUrl()     same URLs as MediaWiki (mediawiki.util): with parameters
 *                        /w/index.php?title=Page_name&..., without /wiki/Page_name
 *   mw.util.wikiUrlencode()
 *   mw.hook()            add / remove / fire, with memory: a handler added after
 *                        the hook fired is called at once with the last arguments
 *                        (that is how site scripts that load late still get
 *                        'wikipage.content')
 *
 * It is not MediaWiki: the real one does much more, and Fandom adds its own code.
 * See tests/harness/README.md for what this page does and does not test.
 */
(function (window, $) {
    'use strict';
    var config = {
            wgScript: '/w/index.php',
            wgArticlePath: '/wiki/$1',
            wgServer: window.location.protocol + '//' + window.location.host,
            wgPageName: decodeURIComponent((/^\/wiki\/(.+)$/.exec(window.location.pathname) || [null, 'Outfitter'])[1]),
            wgNamespaceNumber: 0,
            wgAction: 'view',
            skin: 'fandomdesktop'
        },
        hooks = {},
        rawurlencode = function (str) {
            return encodeURIComponent(String(str))
                .replace(/!/g, '%21').replace(/'/g, '%27').replace(/\(/g, '%28')
                .replace(/\)/g, '%29').replace(/\*/g, '%2A').replace(/~/g, '%7E');
        },
        wikiUrlencode = function (str) {
            return rawurlencode(str)
                .replace(/%20/g, '_')
                .replace(/%3B/g, ';').replace(/%40/g, '@').replace(/%24/g, '$')
                .replace(/%21/g, '!').replace(/%2A/g, '*').replace(/%28/g, '(')
                .replace(/%29/g, ')').replace(/%2C/g, ',').replace(/%2F/g, '/')
                .replace(/%7E/g, '~').replace(/%3A/g, ':');
        };

    window.mw = {
        config: {
            get: function (key, fallback) {
                if (typeof key === 'undefined') { return $.extend({}, config); }
                return Object.prototype.hasOwnProperty.call(config, key) ? config[key] : fallback;
            },
            // like MediaWiki: set(key, value) or set({ key: value, ... })
            set: function (key, value) {
                if (key && typeof key === 'object') { $.extend(config, key); } else { config[key] = value; }
            }
        },
        loader: {
            using: function () {
                var d = $.Deferred();
                window.setTimeout(function () { d.resolve(); }, 0);
                return d.promise();
            },
            load: function (url, type) {
                var el;
                if (type === 'text/css') {
                    el = document.createElement('link');
                    el.rel = 'stylesheet';
                    el.href = url;
                } else {
                    el = document.createElement('script');
                    el.src = url;
                    el.async = true;
                }
                document.head.appendChild(el);
            },
            getState: function () { return 'ready'; }
        },
        util: {
            rawurlencode: rawurlencode,
            wikiUrlencode: wikiUrlencode,
            wikiScript: function () { return config.wgScript; },
            getUrl: function (pageName, params) {
                var query = params ? $.param(params) : '';
                pageName = typeof pageName === 'string' ? pageName : config.wgPageName;
                if (query) {
                    return pageName ? config.wgScript + '?title=' + wikiUrlencode(pageName) + '&' + query : config.wgScript + '?' + query;
                }
                return config.wgArticlePath.replace('$1', wikiUrlencode(pageName).replace(/\$/g, '$$$$'));
            }
        },
        hook: function (name) {
            var h = hooks[name] || (hooks[name] = { handlers: [], memory: null });
            return {
                add: function () {
                    var i, fns = Array.prototype.slice.call(arguments);
                    for (i = 0; i < fns.length; i++) {
                        h.handlers.push(fns[i]);
                        if (h.memory) { fns[i].apply(null, h.memory); }
                    }
                    return this;
                },
                remove: function (fn) {
                    h.handlers = $.grep(h.handlers, function (f) { return f !== fn; });
                    return this;
                },
                fire: function () {
                    var i, list = h.handlers.slice();
                    h.memory = Array.prototype.slice.call(arguments);
                    for (i = 0; i < list.length; i++) { list[i].apply(null, h.memory); }
                    return this;
                }
            };
        }
    };
    window.mediaWiki = window.mw;
    document.documentElement.className = document.documentElement.className.replace('client-nojs', 'client-js');

    // MediaWiki fires 'wikipage.content' with the article content once the page is
    // ready (and again whenever it replaces the content, e.g. the edit preview).
    $(function () { window.mw.hook('wikipage.content').fire($('#mw-content-text')); });
}(window, window.jQuery));
