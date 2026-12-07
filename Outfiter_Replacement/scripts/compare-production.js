#!/usr/bin/env node
/*
 * Compares the item lists of the Outfitter that is live on TibiaWiki with the lists
 * of this replacement, so that nothing is lost or renumbered when it is installed.
 *
 * The IDs in share links (?o=3&m=5&cr=37) are positions in these lists: an item that
 * moved to another position would open a different item from old links.
 *
 * 1. Save the live script(s) as text files (nothing is changed on the wiki):
 *      https://tibia.fandom.com/wiki/MediaWiki:Outfiter.js?action=raw
 *      https://tibia.fandom.com/wiki/MediaWiki:Outfiter/Template.js?action=raw   (if it exists)
 *    (open the address in the browser, then File > Save as / Ctrl+S)
 * 2. node scripts/compare-production.js <saved file> [<saved file> ...] [--json]
 *    (or: npm run compare:production -- <saved file>)
 *
 * It reads every list called outfiter_... in the file (outfiter_mount_names = [...],
 * outfiter_creature_names, outfiter_names0/100/200, outfiter_sprites_..., ...) -
 * the file is parsed, not run - and compares it with src/js/outfitter-assets.js plus
 * the items in src/js/outfitter-new-assets.js (what dist/wiki/MediaWiki-Outfiter.js
 * contains).
 *
 * It also compares the link settings, which decide what an existing link or
 * {{Outfitter}} template code shows: the default options (outfiter_def,
 * outfiter_def_template - a link leaves out every value that equals its default),
 * the option names (outfiter_opt_names, outfiter_opt_namesr) and the colour table
 * (outfiter_color_t - c1=20 is a position in it). These come from
 * src/js/outfitter-app.js.
 *
 * Exit code: 0 = every item of the live lists is in the replacement under the same
 * ID with the same settings, and the link settings match (the replacement may have
 * more; items whose name was corrected are listed, because their sprite page name
 * changes); 1 = something would be lost, renumbered or changed (listed); 2 = the
 * file could not be read or has no lists.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

/** The replacement's lists: built-in items + new items (as in the built script). */
function replacementLists(root) {
    const sandbox = { window: {} };
    vm.createContext(sandbox);
    for (const rel of ['src/js/outfitter-assets.js', 'src/js/outfitter-new-assets.js']) {
        vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sandbox, { filename: rel });
    }
    const rules = require(path.resolve(root, 'src', 'js', 'outfitter-asset-rules.js'));
    const A = JSON.parse(JSON.stringify(sandbox.window.OutfiterAssets));
    const merged = rules.mergeNewAssets(A, JSON.parse(JSON.stringify(sandbox.window.OutfiterNewAssets || [])));
    // the link settings live in the app itself
    const app = extractLists(fs.readFileSync(path.join(root, 'src', 'js', 'outfitter-app.js'), 'utf8'));
    for (const name of Object.keys(LINK_SETTINGS)) {
        if (!Object.prototype.hasOwnProperty.call(app, name)) { throw new Error(`src/js/outfitter-app.js: ${name} not found`); }
        A[name] = app[name];
    }
    return { lists: A, problems: merged.problems.map((p) => p.message) };
}

// Settings that decide what existing links and template code show, and why a
// difference matters.
const LINK_SETTINGS = {
    outfiter_def: 'links that leave out this option show something else',
    outfiter_def_template: '{{Outfitter}} template code that leaves out this option shows something else',
    outfiter_opt_names: 'links that use this option name stop working',
    outfiter_opt_namesr: 'links that use this option name stop working',
    outfiter_color_t: 'links with this colour number show another colour'
};

/** A literal from the parsed file as a plain value (anything else: undefined). */
function literalValue(node) {
    switch (node && node.type) {
        case 'Literal': return node.value;
        case 'TemplateLiteral': return node.expressions.length ? undefined : node.quasis[0].value.cooked;
        case 'UnaryExpression':
            if (node.operator === '-' && node.argument.type === 'Literal' && typeof node.argument.value === 'number') { return -node.argument.value; }
            if (node.operator === '!' && node.argument.type === 'Literal') { return !node.argument.value; }
            return undefined;
        case 'ArrayExpression': {
            const out = [];
            for (const el of node.elements) {
                if (el === null) { out.push(undefined); continue; } // [a, , b]
                const v = literalValue(el);
                if (v === undefined) { return undefined; }
                out.push(v);
            }
            return out;
        }
        case 'ObjectExpression': {
            const out = {};
            for (const prop of node.properties) {
                if (prop.type !== 'Property' || prop.computed) { return undefined; }
                const key = prop.key.type === 'Identifier' ? prop.key.name : String(prop.key.value);
                const v = literalValue(prop.value);
                if (v === undefined) { return undefined; }
                out[key] = v;
            }
            return out;
        }
        default: return undefined;
    }
}

