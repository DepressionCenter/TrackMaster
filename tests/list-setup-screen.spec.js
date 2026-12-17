/*
This file is part of TrackMaster
tests/list-setup-screen.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: Checks, in a browser, of the List setup screen and of the line that Home shows when the site
         is missing lists: the buttons, the questions, the report, the keyboard focus, a run that goes
         on while another screen is open, the downloaded report, and accessibility.
Notes: See README file for documentation and full license information.
       tests/list-setup.spec.js checks the work behind the screen. Every name here is made up.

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

const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const XLSX = require('../src/lib/xlsx.full.min.js');
const { createStandIn, MASKS } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { openLocalSite, SITE_URL, TENANT_ORIGIN } = require('./local-site');
const { WCAG_TAGS, appHasStarted, screenTitle, sidebar, pageWidths, watchConsole } = require('./page-tools');
const { ownerStandIn, finishedSite, fieldOf, changesSent } = require('./setup-tools');

// ### Load Configuration ###

const SCREEN = '#tm/settings/list-setup';
const NOT_BUILT = 'This screen is not built yet. It is planned for phase 2.';

// ### Small Functions ###

// Opens List setup as a site owner.
async function openSetup(page, standIn) {
    await openLocalSite(page, { standIn: standIn, hash: SCREEN });
    await appHasStarted(page);
    await expect(screenTitle(page)).toHaveText('List setup');
}

function button(page, name) { return page.locator('#trackmaster-app').getByRole('button', { name: name, exact: true }); }
function heading(page, name) { return page.locator('#trackmaster-app').getByRole('heading', { name: name, exact: true }); }

async function check(page) {
    await button(page, 'Check').click();
    await expect(heading(page, 'Result of the check')).toBeVisible({ timeout: 60000 });
}

// The row of the report for one list, by its address.
function rowFor(page, address) { return page.locator('#trackmaster-app .tm-table tbody tr').filter({ has: page.getByText(address, { exact: true }) }); }

// Holds every request that changes something until the returned function is called.
async function holdChanges(page) {
    let letGo;
    const held = new Promise(function (resolve) { letGo = resolve; });
    await page.route(TENANT_ORIGIN + '/**/_api/web/lists**', async function (route) {
        if (route.request().method() !== 'GET') { await held; }
        return route.fallback();
    });
    return letGo;
}

async function expectScanPasses(page) {
    const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
    expect(scan.violations).toEqual([]);
}

async function expectNoSidewaysScrolling(box) {
    const widths = await box.evaluate(function (element) { return [element.scrollWidth, element.clientWidth]; });
    expect(widths[0]).toBeLessThanOrEqual(widths[1]);
}

// ### The Screen ###

