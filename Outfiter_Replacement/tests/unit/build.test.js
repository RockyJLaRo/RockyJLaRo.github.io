// Unit tests for the build (scripts/lib/bundle.js, scripts/build.js): the files
// that go to the wiki must be plain ES5, self-contained, add one global name only,
// and hold exactly the data of the original Outfitter.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const acorn = require('acorn');
const { build, ROOT } = require('../../scripts/lib/bundle');
const { checkEs5, toJs } = require('../../scripts/build');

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

test('dist/wiki/ is up to date with src/ (else: npm run build)', () => {
    const run = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build.js'), '--check'], { encoding: 'utf8' });
    assert.strictEqual(run.status, 0, run.stderr || run.stdout);
});

test('the stylesheet loads nothing from relative paths and carries its version marker', () => {
    const { css, cssBuild, js } = build();
    assert.doesNotMatch(css, /url\(\s*(?!['"]?data:)/, 'every url() must be a data: URI');
    assert.doesNotMatch(css, /@import/);
    assert.strictEqual(css.split('--outfiter-css-build: ' + cssBuild + ';').length - 1, 1);
    assert.ok(js.includes('"css_build": "' + cssBuild + '"'), 'the script knows the version of its stylesheet');
    // every selector of the Outfitter is inside #outfiter_container (except the documented ones)
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [];
    body.replace(/(@[^{;]+|[^{}@;]+)\{/g, (m, sel) => {
        if (sel.trim().charAt(0) !== '@') { selectors.push(...sel.split(',').map((s) => s.trim()).filter(Boolean)); }
        return m;
    });
    const outside = selectors.filter((s) => !/^#outfiter_container\b/.test(s) && !/^(from|to|\d+%)$/.test(s) &&
        !/^\.outfiter_help_tip\b/.test(s) && !/^\.outfiter_template\b/.test(s) && !/^html\.outfiter-layout-narrow\b/.test(s));
    assert.deepStrictEqual(outside, []);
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
    const data = new Function('var ' + out.replace(/\/\*[\s\S]*?\*\//, '').trim().replace(/,\s*$/, '') + '; return { outfiter_mount_names: outfiter_mount_names, outfiter_creature_names: outfiter_creature_names };')();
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
