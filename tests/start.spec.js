/*
This file is part of TrackMaster
tests/start.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Checks, in a browser, that the TrackMaster app starts on the local test page: it shows its shell
         with its version and who is signed in, loads its files under a Content Security Policy, says
         which file is missing when one does not load, loads each library once, shows a value as text,
         and passes an accessibility scan. The checks run against the files in dist/, and the one
         stand-in for SharePoint answers the app's requests. The checks of the sidebar and the
         screens are in shell.spec.js.
Notes: See README file for documentation and full license information.
       Every name and address here is made up.

Copyright © 2026 The Regents of the University of Michigan

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License along
with this program. If not, see <https://www.gnu.org/licenses/>.
*/

const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { openLocalSite, TENANT_ORIGIN, SITE_URL, PAGE_URL } = require('./local-site');
const { createStandIn } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { libraryVersion } = require('../src/spdev/tests/load-library.js');
const { WCAG_TAGS, versionInSource, buildCodeInDist, watchConsole, appHasStarted, screenTitle, pageWidths } = require('./page-tools');

// The address of the signed-in person's picture, as the page shows it.
const PICTURE_ADDRESS = SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org';
// The checks that depend on how the app finds the site run on both kinds of page.
const KINDS_OF_PAGE = [
    { title: 'on a page without the page object', pageObject: false, foundFrom: 'page address' },
    { title: 'on a page with the page object', pageObject: true, foundFrom: 'page object' }
];

// Returns how many requests the stand-in answered for one address after /_api/, such as web/currentuser.
function countOf(standIn, apiPath) {
    return standIn.requests.filter(function (request) {
        return request.path.toLowerCase() === ('/sites/example-site/_api/' + apiPath).toLowerCase();
    }).length;
}

// Answers one file of the site with another answer, such as a page in place of a script.
async function answerFileWith(page, fileName, answer) {
    await page.route(TENANT_ORIGIN + '/**/' + fileName + '*', function (route) { return route.fulfill(answer); });
}

const SIGN_IN_PAGE = {
    status: 200,
    contentType: 'text/html; charset=utf-8',
    headers: { 'X-Content-Type-Options': 'nosniff' },
    body: '<!DOCTYPE html><html lang="en"><head><title>Sign in</title></head><body><p>Sign in to your account</p></body></html>'
};
const NOT_FOUND_PAGE = {
    status: 404,
    contentType: 'text/html; charset=utf-8',
    body: '<!DOCTYPE html><html lang="en"><head><title>Not found</title></head><body><p>404 FILE NOT FOUND</p></body></html>'
};