test.describe('List setup', function () {
    test('names the site, offers Check, and does nothing until a person selects it', async function ({ page }) {
        const problems = watchConsole(page);
        const standIn = ownerStandIn();
        await openSetup(page, standIn);
        await expect(page.getByText(SITE_URL, { exact: true })).toBeVisible();
        await expect(button(page, 'Check')).toBeEnabled();
        await expect(button(page, 'Create or update lists')).toBeDisabled();
        await expect(page.getByText('Select Check first. TrackMaster then shows what it would create or change.')).toBeVisible();
        await expect(page.getByRole('checkbox', { name: 'Add the starting rows' })).not.toBeChecked();
        expect(standIn.requests.filter(function (request) { return /\/lists/.test(request.path); })).toEqual([]);
        expect(problems).toEqual([]);
    });

    test('Check shows what is missing, changes nothing, and moves the focus to the result', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmTagLinks');
        standIn.removeList('/Lists/tmTodos');
        fieldOf(standIn, '/Lists/tmPeople', 'UniqName').Description = 'Old words';
        await openSetup(page, standIn);
        await check(page);
        await expect(heading(page, 'Result of the check')).toBeFocused();
        await expect(page.getByText(/^List setup would create 2 lists and add \d+ columns\.$/)).toBeVisible();
        await expect(page.getByText('It would change 1 setting.')).toBeVisible();
        await expect(page.getByText('None of the 12 starting rows is on this site.')).toBeVisible();
        await expect(rowFor(page, '/Lists/tmTagLinks')).toContainText('To create');
        await expect(rowFor(page, '/Lists/tmPeople')).toContainText('To change');
        await expect(rowFor(page, '/Lists/tmTeams')).toContainText('Up to date');
        await expect(button(page, 'Create or update lists')).toBeEnabled();
        expect(changesSent(standIn)).toEqual([]);
    });

    test('the name and the address of a list are in columns of their own, with headings', async function ({ page }) {
        await openSetup(page, await finishedSite());
        await check(page);
        const table = page.locator('#trackmaster-app .tm-table');
        expect(await table.locator('thead th').allTextContents()).toEqual(['List', 'Address', 'Status', 'Details']);
        expect(await rowFor(page, '/Lists/tmUmSchools').locator('th, td').allTextContents()).toEqual(['U-M Schools and Colleges', '/Lists/tmUmSchools', 'Up to date', 'Nothing to change.']);
        await expect(rowFor(page, '/Lists/tmUmSchools').getByRole('rowheader')).toHaveText('U-M Schools and Colleges');
        // In a narrow window the longest address wraps, and only between its words.
        await page.setViewportSize({ width: 900, height: 800 });
        const lines = await rowFor(page, '/Lists/tmProgramApplicationContacts').locator('td').first().evaluate(function (cell) {
            const found = {};
            const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
                for (let at = 0; at < walker.currentNode.length; at++) {
                    const range = document.createRange();
                    range.setStart(walker.currentNode, at);
                    range.setEnd(walker.currentNode, at + 1);
                    const top = Math.round(range.getBoundingClientRect().top);
                    found[top] = (found[top] || '') + range.toString();
                }
            }
            return Object.keys(found).map(Number).sort(function (one, other) { return one - other; }).map(function (top) { return found[top]; });
        });
        expect(lines.length).toBeGreaterThan(1);
        lines.slice(1).forEach(function (line) { expect(line).toMatch(/^(Lists|tm|[A-Z])/); });
    });

    test('Create asks first, and the question names the site. Cancel changes nothing and gives the focus back', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmSavedViews');
        await openSetup(page, standIn);
        await check(page);
        await button(page, 'Create or update lists').click();
        const dialog = page.getByRole('dialog', { name: 'Create or update the lists on this site?' });
        await expect(dialog).toContainText(SITE_URL);
        await expect(dialog).toContainText(/List setup would create 1 list and add \d+ columns\./);
        await expect(dialog).toContainText('This can take several minutes.');
        await expectScanPasses(page);
        // A long address wraps, so a person at 400% reads the question without sideways scrolling.
        await page.setViewportSize({ width: 320, height: 640 });
        await expectNoSidewaysScrolling(dialog);
        await page.setViewportSize({ width: 1280, height: 720 });
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(dialog).toBeHidden();
        await expect(button(page, 'Create or update lists')).toBeFocused();
        expect(changesSent(standIn)).toEqual([]);
    });

    test('a run creates what is missing, reports it, and a second Check has nothing to do', async function ({ page }) {
        const problems = watchConsole(page);
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmSavedViews');
        await openSetup(page, standIn);
        await check(page);
        await page.getByRole('checkbox', { name: 'Add the starting rows' }).check();
        await button(page, 'Create or update lists').click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText('It would also add 12 starting rows.');
        const letGo = await holdChanges(page);
        await dialog.getByRole('button', { name: 'Create or update lists' }).click();
        await expect(heading(page, 'Creating and updating lists')).toBeFocused();
        await expect(button(page, 'Check')).toBeDisabled();
        await expect(button(page, 'Create or update lists')).toBeDisabled();
        await expect(page.getByRole('group', { name: 'List setup' })).toContainText(/Step \d of 9/);
        letGo();
        await expect(heading(page, 'Result of the run')).toBeFocused({ timeout: 60000 });
        await expect(page.getByText(/^List setup created 1 list and added \d+ columns\.$/)).toBeVisible();
        await expect(page.getByText('List setup added 12 starting rows.')).toBeVisible();
        await expect(rowFor(page, '/Lists/tmSavedViews')).toContainText('Created');
        // A run needs a new check before it.
        await expect(button(page, 'Create or update lists')).toBeDisabled();
        await check(page);
        await expect(page.getByText('Every list, library, and column is on this site. There is nothing to do.')).toBeVisible();
        await expect(page.getByText('All 12 starting rows are on this site.')).toBeVisible();
        await expect(button(page, 'Create or update lists')).toBeDisabled();
        expect(problems).toEqual([]);
    });

    test('with every list there, checking "Add the starting rows" makes Create available', async function ({ page }) {
        await openSetup(page, await finishedSite());
        await check(page);
        await expect(button(page, 'Create or update lists')).toBeDisabled();
        await page.getByRole('checkbox', { name: 'Add the starting rows' }).check();
        await expect(button(page, 'Create or update lists')).toBeEnabled();
        await button(page, 'Create or update lists').click();
        await expect(page.getByRole('dialog')).toContainText('List setup would add 12 starting rows.');
    });

    test('shows problems first, with what to do and SharePoint\'s own text, and says how many there are', async function ({ page }) {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'ItemId').TypeAsString = 'Text';
        fieldOf(standIn, '/Lists/tmPeople', 'UniqName').Description = 'Old words';
        await openSetup(page, standIn);
        await check(page);
        await expect(page.getByText('1 problem needs your attention. It is at the top of the table.')).toBeVisible();
        await expect(page.locator('#trackmaster-app .tm-table tbody tr').first()).toContainText('/Lists/tmTodos');
        await expect(page.locator('#trackmaster-app .tm-table tbody tr').first()).toContainText('Problem: Item ID is a column of the type Text on this site');
        standIn.failWhen(function (request) { return request.method !== 'GET' && /Description/.test(request.body) ? { status: 500, text: 'A made-up <b>reason</b>.' } : null; });
        await button(page, 'Create or update lists').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Create or update lists' }).click();
        await expect(heading(page, 'Result of the run')).toBeVisible({ timeout: 60000 });
        await expect(page.getByText('2 problems need your attention. They are at the top of the table.')).toBeVisible();
        await expect(rowFor(page, '/Lists/tmPeople')).toContainText('. SharePoint\'s own text: A made-up <b>reason</b>.');
    });

    test('a check that fails says what happened, and Check can be selected again', async function ({ page }) {
        const standIn = await finishedSite();
        await openSetup(page, standIn);
        standIn.failWhen(function (request) { return /\/lists\?/.test(request.path + '?') ? { status: 401, text: 'Made up.' } : null; });
        await button(page, 'Check').click();
        await expect(heading(page, 'The check did not finish')).toBeFocused();
        await expect(page.getByRole('alert')).toContainText('Sign in to SharePoint again');
        standIn.failWhen(null);
        await check(page);
    });

    test('a run that stopped says why, and what it had done', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmSavedViews');
        standIn.removeList('/Lists/tmTagLinks');
        await openSetup(page, standIn);
        await check(page);
        let left = 12;
        standIn.failWhen(function (request) { if (request.method !== 'GET') { left -= 1; } return left < 0 ? { status: 401, text: 'Made up.' } : null; });
        await button(page, 'Create or update lists').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Create or update lists' }).click();
        await expect(heading(page, 'Result of the run')).toBeVisible({ timeout: 60000 });
        await expect(page.getByRole('alert')).toContainText('List setup is safe to run again.');
        await expect(page.locator('#trackmaster-app .tm-table tbody tr').first()).toContainText('Not finished');
    });

    test('a run goes on while another screen is open, and the browser asks before it leaves the page', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmSavedViews');
        await openSetup(page, standIn);
        await check(page);
        const letGo = await holdChanges(page);
        await button(page, 'Create or update lists').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Create or update lists' }).click();
        await expect(heading(page, 'Creating and updating lists')).toBeVisible();
        const asks = function () {
            return page.evaluate(function () {
                const event = new Event('beforeunload', { cancelable: true });
                window.dispatchEvent(event);
                return event.defaultPrevented;
            });
        };
        expect(await asks()).toBe(true);
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        await expect(page.getByText('List setup is running.')).toBeVisible();
        letGo();
        await expect(page.getByText('List setup is running.')).toBeHidden({ timeout: 60000 });
        await expect(page.getByText(/missing/)).toHaveCount(0);
        // Home says how the run ended, until the person opens List setup.
        await expect(page.getByRole('status').filter({ hasText: 'List setup finished.' })).toBeVisible();
        expect(await asks()).toBe(false);
        await page.goBack();
        await expect(heading(page, 'Result of the run')).toBeVisible();
        await expect(rowFor(page, '/Lists/tmSavedViews')).toContainText('Created');
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        await expect(page.getByText(NOT_BUILT)).toBeVisible();
        await expect(page.locator('#trackmaster-app .tm-callout')).toHaveCount(0);
    });

    test('Home says that a run stopped or has problems, and where to look', async function ({ page }) {
        for (const ending of [
            { status: 401, says: 'List setup stopped before it finished. Open List setup to see what to do next.' },
            { status: 500, says: 'List setup finished, and 1 problem needs your attention. Open List setup to see it.' }
        ]) {
            const standIn = await finishedSite();
            fieldOf(standIn, '/Lists/tmPeople', 'UniqName').Description = 'Old words';
            await openSetup(page, standIn);
            await check(page);
            standIn.failWhen(function (request) { return request.method === 'MERGE' ? { status: ending.status, text: 'Made up.' } : null; });
            const letGo = await holdChanges(page);
            await button(page, 'Create or update lists').click();
            await page.getByRole('dialog').getByRole('button', { name: 'Create or update lists' }).click();
            await expect(heading(page, 'Creating and updating lists')).toBeVisible();
            await sidebar(page).getByRole('link', { name: 'Home' }).click();
            letGo();
            await expect(page.getByText(ending.says)).toBeVisible({ timeout: 60000 });
            await page.locator('#trackmaster-app').getByRole('link', { name: 'Open List setup' }).click();
            await expect(heading(page, 'Result of the run')).toBeVisible();
            await page.unrouteAll({ behavior: 'ignoreErrors' });
        }
    });

    test('downloads the report as an Excel file without SharePoint\'s own text', async function ({ page }) {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmPeople', 'UniqName').Description = 'Old words';
        await openSetup(page, standIn);
        await check(page);
        const waiting = page.waitForEvent('download');
        await button(page, 'Download the report').click();
        const download = await waiting;
        expect(download.suggestedFilename()).toMatch(/^TrackMaster list setup \d{4}-\d{2}-\d{2}\.xlsx$/);
        const book = XLSX.read(fs.readFileSync(await download.path()));
        const rows = XLSX.utils.sheet_to_json(book.Sheets['List setup'], { header: 1 });
        expect(rows[0]).toEqual(['List', 'Address', 'Status', 'Column', 'Details', 'HTTP status']);
        expect(rows).toHaveLength(44);
        expect(rows.filter(function (row) { return row[1] === '/Lists/tmPeople'; })[0][2]).toBe('To change');
    });

    test('a report that cannot be downloaded says what to do', async function ({ page }) {
        await openSetup(page, await finishedSite());
        await check(page);
        await page.route(TENANT_ORIGIN + '/**/xlsx.full.min.js*', function (route) { return route.fulfill({ status: 404, body: 'Not found' }); });
        await button(page, 'Download the report').click();
        await expect(page.getByRole('alert')).toContainText('TrackMaster could not load xlsx.full.min.js');
    });

    test('with a list that somebody has to correct first, Create stays unavailable and the result says so', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmTags');
        await openSetup(page, standIn);
        await page.getByRole('checkbox', { name: 'Add the starting rows' }).check();
        await check(page);
        await expect(page.getByText('List setup cannot change anything on this site until you correct 1 list.')).toBeVisible();
        await expect(page.getByText('2 problems need your attention. They are at the top of the table.')).toBeVisible();
        await expect(button(page, 'Create or update lists')).toBeDisabled();
    });

    test('keeps "Add the starting rows" as it was when the person comes back to the screen', async function ({ page }) {
        await openSetup(page, await finishedSite());
        await page.getByRole('checkbox', { name: 'Add the starting rows' }).check();
        await check(page);
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        await expect(screenTitle(page)).toHaveText('Home');
        await page.goBack();
        await expect(page.getByRole('checkbox', { name: 'Add the starting rows' })).toBeChecked();
        await expect(button(page, 'Create or update lists')).toBeEnabled();
    });

    test('a run that ends after the person came back moves the focus to the result, and one that ends while the focus is elsewhere is announced', async function ({ page }) {
        for (const focusIsElsewhere of [false, true]) {
            const standIn = await finishedSite();
            standIn.removeList('/Lists/tmSavedViews');
            await openSetup(page, standIn);
            await check(page);
            const letGo = await holdChanges(page);
            await button(page, 'Create or update lists').click();
            await page.getByRole('dialog').getByRole('button', { name: 'Create or update lists' }).click();
            await sidebar(page).getByRole('link', { name: 'Home' }).click();
            await expect(screenTitle(page)).toHaveText('Home');
            await page.goBack();
            await expect(heading(page, 'Creating and updating lists')).toBeVisible();
            const link = sidebar(page).getByRole('link', { name: 'People' });
            if (focusIsElsewhere) { await link.focus(); }
            letGo();
            await expect(heading(page, 'Result of the run')).toBeVisible({ timeout: 60000 });
            if (focusIsElsewhere) {
                await expect(link).toBeFocused();
                await expect(page.getByRole('status').filter({ hasText: 'List setup finished. The result is on this screen.' })).toHaveCount(1);
            } else {
                await expect(heading(page, 'Result of the run')).toBeFocused();
            }
            await page.unrouteAll({ behavior: 'ignoreErrors' });
        }
    });

    test('a person who is not a site owner cannot open it', async function ({ page }) {
        await openLocalSite(page, { hash: SCREEN });
        await appHasStarted(page);
        await expect(page.getByText('Only site owners can open this screen.')).toBeVisible();
        await expect(button(page, 'Check')).toHaveCount(0);
    });
});

