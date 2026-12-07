// Updating the wiki: MediaWiki:Outfiter.js and MediaWiki:Outfiter.css are replaced
// at the same time, but Fandom serves a new script only after its review, while a
// new stylesheet is live at once. These tests run the script the wiki had before
// (tests/legacy/MediaWiki-Outfiter.js, saved from TibiaWiki on 7 December 2026)
// next to the new stylesheet, and a script next to a stylesheet of another build.
'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { build } = require('../../scripts/lib/bundle');
const { waitForRender, pixelDiff } = require('./helpers');

const ROOT = path.resolve(__dirname, '../..');

/** The old script shows two images from the wiki's file server; serve local copies. */
async function legacyImages(page) {
    await page.route('https://static.wikia.nocookie.net/**', (route) => {
        const name = route.request().url().includes('Outfiter_Error') ? 'outfitter-error.png' : 'outfitter-loading.gif';
        route.fulfill({ status: 200, contentType: name.endsWith('.png') ? 'image/png' : 'image/gif', body: fs.readFileSync(path.join(ROOT, 'src', 'images', name)) });
    });
}

/** Open the wiki-like page with the old script and wait until it has drawn the outfit. */
async function openOld(page, query) {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await legacyImages(page);
    await page.goto('/wiki/Outfitter' + query);
    await page.waitForFunction(() => {
        const img = document.querySelector('#outfiter_container .outfiter img.body_main');
        return img && img.src.startsWith('data:') && img.complete;
    }, null, { timeout: 20000 });
    await page.waitForLoadState('networkidle');
    return errors;
}

async function containerShot(page) {
    const r = await page.evaluate(() => {
        const b = document.getElementById('outfiter_container').getBoundingClientRect();
        return { x: b.left + window.scrollX, y: b.top + window.scrollY, width: b.width, height: b.height };
    });
    return page.screenshot({
        fullPage: true, animations: 'disabled',
        clip: { x: Math.ceil(r.x), y: Math.ceil(r.y), width: Math.floor(r.width), height: Math.floor(r.height) }
    });
}

test.describe('the old script while Fandom reviews the new one', () => {
    for (const [label, query] of [['default view', ''], ['outfit with addons on a mount', '&o=3&a1&a2&m=5']]) {
        test(`it looks the same with the new stylesheet as with its own (${label})`, async ({ page }) => {
            await page.setViewportSize({ width: 1440, height: 1000 });
            await openOld(page, '?js=legacy&css=legacy' + query);
            const before = await containerShot(page);
            const errors = await openOld(page, '?js=legacy' + query);
            const after = await containerShot(page);
            expect(await pixelDiff(page, before, after)).toMatchObject({ diff: 0 });
            // (and the old rules really are at work: without them it looks different)
            await openOld(page, '?js=legacy&css=0' + query);
            const bare = await pixelDiff(page, before, await containerShot(page));
            expect(bare.size ? 'other size' : bare.diff).not.toBe(0);
            // the new stylesheet's own rules do not reach the old Outfitter
            const container = await page.evaluate(() => document.getElementById('outfiter_container').className);
            expect(container).not.toMatch(/outfiter_v2|ob-/);
            expect(errors).toEqual([]);
        });
    }
});

test.describe('the new script while the old stylesheet is still on the page', () => {
    test('it looks the same as with its own stylesheet (the old rules do not get through)', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto('/wiki/Outfitter?css=legacy&o=3&a1&m=5');
        await waitForRender(page);
        await expect(page.locator('#outfiter-builtin-styles')).toHaveCount(1);
        const withOld = await containerShot(page);
        await page.goto('/wiki/Outfitter?o=3&a1&m=5');
        await waitForRender(page);
        const withNew = await containerShot(page);
        // the share link differs (css=legacy), so compare everything but its box
        const box = await page.evaluate(() => {
            const c = document.getElementById('outfiter_container').getBoundingClientRect();
            const u = document.querySelector('.url_input').getBoundingClientRect();
            return [Math.floor(u.left - Math.ceil(c.left)), Math.floor(u.top - Math.ceil(c.top)), Math.ceil(u.right - Math.ceil(c.left)), Math.ceil(u.bottom - Math.ceil(c.top))];
        });
        const result = await pixelDiff(page, withOld, withNew);
        if (result.diff) {
            // every different pixel must be inside the share link's box
            expect(result.box[0]).toBeGreaterThanOrEqual(box[0]);
            expect(result.box[1]).toBeGreaterThanOrEqual(box[1]);
            expect(result.box[2]).toBeLessThanOrEqual(box[2]);
            expect(result.box[3]).toBeLessThanOrEqual(box[3]);
        } else {
            expect(result).toMatchObject({ diff: 0 });
        }
    });
});

test.describe('a stylesheet of another version', () => {
    test('a newer or older MediaWiki:Outfiter.css changes nothing: the script uses its built-in copy', async ({ page }) => {
        // a stylesheet built from a changed outfitter.css (another build id), as when
        // the stylesheet page is already updated but Fandom still serves the old script
        const css = fs.readFileSync(path.join(ROOT, 'src', 'css', 'outfitter.css'), 'utf8')
            .replace('background-color: #383839;', 'background-color: #ff0000;');
        const other = build({ files: { 'css/outfitter.css': css } });
        const own = build();
        expect(other.cssBuild).not.toBe(own.cssBuild);
        await page.route((url) => url.searchParams.get('title') === 'MediaWiki:Outfiter.css',
            (route) => route.fulfill({ status: 200, contentType: 'text/css', body: other.css }));
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto('/wiki/Outfitter');
        await waitForRender(page);
        await expect(page.locator('#outfiter-builtin-styles')).toHaveCount(1);
        const withOther = await containerShot(page);

        await page.unrouteAll();
        await page.goto('/wiki/Outfitter');
        await waitForRender(page);
        await expect(page.locator('#outfiter-builtin-styles')).toHaveCount(0);
        const withOwn = await containerShot(page);
        // the share link shows the same address in both, so nothing needs masking
        expect(await pixelDiff(page, withOther, withOwn)).toMatchObject({ diff: 0 });
    });
});
