/*
 * The Outfitter's build, in one file that runs both in Node.js and in a browser:
 *   - scripts/lib/bundle.js (npm run build, the local server, the tests) reads
 *     the source files from disk and calls assemble();
 *   - the standalone page (index.html) and the update page
 *     (tools/wiki-update/) download the same source files from the website and
 *     call assemble() too, so nobody needs Node.js to get up-to-date files.
 * The same source files always give byte-for-byte the same result, wherever it
 * runs (tests/unit/build.test.js and tests/e2e/wiki-update.spec.js check that).
 *
 * What it makes (see assemble()):
 *   MediaWiki:Outfiter.js  - ONE plain-ES5 script: settings + item lists + asset
 *                            rules + app + boot, wrapped so that only
 *                            window.TibiaOutfitter becomes global; it also holds
 *                            the images (data: URIs) and a copy of the stylesheet.
 *   MediaWiki:Outfiter.css - src/css/outfitter.css with the images built in, every
 *                            rule limited to an Outfitter of exactly this build
 *                            (#outfiter_container.ob-<build>), plus the stylesheet
 *                            the wiki had before (src/css/legacy-wiki.css), limited
 *                            to the old script's Outfitter. So the stylesheet page
 *                            can be replaced at the same time as the script page:
 *                            while Fandom still serves the old script (its review),
 *                            the old Outfitter keeps its old look.
 * and from the item lists (linkTemplates(), spritePages()):
 *   Template:OutfiterLink, Template:MountLink, Template:CreatureLink and the list
 *   of sprite pages Outfiter:<Folder>/<Name>.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.OutfitterBundle = factory(); }
}(this, function () {
    'use strict';

    // The data files, in load order. They assign window.OutfiterSettings etc.; inside
    // the bundle "window" is the private namespace, so these names never become global.
    var DATA_FILES = [
        'js/outfitter-settings.js',
        'js/outfitter-assets.js',
        'js/outfitter-new-assets.js',
        'js/outfitter-asset-rules.js'
    ];
    var APP_FILE = 'js/outfitter-app.js';
    var BOOT_FILE = 'js/outfitter-boot.js';
    var NEW_ASSETS_FILE = 'js/outfitter-new-assets.js';
    var CSS_FILE = 'css/outfitter.css';
    var LEGACY_CSS_FILE = 'css/legacy-wiki.css';
    // Images the script draws or shows itself (keys are used in outfitter-app.js: env.images.*)
    var SCRIPT_IMAGES = {
        loading: 'images/outfitter-loading.gif',
        error: 'images/outfitter-error.png',
        floor: 'images/ui/floor.png',
        name_font: 'images/ui/name-font.png',
        hp_bar: 'images/ui/hp-bar.png'
    };
    // The script puts this class on #outfiter_container (with the stylesheet's build
    // id). The old wiki script does not, so the old stylesheet rules only reach it.
    var NEW_CLASS = 'outfiter_v2';
    var LEGACY_SCOPE = ':where(#outfiter_container:not(.' + NEW_CLASS + ')) ';
    var MIME = { png: 'image/png', gif: 'image/gif' };
    var WIKI = 'https://tibia.fandom.com/wiki/';

    // -------------------------------------------------------------------------
    // SHA-256 (hex) of a text, UTF-8 encoded. Plain JavaScript so that Node and
    // every browser give the same build ids.
    // -------------------------------------------------------------------------
    var K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    function sha256(text) {
        var bytes = new TextEncoder().encode(text),
            n = bytes.length,
            blocks = Math.ceil((n + 9) / 64),
            w = new Uint32Array(blocks * 16),
            W = new Uint32Array(64),
            H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19],
            i, b, x, y, a, bb, c, d, e, f, g, h, t1, t2, hex = '';
        for (i = 0; i < n; i++) { w[i >> 2] |= bytes[i] << (24 - (i & 3) * 8); }
        w[n >> 2] |= 0x80 << (24 - (n & 3) * 8);
        w[blocks * 16 - 1] = (n * 8) >>> 0;
        w[blocks * 16 - 2] = Math.floor(n / 0x20000000);
        for (b = 0; b < blocks; b++) {
            for (i = 0; i < 16; i++) { W[i] = w[b * 16 + i]; }
            for (i = 16; i < 64; i++) {
                x = W[i - 15];
                y = W[i - 2];
                W[i] = (W[i - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) +
                    W[i - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) >>> 0;
            }
            a = H[0]; bb = H[1]; c = H[2]; d = H[3]; e = H[4]; f = H[5]; g = H[6]; h = H[7];
            for (i = 0; i < 64; i++) {
                t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) +
                    ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
                t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) +
                    ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
                h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
            }
            H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + bb) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
            H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
        }
        for (i = 0; i < 8; i++) { hex += ('00000000' + H[i].toString(16)).slice(-8); }
        return hex;
    }

    function repeat(ch, count) { return new Array(Math.max(0, count) + 1).join(ch); }

    /**
     * The syntax error in a script, or null. new Function() only parses the text
     * (it is never called). Where a page forbids that (content security rules),
     * nothing can be checked and null is returned.
     */
    function syntaxError(text) {
        try {
            /* jshint evil: true */
            new Function(text); // eslint-disable-line no-new-func
            return null;
        } catch (e) {
            return e instanceof SyntaxError ? e.message : null;
        }
    }

    // -------------------------------------------------------------------------
    // Stylesheet
    // -------------------------------------------------------------------------

    /** The images src/css/outfitter.css refers to (url('../images/...')), paths relative to src/. */
    function cssImageRefs(css) {
        var refs = [], re = /url\('\.\.\/(images\/[^']+)'\)/g, m;
        while ((m = re.exec(css))) { if (refs.indexOf(m[1]) < 0) { refs.push(m[1]); } }
        return refs;
    }

    /**
     * Calls fn(prelude) for the selector list of every style rule (not for @media /
     * @container / ... preludes) and puts its answer in place. Comments and
     * declarations are kept as they are.
     */
    function mapSelectors(css, fn) {
        return css.replace(/\/\*[\s\S]*?\*\/|[^{};\/]*(?:\/(?!\*)[^{};\/]*)*\{/g, function (match) {
            if (match.charAt(0) === '/' && match.charAt(1) === '*') { return match; }
            var prelude = match.slice(0, -1), lead = prelude.match(/^\s*/)[0], body = prelude.slice(lead.length);
            if (!body.trim() || body.charAt(0) === '@') { return match; }
            return lead + fn(body) + '{';
        });
    }

    /** Splits a selector list at its top-level commas. */
    function splitSelectors(list) {
        var parts = [], depth = 0, start = 0, i, ch;
        for (i = 0; i < list.length; i++) {
            ch = list.charAt(i);
            if (ch === '(' || ch === '[') { depth++; }
            else if (ch === ')' || ch === ']') { depth--; }
            else if (ch === ',' && depth === 0) { parts.push(list.slice(start, i)); start = i + 1; }
        }
        parts.push(list.slice(start));
        return parts;
    }

    /** The new stylesheet: every rule only for an Outfitter of this build. */
    function scopeNew(css, cssBuild) {
        return mapSelectors(css, function (selectors) {
            return selectors
                .replace(/#outfiter_container(?![\w-])/g, '#outfiter_container.' + cssBuild)
                .replace(/\.outfiter_help_tip(?![\w-])/g, '.outfiter_help_tip.' + cssBuild);
        });
    }

    /** The old wiki stylesheet: every rule only for the old script's Outfitter. */
    function scopeLegacy(css) {
        return mapSelectors(css, function (selectors) {
            return splitSelectors(selectors).map(function (sel) {
                var lead = sel.match(/^\s*/)[0], trail = sel.match(/\s*$/)[0];
                return lead + LEGACY_SCOPE + sel.trim() + trail;
            }).join(',');
        });
    }

    function buildCss(input) {
        var css = input.text(CSS_FILE), legacy = input.text(LEGACY_CSS_FILE), missing = [], markers, cssBuild, scoped;
        css = css.replace(/url\('\.\.\/(images\/[^']+)'\)/g, function (match, rel) {
            var uri = dataUri(input, rel);
            if (!uri) { missing.push(rel); return match; }
            return 'url("' + uri + '")';
        });
        if (missing.length) { throw new Error('src/css/outfitter.css refers to missing images: ' + missing.join(', ')); }
        [[CSS_FILE, css], [LEGACY_CSS_FILE, legacy]].forEach(function (pair) {
            if (/url\(\s*(?!['"]?data:)/.test(pair[1])) {
                throw new Error('src/' + pair[0] + ' contains a url() that is not an image in src/images/: the wiki cannot load relative files');
            }
        });
        markers = css.split('OUTFITER_CSS_BUILD').length - 1;
        if (markers !== 1) { throw new Error('src/css/outfitter.css must contain the marker OUTFITER_CSS_BUILD exactly once (found ' + markers + ')'); }
        cssBuild = 'ob-' + input.sha(css + '\n' + legacy).slice(0, 12);
        scoped = scopeNew(css.replace('OUTFITER_CSS_BUILD', cssBuild), cssBuild);
        return {
            cssBuild: cssBuild,
            // built into the script (used when MediaWiki:Outfiter.css is missing or another version)
            builtin: scoped,
            // MediaWiki:Outfiter.css
            file: scoped.replace(/\s+$/, '') + '\n\n' +
                '/* =============================================================================\n' +
                ' *  The stylesheet the wiki had before this version (src/' + LEGACY_CSS_FILE + '),\n' +
                ' *  for the old MediaWiki:Outfiter.js only: Fandom reviews script changes before\n' +
                ' *  readers get them, but not stylesheet changes, so for a while the old script\n' +
                ' *  runs with this stylesheet. None of these rules reaches the new Outfitter.\n' +
                ' * ============================================================================= */\n' +
                scopeLegacy(legacy).replace(/^\s+/, '')
        };
    }

    function dataUri(input, rel) {
        var b64 = input.image(rel), ext = rel.split('.').pop().toLowerCase();
        if (b64 === null || b64 === undefined) { return null; }
        if (!MIME[ext]) { throw new Error('Unsupported image type: ' + rel); }
        return 'data:' + MIME[ext] + ';base64,' + b64;
    }

    function banner(kind, version, buildId) {
        var what = kind === 'css' ? 'MediaWiki:Outfiter.css' : 'MediaWiki:Outfiter.js';
        return '/*\n' +
            ' * ' + what + ' - TibiaWiki Outfitter ' + version + ' (build ' + buildId + ')\n' +
            ' *\n' +
            ' * GENERATED FILE, made from Outfiter_Replacement/src/\n' +
            ' * (' + (kind === 'css' ? 'src/css/' : 'src/js/*.js, src/images/, src/css/') + ') by\n' +
            ' * tools/wiki-update/ or scripts/build.js. Make changes there; a change made only\n' +
            ' * on the wiki is lost at the next update. See Outfiter_Replacement/INSTALLATION.md\n' +
            ' */\n';
    }

    // -------------------------------------------------------------------------
    // The two files
    // -------------------------------------------------------------------------

    /**
     * input: {
     *   version: '2.1.0' (from package.json),
     *   text:  function (relPath) -> the text of src/<relPath> (throws if missing),
     *   image: function (relPath) -> the base64 of src/<relPath>, or null if missing,
     *   sha:   optional function (text) -> SHA-256 hex (default: sha256 above)
     * }
     * Returns { js, css, cssBuild, buildId, version, sources, problems }; problems
     * lists what was left out (a typo in src/js/outfitter-new-assets.js).
     */
    function assemble(input) {
        var src = {
            version: input.version,
            sha: input.sha || sha256,
            image: input.image,
            text: function (rel) { return String(input.text(rel)).replace(/\r\n/g, '\n'); }
        };
        var styles = buildCss(src), images = {}, problems = [], parts, dataPart, appPart, bootPart, buildId, buildPart, js, sources = {};
        Object.keys(SCRIPT_IMAGES).forEach(function (key) {
            images[key] = dataUri(src, SCRIPT_IMAGES[key]);
            if (!images[key]) { throw new Error('missing image src/' + SCRIPT_IMAGES[key]); }
        });

        parts = DATA_FILES.map(function (rel) {
            var text = src.text(rel), error;
            // A typo in the new items (edited by hand, e.g. on the GitHub website) must
            // not stop the whole script: leave them out; the Outfitter then shows its
            // "newly added items are not shown" notice. Reported in result.problems.
            if (rel === NEW_ASSETS_FILE && (error = syntaxError(text))) {
                problems.push('src/' + rel + ' has a typo (' + error + '), so the new items in it are left out. ' +
                    'Fix it: the Asset Helper\'s "Check new items" or "npm run validate" names the line.');
                text = '// src/' + rel + ' has a typo (' + error.replace(/[\r\n]+/g, ' ') + '); its items are left out.\n' +
                    'window.OutfiterNewAssets = undefined;';
            }
            return '// ---- src/' + rel + ' ' + repeat('-', Math.max(4, 70 - rel.length)) + '\n' +
                '(function (window, module, define) {\n' + text.replace(/\s+$/, '') + '\n}).call(ns, ns);\n';
        });
        dataPart = parts.join('\n');
        appPart = '// ---- src/' + APP_FILE + ' ' + repeat('-', 60) + '\n' +
            '(function () {\n' + src.text(APP_FILE).replace(/\s+$/, '') + '\n}());\n';
        bootPart = '// ---- src/' + BOOT_FILE + ' ' + repeat('-', 59) + '\n' +
            src.text(BOOT_FILE).replace(/\s+$/, '') + '\n';

        // The build id covers everything that ends up in the script and the stylesheet.
        buildId = src.sha([dataPart, appPart, bootPart, styles.file, JSON.stringify(images), src.version].join('\n')).slice(0, 12);
        buildPart = '// ---- built-in images and stylesheet (scripts/lib/bundle-core.js) ' + repeat('-', 10) + '\n' +
            'ns.BUILD = ' + JSON.stringify({
                version: src.version,
                id: buildId,
                css_build: styles.cssBuild,
                new_class: NEW_CLASS,
                images: images,
                css_text: styles.builtin
            }, null, 1).replace(/\n\s*/g, ' ') + ';\n';

        js = banner('js', src.version, buildId) +
            '(function (window, document, $) {\n' +
            '\'use strict\';\n' +
            'if (!$ || !$.fn) {\n' +
            '    if (window.console && console.error) { console.error(\'[Outfitter] jQuery is missing; the Outfitter cannot start.\'); }\n' +
            '    return;\n' +
            '}\n' +
            '// private namespace for the data files and the app (see src/js/outfitter-app.js)\n' +
            'var ns = {};\n\n' +
            [dataPart, buildPart, appPart, bootPart].join('\n') +
            '}(window, document, window.jQuery));\n';

        DATA_FILES.concat([APP_FILE, BOOT_FILE]).forEach(function (rel) { sources['src/' + rel] = src.text(rel); });
        return {
            problems: problems,
            sources: sources,
            js: js,
            css: banner('css', src.version, buildId) + styles.file,
            cssBuild: styles.cssBuild,
            buildId: buildId,
            version: src.version
        };
    }

    // -------------------------------------------------------------------------
    // Wiki pages made from the item lists
    // -------------------------------------------------------------------------
    var GENERATED_NOTE = 'This page is made from the Outfitter\'s item lists (MediaWiki:Outfiter.js) by the Outfitter\'s update page; ' +
        'to add an entry, add the item to the Outfitter and replace this page with the new version.';

    function switchCases(lists) {
        var lines = [];
        lists.forEach(function (pair) {
            (pair.names || []).forEach(function (name, i) {
                if (typeof name === 'string' && name) { lines.push('| ' + name.replace(/_/g, ' ') + ' = ' + (pair.first + i)); }
            });
        });
        return lines.join('\n') + '\n';
    }

    /**
     * Template:OutfiterLink, Template:MountLink and Template:CreatureLink for the
     * merged item lists A (after mergeNewAssets). Same layout as the pages the old
     * script's "Update OutfiterLink and MountLink Templates" button wrote, with two
     * fixes: every "_" becomes a space (it changed only the first one, so
     * "Lion of_War" never matched), and MountLink has a space before its link text.
     */
    function linkTemplates(A) {
        var creatureExample = 'Rat', creatureId = A.outfiter_creature_names.indexOf(creatureExample);
        if (creatureId < 0) { creatureExample = String(A.outfiter_creature_names[1]).replace(/_/g, ' '); creatureId = 1; }
        return {
            'Template:OutfiterLink': '<noinclude>\n' +
                'This template is a helper template for [[Template:Infobox Outfit]] and can be used to generate an outfiter link, based on the name of the outfit. The input parameter is the \'\'\'name\'\'\' of the outfit, which defaults to "Citizen". The output is a hyperlink to the [[Outfiter]], with the given outfit pre-selected. For example, if you would call the template using: <pre><nowiki>{{OutfiterLink|Jester}}</nowiki></pre>\n' +
                'The output would be the following hyperlink: [' + WIKI + 'Outfiter?o=16&f=2&f=2&c1=78&c2=69&c3=58&c4=76 Outfiter]\n' +
                GENERATED_NOTE + '\n' +
                '[[Category:Templates]]\n' +
                '</noinclude><includeonly>[' + WIKI + 'Outfiter?o={{#switch:{{{1|}}}\n' +
                switchCases([
                    { names: A.outfiter_names0, first: 0 },
                    { names: A.outfiter_names100, first: 100 },
                    { names: A.outfiter_names200, first: 200 }
                ]) +
                '| #default = 0}}&f=2&f=2&c1=78&c2=69&c3=58&c4=76 Outfiter]</includeonly>',
            'Template:MountLink': '<noinclude>\n' +
                '\tThis template is a helper template for [[Template:Infobox Mount]] and can be used to generate an outfiter link, based on the name of the mount. The input parameter is the \'\'\'name\'\'\' of the mount, which defaults to "None".\n' +
                '\tThe output is a hyperlink to the [[Outfiter]], with the given mount pre-selected. For example, if you would call the template using: <pre><nowiki>{{MountLink|Donkey}}</nowiki></pre>\n' +
                'The output would be the following hyperlink: [' + WIKI + 'Outfiter?o=105&f=2&m=16 Outfiter]\n' +
                GENERATED_NOTE + '\n' +
                '[[Category:Templates]]\n' +
                '</noinclude><includeonly>[' + WIKI + 'Outfiter?o=105&f=2&m={{#switch:{{{1|}}}\n' +
                switchCases([{ names: A.outfiter_mount_names, first: 0 }]) +
                '| #default = 0}} Outfiter]</includeonly>',
            'Template:CreatureLink': '<noinclude>\n' +
                'This template is a helper template that can be used to generate an outfiter link, based on the name of the creature. The input parameter is the \'\'\'name\'\'\' of the creature, which defaults to "None".\n' +
                'The output is a hyperlink to the [[Outfiter]], with the given creature pre-selected. For example, if you would call the template using: <pre><nowiki>{{CreatureLink|' + creatureExample + '}}</nowiki></pre>\n' +
                'The output would be the following hyperlink: [' + WIKI + 'Outfiter?o=105&f=2&cr=' + creatureId + ' Outfiter]\n' +
                GENERATED_NOTE + '\n' +
                '[[Category:Templates]]\n' +
                '</noinclude><includeonly>[' + WIKI + 'Outfiter?o=105&f=2&cr={{#switch:{{{1|}}}\n' +
                switchCases([{ names: A.outfiter_creature_names, first: 0 }]) +
                '| #default = 0}} Outfiter]</includeonly>'
        };
    }

    /** The sprite pages Outfiter:<Folder>/<Name> the Outfitter can ask for (rules: OutfiterAssetRules). */
    function spritePages(A, rules) {
        var seen = {}, pages = [];
        rules.expectedFiles(A).forEach(function (f) {
            var title = 'Outfiter:' + f.folder + '/' + f.name.replace(/_/g, ' ');
            if (seen[title]) { return; }
            seen[title] = true;
            pages.push({ title: title, folder: f.folder, name: f.name, file: 'base64/' + f.folder + '/' + f.name + '.txt' });
        });
        return pages;
    }

    // -------------------------------------------------------------------------
    // In a browser: download the source files from the website and assemble them
    // -------------------------------------------------------------------------
    function fetchOk(url) {
        // no-cache: always ask the server, so a change made a minute ago is used
        return fetch(url, { cache: 'no-cache' }).then(function (response) {
            if (!response.ok) { throw new Error(url + ' could not be loaded (HTTP ' + response.status + ')'); }
            return response;
        });
    }

    function base64FromBuffer(buffer) {
        var bytes = new Uint8Array(buffer), chunks = [], i;
        for (i = 0; i < bytes.length; i += 0x8000) {
            chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
        }
        return btoa(chunks.join(''));
    }

    /**
     * base: the address of the Outfiter_Replacement folder (ending in "/").
     * Resolves with assemble()'s result.
     */
    function assembleFromSite(base) {
        var texts = {}, images = {}, version;
        var textFiles = DATA_FILES.concat([APP_FILE, BOOT_FILE, CSS_FILE, LEGACY_CSS_FILE]);
        return Promise.all([
            fetchOk(base + 'package.json').then(function (r) { return r.json(); }).then(function (pkg) { version = pkg.version; })
        ].concat(textFiles.map(function (rel) {
            return fetchOk(base + 'src/' + rel).then(function (r) { return r.text(); }).then(function (t) { texts[rel] = t; });
        }))).then(function () {
            var wanted = cssImageRefs(texts[CSS_FILE]);
            Object.keys(SCRIPT_IMAGES).forEach(function (k) { if (wanted.indexOf(SCRIPT_IMAGES[k]) < 0) { wanted.push(SCRIPT_IMAGES[k]); } });
            return Promise.all(wanted.map(function (rel) {
                return fetch(base + 'src/' + rel, { cache: 'no-cache' }).then(function (r) {
                    if (!r.ok) { images[rel] = null; return null; }
                    return r.arrayBuffer().then(function (buf) { images[rel] = base64FromBuffer(buf); });
                });
            }));
        }).then(function () {
            return assemble({
                version: version,
                text: function (rel) {
                    if (!Object.prototype.hasOwnProperty.call(texts, rel)) { throw new Error('src/' + rel + ' was not loaded'); }
                    return texts[rel];
                },
                image: function (rel) { return Object.prototype.hasOwnProperty.call(images, rel) ? images[rel] : null; }
            });
        });
    }

    return {
        DATA_FILES: DATA_FILES,
        APP_FILE: APP_FILE,
        BOOT_FILE: BOOT_FILE,
        CSS_FILE: CSS_FILE,
        LEGACY_CSS_FILE: LEGACY_CSS_FILE,
        SCRIPT_IMAGES: SCRIPT_IMAGES,
        NEW_ASSETS_FILE: NEW_ASSETS_FILE,
        NEW_CLASS: NEW_CLASS,
        sha256: sha256,
        syntaxError: syntaxError,
        cssImageRefs: cssImageRefs,
        mapSelectors: mapSelectors,
        splitSelectors: splitSelectors,
        scopeNew: scopeNew,
        scopeLegacy: scopeLegacy,
        assemble: assemble,
        linkTemplates: linkTemplates,
        spritePages: spritePages,
        assembleFromSite: assembleFromSite
    };
}));
