// The replacement must look exactly like the original GitHub page. scripts/serve.js
// serves the original Outfitter (the repository folder above Outfiter_Replacement/)
// read-only at /original/; these tests compare the two pixel by pixel.
// Skipped when the original is not there (e.g. Outfiter_Replacement copied alone).
'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { waitForRender, pixelDiff } = require('./helpers');

const ORIGINAL = path.resolve(__dirname, '../../..');
const hasOriginal = fs.existsSync(path.join(ORIGINAL, 'js', 'outfitter.js')) && fs.existsSync(path.join(ORIGINAL, 'index.html'));

/** Screenshot of the framed Outfitter; the share link (it contains the page address) is masked. */
async function frameShot(page, selector) {
    const r = await page.evaluate((sel) => {
        const b = document.querySelector(sel).getBoundingClientRect();
        return { x: b.left + window.scrollX, y: b.top + window.scrollY, width: b.width, height: b.height };
    }, selector);
    return page.screenshot({
        fullPage: true, animations: 'disabled', mask: [page.locator('.url_input')], maskColor: '#ff00ff',
        clip: { x: Math.ceil(r.x), y: Math.ceil(r.y), width: Math.floor(r.width), height: Math.floor(r.height) }
    });
}

async function open(page, url, setup) {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(url);
    await waitForRender(page);
    if (setup) { await setup(page); await waitForRender(page); }
    return errors;
}

const SIZES = [[1920, 1080], [1440, 1000], [1280, 720], [1181, 800], [1180, 800], [1024, 768], [768, 1024], [390, 844], [320, 640]];
const VIEWS = {
    'default view': { query: '' },
    'outfit on a mount with floor, HP bar and name': { query: '?o=3&a1&a2&m=5&fl&h&n=Rocky' },
    'creature': { query: '?o=105&cr=37' },
    'advanced options open': {
        query: '?o=3&m=239',
        setup: (page) => page.locator('label', { has: page.locator('.show_advanced') }).click()
    }
};

test.describe('same pixels as the original GitHub page', () => {
    test.skip(!hasOriginal, 'the original Outfitter is not in the folder above');

    for (const [width, height] of SIZES) {
        for (const [name, view] of Object.entries(VIEWS)) {
            test(`${width}x${height}, ${name}`, async ({ browser }) => {
                const original = await browser.newPage({ viewport: { width, height } });
                const replacement = await browser.newPage({ viewport: { width, height } });
                const errors = [
                    ...await open(original, '/original/' + view.query, view.setup),
                    ...await open(replacement, '/' + view.query, view.setup)
                ];
                // the frame: #outfiter_container on the original page, .outfiter_frame inside it now
                const a = await frameShot(original, '#outfiter_container');
                const b = await frameShot(replacement, '#outfiter_container .outfiter_frame');
                expect(await pixelDiff(replacement, a, b)).toMatchObject({ diff: 0 });
                // the whole page around it too (header, footer, position of the frame)
                const pa = await original.screenshot({ fullPage: true, animations: 'disabled', mask: [original.locator('.url_input')], maskColor: '#ff00ff' });
                const pb = await replacement.screenshot({ fullPage: true, animations: 'disabled', mask: [replacement.locator('.url_input')], maskColor: '#ff00ff' });
                expect(await pixelDiff(replacement, pa, pb)).toMatchObject({ diff: 0 });
                expect(errors).toEqual([]);
                await original.close();
                await replacement.close();
            });
        }
    }
});
