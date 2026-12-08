// Unit tests for the build (scripts/lib/bundle-core.js, bundle.js, scripts/build.js):
// the files that go to the wiki must be plain ES5, self-contained, add one global
// name only, hold exactly the data of the original Outfitter, and be safe to save
// while the old script is still live. The templates must match the wiki's.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const acorn = require('acorn');
const { build, core, ROOT } = require('../../scripts/lib/bundle');
const { checkEs5, toJs, mergedLists } = require('../../scripts/build');
const { extractLists } = require('../../scripts/compare-production');

const LEGACY = path.join(ROOT, 'tests', 'legacy');

const ORIGINAL = path.resolve(ROOT, '..');
const hasOriginal = fs.existsSync(path.join(ORIGINAL, 'js', 'outfitter-assets.js'));

/** Run the built script in a sandbox with a minimal jQuery stand-in; returns the sandbox. */
function runBundle(js, withJquery = true) {
    const logs = [];
    const ready = [];
    const sandbox = {
        console: { error: (m) => logs.push(['error', m]), warn: (m) => logs.push(['warn', m]), log() { } },
        document: {}
    };
    if (withJquery) {
        const $ = function (fn) { if (typeof fn === 'function') { ready.push(fn); } return $; };
        $.fn = {};
        sandbox.jQuery = $;
    }
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    const before = Object.keys(sandbox);
    vm.runInContext(js, sandbox, { filename: 'MediaWiki-Outfiter.js' });
    return { sandbox, logs, ready, added: Object.keys(sandbox).filter((k) => !before.includes(k)) };
}

/** window.* names a data file defines, run on its own. */
function runData(file) {
    const sandbox = { window: {} };
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
    return JSON.parse(JSON.stringify(sandbox.window));
}

test('the script is plain ES5 (every MediaWiki version can parse it)', () => {
    const result = build();
    assert.doesNotThrow(() => acorn.parse(result.js, { ecmaVersion: 5 }));
    assert.doesNotThrow(() => checkEs5(result.js, result.sources));
});

test('the same sources always give the same files', () => {
    const a = build(), b = build();
    assert.strictEqual(a.js, b.js);
    assert.strictEqual(a.css, b.css);
    assert.strictEqual(a.buildId, b.buildId);
});

test('npm run build:check passes (it builds; vendor/jquery.min.js is up to date)', () => {
    const run = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build.js'), '--check'], { encoding: 'utf8' });
    assert.strictEqual(run.status, 0, run.stderr || run.stdout);
});

test('the build ids are the same in Node and in a browser (plain-JavaScript SHA-256)', () => {
    const texts = ['', 'abc', 'é€😀 ünïcödé', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(1000), build().js];
    for (const t of texts) {
        assert.strictEqual(core.sha256(t), crypto.createHash('sha256').update(t, 'utf8').digest('hex'), 'length ' + t.length);
    }
    // assembled with the built-in SHA-256 (as in a browser): byte for byte the same
    const viaCore = core.assemble({
        version: require('../../package.json').version,
        text: (rel) => fs.readFileSync(path.join(ROOT, 'src', rel), 'utf8'),
        image: (rel) => fs.readFileSync(path.join(ROOT, 'src', rel)).toString('base64')
    });
    const own = build();
    assert.strictEqual(viaCore.js, own.js);
    assert.strictEqual(viaCore.css, own.css);
});

