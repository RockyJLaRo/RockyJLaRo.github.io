// Unit tests for scripts/wiki-sprites.js against a small imitation of the MediaWiki
// API (api.php) running locally. Nothing here talks to a real wiki.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { run, parseArgs, redirectTarget } = require('../../scripts/wiki-sprites');

const ROOT = path.resolve(__dirname, '../..');
const file = (folder, name) => fs.readFileSync(path.join(ROOT, 'base64', folder, name + '.txt'), 'utf8');

/** A tiny MediaWiki: pages, bot-password login, tokens, edit. */
function mockWiki(pages, options = {}) {
    const store = new Map(Object.entries(pages).map(([t, content]) => [t, { content, timestamp: '2026-01-01T00:00:00Z' }]));
    const state = { edits: [], requests: 0, loggedIn: false };
    const norm = (t) => { const s = t.replace(/_/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
    const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            state.requests++;
            if (options.blocked) {
                res.writeHead(403, { 'Content-Type': 'text/html' });
                res.end('<html><title>Just a moment...</title></html>');
                return;
            }
            const url = new URL(req.url, 'http://x');
            const p = req.method === 'POST' ? new URLSearchParams(body) : url.searchParams;
            const session = /session=ok/.test(req.headers.cookie || '');
            const reply = (data, headers) => { res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, headers || {})); res.end(JSON.stringify(data)); };
            const fail = (code, info) => reply({ error: { code, info } });
            assert.strictEqual(p.get('format'), 'json');
            assert.ok(req.headers['user-agent'].length > 5, 'a User-Agent is sent');
            if (p.get('action') === 'query' && p.get('meta') === 'tokens') {
                if (p.get('type') === 'login') { return reply({ query: { tokens: { logintoken: 'LOGIN+\\' } } }, { 'Set-Cookie': 'session=pending; path=/' }); }
                if (!state.loggedIn || !session) { return reply({ query: { tokens: { csrftoken: '+\\' } } }); }
                return reply({ query: { tokens: { csrftoken: 'CSRF+\\' } } });
            }
            if (p.get('action') === 'login') {
                assert.strictEqual(req.method, 'POST');
                if (p.get('lgtoken') !== 'LOGIN+\\' || p.get('lgname') !== 'Me@Sprites' || p.get('lgpassword') !== 'secret') {
                    return reply({ login: { result: 'Failed', reason: 'Incorrect username or password entered.' } });
                }
                state.loggedIn = true;
                return reply({ login: { result: 'Success', lgusername: 'Me' } }, { 'Set-Cookie': 'session=ok; path=/; HttpOnly' });
            }
            if (p.get('action') === 'query' && p.get('prop') === 'revisions') {
                assert.strictEqual(p.get('rvslots'), 'main');
                const normalized = [], out = [];
                for (const t of p.get('titles').split('|')) {
                    const n = norm(t);
                    if (n !== t) { normalized.push({ from: t, to: n }); }
                    const page = store.get(n);
                    out.push(page ? { title: n, revisions: [{ timestamp: page.timestamp, slots: { main: { content: page.content } } }] } : { title: n, missing: true });
                }
                return reply({ query: { normalized, pages: out } });
            }
            if (p.get('action') === 'edit') {
                assert.strictEqual(req.method, 'POST');
                if (!session || p.get('token') !== 'CSRF+\\') { return fail('badtoken', 'Invalid CSRF token.'); }
                if (p.get('assert') !== 'user') { return fail('assertuserfailed', 'not logged in'); }
                const t = norm(p.get('title'));
                if (p.get('createonly') && store.has(t)) { return fail('articleexists', 'The article you tried to create has been created already.'); }
                if (p.get('nocreate') && !store.has(t)) { return fail('missingtitle', "The page you specified doesn't exist."); }
                if (p.get('basetimestamp') && store.has(t) && store.get(t).timestamp !== p.get('basetimestamp')) { return fail('editconflict', 'Edit conflict.'); }
                store.set(t, { content: p.get('text'), timestamp: '2026-02-02T00:00:00Z' });
                state.edits.push({ title: t, createonly: !!p.get('createonly'), nocreate: !!p.get('nocreate'), summary: p.get('summary'), bot: p.get('bot') });
                return reply({ edit: { result: 'Success', title: t } });
            }
            return fail('badvalue', 'not imitated: ' + url.search);
        });
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
        resolve({ api: `http://127.0.0.1:${server.address().port}/w/api.php`, state, store, close: () => new Promise((r) => server.close(r)) });
    }));
}

