/*
This file is part of TrackMaster
tests/shell.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-14
Last Modified: 2026-12-17
Summary: Checks, in a browser, of the shell of the TrackMaster app on the local test page: the sidebar,
         the top bar, the addresses of the screens, the More and Settings screens, the two fixed
         messages, the narrow sidebar, the Menu button of a narrow window, the keyboard, and the
         accessibility scan. The checks run against the files in dist/, and the one stand-in for
         SharePoint answers the app's requests.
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
const { openLocalSite, PAGE_URL, SITE_URL } = require('./local-site');
const { createStandIn } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { WCAG_TAGS, PERSON_NAME, watchConsole, everyConsoleLine, appLines, appHasStarted, screenTitle, sidebar, pageWidths, personButton, callApp } = require('./page-tools');

// The buttons of the sidebar, in order, with the address and the phase of each one's screen.
// More is the last one, and Settings is at the bottom for site owners.
const SIDEBAR = [
    { title: 'Home', address: 'home', phase: 2 },
    { title: 'People', address: 'people', phase: 3 },
    { title: 'Peer-to-Peer', address: 'peer-to-peer', phase: 5 },
    { title: 'Consultations', address: 'consultations', phase: 4 },
    { title: 'Events', address: 'events', phase: 4 },
    { title: 'Programs', address: 'programs', phase: 5 },
    { title: 'Calendar', address: 'calendar', phase: 10 },
    { title: 'Files', address: 'files', phase: 10 },
    { title: 'Reports', address: 'reports', phase: 9 }
];
const MORE_LINKS = ['Organizations', 'Referrals', 'Publications', 'Email tracker', 'Form review', 'Groups and communities',
    'Add people in bulk', 'Import', 'Grid entry', 'Recycle bin'];
const SETTINGS_LINKS = ['List setup', 'Site check', 'Migration from TrackMaster 1.0', 'Teams', 'Field settings', 'Reminder rules',
    'Cleanup', 'Research terms and tags', 'Email address endings', 'Automation requests'];
// What More shows under each title, in the same order.
const MORE_ABOUTS = ['Schools, departments, and partners', 'People sent from one team to another', 'Papers and talks, with their authors',
    'Emails you record for people and groups', 'New form answers to check', 'Groups, and who belongs to each one',
    'Paste a list of names or email addresses', 'Add rows from a spreadsheet', 'Type several rows at once', 'Restore something that was deleted (opens in a new tab)'];
const NO_SCREEN = 'TrackMaster has no screen at this address.';
const OWNERS_ONLY = 'Only site owners can open this screen.';

// A stand-in whose signed-in person is in the owners group of the site.
function ownerStandIn() {
    return createStandIn({ owners: [3, 7] });
}

// The id of the element that has the keyboard focus, or its text when it has no id.
function focused(page) {
    return page.evaluate(function () {
        const element = document.activeElement;
        return element.id || element.textContent.trim();
    });
}

// Runs the accessibility scan on the app, and expects no violation.
async function expectScanPasses(page) {
    const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
    expect(scan.violations).toEqual([]);
}

test.describe('The sidebar and the top bar', function () {
    test('show the buttons, the site title, the person, and the version, and open Home', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page);
        await appHasStarted(page);

        const links = sidebar(page).getByRole('link');
        await expect(links).toHaveText(SIDEBAR.map(function (item) { return item.title; }).concat(['More']));
        await expect(sidebar(page).locator('.tm-brand-name')).toHaveText('TrackMaster');
        await expect(sidebar(page).locator('.tm-brand-sub')).toHaveText('Example Site');
        await expect(page.locator('#trackmaster-app .tm-top .tm-person-name')).toHaveText(PERSON_NAME);
        await expect(screenTitle(page)).toHaveText('Home');
        await expect(page.getByText('This screen is not built yet. It is planned for phase 2.', { exact: true })).toBeVisible();
        await expect(sidebar(page).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
        await expect(page.locator('#trackmaster-app .tm-foot')).toContainText('Version ');
        // The sidebar has no headings between its buttons, and the page keeps its one main region.
        await expect(sidebar(page).getByRole('heading')).toHaveCount(0);
        await expect(page.getByRole('main')).toHaveCount(1);
        expect(problems).toEqual([]);
    });

    test('shows TrackMaster alone when the site title cannot be read, and the console gets the status only', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openLocalSite(page, { open: false });
        await page.route(function (url) { return /\/_api\/web$/i.test(url.pathname) && url.searchParams.get('$select') === 'Title'; }, function (route) {
            return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ 'odata.error': { message: { value: 'Access denied for pat@example.org.' } } }) });
        });
        await page.goto(PAGE_URL);
        await appHasStarted(page);
        await expect(sidebar(page).locator('.tm-brand-name')).toHaveText('TrackMaster');
        await expect(sidebar(page).locator('.tm-brand-sub')).toHaveCount(0);
        await expect.poll(function () { return appLines(lines); }).toEqual(['TrackMaster: a request to SharePoint failed (refused, HTTP 403).']);
        lines.forEach(function (line) { expect(line).not.toContain('pat@example.org'); });
    });

    test('each button opens its screen, which says it is not built yet, and the Back button returns', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        for (const item of SIDEBAR.slice(1)) {
            await sidebar(page).getByRole('link', { name: item.title }).click();
            await expect(screenTitle(page)).toHaveText(item.title);
            await expect(page.getByText('This screen is not built yet. It is planned for phase ' + item.phase + '.', { exact: true })).toBeVisible();
            expect(new URL(page.url()).hash).toBe('#tm/' + item.address);
            await expect(sidebar(page).getByRole('link', { name: item.title })).toHaveAttribute('aria-current', 'page');
            await expect(sidebar(page).locator('a[aria-current="page"]')).toHaveCount(1);
        }
        // Back returns through every screen to Home, and Forward goes to the second screen again.
        for (let index = SIDEBAR.length - 2; index >= 0; index--) {
            await page.goBack();
            await expect(screenTitle(page)).toHaveText(SIDEBAR[index].title);
        }
        expect(new URL(page.url()).hash).toBe('');
        await page.goForward();
        await expect(screenTitle(page)).toHaveText('People');
    });

    test('More and Settings list their entries as links, and each link opens a screen that is not built yet', async function ({ page }) {
        await openLocalSite(page, { standIn: ownerStandIn() });
        await appHasStarted(page);
        await sidebar(page).getByRole('link', { name: 'More' }).click();
        await expect(screenTitle(page)).toHaveText('More');
        const moreLinks = page.locator('#trackmaster-app .tm-links a');
        await expect(moreLinks.locator('.tm-link-title')).toHaveText(MORE_LINKS);
        await expect(moreLinks.locator('.tm-link-about')).toHaveText(MORE_ABOUTS);
        await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Records', 'Bulk entry', 'This site']);
        // A screen reader reads the title and then what the screen is for, with a space between them.
        await expect(page.getByRole('link', { name: 'Import Add rows from a spreadsheet', exact: true })).toHaveCount(1);
        await moreLinks.filter({ hasText: 'Organizations' }).click();
        await expect(screenTitle(page)).toHaveText('Organizations');
        await expect(page.getByText('This screen is not built yet. It is planned for phase 3.', { exact: true })).toBeVisible();
        expect(new URL(page.url()).hash).toBe('#tm/organizations');

        await sidebar(page).getByRole('link', { name: 'Settings' }).click();
        await expect(screenTitle(page)).toHaveText('Settings');
        const settingsLinks = page.locator('#trackmaster-app .tm-links a');
        await expect(settingsLinks.locator('.tm-link-title')).toHaveText(SETTINGS_LINKS);
        await expect(settingsLinks.locator('.tm-link-about')).toHaveCount(SETTINGS_LINKS.length);
        await settingsLinks.filter({ hasText: 'Cleanup' }).click();
        await expect(screenTitle(page)).toHaveText('Cleanup');
        await expect(page.getByText('This screen is not built yet. It is planned for phase 8.', { exact: true })).toBeVisible();
        expect(new URL(page.url()).hash).toBe('#tm/settings/cleanup');
        // A screen inside Settings keeps the Settings button marked as the current one.
        await expect(sidebar(page).getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
    });

    test('Recycle bin in More opens the page of SharePoint in a new tab, and TrackMaster stays open', async function ({ page, context }) {
        await openLocalSite(page, { hash: '#tm/more' });
        await appHasStarted(page);
        const link = page.getByRole('link', { name: 'Recycle bin Restore something that was deleted (opens in a new tab)', exact: true });
        await expect(link).toHaveAttribute('href', SITE_URL + '/_layouts/15/RecycleBin.aspx?view=5');
        // SharePoint opens a link in the same tab, whatever its target says, unless it has this attribute.
        await expect(link).toHaveAttribute('data-interception', 'off');

        await context.route('**/_layouts/15/RecycleBin.aspx*', function (route) {
            return route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><title>Recycle bin</title>' });
        });
        const opening = context.waitForEvent('page');
        await link.click();
        const recycleBin = await opening;
        await recycleBin.waitForLoadState();
        expect(recycleBin.url()).toBe(SITE_URL + '/_layouts/15/RecycleBin.aspx?view=5');
        // The page that opens gets no way to reach the tab that has TrackMaster.
        expect(await recycleBin.evaluate(function () { return window.opener; })).toBe(null);
        await expect(screenTitle(page)).toHaveText('More');
        expect(page.url()).toBe(PAGE_URL + '#tm/more');
    });

    test('a later screen takes the place of the link to the page of SharePoint', async function ({ page, context }) {
        await openLocalSite(page, { hash: '#tm/more' });
        await appHasStarted(page);
        await page.evaluate(function () {
            // The way the app adds a screen that takes the place of a planned one: a copy of its entry, with a view.
            const screens = window.TrackMaster.screens;
            screens.add(Object.assign({}, screens.find('recycle-bin'), {
                view: function () { return window.preact.h('h1', null, 'What was deleted'); }, phase: undefined
            }));
        });
        const link = page.getByRole('link', { name: 'Recycle bin Restore something that was deleted', exact: true });
        await expect(link).toHaveAttribute('href', '#tm/recycle-bin');
        await link.click();
        await expect(screenTitle(page)).toHaveText('What was deleted');
        expect(context.pages()).toHaveLength(1);
    });

    test('a bookmark opens its screen', async function ({ page }) {
        await openLocalSite(page, { hash: '#tm/events' });
        await appHasStarted(page);
        await expect(screenTitle(page)).toHaveText('Events');
        await expect(sidebar(page).getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page');

        await openLocalSite(page, { standIn: ownerStandIn(), hash: '#tm/settings/list-setup' });
        await appHasStarted(page);
        await expect(screenTitle(page)).toHaveText('List setup');
    });

    test('an address of another script on the page, with no #tm/, opens Home and stays as it is', async function ({ page }) {
        await openLocalSite(page, { hash: '#comments' });
        await appHasStarted(page);
        await expect(screenTitle(page)).toHaveText('Home');
        expect(new URL(page.url()).hash).toBe('#comments');
    });
});

