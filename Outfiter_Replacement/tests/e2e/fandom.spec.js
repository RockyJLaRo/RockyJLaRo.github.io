// The Outfitter on a wiki page: the wiki-like test page tests/harness/fandom.html,
// served by scripts/serve.js at /wiki/Outfitter. It loads MediaWiki:Outfiter.css and
// MediaWiki:Outfiter.js the way the wiki does (action=raw), starts through
// mw.hook('wikipage.content'), and has a wiki skin, a sticky header and a content
// column with a right rail. See tests/harness/README.md for what it cannot test.
'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const rules = require('../../src/js/outfitter-asset-rules.js');
const { loadAssets } = require('../../scripts/validate-assets.js');
const { waitForRender, pickFromList, pixelDiff } = require('./helpers');

const ROOT = path.resolve(__dirname, '../..');
const WIKI = '/wiki/Outfitter';

/**
 * Open the wiki-like page (options: see tests/harness/fandom.html) and wait for the
 * first render. log.errors: uncaught exceptions; log.console: console errors (the
 * Outfitter logs expected problems there, e.g. a broken new-items page).
 */
async function openWiki(page, query = '') {
    const log = { errors: [], console: [], warnings: [], requests: [] };
    page.on('pageerror', (err) => log.errors.push(err.message));
    page.on('console', (msg) => {
        if (msg.type() === 'error') { log.console.push(msg.text()); }
        if (msg.type() === 'warning') { log.warnings.push(msg.text()); }
    });
    page.on('request', (req) => log.requests.push(decodeURIComponent(req.url().replace(/^https?:\/\/[^/]+/, ''))));
    await page.goto(WIKI + query);
    await waitForRender(page);
    return log;
}