/** run() with output captured. */
async function runTool(args, env = {}) {
    const out = [], err = [];
    const code = await run(args, { env, log: (m) => out.push(m), error: (m) => err.push(m), sleep: async () => {} });
    return { code, out: out.join('\n'), err: err.join('\n') };
}

const NAMES = "Rat,Dragon_Lord,Knight,Widow_Queen,Liquor_Spirit";

/** The wiki as the tests start it: some pages fine, some missing or wrong. */
function startingPages() {
    return {
        'Outfiter:Creature/Rat': file('Creature', 'Rat'),                                               // same
        'Outfiter:Creature/Dragon Lord': file('Creature', 'Dragon').replace('<pre id="Dragon">', '<pre id="Dragon_Lord">'), // other image
        'Outfiter:Male/Knight': '#REDIRECT [[Outfiter:Male/Knight Old]]\n[[Category:Outfiter]]',         // redirect, same image
        'Outfiter:Male/Knight Old': file('Male', 'Knight').replace('<pre id="Knight">', '<pre id="Knight_Old">'),
        // Outfiter:Female/Knight is missing
        'Outfiter:Mount/Widow Queen': 'This page was replaced by mistake.',                               // unreadable
        'Outfiter:Creature/Liqour Spirit': file('Creature', 'Liquor_Spirit').replace('Liquor_Spirit', 'Liqour_Spirit') // only the old misspelt page
    };
}

test('options', () => {
    assert.throws(() => parseArgs([]), /check or upload/);
    assert.throws(() => parseArgs(['check', '--only', 'Hats']), /--only must be/);
    assert.throws(() => parseArgs(['check', '--api', 'https://example.org/wiki/Main_Page']), /api\.php/);
    assert.deepStrictEqual(parseArgs(['upload', '--names', 'Rat, Dragon Lord', '--write']).names, ['Rat', 'Dragon_Lord']);
    assert.deepStrictEqual(redirectTarget('#REDIRECT [[Outfiter:Mount/The Hellgrip]]'), { title: 'Outfiter:Mount/The Hellgrip', name: 'The_Hellgrip' });
    assert.strictEqual(redirectTarget('<pre id="Rat">data:...</pre>'), null);
});