/** Every outfiter_... = [...] / {...} (or outfiter_...: [...]) in a script. */
function extractLists(source) {
    const acorn = require('acorn');
    const ast = acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true });
    const found = {};
    const take = (name, valueNode) => {
        if (!/^outfiter_/.test(name) || !valueNode || (valueNode.type !== 'ArrayExpression' && valueNode.type !== 'ObjectExpression')) { return; }
        if (Object.prototype.hasOwnProperty.call(found, name)) { return; } // the first definition counts
        const value = literalValue(valueNode);
        if (value !== undefined) { found[name] = value; }
    };
    (function walk(node) {
        if (!node || typeof node.type !== 'string') { return; }
        if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') { take(node.id.name, node.init); }
        if (node.type === 'AssignmentExpression' && node.operator === '=' && node.left.type === 'Identifier') { take(node.left.name, node.right); }
        if (node.type === 'Property' && !node.computed) { take(node.key.type === 'Identifier' ? node.key.name : String(node.key.value), node.value); }
        for (const key of Object.keys(node)) {
            const child = node[key];
            if (Array.isArray(child)) { child.forEach(walk); } else if (child && typeof child.type === 'string') { walk(child); }
        }
    }(ast));
    return found;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const why = (name) => (LINK_SETTINGS[name] ? ` - ${LINK_SETTINGS[name]}` : '');

/** Edit distance (number of letters to add, remove or change). */
function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (v, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const row = [i];
        for (let j = 1; j <= b.length; j++) {
            row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = row;
    }
    return prev[b.length];
}

/**
 * The same item with a corrected name (case, spaces/underscores, or 1-2 letters in a
 * long enough name), not another item: "Liqour_Spirit" -> "Liquor_Spirit" is, "Rat"
 * -> "Bat" is not.
 */
function isSpellingFix(a, b) {
    const norm = (t) => t.replace(/[\s_]+/g, '_').toLowerCase();
    const d = distance(norm(a), norm(b));
    return d <= 2 && d * 5 <= Math.min(a.length, b.length);
}
const show = (v) => JSON.stringify(v);

// Frame counts that the replacement keeps in outfiter_creature_props instead
// ({ standing: n, walking: n }) count as the same setting.
const MOVED_TO_PROPS = { outfiter_sprites_creature_standing: 'standing', outfiter_sprites_creature_walking: 'walking' };

/**
 * Compare the live lists with the replacement's. Only the item lists the
 * replacement has (src/js/outfitter-assets.js) and the link settings
 * (LINK_SETTINGS) are compared; other outfiter_...
 * variables of the live script (its working variables, e.g. outfiter_GET) are
 * listed in "ignored". Returns { problems, renamed, moved, added, ignored, notInLive, compared }.
 */
function compare(live, replacement) {
    const result = { problems: [], renamed: [], moved: [], added: [], ignored: [], notInLive: [], compared: [] };
    for (const name of Object.keys(live)) {
        const a = live[name];
        if (!Object.prototype.hasOwnProperty.call(replacement, name)) { result.ignored.push(name); continue; }
        const b = replacement[name];
        result.compared.push(name);
        if (Array.isArray(a) !== Array.isArray(b)) {
            result.problems.push(`${name}: a list in one and a table in the other`);
            continue;
        }
        if (Array.isArray(a)) {
            for (let i = 0; i < a.length; i++) {
                if (i >= b.length) { result.problems.push(`${name}[${i}] ${show(a[i])}: missing in the replacement (its list ends at ${b.length - 1})`); }
                else if (!same(a[i], b[i])) {
                    const spelling = /_names/.test(name) && !LINK_SETTINGS[name] && typeof a[i] === 'string' && typeof b[i] === 'string' && isSpellingFix(a[i], b[i]);
                    (spelling ? result.renamed : result.problems).push(`${name}[${i}]: live ${show(a[i])}, replacement ${show(b[i])}` + why(name));
                }
            }
            for (let i = a.length; i < b.length; i++) { result.added.push(`${name}[${i}] ${show(b[i])}`); }
        } else {
            for (const key of Object.keys(a)) {
                const props = replacement.outfiter_creature_props || {};
                const field = MOVED_TO_PROPS[name];
                if (!Object.prototype.hasOwnProperty.call(b, key)) {
                    if (field && props[key] && same(props[key][field], a[key])) {
                        result.moved.push(`${name}.${key} = ${show(a[key])}: now outfiter_creature_props.${key}.${field} (same value)`);
                    } else {
                        result.problems.push(`${name}.${key} = ${show(a[key])}: missing in the replacement` +
                            (field && props[key] ? ` (outfiter_creature_props.${key}.${field} is ${show(props[key][field])})` : '') + why(name));
                    }
                } else if (!same(a[key], b[key])) {
                    result.problems.push(`${name}.${key}: live ${show(a[key])}, replacement ${show(b[key])}` + why(name));
                }
            }
            for (const key of Object.keys(b)) {
                if (!Object.prototype.hasOwnProperty.call(a, key)) { result.added.push(`${name}.${key} = ${show(b[key])}`); }
            }
        }
    }
    for (const name of Object.keys(replacement)) {
        if (!Object.prototype.hasOwnProperty.call(live, name)) { result.notInLive.push(name); }
    }
    return result;
}