test.describe('The app starts', function () {
    for (const kind of KINDS_OF_PAGE) {
        test('shows its name, its version, its build code, and who is signed in, with nothing blocked, ' + kind.title, async function ({ page }) {
            const problems = watchConsole(page);
            await openLocalSite(page, { pageObject: kind.pageObject });

            await appHasStarted(page);
            const version = versionInSource();
            const buildCode = buildCodeInDist();
            expect(version).not.toBe('');
            expect(buildCode).toMatch(/^[0-9a-f]{12}$/);
            await expect(page.getByText('Version ' + version + ', build ' + buildCode, { exact: true })).toBeVisible();
            // The shell opened Home, which a later phase builds. The person is not a site owner, so
            // the sidebar has no Settings button.
            await expect(screenTitle(page)).toHaveText('Home');
            await expect(page.getByText('This screen is not built yet. It is planned for phase 2.', { exact: true })).toBeVisible();
            await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0);

            // The picture loaded from SharePoint's own picture page. Its alt text is empty, because
            // the person's name is in the text next to it.
            const picture = page.locator('#trackmaster-app img');
            await expect(picture).toHaveCount(1);
            await expect(picture).toHaveAttribute('src', PICTURE_ADDRESS);
            await expect(picture).toHaveAttribute('alt', '');
            expect(await picture.evaluate(function (image) { return image.complete && image.naturalWidth > 0; })).toBe(true);

            // The same two values are on the TrackMaster object, where a screen can read them.
            expect(await page.evaluate(function () { return [window.TrackMaster.version, window.TrackMaster.build]; }))
                .toEqual([version, buildCode]);
            // The page has the page object only when the check asked for it, and the library says
            // where it found the site.
            const found = await page.evaluate(function () {
                return { hasPageObject: typeof window._spPageContextInfo === 'object', from: window.SPDev.site().foundFrom };
            });
            expect(found).toEqual({ hasPageObject: kind.pageObject, from: kind.foundFrom });
            // The two lines that show while the app starts are gone, and the page's policy blocked nothing.
            await expect(page.getByText('TrackMaster is loading.')).toHaveCount(0);
            await expect(page.getByText('TrackMaster is finding out who is signed in.')).toHaveCount(0);
            expect(problems).toEqual([]);
        });
    }

    test('says that it is finding out who is signed in while SharePoint has not answered yet', async function ({ page }) {
        await openLocalSite(page, { open: false });
        // The answer about the signed-in person arrives late.
        await page.route(TENANT_ORIGIN + '/**/_api/web/currentuser*', async function (route) {
            await new Promise(function (resolve) { setTimeout(resolve, 800); });
            await route.fallback();
        });
        await page.goto(PAGE_URL);
        await expect(page.getByRole('status')).toHaveText('TrackMaster is finding out who is signed in.');
        await appHasStarted(page);
        await expect(page.getByRole('status')).toHaveCount(0);
    });

    test('loads spdev.js once, before the app starts, with the build code in its address', async function ({ page }) {
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });
        await openLocalSite(page);
        await appHasStarted(page);

        const buildCode = buildCodeInDist();
        const libraryAddress = SITE_URL + '/SiteAssets/scripts/spdev.js?v=' + buildCode;
        expect(requested.filter(function (address) { return address.indexOf('/spdev.js') !== -1; })).toEqual([libraryAddress]);
        // The library arrived before the app sent its first request to SharePoint.
        const firstToSharePoint = requested.findIndex(function (address) { return address.indexOf('/_api/') !== -1; });
        expect(firstToSharePoint).toBeGreaterThan(requested.indexOf(libraryAddress));
        // The page has the library after Preact, and the library says its version.
        const loaded = await page.evaluate(function () {
            const scripts = Array.from(document.querySelectorAll('script[src]')).map(function (script) {
                return script.src.split('/').pop().split('?')[0];
            });
            return { scripts: scripts, version: window.SPDev.version };
        });
        expect(loaded.scripts).toEqual(['preact.min.js', 'spdev.js', 'trackmaster.js']);
        expect(libraryVersion()).not.toBe('');
        expect(loaded.version).toBe(libraryVersion());
    });

    test('adds the build code to the address of each file it loads, and not to its own', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const buildCode = buildCodeInDist();
        const addresses = await page.evaluate(function () {
            return {
                styles: Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(function (link) { return link.href; }),
                scripts: Array.from(document.querySelectorAll('script[src]')).map(function (script) { return script.src; })
            };
        });
        expect(addresses.styles).toContain(TENANT_ORIGIN + '/sites/example-site/SiteAssets/styles/trackmaster.css?v=' + buildCode);
        expect(addresses.scripts).toContain(TENANT_ORIGIN + '/sites/example-site/SiteAssets/scripts/preact.min.js?v=' + buildCode);
        expect(addresses.scripts).toContain(TENANT_ORIGIN + '/sites/example-site/SiteAssets/scripts/spdev.js?v=' + buildCode);
        // The web part adds its own ?pnp= to the entry point, and the app adds nothing to it.
        const entryPoints = addresses.scripts.filter(function (address) { return address.indexOf('/trackmaster.js') !== -1; });
        expect(entryPoints).toHaveLength(1);
        expect(entryPoints[0]).toMatch(/\/SiteAssets\/scripts\/trackmaster\.js\?pnp=\d+$/);
    });

    test('starts once when the web part runs the file twice', async function ({ page }) {
        const problems = watchConsole(page);
        const standIn = await openLocalSite(page, { runTwice: true });
        await appHasStarted(page);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(screenTitle(page)).toHaveText('Home');
        expect(await page.locator('script[src*="trackmaster.js"]').count()).toBe(2);
        expect(await page.locator('script[src*="preact.min.js"]').count()).toBe(1);
        expect(await page.locator('script[src*="spdev.js"]').count()).toBe(1);
        expect(await page.locator('link[href*="trackmaster.css"]').count()).toBe(1);
        // The app asked SharePoint once who is signed in.
        expect(countOf(standIn, 'web/currentuser')).toBe(1);
        // The second copy of the file left the first TrackMaster object as it was, with its parts.
        const kept = await page.evaluate(function () {
            return window.TrackMaster.loadFile('preact.min.js').then(function () {
                return [typeof window.TrackMaster.core.text, typeof window.TrackMaster.data.rows, typeof window.TrackMaster.ui.App];
            });
        });
        expect(kept).toEqual(['function', 'function', 'function']);
        expect(await page.locator('script[src*="preact.min.js"]').count()).toBe(1);
        expect(problems).toEqual([]);
    });

    test('starts again in a new div when the web part writes its markup again', async function ({ page }) {
        const problems = watchConsole(page);
        const standIn = await openLocalSite(page);
        await appHasStarted(page);

        // The web part sets its markup again, which makes a new, empty div, and then loads the
        // file again with a new number in its address.
        await page.evaluate(function () {
            const holder = document.querySelector('[data-pretend="modern-script-editor"]');
            const address = holder.querySelector('script').src.replace(/pnp=\d+/, 'pnp=1765459299999');
            while (holder.firstChild) { holder.removeChild(holder.firstChild); }
            const div = document.createElement('div');
            div.id = 'trackmaster-app';
            holder.appendChild(div);
            const script = document.createElement('script');
            script.src = address;
            holder.appendChild(script);
        });

        await expect(page.locator('#trackmaster-app').getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        // The new div shows the signed-in person, and the app did not ask SharePoint for them again.
        await expect(page.locator('#trackmaster-app .tm-person-name')).toHaveText('Pat Example');
        expect(countOf(standIn, 'web/currentuser')).toBe(1);
        expect(countOf(standIn, 'contextinfo')).toBe(1);
        expect(await page.locator('script[src*="preact.min.js"]').count()).toBe(1);
        expect(await page.locator('script[src*="spdev.js"]').count()).toBe(1);
        expect(await page.locator('link[href*="trackmaster.css"]').count()).toBe(1);
        expect(problems).toEqual([]);
    });

    test('shows in the new div when the web part writes its markup again before the style sheet has loaded', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page, { open: false });
        // The style sheet arrives late, so the first start is still waiting when the div is replaced.
        await page.route(TENANT_ORIGIN + '/**/trackmaster.css*', async function (route) {
            await new Promise(function (resolve) { setTimeout(resolve, 600); });
            await route.fallback();
        });
        const styleSheetArrived = page.waitForResponse(function (response) {
            return response.url().indexOf('/trackmaster.css') !== -1;
        });
        // The page counts as open before the style sheet has loaded, so the check can act while the app still waits.
        await page.goto(PAGE_URL, { waitUntil: 'commit' });
        await page.locator('link[href*="trackmaster.css"]').waitFor({ state: 'attached' });

        const startedBefore = await page.evaluate(function () {
            const holder = document.querySelector('[data-pretend="modern-script-editor"]');
            const address = holder.querySelector('script').src.replace(/pnp=\d+/, 'pnp=1765459299999');
            const headings = document.querySelectorAll('#trackmaster-app h1').length;
            while (holder.firstChild) { holder.removeChild(holder.firstChild); }
            const div = document.createElement('div');
            div.id = 'trackmaster-app';
            holder.appendChild(div);
            const script = document.createElement('script');
            script.src = address;
            holder.appendChild(script);
            return headings;
        });
        // The app had not shown yet when the div was replaced, so the first start was still waiting.
        expect(startedBefore).toBe(0);

        // The first start finishes when the style sheet arrives. It must leave the new div alone.
        await styleSheetArrived;
        await page.evaluate(function () { return new Promise(function (resolve) { setTimeout(resolve, 100); }); });
        await expect(page.locator('#trackmaster-app').getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await appHasStarted(page);
        expect(await page.locator('link[href*="trackmaster.css"]').count()).toBe(1);
        expect(problems).toEqual([]);
    });

    test('runs on a page whose policy blocks a script written into the page', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page);
        await appHasStarted(page);
        expect(problems).toEqual([]);

        // This shows that the policy is in force, so "nothing blocked" above means something.
        const ran = await page.evaluate(function () {
            const script = document.createElement('script');
            script.textContent = 'window.inlineRan = true;';
            document.head.appendChild(script);
            return window.inlineRan === true;
        });
        expect(ran).toBe(false);
        expect(problems.join(' ')).toContain('Content Security Policy');
    });

    test('works on a page that has a module loader', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page, { moduleLoader: true });
        await appHasStarted(page);
        expect(problems).toEqual([]);
    });
});

