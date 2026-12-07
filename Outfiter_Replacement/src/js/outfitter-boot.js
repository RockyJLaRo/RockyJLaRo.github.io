/*
 * =============================================================================
 *  TibiaWiki Outfitter - BOOT                                  (replacement)
 * =============================================================================
 *  Starts the Outfitter (src/js/outfitter-app.js) in the page and connects it to
 *  its surroundings. The same script runs in two places:
 *
 *   - TibiaWiki (Fandom / MediaWiki): the page holds <div id="outfiter_container">.
 *     The Outfitter starts through mw.hook('wikipage.content'), so it also works
 *     after the wiki re-renders the page (edit preview). Sprite sheets come from
 *     the wiki pages Outfiter:<Folder>/<Name> (action=raw).
 *   - The standalone page (index.html, the GitHub-style page): starts when the
 *     page is ready; sprite sheets come from base64/<Folder>/<Name>.txt.
 *
 *  It also makes sure the stylesheet is there: if MediaWiki:Outfiter.css (or the
 *  page's outfitter.css) is missing or from another version, the copy of the
 *  stylesheet that is built into this script is added to the page.
 *
 *  Public: window.TibiaOutfitter = { version, build, init(), destroy() } - the
 *  only global name the script adds. Everything else stays inside the script.
 *
 *  Like outfitter-app.js this file only works inside the bundle built by
 *  scripts/build.js, which provides $ (jQuery), ns (private namespace) and
 *  ns.BUILD (version, built-in stylesheet and images).
 * =============================================================================
 */