test('the stylesheet loads nothing from relative paths and carries its version marker', () => {
    const { css, cssBuild, js } = build();
    assert.doesNotMatch(css, /url\(\s*(?!['"]?data:)/, 'every url() must be a data: URI');
    assert.doesNotMatch(css, /@import/);
    assert.strictEqual(css.split('--outfiter-css-build: ' + cssBuild + ';').length - 1, 1);
    assert.ok(js.includes('"css_build": "' + cssBuild + '"'), 'the script knows the version of its stylesheet');
    // every rule is for an Outfitter of exactly this build, or for the old script's
    // Outfitter (the legacy block), except the documented ones
    const selectorsOf = (text) => {
        const out = [];
        text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(@[^{;]+|[^{}@;]+)\{/g, (m, sel) => {
            if (sel.trim().charAt(0) !== '@') { out.push(...core.splitSelectors(sel).map((x) => x.trim()).filter(Boolean)); }
            return m;
        });
        return out;
    };
    const legacyScope = ':where(#outfiter_container:not(.outfiter_v2)) ';
    const selectors = selectorsOf(css);
    const outside = selectors.filter((x) => !x.startsWith('#outfiter_container.' + cssBuild) && !x.startsWith(legacyScope) &&
        !/^(from|to|\d+%)$/.test(x) && !x.includes('.outfiter_help_tip.' + cssBuild) &&
        !['[id="outfiter_container"]', '.outfiter_template', 'html.outfiter-layout-narrow'].includes(x));
    assert.deepStrictEqual(outside, []);
    assert.ok(selectors.filter((x) => x.startsWith('#outfiter_container.' + cssBuild)).length > 400);
    // the copy built into the script has no legacy block (the new script never needs it)
    const builtin = JSON.parse(js.match(/ns\.BUILD = (\{.*\});\n/)[1]).css_text;
    assert.strictEqual(selectorsOf(builtin).filter((x) => x.startsWith(legacyScope)).length, 0);
    assert.ok(builtin.includes('--outfiter-css-build: ' + cssBuild + ';'));
});

test('the legacy block is the wiki\'s old stylesheet, rule for rule, only for the old script', () => {
    const { css } = build();
    const legacy = fs.readFileSync(path.join(ROOT, 'src', 'css', 'legacy-wiki.css'), 'utf8');
    const rules = (text) => {
        const out = [];
        text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, decl) => {
            out.push({ sel: core.splitSelectors(sel).map((x) => x.trim()), decl: decl.trim() });
            return m;
        });
        return out;
    };
    const before = rules(legacy);
    const block = css.slice(css.indexOf('The stylesheet the wiki had before this version'));
    const after = rules(block.slice(block.indexOf('*/') + 2));
    assert.ok(before.length > 90);
    assert.strictEqual(after.length, before.length);
    after.forEach((rule, i) => {
        assert.strictEqual(rule.decl, before[i].decl);
        assert.deepStrictEqual(rule.sel, before[i].sel.map((x) => ':where(#outfiter_container:not(.outfiter_v2)) ' + x));
    });
    // and it is the stylesheet that was live on TibiaWiki
    assert.match(legacy, /grid-template-columns: 165px 550px/, 'the old two-column layout');
});

test('the script adds one global name (TibiaOutfitter) and needs no other file', () => {
    const { js } = build();
    assert.doesNotMatch(js, /\bimportScript|\bimportArticles?\b|\bmw\.loader\.load\(/, 'no extra downloads');
    assert.doesNotMatch(js, /https?:\/\/(?!cipsoft|tibia\.fandom)/i, 'no web addresses it would load from');
    const run = runBundle(js);
    assert.deepStrictEqual(run.added, ['TibiaOutfitter']);
    assert.deepStrictEqual(Object.keys(run.sandbox.TibiaOutfitter).sort(), ['build', 'destroy', 'init', 'version']);
    assert.strictEqual(run.sandbox.TibiaOutfitter.version, require('../../package.json').version);
    assert.strictEqual(run.ready.length, 1, 'outside the wiki it starts when the page is ready');
    assert.deepStrictEqual(run.logs, []);
});

test('loaded twice, the second copy does nothing (and says so)', () => {
    const { js } = build();
    const run = runBundle(js);
    const first = run.sandbox.TibiaOutfitter;
    vm.runInContext(js, run.sandbox);
    assert.strictEqual(run.sandbox.TibiaOutfitter, first);
    assert.strictEqual(run.ready.length, 1);
    assert.match(run.logs.map((l) => l[1]).join('\n'), /loaded twice/);
});

test('without jQuery it stops with a message instead of an error', () => {
    const run = runBundle(build().js, false);
    assert.deepStrictEqual(run.added, []);
    assert.match(run.logs[0][1], /jQuery is missing/);
});

test('a typo in a data file is reported with its file and line', () => {
    const files = {
        'js/outfitter-new-assets.js': "window.OutfiterNewAssets = [\n    { type: 'mount' id: 1, name: 'X' }\n];\n"
    };
    const result = build({ files });
    assert.throws(() => checkEs5(result.js, result.sources), /src\/js\/outfitter-new-assets\.js:2: .*missing comma/);
});

test('a typo in the new items leaves only them out (the standalone page keeps working)', () => {
    const result = build({ files: { 'js/outfitter-new-assets.js': "window.OutfiterNewAssets = [ { type: 'mount' id: 1 } ];" } });
    assert.strictEqual(result.problems.length, 1);
    assert.match(result.problems[0], /outfitter-new-assets\.js has a typo .* left out/);
    assert.doesNotThrow(() => acorn.parse(result.js, { ecmaVersion: 5 }), 'the script itself still parses');
    assert.deepStrictEqual(runBundle(result.js).added, ['TibiaOutfitter']);
    assert.deepStrictEqual(build().problems, []);
});

test('newer JavaScript (not ES5) in a source file is refused', () => {
    const result = build({ files: { 'js/outfitter-new-assets.js': 'const x = () => 1;\nwindow.OutfiterNewAssets = [];\n' } });
    assert.throws(() => checkEs5(result.js, result.sources), /src\/js\/outfitter-new-assets\.js:1: .*plain ES5/);
});

test('a url() that is not one of the images in src/images/ is refused', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src', 'css', 'outfitter.css'), 'utf8') + '\n#outfiter_container .x { background: url("other.png"); }\n';
    assert.throws(() => build({ files: { 'css/outfitter.css': css } }), /url\(\) that is not an image/);
});

test('the old-format item lists (for Template.js) read back to the same data', () => {
    const sample = { a: ['None', "Banner's_Nemesis", 'Water_Buffalo_(Mount)'], b: { 'x\\y': [1, 2] } };
    for (const value of Object.values(sample)) {
        assert.deepStrictEqual(new Function('return ' + toJs(value))(), value);
    }
    const out = execFileSync(process.execPath, ['-e', "process.stdout.write(require('./scripts/build').templateData())"], { cwd: ROOT, encoding: 'utf8' });
    const data = new Function(out + '; return { outfiter_mount_names: outfiter_mount_names, outfiter_creature_names: outfiter_creature_names };')();
    assert.ok(data.outfiter_mount_names.length > 200);
    assert.ok(data.outfiter_creature_names.includes("Banner's_Nemesis"));
});

test('the item lists are exactly those of the original Outfitter', { skip: !hasOriginal && 'original not found' }, () => {
    for (const file of ['outfitter-assets.js', 'outfitter-new-assets.js', 'outfitter-settings.js']) {
        const original = runData(path.join(ORIGINAL, 'js', file));
        const now = runData(path.join(ROOT, 'src', 'js', file));
        if (file === 'outfitter-settings.js') {
            // settings: every original setting is still there with the same value,
            // except the two image paths, which are now built into the script
            for (const [key, value] of Object.entries(original.OutfiterSettings)) {
                if (key === 'loading_image' || key === 'error_image') { continue; }
                assert.deepStrictEqual(now.OutfiterSettings[key], value, 'setting ' + key);
            }
        } else {
            assert.deepStrictEqual(now, original, file);
        }
    }
});

test('the sprite files are exactly those of the original Outfitter', { skip: !hasOriginal && 'original not found' }, () => {
    const list = (dir) => {
        const out = {};
        for (const folder of fs.readdirSync(dir).sort()) {
            for (const name of fs.readdirSync(path.join(dir, folder)).sort()) {
                out[folder + '/' + name] = crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, folder, name))).digest('hex');
            }
        }
        return out;
    };
    const original = list(path.join(ORIGINAL, 'base64'));
    assert.ok(Object.keys(original).length > 1000);
    assert.deepStrictEqual(list(path.join(ROOT, 'base64')), original);
});