test('check: reports missing, unreadable and different pages, follows redirects, changes nothing', async () => {
    const wiki = await mockWiki(startingPages());
    try {
        const r = await runTool(['check', '--api', wiki.api, '--names', NAMES]);
        assert.strictEqual(r.code, 1, r.out + r.err);
        assert.match(r.out, /Checked 6 sprite pages/);
        assert.match(r.out, /1 +same image/);
        assert.match(r.out, /1 +redirect to another sprite page/);
        assert.match(r.out, /MISSING on the wiki[^\n]*:\n {2}Outfiter:Creature\/Liquor Spirit +\[base64\/Creature\/Liquor_Spirit\.txt\]\n {2}Outfiter:Female\/Knight +\[base64\/Female\/Knight\.txt\]/);
        assert.match(r.out, /Outfiter:Mount\/Widow Queen \(the file must look like <pre id="Widow_Queen">/);
        assert.match(r.out, /image differs[^\n]*:\n {2}Outfiter:Creature\/Dragon Lord/);
        assert.strictEqual(wiki.state.edits.length, 0);
        const json = await runTool(['check', '--api', wiki.api, '--names', 'Rat', '--json']);
        assert.strictEqual(json.code, 0);
        assert.deepStrictEqual(JSON.parse(json.out).map((x) => x.status), ['same']);
    } finally { await wiki.close(); }
});

test('upload: a dry run by default, and it needs a bot password to write', async () => {
    const wiki = await mockWiki(startingPages());
    try {
        const dry = await runTool(['upload', '--api', wiki.api, '--names', NAMES]);
        assert.strictEqual(dry.code, 0);
        assert.match(dry.out, /2 page\(s\) to create:\n {2}create {2}Outfiter:Creature\/Liquor Spirit +<- base64\/Creature\/Liquor_Spirit\.txt\n {2}create {2}Outfiter:Female\/Knight +<- base64\/Female\/Knight\.txt/);
        assert.match(dry.out, /Dry run: nothing was changed/);
        const noLogin = await runTool(['upload', '--api', wiki.api, '--names', NAMES, '--write']);
        assert.strictEqual(noLogin.code, 2);
        assert.match(noLogin.err, /WIKI_USER and WIKI_PASSWORD/);
        const wrong = await runTool(['upload', '--api', wiki.api, '--names', NAMES, '--write'], { WIKI_USER: 'Me@Sprites', WIKI_PASSWORD: 'nope' });
        assert.strictEqual(wrong.code, 2);
        assert.match(wrong.err, /login failed \(Incorrect username or password/);
        const tooMany = await runTool(['upload', '--api', wiki.api, '--names', NAMES, '--write', '--max', '1'], { WIKI_USER: 'Me@Sprites', WIKI_PASSWORD: 'secret' });
        assert.strictEqual(tooMany.code, 2);
        assert.strictEqual(wiki.state.edits.length, 0);
    } finally { await wiki.close(); }
});

test('upload --write creates only the missing pages; --update also replaces wrong ones, never redirects', async () => {
    const wiki = await mockWiki(startingPages());
    const env = { WIKI_USER: 'Me@Sprites', WIKI_PASSWORD: 'secret' };
    try {
        const r = await runTool(['upload', '--api', wiki.api, '--names', NAMES, '--write', '--delay', '0'], env);
        assert.strictEqual(r.code, 0, r.out + r.err);
        assert.deepStrictEqual(wiki.state.edits.map((e) => [e.title, e.createonly, e.bot]), [['Outfiter:Creature/Liquor Spirit', true, '1'], ['Outfiter:Female/Knight', true, '1']]);
        assert.strictEqual(wiki.store.get('Outfiter:Female/Knight').content, file('Female', 'Knight'));
        assert.match(wiki.state.edits[1].summary, /base64\/Female\/Knight\.txt/);

        const update = await runTool(['upload', '--api', wiki.api, '--names', NAMES, '--write', '--update', '--delay', '0'], env);
        assert.strictEqual(update.code, 0, update.out + update.err);
        assert.deepStrictEqual(wiki.state.edits.slice(2).map((e) => [e.title, e.nocreate]), [['Outfiter:Mount/Widow Queen', true], ['Outfiter:Creature/Dragon Lord', true]]);
        assert.strictEqual(wiki.store.get('Outfiter:Male/Knight').content.startsWith('#REDIRECT'), true);

        const after = await runTool(['check', '--api', wiki.api, '--names', NAMES]);
        assert.strictEqual(after.code, 0, after.out);
        assert.match(after.out, /5 +same image/);
    } finally { await wiki.close(); }
});

test('an edit that fails stops the run with a message', async () => {
    const pages = startingPages();
    const wiki = await mockWiki(pages);
    try {
        // somebody else changes the page between the check and the edit
        const original = wiki.store.get.bind(wiki.store);
        let reads = 0;
        wiki.store.get = (t) => {
            const page = original(t);
            if (t === 'Outfiter:Creature/Dragon Lord' && page && ++reads > 1) { return Object.assign({}, page, { timestamp: '2026-03-03T00:00:00Z' }); }
            return page;
        };
        const r = await runTool(['upload', '--api', wiki.api, '--names', 'Dragon_Lord', '--write', '--update', '--delay', '0'], { WIKI_USER: 'Me@Sprites', WIKI_PASSWORD: 'secret' });
        assert.strictEqual(r.code, 1);
        assert.match(r.err, /editconflict: Edit conflict\.\nStopped after 0 of 1 edits/);
    } finally { await wiki.close(); }
});

test('a wiki that answers with a web page instead of API data (e.g. a firewall) is explained', async () => {
    const wiki = await mockWiki({}, { blocked: true });
    try {
        const r = await runTool(['check', '--api', wiki.api, '--names', 'Rat']);
        assert.strictEqual(r.code, 2);
        assert.match(r.err, /HTTP 403 with something that is not API data/);
    } finally { await wiki.close(); }
});