const spriteRequests = (log) => log.requests.filter((u) => /title=Outfiter:|\/base64\//.test(u));

/** jQuery event handlers on document and window, by namespace. */
const handlerNamespaces = (page) => page.evaluate(() => {
    const out = {};
    for (const [name, target] of [['document', document], ['window', window]]) {
        const events = window.jQuery._data(target, 'events') || {};
        for (const type of Object.keys(events)) {
            for (const h of events[type]) {
                const key = name + ':' + type + '.' + (h.namespace || '');
                out[key] = (out[key] || 0) + 1;
            }
        }
    }
    return out;
});

/**
 * The wiki text above the Outfitter can put it at a fractional position (e.g. y =
 * 233.19px), which changes the anti-aliasing of some edges by a shade. Move it to a
 * whole pixel before comparing pixels with the standalone page.
 */
const alignToPixel = (page) => page.evaluate(() => {
    const el = document.getElementById('outfiter_container');
    const r = el.querySelector('.outfiter_frame').getBoundingClientRect();
    el.style.position = 'relative';
    el.style.top = (Math.ceil(r.top) - r.top) + 'px';
    el.style.left = (Math.ceil(r.left) - r.left) + 'px';
});

/**
 * Screenshot of the Outfitter's frame (whole pixels only: a last, partly covered row
 * would show the page background, which differs between the pages). The share link
 * differs between the pages, so it is masked.
 */
async function frameShot(page) {
    await page.locator('#outfiter_container .outfiter_frame').scrollIntoViewIfNeeded();
    const r = await page.evaluate(() => {
        const b = document.querySelector('#outfiter_container .outfiter_frame').getBoundingClientRect();
        return { x: b.left + window.scrollX, y: b.top + window.scrollY, width: b.width, height: b.height };
    });
    return page.screenshot({
        fullPage: true, animations: 'disabled', mask: [page.locator('.url_input')], maskColor: '#ff00ff',
        clip: { x: Math.ceil(r.x), y: Math.ceil(r.y), width: Math.floor(r.width), height: Math.floor(r.height) }
    });
}

test.describe('starting on a wiki page', () => {
    test('starts from mw.hook, reads the sprite pages Outfiter:<Folder>/<Name> with action=raw', async ({ page }) => {
        const log = await openWiki(page, '?o=3&a1&m=5');
        await expect(page.locator('.outfit_name')).toHaveText('Knight');
        const sprites = spriteRequests(log);
        expect(sprites).toEqual(expect.arrayContaining([
            '/w/index.php?title=Outfiter:Male/Knight&action=raw&maxage=3600&smaxage=3600'
        ]));
        expect(sprites.filter((u) => u.includes('/base64/'))).toEqual([]);
        // the stylesheet on the page (MediaWiki:Outfiter.css) is used, not the built-in copy
        await expect(page.locator('#outfiter-builtin-styles')).toHaveCount(0);
        expect(log.errors).toEqual([]);
        expect(log.console).toEqual([]);
        expect(log.warnings.filter((w) => w.includes('[Outfitter]'))).toEqual([]);
    });

    test('names with spaces, apostrophes and brackets give the right page names', async ({ page }) => {
        const log = await openWiki(page);
        // narrow layout (content column next to the right rail): one list at a time
        await page.locator('.list_tab[data-list="cselector"]').click();
        await pickFromList(page, 'creatures', "Banner's Nemesis");
        await waitForRender(page);
        await page.locator('.list_tab[data-list="mselector"]').click();
        await pickFromList(page, 'mounts', 'Water Buffalo \\(Mount\\)');
        await waitForRender(page);
        const sprites = spriteRequests(log);
        expect(sprites).toContain("/w/index.php?title=Outfiter:Creature/Banner's_Nemesis&action=raw&maxage=3600&smaxage=3600");
        expect(sprites).toContain('/w/index.php?title=Outfiter:Mount/Water_Buffalo_(Mount)&action=raw&maxage=3600&smaxage=3600');
        expect(log.errors).toEqual([]);
    });

    test('adds only window.TibiaOutfitter and leaves the globals of other scripts alone', async ({ page }) => {
        await openWiki(page);
        const result = await page.evaluate(() => ({
            added: Object.keys(window).filter((k) => window.HARNESS.globalsBefore.indexOf(k) === -1),
            site: [window.ns, window.settings.owner, window.outfiter_settings, window.OutfiterSettings, window.OutfiterAssets],
            api: Object.keys(window.TibiaOutfitter).sort()
        }));
        expect(result.added).toEqual(['TibiaOutfitter']);
        expect(result.site).toEqual(['site-ns', 'site', 'site-value', 'site-value', 'site-value']);
        expect(result.api).toEqual(['build', 'destroy', 'init', 'version']);
    });

    test('the share link points to the wiki page and opens the same view there', async ({ page }) => {
        await openWiki(page, '?o=3&a1&m=5');
        const link = await page.locator('.url_input').inputValue();
        expect(link).toMatch(/^http:\/\/127\.0\.0\.1:4173\/wiki\/Outfitter\?/);
        const page2 = await page.context().newPage();
        await page2.goto(link);
        await waitForRender(page2);
        await expect(page2.locator('.outfit_name')).toHaveText('Knight');
        await expect(page2.locator('.addon1')).toBeChecked();
    });

    for (const [option, what] of [['?js=late', 'after the page is ready'], ['?js=early', 'while the page is still loading']]) {
        test(`works when the script loads ${what}`, async ({ page }) => {
            const log = await openWiki(page, option);
            await expect(page.locator('.outfiter')).toHaveCount(1);
            expect(log.errors).toEqual([]);
        });
    }

    test('loaded twice: one Outfitter and a warning in the console', async ({ page }) => {
        const log = await openWiki(page, '?js=twice');
        await page.waitForTimeout(500);
        await expect(page.locator('.outfiter')).toHaveCount(1);
        expect(log.warnings.some((w) => w.includes('loaded twice'))).toBe(true);
        expect(log.errors).toEqual([]);
    });

    test('a page without the Outfitter element: the script does nothing', async ({ page }) => {
        const requests = [];
        const errors = [];
        page.on('request', (req) => requests.push(req.url()));
        page.on('pageerror', (err) => errors.push(err.message));
        await page.goto(WIKI + '?container=0');
        await page.waitForFunction(() => window.TibiaOutfitter);
        await page.waitForTimeout(500);
        expect(requests.filter((u) => u.includes('title=Outfiter'))).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.className)).not.toContain('outfiter');
        expect(errors).toEqual([]);
    });
});

