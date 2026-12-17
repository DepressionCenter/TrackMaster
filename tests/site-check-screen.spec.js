/*
This file is part of TrackMaster
tests/site-check-screen.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: Checks, in a browser, of the Site check screen and of what the app does with Microsoft Graph
         while it starts: the box for a colleague, the results, the keyboard, what leaves the page,
         the picture at the top when SharePoint gives none, a page that reloads when it is asked
         for a token, narrow windows, large text, and accessibility.
Notes: See README file for documentation and full license information.
       tests/site-check.spec.js checks the work behind the screen. Every name and address here is
       made up. Playwright answers the requests to Microsoft Graph, so nothing is sent there.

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
const { createStandIn } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { openLocalSite, SITE_URL, TENANT_ORIGIN } = require('./local-site');
const { WCAG_TAGS, appHasStarted, screenTitle, sidebar, pageWidths, watchConsole, everyConsoleLine, appLines, callApp } = require('./page-tools');
const { finishedSite, changesSent } = require('./setup-tools');
const { PROFILE, graphOptions } = require('./site-check-tools');

// ### Load Configuration ###

const SCREEN = '#tm/settings/site-check';
const GRAPH = 'https://graph.microsoft.com/';
const PICTURE = '#trackmaster-app .tm-person-picture';

// ### Small Functions ###

// A made-up site with every list, for a site owner, on which everything works unless graph says otherwise.
function workingSite(graph, more) { return finishedSite(Object.assign({ graph: graphOptions(graph), profiles: [PROFILE] }, more || {})); }

async function openSiteCheck(page, standIn) {
    await openLocalSite(page, { standIn: standIn, hash: SCREEN });
    await appHasStarted(page);
    await expect(screenTitle(page)).toHaveText('Site check');
}

function button(page) { return page.locator('#trackmaster-app').getByRole('button', { name: 'Check', exact: true }); }
function box(page) { return page.getByRole('textbox', { name: 'Email address of a colleague (optional)' }); }
function heading(page, name) { return page.locator('#trackmaster-app').getByRole('heading', { name: name, exact: true }); }
function rowOf(page, name) { return page.locator('#trackmaster-app .tm-check-item').filter({ has: page.getByRole('heading', { name: name, exact: true, level: 3 }) }); }

async function check(page) {
    await button(page).click();
    await expect(heading(page, 'Result of the check')).toBeVisible({ timeout: 30000 });
}

async function expectScanPasses(page) {
    const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
    expect(scan.violations).toEqual([]);
}

// The addresses of the requests that the page sent to one host.
function watchRequests(page, start) {
    const sent = [];
    page.on('request', function (request) { if (request.url().indexOf(start) === 0) { sent.push(request); } });
    return sent;
}

// Makes SharePoint's own picture page give no picture for the signed-in person.
function withoutPicture(graph) { return createStandIn({ pictureFound: false, graph: graphOptions(graph) }); }

// ### The Screen ###

test.describe('Site check', function () {
    test('names the site, says that it only reads, and asks nothing until a person selects Check', async function ({ page }) {
        const problems = watchConsole(page);
        const sent = watchRequests(page, GRAPH);
        const standIn = await workingSite();
        await openSiteCheck(page, standIn);
        await expect(page.getByText(SITE_URL, { exact: true })).toBeVisible();
        await expect(page.getByText('Site check only reads. It changes nothing.')).toBeVisible();
        await expect(box(page)).toHaveValue('');
        await expect(button(page)).toBeEnabled();
        expect(standIn.requests.filter(function (request) { return /\/lists$|\/site$|PeopleManager/i.test(request.path); })).toEqual([]);
        expect(sent).toEqual([]);
        expect(problems).toEqual([]);
    });

    test('shows each thing with its result, changes nothing, and moves the focus to the result', async function ({ page }) {
        const problems = watchConsole(page);
        const standIn = await workingSite();
        await openSiteCheck(page, standIn);
        await check(page);
        await expect(heading(page, 'Result of the check')).toBeFocused();
        await expect(page.getByText('TrackMaster found no problem.')).toBeVisible();
        const list = page.locator('#trackmaster-app .tm-check-list');
        expect(await list.getByRole('heading', { level: 3 }).allTextContents()).toEqual(['TrackMaster\'s lists and document library', 'A person\'s details from the directory',
            'A token for Microsoft Graph', 'The permissions on the token', 'The Microsoft 365 group of this site', 'The group calendar', 'Your own Outlook calendar',
            'Your picture from Microsoft Graph']);
        expect(await list.locator('.tm-check-name p').allTextContents()).toEqual(['Works', 'Not checked', 'Works', 'Works', 'Works', 'Works', 'Works', 'Works']
            .map(function (words) { return 'Result: ' + words; }));
        await expect(rowOf(page, 'The group calendar')).toContainText('It has 2 events in the next 30 days.');
        await expect(rowOf(page, 'The permissions on the token')).toContainText('Group.Read.All, for the group calendar');
        await expect(page.locator('#trackmaster-app')).not.toContainText('A made-up subject');
        expect(changesSent(standIn)).toEqual([]);
        expect(problems).toEqual([]);
    });

    test('shows the details of a colleague, and forgets them when another screen opens', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openSiteCheck(page, await workingSite());
        await box(page).fill('  sam.sample@example.org ');
        // Enter in the box starts the check, and the page stays open.
        await box(page).press('Enter');
        await expect(heading(page, 'Result of the check')).toBeVisible();
        const row = rowOf(page, 'A person\'s details from the directory');
        expect(await row.locator('dt').allTextContents()).toEqual(['Name', 'Job title', 'Department', 'Phone', 'Email', 'Picture']);
        expect((await row.locator('dd').allTextContents()).slice(0, 5)).toEqual(['Sam Sample', 'Research Coordinator', 'Example Department', '734-555-0100', 'sam.sample@example.org']);
        await expect(row.getByRole('img', { name: 'Picture of Sam Sample' })).toHaveAttribute('src', SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=sam.sample%40example.org');
        // Only the details that the row names leave SharePoint's answer.
        await expect(page.locator('#trackmaster-app')).not.toContainText('Words that no row shows');
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        await expect(screenTitle(page)).toHaveText('Home');
        await page.goBack();
        await expect(screenTitle(page)).toHaveText('Site check');
        await expect(box(page)).toHaveValue('');
        await expect(page.locator('#trackmaster-app .tm-check-list')).toHaveCount(0);
        expect(lines).toEqual([]);
        // Nothing about the colleague is in the browser's storage.
        const stored = await page.evaluate(async function () {
            const names = (await window.indexedDB.databases()).map(function (one) { return one.name; });
            return JSON.stringify([names, Object.assign({}, window.sessionStorage), Object.assign({}, window.localStorage)]);
        });
        expect(stored).not.toMatch(/sam/i);
    });

    test('a detail with markup in it shows as those characters, and a missing one says so', async function ({ page }) {
        const markup = '<img src=x onerror=alert(1)>';
        const person = Object.assign({}, PROFILE, { DisplayName: markup, Title: null, PictureUrl: null, UserProfileProperties: [] });
        await openSiteCheck(page, await workingSite({}, { profiles: [person] }));
        await box(page).fill(PROFILE.Email);
        await check(page);
        const row = rowOf(page, 'A person\'s details from the directory');
        expect(await row.locator('dd').allTextContents()).toEqual([markup, 'Not in the directory', 'Not in the directory', 'Not in the directory', PROFILE.Email, 'None']);
        await expect(row.locator('img')).toHaveCount(0);
    });

    test('a picture of a colleague that does not load is replaced with words', async function ({ page }) {
        await openSiteCheck(page, await workingSite());
        await page.route(TENANT_ORIGIN + '/**/userphoto.aspx?*sam.sample*', function (route) { return route.fulfill({ status: 404, body: '' }); });
        await box(page).fill(PROFILE.Email);
        await check(page);
        await expect(rowOf(page, 'A person\'s details from the directory')).toContainText('The directory has one, and SharePoint did not show it.');
    });

    test('a text that is not an email address is refused next to the box, and nothing is sent', async function ({ page }) {
        const standIn = await workingSite();
        await openSiteCheck(page, standIn);
        const before = standIn.requests.length;
        for (const wrong of ['sam', 'sam@example', 'sam@example.org, pat@example.org', 'i:0#.f|membership|sam@example.org']) {
            await box(page).fill(wrong);
            await button(page).click();
            await expect(box(page)).toBeFocused();
            await expect(box(page)).toHaveAttribute('aria-invalid', 'true');
            await expect(box(page)).toHaveAccessibleDescription(/This is not an email address\. Type one address, such as pat@example\.org, or leave the box empty\./);
        }
        expect(standIn.requests.length).toBe(before);
        await box(page).fill('');
        await check(page);
        await expect(box(page)).not.toHaveAttribute('aria-invalid');
    });

    test('says how many things do not work, what to do, and what TrackMaster does without them', async function ({ page }) {
        const standIn = await workingSite({ isInGroup: false });
        await openSiteCheck(page, standIn);
        await check(page);
        await expect(page.getByText('1 thing does not work. The list says what to do.')).toBeVisible();
        const row = rowOf(page, 'The group calendar');
        await expect(row).toContainText('Does not work');
        await expect(row).toContainText('Ask an owner of the group to add you');
        await expect(row).toContainText('Without it, the calendar shows only the events of this site\'s own list.');
        await expect(row).toContainText('. Microsoft Graph\'s own text: Access is denied for the account');
        standIn.removeList('/Lists/tmTodos');
        standIn.settings.graph.permissions = [];
        standIn.settings.graph.isInGroup = true;
        // The page keeps its token, so the check is done again after a reload, as a person does.
        await page.reload();
        await appHasStarted(page);
        await check(page);
        await expect(page.getByText('5 things do not work. The list says what to do.')).toBeVisible();
        await rowOf(page, 'TrackMaster\'s lists and document library').getByRole('link', { name: 'Open List setup' }).click();
        await expect(screenTitle(page)).toHaveText('List setup');
    });

    test('cannot be started twice, and a person can check again', async function ({ page }) {
        const standIn = await workingSite();
        await openSiteCheck(page, standIn);
        let letGo;
        const held = new Promise(function (resolve) { letGo = resolve; });
        await page.route(TENANT_ORIGIN + '/**/_api/site?*', async function (route) { await held; return route.fallback(); });
        await button(page).click();
        await expect(heading(page, 'Checking this site')).toBeFocused();
        await expect(button(page)).toBeDisabled();
        await expect(box(page)).toBeDisabled();
        letGo();
        await expect(heading(page, 'Result of the check')).toBeFocused();
        standIn.removeList('/Lists/tmTodos');
        await check(page);
        await expect(rowOf(page, 'TrackMaster\'s lists and document library')).toContainText('This site is missing 1 list.');
    });

    test('a check that ends after the person left the screen changes nothing', async function ({ page }) {
        const problems = watchConsole(page);
        await openSiteCheck(page, await workingSite());
        let letGo;
        const held = new Promise(function (resolve) { letGo = resolve; });
        await page.route(TENANT_ORIGIN + '/**/_api/site?*', async function (route) { await held; return route.fallback(); });
        await button(page).click();
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        letGo();
        await expect(screenTitle(page)).toHaveText('Home');
        await page.evaluate(function () { return new Promise(function (resolve) { setTimeout(resolve, 300); }); });
        await expect(screenTitle(page)).toHaveText('Home');
        expect(problems).toEqual([]);
    });

    test('a person who is not a site owner cannot open it', async function ({ page }) {
        await openLocalSite(page, { hash: SCREEN });
        await appHasStarted(page);
        await expect(page.getByText('Only site owners can open this screen.')).toBeVisible();
        await expect(button(page)).toHaveCount(0);
    });

    test('passes the accessibility scan before a check, with an error, and with every kind of row', async function ({ page }) {
        await openSiteCheck(page, await workingSite({ permissions: ['Calendars.Read'], hasPicture: false }));
        await expectScanPasses(page);
        await box(page).fill('sam');
        await button(page).click();
        await expectScanPasses(page);
        await box(page).fill(PROFILE.Email);
        await check(page);
        await expectScanPasses(page);
    });

    for (const size of ['smallest', 'medium', 'largest']) {
        test('needs no sideways scrolling of the page in a window of 320 pixels, with the text size ' + size, async function ({ page }) {
            await openSiteCheck(page, await workingSite({ isInGroup: false }));
            if (size !== 'medium') { expect((await callApp(page, 'core.profile.set', ['text-size', size])).ok).toBe(true); }
            await page.setViewportSize({ width: 320, height: 640 });
            await page.reload();
            await appHasStarted(page);
            await box(page).fill(PROFILE.Email);
            await check(page);
            const widths = await pageWidths(page);
            expect(widths.content).toBeLessThanOrEqual(widths.window);
            // Every part of the results is inside the window, so nobody scrolls sideways to read a sentence.
            // A long address moves inside its box, as in every text box.
            const outside = await page.locator('#trackmaster-app .tm-setup *:not(input)').evaluateAll(function (parts) {
                return parts.filter(function (one) {
                    const box = one.getBoundingClientRect();
                    return !one.closest('.tm-vh') && box.width > 0 && (box.right > document.documentElement.clientWidth || one.scrollWidth > one.clientWidth + 1 && one.clientWidth > 0);
                }).map(function (one) { return one.className || one.tagName; });
            });
            expect(outside).toEqual([]);
        });
    }
});

