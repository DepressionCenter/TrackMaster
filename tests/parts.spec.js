/*
This file is part of TrackMaster
tests/parts.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-14
Last Modified: 2026-12-15
Summary: Checks, in a browser, of the shared parts of the TrackMaster app on the parts page of the local
         test page: the dialog, the side panel, the messages, the table and the Tabulator grid next to
         it, the boxes of a form, the menu button, the tabs, the progress list, and the icons, each
         with the keyboard, and the accessibility scan of the whole page. The parts page is never in
         dist/, and the checks say so.
Notes: See README file for documentation and full license information.
       Every name here is made up.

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

const path = require('path');
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { openLocalSite, DIST_DIR } = require('./local-site');
const { readFolder } = require('./files');
const { WCAG_TAGS, watchConsole, appHasStarted, screenTitle, pageWidths } = require('./page-tools');

// The headings of the parts page, in order.
const SECTIONS = ['Header of a screen', 'Cards and badges', 'Your to-dos', 'People you worked with recently', 'Filter buttons', 'Messages', 'Dialog', 'Side panel', 'Table', 'Boxes of a form', 'Menu button', 'Tabs', 'Progress list', 'Icons'];

// Opens the parts page and waits for its screen and for the Tabulator grid.
async function openParts(page, options) {
    await openLocalSite(page, Object.assign({ parts: true, moduleLoader: true }, options || {}));
    await appHasStarted(page);
    await expect(screenTitle(page)).toHaveText('Parts');
    await expect(page.locator('.tabulator-row')).toHaveCount(6);
}

// The text of the element that has the keyboard focus.
function focusedText(page) {
    return page.evaluate(function () { return document.activeElement.textContent.trim(); });
}

test.describe('The parts page', function () {
    test('shows each part with made-up data, and is never in dist', async function ({ page }) {
        const problems = watchConsole(page);
        await openParts(page);
        await expect(page.locator('#trackmaster-app .tm-main h2')).toHaveText(SECTIONS);
        // Every icon of the table shows with its name.
        const names = await page.evaluate(function () { return window.TrackMaster.ui.iconNames(); });
        const icons = page.locator('#trackmaster-app .tm-parts-icons li');
        await expect(icons).toHaveCount(names.length);
        await expect(icons.locator('svg')).toHaveCount(names.length);
        await expect(icons).toHaveText(names);
        expect(problems).toEqual([]);

        const distFiles = Object.keys(readFolder(DIST_DIR));
        expect(distFiles.some(function (name) { return /parts/i.test(path.basename(name)); })).toBe(false);
    });

    test('passes the accessibility scan, with the dialog and the side panel open too', async function ({ page }) {
        await openParts(page);
        // The Tabulator grid is a library's own markup. The next check records what the scan finds in it.
        const scan = function () { return new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').exclude('.tabulator').analyze(); };
        expect((await scan()).violations).toEqual([]);
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        expect((await scan()).violations).toEqual([]);
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Open the dialog' }).click();
        expect((await scan()).violations).toEqual([]);
    });

    test('records what the accessibility scan finds in the Tabulator grid', async function ({ page }) {
        await openParts(page);
        const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('.tabulator').analyze();
        const found = scan.violations.map(function (violation) {
            return violation.id + ' (' + violation.impact + '): ' + violation.help + ', on ' + violation.nodes.length +
                (violation.nodes.length === 1 ? ' element' : ' elements');
        });
        test.info().annotations.push({ type: 'tabulator-scan', description: found.length === 0 ?
            'The scan finds nothing in the Tabulator grid.' : 'The scan finds these in the Tabulator grid: ' + found.join('; ') });
        console.log('Tabulator scan: ' + (found.length === 0 ? 'nothing found' : found.join('; ')));
    });

    test('needs no sideways scrolling in a window 320 pixels wide', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 800 });
        await openParts(page);
        const sizes = await pageWidths(page);
        expect(sizes.content).toBeLessThanOrEqual(sizes.window);
    });
});

test.describe('The header, the cards, and the filter buttons', function () {
    test('the header has one title, its numbers with their words, and a dash for a number that has not arrived', async function ({ page }) {
        await openParts(page);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        const numbers = page.locator('#trackmaster-app .tm-numbers > div');
        await expect(numbers).toHaveText(['people1,240', 'added this month18', 'with open to-dos\u2013Not known yet']);
        await expect(page.getByRole('button', { name: 'Add a person' })).toBeVisible();
    });

    test('a card is a region with its heading, and a badge is plain text', async function ({ page }) {
        await openParts(page);
        const card = page.getByRole('region', { name: 'Your to-dos' });
        await expect(card.getByRole('link', { name: 'All 12 to-dos' })).toBeVisible();
        await expect(card.locator('.tm-badge')).toHaveText(['Due today', 'Thursday']);
    });

    test('a filter button says whether it is on, and the count line says how many rows show', async function ({ page }) {
        await openParts(page);
        const filters = page.getByRole('group', { name: 'Role' });
        const count = page.locator('section[aria-labelledby="filters-title"] [role="status"]');
        await expect(filters.getByRole('button', { name: 'Teacher 2' })).toHaveAttribute('aria-pressed', 'true');
        await expect(filters.getByRole('button', { name: 'Nurse 1' })).toHaveAttribute('aria-pressed', 'false');
        await expect(count).toHaveText('2 of 6 people');
        await filters.getByRole('button', { name: 'Nurse 1' }).press('Enter');
        await expect(filters.getByRole('button', { name: 'Nurse 1' })).toHaveAttribute('aria-pressed', 'true');
        await expect(count).toHaveText('3 of 6 people');
        await filters.getByRole('button', { name: 'Nurse 1' }).click();
        await filters.getByRole('button', { name: 'Teacher 2' }).click();
        await expect(count).toHaveText('6 people');
        const words = await page.evaluate(function () {
            const ui = window.TrackMaster.ui;
            return [ui.countText(1, 1, 'person', 'people'), ui.countText(0, 0, 'person', 'people'), ui.countText(3, 3, 'person', 'people'),
                ui.countText(6, 1240, 'person', 'people'), ui.countText(0, 1, 'person', 'people')];
        });
        expect(words).toEqual(['1 person', '0 people', '3 people', '6 of 1,240 people', '0 of 1 person']);
    });
});

test.describe('The dialog', function () {
    test('keeps the keyboard inside it, closes with Escape, and puts the focus back on the button that opened it', async function ({ page }) {
        await openParts(page);
        const opener = page.getByRole('button', { name: 'Open the dialog' });
        await opener.click();
        const dialog = page.getByRole('dialog', { name: 'Add a person' });
        await expect(dialog).toBeVisible();
        expect(await focusedText(page)).toBe('Close');
        // Tab goes around the dialog's controls and never reaches the screen behind it. Between
        // the last control and the first, the browser gives the focus to the page itself for a moment.
        for (let count = 0; count < 6; count++) {
            await page.keyboard.press('Tab');
            expect(await dialog.evaluate(function (element) {
                const active = document.activeElement;
                return element.contains(active) ? 'inside' : (active === document.body ? 'page' : 'outside');
            })).not.toBe('outside');
        }
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        expect(await focusedText(page)).toBe('Open the dialog');

        // The Close button and the Cancel button close it too, and the body starts empty each time.
        await opener.click();
        await dialog.getByLabel('Full name').fill('Alex Example');
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(dialog).toBeHidden();
        await opener.click();
        await expect(dialog.getByLabel('Full name')).toHaveValue('');
        await dialog.getByRole('button', { name: 'Close' }).click();
        await expect(dialog).toBeHidden();
        expect(await focusedText(page)).toBe('Open the dialog');

        // A value typed in the dialog reaches the screen.
        await opener.click();
        await dialog.getByLabel('Full name').fill('Sam Sample');
        await dialog.getByRole('button', { name: 'Add' }).click();
        await expect(page.getByText('The dialog would have added Sam Sample.', { exact: true })).toBeVisible();
    });
});

test.describe('The side panel', function () {
    test('takes the focus, has a link to the full page, closes with Escape, and gives the focus back', async function ({ page }) {
        await openParts(page);
        const opener = page.getByRole('button', { name: 'Open the side panel' });
        await opener.click();
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        await expect(panel).toBeVisible();
        expect(await focusedText(page)).toBe('Meeting with Alex Example');
        await expect(panel.getByRole('link', { name: 'Open full page' })).toHaveAttribute('href', '#tm/people');
        // The screen stays behind the panel.
        await expect(screenTitle(page)).toHaveText('Parts');
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        expect(await focusedText(page)).toBe('Open the side panel');

        await opener.click();
        await panel.getByRole('button', { name: 'Close' }).click();
        await expect(panel).toBeHidden();
        expect(await focusedText(page)).toBe('Open the side panel');
    });

    test('closes with Escape from the screen behind it too, and then leaves the focus where it is', async function ({ page }) {
        await openParts(page);
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        await expect(panel).toBeVisible();
        const behind = page.getByRole('button', { name: 'Open the dialog' });
        await behind.focus();
        await expect(panel).toBeVisible();
        // Escape closes a dialog first, and the panel stays.
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog', { name: 'Add a person' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: 'Add a person' })).toHaveCount(0);
        await expect(panel).toBeVisible();
        await expect(behind).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);
        await expect(behind).toBeFocused();
    });

    test('closes in a narrow window when the keyboard focus leaves it', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 700 });
        await openParts(page);
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        await expect(panel).toBeVisible();
        // The Tab key goes through the panel, and the panel closes when the focus gets to the screen.
        for (let count = 0; count < 20 && await panel.count() > 0; count++) { await page.keyboard.press('Tab'); }
        await expect(panel).toHaveCount(0);
        // The focus goes on to the next control, and not back to the button that opened the panel.
        await expect(page.getByRole('button', { name: 'Open the side panel' })).not.toBeFocused();
        expect(await page.evaluate(function () {
            const box = document.activeElement.getBoundingClientRect();
            const seen = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height, 40) / 2);
            return document.activeElement !== document.body && document.activeElement.contains(seen);
        })).toBe(true);
    });

    for (const width of [320, 1280]) {
        test('stays open after a click on its text in a window ' + width + ' pixels wide, and gives the focus back', async function ({ page }) {
            await page.setViewportSize({ width: width, height: 700 });
            await openParts(page);
            const opener = page.getByRole('button', { name: 'Open the side panel' });
            await opener.click();
            const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
            await panel.locator('p').first().click();
            await expect(panel).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(panel).toHaveCount(0);
            await expect(opener).toBeFocused();
        });
    }

    test('keeps what the person typed in it, and lets a label change its check box, in a narrow window', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 700 });
        await openLocalSite(page);
        await appHasStarted(page);
        // A screen with a form in the panel, which is the last thing on the screen.
        await page.evaluate(function () {
            const h = window.preact.h;
            const ui = window.TrackMaster.ui;
            window.TrackMaster.screens.add({
                address: 'panel-check', title: 'Panel check', view: function () {
                    const state = window.preactHooks.useState(true);
                    return h('div', null, h('h1', null, 'Panel check'), h('button', { type: 'button' }, 'Behind the panel'),
                        h(ui.SidePanel, { open: state[0], title: 'Example form', onClose: function () { state[1](false); } },
                            h('p', null, 'Type a note.'), h(ui.Field, { label: 'Note' }), h(ui.Field, { label: 'Send a copy', type: 'checkbox' })));
                }
            });
            window.TrackMaster.screens.open('panel-check');
        });
        const panel = page.getByRole('dialog', { name: 'Example form' });
        await panel.getByRole('textbox', { name: /^Note/ }).fill('A made-up note');
        await panel.getByText('Type a note.').click();
        await panel.getByText('Send a copy').click();
        await expect(panel.getByRole('checkbox')).toBeChecked();
        await expect(panel.getByRole('textbox', { name: /^Note/ })).toHaveValue('A made-up note');
        // After the last control the focus leaves the page, and the panel closes when it comes back.
        for (let count = 0; count < 6 && await panel.count() > 0; count++) { await page.keyboard.press('Tab'); }
        await expect(panel).toHaveCount(0);
    });

    test('gets the focus when the window becomes narrow while the focus is behind it', async function ({ page }) {
        await openParts(page);
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        await page.getByRole('button', { name: 'Open the dialog' }).focus();
        await page.setViewportSize({ width: 640, height: 480 });
        await expect(page.getByRole('heading', { name: 'Meeting with Alex Example' })).toBeFocused();
        // The same when the focus is in the sidebar, which a narrow window does not show.
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.getByRole('button', { name: 'Collapse sidebar' }).focus();
        await page.setViewportSize({ width: 640, height: 480 });
        await expect(page.getByRole('heading', { name: 'Meeting with Alex Example' })).toBeFocused();
        await page.setViewportSize({ width: 1280, height: 720 });
        await expect(page.getByRole('heading', { name: 'Meeting with Alex Example' })).toBeFocused();
    });

    test('the box that a person types in keeps the focus when the window changes its width', async function ({ page }) {
        await openParts(page);
        await page.getByRole('button', { name: 'Collapse sidebar' }).focus();
        await page.setViewportSize({ width: 640, height: 720 });
        await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
        const notes = page.getByRole('textbox', { name: /^Notes/ });
        await notes.click();
        await page.keyboard.type('first ');
        await page.setViewportSize({ width: 1280, height: 720 });
        await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
        await page.keyboard.type('second');
        await expect(notes).toHaveValue('first second');
    });

    test('covers the whole width of a narrow window', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 700 });
        await openParts(page);
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        const width = await page.getByRole('dialog', { name: 'Meeting with Alex Example' }).evaluate(function (element) {
            return element.getBoundingClientRect().width;
        });
        expect(width).toBe(320);
    });
});

test.describe('Messages', function () {
    test('each kind has its word for screen readers, and an error is an alert', async function ({ page }) {
        await openParts(page);
        const messages = page.locator('#trackmaster-app .tm-callout');
        await expect(messages).toHaveCount(4);
        await expect(messages.nth(0)).toContainText('Note: This is a note.');
        await expect(messages.nth(1)).toContainText('Done: Saved');
        await expect(messages.nth(1)).toHaveAttribute('role', 'status');
        await expect(messages.nth(2)).toContainText('Warning: This person has no email address.');
        await expect(messages.nth(3)).toContainText('Error: TrackMaster could not save the row');
        await expect(messages.nth(3)).toHaveAttribute('role', 'alert');
        await expect(messages.nth(3).getByRole('button', { name: 'Try again' })).toBeVisible();
    });
});

test.describe('The table', function () {
    test('names each row, sorts by a column heading, and says when it has no rows', async function ({ page }) {
        await openParts(page);
        const table = page.getByRole('table', { name: 'People at made-up schools' });
        await expect(table.locator('tbody th[scope="row"]')).toHaveCount(6);
        await expect(table.locator('thead th').nth(0)).toHaveAttribute('aria-sort', 'ascending');
        await expect(table.locator('tbody tr').first()).toContainText('Alex Example');

        await table.getByRole('button', { name: 'Students' }).click();
        await expect(table.locator('thead th').nth(3)).toHaveAttribute('aria-sort', 'ascending');
        await expect(table.locator('thead th').nth(0)).not.toHaveAttribute('aria-sort', /.+/);
        await expect(table.locator('tbody tr').first()).toContainText('Morgan Pretend');
        await table.getByRole('button', { name: 'Students' }).click();
        await expect(table.locator('thead th').nth(3)).toHaveAttribute('aria-sort', 'descending');
        await expect(table.locator('tbody tr').first()).toContainText('Jordan Placeholder');

        // The scrolling box of the table has a name and can take the keyboard focus.
        const region = page.getByRole('region', { name: 'People at made-up schools' });
        await expect(region).toHaveAttribute('tabindex', '0');
        await expect(page.getByText('No one has been added yet.', { exact: true })).toBeVisible();
    });

    test('the Tabulator grid shows the same rows, and the check records what the keyboard reaches', async function ({ page }) {
        await openParts(page);
        const grid = page.locator('.tabulator');
        await expect(grid).toHaveCount(1);
        await expect(grid.locator('.tabulator-row')).toHaveCount(6);
        await expect(grid.locator('.tabulator-col-title')).toHaveText(['Name', 'School', 'Role', 'Students']);
        // Tab from the heading before the grid, and note which parts of the grid get the focus.
        await page.locator('#tabulator-title').evaluate(function (element) { element.setAttribute('tabindex', '-1'); element.focus(); });
        const reached = [];
        for (let count = 0; count < 8; count++) {
            await page.keyboard.press('Tab');
            const inGrid = await page.evaluate(function () {
                const element = document.activeElement;
                const grid = document.querySelector('.tabulator');
                return grid && grid.contains(element) ? element.className : null;
            });
            if (inGrid === null) { break; }
            reached.push(inGrid);
        }
        const keyboardResult = reached.length === 0 ?
            'The Tab key reaches no part of the Tabulator grid: not its column headings, which sort, and not its rows.' :
            'The Tab key reaches these parts of the Tabulator grid: ' + reached.join(', ');
        test.info().annotations.push({ type: 'tabulator-keyboard', description: keyboardResult });
        console.log('Tabulator keyboard: ' + keyboardResult);
        // Sorting by a column heading works with the pointer.
        await grid.locator('.tabulator-col-title', { hasText: 'Name' }).click();
        await expect(grid.locator('.tabulator-row').first()).toContainText('Alex Example');
    });
});

test.describe('The boxes of a form', function () {
    test('each box has its label, its hint, and its error, and the error goes when the value is typed', async function ({ page }) {
        await openParts(page);
        const form = page.locator('#trackmaster-app .tm-parts-section').filter({ hasText: 'Boxes of a form' });
        const name = form.getByLabel('Full name');
        await expect(name).toHaveAttribute('aria-required', 'true');
        await expect(name).toHaveAttribute('aria-invalid', 'true');
        await expect(name).toHaveAccessibleDescription('Enter the person\'s full name.');
        await name.fill('Alex Example');
        await expect(name).not.toHaveAttribute('aria-invalid', /.+/);
        await expect(form.getByText('Enter the person\'s full name.')).toHaveCount(0);

        const email = form.getByLabel('Email address (optional)');
        await expect(email).toHaveValue('alex@example.org');
        await expect(email).toHaveAccessibleDescription('The address the person uses most.');
        await expect(form.getByLabel('Join date (optional)')).toHaveValue('2026-12-14');
        await expect(form.getByLabel('Contact type (optional)')).toHaveValue('Faculty');
        await form.getByLabel('Contact type (optional)').selectOption('Staff');
        await expect(form.getByLabel('Contact type (optional)')).toHaveValue('Staff');
        await form.getByLabel('Notes (optional)').fill('A note.');
        await expect(form.getByLabel('Notes (optional)')).toHaveValue('A note.');
        const active = form.getByLabel('Active');
        await expect(active).toBeChecked();
        await active.click();
        await expect(active).not.toBeChecked();
        await expect(form.getByLabel('Row number')).toHaveAttribute('readonly', '');
        await expect(form.getByLabel('Row number')).toHaveAccessibleDescription('SharePoint gives this number.');
        await expect(form.getByLabel('Team')).toBeDisabled();
    });
});

test.describe('The menu button', function () {
    test('opens with a click or the Down arrow, moves with the arrow keys past a choice that cannot be used, closes with Escape, and tells the screen the choice', async function ({ page }) {
        await openParts(page);
        const button = page.getByRole('button', { name: 'Current team' });
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await button.click();
        const menu = page.getByRole('menu', { name: 'Current team' });
        await expect(menu).toBeVisible();
        await expect(menu.getByRole('menuitem')).toHaveText(['Outreach', 'Past team', 'Peer-to-Peer', 'Profile settings']);
        await expect(menu.getByRole('menuitem', { name: 'Past team' })).toBeDisabled();
        expect(await focusedText(page)).toBe('Outreach');
        // The Down arrow skips the choice that cannot be used, in both directions.
        await page.keyboard.press('ArrowDown');
        expect(await focusedText(page)).toBe('Peer-to-Peer');
        await page.keyboard.press('ArrowUp');
        expect(await focusedText(page)).toBe('Outreach');
        await page.keyboard.press('End');
        expect(await focusedText(page)).toBe('Profile settings');
        await page.keyboard.press('ArrowDown');
        expect(await focusedText(page)).toBe('Outreach');
        await page.keyboard.press('ArrowUp');
        expect(await focusedText(page)).toBe('Profile settings');
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        expect(await focusedText(page)).toBe('Current team');

        await page.keyboard.press('ArrowUp');
        await expect(menu).toBeVisible();
        expect(await focusedText(page)).toBe('Profile settings');
        await expect(menu.getByRole('menuitem', { name: 'Profile settings' })).toHaveAttribute('href', '#tm/settings');
        await page.keyboard.press('Home');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(menu).toBeHidden();
        await expect(page.getByText('You chose Peer-to-Peer.', { exact: true })).toBeVisible();
        expect(await focusedText(page)).toBe('Current team');

        // A click outside closes it.
        await button.click();
        await expect(menu).toBeVisible();
        await page.getByRole('heading', { name: 'Menu button' }).click();
        await expect(menu).toBeHidden();
    });
});

test.describe('A click that chooses nothing in an open menu', function () {
    test('leaves the menu open, with the keyboard in it', async function ({ page }) {
        await openParts(page);
        const button = page.getByRole('button', { name: 'Current team' });
        const menu = page.getByRole('menu', { name: 'Current team' });
        await button.click();
        await menu.getByRole('menuitem', { name: 'Past team' }).click({ force: true });
        await expect(menu).toBeVisible();
        await page.keyboard.press('ArrowDown');
        await expect(menu.getByRole('menuitem').first()).toBeFocused();
        // Escape closes it also while the focus is on its button.
        await button.focus();
        await expect(menu).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menu).toHaveCount(0);
        await expect(button).toBeFocused();
    });
});

test.describe('Tabs', function () {
    test('move with the arrow keys and show one panel at a time', async function ({ page }) {
        await openParts(page);
        const tablist = page.getByRole('tablist', { name: 'Parts of Alex Example' });
        await expect(tablist.getByRole('tab')).toHaveText(['Overview', 'History3', 'Files0']);
        await expect(tablist.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('tabpanel')).toHaveCount(1);
        await expect(page.getByRole('tabpanel', { name: 'Overview' })).toContainText('Alex Example is a counselor');

        await tablist.getByRole('tab', { name: 'Overview' }).focus();
        await page.keyboard.press('ArrowRight');
        await expect(tablist.getByRole('tab', { name: 'History 3' })).toHaveAttribute('aria-selected', 'true');
        expect(await focusedText(page)).toBe('History3');
        await expect(page.getByRole('tabpanel', { name: 'History 3' })).toContainText('Three made-up interactions.');
        await page.keyboard.press('End');
        await expect(page.getByRole('tabpanel', { name: 'Files 0' })).toContainText('No files yet.');
        await page.keyboard.press('ArrowRight');
        await expect(tablist.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Home');
        await page.keyboard.press('ArrowLeft');
        await expect(tablist.getByRole('tab', { name: 'Files 0' })).toHaveAttribute('aria-selected', 'true');
        // The open tab is the one in the Tab order.
        await expect(tablist.getByRole('tab', { name: 'Files 0' })).toHaveAttribute('tabindex', '0');
        await expect(tablist.getByRole('tab', { name: 'Overview' })).toHaveAttribute('tabindex', '-1');
        await tablist.getByRole('tab', { name: 'History 3' }).click();
        await expect(page.getByRole('tabpanel', { name: 'History 3' })).toBeVisible();
    });
});

test.describe('The progress list', function () {
    test('says where the job is, and marks each step as done, skipped, or failed', async function ({ page }) {
        await openParts(page);
        const group = page.getByRole('group', { name: 'List setup' });
        const line = group.getByRole('status');
        await expect(line).toHaveText('Waiting to start. 5 steps.');
        await expect(group.getByRole('listitem')).toHaveText([
            'Waiting: Check the site', 'Waiting: Create the list tmExample', 'Waiting: Add the column Status',
            'Waiting: Add the starting rows', 'Waiting: Check the counts'
        ]);

        await page.getByRole('button', { name: 'Run the steps', exact: true }).click();
        await expect(line).toHaveText('Step 1 of 5: Check the site');
        await expect(line).toHaveText('Finished 5 steps.', { timeout: 10000 });
        await expect(group.getByRole('listitem').nth(2)).toHaveText('Skipped: Add the column StatusThe column was already there.');
        await expect(group.getByRole('listitem').nth(3)).toHaveText('Done: Add the starting rows12 rows added');

        await page.getByRole('button', { name: 'Run the steps with a failure' }).click();
        await expect(line).toHaveText('Step 4 of 5 failed: Add the starting rows', { timeout: 10000 });
        await expect(group.getByRole('listitem').nth(3)).toHaveText('Failed: Add the starting rowsSharePoint did not accept the column (HTTP 400).');
        await expect(group.getByRole('listitem').nth(4)).toHaveText('Waiting: Check the counts');
    });
});