test.describe('the wiki does not change how it looks', () => {
    test('same pixels as the standalone page (despite the wiki skin)', async ({ page, browser }) => {
        // the wiki's content column (984px here) gets the narrow layout, 760px wide;
        // the standalone page has the same layout in a 1024px window
        await page.setViewportSize({ width: 1440, height: 900 });
        await openWiki(page, '?o=3&a1&a2&m=5&fl&h&n=Rocky');
        const standalone = await browser.newPage({ viewport: { width: 1024, height: 900 } });
        await standalone.goto('/?o=3&a1&a2&m=5&fl&h&n=Rocky');
        await waitForRender(standalone);
        await alignToPixel(page);
        const result = await pixelDiff(page, await frameShot(page), await frameShot(standalone));
        expect(result).toMatchObject({ diff: 0 });
        await standalone.close();
    });

    test('full-width content column: wide layout, same pixels as the standalone page', async ({ page, browser }) => {
        await page.setViewportSize({ width: 1920, height: 1080 });
        await openWiki(page, '?width=full&o=105&cr=37');
        expect(await page.evaluate(() => document.documentElement.classList.contains('outfiter-layout-wide'))).toBe(true);
        const box = await page.locator('.outfiter_frame').boundingBox();
        expect(box.width).toBeLessThanOrEqual(1460);
        const standalone = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
        await standalone.goto('/?o=105&cr=37');
        await waitForRender(standalone);
        await alignToPixel(page);
        const result = await pixelDiff(page, await frameShot(page), await frameShot(standalone));
        expect(result).toMatchObject({ diff: 0 });
        await standalone.close();
    });

    test('the layout follows the content column, not the window', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 }); // window wide enough for the wide layout...
        await openWiki(page);
        // ...but the column next to the right rail is not
        expect(await page.evaluate(() => document.documentElement.className)).toContain('outfiter-layout-narrow');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
    });

    test('without MediaWiki:Outfiter.css the built-in stylesheet gives the same picture', async ({ page, browser }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const log = await openWiki(page, '?css=0');
        await expect(page.locator('#outfiter-builtin-styles')).toHaveCount(1);
        const withCss = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        await withCss.goto(WIKI);
        await waitForRender(withCss);
        const result = await pixelDiff(page, await frameShot(page), await frameShot(withCss));
        expect(result).toMatchObject({ diff: 0 });
        expect(log.errors).toEqual([]);
        await withCss.close();
    });

    test('an outdated MediaWiki:Outfiter.css is noticed: built-in stylesheet and a console warning', async ({ page }) => {
        await page.route((url) => url.searchParams.get('title') === 'MediaWiki:Outfiter.css', async (route) => {
            const response = await route.fetch();
            const css = (await response.text()).replace(/--outfiter-css-build: ob-[0-9a-f]+/, '--outfiter-css-build: ob-000000000000');
            await route.fulfill({ response, body: css });
        });
        const log = await openWiki(page);
        await expect(page.locator('#outfiter-builtin-styles')).toHaveCount(1);
        expect(log.warnings.some((w) => w.includes('from another version (ob-000000000000'))).toBe(true);
    });
});