test('the link templates: the wiki\'s templates, made from the wiki\'s lists, with the two fixes', () => {
    // the lists of the script that was live on TibiaWiki (tests/legacy/), which wrote these templates
    const live = extractLists(fs.readFileSync(path.join(LEGACY, 'MediaWiki-Outfiter.js'), 'utf8'));
    const made = core.linkTemplates(Object.assign({ outfiter_creature_names: ['None'] }, live));
    const note = /^This page is made from the Outfitter's item lists.*\n/m;
    // fix 1: every "_" in a name becomes a space (the old button changed only the first one)
    const spaces = (text) => text.replace(/^\| (.+) = (\d+)$/gm, (m, name, id) => '| ' + name.replace(/_/g, ' ') + ' = ' + id);
    const outfitLink = fs.readFileSync(path.join(LEGACY, 'Template-OutfiterLink.wikitext'), 'utf8');
    assert.strictEqual(made['Template:OutfiterLink'].replace(note, ''), spaces(outfitLink));
    // fix 2: a space between the address and the link text "Outfiter"
    const mountLink = fs.readFileSync(path.join(LEGACY, 'Template-MountLink.wikitext'), 'utf8');
    assert.strictEqual(made['Template:MountLink'].replace(note, ''), spaces(mountLink).replace('#default = 0}}Outfiter]', '#default = 0}} Outfiter]'));
    assert.match(outfitLink, /\| Lion of_War = 79/, 'the bug the fix is for');
});

