#!/usr/bin/env node
/*
 * Local web server for developing and testing the Outfitter (no installs needed
 * apart from "npm install" once, for jQuery).
 *
 *   node scripts/serve.js          -> http://localhost:8080
 *   node scripts/serve.js 3000     -> http://localhost:3000
 *
 * What it serves (everything from this folder, Outfiter_Replacement/):
 *   /                               the standalone (GitHub-style) page, index.html
 *                                   (it builds the Outfitter from src/ in the browser)
 *   /tools/wiki-update/             the update page: every TibiaWiki page to copy
 *   /dist/wiki/MediaWiki-Outfiter.js and .css
 *                                   built fresh from src/ on every request, so an
 *                                   edit shows after a reload (no "npm run build"
 *                                   needed while developing). OUTFITTER_SERVE_DIST=1
 *                                   serves the files in dist/wiki/ as they are.
 *   /tools/asset-helper/            the Asset Helper
 *   /tests/harness/fandom.html      a page that imitates a TibiaWiki (Fandom) page
 *   /wiki/<Title>?action=raw        imitates MediaWiki's action=raw for that page
 *   /w/index.php?title=<Title>&action=raw   (both forms):
 *                                   MediaWiki:Outfiter.js / .css -> the built files,
 *                                   Outfiter:<Folder>/<Name> -> base64/<Folder>/<Name>.txt,
 *                                   other titles -> tests/harness/wiki/<Title>.txt
 *                                   (":" and "/" written as "__"), else 404
 *   /wiki/<Title>                   the wiki-like test page (same as /tests/harness/fandom.html)
 *   /wiki/base64/...                base64/... (where the old wiki script in tests/legacy/
 *                                   looks for sprites when it is not on tibia.fandom.com)
 *   /original/...                   the original Outfitter in the folder above
 *                                   (repository root), for side-by-side comparison
 *
 * Environment variables:
 *   OUTFITTER_JQUERY_FILE=<path>    serve this file as /vendor/jquery.min.js (used to
 *                                   test other jQuery versions)
 *   OUTFITTER_SERVE_DIST=1          see above
 *
 * Press Ctrl+C to stop it.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { build } = require('./lib/bundle');

const ROOT = path.resolve(__dirname, '..');
const ORIGINAL = path.resolve(ROOT, '..');
const PORT = parseInt(process.argv[2] || process.env.PORT || '8080', 10);
const SERVE_DIST = process.env.OUTFITTER_SERVE_DIST === '1';
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/plain; charset=utf-8',
    '.wikitext': 'text/plain; charset=utf-8',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

function send(res, status, type, body, headers) {
    res.writeHead(status, Object.assign({ 'Content-Type': type, 'Cache-Control': 'no-store' }, headers || {}));
    res.end(body);
}

function inside(base, file) {
    return file === base || file.startsWith(base + path.sep);
}

function serveFile(res, base, rel, extraHeaders) {
    const file = path.join(base, rel);
    if (!inside(base, file)) { send(res, 403, 'text/plain; charset=utf-8', 'Forbidden'); return; }
    fs.readFile(file, (err, data) => {
        if (err) { send(res, 404, 'text/plain; charset=utf-8', 'Not found: ' + rel); return; }
        send(res, 200, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', data, extraHeaders);
    });
}

// ---------------------------------------------------------------------------
// Imitation of MediaWiki's action=raw (only what the Outfitter uses)
// ---------------------------------------------------------------------------
function wikiTitle(text) {
    // MediaWiki: underscores and spaces are the same; the first letter is upper case
    const t = String(text || '').replace(/_/g, ' ').replace(/^\s+|\s+$/g, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
}

// MediaWiki:Outfiter.js and MediaWiki:Outfiter.css: the files of this project
// (built fresh from src/, or dist/wiki/ with OUTFITTER_SERVE_DIST=1)
function deployedFile(t) {
    if (t !== 'MediaWiki:Outfiter.js' && t !== 'MediaWiki:Outfiter.css') { return null; }
    const name = t === 'MediaWiki:Outfiter.js' ? 'MediaWiki-Outfiter.js' : 'MediaWiki-Outfiter.css';
    if (SERVE_DIST) { return fs.readFileSync(path.join(ROOT, 'dist', 'wiki', name), 'utf8'); }
    const result = build();
    return name.endsWith('.js') ? result.js : result.css;
}

function serveWikiRaw(res, title, params) {
    const t = wikiTitle(title);
    const ctype = { 'text/javascript': TYPES['.js'], 'text/css': TYPES['.css'] }[params.get('ctype')] || 'text/x-wiki; charset=UTF-8';
    let deployed;
    try { deployed = deployedFile(t); } catch (e) {
        console.error('Build failed: ' + e.message);
        send(res, 500, 'text/plain; charset=utf-8', 'Build failed: ' + e.message);
        return;
    }
    if (deployed !== null) { send(res, 200, ctype, deployed); return; }
    const m = /^Outfiter:([^/]+)\/(.+)$/.exec(t);
    let file;
    if (m) {
        file = path.join(ROOT, 'base64', m[1], m[2].replace(/ /g, '_') + '.txt');
        if (!inside(path.join(ROOT, 'base64'), file)) { file = null; }
    } else {
        file = path.join(ROOT, 'tests', 'harness', 'wiki', t.replace(/ /g, '_').replace(/[:/]/g, '__') + '.txt');
    }
    if (!file || !fs.existsSync(file)) {
        // MediaWiki answers 404 (with an empty body) for a page that does not exist
        send(res, 404, 'text/x-wiki; charset=UTF-8', '');
        return;
    }
    const maxage = parseInt(params.get('maxage') || '0', 10) || 0;
    const smaxage = parseInt(params.get('smaxage') || '0', 10) || 0;
    send(res, 200, ctype, fs.readFileSync(file), {
        'Cache-Control': 'public, s-maxage=' + smaxage + ', max-age=' + maxage
    });
}

const server = http.createServer((req, res) => {
    let url, urlPath;
    try {
        url = new URL(req.url, 'http://localhost');
        urlPath = decodeURIComponent(url.pathname);
    } catch (e) {
        send(res, 400, 'text/plain; charset=utf-8', 'Bad request');
        return;
    }

    // MediaWiki imitation: /wiki/<Title>?action=raw and /w/index.php?title=<Title>&action=raw
    if (urlPath.startsWith('/wiki/') && url.searchParams.get('action') === 'raw') {
        serveWikiRaw(res, urlPath.slice('/wiki/'.length), url.searchParams);
        return;
    }
    if (urlPath === '/w/index.php' && url.searchParams.get('action') === 'raw') {
        serveWikiRaw(res, url.searchParams.get('title'), url.searchParams);
        return;
    }
    // the old wiki script (tests/legacy/), away from tibia.fandom.com, reads its
    // sprites from base64/<Folder>/<Name>.txt next to the page: /wiki/base64/...
    if (urlPath.startsWith('/wiki/base64/')) {
        serveFile(res, ROOT, urlPath.slice('/wiki'.length));
        return;
    }
    // any other wiki page: the wiki-like test page (so a share link such as
    // /wiki/Outfitter?o=3 opens the Outfitter there, as it would on TibiaWiki)
    if (urlPath.startsWith('/wiki/') && !url.searchParams.has('action')) {
        serveFile(res, ROOT, 'tests/harness/fandom.html');
        return;
    }

    // the two deployable files, built fresh from src/
    if (!SERVE_DIST && (urlPath === '/dist/wiki/MediaWiki-Outfiter.js' || urlPath === '/dist/wiki/MediaWiki-Outfiter.css')) {
        let result;
        try { result = build(); } catch (e) {
            console.error('Build failed: ' + e.message);
            send(res, 500, 'text/plain; charset=utf-8', 'Build failed: ' + e.message);
            return;
        }
        if (urlPath.endsWith('.js')) { send(res, 200, TYPES['.js'], result.js); }
        else { send(res, 200, TYPES['.css'], result.css); }
        return;
    }

    if (urlPath === '/vendor/jquery.min.js' && process.env.OUTFITTER_JQUERY_FILE) {
        serveFile(res, path.dirname(path.resolve(process.env.OUTFITTER_JQUERY_FILE)), path.basename(process.env.OUTFITTER_JQUERY_FILE));
        return;
    }

    // the original Outfitter (repository root), read-only, for comparisons
    if (urlPath === '/original' || urlPath.startsWith('/original/')) {
        let rel = urlPath.slice('/original'.length) || '/';
        if (rel.endsWith('/')) { rel += 'index.html'; }
        if (rel.split('/').indexOf('Outfiter_Replacement') !== -1 || rel.split('/').indexOf('node_modules') !== -1) {
            send(res, 404, 'text/plain; charset=utf-8', 'Not part of the original Outfitter');
            return;
        }
        serveFile(res, ORIGINAL, rel);
        return;
    }

    if (urlPath.endsWith('/')) { urlPath += 'index.html'; }
    serveFile(res, ROOT, urlPath);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error('Port ' + PORT + ' is already used by another program.');
        console.error('Start on a different port instead, e.g.:  npm start -- 8081   (or: node scripts/serve.js 8081)');
    } else {
        console.error('Could not start the server: ' + err.message);
    }
    process.exit(1);
});

server.listen(PORT, () => {
    console.log('Outfitter running at http://localhost:' + PORT + '/  (press Ctrl+C to stop)');
    console.log('  update page:         http://localhost:' + PORT + '/tools/wiki-update/');
    console.log('  Asset Helper:        http://localhost:' + PORT + '/tools/asset-helper/');
    console.log('  wiki-like test page: http://localhost:' + PORT + '/wiki/Outfitter');
});