test.describe('The two fixed messages', function () {
    test('an unknown address says so, never shows what was typed, and Go to Home opens Home', async function ({ page }) {
        const problems = watchConsole(page);
        await openLocalSite(page, { hash: '#tm/nothing-here' });
        await appHasStarted(page);
        await expect(screenTitle(page)).toHaveText('Screen not found');
        await expect(page.getByText(NO_SCREEN, { exact: true })).toBeVisible();
        expect(await page.locator('#trackmaster-app .tm-main').textContent()).not.toContain('nothing-here');
        await expect(sidebar(page).locator('a[aria-current="page"]')).toHaveCount(0);
        await page.getByRole('link', { name: 'Go to Home' }).click();
        await expect(screenTitle(page)).toHaveText('Home');
        expect(new URL(page.url()).hash).toBe('#tm/home');

        // An address with markup in it adds no element and runs nothing.
        await page.goto(PAGE_URL + '#tm/%3Cimg%20src=x%20onerror=alert(1)%3E');
        await expect(page.getByText(NO_SCREEN, { exact: true })).toBeVisible();
        expect(await page.locator('#trackmaster-app .tm-main img').count()).toBe(0);
        // So does an address that the browser cannot decode.
        await page.goto(PAGE_URL + '#tm/%E0%A4%A');
        await expect(page.getByText(NO_SCREEN, { exact: true })).toBeVisible();
        expect(problems).toEqual([]);
    });

    test('a person who is not a site owner sees no Settings button and cannot open a Settings address', async function ({ page }) {
        await openLocalSite(page, { hash: '#tm/settings' });
        await appHasStarted(page);
        await expect(sidebar(page).getByRole('link', { name: 'Settings' })).toHaveCount(0);
        await expect(screenTitle(page)).toHaveText('Site owners only');
        await expect(page.getByText(OWNERS_ONLY, { exact: true })).toBeVisible();
        await page.goto(PAGE_URL + '#tm/settings/cleanup');
        await expect(page.getByText(OWNERS_ONLY, { exact: true })).toBeVisible();
        await page.getByRole('link', { name: 'Go to Home' }).click();
        await expect(screenTitle(page)).toHaveText('Home');
    });
});