test('the link templates list every outfit, mount and creature with its ID', () => {
    const { A } = mergedLists();
    const t = core.linkTemplates(A);
    const cases = (text) => {
        const out = {};
        text.replace(/^\| (.+) = (\d+)$/gm, (m, name, id) => { if (!(name in out)) { out[name] = Number(id); } return m; });
        return out;
    };
    const mounts = cases(t['Template:MountLink']), creatures = cases(t['Template:CreatureLink']), outfits = cases(t['Template:OutfiterLink']);
    A.outfiter_mount_names.forEach((n, id) => assert.strictEqual(mounts[n.replace(/_/g, ' ')], id, n));
    A.outfiter_creature_names.forEach((n, id) => assert.strictEqual(creatures[n.replace(/_/g, ' ')], id, n));
    [[A.outfiter_names0, 0], [A.outfiter_names100, 100], [A.outfiter_names200, 200]].forEach(([list, first]) => {
        list.forEach((n, i) => { if (n) { assert.ok(n.replace(/_/g, ' ') in outfits, n); } });
    });
    assert.strictEqual(outfits['Omega Knight'], 236);
    for (const text of Object.values(t)) {
        assert.doesNotMatch(text.slice(text.indexOf('{{#switch')), /^\| [^=\n]*_/m, 'no underscores in names');
        assert.match(text, /\| #default = 0\}\}(&f=2&f=2&c1=78&c2=69&c3=58&c4=76)? Outfiter\]<\/includeonly>$/);
    }
    assert.match(t['Template:CreatureLink'], /Outfiter\?o=105&f=2&cr=\{\{#switch:\{\{\{1\|\}\}\}\n\| None = 0\n/);
});

test('every sprite page the Outfitter can ask for, with its file', () => {
    const { A, rules } = mergedLists();
    const pages = core.spritePages(A, rules);
    assert.strictEqual(pages.length, 1440);
    assert.strictEqual(new Set(pages.map((p) => p.title)).size, pages.length);
    for (const p of pages) {
        assert.strictEqual(p.title, 'Outfiter:' + p.folder + '/' + p.name.replace(/_/g, ' '));
        assert.ok(fs.existsSync(path.join(ROOT, p.file)), p.file);
    }
});
