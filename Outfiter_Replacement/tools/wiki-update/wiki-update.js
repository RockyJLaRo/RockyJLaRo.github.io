/*
 * Update page (tools/wiki-update/): makes every TibiaWiki page of the Outfitter
 * from the files on this website, with scripts/lib/bundle-core.js - the same build
 * as "npm run build" and the standalone page - and offers each one to copy:
 *   MediaWiki:Outfiter.js, MediaWiki:Outfiter.css,
 *   Template:OutfiterLink, Template:MountLink, Template:CreatureLink,
 *   the sprite pages Outfiter:<Folder>/<Name> (a console tool for many at once,
 *   or one by one).
 * Nothing here can change TibiaWiki: a web page on another site is not allowed to.
 */
(function () {
    'use strict';

    var WIKI = 'https://tibia.fandom.com/wiki/';
    var BASE = new URL('../../', location.href).href;
    var NEW_ASSETS = 'src/js/outfitter-new-assets.js';
    var $ = function (id) { return document.getElementById(id); };

    function showProblem(text) {
        var p = document.createElement('p');
        p.textContent = text;
        $('page-problems').appendChild(p);
        $('page-problems').hidden = false;
    }

    function kb(text) { return (new Blob([text]).size / 1024).toFixed(0) + ' KB'; }

    /** Copy a (long) text; resolves when done. */
    function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).catch(function () { return copyByHand(text); });
        }
        return copyByHand(text);
    }
    function copyByHand(text) {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.left = '-9999px';
        document.body.appendChild(area);
        area.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (ignore) { }
        document.body.removeChild(area);
        return ok ? Promise.resolve() : Promise.reject(new Error('the browser did not allow copying; use Download instead'));
    }

    function download(fileName, text) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }

    function wikiUrl(title, edit) { return WIKI + encodeURI(title.replace(/ /g, '_')) + (edit ? '?action=edit' : ''); }

    /** One wiki page to copy: name, size, Copy / Download / open buttons. */
    function pageCard(holder, title, text, note, blocked) {
        var card = document.createElement('div'), head = document.createElement('p'), link = document.createElement('a'),
            copy = document.createElement('button'), save = document.createElement('button'), open = document.createElement('a'),
            result = document.createElement('span');
        card.className = 'wiki-page';
        card.setAttribute('data-page', title);
        link.href = wikiUrl(title);
        link.textContent = title;
        link.target = '_blank';
        link.rel = 'noopener';
        head.appendChild(link);
        head.appendChild(document.createTextNode(' (' + kb(text) + (note ? ', ' + note : '') + ')'));
        copy.type = 'button';
        copy.textContent = 'Copy';
        copy.className = 'copy-page';
        save.type = 'button';
        save.textContent = 'Download';
        open.href = wikiUrl(title, true);
        open.target = '_blank';
        open.rel = 'noopener';
        open.className = 'button-link';
        open.textContent = 'Open the page to edit';
        result.className = 'copy-result hint';
        result.setAttribute('aria-live', 'polite');
        if (blocked) {
            copy.disabled = save.disabled = true;
            copy.title = save.title = 'Fix the problems at the top of this page first';
        }
        copy.addEventListener('click', function () {
            result.textContent = 'Copying...';
            copyText(text).then(function () { result.textContent = 'Copied. Paste it into the page on TibiaWiki.'; },
                function (e) { result.textContent = 'Not copied: ' + e.message; });
        });
        save.addEventListener('click', function () { download(title.replace(/[:\/]/g, '-') + (/\.(js|css)$/.test(title) ? '' : '.wikitext'), text); });
        card.appendChild(head);
        card.appendChild(copy);
        card.appendChild(save);
        card.appendChild(open);
        card.appendChild(result);
        holder.appendChild(card);
    }

    /** The item lists as the script has them (built-in + new items), from the downloaded files. */
    function itemLists(sources) {
        var ns = {}, A, merged, entries;
        ['src/js/outfitter-assets.js', NEW_ASSETS, 'src/js/outfitter-asset-rules.js'].forEach(function (file) {
            try {
                // the same wrapper as in the script (scripts/lib/bundle-core.js)
                new Function('window', 'module', 'define', sources[file]).call(ns, ns); // eslint-disable-line no-new-func
            } catch (e) {
                if (file !== NEW_ASSETS) { throw new Error(file + ' could not be read: ' + e.message); }
            }
        });
        if (!ns.OutfiterAssets || !ns.OutfiterAssetRules) { throw new Error('the item lists could not be read'); }
        A = JSON.parse(JSON.stringify(ns.OutfiterAssets));
        entries = Object.prototype.toString.call(ns.OutfiterNewAssets) === '[object Array]' ? ns.OutfiterNewAssets : [];
        merged = ns.OutfiterAssetRules.mergeNewAssets(A, JSON.parse(JSON.stringify(entries)));
        return { A: A, rules: ns.OutfiterAssetRules, added: merged.added, problems: merged.problems.map(function (p) { return p.message; }) };
    }

    // -------------------------------------------------------------------------
    // The sprite page tool (pasted into the console of a TibiaWiki page)
    // -------------------------------------------------------------------------
    function spriteTool(pages, buildId) {
        var list = pages.map(function (p) { return [p.folder, p.name]; });
        return [
            '/* TibiaWiki Outfitter - sprite page tool (Outfitter build ' + buildId + ', ' + list.length + ' pages).',
            ' * Made by ' + location.href,
            ' * Paste it into the browser console on a TibiaWiki page while you are logged in.',
            ' * It checks which sprite pages Outfiter:<Folder>/<Name> are missing and lists them;',
            ' * only if you confirm, it creates them with the text of the files on',
            ' * ' + BASE + 'base64/ - one page every 2 seconds. It never changes an existing',
            ' * page. Reload the tab to stop it. */',
            '(async function () {',
            '    var BASE = ' + JSON.stringify(BASE + 'base64/') + ';',
            '    var PAGES = ' + JSON.stringify(list) + ';',
            '    var WAIT_MS = 2000, SUMMARY = "Outfitter sprite page (sprite page tool)";',
            '    var say = function (text) { console.log("%c[Outfitter sprites] " + text, "color: #1a7f37"); };',
            '    var sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };',
            '    if (!window.mw || !mw.config || !mw.loader) { alert("Open a page of TibiaWiki first, then paste this into its console."); return; }',
            '    if (mw.config.get("wgServerName") !== "tibia.fandom.com" && !confirm("This is not tibia.fandom.com but " + mw.config.get("wgServerName") + ". Continue anyway?")) { return; }',
            '    if (!mw.config.get("wgUserName")) { alert("Log in first: the pages are created under your account."); return; }',
            '    await mw.loader.using(["mediawiki.api"]);',
            '    var api = new mw.Api(), byTitle = {}, titles = [], missing = [];',
            '    PAGES.forEach(function (p) { var t = "Outfiter:" + p[0] + "/" + p[1].replace(/_/g, " "); byTitle[t] = p; titles.push(t); });',
            '    for (var i = 0; i < titles.length; i += 50) {',
            '        var r = await api.get({ action: "query", titles: titles.slice(i, i + 50), formatversion: 2 });',
            '        var back = {};',
            '        (r.query.normalized || []).forEach(function (n) { back[n.to] = n.from; });',
            '        (r.query.pages || []).forEach(function (page) { if (page.missing) { missing.push(back[page.title] || page.title); } });',
            '        say("checked " + Math.min(i + 50, titles.length) + " of " + titles.length + " sprite pages");',
            '    }',
            '    if (!missing.length) { say("All " + titles.length + " sprite pages exist. Nothing to do."); return; }',
            '    say(missing.length + " of " + titles.length + " sprite pages are missing:");',
            '    console.log(missing.join("\\n"));',
            '    if (!confirm(missing.length + " of " + titles.length + " sprite pages are missing on this wiki (listed in the console).\\n\\n" +',
            '        "Create them now? One page every " + (WAIT_MS / 1000) + " seconds, about " + Math.ceil(missing.length * WAIT_MS / 60000) + " minute(s).\\n" +',
            '        "Keep this tab open; reload it to stop.")) { say("Nothing was created."); return; }',
            '    var created = 0, existed = 0, failed = [], fetchFailures = 0;',
            '    for (var j = 0; j < missing.length; j++) {',
            '        var title = missing[j], p = byTitle[title];',
            '        try {',
            '            var res = await fetch(BASE + encodeURIComponent(p[0]) + "/" + encodeURIComponent(p[1]) + ".txt", { cache: "no-cache" });',
            '            if (!res.ok) { throw new Error("its file could not be downloaded (HTTP " + res.status + ")"); }',
            '            var text = await res.text();',
            '            fetchFailures = 0;',
            '            if (!/^(<pre id="|#REDIRECT)/i.test(text.trim())) { throw new Error("its file is not a sprite page"); }',
            '            await api.postWithEditToken({ action: "edit", title: title, text: text, summary: SUMMARY, createonly: true, bot: true, watchlist: "nochange" });',
            '            created++;',
            '        } catch (e) {',
            '            if (e === "articleexists") { existed++; }',
            '            else if (e === "ratelimited" || e === "maxlag") { say("The wiki asks to slow down; waiting a minute."); await sleep(60000); j--; continue; }',
            '            else {',
            '                failed.push(title + ": " + (e && e.message ? e.message : e));',
            '                if (e instanceof TypeError && ++fetchFailures >= 3) { say("Stopped: the files on " + BASE + " cannot be downloaded from this page."); break; }',
            '            }',
            '        }',
            '        say((j + 1) + " of " + missing.length + ": " + title + " (" + created + " created" + (existed ? ", " + existed + " existed meanwhile" : "") + (failed.length ? ", " + failed.length + " failed" : "") + ")");',
            '        await sleep(WAIT_MS);',
            '    }',
            '    say("Finished: " + created + " created, " + existed + " existed already, " + failed.length + " failed.");',
            '    if (failed.length) { console.warn("[Outfitter sprites] Not created:\\n" + failed.join("\\n")); }',
            '}());',
            ''
        ].join('\n');
    }

    // -------------------------------------------------------------------------
    // Sprite pages by hand
    // -------------------------------------------------------------------------
    function spriteList(pages, newPages) {
        var holder = $('sprite-list'), search = $('sprite-search');
        function row(page) {
            var li = document.createElement('li'), link = document.createElement('a'), copy = document.createElement('button'),
                result = document.createElement('span');
            link.href = wikiUrl(page.title, true);
            link.target = '_blank';
            link.rel = 'noopener';
            link.textContent = page.title;
            copy.type = 'button';
            copy.textContent = 'Copy text';
            result.className = 'copy-result hint';
            copy.addEventListener('click', function () {
                result.textContent = 'Copying...';
                fetch(BASE + 'base64/' + encodeURIComponent(page.folder) + '/' + encodeURIComponent(page.name) + '.txt', { cache: 'no-cache' })
                    .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.text(); })
                    .then(copyText)
                    .then(function () { result.textContent = 'Copied.'; }, function (e) { result.textContent = 'Not copied: ' + e.message; });
            });
            li.appendChild(copy);
            li.appendChild(link);
            li.appendChild(result);
            return li;
        }
        function show() {
            var q = search.value.trim().toLowerCase().replace(/_/g, ' '), shown = q ?
                pages.filter(function (p) { return p.title.toLowerCase().indexOf(q) >= 0; }) : newPages;
            holder.textContent = '';
            shown.slice(0, 100).forEach(function (p) { holder.appendChild(row(p)); });
            if (!shown.length) {
                var li = document.createElement('li');
                li.className = 'hint';
                li.textContent = q ? 'No sprite page matches "' + search.value + '".' : 'There are no items in ' + NEW_ASSETS + ' right now; search for a page.';
                holder.appendChild(li);
            } else if (shown.length > 100) {
                var more = document.createElement('li');
                more.className = 'hint';
                more.textContent = '... and ' + (shown.length - 100) + ' more; type more of the name.';
                holder.appendChild(more);
            }
        }
        search.addEventListener('input', show);
        show();
    }

    // -------------------------------------------------------------------------
    // Start
    // -------------------------------------------------------------------------
    if (location.protocol === 'file:') {
        $('status').textContent = '';
        showProblem('This page was opened directly from disk, so it cannot load the Outfitter\'s files. Open it on the website, or start a local server ("npm start") and open http://localhost:8080/tools/wiki-update/.');
        return;
    }
    if (!window.OutfitterBundle) {
        $('status').textContent = '';
        showProblem('scripts/lib/bundle-core.js did not load, so the pages cannot be made.');
        return;
    }

    window.OutfitterBundle.assembleFromSite(BASE).then(function (result) {
        var lists = itemLists(result.sources), problems = result.problems.concat(lists.problems),
            templates = window.OutfitterBundle.linkTemplates(lists.A),
            pages = window.OutfitterBundle.spritePages(lists.A, lists.rules),
            kinds = { creature: 'creature', mount: 'mount', outfit: 'outfit', other_outfit: 'outfit' },
            addedKeys = {}, newPages, blocked = problems.length > 0, tool;
        lists.added.forEach(function (a) { addedKeys[kinds[a.type] + ':' + a.id] = true; });
        newPages = lists.rules.expectedFiles(lists.A).filter(function (f) { return addedKeys[f.kind + ':' + f.id]; })
            .map(function (f) { return 'Outfiter:' + f.folder + '/' + f.name.replace(/_/g, ' '); })
            .filter(function (t, i, all) { return all.indexOf(t) === i; })
            .map(function (t) { return pages.filter(function (p) { return p.title === t; })[0]; });

        problems.forEach(showProblem);
        if (blocked) {
            showProblem('Fix ' + (problems.length === 1 ? 'this' : 'these') + ' first (the Asset Helper\'s "Check new items" helps). ' +
                'Until then the pages below cannot be copied: the Outfitter would show readers a notice about it.');
        }
        $('status').textContent = 'Outfitter ' + result.version + ', build ' + result.buildId + ': ' +
            lists.A.outfiter_names0.concat(lists.A.outfiter_names100, lists.A.outfiter_names200)
                .filter(function (n) { return n && n !== 'None'; }).length + ' outfits, ' +
            (lists.A.outfiter_mount_names.length - 1) + ' mounts, ' + (lists.A.outfiter_creature_names.length - 1) + ' creatures' +
            (lists.added.length ? ' (' + lists.added.length + ' of them from ' + NEW_ASSETS + ')' : '') + '.';
        document.body.setAttribute('data-build', result.buildId);

        pageCard($('file-pages'), 'MediaWiki:Outfiter.js', result.js, 'the script; Fandom reviews it', blocked);
        pageCard($('file-pages'), 'MediaWiki:Outfiter.css', result.css, 'the stylesheet; live at once', blocked);
        ['Template:OutfiterLink', 'Template:MountLink', 'Template:CreatureLink'].forEach(function (title) {
            pageCard($('template-pages'), title, templates[title], '', blocked);
        });

        $('sprite-count').textContent = 'There are ' + pages.length + ' of them.';
        tool = spriteTool(pages, result.buildId);
        $('copy-tool').addEventListener('click', function () {
            $('copy-tool-result').textContent = 'Copying...';
            copyText(tool).then(function () { $('copy-tool-result').textContent = 'Copied (' + kb(tool) + ').'; },
                function (e) { $('copy-tool-result').textContent = 'Not copied: ' + e.message; });
        });
        spriteList(pages, newPages);
        $('build-id').textContent = result.buildId;
        ['files-section', 'templates-section', 'sprites-section', 'check-section'].forEach(function (id) { $(id).hidden = false; });
        // for the tests (tests/e2e/wiki-update.spec.js)
        window.OutfitterUpdate = { result: result, templates: templates, pages: pages, newPages: newPages, tool: tool };
    }, function (error) {
        $('status').textContent = '';
        showProblem('The pages could not be made: ' + error.message);
    });
}());