function main(argv) {
    const json = argv.includes('--json');
    const files = argv.filter((a) => a !== '--json');
    if (!files.length) {
        console.error('Usage: node scripts/compare-production.js <saved MediaWiki:Outfiter.js> [<more files>] [--json]');
        console.error('Save the live script first: https://tibia.fandom.com/wiki/MediaWiki:Outfiter.js?action=raw');
        return 2;
    }
    const repl = replacementLists(ROOT);
    if (repl.problems.length) {
        console.error('src/js/outfitter-new-assets.js has problems (run npm run validate):\n  ' + repl.problems.join('\n  '));
        return 2;
    }
    let exit = 0;
    const reports = [];
    for (const file of files) {
        let live;
        try {
            live = extractLists(fs.readFileSync(file, 'utf8'));
        } catch (e) {
            console.error(`${file}: could not be read as JavaScript (${e.message}). Save the page with ?action=raw.`);
            exit = 2;
            continue;
        }
        if (!Object.keys(live).length) {
            console.error(`${file}: no outfiter_... lists found. Is it the right page?`);
            exit = 2;
            continue;
        }
        const r = compare(live, repl.lists);
        reports.push(Object.assign({ file }, r));
        if (!r.compared.length) {
            console.error(`${file}: none of the item lists (outfiter_mount_names, ...) found. Is it the right page?`);
            exit = 2;
            continue;
        }
        if (r.problems.length && exit === 0) { exit = 1; }
        if (json) { continue; }
        console.log(`\n${file}`);
        console.log(`  lists compared (${r.compared.length}): ${r.compared.join(', ')}`);
        if (r.problems.length) {
            console.log(`\n  ${r.problems.length} PROBLEM(S) - would be lost, renumbered or changed by the replacement:`);
            r.problems.forEach((p) => console.log('    ' + p));
        } else {
            console.log('\n  OK: every live item is in the replacement with the same ID and settings' +
                (r.compared.some((n) => LINK_SETTINGS[n]) ? ', and the link settings are the same.' : '.'));
            const missing = Object.keys(LINK_SETTINGS).filter((n) => !r.compared.includes(n));
            if (missing.length) { console.log(`  (not in this file, so not compared: ${missing.join(', ')})`); }
        }
        if (r.renamed.length) {
            console.log(`\n  ${r.renamed.length} item(s) with the same ID but another name (share links keep working, but the`);
            console.log('  replacement reads the sprite page with the NEW name - check that it exists: npm run wiki:sprites -- check):');
            r.renamed.forEach((p) => console.log('    ' + p));
        }
        if (r.moved.length) {
            console.log(`\n  ${r.moved.length} setting(s) kept in another table with the same value:`);
            r.moved.forEach((p) => console.log('    ' + p));
        }
        if (r.added.length) {
            console.log(`\n  ${r.added.length} item(s)/setting(s) only in the replacement (new):`);
            r.added.slice(0, 200).forEach((p) => console.log('    ' + p));
            if (r.added.length > 200) { console.log(`    ... and ${r.added.length - 200} more (use --json for all)`); }
        }
        if (r.notInLive.length) {
            console.log(`\n  lists only in the replacement (not in this file): ${r.notInLive.join(', ')}`);
        }
        if (r.ignored.length) {
            console.log(`\n  other outfiter_... variables in the file (working variables, not item lists; not compared):\n    ${r.ignored.join(', ')}`);
        }
    }
    if (json) { console.log(JSON.stringify(reports, null, 2)); }
    return exit;
}

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
}

module.exports = { extractLists, compare, replacementLists, literalValue, isSpellingFix, main, LINK_SETTINGS };