test.describe('A file that does not load', function () {
    const cases = [
        { title: 'a missing script', file: 'preact.min.js', folder: 'scripts', answer: NOT_FOUND_PAGE },
        { title: 'a sign-in page in place of a script', file: 'preact.min.js', folder: 'scripts', answer: SIGN_IN_PAGE },
        { title: 'a missing shared SharePoint library', file: 'spdev.js', folder: 'scripts', answer: NOT_FOUND_PAGE },
        { title: 'a sign-in page in place of the shared SharePoint library', file: 'spdev.js', folder: 'scripts', answer: SIGN_IN_PAGE },
        { title: 'a missing style sheet', file: 'trackmaster.css', folder: 'styles', answer: NOT_FOUND_PAGE }
    ];
    for (const item of cases) {
        test('says which file and folder, and what to do next: ' + item.title, async function ({ page }) {
            const standIn = await openLocalSite(page, { open: false });
            await answerFileWith(page, item.file, item.answer);
            await page.goto(PAGE_URL);

            const alert = page.getByRole('alert');
            await expect(alert).toHaveText('TrackMaster could not load ' + item.file + ' from the ' + item.folder +
                ' folder of this site\'s Site Assets library. The file may be missing, or you may not have ' +
                'permission to read it. Ask a site owner to check both, then reload this page.');
            await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
            // The app did not start, so it sent no request to SharePoint.
            expect(standIn.requests).toEqual([]);

            const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
            expect(scan.violations).toEqual([]);
        });
    }
});

