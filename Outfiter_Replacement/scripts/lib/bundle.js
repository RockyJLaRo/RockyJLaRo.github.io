/*
 * Builds the Outfitter's two deployable files from src/ (used by scripts/build.js,
 * scripts/serve.js and the tests):
 *
 *   MediaWiki-Outfiter.js  - ONE plain-ES5 script: settings + item lists + asset
 *                            rules + app + boot, wrapped so that only
 *                            window.TibiaOutfitter becomes global. It also holds the
 *                            images (data: URIs) and a copy of the stylesheet.
 *   MediaWiki-Outfiter.css - src/css/outfitter.css with the interface images
 *                            built in and the version marker filled in.
 *
 * Nothing here downloads anything or depends on the time of day: the same
 * src/ always gives byte-for-byte the same files (scripts/build.js --check uses
 * that to verify that dist/ is up to date).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');

// The data files, in load order. They assign window.OutfiterSettings etc.; inside the
// bundle "window" is the private namespace, so these names never become global.
const DATA_FILES = [
    'js/outfitter-settings.js',
    'js/outfitter-assets.js',
    'js/outfitter-new-assets.js',
    'js/outfitter-asset-rules.js'
];
const APP_FILE = 'js/outfitter-app.js';
const BOOT_FILE = 'js/outfitter-boot.js';
const CSS_FILE = 'css/outfitter.css';

// Images the script draws or shows itself (keys are used in outfitter-app.js: env.images.*)
const SCRIPT_IMAGES = {
    loading: 'images/outfitter-loading.gif',
    error: 'images/outfitter-error.png',
    floor: 'images/ui/floor.png',
    name_font: 'images/ui/name-font.png',
    hp_bar: 'images/ui/hp-bar.png'
};

const MIME = { '.png': 'image/png', '.gif': 'image/gif' };

// Replacement texts for source files (tests only, see build(options))
let overrides = {};

function readSrc(rel) {
    const text = Object.prototype.hasOwnProperty.call(overrides, rel) ? overrides[rel] : fs.readFileSync(path.join(SRC, rel), 'utf8');
    return text.replace(/\r\n/g, '\n');
}

function dataUri(rel) {
    const file = path.join(SRC, rel);
    const mime = MIME[path.extname(file).toLowerCase()];
    if (!mime) { throw new Error('Unsupported image type: ' + rel); }
    return 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64');
}

function sha(text, length) {
    return crypto.createHash('sha256').update(text).digest('hex').slice(0, length || 64);
}

function packageInfo() {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    return { version: pkg.version, name: pkg.name };
}

/** The stylesheet with built-in images and its version marker. */
function buildCss() {
    let css = readSrc(CSS_FILE);
    const missing = [];
    css = css.replace(/url\('\.\.\/(images\/[^']+)'\)/g, function (match, rel) {
        if (!fs.existsSync(path.join(SRC, rel))) { missing.push(rel); return match; }
        return 'url("' + dataUri(rel) + '")';
    });
    if (missing.length) { throw new Error('src/css/outfitter.css refers to missing images: ' + missing.join(', ')); }
    if (/url\(\s*(?!['"]?data:)/.test(css)) {
        throw new Error('src/css/outfitter.css contains a url() that is not an image in src/images/: the wiki cannot load relative files');
    }
    const markers = css.split('OUTFITER_CSS_BUILD').length - 1;
    if (markers !== 1) { throw new Error('src/css/outfitter.css must contain the marker OUTFITER_CSS_BUILD exactly once (found ' + markers + ')'); }
    const cssBuild = 'ob-' + sha(css, 12);
    css = css.replace('OUTFITER_CSS_BUILD', cssBuild);
    return { css: css, cssBuild: cssBuild };
}

function banner(kind, info, buildId) {
    const what = kind === 'css' ? 'MediaWiki:Outfiter.css' : 'MediaWiki:Outfiter.js';
    return '/*\n' +
        ' * ' + what + ' - TibiaWiki Outfitter ' + info.version + ' (build ' + buildId + ')\n' +
        ' *\n' +
        ' * GENERATED FILE. Made by scripts/build.js from Outfiter_Replacement/src/\n' +
        ' * (' + (kind === 'css' ? 'src/css/outfitter.css' : 'src/js/*.js, src/images/, src/css/outfitter.css') + ').\n' +
        ' * Make changes there and build again; a change made only on the wiki is lost at\n' +
        ' * the next update. Installation and updates: Outfiter_Replacement/INSTALLATION.md\n' +
        ' */\n';
}

/**
 * The complete script. Returns { js, css, cssBuild, buildId, version, sources }.
 * options.files: { 'js/outfitter-new-assets.js': '...' } uses these texts instead of
 * the files in src/ (used by the tests to try broken or extra data).
 */
function build(options) {
    overrides = (options && options.files) || {};
    try {
        return buildNow();
    } finally {
        overrides = {};
    }
}

function buildNow() {
    const info = packageInfo();
    const { css, cssBuild } = buildCss();
    const images = {};
    Object.keys(SCRIPT_IMAGES).forEach(function (key) { images[key] = dataUri(SCRIPT_IMAGES[key]); });

    const parts = [];
    DATA_FILES.forEach(function (rel) {
        parts.push(
            '// ---- src/' + rel + ' ' + '-'.repeat(Math.max(4, 70 - rel.length)) + '\n' +
            '(function (window, module, define) {\n' + readSrc(rel).replace(/\s+$/, '') + '\n}).call(ns, ns);\n'
        );
    });
    const dataPart = parts.join('\n');
    const appPart = '// ---- src/' + APP_FILE + ' ' + '-'.repeat(60) + '\n' +
        '(function () {\n' + readSrc(APP_FILE).replace(/\s+$/, '') + '\n}());\n';
    const bootPart = '// ---- src/' + BOOT_FILE + ' ' + '-'.repeat(59) + '\n' +
        readSrc(BOOT_FILE).replace(/\s+$/, '') + '\n';

    // The build id covers everything that ends up in the script.
    const buildId = sha([dataPart, appPart, bootPart, css, JSON.stringify(images), info.version].join('\n'), 12);
    const buildInfo = {
        version: info.version,
        id: buildId,
        css_build: cssBuild,
        images: images,
        css_text: css
    };
    const buildPart = '// ---- built-in images and stylesheet (scripts/lib/bundle.js) ' + '-'.repeat(15) + '\n' +
        'ns.BUILD = ' + JSON.stringify(buildInfo, null, 1).replace(/\n\s*/g, ' ') + ';\n';

    const js = banner('js', info, buildId) +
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

    const sources = {};
    DATA_FILES.concat([APP_FILE, BOOT_FILE]).forEach(function (rel) { sources['src/' + rel] = readSrc(rel); });
    return {
        sources: sources,
        js: js,
        css: banner('css', info, buildId) + css,
        cssBuild: cssBuild,
        buildId: buildId,
        version: info.version
    };
}

module.exports = { build, buildCss, ROOT, SRC, DATA_FILES, APP_FILE, BOOT_FILE, CSS_FILE, SCRIPT_IMAGES };