test.describe('living together with the wiki page', () => {
    test('narrow layout: the pinned preview stays below the sticky header', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await openWiki(page);
        await page.locator('.radio_outfits .list_el').nth(40).scrollIntoViewIfNeeded();
        await page.mouse.wheel(0, 400);
        await expect(page.locator('.fandom-sticky-header')).toHaveClass(/is-visible/);
        await page.waitForTimeout(400); // the header slides in
        const pos = await page.evaluate(() => ({
            header: document.querySelector('.fandom-sticky-header').getBoundingClientRect().bottom,
            preview: document.querySelector('.body_main_div').getBoundingClientRect().top,
            offset: document.documentElement.style.getPropertyValue('--outfiter-sticky-top')
        }));
        expect(pos.offset).toBe('46px');
        expect(pos.preview).toBeGreaterThanOrEqual(pos.header - 0.5);
        expect(pos.preview).toBeLessThanOrEqual(pos.header + 0.5);
    });

    test('a column that hides overflow (no sticky preview) still works without overlaps', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const log = await openWiki(page, '?overflow=hidden');
        await pickFromList(page, 'outfits', 'Knight');
        await waitForRender(page);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        expect(log.errors).toEqual([]);
    });

    test('the page is re-rendered (edit preview): one Outfitter, no doubled event handlers, wiki handlers kept', async ({ page }) => {
        await openWiki(page, '?o=3');
        const before = await handlerNamespaces(page);
        expect(Object.keys(before).some((k) => /\.outfiter_i1$/.test(k))).toBe(true);
        await page.evaluate(() => window.HARNESS.rerender());
        await waitForRender(page);
        await expect(page.locator('.outfiter')).toHaveCount(1);
        const after = await handlerNamespaces(page);
        // the first Outfitter's handlers are gone, the second one has the same set
        expect(Object.keys(after).filter((k) => /\.outfiter_i1$/.test(k))).toEqual([]);
        const renamed = {};
        for (const [k, v] of Object.entries(before)) { renamed[k.replace(/\.outfiter_i1$/, '.outfiter_i2')] = v; }
        expect(after).toEqual(renamed);
        // a second "fire" with the same content does not restart it
        await page.evaluate(() => window.mw.hook('wikipage.content').fire(window.jQuery('#mw-content-text')));
        expect(await handlerNamespaces(page)).toEqual(after);
        // the wiki's own handlers still run
        const clicks = await page.evaluate(() => window.HARNESS.siteEvents.click);
        await pickFromList(page, 'outfits', 'Mage');
        expect(await page.evaluate(() => window.HARNESS.siteEvents.click)).toBeGreaterThan(clicks);
    });

    test('TibiaOutfitter.destroy() removes everything the Outfitter added', async ({ page }) => {
        const log = await openWiki(page);
        const siteHandlers = Object.keys(await handlerNamespaces(page)).filter((k) => !k.includes('outfiter'));
        // show a help tip (it lives at the end of <body>)
        await page.locator('label', { has: page.locator('.show_advanced') }).click();
        await page.locator('.help_q').first().hover();
        await page.evaluate(() => window.TibiaOutfitter.destroy());
        const state = await page.evaluate(() => ({
            content: document.getElementById('outfiter_container').innerHTML,
            htmlClass: document.documentElement.className,
            stickyTop: document.documentElement.style.getPropertyValue('--outfiter-sticky-top'),
            tips: document.querySelectorAll('.outfiter_help_tip').length
        }));
        expect(state).toEqual({ content: '', htmlClass: 'client-js', stickyTop: '', tips: 0 });
        expect(Object.keys(await handlerNamespaces(page))).toEqual(siteHandlers);
        // and it can be started again
        await page.evaluate(() => window.TibiaOutfitter.init());
        await waitForRender(page);
        expect(log.errors).toEqual([]);
    });
});

test.describe('sprite pages', () => {
    const fileOf = (folder, name) => fs.readFileSync(path.join(ROOT, 'base64', folder, name + '.txt'), 'utf8');
    const byTitle = (title) => (url) => url.searchParams.get('title') === title;

    test('a sprite page that redirects to another sprite page is followed', async ({ page }) => {
        await page.route(byTitle('Outfiter:Male/Citizen'), (route) => route.fulfill({
            status: 200, contentType: 'text/x-wiki', body: '#REDIRECT [[Outfiter:Male/Knight]]\n[[Category:Outfiter]]'
        }));
        await openWiki(page);
        const knight = rules.parseSpriteFile(fileOf('Male', 'Knight'), 'Knight');
        expect(await page.locator('.main_image').getAttribute('src')).toBe(knight.dataUri);
        await expect(page.locator('.outfiter_status')).toHaveText('');
    });

    test('a redirect to a page that is not a sprite page shows the normal error', async ({ page }) => {
        await page.route(byTitle('Outfiter:Male/Knight'), (route) => route.fulfill({
            status: 200, contentType: 'text/x-wiki', body: '#REDIRECT [[Knight]]'
        }));
        await openWiki(page);
        await pickFromList(page, 'outfits', 'Knight');
        await expect(page.locator('.outfiter_status')).toContainText('could not be loaded');
    });

    test('a missing sprite page (404) shows the normal error, and the next pick works', async ({ page }) => {
        await page.route(byTitle('Outfiter:Male/Hunter'), (route) => route.fulfill({ status: 404, body: '' }));
        await openWiki(page);
        await pickFromList(page, 'outfits', 'Hunter');
        await expect(page.locator('.outfiter_status')).toContainText('could not be loaded');
        await pickFromList(page, 'outfits', 'Mage');
        await waitForRender(page);
        await expect(page.locator('.outfiter_status')).toHaveText('');
    });

    test('a sprite page is downloaded once, then taken from memory', async ({ page }) => {
        const log = await openWiki(page);
        await pickFromList(page, 'outfits', 'Knight');
        await waitForRender(page);
        await pickFromList(page, 'outfits', 'Mage');
        await waitForRender(page);
        await pickFromList(page, 'outfits', 'Knight');
        await waitForRender(page);
        expect(spriteRequests(log).filter((u) => u.includes('Outfiter:Male/Knight&'))).toHaveLength(1);
    });
});