test.describe('TrackMaster.loadFile', function () {
    test('refuses a name that is not in the app\'s table of files, and sends nothing', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });

        for (const name of ['https://example.org/other.js', '../other.js', 'constructor', 'toString', '']) {
            const result = await page.evaluate(function (fileName) {
                return window.TrackMaster.loadFile(fileName).then(
                    function () { return 'loaded'; },
                    function (error) { return error.userMessage; });
            }, name);
            expect(result).toBe('TrackMaster does not have the file this screen asked for. Reload this page. ' +
                'If this message shows again, contact your administrator.');
        }
        expect(requested).toEqual([]);
    });

    test('loads SheetJS and Tabulator once each, on a page that has a module loader', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page, { moduleLoader: true });
        await appHasStarted(page);

        const result = await page.evaluate(async function () {
            // Both are asked for at the same time, and each one twice, as two screens could do.
            const loaded = await Promise.all([
                window.TrackMaster.loadFile('xlsx.full.min.js'),
                window.TrackMaster.loadFile('tabulator.min.js'),
                window.TrackMaster.loadFile('xlsx.full.min.js'),
                window.TrackMaster.loadFile('tabulator.min.js')
            ]);
            const sheet = loaded[0].utils.aoa_to_sheet([['Name'], ['Pat Example']]);
            return {
                sheetJsVersion: loaded[0].version,
                cell: sheet.A2.v,
                sameSheetJs: loaded[0] === loaded[2],
                tabulatorIsFunction: typeof loaded[1] === 'function',
                sameTabulator: loaded[1] === loaded[3],
                // The page's module loader is back as it was, and no library registered with it.
                loaderIsBack: !!(window.define && window.define.amd && window.define.amd.pretend === true),
                registeredWithLoader: window.pretendDefineCalls || 0
            };
        });
        expect(result).toEqual({
            sheetJsVersion: '0.20.3',
            cell: 'Pat Example',
            sameSheetJs: true,
            tabulatorIsFunction: true,
            sameTabulator: true,
            loaderIsBack: true,
            registeredWithLoader: 0
        });
        expect(await page.locator('script[src*="xlsx.full.min.js"]').count()).toBe(1);
        expect(await page.locator('script[src*="tabulator.min.js"]').count()).toBe(1);
        expect(await page.locator('link[href*="tabulator_simple.min.css"]').count()).toBe(1);
        expect(problems).toEqual([]);
    });

    test('asks for a style sheet again after it did not load', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await answerFileWith(page, 'tabulator_simple.min.css', NOT_FOUND_PAGE);
        const first = await page.evaluate(function () {
            return window.TrackMaster.loadFile('tabulator.min.js').then(
                function () { return 'loaded'; },
                function (error) { return error.userMessage; });
        });
        expect(first).toContain('TrackMaster could not load tabulator_simple.min.css from the styles folder');
        expect(await page.locator('link[href*="tabulator_simple.min.css"]').count()).toBe(0);

        await page.unroute(TENANT_ORIGIN + '/**/tabulator_simple.min.css*');
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });
        const second = await page.evaluate(function () {
            return window.TrackMaster.loadFile('tabulator.min.js').then(function (library) { return typeof library; });
        });
        expect(second).toBe('function');
        expect(requested.filter(function (address) { return address.indexOf('tabulator_simple.min.css') !== -1; })).toHaveLength(1);
        expect(await page.locator('link[href*="tabulator_simple.min.css"]').count()).toBe(1);
    });

    test('keeps the next library waiting while a library whose style sheet failed still loads', async function ({ page }) {
        await openLocalSite(page, { moduleLoader: true });
        await appHasStarted(page);
        await answerFileWith(page, 'tabulator_simple.min.css', NOT_FOUND_PAGE);
        // Tabulator's script arrives late, after its style sheet has already failed.
        await page.route(TENANT_ORIGIN + '/**/tabulator.min.js*', async function (route) {
            await new Promise(function (resolve) { setTimeout(resolve, 400); });
            await route.fallback();
        });

        const result = await page.evaluate(async function () {
            const settled = await Promise.allSettled([
                window.TrackMaster.loadFile('tabulator.min.js'),
                window.TrackMaster.loadFile('xlsx.full.min.js')
            ]);
            return {
                tabulator: settled[0].status,
                sheetJs: settled[1].status === 'fulfilled' ? settled[1].value.version : settled[1].reason.userMessage,
                loaderIsBack: !!(window.define && window.define.amd && window.define.amd.pretend === true),
                registeredWithLoader: window.pretendDefineCalls || 0
            };
        });
        expect(result).toEqual({ tabulator: 'rejected', sheetJs: '0.20.3', loaderIsBack: true, registeredWithLoader: 0 });
    });

    test('tries a file again after it did not load', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await answerFileWith(page, 'xlsx.full.min.js', NOT_FOUND_PAGE);
        const first = await page.evaluate(function () {
            return window.TrackMaster.loadFile('xlsx.full.min.js').then(
                function () { return 'loaded'; },
                function (error) { return error.userMessage; });
        });
        expect(first).toContain('TrackMaster could not load xlsx.full.min.js from the scripts folder');

        await page.unroute(TENANT_ORIGIN + '/**/xlsx.full.min.js*');
        const second = await page.evaluate(function () {
            return window.TrackMaster.loadFile('xlsx.full.min.js').then(function (library) { return typeof library.read; });
        });
        expect(second).toBe('function');
    });
});

