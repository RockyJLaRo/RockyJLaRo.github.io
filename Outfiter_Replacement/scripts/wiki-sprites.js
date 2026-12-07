#!/usr/bin/env node
/*
 * The sprite pages on TibiaWiki: Outfiter:<Folder>/<Name> (e.g. Outfiter:Creature/Rat).
 * On the wiki the Outfitter reads every sprite sheet from such a page (action=raw);
 * base64/<Folder>/<Name>.txt in this project holds the same text.
 *
 *   node scripts/wiki-sprites.js check            (or: npm run wiki:sprites -- check)
 *       READ-ONLY, no account needed. Checks every sprite page the Outfitter can ask
 *       for (all items, including src/js/outfitter-new-assets.js): does it exist on
 *       the wiki, and does it show the same image as the file in base64/? Run it
 *       before installing the replacement: a missing page means that item would
 *       show "could not be loaded" on the wiki.
 *
 *   node scripts/wiki-sprites.js upload           dry run: lists what it would do
 *   node scripts/wiki-sprites.js upload --write   creates the missing pages
 *       Needs a bot password (Special:BotPasswords on the wiki, with the right to
 *       edit pages) in the environment variables WIKI_USER ("YourName@BotName")
 *       and WIKI_PASSWORD. Never put them in a file in this project.
 *       Only creates pages that do not exist, unless --update is given (then it
 *       also replaces pages whose image differs from the file here). It never
 *       changes redirect pages.
 *
 * Options:
 *   --api <url>          the wiki's api.php (default https://tibia.fandom.com/api.php)
 *   --only <Folder>      only Creature, Female, Male, Mount or Other
 *   --names <a,b,...>    only these names (as in the file names: Rat,Dragon_Lord)
 *   --update             upload: also replace pages whose image differs
 *   --write              upload: really edit the wiki (otherwise nothing is changed)
 *   --max <n>            upload: refuse more than n edits in one run (default 50)
 *   --delay <seconds>    upload: wait between edits (default 5)
 *   --batch <n>          pages read per request (default 20)
 *   --json               check: print the result as JSON
 * Environment: WIKI_USER, WIKI_PASSWORD (upload --write only), WIKI_USER_AGENT
 *   (optional; wikis ask scripts for a User-Agent that says who runs them).
 *
 * Exit code: 0 = all checked pages are usable, 1 = pages missing / unreadable or an
 * edit failed, 2 = wrong options or the wiki could not be reached.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const rules = require('../src/js/outfitter-asset-rules.js');
const { loadAssets } = require('./validate-assets');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_API = 'https://tibia.fandom.com/api.php';
const FOLDERS = ['Creature', 'Female', 'Male', 'Mount', 'Other'];
const PREFIX = 'Outfiter:';

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------
function parseArgs(argv) {
    const opts = { command: null, api: DEFAULT_API, only: null, names: null, update: false, write: false, max: 50, delay: 5, batch: 20, json: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        const value = () => {
            if (i + 1 >= argv.length) { throw new Error(a + ' needs a value'); }
            return argv[++i];
        };
        if (a === 'check' || a === 'upload') { opts.command = a; }
        else if (a === '--api') { opts.api = value(); }
        else if (a === '--only') { opts.only = value(); }
        else if (a === '--names') { opts.names = value().split(',').map((n) => n.trim().replace(/ /g, '_')).filter(Boolean); }
        else if (a === '--update') { opts.update = true; }
        else if (a === '--write') { opts.write = true; }
        else if (a === '--max') { opts.max = parseInt(value(), 10); }
        else if (a === '--delay') { opts.delay = parseFloat(value()); }
        else if (a === '--batch') { opts.batch = parseInt(value(), 10); }
        else if (a === '--json') { opts.json = true; }
        else { throw new Error('unknown option ' + a); }
    }
    if (!opts.command) { throw new Error('say what to do: check or upload'); }
    if (opts.only && !FOLDERS.includes(opts.only)) { throw new Error('--only must be one of ' + FOLDERS.join(', ')); }
    if (!/^https?:\/\/.+\/api\.php$/.test(opts.api)) { throw new Error('--api must be the address of api.php'); }
    if (!(opts.max >= 0) || !(opts.delay >= 0) || !(opts.batch >= 1 && opts.batch <= 50)) { throw new Error('--max, --delay or --batch has a wrong value'); }
    return opts;
}

// ---------------------------------------------------------------------------
// The pages the Outfitter can ask for, with the local file for each
// ---------------------------------------------------------------------------
function pageTitle(folder, name) { return PREFIX + folder + '/' + name.replace(/_/g, ' '); }

function expectedPages(root, opts) {
    const loaded = loadAssets(root);
    if (!loaded.A) { throw new Error('the item lists could not be read: ' + loaded.errors.join('; ')); }
    const merged = rules.mergeNewAssets(loaded.A, loaded.newEntries);
    if (merged.problems.length) { throw new Error('src/js/outfitter-new-assets.js has problems (run npm run validate)'); }
    const seen = new Set();
    const pages = [];
    for (const f of rules.expectedFiles(loaded.A)) {
        if (opts.only && f.folder !== opts.only) { continue; }
        if (opts.names && !opts.names.includes(f.name) && !opts.names.includes(f.sheetOf)) { continue; }
        const title = pageTitle(f.folder, f.name);
        if (seen.has(title)) { continue; }
        seen.add(title);
        const file = path.join(root, 'base64', f.folder, f.name + '.txt');
        pages.push({ title, folder: f.folder, name: f.name, file: path.relative(root, file), text: fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null });
    }
    return pages;
}

// ---------------------------------------------------------------------------
// MediaWiki API (only what this script needs)
// ---------------------------------------------------------------------------
class WikiApi {
    constructor(api, userAgent) {
        this.api = api;
        this.userAgent = userAgent;
        this.cookies = {};
    }

    async request(params, post) {
        const body = new URLSearchParams(Object.assign({ format: 'json', formatversion: '2' }, params));
        for (let attempt = 0; ; attempt++) {
            const headers = { 'User-Agent': this.userAgent, 'Accept': 'application/json' };
            const cookie = Object.entries(this.cookies).map(([k, v]) => k + '=' + v).join('; ');
            if (cookie) { headers.Cookie = cookie; }
            let res;
            if (post) {
                headers['Content-Type'] = 'application/x-www-form-urlencoded';
                res = await fetch(this.api, { method: 'POST', headers, body: body.toString() });
            } else {
                res = await fetch(this.api + '?' + body.toString(), { headers });
            }
            const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
            for (const c of setCookies) {
                const m = /^([^=;]+)=([^;]*)/.exec(c);
                if (m) { this.cookies[m[1].trim()] = m[2]; }
            }
            const text = await res.text();
            let data;
            try { data = JSON.parse(text); } catch (e) {
                throw new Error(`the wiki answered HTTP ${res.status} with something that is not API data (blocked by a firewall, or the wrong --api address?)`);
            }
            if (data.error && data.error.code === 'maxlag' && attempt < 3) {
                // the wiki is busy: wait as asked, then try again
                await sleep((parseInt(res.headers.get('retry-after'), 10) || 5) * 1000);
                continue;
            }
            if (data.error) { throw new Error(`${data.error.code}: ${data.error.info}`); }
            return data;
        }
    }

    /** { title -> { missing } | { content, timestamp } } for up to 50 titles. */
    async readPages(titles) {
        const data = await this.request({ action: 'query', prop: 'revisions', rvprop: 'content|timestamp', rvslots: 'main', titles: titles.join('|') });
        const query = data.query || {};
        const toAsked = {};
        for (const n of query.normalized || []) { toAsked[n.to] = n.from; }
        const out = {};
        for (const p of query.pages || []) {
            const asked = toAsked[p.title] || p.title;
            if (p.missing || p.invalid) { out[asked] = { missing: true, invalid: !!p.invalid }; continue; }
            const rev = (p.revisions || [])[0] || {};
            const content = rev.slots && rev.slots.main ? rev.slots.main.content : rev.content;
            out[asked] = { content: typeof content === 'string' ? content : '', timestamp: rev.timestamp };
        }
        for (const t of titles) {
            if (!out[t]) {
                // MediaWiki writes titles with spaces; match ignoring _ / space differences
                const key = Object.keys(out).find((k) => k.replace(/_/g, ' ') === t.replace(/_/g, ' '));
                out[t] = key ? out[key] : { missing: true };
            }
        }
        return out;
    }

    async login(user, password) {
        const token = (await this.request({ action: 'query', meta: 'tokens', type: 'login' })).query.tokens.logintoken;
        const result = (await this.request({ action: 'login', lgname: user, lgpassword: password, lgtoken: token }, true)).login;
        if (!result || result.result !== 'Success') {
            throw new Error('login failed (' + ((result && (result.reason || result.result)) || 'no answer') + '). Use a bot password from Special:BotPasswords.');
        }
        this.csrf = (await this.request({ action: 'query', meta: 'tokens', type: 'csrf' })).query.tokens.csrftoken;
        return result.lgusername;
    }

    async edit(params) {
        const data = await this.request(Object.assign({ action: 'edit', bot: '1', assert: 'user', maxlag: '5', token: this.csrf }, params), true);
        if (!data.edit || data.edit.result !== 'Success') { throw new Error('the edit was not saved: ' + JSON.stringify(data.edit || data)); }
        return data.edit;
    }
}

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