/*global ns, $, mw */
(function () {
    'use strict';
    var
        BUILD = ns.BUILD,
        current = null,          // { element, instance } of the running Outfitter
        instance_count = 0,
        mw_ = window.mw,
        is_wiki = !!(mw_ && mw_.config && typeof mw_.config.get === 'function' && mw_.config.get('wgScript')),
        warn = function (message) {
            if (window.console && console.warn) { console.warn('[Outfitter] ' + message); }
        },
        trim = function (text) { return String(text || '').replace(/^\s+|\s+$/g, ''); },
        // settings file + optional page overrides (window.OutfiterConfig, e.g. on a
        // test page). Unknown names are ignored by the app.
        read_settings = function () {
            var config = window.OutfiterConfig;
            return $.extend({}, ns.OutfiterSettings || {}, (config && typeof config === 'object') ? config : {});
        },
        setting_number = function (settings, name, fallback) {
            var value = settings[name];
            return (typeof value === 'number' && isFinite(value) && value >= 0) ? value : fallback;
        },
        // ---------------------------------------------------------------------
        // Sprite sheets kept in memory (shared by all instances, newest last)
        // ---------------------------------------------------------------------
        memory_cache = { keys: [], values: {} },
        cache_get = function (key) {
            var i = $.inArray(key, memory_cache.keys);
            if (i === -1) { return undefined; }
            memory_cache.keys.splice(i, 1);
            memory_cache.keys.push(key);
            return memory_cache.values[key];
        },
        make_cache_set = function (limit) {
            return function (key, value) {
                var i;
                if (!(limit > 0)) { return; }
                i = $.inArray(key, memory_cache.keys);
                if (i !== -1) { memory_cache.keys.splice(i, 1); }
                memory_cache.keys.push(key);
                memory_cache.values[key] = value;
                while (memory_cache.keys.length > limit) {
                    delete memory_cache.values[memory_cache.keys.shift()];
                }
            };
        },
        // ---------------------------------------------------------------------
        // Where sprite sheets come from
        // ---------------------------------------------------------------------
        wiki_page_url = function (title, params) {
            if (mw_.util && typeof mw_.util.getUrl === 'function') { return mw_.util.getUrl(title, params); }
            // mediawiki.util not loaded (should not happen): build the index.php URL by hand
            var url = mw_.config.get('wgScript') + '?title=' + encodeURIComponent(title.replace(/ /g, '_'));
            $.each(params || {}, function (k, v) { url += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(v); });
            return url;
        },
        make_sprite_source = function (settings) {
            var mode = settings.sprite_source === 'wiki' || settings.sprite_source === 'files' ? settings.sprite_source : 'auto',
                use_wiki = mode === 'wiki' || (mode === 'auto' && is_wiki),
                prefix = typeof settings.wiki_page_prefix === 'string' && settings.wiki_page_prefix ? settings.wiki_page_prefix : 'Outfiter:',
                folder = typeof settings.asset_folder === 'string' ? settings.asset_folder : 'base64/',
                seconds = Math.floor(setting_number(settings, 'wiki_cache_seconds', 3600)),
                source = {
                    page_prefix: prefix,
                    cache_get: cache_get,
                    cache_set: make_cache_set(Math.floor(setting_number(settings, 'memory_cache_items', 24)))
                };
            if (use_wiki && !is_wiki) {
                warn('sprite_source is "wiki", but this page is not a MediaWiki page; using the files in ' + folder + ' instead.');
                use_wiki = false;
            }
            if (use_wiki) {
                source.kind = 'wiki';
                source.describe = function (type_folder, name) { return prefix + type_folder + '/' + name; };
                source.url = function (type_folder, name) {
                    var params = { action: 'raw' };
                    if (seconds > 0) { params.maxage = seconds; params.smaxage = seconds; }
                    return wiki_page_url(prefix + type_folder + '/' + name, params);
                };
            } else {
                source.kind = 'files';
                if (folder && folder.charAt(folder.length - 1) !== '/') { folder += '/'; }
                source.describe = function (type_folder, name) { return folder + type_folder + '/' + name + '.txt'; };
                source.url = function (type_folder, name) {
                    return folder + encodeURIComponent(type_folder) + '/' + encodeURIComponent(name) + '.txt';
                };
            }
            return source;
        },
        // ---------------------------------------------------------------------
        // Stylesheet
        // ---------------------------------------------------------------------
        // MediaWiki:Outfiter.css sets --outfiter-css-build on #outfiter_container.
        // If it is not this script's version, the stylesheet built into the script
        // is used (added once, after all other styles). The other version's rules
        // do not reach this Outfitter: they are limited to their own build class.
        ensure_styles = function (element) {
            var found = window.getComputedStyle ? trim(window.getComputedStyle(element).getPropertyValue('--outfiter-css-build')) : '';
            if (found === BUILD.css_build) { return 'stylesheet'; }
            if (!document.getElementById('outfiter-builtin-styles')) {
                if (found) {
                    warn('The Outfitter stylesheet on this page is from another version (' + found + ', expected ' + BUILD.css_build +
                        '); using the stylesheet built into the script. Update MediaWiki:Outfiter.css to silence this message.');
                }
                $('<style id="outfiter-builtin-styles" />').text(BUILD.css_text).appendTo(document.head || document.getElementsByTagName('head')[0]);
            }
            return 'builtin';
        },
        // ---------------------------------------------------------------------
        // Page integration for the narrow layout: the pinned preview starts below
        // fixed bars at the top of the window (Fandom's sticky header), and keyboard
        // focus never scrolls a control under the pinned preview.
        // ---------------------------------------------------------------------
        sticky_offset = function (settings) {
            var offset = 0, selectors = settings.sticky_offset_selectors;
            if (typeof selectors !== 'string' || !selectors) { return 0; }
            try {
                $(selectors).each(function () {
                    var style = window.getComputedStyle(this), top;
                    if (style.position !== 'fixed' && style.position !== 'sticky') { return; }
                    if (style.display === 'none' || this.offsetHeight === 0) { return; }
                    top = parseFloat(style.top);
                    offset = Math.max(offset, (isFinite(top) ? Math.max(0, top) : 0) + this.offsetHeight);
                });
            } catch (ignore) { } // an invalid selector in the settings
            return Math.min(offset, 200);
        },
        html_classes = 'outfiter-layout-narrow outfiter-layout-wide',
        offset_timer = null,
        update_offset = function (settings) {
            var root = document.documentElement, offset = sticky_offset(settings),
                wanted = offset > 0 ? offset + 'px' : '';
            if (root.style.getPropertyValue('--outfiter-sticky-top') === wanted) { return; }
            if (wanted) { root.style.setProperty('--outfiter-sticky-top', wanted); }
            else { root.style.removeProperty('--outfiter-sticky-top'); }
        },
        stop_offset_updates = function () {
            $(window).off('scroll.outfiter_boot');
            if (offset_timer) { window.clearTimeout(offset_timer); offset_timer = null; }
        },
        set_layout = function (settings, layout) {
            $(document.documentElement).removeClass(html_classes).addClass('outfiter-layout-' + layout);
            update_offset(settings);
            stop_offset_updates();
            // A wiki's sticky header can appear or disappear while the page scrolls:
            // in the narrow layout (pinned preview) measure it again now and then.
            if (layout === 'narrow' && settings.sticky_offset_selectors) {
                $(window).on('scroll.outfiter_boot', function () {
                    if (offset_timer) { return; }
                    offset_timer = window.setTimeout(function () {
                        offset_timer = null;
                        update_offset(settings);
                    }, 100);
                });
            }
        },
        clear_layout = function () {
            stop_offset_updates();
            $(document.documentElement).removeClass(html_classes);
            document.documentElement.style.removeProperty('--outfiter-sticky-top');
        },
        // a private copy of the lists for each instance (adding new items changes them)
        copy_data = function (data) { return JSON.parse(JSON.stringify(data)); },
        // ---------------------------------------------------------------------
        // Optional (wiki): extra new items from a JSON page, e.g.
        //   <div id="outfiter_container" data-new-items-page="MediaWiki:Outfiter/NewItems.json"></div>
        // The page holds a list in the same format as src/js/outfitter-new-assets.js
        // (JSON: double quotes, no comments). Only pages in the MediaWiki namespace
        // (editable by administrators only) are accepted.
        // ---------------------------------------------------------------------
        load_new_items_page = function (element, done) {
            var page = trim(element.getAttribute('data-new-items-page'));
            if (!page || !is_wiki) { done([], []); return; }
            if (!/^MediaWiki:.+\.json$/i.test(page)) {
                done([], ['data-new-items-page "' + page + '" was ignored: it must be a MediaWiki:....json page.']);
                return;
            }
            $.ajax({ url: wiki_page_url(page, { action: 'raw' }), dataType: 'text' }).then(function (text) {
                var list;
                try { list = JSON.parse(text); } catch (e) {
                    done([], [page + ' is not valid JSON (' + e.message + '). Its items are not shown.']);
                    return;
                }
                if (Object.prototype.toString.call(list) !== '[object Array]') {
                    done([], [page + ' must hold a list [ ... ] of items. Its items are not shown.']);
                    return;
                }
                done(list, []);
            }, function (xhr) {
                done([], [page + ' could not be loaded (HTTP ' + (xhr && xhr.status) + '). Its items are not shown.']);
            });
        },
        // The stylesheet styles only an Outfitter of its own build (see
        // src/css/outfitter.css): these classes on the container say which one runs.
        scope_classes = BUILD.new_class + ' ' + BUILD.css_build,
        stop = function () {
            if (current) {
                current.instance.destroy();
                $(current.element).removeClass(scope_classes);
                current = null;
                clear_layout();
            }
        },
        start = function (element, options) {
            var settings = $.extend(read_settings(), options || {}), pending;
            stop();
            instance_count++;
            $(element).addClass(scope_classes);
            pending = current = { element: element, instance: { destroy: function () { pending.cancelled = true; }, is_destroyed: function () { return true; } } };
            load_new_items_page(element, function (extra_items, extra_problems) {
                if (pending.cancelled || current !== pending) { return; }
                ensure_styles(element);
                current = {
                    element: element,
                    instance: ns.createOutfiter(element, {
                        instance_id: instance_count,
                        is_wiki: is_wiki,
                        allow_preview: !is_wiki,
                        settings: settings,
                        images: BUILD.images,
                        scope_class: BUILD.css_build,
                        sprites: make_sprite_source(settings),
                        copy_data: copy_data,
                        extra_new_assets: extra_items,
                        extra_new_assets_source: element.getAttribute('data-new-items-page') || '',
                        extra_problems: extra_problems,
                        layout_changed: function (layout) {
                            if (current && current.element === element) { set_layout(settings, layout); }
                        }
                    })
                };
            });
        },
        // Called with the part of the page that is new (the whole page at first).
        on_content = function ($content) {
            var element;
            // the page was re-rendered without the Outfitter (or it was removed)
            if (current && !$.contains(document.documentElement, current.element)) { stop(); }
            element = ($content && $content.length ? $content : $(document)).find('#outfiter_container')[0];
            if (!element && $content && $content.length && $content.is('#outfiter_container')) { element = $content[0]; }
            if (!element || (current && current.element === element)) { return; }
            start(element);
        };

    if (window.TibiaOutfitter && window.TibiaOutfitter.version) {
        // The script was loaded twice (e.g. by two loaders). Keep the first copy.
        warn('Outfitter script loaded twice (' + window.TibiaOutfitter.version + ' and ' + BUILD.version + '); the second copy does nothing.');
        return;
    }
    window.TibiaOutfitter = {
        version: BUILD.version,
        build: BUILD.id,
        // Start (or restart) the Outfitter in #outfiter_container, or in the given
        // element (which must have id="outfiter_container"; the styles use it).
        // options: settings that replace the ones in src/js/outfitter-settings.js.
        init: function (element, options) {
            element = element || document.getElementById('outfiter_container');
            if (!element) { warn('init(): no #outfiter_container on this page.'); return false; }
            if (element.id !== 'outfiter_container') { warn('init(): the element needs id="outfiter_container".'); return false; }
            start(element, options);
            return true;
        },
        // Remove the Outfitter and everything it added to the page.
        destroy: stop
    };

    if (is_wiki && mw_.hook) {
        // mediawiki.util gives the URLs of the sprite pages; usually loaded already.
        (mw_.loader && mw_.loader.using ? mw_.loader.using(['mediawiki.util']) : $.Deferred().resolve()).then(function () {
            mw_.hook('wikipage.content').add(on_content);
        }, function () {
            warn('mediawiki.util could not be loaded; starting anyway.');
            mw_.hook('wikipage.content').add(on_content);
        });
    } else {
        $(function () { on_content($(document)); });
    }
}());