test.describe('The width of the sidebar', function () {
    test('becomes narrow and wide again, keeps every name for screen readers, and keeps the choice for the person', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const shell = page.locator('#trackmaster-app .tm-shell');
        await expect(shell).not.toHaveClass(/tm-shell-narrow/);

        await page.getByRole('button', { name: 'Collapse sidebar' }).click();
        await expect(shell).toHaveClass(/tm-shell-narrow/);
        await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
        // The sidebar is narrower, and each link still has its name.
        const narrowWidth = await sidebar(page).evaluate(function (nav) { return nav.getBoundingClientRect().width; });
        expect(narrowWidth).toBeLessThan(80);
        await expect(sidebar(page).getByRole('link', { name: 'Consultations' })).toBeVisible();
        expect(await callApp(page, 'core.profile.get', ['sidebar'])).toEqual({ ok: true, value: 'narrow' });

        // The choice is kept for the next visit.
        await page.reload();
        await appHasStarted(page);
        await expect(shell).toHaveClass(/tm-shell-narrow/);
        await page.getByRole('button', { name: 'Expand sidebar' }).click();
        await expect(shell).not.toHaveClass(/tm-shell-narrow/);
        const wideWidth = await sidebar(page).evaluate(function (nav) { return nav.getBoundingClientRect().width; });
        expect(wideWidth).toBeGreaterThan(200);
        expect(await callApp(page, 'core.profile.get', ['sidebar'])).toEqual({ ok: true, value: 'wide' });
    });

    test('a narrow sidebar passes the accessibility scan and shows a name when the keyboard focus is on its link', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await page.getByRole('button', { name: 'Collapse sidebar' }).click();
        const link = sidebar(page).getByRole('link', { name: 'Programs' });
        const label = link.locator('.tm-nav-label');
        // How wide the name is, and whether the middle of it is in view and on top, so nothing
        // clips or covers it. A name that a scrolling box clips has its width and is not seen.
        const labelState = function () {
            return label.evaluate(function (span) {
                const box = span.getBoundingClientRect();
                const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
                return { width: box.width, seen: onTop === span || span.contains(onTop) };
            });
        };
        expect((await labelState()).width).toBeLessThanOrEqual(1);
        // The name shows under the pointer, and when the keyboard moves the focus to the link.
        await link.hover();
        expect(await labelState()).toEqual({ width: expect.any(Number), seen: true });
        expect((await labelState()).width).toBeGreaterThan(40);
        await page.mouse.move(0, 0);
        await sidebar(page).getByRole('link', { name: 'Events' }).focus();
        await page.keyboard.press('Tab');
        expect(await focused(page)).toBe('Programs');
        expect(await labelState()).toEqual({ width: expect.any(Number), seen: true });
        // The name of the button at the bottom shows the same way.
        const widthButton = page.getByRole('button', { name: 'Expand sidebar' });
        await widthButton.hover();
        expect(await widthButton.locator('.tm-nav-label').evaluate(function (span) {
            const box = span.getBoundingClientRect();
            const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return box.width > 40 && (onTop === span || span.contains(onTop));
        })).toBe(true);
        await expectScanPasses(page);
    });

    test('on a touch screen, the name next to an icon does not stay over the next screen', async function ({ browser }) {
        const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1280, height: 720 } });
        const page = await context.newPage();
        await openLocalSite(page);
        await appHasStarted(page);
        await page.getByRole('button', { name: 'Collapse sidebar' }).tap();
        const link = sidebar(page).getByRole('link', { name: 'Consultations' });
        await link.tap();
        await expect(screenTitle(page)).toHaveText('Consultations');
        expect(await link.locator('.tm-nav-label').evaluate(function (span) { return span.getBoundingClientRect().width; })).toBeLessThanOrEqual(1);
        await context.close();
    });

    test('Escape hides the name first, and then closes the side panel', async function ({ page }) {
        await openLocalSite(page, { parts: true, moduleLoader: true });
        await appHasStarted(page);
        await page.getByRole('button', { name: 'Collapse sidebar' }).click();
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        const link = sidebar(page).getByRole('link', { name: 'People' });
        const width = function () { return link.locator('.tm-nav-label').evaluate(function (span) { return span.getBoundingClientRect().width; }); };
        await link.hover();
        expect(await width()).toBeGreaterThan(30);
        await page.keyboard.press('Escape');
        await expect.poll(width).toBeLessThanOrEqual(1);
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        await expect(panel).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
    });

    test('a narrow sidebar hides the name with Escape, and marks the current screen with a dark edge', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await page.getByRole('button', { name: 'Collapse sidebar' }).click();
        const width = function (name) {
            return sidebar(page).getByRole('link', { name: name }).locator('.tm-nav-label').evaluate(function (span) { return span.getBoundingClientRect().width; });
        };
        // The pointer is on one link, and the focus is in the screen.
        await page.locator('#tm-main').focus();
        await sidebar(page).getByRole('link', { name: 'Programs' }).hover();
        expect(await width('Programs')).toBeGreaterThan(40);
        await page.keyboard.press('Escape');
        await expect.poll(function () { return width('Programs'); }).toBeLessThanOrEqual(1);
        // The name of the next link shows again, for the pointer and for the keyboard.
        await sidebar(page).getByRole('link', { name: 'Events' }).hover();
        await expect.poll(function () { return width('Events'); }).toBeGreaterThan(30);
        await page.keyboard.press('Escape');
        await page.mouse.move(600, 300);
        await sidebar(page).getByRole('link', { name: 'People' }).focus();
        await page.keyboard.press('Tab');
        await expect.poll(function () { return width('Peer-to-Peer'); }).toBeGreaterThan(40);

        // The edge has the dark color of a filled button, because the bold name does not show.
        expect(await sidebar(page).locator('a[aria-current="page"]').evaluate(function (link) { return getComputedStyle(link).borderLeftColor; }))
            .toBe('rgb(0, 39, 76)');
    });
});

