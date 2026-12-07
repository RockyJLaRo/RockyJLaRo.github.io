// The update page (tools/wiki-update/): it makes every wiki page in the browser,
// from the files on the website. Its files must be exactly those of
// "npm run build", and its sprite page tool must create only missing pages.
'use strict';

const { test, expect } = require('@playwright/test');
const { build, core } = require('../../scripts/lib/bundle');
const { mergedLists } = require('../../scripts/build');

const PAGE = '/tools/wiki-update/';

async function openUpdatePage(page) {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(PAGE);
    await page.waitForFunction(() => window.OutfitterUpdate || !document.getElementById('page-problems').hidden);
    return errors;
}

test('its pages are exactly what npm run build makes', async ({ page }) => {
    const errors = await openUpdatePage(page);
    const own = build();
    const { A, rules } = mergedLists();
    const out = await page.evaluate(() => ({
        js: window.OutfitterUpdate.result.js,
        css: window.OutfitterUpdate.result.css,
        templates: window.OutfitterUpdate.templates,
        pages: window.OutfitterUpdate.pages
    }));
    expect(out.js === own.js).toBe(true);
    expect(out.css === own.css).toBe(true);
    expect(out.templates).toEqual(core.linkTemplates(A));
    expect(out.pages).toEqual(core.spritePages(A, rules));
    await expect(page.locator('#status')).toContainText('build ' + own.buildId);
    await expect(page.locator('#build-id')).toHaveText(own.buildId);
    await expect(page.locator('#page-problems')).toBeHidden();
    expect(errors).toEqual([]);
});

test('Copy puts the page on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openUpdatePage(page);
    const card = page.locator('.wiki-page[data-page="Template:MountLink"]');
    await card.getByRole('button', { name: 'Copy' }).click();
    await expect(card.locator('.copy-result')).toHaveText(/Copied/);
    const pasted = await page.evaluate(() => navigator.clipboard.readText());
    expect(pasted).toBe(core.linkTemplates(mergedLists().A)['Template:MountLink']);
});

test('a typo in the new items: the problem is shown and nothing can be copied', async ({ page }) => {
    await page.route('**/src/js/outfitter-new-assets.js', (route) => route.fulfill({
        status: 200, contentType: 'text/javascript',
        body: "window.OutfiterNewAssets = [ { type: 'creature' id: 900, name: 'Oops' } ];"
    }));
    await openUpdatePage(page);
    await expect(page.locator('#page-problems')).toContainText('has a typo');
    await expect(page.locator('#page-problems')).toContainText('cannot be copied');
    for (const button of await page.locator('.wiki-page button').all()) { await expect(button).toBeDisabled(); }
});

test('a broken item block: the problem is shown and nothing can be copied', async ({ page }) => {
    await page.route('**/src/js/outfitter-new-assets.js', (route) => route.fulfill({
        status: 200, contentType: 'text/javascript',
        body: "window.OutfiterNewAssets = [ { type: 'creature', id: 5, name: 'Rat' } ];"
    }));
    await openUpdatePage(page);
    await expect(page.locator('#page-problems')).toContainText('Rat');
    await expect(page.locator('.wiki-page[data-page="MediaWiki:Outfiter.js"] button').first()).toBeDisabled();
});

test('the sprite page tool creates only the missing pages, and only after you confirm', async ({ page }) => {
    await openUpdatePage(page);
    const tool = await page.evaluate(() => window.OutfitterUpdate.tool);
    const pages = await page.evaluate(() => window.OutfitterUpdate.pages);
    expect(pages.length).toBe(1440);
    // Run it in a page that imitates a logged-in TibiaWiki page with mw.Api; three
    // pages are missing, one of which someone else creates in the meantime.
    const missing = ['Outfiter:Creature/Rat', "Outfiter:Creature/Mooh'tah Warrior", 'Outfiter:Mount/Widow Queen'];
    await page.goto('/wiki/Outfitter?js=0');
    await page.evaluate((missingTitles) => {
        window.edits = [];
        window.queries = 0;
        window.mw.config.set({ wgServerName: 'tibia.fandom.com', wgUserName: 'Tester' });
        window.mw.Api = function () { };
        window.mw.Api.prototype.get = function (params) {
            window.queries++;
            return Promise.resolve({ query: { pages: params.titles.map((t) => (missingTitles.includes(t) ? { title: t, missing: true } : { title: t, pageid: 1 })) } });
        };
        window.mw.Api.prototype.postWithEditToken = function (params) {
            window.edits.push(params);
            return params.title === 'Outfiter:Mount/Widow Queen' ? Promise.reject('articleexists') : Promise.resolve({ edit: { result: 'Success' } });
        };
    }, missing);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
    const logs = [];
    page.on('console', (m) => logs.push(m.text()));
    await page.evaluate((code) => { window.toolDone = eval(code); }, tool); // eslint-disable-line no-eval
    await page.waitForFunction(() => window.toolDone && window.edits.length === 3, null, { timeout: 30000 });
    await page.evaluate(() => window.toolDone);
    expect(await page.evaluate(() => window.queries)).toBe(Math.ceil(1440 / 50));
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0]).toContain('3 of 1440 sprite pages are missing');
    const edits = await page.evaluate(() => window.edits);
    expect(edits.map((e) => e.title).sort()).toEqual(missing.slice().sort());
    for (const e of edits) {
        expect(e).toMatchObject({ action: 'edit', createonly: true, bot: true });
        expect(e.text).toMatch(/^<pre id="|^#REDIRECT/i);
    }
    expect(edits.find((e) => e.title.includes('Mooh')).text).toBe(require('fs').readFileSync(require('path').join(__dirname, '../../base64/Creature/Mooh\'tah_Warrior.txt'), 'utf8'));
    await expect.poll(() => logs.some((l) => l.includes('Finished: 2 created, 1 existed already, 0 failed'))).toBe(true);
});

test('the sprite page tool changes nothing when you say no', async ({ page }) => {
    await openUpdatePage(page);
    const tool = await page.evaluate(() => window.OutfitterUpdate.tool);
    await page.goto('/wiki/Outfitter?js=0');
    await page.evaluate(() => {
        window.edits = [];
        window.mw.config.set({ wgServerName: 'tibia.fandom.com', wgUserName: 'Tester' });
        window.mw.Api = function () { };
        window.mw.Api.prototype.get = (params) => Promise.resolve({ query: { pages: params.titles.map((t) => ({ title: t, missing: true })) } });
        window.mw.Api.prototype.postWithEditToken = (params) => { window.edits.push(params); return Promise.resolve({}); };
    });
    page.on('dialog', (d) => d.dismiss());
    await page.evaluate((code) => eval(code), tool); // eslint-disable-line no-eval
    expect(await page.evaluate(() => window.edits.length)).toBe(0);
});
