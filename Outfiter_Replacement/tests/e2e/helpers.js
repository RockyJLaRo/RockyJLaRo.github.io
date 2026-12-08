// Shared helpers for the end-to-end tests.
'use strict';

const { expect } = require('@playwright/test');
const { build } = require('../../scripts/lib/bundle');

/**
 * Give the standalone page other source texts, e.g.
 *   serveBundle(page, { 'js/outfitter-new-assets.js': 'window.OutfiterNewAssets = [...];' })
 * The page builds the Outfitter from the files in src/ (src/site/standalone.js), so
 * the files are replaced where it downloads them. The wiki-like page gets the script
 * built by scripts/serve.js, so it is replaced there as a whole.
 */
async function serveBundle(page, files) {
    for (const rel of Object.keys(files)) {
        await page.route('**/src/' + rel, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: files[rel] }));
    }
    const js = build({ files }).js;
    await page.route((url) => url.searchParams.get('title') === 'MediaWiki:Outfiter.js',
        (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: js }));
}

/** Wait until the preview shows a finished render (not the loading/error image). */
async function waitForRender(page) {
    await page.waitForFunction(() => {
        const root = document.querySelector('.outfiter');
        const img = document.querySelector('.body_main');
        return root && img && !root.classList.contains('outfiter_loading') && img.src.startsWith('data:');
    }, null, { timeout: 20000 });
}

/**
 * Open the outfitter with an optional query string (e.g. "?o=3&a1") and wait for
 * the first render. Collects page errors so tests can assert there were none.
 */
async function openOutfitter(page, query = '') {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/' + query);
    await waitForRender(page);
    return errors;
}

/** Snapshot of what the user sees: selected names, checkboxes and the share link. */
function readState(page) {
    return page.evaluate(() => ({
        outfit: document.querySelector('.outfit_name').textContent,
        mount: document.querySelector('.mount_name').textContent,
        creature: document.querySelector('.creature_name').textContent,
        addon1: document.querySelector('.addon1').checked,
        addon2: document.querySelector('.addon2').checked,
        female: document.querySelector('.female').checked,
        link: document.querySelector('.url_input').value.replace(location.origin, ''),
        status: document.querySelector('.outfiter_status').textContent
    }));
}

/** Wait until the address bar shows the current share link (it is updated a moment after a change). */
async function waitForAddressBar(page) {
    await page.waitForFunction(() => location.href === document.querySelector('.url_input').value);
}

/** Click a row in one of the lists ("outfits", "mounts" or "creatures") by its visible name. */
async function pickFromList(page, list, name) {
    await page.locator(`.radio_${list} .list_el`, { has: page.locator('.t', { hasText: new RegExp('^' + name + '$') }) }).click();
}

/**
 * Turn on "Animation Steps" and return the number of visible (non-transparent)
 * pixels in every animation frame. A 0 means a blank frame (a sprite-sheet bug).
 */
async function animationFramePixelCounts(page) {
    await page.locator('label', { has: page.locator('.show_advanced') }).click();
    await page.locator('label', { has: page.locator('.anistep') }).click();
    await waitForRender(page);
    await expect(page.locator('.anistep_step img').first()).toBeVisible();
    return page.evaluate(async () => {
        const counts = [];
        for (const img of document.querySelectorAll('.anistep_step img')) {
            await img.decode();
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let visible = 0;
            for (let i = 3; i < data.length; i += 4) { if (data[i] !== 0) { visible++; } }
            counts.push(visible);
        }
        return counts;
    });
}

/**
 * Compare two PNG screenshots pixel by pixel (in the browser, no extra packages).
 * Returns { diff, total, box } (box = the area that differs) or { size } when the
 * two pictures do not have the same size.
 */
async function pixelDiff(page, pngA, pngB) {
    return page.evaluate(async ([a, b]) => {
        const load = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        if (ia.width !== ib.width || ia.height !== ib.height) { return { size: [ia.width, ia.height, ib.width, ib.height] }; }
        const c = document.createElement('canvas');
        c.width = ia.width;
        c.height = ia.height;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(ia, 0, 0);
        const pa = x.getImageData(0, 0, c.width, c.height).data;
        x.clearRect(0, 0, c.width, c.height);
        x.drawImage(ib, 0, 0);
        const pb = x.getImageData(0, 0, c.width, c.height).data;
        let diff = 0, minx = Infinity, miny = Infinity, maxx = -1, maxy = -1;
        for (let i = 0; i < pa.length; i += 4) {
            if (pa[i] !== pb[i] || pa[i + 1] !== pb[i + 1] || pa[i + 2] !== pb[i + 2] || pa[i + 3] !== pb[i + 3]) {
                diff++;
                const p = i / 4, px = p % c.width, py = Math.floor(p / c.width);
                minx = Math.min(minx, px); maxx = Math.max(maxx, px); miny = Math.min(miny, py); maxy = Math.max(maxy, py);
            }
        }
        return { diff, total: pa.length / 4, box: diff ? [minx, miny, maxx, maxy] : null };
    }, ['data:image/png;base64,' + pngA.toString('base64'), 'data:image/png;base64,' + pngB.toString('base64')]);
}

module.exports = { serveBundle, waitForRender, waitForAddressBar, openOutfitter, readState, pickFromList, animationFramePixelCounts, pixelDiff };
