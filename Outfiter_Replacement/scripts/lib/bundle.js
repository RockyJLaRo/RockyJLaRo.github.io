/*
 * Node.js side of the build (used by scripts/build.js, scripts/serve.js and the
 * tests): reads the source files from src/ and hands them to bundle-core.js,
 * which does the actual work - the same code the browser pages use (index.html,
 * tools/wiki-update/), so both give byte-for-byte the same files.
 *
 * Nothing here downloads anything or depends on the time of day: the same src/
 * always gives the same result.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const core = require('./bundle-core');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');

// Replacement texts for source files (tests only, see build(options))
let overrides = {};

function readSrc(rel) {
    const text = Object.prototype.hasOwnProperty.call(overrides, rel) ? overrides[rel] : fs.readFileSync(path.join(SRC, rel), 'utf8');
    return text.replace(/\r\n/g, '\n');
}

function imageBase64(rel) {
    const file = path.join(SRC, rel);
    return fs.existsSync(file) ? fs.readFileSync(file).toString('base64') : null;
}

// Node's own SHA-256 is faster; bundle-core's gives the same result (tested).
function sha(text) { return crypto.createHash('sha256').update(text, 'utf8').digest('hex'); }

function packageInfo() {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    return { version: pkg.version, name: pkg.name };
}

/**
 * The complete script and stylesheet. Returns { js, css, cssBuild, buildId, version, sources }.
 * options.files: { 'js/outfitter-new-assets.js': '...' } uses these texts instead of
 * the files in src/ (used by the tests to try broken or extra data).
 */
function build(options) {
    overrides = (options && options.files) || {};
    try {
        return core.assemble({ version: packageInfo().version, text: readSrc, image: imageBase64, sha: sha });
    } finally {
        overrides = {};
    }
}

module.exports = {
    build,
    core,
    ROOT,
    SRC,
    DATA_FILES: core.DATA_FILES,
    APP_FILE: core.APP_FILE,
    BOOT_FILE: core.BOOT_FILE,
    CSS_FILE: core.CSS_FILE,
    LEGACY_CSS_FILE: core.LEGACY_CSS_FILE,
    SCRIPT_IMAGES: core.SCRIPT_IMAGES
};