// ### Remove Empty Lists ###

test.describe('Remove empty lists', function () {
    test('shows which lists would go and which stay, and changes nothing', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.addRow('/Lists/tmTagLinks', { Title: 'Made up' });
        await openSetup(page, standIn);
        await button(page, 'Find empty lists').click();
        await expect(heading(page, 'Lists with no rows')).toBeFocused();
        await expect(page.getByText(/^List setup can move \d+ lists and 1 document library to the recycle bin of this site:$/)).toBeVisible();
        await expect(page.getByText('Tag Links: It has 1 row.')).toBeVisible();
        await expect(page.getByText('Tags: Tag Links has a column that points to it.')).toBeVisible();
        expect(changesSent(standIn)).toEqual([]);
        await expectScanPasses(page);
    });

    test('asks with the address and the number of lists, moves them, and names what to delete from the recycle bins', async function ({ page }) {
        const standIn = await finishedSite();
        await openSetup(page, standIn);
        await button(page, 'Find empty lists').click();
        await button(page, 'Move 42 lists and 1 document library to the recycle bin').click();
        const dialog = page.getByRole('dialog', { name: 'Move the empty lists to the recycle bin?' });
        await expect(dialog).toContainText('42 lists and 1 document library');
        await expect(dialog).toContainText(SITE_URL);
        await page.setViewportSize({ width: 320, height: 640 });
        await expectNoSidewaysScrolling(dialog);
        await page.setViewportSize({ width: 1280, height: 720 });
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        expect(changesSent(standIn)).toEqual([]);
        await button(page, 'Move 42 lists and 1 document library to the recycle bin').click();
        await dialog.getByRole('button', { name: 'Move to the recycle bin' }).click();
        await expect(heading(page, 'Lists moved to the recycle bin')).toBeFocused({ timeout: 60000 });
        await expect(page.getByText('List setup moved 42 lists and 1 document library to the recycle bin of this site.')).toBeVisible();
        await expect(page.getByText(/^Before you create them again, delete them from the recycle bin of this site and then from the second-stage recycle bin\./)).toBeVisible();
        await expect(page.locator('#trackmaster-app .tm-name-list li')).toHaveCount(43);
        expect(standIn.allLists()).toEqual([]);
        // Home says so too, without a reload.
        await sidebar(page).getByRole('link', { name: 'Home' }).click();
        await expect(page.getByText('TrackMaster\'s lists are not on this site yet.')).toBeVisible();
    });

    test('the button that moves lists waits while a check runs', async function ({ page }) {
        const standIn = await finishedSite();
        await openSetup(page, standIn);
        await button(page, 'Find empty lists').click();
        const move = page.getByRole('button', { name: /to the recycle bin$/ });
        await expect(move).toBeEnabled();
        let letGo;
        const held = new Promise(function (resolve) { letGo = resolve; });
        await page.route(TENANT_ORIGIN + '/**/_api/web/lists**', async function (route) { await held; return route.fallback(); });
        await button(page, 'Check').click();
        await expect(move).toBeDisabled();
        letGo();
        await expect(heading(page, 'Result of the check')).toBeVisible({ timeout: 60000 });
        await expect(move).toBeEnabled();
    });

    test('names the lists to restore apart from the ones to delete, when a list stayed after one that it points to', async function ({ page }) {
        const standIn = await finishedSite();
        // People and Teams point to each other, so one of them moves first.
        const ids = [standIn.listAt('/Lists/tmTeams').id, standIn.listAt('/Lists/tmPeople').id];
        let moved = 0;
        standIn.failWhen(function (request) {
            const isOne = /recycle\(\)$/.test(request.path) && ids.some(function (id) { return request.path.indexOf(id) !== -1; });
            if (isOne) { moved += 1; }
            return isOne && moved > 1 ? { status: 500, text: 'Made up.' } : null;
        });
        await openSetup(page, standIn);
        await button(page, 'Find empty lists').click();
        await page.getByRole('button', { name: /to the recycle bin$/ }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Move to the recycle bin' }).click();
        await expect(heading(page, 'Lists moved to the recycle bin')).toBeVisible({ timeout: 60000 });
        await expect(page.getByText(/^Restore (it|them) from the recycle bin of this site, because a list that stayed needs (it|them):$/)).toBeVisible();
        const last = page.locator('#trackmaster-app .tm-name-list').last();
        const restore = await page.locator('#trackmaster-app .tm-restore .tm-name-list li').allTextContents();
        expect(restore.length).toBeGreaterThan(0);
        for (const line of restore) { await expect(last.getByText(line.split(':')[0], { exact: true })).toHaveCount(0); }
    });

    test('names the list whose columns it could not read, and offers no button that moves lists', async function ({ page }) {
        const standIn = await finishedSite();
        standIn.addList('/Lists/Workflow', { title: 'Workflow', hidden: true });
        const id = standIn.listAt('/Lists/Workflow').id;
        standIn.failWhen(function (request) { return request.path.indexOf(id) !== -1 ? { status: 403, text: 'Made up.' } : null; });
        await openSetup(page, standIn);
        await button(page, 'Find empty lists').click();
        await expect(heading(page, 'TrackMaster could not read the lists')).toBeFocused();
        await expect(page.getByText(/^TrackMaster could not read the columns of the hidden list "Workflow", so it does not know which lists that list needs\./)).toBeVisible();
        await expect(page.getByRole('button', { name: /to the recycle bin$/ })).toHaveCount(0);
        expect(changesSent(standIn)).toEqual([]);
    });

    test('says so when no list can go', async function ({ page }) {
        await openSetup(page, ownerStandIn());
        await button(page, 'Find empty lists').click();
        await expect(page.getByText('This site has no empty TrackMaster list that can be moved.')).toBeVisible();
        await expect(page.getByRole('button', { name: /to the recycle bin$/ })).toHaveCount(0);
    });

    test('a list that SharePoint refuses to move is named with the reason', async function ({ page }) {
        const standIn = await finishedSite();
        const id = standIn.listAt('/Lists/tmTodos').id;
        standIn.failWhen(function (request) { return request.path.indexOf(id) !== -1 && /recycle\(\)$/.test(request.path) ? { status: 500, text: 'A made-up reason.' } : null; });
        await openSetup(page, standIn);
        await button(page, 'Find empty lists').click();
        await page.getByRole('button', { name: /to the recycle bin$/ }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Move to the recycle bin' }).click();
        await expect(heading(page, 'Lists moved to the recycle bin')).toBeVisible({ timeout: 60000 });
        await expect(page.getByText(/^To-dos: SharePoint could not do what was asked \(HTTP 500\)/)).toBeVisible();
    });
});

// ### Home on a Site That Is Missing Lists ###

test.describe('Home', function () {
    test('on a site with no lists, sends a site owner to List setup', async function ({ page }) {
        await openLocalSite(page, { standIn: ownerStandIn() });
        await appHasStarted(page);
        await expect(page.getByText('TrackMaster\'s lists are not on this site yet.')).toBeVisible();
        await expect(page.getByText(NOT_BUILT)).toBeVisible();
        await expectScanPasses(page);
        await page.locator('#trackmaster-app').getByRole('link', { name: 'Open List setup' }).click();
        await expect(screenTitle(page)).toHaveText('List setup');
    });

    test('on a site with no lists, tells everyone else to ask a site owner', async function ({ page }) {
        await openLocalSite(page, { standIn: createStandIn() });
        await appHasStarted(page);
        await expect(page.getByText('TrackMaster is not set up on this site yet. Ask a site owner to finish the setup.')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Open List setup' })).toHaveCount(0);
    });

    test('on a site that is missing some lists, tells a site owner how many, and nobody else', async function ({ page }) {
        const standIn = await finishedSite();
        ['/Lists/tmSavedViews', '/Lists/tmTodos', '/Lists/tmTagLinks'].forEach(function (address) { standIn.removeList(address); });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page);
        await expect(page.getByText('This site is missing 3 lists.')).toBeVisible();
        // A person who is not a site owner sees no line, also after the app has read the lists.
        standIn.settings.siteMask = MASKS.member;
        standIn.requests.length = 0;
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page);
        await expect.poll(function () { return standIn.requests.some(function (request) { return /\/lists$/.test(request.path.split('?')[0]); }); }).toBe(true);
        await expect(page.getByText(NOT_BUILT)).toBeVisible();
        await page.waitForTimeout(300);
        await expect(page.locator('#trackmaster-app .tm-callout')).toHaveCount(0);
        await expect(page.getByText(/missing/)).toHaveCount(0);
        standIn.settings.siteMask = MASKS.fullControl;
        standIn.removeList('/tmRecordFiles');
        await openLocalSite(page, { standIn: standIn });
        await expect(page.getByText('This site is missing 3 lists and 1 document library.')).toBeVisible();
    });

    test('shows no line when every list is there, or when the read fails', async function ({ page }) {
        const standIn = await finishedSite();
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page);
        await expect(page.getByText(NOT_BUILT)).toBeVisible();
        await expect.poll(function () { return standIn.requests.some(function (request) { return /\/lists$/.test(request.path.split('?')[0]); }); }).toBe(true);
        await expect(page.locator('#trackmaster-app .tm-callout')).toHaveCount(0);
        standIn.failWhen(function (request) { return /\/lists$/.test(request.path.split('?')[0]) ? { status: 500, text: 'Made up.' } : null; });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page);
        await expect(page.getByText(NOT_BUILT)).toBeVisible();
        await expect(page.locator('#trackmaster-app .tm-callout')).toHaveCount(0);
    });
});

