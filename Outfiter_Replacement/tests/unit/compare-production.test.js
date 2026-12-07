// Unit tests for scripts/compare-production.js (live item lists vs the replacement).
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { extractLists, compare, replacementLists, main } = require('../../scripts/compare-production');
const { templateData } = require('../../scripts/build');

const ROOT = path.resolve(__dirname, '../..');

function tempFile(text) {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'outfitter-compare-')), 'Outfiter.js');
    fs.writeFileSync(file, text);
    return file;
}

/** Run main() with console output captured. */
function run(args) {
    const out = [], err = [];
    const log = console.log, error = console.error;
    console.log = (...a) => out.push(a.join(' '));
    console.error = (...a) => err.push(a.join(' '));
    try { return { code: main(args), out: out.join('\n'), err: err.join('\n') }; } finally { console.log = log; console.error = error; }
}

test('reads the lists of an old-style wiki script without running it', () => {
    const lists = extractLists([
        '// comment with outfiter_mount_names = [1]',
        '(function ($) {',
        "  var outfiter_mount_names = ['None', 'Widow_Queen' /* ] */, \"Rat's_Mount\"],",
        "      outfiter_creature_props = { Rat: { standing: 1, walking: -1 }, 'Dragon_Lord': { addon1: true } },",
        '      outfiter_GET = {}, outfiter_bad = [run()], outfiter_never = (function () { throw new Error("ran"); }());',
        "  outfiter_names0 = ['Citizen', , 'Hunter'];",
        '}(jQuery));'
    ].join('\n'));
    assert.deepStrictEqual(lists.outfiter_mount_names, ['None', 'Widow_Queen', "Rat's_Mount"]);
    assert.deepStrictEqual(lists.outfiter_creature_props, { Rat: { standing: 1, walking: -1 }, Dragon_Lord: { addon1: true } });
    assert.deepStrictEqual(lists.outfiter_names0, ['Citizen', undefined, 'Hunter']);
    assert.ok(!('outfiter_bad' in lists) && !('outfiter_never' in lists), 'only plain data is read');
    assert.ok('outfiter_GET' in lists);
});

test('also reads the data inside a built replacement script (window.OutfiterAssets = { ... })', () => {
    const lists = extractLists(fs.readFileSync(path.join(ROOT, 'dist', 'wiki', 'MediaWiki-Outfiter.js'), 'utf8'));
    const { lists: repl } = replacementLists(ROOT);
    // the built script holds the built-in lists; the new items are added when it runs
    assert.strictEqual(lists.outfiter_mount_names[1], repl.outfiter_mount_names[1]);
    assert.ok(lists.outfiter_creature_names.length > 700);
});

test('the generated old-format lists match the replacement exactly', () => {
    const r = run([tempFile(templateData())]);
    assert.strictEqual(r.code, 0, r.out + r.err);
    assert.match(r.out, /OK: every live item is in the replacement/);
});

test('lost, renumbered and changed items are problems; corrections and additions are not', () => {
    const live = {
        outfiter_mount_names: ['None', 'Widow_Queen', 'Racing_Brid', 'War_Bear', 'Lost_Mount'],
        outfiter_creature_names: ['None', 'Rat', 'Orc_Shaman'],
        outfiter_sprites_creature_walking: { Moved: 2, Changed: 3, Gone: 4 },
        outfiter_creature_props: { Rafzan: { walking_delay: 300 } },
        outfiter_GET: {}
    };
    const repl = {
        outfiter_mount_names: ['None', 'Widow_Queen', 'Racing_Bird', 'War_Bear'],
        outfiter_creature_names: ['None', 'Rat', 'Orc_Leader', 'New_Creature'],
        outfiter_sprites_creature_walking: { Changed: 5 },
        outfiter_creature_props: { Rafzan: { walking_delay: 300 }, Moved: { standing: 0, walking: 2 } },
        outfiter_names0: ['Citizen']
    };
    const r = compare(live, repl);
    assert.deepStrictEqual(r.renamed, ['outfiter_mount_names[2]: live "Racing_Brid", replacement "Racing_Bird"']);
    assert.deepStrictEqual(r.problems, [
        'outfiter_mount_names[4] "Lost_Mount": missing in the replacement (its list ends at 3)',
        'outfiter_creature_names[2]: live "Orc_Shaman", replacement "Orc_Leader"',
        'outfiter_sprites_creature_walking.Changed: live 3, replacement 5',
        'outfiter_sprites_creature_walking.Gone = 4: missing in the replacement'
    ]);
    assert.deepStrictEqual(r.moved, ['outfiter_sprites_creature_walking.Moved = 2: now outfiter_creature_props.Moved.walking (same value)']);
    assert.deepStrictEqual(r.added, ['outfiter_creature_names[3] "New_Creature"', 'outfiter_creature_props.Moved = {"standing":0,"walking":2}']);
    assert.deepStrictEqual(r.ignored, ['outfiter_GET']);
    assert.deepStrictEqual(r.notInLive, ['outfiter_names0']);
});

test('exit codes: 1 when something would be lost, 2 when the file is not usable', () => {
    const data = templateData().replace("'Widow_Queen'", "'Some_Other_Mount'");
    assert.strictEqual(run([tempFile(data)]).code, 1);
    assert.strictEqual(run([]).code, 2);
    assert.strictEqual(run([tempFile('<html>not a script</html>')]).code, 2);
    assert.strictEqual(run([tempFile('var x = [1, 2, 3];')]).code, 2);
    assert.strictEqual(run([tempFile('var outfiter_GET = {};')]).code, 2);
    const json = run([tempFile(data), '--json']);
    assert.strictEqual(JSON.parse(json.out)[0].problems.length, 1);
});

test('link settings: other defaults, option names or colours are problems, never "corrected names"', () => {
    const { lists: repl } = replacementLists(ROOT);
    assert.strictEqual(repl.outfiter_def.facing, 2);
    assert.strictEqual(repl.outfiter_opt_names.creature, 'cr');
    const originalFile = path.join(ROOT, '..', 'js', 'outfitter.js'); // the original, when this folder is in its repository
    if (fs.existsSync(originalFile)) {
        const original = extractLists(fs.readFileSync(originalFile, 'utf8'));
        assert.deepStrictEqual(compare(original, repl).problems, [], 'the original GitHub Outfitter has the same link settings');
    }

    const colours = repl.outfiter_color_t.map((c, i) => (i === 20 ? [c[0], c[1], c[2] + 1] : c));
    const live = {
        outfiter_def: Object.assign({}, repl.outfiter_def, { facing: 1, soft: true }),
        outfiter_opt_names: Object.assign({}, repl.outfiter_opt_names, { mount: 'mo' }),
        outfiter_color_t: colours
    };
    const r = compare(live, repl);
    assert.deepStrictEqual(r.renamed, []);
    assert.strictEqual(r.problems.length, 4);
    assert.match(r.problems[0], /^outfiter_def\.facing: live 1, replacement 2 - links that leave out this option show something else$/);
    assert.match(r.problems.join('\n'), /outfiter_opt_names\.mount: live "mo", replacement "m"/);
    assert.match(r.problems.join('\n'), /outfiter_color_t\[20\]: .* links with this colour number show another colour/);
    assert.strictEqual(run([tempFile('var outfiter_def = ' + JSON.stringify(live.outfiter_def) + ';')]).code, 1);
});