test.describe('The menu under the person\'s name', function () {
    test('opens Profile settings for everyone, and has nothing for site owners in it', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await expect(personButton(page)).toHaveAccessibleName('Signed in as ' + PERSON_NAME);
        await personButton(page).click();
        await expect(page.getByRole('menu', { name: 'Your menu' }).getByRole('menuitem')).toHaveText(['Profile settings']);
        await expectScanPasses(page);
        await page.keyboard.press('Enter');
        await expect(screenTitle(page)).toHaveText('Profile settings');
        expect(new URL(page.url()).hash).toBe('#tm/profile-settings');
        await expect(page.getByRole('menu')).toHaveCount(0);
        // No button of the sidebar is marked, because Profile settings is not in the sidebar.
        await expect(sidebar(page).locator('a[aria-current="page"]')).toHaveCount(0);
    });

    test('has the way to edit the page for a site owner', async function ({ page }) {
        await openLocalSite(page, { standIn: ownerStandIn() });
        await appHasStarted(page);
        await personButton(page).press('ArrowDown');
        await expect(page.getByRole('menuitem')).toHaveText(['Profile settings', 'Edit this page']);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect(personButton(page)).toBeFocused();
    });

    test('closes when the person goes back to another screen, and keeps the focus for the screen that is already open', async function ({ page }) {
        await openLocalSite(page, { hash: '#tm/home' });
        await appHasStarted(page);
        await sidebar(page).getByRole('link', { name: 'People' }).click();
        await expect(screenTitle(page)).toHaveText('People');
        await personButton(page).press('Enter');
        await expect(page.getByRole('menuitem', { name: 'Profile settings' })).toBeFocused();
        await page.goBack();
        await expect(screenTitle(page)).toHaveText('Home');
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect.poll(function () { return focused(page); }).toBe('tm-main');

        // From another screen the focus moves to the new screen.
        await personButton(page).press('Enter');
        await page.keyboard.press('Enter');
        await expect(screenTitle(page)).toHaveText('Profile settings');
        await expect.poll(function () { return focused(page); }).toBe('tm-main');
        // The address does not change the second time, so the focus stays on the button of the menu.
        await personButton(page).press('Enter');
        await page.keyboard.press('Enter');
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect(personButton(page)).toBeFocused();
    });
});