// ### Accessibility ###

test.describe('The List setup screen can be used by everyone', function () {
    // A site where the report has every kind of line.
    async function mixedSite() {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmSavedViews');
        fieldOf(standIn, '/Lists/tmTodos', 'ItemId').TypeAsString = 'Text';
        fieldOf(standIn, '/Lists/tmTodos', 'Status').DefaultValue = 'Done';
        standIn.listAt('/Lists/tmTeams').title = 'tmTeams';
        standIn.addList('/Lists/OldTeams', { title: 'Teams' });
        return standIn;
    }

    test('a scan finds nothing in either theme or in a high contrast palette', async function ({ page }) {
        await openSetup(page, await mixedSite());
        await expectScanPasses(page);
        await check(page);
        for (const look of [['calm', 'navy'], ['layered', 'sky'], ['layered', 'night'], ['calm', 'high-contrast-dark']]) {
            await page.locator('#trackmaster-app .tm-app').evaluate(function (app, values) { app.dataset.theme = values[0]; app.dataset.palette = values[1]; }, look);
            await expectScanPasses(page);
        }
    });

    test('works with the keyboard alone', async function ({ page }) {
        const standIn = await mixedSite();
        await openSetup(page, standIn);
        await button(page, 'Check').focus();
        await page.keyboard.press('Enter');
        await expect(heading(page, 'Result of the check')).toBeFocused({ timeout: 60000 });
        await page.keyboard.press('Shift+Tab');
        await expect(button(page, 'Create or update lists')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(button(page, 'Create or update lists')).toBeFocused();
        expect(changesSent(standIn)).toEqual([]);
    });

    test('has no sideways scrolling at 320 pixels or with text at 200%', async function ({ page }) {
        await openSetup(page, await mixedSite());
        await check(page);
        await button(page, 'Find empty lists').click();
        await expect(heading(page, 'Lists with no rows')).toBeVisible();
        await page.setViewportSize({ width: 320, height: 640 });
        let widths = await pageWidths(page);
        expect(widths.content).toBeLessThanOrEqual(widths.window);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.evaluate(function () { document.documentElement.style.fontSize = '200%'; });
        widths = await pageWidths(page);
        expect(widths.content).toBeLessThanOrEqual(widths.window);
    });
});