test.describe('Values are text', function () {
    test('a value that looks like markup shows as those characters', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page);
        await appHasStarted(page);

        const shown = await page.evaluate(function () {
            const value = '<img src=x onerror="window.markupRan = true">O\'Brien & Sons';
            const holder = document.createElement('div');
            document.getElementById('trackmaster-app').appendChild(holder);
            window.preact.render(window.preact.h('p', { id: 'tm-probe' }, window.TrackMaster.core.text(value)), holder);
            const probe = document.getElementById('tm-probe');
            return { text: probe.textContent, elements: probe.children.length, ran: window.markupRan === true };
        });
        expect(shown).toEqual({
            text: '<img src=x onerror="window.markupRan = true">O\'Brien & Sons',
            elements: 0,
            ran: false
        });
        expect(problems).toEqual([]);
    });

    test('TrackMaster.core.text gives text for every kind of value, and never an object', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const results = await page.evaluate(function () {
            const text = window.TrackMaster.core.text;
            return [
                text(null), text(undefined), text(''), text('Pat Example'), text(0), text(42.5), text(NaN),
                text(true), text(['a', 3, null, 'b']), text(new Date(Date.UTC(2026, 11, 11, 15, 30))),
                text(new Date('not a date')), text({ type: 'img', props: { src: 'x' } }), text(function () {}),
                // A list that holds itself, a list inside many lists, and an object that only looks like a date.
                (function () { const list = ['a']; list.push(list); return text(list); })(),
                text([[[[[['deep']]]]]]), text([[[[['five']]]]]), text(Object.create(Date.prototype))
            ];
        });
        expect(results).toEqual([
            '', '', '', 'Pat Example', '0', '42.5', '',
            'true', 'a, 3, , b', '2026-12-11T15:30:00.000Z',
            '', '', '',
            'a, a, a, a, a, ', '', 'five', ''
        ]);
        results.forEach(function (result) { expect(typeof result).toBe('string'); });
    });
});