test.describe('The keyboard', function () {
    test('the skip button covers nothing until the keyboard reaches it, and then shows inside the app', async function ({ page }) {
        await openLocalSite(page, { bars: true });
        await appHasStarted(page);
        // The app is in its place on the page, with SharePoint's bars above it.
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        const skip = page.locator('#trackmaster-app .tm-skip');
        const place = function () {
            return skip.evaluate(function (button) {
                const box = button.getBoundingClientRect();
                const app = document.querySelector('#trackmaster-app .tm-app').getBoundingClientRect();
                // Every point of the bars above the app, every 8 pixels, that the button would cover.
                let covers = 0;
                for (let y = 2; y < app.top; y += 8) {
                    for (let x = 2; x < 320; x += 8) { if (document.elementFromPoint(x, y) === button) { covers++; } }
                }
                const middle = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
                return { covers: covers, isInside: box.top >= app.top && box.left >= app.left, isSeen: box.width > 40 && middle === button };
            });
        };
        expect(await page.locator('#trackmaster-app .tm-app').evaluate(function (app) { return app.getBoundingClientRect().top; })).toBeGreaterThan(100);
        expect(await place()).toEqual({ covers: 0, isInside: true, isSeen: false });
        await skip.focus();
        expect(await place()).toEqual({ covers: 0, isInside: true, isSeen: true });
        await expectScanPasses(page);
    });

    test('reaches the skip button first, then each button, and opens a screen with Enter', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await page.locator('#trackmaster-app .tm-skip').focus();
        expect(await focused(page)).toBe('Skip to the screen');
        await page.keyboard.press('Tab');
        expect(await focused(page)).toBe('Home');
        await page.keyboard.press('Tab');
        expect(await focused(page)).toBe('People');
        await page.keyboard.press('Enter');
        await expect(screenTitle(page)).toHaveText('People');
        // The focus moved to the screen, so a screen reader reads the new screen.
        await expect.poll(function () { return focused(page); }).toBe('tm-main');

        // The skip button moves the focus to the screen too.
        await page.locator('#trackmaster-app .tm-skip').focus();
        await page.keyboard.press('Enter');
        await expect.poll(function () { return focused(page); }).toBe('tm-main');
    });

    test('a screen that is drawn again keeps the keyboard focus on the same element', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await sidebar(page).getByRole('link', { name: 'Events' }).focus();
        // Adding a screen draws the sidebar again.
        await page.evaluate(function () {
            window.TrackMaster.screens.add({ address: 'extra-check', title: 'Extra check', phase: 3 });
        });
        await expect(screenTitle(page)).toHaveText('Home');
        expect(await focused(page)).toBe('Events');
    });

    test('a later file replaces a screen that is not built yet by adding one with the same address', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await page.evaluate(function () {
            window.TrackMaster.screens.add({
                address: 'people', title: 'People', icon: 'people', place: 'sidebar', order: 20,
                view: function (props) { return window.preact.h('h1', null, 'People list, ' + props.parts.length + ' parts'); }
            });
        });
        await expect(sidebar(page).getByRole('link', { name: 'People' })).toHaveCount(1);
        await sidebar(page).getByRole('link', { name: 'People' }).click();
        await expect(screenTitle(page)).toHaveText('People list, 0 parts');
        // A row number after the address goes to the screen as a part.
        await page.goto(PAGE_URL + '#tm/people/214');
        await expect(screenTitle(page)).toHaveText('People list, 1 parts');
        expect(await page.evaluate(function () { return window.TrackMaster.screens.current(); })).toEqual({
            address: 'people/214', parts: ['214'], entry: expect.objectContaining({ address: 'people', title: 'People' })
        });
    });
});