// ### What Leaves the Page ###

test.describe('Microsoft Graph', function () {
    test('gets the token and no cookie, only with reads, and SharePoint never gets the token', async function ({ page }) {
        const toGraph = watchRequests(page, GRAPH);
        const toSharePoint = watchRequests(page, TENANT_ORIGIN);
        const standIn = await workingSite();
        await openSiteCheck(page, standIn);
        await check(page);
        expect(toGraph.length).toBeGreaterThan(2);
        for (const request of toGraph) {
            const headers = await request.allHeaders();
            expect(request.method()).toBe('GET');
            expect(headers.authorization).toBe('Bearer ' + standIn.graphToken());
            expect(headers.cookie).toBeUndefined();
        }
        for (const request of toSharePoint) { expect((await request.allHeaders()).authorization).toBeUndefined(); }
    });

    test('is never asked while SharePoint gives the picture', async function ({ page }) {
        const sent = watchRequests(page, GRAPH);
        await openLocalSite(page, { standIn: createStandIn({ graph: graphOptions() }) });
        await appHasStarted(page);
        await expect(page.locator(PICTURE)).toHaveAttribute('src', /userphoto\.aspx/);
        expect(sent).toEqual([]);
    });

    test('gives the picture at the top when SharePoint\'s picture does not load', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openLocalSite(page, { standIn: withoutPicture() });
        await expect(page.locator(PICTURE)).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
        expect(await page.locator(PICTURE).evaluate(function (image) { return image.complete && image.naturalWidth > 0; })).toBe(true);
        await expect(page.locator(PICTURE)).toHaveAttribute('alt', '');
        expect(appLines(lines)).toEqual([]);
        expect(await page.evaluate(function () { return Object.keys(window.sessionStorage).length; })).toBe(0);
    });

    for (const one of [{ name: 'the person has none there either', graph: { hasPicture: false }, lines: 0 }, { name: 'the token does not allow it', graph: { permissions: [] }, lines: 1 },
        { name: 'the page gets no token', graph: { pageToken: 'refused' }, lines: 1 }]) {
        test('the name shows alone when ' + one.name, async function ({ page }) {
            const lines = everyConsoleLine(page);
            const asked = page.waitForRequest(one.graph.pageToken ? /SP\.OAuth\.Token/ : GRAPH + '**');
            await openLocalSite(page, { standIn: withoutPicture(one.graph) });
            await asked;
            await appHasStarted(page);
            await expect(page.locator('#trackmaster-app img')).toHaveCount(0);
            await expect.poll(function () { return appLines(lines).length; }).toBe(one.lines);
            appLines(lines).forEach(function (line) { expect(line).toMatch(/^TrackMaster: a request to Microsoft Graph failed \((refused|not-available), HTTP 403\)\.$/); });
        });
    }

    test('a page that reloads when it is asked for a token is asked once for the picture, and then left alone', async function ({ page }) {
        let opened = 0;
        page.on('load', function () { opened += 1; });
        await openLocalSite(page, { standIn: withoutPicture({ pageToken: 'reloads' }) });
        await expect.poll(function () { return opened; }).toBe(2);
        await appHasStarted(page);
        await page.evaluate(function () { return new Promise(function (resolve) { setTimeout(resolve, 1000); }); });
        expect(opened).toBe(2);
        await expect(page.locator('#trackmaster-app img')).toHaveCount(0);
    });

    test('Site check stops asking after two reloads, and says why', async function ({ page }) {
        await openSiteCheck(page, await workingSite({ pageToken: 'reloads' }));
        for (let visit = 0; visit < 2; visit++) {
            const reloaded = page.waitForEvent('load');
            await button(page).click();
            await reloaded;
            await appHasStarted(page);
        }
        await check(page);
        const row = rowOf(page, 'A token for Microsoft Graph');
        await expect(row).toContainText('Does not work');
        await expect(row).toContainText('This page was reloaded each time TrackMaster waited for Microsoft Graph, so TrackMaster stopped asking.');
        await expect(row).toContainText('Then open TrackMaster in a new tab.');
        await expect(rowOf(page, 'TrackMaster\'s lists and document library')).toContainText('Works');
    });
});
