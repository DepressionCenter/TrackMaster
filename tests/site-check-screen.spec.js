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
const { openLocalSite, PAGE_URL, SITE_URL, TENANT_ORIGIN } = require('./local-site');
const { WCAG_TAGS, appHasStarted, screenTitle, sidebar, pageWidths, watchConsole, everyConsoleLine, appLines, callApp } = require('./page-tools');
const { finishedSite, changesSent } = require('./setup-tools');
const { PROFILE, graphOptions } = require('./site-check-tools');

// ### Load Configuration ###

const SCREEN = '#tm/settings/site-check';
const GRAPH = 'https://graph.microsoft.com/';
const PICTURE = '#trackmaster-app .tm-person-picture';
const WRONG_ADDRESS = 'This is not an email address. Type one address, such as pat@example.org, or leave the box empty.';
const RELOADED = 'This page was reloaded, or you left it, while TrackMaster waited for Microsoft Graph';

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

// The line that only a screen reader reads, which is on the screen at all times.
function spokenLine(page) { return page.locator('#trackmaster-app p.tm-vh[role="status"]'); }

// Holds SharePoint's answer about the group, so that a check goes on until the function that this
// gives is called.
async function holdCheck(page) {
    let letGo;
    const held = new Promise(function (resolve) { letGo = resolve; });
    await page.route(TENANT_ORIGIN + '/**/_api/site?*', async function (route) { await held; return route.fallback(); });
    return letGo;
}

// Waits long enough for a page to do something that it should not do.
function shortWait(page, milliseconds) {
    return page.evaluate(function (time) { return new Promise(function (resolve) { setTimeout(resolve, time); }); }, milliseconds);
}

// The counts of unfinished visits in the browser's storage for the tab.
function keptCounts(page) {
    return page.evaluate(function () {
        return Object.keys(window.sessionStorage).filter(function (name) { return name.indexOf('trackmaster:graph-unfinished:') === 0; })
            .map(function (name) { return window.sessionStorage.getItem(name); });
    });
}