// The Outfitter's own redirect rule (src/js/outfitter-app.js): #REDIRECT [[Outfiter:<Folder>/<Name>]]
function redirectTarget(text) {
    const m = /^\s*#REDIRECT\s*:?\s*\[\[\s*([^\]|#]+)/i.exec(text || '');
    if (!m) { return null; }
    const title = m[1].trim().replace(/_/g, ' ');
    const t = /^Outfiter:([^/]+)\/(.+)$/i.exec(title);
    return t ? { title: PREFIX + t[1] + '/' + t[2], name: t[2].replace(/ /g, '_') } : { title, name: null };
}

// ---------------------------------------------------------------------------
// check
// ---------------------------------------------------------------------------
/**
 * The state of every page: same | redirect-same | different | unreadable | missing
 * | redirect-broken | no-local-file. Follows up to 2 redirects, like the Outfitter.
 */
async function checkPages(wiki, pages, batch, progress) {
    const results = [];
    for (let i = 0; i < pages.length; i += batch) {
        const group = pages.slice(i, i + batch);
        const remote = await wiki.readPages(group.map((p) => p.title));
        for (const p of group) {
            let page = remote[p.title], name = p.name, via = [];
            for (let hops = 0; page && !page.missing; hops++) {
                const target = redirectTarget(page.content);
                if (!target) { break; }
                if (hops >= 2 || !target.name) { page = { broken: true }; break; }
                via.push(target.title);
                name = target.name;
                page = (await wiki.readPages([target.title]))[target.title];
            }
            const r = { title: p.title, file: p.file, via };
            if (!page || page.missing) { r.status = via.length ? 'redirect-broken' : 'missing'; }
            else if (page.broken) { r.status = 'redirect-broken'; }
            else {
                const wikiSprite = rules.parseSpriteFile(page.content, name);
                const localSprite = p.text === null ? null : rules.parseSpriteFile(p.text, p.name);
                r.timestamp = page.timestamp;
                if (wikiSprite.error) { r.status = 'unreadable'; r.reason = wikiSprite.error; }
                else if (!localSprite || localSprite.error) { r.status = 'no-local-file'; }
                else if (wikiSprite.base64 === localSprite.base64) { r.status = via.length ? 'redirect-same' : 'same'; }
                else { r.status = 'different'; }
            }
            results.push(r);
        }
        if (progress) { progress(Math.min(i + batch, pages.length), pages.length); }
    }
    return results;
}