test.describe('new items from a JSON page (data-new-items-page)', () => {
    const PAGE = 'MediaWiki:Outfiter/NewItems.json';

    function nextCreatureId() {
        const loaded = loadAssets(ROOT);
        rules.mergeNewAssets(loaded.A, loaded.newEntries);
        return rules.nextFreeId(loaded.A, 'creature');
    }

    async function serveJsonPage(page, body, status = 200) {
        await page.route((url) => url.searchParams.get('title') === PAGE, (route) => route.fulfill({ status, contentType: 'text/x-wiki', body }));
    }

    test('a new creature from the JSON page is listed and drawn', async ({ page }) => {
        const id = nextCreatureId();
        await serveJsonPage(page, JSON.stringify([{ type: 'creature', id, name: 'Harness_Test_Creature' }], null, 4));
        // its sprite page: a copy of the Rat under the new name
        const rat = fs.readFileSync(path.join(ROOT, 'base64', 'Creature', 'Rat.txt'), 'utf8').replace('<pre id="Rat">', '<pre id="Harness_Test_Creature">');
        await page.route((url) => url.searchParams.get('title') === 'Outfiter:Creature/Harness_Test_Creature',
            (route) => route.fulfill({ status: 200, contentType: 'text/x-wiki', body: rat }));
        const log = await openWiki(page, '?newitems=' + encodeURIComponent(PAGE) + '&o=105&cr=' + id);
        await expect(page.locator('.creature_name')).toHaveText('Harness Test Creature');
        await expect(page.locator('.outfiter_notice')).toHaveCount(0);
        await expect(page.locator('.outfiter_status')).toHaveText('');
        expect(log.errors).toEqual([]);
    });

    const broken = {
        'not JSON': { body: "[ { type: 'creature' } ]", message: 'is not valid JSON' },
        'not a list': { body: '{ "type": "creature" }', message: 'must hold a list' },
        'a block with a mistake': { body: '[ { "type": "creature", "id": 1, "name": "Rat_Copy" } ]', message: PAGE },
        'missing page (404)': { body: '', status: 404, message: 'could not be loaded (HTTP 404)' }
    };
    for (const [name, c] of Object.entries(broken)) {
        test(`${name}: a notice, and the Outfitter works`, async ({ page }) => {
            await serveJsonPage(page, c.body, c.status);
            const log = await openWiki(page, '?newitems=' + encodeURIComponent(PAGE));
            await expect(page.locator('.outfiter_notice')).toContainText(c.message);
            await expect(page.locator('.outfit_name')).toHaveText('Citizen');
            expect(log.errors).toEqual([]);
        });
    }

    test('a page outside the MediaWiki namespace is not read', async ({ page }) => {
        const log = await openWiki(page, '?newitems=' + encodeURIComponent('User:Someone/NewItems.json'));
        await expect(page.locator('.outfiter_notice')).toContainText('was ignored');
        expect(log.requests.filter((u) => u.includes('title=User:Someone'))).toEqual([]);
    });
});