test.describe('A narrow window', function () {
    test('has a Menu button that opens the sidebar as a drawer, which Escape and a button close', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 700 });
        await openLocalSite(page, { standIn: ownerStandIn() });
        await appHasStarted(page);
        const menu = page.getByRole('button', { name: 'Menu', exact: true });
        await expect(menu).toBeVisible();
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        await expect(sidebar(page)).toBeHidden();
        expect((await pageWidths(page)).content).toBeLessThanOrEqual((await pageWidths(page)).window);

        await menu.click();
        await expect(sidebar(page)).toBeVisible();
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(function () { return focused(page); }).toBe('Close menu');
        await expectScanPasses(page);
        await page.keyboard.press('Escape');
        await expect(sidebar(page)).toBeHidden();
        await expect.poll(function () { return focused(page); }).toBe('Menu');

        // Choosing a button opens its screen and closes the drawer.
        await menu.click();
        await sidebar(page).getByRole('link', { name: 'Settings' }).click();
        await expect(screenTitle(page)).toHaveText('Settings');
        await expect(sidebar(page)).toBeHidden();
        expect((await pageWidths(page)).content).toBeLessThanOrEqual((await pageWidths(page)).window);

        // So does choosing the screen that is already open, and the Menu button then has the focus.
        await menu.click();
        await sidebar(page).getByRole('link', { name: 'Settings' }).press('Enter');
        await expect(sidebar(page)).toBeHidden();
        await expect.poll(function () { return focused(page); }).toBe('Menu');

        // The drawer closes when the keyboard focus goes on to what it covers.
        await menu.click();
        await sidebar(page).getByRole('button', { name: 'Exit full screen' }).focus();
        await page.keyboard.press('Tab');
        await expect(sidebar(page)).toBeHidden();
        await expect.poll(function () { return focused(page); }).toBe('Menu');

        // A click on a part of the drawer that is not a control changes nothing, and Escape still works.
        await menu.click();
        await sidebar(page).getByText('TrackMaster', { exact: true }).click();
        await expect(sidebar(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(sidebar(page)).toBeHidden();
        await expect.poll(function () { return focused(page); }).toBe('Menu');

        // So does a click on the shaded part next to it.
        await menu.click();
        await page.mouse.click(310, 400);
        await expect(sidebar(page)).toBeHidden();
        await expect.poll(function () { return focused(page); }).toBe('Menu');

        // The focus is never lost when the window becomes wide or narrow.
        await menu.click();
        await page.setViewportSize({ width: 1000, height: 700 });
        await expect.poll(function () { return focused(page); }).toBe('Settings');
        await page.setViewportSize({ width: 320, height: 700 });
        await expect.poll(function () { return focused(page); }).toBe('Menu');
        await expect(sidebar(page)).toBeHidden();

        // The Close button closes it too.
        await menu.click();
        await sidebar(page).getByRole('button', { name: 'Close menu' }).click();
        await expect(sidebar(page)).toBeHidden();
        await expect.poll(function () { return focused(page); }).toBe('Menu');
        // The backdrop closes it as well.
        await menu.click();
        await expect(sidebar(page)).toBeVisible();
        await page.locator('#trackmaster-app .tm-backdrop').click({ position: { x: 310, y: 600 } });
        await expect(sidebar(page)).toBeHidden();
    });

    test('needs no sideways scrolling at 200% text size, with the drawer open', async function ({ page }) {
        await page.setViewportSize({ width: 640, height: 800 });
        await openLocalSite(page, { standIn: ownerStandIn() });
        await appHasStarted(page);
        await page.evaluate(function () { document.documentElement.style.fontSize = '200%'; });
        await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible();
        const closed = await pageWidths(page);
        expect(closed.content).toBeLessThanOrEqual(closed.window);
        await page.getByRole('button', { name: 'Menu', exact: true }).click();
        await expect(sidebar(page)).toBeVisible();
        const open = await pageWidths(page);
        expect(open.content).toBeLessThanOrEqual(open.window);
    });
});