test.describe('Accessibility of the first screen', function () {
    test('passes the automated scan', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
        expect(scan.violations).toEqual([]);
        // The picture adds nothing for a screen reader, because the name is in the text next to it.
        await expect(page.getByRole('img')).toHaveCount(0);
        // The app is a named region inside the page's own main region, and adds no second one.
        await expect(page.getByRole('region', { name: 'TrackMaster' })).toBeVisible();
        await expect(page.getByRole('main')).toHaveCount(1);
    });

    test('passes the automated scan when it shows that the app could not start', async function ({ page }) {
        const standIn = createStandIn();
        standIn.signOut('401');
        await openLocalSite(page, { standIn: standIn });
        const alert = page.getByRole('alert');
        await expect(alert).toHaveText('Error: TrackMaster could not find out who is signed in. SharePoint did not accept ' +
            'your sign-in (HTTP 401). Sign in to SharePoint again, then reload this page.');
        // The name and the version stay, and the shell does not show.
        await expect(page.getByRole('heading', { level: 1, name: 'TrackMaster' })).toBeVisible();
        await expect(page.locator('#trackmaster-app .tm-shell')).toHaveCount(0);
        await expect(page.getByRole('navigation', { name: 'TrackMaster screens' })).toHaveCount(0);
        const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
        expect(scan.violations).toEqual([]);
    });

    // The longest name the stand-in's person gets here has no space and no hyphen in it, so a
    // browser can wrap it only inside the word, which it does only when the style sheet says so.
    const LONG_NAME = 'Patexamplewithaverylongfamilynamethathasnospaceandnohypheninitatallanywhere';

    for (const width of [320, 640, 1024]) {
        test('needs no sideways scrolling in a window ' + width + ' pixels wide', async function ({ page }) {
            await page.setViewportSize({ width: width, height: 800 });
            await openLocalSite(page);
            await appHasStarted(page);
            const sizes = await pageWidths(page);
            expect(sizes.content).toBeLessThanOrEqual(sizes.window);
        });
    }

    test('needs no sideways scrolling in a window 320 pixels wide when the name is long or the app could not start', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 800 });
        const standIn = createStandIn({ person: { Title: LONG_NAME } });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page, LONG_NAME);
        const withLongName = await pageWidths(page);
        expect(withLongName.content).toBeLessThanOrEqual(withLongName.window);

        standIn.signOut('401');
        await page.reload();
        await expect(page.getByRole('alert')).toBeVisible();
        const withMessage = await pageWidths(page);
        expect(withMessage.content).toBeLessThanOrEqual(withMessage.window);
    });

    test('needs no sideways scrolling at 200% text size', async function ({ page }) {
        await page.setViewportSize({ width: 640, height: 800 });
        await openLocalSite(page);
        await appHasStarted(page);
        const sizes = await page.evaluate(function () {
            const picture = document.querySelector('#trackmaster-app .tm-person-picture');
            const before = parseFloat(getComputedStyle(document.querySelector('#trackmaster-app h1')).fontSize);
            const pictureBefore = picture.getBoundingClientRect().width;
            document.documentElement.style.fontSize = '200%';
            const after = parseFloat(getComputedStyle(document.querySelector('#trackmaster-app h1')).fontSize);
            return {
                grew: after / before,
                pictureGrew: picture.getBoundingClientRect().width / pictureBefore,
                content: document.documentElement.scrollWidth,
                window: document.documentElement.clientWidth
            };
        });
        // The app's sizes follow the text size a person set, so the heading and the picture are twice as large.
        expect(sizes.grew).toBeCloseTo(2, 1);
        expect(sizes.pictureGrew).toBeCloseTo(2, 1);
        expect(sizes.content).toBeLessThanOrEqual(sizes.window);
    });
});