const STATUS_TEXT = {
    'same': 'same image as the file here',
    'redirect-same': 'redirect to another sprite page with the same image (fine)',
    'different': 'exists, but the image differs from the file here (the wiki one is shown)',
    'unreadable': 'exists, but is not a sprite page the Outfitter can read',
    'missing': 'MISSING on the wiki (the item would show "could not be loaded")',
    'redirect-broken': 'redirects to a page that is missing or not a sprite page',
    'no-local-file': 'on the wiki, but the file here is missing or unreadable'
};
const BAD = ['missing', 'unreadable', 'redirect-broken'];

function report(results, log) {
    const by = {};
    for (const r of results) { (by[r.status] = by[r.status] || []).push(r); }
    log(`Checked ${results.length} sprite pages:`);
    for (const status of Object.keys(STATUS_TEXT)) {
        if (by[status]) { log(`  ${String(by[status].length).padStart(5)}  ${STATUS_TEXT[status]}`); }
    }
    for (const status of ['missing', 'unreadable', 'redirect-broken', 'different', 'no-local-file']) {
        if (!by[status]) { continue; }
        log(`\n${STATUS_TEXT[status]}:`);
        for (const r of by[status]) {
            log(`  ${r.title}` + (r.via.length ? ` -> ${r.via.join(' -> ')}` : '') + (r.reason ? ` (${r.reason})` : '') + `   [${r.file}]`);
        }
    }
    return BAD.some((s) => by[s]) ? 1 : 0;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function run(argv, io) {
    io = Object.assign({ env: process.env, log: console.log, error: console.error, root: ROOT, sleep }, io || {});
    let opts;
    try { opts = parseArgs(argv); } catch (e) {
        io.error('wiki-sprites: ' + e.message + '\nUsage: node scripts/wiki-sprites.js check|upload [options] (see the top of the file)');
        return 2;
    }
    const pages = expectedPages(io.root, opts);
    if (!pages.length) { io.error('No sprite pages match --only / --names.'); return 2; }
    const wiki = new WikiApi(opts.api, io.env.WIKI_USER_AGENT || 'TibiaOutfitterSpriteCheck/2.0 (Outfiter_Replacement/scripts/wiki-sprites.js)');

    let results;
    try {
        results = await checkPages(wiki, pages, opts.batch, opts.json ? null : (done, all) => {
            if (all > opts.batch && (done === all || done % (opts.batch * 10) === 0)) { io.log(`  read ${done} / ${all} pages`); }
        });
    } catch (e) {
        io.error('wiki-sprites: could not read the wiki at ' + opts.api + ': ' + e.message);
        return 2;
    }

    if (opts.command === 'check') {
        if (opts.json) {
            io.log(JSON.stringify(results, null, 2));
            return results.some((r) => BAD.includes(r.status)) ? 1 : 0;
        }
        return report(results, io.log);
    }

    // upload: what would be done
    const byTitle = new Map(pages.map((p) => [p.title, p]));
    const plan = [];
    for (const r of results) {
        const p = byTitle.get(r.title);
        if (!p.text || rules.parseSpriteFile(p.text, p.name).error) { continue; } // nothing usable to upload
        if (r.status === 'missing') { plan.push({ title: r.title, file: r.file, text: p.text, create: true }); }
        else if (opts.update && (r.status === 'different' || r.status === 'unreadable') && !r.via.length) {
            plan.push({ title: r.title, file: r.file, text: p.text, create: false, basetimestamp: r.timestamp });
        }
    }
    const skipped = results.filter((r) => r.status === 'redirect-broken' || (!opts.update && (r.status === 'different' || r.status === 'unreadable')));
    io.log(`${plan.length} page(s) to ${opts.update ? 'create or replace' : 'create'}:`);
    for (const e of plan) { io.log(`  ${e.create ? 'create ' : 'replace'} ${e.title}   <- ${e.file}`); }
    if (skipped.length) {
        io.log(`\nNot changed (${opts.update ? 'redirects are never changed' : 'add --update to replace pages that differ'}):`);
        for (const r of skipped) { io.log(`  ${r.title}: ${STATUS_TEXT[r.status]}`); }
    }
    if (!plan.length) { return 0; }
    if (!opts.write) {
        io.log('\nDry run: nothing was changed. Add --write to make these edits.');
        return 0;
    }
    if (plan.length > opts.max) {
        io.error(`\n${plan.length} edits is more than --max ${opts.max}. Use --only / --names, or a higher --max.`);
        return 2;
    }
    if (!io.env.WIKI_USER || !io.env.WIKI_PASSWORD) {
        io.error('\nSet WIKI_USER and WIKI_PASSWORD (a bot password from Special:BotPasswords) to edit.');
        return 2;
    }
    try {
        const name = await wiki.login(io.env.WIKI_USER, io.env.WIKI_PASSWORD);
        io.log(`\nLogged in as ${name}.`);
    } catch (e) {
        io.error('wiki-sprites: ' + e.message);
        return 2;
    }
    let done = 0;
    for (const e of plan) {
        try {
            const params = { title: e.title, text: e.text, summary: 'Outfitter sprite sheet (' + e.file.replace(/\\/g, '/') + ')' };
            if (e.create) { params.createonly = '1'; } else { params.nocreate = '1'; params.basetimestamp = e.basetimestamp; }
            await wiki.edit(params);
            done++;
            io.log(`  saved ${e.title}`);
        } catch (err) {
            io.error(`  ${e.title}: ${err.message}\nStopped after ${done} of ${plan.length} edits.`);
            return 1;
        }
        if (done < plan.length) { await io.sleep(opts.delay * 1000); }
    }
    io.log(`Done: ${done} edit(s).`);
    return 0;
}

if (require.main === module) {
    run(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error('wiki-sprites: ' + e.message); process.exitCode = 2; });
}

module.exports = { run, parseArgs, expectedPages, redirectTarget, checkPages, WikiApi, pageTitle };