test.describe('TrackMaster.screens', function () {
    test('refuses an entry that is not in the allowed form, and keeps the table as it was', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const results = await page.evaluate(function () {
            const screens = window.TrackMaster.screens;
            const wrong = [
                null,
                { address: 'People', title: 'People', phase: 3 },
                { address: 'people/', title: 'People', phase: 3 },
                { address: 'settings/<b>', title: 'Bad', phase: 3 },
                { address: 'fine', title: '', phase: 3 },
                { address: 'fine', title: 'Fine' },
                { address: 'fine', title: 'Fine', phase: 13 },
                { address: 'fine', title: 'Fine', phase: 3, place: 'menu' },
                { address: 'fine', title: 'Fine', phase: 3, icon: 'no-such-icon' },
                { address: 'fine', title: 'Fine', phase: 3, file: '../other.js' },
                { address: 'fine', title: 'Fine', phase: 3, about: { text: 'Not text' } },
                { address: 'fine', title: 'Fine', phase: 3, group: '' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'more', sitePage: 'https://example.org/_layouts/15/RecycleBin.aspx' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'more', sitePage: '//example.org/_layouts/15/RecycleBin.aspx' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'more', sitePage: '.example.org/_layouts/15/RecycleBin.aspx' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'more', sitePage: '/_layouts/15/../../SitePages/Home.aspx' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'more', sitePage: '/_layouts/15/RecycleBin.aspx?view=<b>' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'more', sitePage: '' },
                { address: 'fine', title: 'Fine', phase: 3, place: 'sidebar', sitePage: '/_layouts/15/RecycleBin.aspx?view=5' }
            ];
            return wrong.map(function (entry) {
                try { screens.add(entry); return 'added'; } catch (error) { return error.message; }
            }).concat([screens.find('fine') === null, screens.entries('sidebar').length]);
        });
        expect(results.slice(0, 19).every(function (message) { return message.indexOf('TrackMaster.screens.add did not add the screen, because ') === 0; })).toBe(true);
        expect(results.slice(19)).toEqual([true, 11]);
    });

    test('href and open take either form of an address, and refuse one with other characters', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const results = await page.evaluate(function () {
            const screens = window.TrackMaster.screens;
            function tryHref(address) { try { return screens.href(address); } catch (error) { return 'refused'; } }
            return [tryHref('people'), tryHref('#tm/person/214'), tryHref('settings/list-setup'), tryHref('people?x=1'),
                tryHref('<img>'), tryHref(''), tryHref('a b')];
        });
        expect(results).toEqual(['#tm/people', '#tm/person/214', '#tm/settings/list-setup', 'refused', 'refused', 'refused', 'refused']);
        await page.evaluate(function () { window.TrackMaster.screens.open('#tm/calendar'); });
        await expect(screenTitle(page)).toHaveText('Calendar');
        await page.evaluate(function () { window.TrackMaster.screens.open('files'); });
        await expect(screenTitle(page)).toHaveText('Files');
        await page.goBack();
        await expect(screenTitle(page)).toHaveText('Calendar');
    });

    test('an icon name that is not in the table draws nothing and gets one console line', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openLocalSite(page);
        await appHasStarted(page);
        const results = await page.evaluate(function () {
            const ui = window.TrackMaster.ui;
            return [ui.icon('no-such-icon'), ui.icon('no-such-icon'), ui.icon({ bad: true }), ui.hasIcon('people'), ui.hasIcon('no-such-icon'),
                typeof ui.icon('people'), ui.iconNames().length > 30];
        });
        expect(results).toEqual([null, null, null, true, false, 'object', true]);
        expect(appLines(lines)).toEqual([
            'TrackMaster.ui.icon was asked for an icon that is not in its table: no-such-icon.',
            'TrackMaster.ui.icon was asked for an icon that is not in its table: (not a name).'
        ]);
    });
});

test.describe('Accessibility of the shell', function () {
    for (const item of [
        { title: 'Home', hash: '' },
        { title: 'More', hash: '#tm/more' },
        { title: 'Settings', hash: '#tm/settings', owner: true },
        { title: 'Profile settings', hash: '#tm/profile-settings' },
        { title: 'a screen that is not built yet', hash: '#tm/people' },
        { title: 'the message for an unknown address', hash: '#tm/nothing-here' },
        { title: 'the message for site owners only', hash: '#tm/settings' }
    ]) {
        test('passes the automated scan on ' + item.title, async function ({ page }) {
            await openLocalSite(page, { standIn: item.owner ? ownerStandIn() : createStandIn(), hash: item.hash });
            await appHasStarted(page);
            await expectScanPasses(page);
            // The one heading of level 1 is the screen's title, and the icons add nothing for a screen reader.
            await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
            await expect(page.getByRole('img')).toHaveCount(0);
        });
    }
});