function countLoads(page) {
    const loads = { count: 0 };
    page.on('load', function () { loads.count += 1; });
    return loads;
}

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
        await expect(page.locator('#trackmaster-app')).not.toContainText(RELOADED);
        expect(standIn.requests.filter(function (request) { return /\/lists$|\/site$|PeopleManager/i.test(request.path); })).toEqual([]);
        expect(sent).toEqual([]);
        expect(problems).toEqual([]);
    });

    test('shows each thing with its result, changes nothing, and moves the focus to the result', async function ({ page }) {
        const problems = watchConsole(page);
        const standIn = await workingSite();
        await openSiteCheck(page, standIn);
        await page.evaluate(function () {
            window.focusedHeadings = [];
            document.addEventListener('focusin', function (event) { if (event.target.tagName === 'H2') { window.focusedHeadings.push(event.target.textContent); } });
        });
        await check(page);
        await expect(heading(page, 'Result of the check')).toBeFocused();
        // The focus moves each time. A heading that only changes its words says nothing to a screen reader.
        expect(await page.evaluate(function () { return window.focusedHeadings; })).toEqual(['Checking this site', 'Result of the check']);
        await expect(spokenLine(page)).toHaveText('');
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
            await expect(box(page)).toHaveAccessibleDescription(new RegExp(WRONG_ADDRESS.replace(/\./g, '\\.')));
            // The focus moved to the box, so a screen reader reads the description.
            await expect(spokenLine(page)).toHaveText('');
        }
        expect(standIn.requests.length).toBe(before);
        await box(page).fill('');
        await check(page);
        await expect(box(page)).not.toHaveAttribute('aria-invalid');
    });

    test('a wrong address is also said when a person presses Enter in the box, each time', async function ({ page }) {
        await openSiteCheck(page, await workingSite());
        await page.evaluate(function () {
            window.said = 0;
            new MutationObserver(function (changes) {
                changes.forEach(function (change) { if (change.addedNodes.length > 0) { window.said += 1; } });
            }).observe(document.querySelector('#trackmaster-app p.tm-vh[role="status"]'), { childList: true, subtree: true, characterData: true });
        });
        await box(page).fill('sam');
        await box(page).press('Enter');
        await expect(spokenLine(page)).toHaveText(WRONG_ADDRESS);
        await box(page).press('Enter');
        await expect.poll(function () { return page.evaluate(function () { return window.said; }); }).toBe(2);
        await expect(box(page)).toBeFocused();
        await box(page).fill(PROFILE.Email);
        await box(page).press('Enter');
        await expect(heading(page, 'Result of the check')).toBeVisible();
        await expect(spokenLine(page)).toHaveText('');
    });

    test('says that the check ended to a person who moved the focus out of the screen', async function ({ page }) {
        await openSiteCheck(page, await workingSite());
        const letGo = await holdCheck(page);
        await button(page).click();
        await expect(heading(page, 'Checking this site')).toBeFocused();
        const home = sidebar(page).getByRole('link', { name: 'Home' });
        await home.focus();
        await expect(spokenLine(page)).toHaveText('');
        letGo();
        await expect(heading(page, 'Result of the check')).toBeVisible();
        await expect(home).toBeFocused();
        await expect(spokenLine(page)).toHaveText('Site check finished. The result is on this screen.');
        await check(page);
        await expect(spokenLine(page)).toHaveText('');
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
        const letGo = await holdCheck(page);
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
        const letGo = await holdCheck(page);
        await button(page).click();
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        letGo();
        await expect(screenTitle(page)).toHaveText('Home');
        await shortWait(page, 300);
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
        expect(await keptCounts(page)).toEqual([]);
    });

    test('a person who leaves the page while the picture loads still gets it on the next visit', async function ({ page }) {
        await openLocalSite(page, { standIn: withoutPicture(), open: false });
        let isHeld = true;
        await page.route(GRAPH + '**/photos/**', function (route) { return isHeld ? undefined : route.fallback(); });
        const asked = page.waitForRequest(GRAPH + '**/photos/**');
        await page.goto(PAGE_URL);
        await asked;
        // Only the wait for a token can reload the page, and that wait is over.
        expect(await keptCounts(page)).toEqual([]);
        isHeld = false;
        await page.reload();
        await expect(page.locator(PICTURE)).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    });

    test('a picture that cannot be drawn is asked for once, and left out', async function ({ page }) {
        const sent = watchRequests(page, GRAPH);
        await openLocalSite(page, { standIn: withoutPicture(), open: false });
        await page.route(GRAPH + '**/photos/**', function (route) {
            return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'image/jpeg' }, body: 'This is not a picture.' });
        });
        await page.goto(PAGE_URL);
        await appHasStarted(page);
        await expect.poll(function () { return sent.length; }).toBe(1);
        await shortWait(page, 1000);
        expect(sent.length).toBe(1);
        await expect(page.locator('#trackmaster-app img')).toHaveCount(0);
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
            appLines(lines).forEach(function (line) {
                expect(line).toMatch(/^TrackMaster: a request to (Microsoft Graph failed \(refused|SharePoint failed \(not-available), HTTP 403\)\.$/);
            });
            // An answer that is a refusal is an answer, so the next visit asks again.
            await expect.poll(function () { return keptCounts(page); }).toEqual([]);
        });
    }

    test('a page that reloads when it is asked for a token is asked once for the picture, and then left alone', async function ({ page }) {
        const loads = countLoads(page);
        await openLocalSite(page, { standIn: withoutPicture({ pageToken: 'reloads' }) });
        await expect.poll(function () { return loads.count; }).toBe(2);
        await appHasStarted(page);
        await shortWait(page, 1000);
        expect(loads.count).toBe(2);
        await expect(page.locator('#trackmaster-app img')).toHaveCount(0);
    });

    test('after those reloads, a new tab asks again', async function ({ page, context }) {
        const standIn = withoutPicture({ pageToken: 'reloads' });
        const loads = countLoads(page);
        await openLocalSite(page, { standIn: standIn });
        await expect.poll(function () { return loads.count; }).toBe(2);
        await appHasStarted(page);
        standIn.settings.graph.pageToken = 'works';
        const second = await context.newPage();
        await openLocalSite(second, { standIn: standIn });
        await expect(second.locator(PICTURE)).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    });

    // A browser can refuse the storage for the tab, or let a page read it and not write to it, such as
    // when it is full. The app could then not notice that the page was reloaded.
    for (const how of ['refuses the storage', 'cannot write to the storage']) {
        test('no picture is asked for when the browser ' + how, async function ({ page }) {
            const loads = countLoads(page);
            await page.addInitScript(function (isRefused) {
                if (isRefused) {
                    Object.defineProperty(window, 'sessionStorage', { get: function () { throw new Error('refused'); } });
                } else {
                    Storage.prototype.setItem = function () { throw new DOMException('The storage is full.', 'QuotaExceededError'); };
                }
            }, how === 'refuses the storage');
            await openLocalSite(page, { standIn: withoutPicture({ pageToken: 'reloads' }) });
            await page.waitForTimeout(2500);
            expect(loads.count).toBe(1);
            await expect(page.locator('#trackmaster-app .tm-person-name')).toBeVisible();
        });
    }

    test('a check that gets an answer starts the count of reloads again', async function ({ page }) {
        await openSiteCheck(page, await workingSite());
        await page.evaluate(function (site) { window.sessionStorage.setItem('trackmaster:graph-unfinished:' + site, '1'); }, SITE_URL);
        await page.reload();
        await appHasStarted(page);
        await page.evaluate(function () {
            const usual = Storage.prototype.setItem;
            window.written = [];
            Storage.prototype.setItem = function (name, value) { window.written.push(value); return usual.call(this, name, value); };
        });
        await check(page);
        expect(new Set(await page.evaluate(function () { return window.written.splice(0); }))).toEqual(new Set(['2', '1']));
        expect(await keptCounts(page)).toEqual([]);
        await check(page);
        expect(new Set(await page.evaluate(function () { return window.written; }))).toEqual(new Set(['1']));
    });

    test('Site check stops asking after two reloads, and says why', async function ({ page }) {
        await openSiteCheck(page, await workingSite({ pageToken: 'reloads' }));
        for (let visit = 0; visit < 2; visit++) {
            const reloaded = page.waitForEvent('load');
            await button(page).click();
            await reloaded;
            await appHasStarted(page);
            // The person sees an empty screen again, so it says why.
            await expect(page.getByText(RELOADED + ', Microsoft\'s service for calendars and pictures. Select Check to try again. ' +
                'If the page is reloaded each time, TrackMaster stops asking and says what to do.')).toBeVisible();
        }
        await check(page);
        await expect(page.locator('#trackmaster-app')).not.toContainText(RELOADED);
        const row = rowOf(page, 'A token for Microsoft Graph');
        await expect(row).toContainText('Does not work');
        await expect(row).toContainText('A token is a short-lived key that lets this page read from Microsoft Graph as you. ' +
            'This page was reloaded each time TrackMaster waited for Microsoft Graph, Microsoft\'s service for calendars and pictures, so TrackMaster stopped asking.');
        await expect(row).toContainText('Then open TrackMaster in a new tab.');
        await expect(rowOf(page, 'TrackMaster\'s lists and document library')).toContainText('Works');
    });
});
