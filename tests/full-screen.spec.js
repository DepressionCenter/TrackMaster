/*
This file is part of TrackMaster
tests/full-screen.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-15
Last Modified: 2026-12-15
Summary: Checks, in a browser, of the app's full screen on the local test page, which has pretend
         SharePoint bars around the app: what the app covers, what the keyboard reaches, the way out
         of full screen, the way to edit the page, and what happens when SharePoint changes the page.
Notes: See README file for documentation and full license information.
       Run the build first. See tests/playwright.config.js for how to run the checks.
       The bars come from tests/sharepoint-bars.js. They imitate SharePoint's own elements, which
       Microsoft does not document, so a test site has to show that the real ones work the same way.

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
const { openLocalSite, TENANT_ORIGIN, PAGE_URL } = require('./local-site');
const { createStandIn } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { WCAG_TAGS, watchConsole, appHasStarted, screenTitle, sidebar, pageWidths, personButton } = require('./page-tools');

// Opens the app with the pretend SharePoint bars around it. The signed-in person is a site owner
// when owner is true.
async function openWithBars(page, options) {
    const given = options || {};
    await openLocalSite(page, Object.assign({ bars: true, standIn: given.owner ? createStandIn({ owners: [3, 7] }) : createStandIn() }, given));
    await appHasStarted(page);
}

// Where the app is in the window, whether it covers it, and which of the bars are out of reach.
function state(page) {
    return page.evaluate(function () {
        const app = document.querySelector('#trackmaster-app .tm-app');
        const box = app ? app.getBoundingClientRect() : null;
        const corners = [[4, 4], [innerWidth - 4, 4], [4, innerHeight - 4], [innerWidth - 4, innerHeight - 4]];
        return {
            covers: !!app && corners.every(function (corner) { return app.contains(document.elementFromPoint(corner[0], corner[1])); }),
            top: box ? Math.round(box.top) : null,
            inert: ['SuiteNavWrapper', 'spSiteHeader', 'spCommandBar'].map(function (id) { return document.getElementById(id).inert; }),
            inertCount: document.querySelectorAll('[inert]').length
        };
    });
}

const COVERING = { covers: true, top: 0, inert: [true, true, true], inertCount: expect.any(Number) };
const IN_PLACE = { covers: false, top: 156, inert: [false, false, false], inertCount: 0 };

// Waits for the next two frames, in which the app answers a change of the page.
function twoFrames(page) {
    return page.evaluate(function () {
        return new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); });
    });
}

// Changes the address without loading the page, as SharePoint does, and then something on the page.
function changeAddress(page, search) {
    return page.evaluate(function (query) {
        window.history.pushState(null, '', window.location.pathname + query);
        document.querySelector('.pretend-scroll').appendChild(document.createElement('div'));
    }, search);
}

// Adds a box above the app, with a button that closes it. A row is a first part of the box with
// its own height, as the heading of a panel is. The box goes into the element that the selector
// place names, or right into the body.
function addAbove(page, id, style, row, place) {
    return page.evaluate(function (input) {
        const box = document.createElement('div');
        box.id = input.id;
        box.style.cssText = 'position: fixed; background: #fff2b3; z-index: 1000001; ' + input.style;
        const part = box.appendChild(document.createElement('div'));
        part.style.height = input.row || '100%';
        const close = part.appendChild(document.createElement('button'));
        close.textContent = 'Close ' + input.id;
        close.addEventListener('click', function () { box.remove(); });
        document.querySelector(input.place || 'body').appendChild(box);
    }, { id: id, style: style, row: row, place: place });
}
// The style of a bar of an organization's own, 40 pixels high.
const BAR = 'top: 0; left: 0; right: 0; height: 40px';

// How far the app is from the top of the window, in pixels.
async function appTop(page) {
    return (await state(page)).top;
}

test.describe('The app in full screen', function () {
    test('covers the window from the start, and the accessibility scan of the whole page passes', async function ({ page }) {
        const problems = watchConsole(page);
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        // The toolbar gets its Edit button late, and it is out of reach too.
        await expect(page.locator('#spCommandBar button')).toHaveCount(1);
        expect(await state(page)).toEqual(COVERING);
        const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
        expect(scan.violations).toEqual([]);
        expect(problems).toEqual([]);
    });

    test('keeps the Tab key inside the app, so the focus is never behind it', async function ({ page }) {
        await openWithBars(page, { owner: true });
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.locator('#trackmaster-app .tm-skip').focus();
        const reached = [];
        for (let count = 0; count < 40; count++) {
            await page.keyboard.press('Tab');
            reached.push(await page.evaluate(function () {
                const active = document.activeElement;
                // After its last control, the browser gives the focus to the page itself for a moment.
                if (active === document.body) { return 'page'; }
                // SharePoint's Copilot button is drawn above the app, so people see it.
                if (active.dataset.automationId === 'copilot-dab-button') { return 'above'; }
                return document.getElementById('trackmaster-app').contains(active) ? 'app' : 'behind: ' + (active.id || active.textContent);
            }));
        }
        expect(reached.filter(function (place) { return place.indexOf('behind') === 0; })).toEqual([]);
        expect(reached.filter(function (place) { return place === 'app'; }).length).toBeGreaterThan(20);
        expect(reached).toContain('above');
    });

    test('does nothing while the page is quiet, so it never answers its own changes without end', async function ({ page }) {
        await page.addInitScript(function () {
            const real = window.requestAnimationFrame;
            window.framesAsked = 0;
            window.requestAnimationFrame = function (action) { window.framesAsked++; return real.call(window, action); };
        });
        await openWithBars(page);
        await addAbove(page, 'pretend-bar', BAR);
        await expect.poll(function () { return appTop(page); }).toBe(40);
        for (const name of ['Exit full screen', 'Full screen']) {
            const frames = await page.evaluate(async function () {
                await new Promise(function (resolve) { setTimeout(resolve, 500); });
                const before = window.framesAsked;
                await new Promise(function (resolve) { setTimeout(resolve, 700); });
                return window.framesAsked - before;
            });
            expect(frames).toBe(0);
            await page.getByRole('button', { name: name, exact: true }).click();
        }
    });

    test('leaves with Exit full screen, stays that way in the tab, and comes back with Full screen', async function ({ page }) {
        await openWithBars(page);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        // The button that was selected keeps the focus and now says the other choice.
        await expect(page.getByRole('button', { name: 'Full screen', exact: true })).toBeFocused();
        // SharePoint's own controls work again.
        await page.getByRole('textbox', { name: 'Comment' }).fill('A made-up comment');

        await page.reload();
        await appHasStarted(page);
        expect(await state(page)).toEqual(IN_PLACE);
        await page.getByRole('button', { name: 'Full screen', exact: true }).click();
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.reload();
        await appHasStarted(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
    });

    test('has Exit full screen in the drawer of a narrow window', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 700 });
        await openWithBars(page);
        await page.getByRole('button', { name: 'Menu', exact: true }).click();
        await sidebar(page).getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
    });

    test('works when the browser refuses the storage of the tab', async function ({ page }) {
        await page.addInitScript(function () {
            Object.defineProperty(window, 'sessionStorage', { get: function () { throw new Error('refused'); } });
        });
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
    });

    test('works when the browser lets the app read the storage of the tab and not write to it', async function ({ page }) {
        await page.addInitScript(function () {
            Storage.prototype.setItem = function () { throw new Error('full'); };
        });
        await openWithBars(page);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        await page.getByRole('button', { name: 'Full screen', exact: true }).click();
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
    });

    test('starts a new screen at its top', async function ({ page }) {
        await openWithBars(page);
        // Both screens are taller than the window, so the app could stay scrolled in the second one.
        await page.evaluate(function () {
            ['Long one', 'Long two'].forEach(function (title) {
                window.TrackMaster.screens.add({
                    address: title.toLowerCase().replace(' ', '-'), title: title, view: function () {
                        return window.preact.h('div', { style: { height: '6000px' } }, window.preact.h('h1', null, title));
                    }
                });
            });
            window.TrackMaster.screens.open('long-one');
        });
        await expect(screenTitle(page)).toHaveText('Long one');
        const app = page.locator('#trackmaster-app .tm-app');
        await app.evaluate(function (element) { element.scrollTop = 3000; });
        expect(await app.evaluate(function (element) { return element.scrollTop; })).toBe(3000);
        await page.evaluate(function () { window.TrackMaster.screens.open('long-two'); });
        await expect(screenTitle(page)).toHaveText('Long two');
        await expect.poll(function () { return app.evaluate(function (element) { return element.scrollTop; }); }).toBe(0);
    });

    test('goes back into the page on paper, so that every page prints', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.emulateMedia({ media: 'print' });
        const app = page.locator('#trackmaster-app .tm-app');
        expect(await app.evaluate(function (element) { return getComputedStyle(element).position; })).toBe('static');
        // A dark palette prints as dark text, because a browser leaves dark backgrounds out.
        const dark = await page.evaluate(function () {
            return window.TrackMaster.look.palettes.filter(function (palette) { return palette.dark; }).map(function (palette) { return palette.id; });
        });
        expect(dark.length).toBeGreaterThan(0);
        for (const palette of dark) {
            await page.evaluate(function (id) { return window.TrackMaster.look.choose({ palette: id }); }, palette);
            await expect(app).toHaveAttribute('data-palette', palette);
            expect(await app.evaluate(function (element) { return getComputedStyle(element).color; }), palette).toBe('rgb(0, 0, 0)');
        }
    });
});

test.describe('What the app does not cover', function () {
    test('a failed start leaves the page as it is', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        await page.route(TENANT_ORIGIN + '/**/_api/web/currentuser*', function (route) {
            return route.fulfill({ status: 403, contentType: 'application/json', body: '{"odata.error":{"message":{"value":"Access denied."}}}' });
        });
        await page.goto(PAGE_URL);
        await expect(page.getByRole('alert')).toBeVisible();
        expect((await state(page)).covers).toBe(false);
        expect((await state(page)).inertCount).toBe(0);
    });

    test('a panel that SharePoint opens above the app stays in reach, and a part it adds behind the app does not', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.evaluate(function () {
            const layer = document.createElement('div');
            const panel = document.createElement('div');
            panel.className = 'pretend-panel';
            const close = document.createElement('button');
            close.textContent = 'Close the panel';
            close.addEventListener('click', function () { layer.remove(); });
            panel.appendChild(close);
            layer.appendChild(panel);
            document.getElementById('pretend-panels').appendChild(layer);
            const late = document.createElement('div');
            late.id = 'pretend-late';
            late.innerHTML = '<button>Late button</button>';
            document.querySelector('.pretend-scroll').appendChild(late);
        });
        await expect.poll(function () { return page.evaluate(function () { return document.getElementById('pretend-late').inert; }); }).toBe(true);
        expect(await page.evaluate(function () { return document.getElementById('pretend-panels').inert; })).toBe(false);
        await page.getByRole('button', { name: 'Close the panel' }).click();
        await expect(page.getByRole('button', { name: 'Close the panel' })).toHaveCount(0);
    });

    test('a panel that opens inside a covered part comes back in reach, and an announcement is never covered', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        await page.addInitScript(function () {
            document.addEventListener('DOMContentLoaded', function () {
                const host = document.createElement('div');
                host.id = 'pretend-host';
                host.appendChild(document.createElement('button')).textContent = 'Behind the app';
                document.body.appendChild(host);
                const announcement = document.createElement('div');
                announcement.id = 'pretend-announcement';
                announcement.setAttribute('role', 'status');
                announcement.textContent = 'Saved';
                document.body.appendChild(announcement);
            });
        });
        await page.goto(PAGE_URL);
        await appHasStarted(page);
        const inert = function (id) { return page.evaluate(function (name) { return document.getElementById(name).inert; }, id); };
        await expect.poll(function () { return inert('pretend-host'); }).toBe(true);
        expect(await inert('pretend-announcement')).toBe(false);
        await page.evaluate(function () {
            const panel = document.createElement('div');
            panel.className = 'pretend-panel';
            panel.appendChild(document.createElement('button')).textContent = 'In the panel';
            document.getElementById('pretend-host').appendChild(panel);
        });
        await expect.poll(function () { return inert('pretend-host'); }).toBe(false);
        await page.getByRole('button', { name: 'In the panel' }).click();
        // When the panel closes, the part is behind the app again.
        await page.evaluate(function () { document.querySelector('.pretend-panel').remove(); });
        await expect.poll(function () { return inert('pretend-host'); }).toBe(true);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
    });

    test('the keyboard focus moves into the app when the app covers the control that had it', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        // The answer about the signed-in person arrives late, so there is time to move the focus.
        await page.route(TENANT_ORIGIN + '/**/_api/web/currentuser*', async function (route) {
            await new Promise(function (resolve) { setTimeout(resolve, 800); });
            await route.fallback();
        });
        await page.goto(PAGE_URL);
        await page.getByRole('button', { name: 'App launcher' }).focus();
        await appHasStarted(page);
        await expect(page.locator('#tm-main')).toBeFocused();
    });

    test('the app starts under a bar that is drawn above it', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        await page.addInitScript(function () {
            document.addEventListener('DOMContentLoaded', function () {
                const bar = document.createElement('div');
                bar.id = 'pretend-notice';
                bar.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; height: 40px; background: #fff2b3; z-index: 1000001';
                bar.appendChild(document.createElement('button')).textContent = 'Close the notice';
                document.body.appendChild(bar);
            });
        });
        await page.goto(PAGE_URL);
        await appHasStarted(page);
        await expect.poll(async function () { return (await state(page)).top; }).toBe(40);
        expect(await page.evaluate(function () { return document.getElementById('pretend-notice').inert; })).toBe(false);
        await page.getByRole('button', { name: 'Close the notice' }).click();
    });

    test('the app moves when a bar above it arrives late or closes, and stays for a panel or a notice', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        const top = async function () { return (await state(page)).top; };
        await addAbove(page, 'pretend-late-bar', 'top: 0; left: 0; right: 0; height: 64px');
        await expect.poll(top).toBe(64);
        await page.getByRole('button', { name: 'Close pretend-late-bar' }).click();
        await expect.poll(top).toBe(0);
        // Each of these has a part at the top of the window that is as low as a bar.
        await addAbove(page, 'pretend-notice', 'top: 0; left: calc(50% - 150px); width: 300px; height: 60px');
        await addAbove(page, 'pretend-side-panel', 'top: 0; right: 0; bottom: 0; width: 400px', '62px');
        await addAbove(page, 'pretend-wide-panel', 'top: 0; right: 0; bottom: 0; left: 0', '62px');
        for (const id of ['pretend-wide-panel', 'pretend-side-panel', 'pretend-notice']) {
            await twoFrames(page);
            expect(await top(), id).toBe(0);
            await page.getByRole('button', { name: 'Close ' + id }).click();
        }
        await twoFrames(page);
        expect(await state(page)).toEqual(COVERING);
    });

    test('the app finds a bar that arrives inside a part that it already covers', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        // The site header is deep in the page, and it is out of reach by now.
        await addAbove(page, 'pretend-late-bar', BAR, null, '#spSiteHeader');
        await expect.poll(function () { return appTop(page); }).toBe(40);
        // Only the bar is in reach, and the rest of the header is not.
        expect(await page.evaluate(function () { return document.querySelector('#spSiteHeader button:not([id="pretend-late-bar"] *)').closest('[inert]') !== null; })).toBe(true);
        await page.getByRole('button', { name: 'Close pretend-late-bar' }).click();
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
    });

    test('a bar that draws something below its own box does not stop the app', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 640 });
        await openWithBars(page);
        await expect.poll(async function () { return (await state(page)).covers; }).toBe(true);
        // The text takes more lines than the bar has room for, and a shadow is under another bar.
        await addAbove(page, 'pretend-bar', BAR);
        await page.evaluate(function () {
            const text = document.createElement('span');
            text.textContent = 'This made-up sentence is too long for one line of a bar in a window that is this narrow.';
            document.querySelector('#pretend-bar button').before(text);
        });
        await expect.poll(function () { return appTop(page); }).toBe(40);
        await page.getByRole('button', { name: 'Close pretend-bar' }).click({ force: true });
        await page.evaluate(function () {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync('#pretend-shadow::after { content: ""; position: absolute; top: 100%; left: 0; right: 0; height: 8px; background: #999999; }');
            document.adoptedStyleSheets = [sheet];
        });
        await addAbove(page, 'pretend-shadow', BAR);
        await expect.poll(function () { return appTop(page); }).toBe(40);
    });

    test('the app finds a bar that a style shows or hides, and one that slides in', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await addAbove(page, 'pretend-bar', BAR);
        await expect.poll(function () { return appTop(page); }).toBe(40);
        const change = function (name, value) {
            return page.evaluate(function (input) { document.getElementById('pretend-bar').style[input.name] = input.value; }, { name: name, value: value });
        };
        await change('display', 'none');
        await expect.poll(function () { return appTop(page); }).toBe(0);
        await change('display', 'block');
        await expect.poll(function () { return appTop(page); }).toBe(40);
        await change('transform', 'translateY(-100%)');
        await expect.poll(function () { return appTop(page); }).toBe(0);
        // The bar is still above the window when the slide starts, and no style changes when it ends.
        await change('transition', 'transform 0.3s linear');
        await twoFrames(page);
        await change('transform', 'translateY(0)');
        await expect.poll(function () { return appTop(page); }).toBe(40);
    });

    test('the app starts under two bars, one below the other, and stays there while a dialog is open', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await addAbove(page, 'pretend-bar', BAR);
        await addAbove(page, 'pretend-second-bar', 'top: 40px; left: 0; right: 0; height: 30px');
        await expect.poll(function () { return appTop(page); }).toBe(70);
        await page.getByRole('button', { name: 'Open the dialog' }).click();
        await expect(page.getByRole('dialog', { name: 'Add a person' })).toBeVisible();
        await page.evaluate(function () { document.querySelector('.pretend-scroll').appendChild(document.createElement('div')); });
        await twoFrames(page);
        expect(await page.locator('#trackmaster-app .tm-app').evaluate(function (app) { return app.getBoundingClientRect().top; })).toBe(70);
        // A shade of SharePoint's own over the whole window hides no bar from the app either.
        await page.keyboard.press('Escape');
        await addAbove(page, 'pretend-shade', 'top: 0; right: 0; bottom: 0; left: 0; z-index: 1000002');
        await twoFrames(page);
        expect(await appTop(page)).toBe(70);
    });

    test('the app keeps its place in a long screen while a bar is above it', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await expect(page.locator('.tabulator-row')).toHaveCount(6);
        await addAbove(page, 'pretend-late-bar', 'top: 0; left: 0; right: 0; height: 64px');
        await expect.poll(async function () { return (await state(page)).top; }).toBe(64);
        const app = page.locator('#trackmaster-app .tm-app');
        const scrolled = await app.evaluate(function (element) { element.scrollTop = 100000; return element.scrollTop; });
        expect(scrolled).toBeGreaterThan(500);
        // Any change of the page makes the app look for bars again.
        await page.evaluate(function () { document.querySelector('.pretend-scroll').appendChild(document.createElement('div')); });
        await twoFrames(page);
        expect(await app.evaluate(function (element) { return element.scrollTop; })).toBe(scrolled);
    });

    for (const place of ['right inside the body', 'deep inside a part that the app covers']) {
        test('SharePoint\'s Copilot button works above the app, ' + place, async function ({ page }) {
            await openWithBars(page);
            const copilot = page.getByRole('button', { name: 'Copilot' });
            await expect(copilot).toBeVisible();
            if (place !== 'right inside the body') {
                await page.evaluate(function () {
                    const holder = document.createElement('div');
                    holder.appendChild(document.createElement('button')).textContent = 'Behind the app';
                    holder.appendChild(document.createElement('div')).appendChild(document.querySelector('[data-automation-id="copilot-dab-root"]'));
                    document.querySelector('.pretend-scroll').appendChild(holder);
                });
            }
            await twoFrames(page);
            await copilot.click({ timeout: 5000 });
            expect(await page.evaluate(function () { return window.pretendCopilotClicks; })).toBe(1);
            await page.getByRole('button', { name: 'Close the chat' }).click();
            // The layer of the button covers the window and lets every other click through to the app.
            await expect.poll(function () { return state(page); }).toEqual(COVERING);
            await sidebar(page).getByRole('link', { name: 'People' }).click();
            await expect(screenTitle(page)).toHaveText('People');
            if (place !== 'right inside the body') {
                expect(await page.getByText('Behind the app').evaluate(function (button) { return button.closest('[inert]') !== null; })).toBe(true);
            }
        });
    }

    test('the app makes room for the pane that SharePoint opens next to the page', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        const rightEdge = function (selector) {
            return page.locator(selector).evaluate(function (element) { return Math.round(window.innerWidth - element.getBoundingClientRect().right); });
        };
        const app = '#trackmaster-app .tm-app';
        await page.getByRole('button', { name: 'Copilot' }).click();
        await expect.poll(function () { return rightEdge(app); }).toBe(340);
        // The pane is in view, and a person can type in it.
        const chat = page.getByRole('region', { name: 'Copilot chat' });
        await chat.getByRole('textbox', { name: 'Message' }).click({ timeout: 5000 });
        await page.keyboard.type('A made-up question');
        await expect(chat.getByRole('textbox', { name: 'Message' })).toHaveValue('A made-up question');
        // What the app covers is still out of reach, and a side panel of the app is next to the pane.
        expect(await page.locator('#spSiteHeader').evaluate(function (header) { return header.querySelector('button').closest('[inert]') !== null; })).toBe(true);
        expect((await pageWidths(page)).content).toBeLessThanOrEqual((await pageWidths(page)).window);
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        expect(await rightEdge('#trackmaster-app .tm-side-panel')).toBe(340);
        await page.keyboard.press('Escape');
        // A bar above the app that gets narrower with the page is still a bar.
        await addAbove(page, 'pretend-bar', 'top: 0; left: 0; right: 340px; height: 40px');
        await expect.poll(function () { return appTop(page); }).toBe(40);
        await page.getByRole('button', { name: 'Close pretend-bar' }).click();
        await expect.poll(function () { return appTop(page); }).toBe(0);

        // A narrow window has no room for both, so SharePoint's own page shows until the pane closes.
        await page.setViewportSize({ width: 600, height: 700 });
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
        await chat.getByRole('textbox', { name: 'Message' }).click({ timeout: 5000 });
        await page.getByRole('button', { name: 'Close the chat' }).click();
        await expect.poll(async function () { return (await state(page)).covers; }).toBe(true);
        expect(await rightEdge(app)).toBe(0);
        await page.setViewportSize({ width: 1280, height: 720 });
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
    });

    for (const way of ['slides in by a script', 'arrives before the page gets narrower', 'makes the page narrower by a script']) {
        test('the chat can be used, and keeps the keyboard focus, when its pane ' + way, async function ({ page }) {
            await openWithBars(page);
            await expect.poll(function () { return state(page); }).toEqual(COVERING);
            await page.evaluate(function (how) {
                const region = document.querySelector('.pretend-scroll');
                const pane = document.createElement('div');
                pane.style.cssText = 'position: fixed; top: 48px; right: 0; bottom: 0; width: 380px; background: #ffffff;';
                const box = pane.appendChild(document.createElement('textarea'));
                box.setAttribute('aria-label', 'Ask');
                document.getElementById('pretend-layout').appendChild(pane);
                box.focus();
                if (how === 'arrives before the page gets narrower') {
                    setTimeout(function () { region.style.marginRight = '380px'; }, 200);
                } else {
                    region.style.marginRight = '380px';
                }
                // This way of moving sends no event when it ends.
                if (how === 'slides in by a script') { pane.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 300 }); }
                if (how === 'makes the page narrower by a script') { region.animate([{ marginRight: '0px' }, { marginRight: '380px' }], { duration: 300 }); }
            }, way);
            await expect.poll(function () {
                return page.locator('#trackmaster-app .tm-app').evaluate(function (app) { return Math.round(window.innerWidth - app.getBoundingClientRect().right); });
            }).toBe(380);
            const box = page.getByRole('textbox', { name: 'Ask' });
            await expect(box).toBeFocused();
            await page.keyboard.type('A made-up question');
            await expect(box).toHaveValue('A made-up question');
        });
    }

    test('the app stays usable next to a pane when little width is left', async function ({ page }) {
        await page.setViewportSize({ width: 800, height: 700 });
        await openWithBars(page, { parts: true, moduleLoader: true });
        await page.getByRole('button', { name: 'Copilot' }).click();
        const shell = page.locator('#trackmaster-app .tm-shell');
        await expect(shell).toHaveClass(/tm-shell-narrow/);
        // The sidebar cannot get wider now, so it has no button for that.
        await expect(page.getByRole('button', { name: /sidebar$/ })).toHaveCount(0);
        expect(await page.locator('#tm-main').evaluate(function (main) { return main.getBoundingClientRect().width; })).toBeGreaterThan(380);
        await page.getByRole('button', { name: 'Close the chat' }).click();
        await expect(shell).not.toHaveClass(/tm-shell-narrow/);
        await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
    });

    test('the sidebar follows a change of the window while a pane is open', async function ({ page }) {
        await page.setViewportSize({ width: 1200, height: 700 });
        await openWithBars(page);
        await page.getByRole('button', { name: 'Copilot' }).click();
        const shell = page.locator('#trackmaster-app .tm-shell');
        const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
        await expect.poll(function () {
            return page.locator('#trackmaster-app .tm-app').evaluate(function (app) { return Math.round(window.innerWidth - app.getBoundingClientRect().right); });
        }).toBe(340);
        await expect(shell).not.toHaveClass(/tm-shell-narrow/);
        // The pane keeps its width, so only the window changes. The button that has the focus goes away.
        await collapse.focus();
        await page.setViewportSize({ width: 800, height: 700 });
        await expect(shell).toHaveClass(/tm-shell-narrow/);
        await expect(collapse).toHaveCount(0);
        await expect(page.locator('#trackmaster-app .tm-side-holder a[aria-current="page"]')).toBeFocused();
        await page.setViewportSize({ width: 1200, height: 700 });
        await expect(shell).not.toHaveClass(/tm-shell-narrow/);
        await expect(collapse).toBeVisible();
    });

    test('a side panel stays next to the chat, also outside full screen and in a narrow window', async function ({ page }) {
        await page.setViewportSize({ width: 700, height: 700 });
        await openWithBars(page, { parts: true, moduleLoader: true });
        await page.getByRole('button', { name: 'Copilot' }).click();
        const chat = page.getByRole('region', { name: 'Copilot chat' });
        await expect(chat).toBeVisible();
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        const panelEdge = function () { return panel.evaluate(function (element) { return Math.round(element.getBoundingClientRect().right); }); };
        for (const place of ['full screen', 'the page']) {
            await page.getByRole('button', { name: 'Open the side panel' }).click();
            expect(await panelEdge(), place).toBe(360);
            // The chat is next to the panel and not behind it, so the panel stays open.
            await chat.getByRole('textbox', { name: 'Message' }).click();
            await expect(panel).toBeVisible();
            await panel.getByRole('button', { name: 'Close' }).click();
            await expect(panel).toHaveCount(0);
            if (place === 'full screen') {
                await page.getByRole('button', { name: 'Menu', exact: true }).click();
                await page.getByRole('button', { name: 'Exit full screen' }).click();
                await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
            }
        }
    });

    test('a side panel that covers the app next to a pane closes when the focus goes behind it', async function ({ page }) {
        // The window is wide, and the pane leaves less than the width of the side panel.
        await page.setViewportSize({ width: 800, height: 700 });
        await openWithBars(page, { parts: true, moduleLoader: true });
        const opener = page.getByRole('button', { name: 'Open the side panel' });
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        await opener.click();
        // SharePoint adds its button a little later than the app starts.
        await expect(page.getByRole('button', { name: 'Copilot' })).toBeVisible();
        // The focus is on the screen next to the panel, and the pane opens by itself.
        await page.getByRole('button', { name: 'Open the dialog' }).focus();
        await page.evaluate(function () { document.querySelector('[data-automation-id="copilot-dab-button"]').click(); });
        await expect(page.getByRole('heading', { name: 'Meeting with Alex Example' })).toBeFocused();
        await panel.getByRole('button', { name: 'Close' }).focus();
        for (let count = 0; count < 10 && await panel.count() > 0; count++) { await page.keyboard.press('Tab'); }
        await expect(panel).toHaveCount(0);

        // The chat keeps the focus when the side panel gets its place next to it.
        await page.getByRole('button', { name: 'Close the chat' }).click();
        await opener.click();
        await page.getByRole('button', { name: 'Copilot' }).click();
        const box = page.getByRole('region', { name: 'Copilot chat' }).getByRole('textbox', { name: 'Message' });
        await box.click();
        await page.setViewportSize({ width: 820, height: 700 });
        await twoFrames(page);
        await twoFrames(page);
        await expect(box).toBeFocused();
        await expect(panel).toBeVisible();
    });

    test('a long screen stays at the same place when a pane pushes the app back into the page', async function ({ page }) {
        await page.setViewportSize({ width: 640, height: 700 });
        await openWithBars(page, { parts: true, moduleLoader: true });
        await expect(page.locator('.tabulator-row')).toHaveCount(6);
        const heading = page.getByRole('heading', { name: 'Boxes of a form', exact: true });
        await heading.evaluate(function (element) { document.querySelector('#trackmaster-app .tm-app').scrollTop += element.getBoundingClientRect().top - 100; });
        await page.getByRole('button', { name: 'Copilot' }).click();
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
        // The page is much narrower than the app was, so the lines wrap in other places.
        expect(await page.evaluate(function () { return document.querySelector('.pretend-scroll').scrollTop; })).toBeGreaterThan(1000);
    });

    test('a part that only says it is high, inside a lower one, stays behind the app', async function ({ page }) {
        await openWithBars(page);
        await page.evaluate(function () {
            const menu = document.createElement('div');
            menu.style.cssText = 'position: absolute; top: 0; left: 200px; z-index: 1000001;';
            menu.appendChild(document.createElement('button')).textContent = 'In the hidden menu';
            const header = document.getElementById('spSiteHeader');
            header.style.position = 'relative';
            header.style.zIndex = '10';
            header.appendChild(menu);
        });
        await twoFrames(page);
        expect(await page.getByText('In the hidden menu').evaluate(function (button) { return button.closest('[inert]') !== null; })).toBe(true);
    });

    test('a dialog that the browser draws above the whole page stays in reach', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        // One dialog is on the page from the start, and the other arrives while the app covers the page.
        await page.addInitScript(function () {
            window.addPretendDialog = function (id) {
                const dialog = document.createElement('dialog');
                dialog.id = id;
                const button = dialog.appendChild(document.createElement('button'));
                button.textContent = 'OK';
                button.addEventListener('click', function () { dialog.close('ok'); });
                document.body.appendChild(dialog);
                return dialog;
            };
            document.addEventListener('DOMContentLoaded', function () { window.addPretendDialog('pretend-early'); });
        });
        await page.goto(PAGE_URL);
        await appHasStarted(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        for (const id of ['pretend-early', 'pretend-later']) {
            await page.evaluate(function (name) {
                (document.getElementById(name) || window.addPretendDialog(name)).showModal();
            }, id);
            await twoFrames(page);
            await page.getByRole('button', { name: 'OK' }).click({ timeout: 5000 });
            expect(await page.evaluate(function (name) { return document.getElementById(name).returnValue; }, id)).toBe('ok');
        }
    });

    test('SharePoint gets its page back when it takes the app away', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.evaluate(function () { document.getElementById('trackmaster-app').remove(); });
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
    });

    for (const isOff of [false, true]) {
        test('the app stays in its place, with no button for full screen, when something around it prevents it' +
            (isOff ? ', also when full screen is off' : ''), async function ({ page }) {
            await openLocalSite(page, { open: false, bars: true });
            await page.addInitScript(function (off) {
                if (off) { window.sessionStorage.setItem('trackmaster:full-screen-off:' + window.location.pathname.toLowerCase(), '1'); }
                document.addEventListener('DOMContentLoaded', function () { document.querySelector('main').style.transform = 'translateX(0)'; });
            }, isOff);
            await page.goto(PAGE_URL);
            await appHasStarted(page);
            await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
            await expect(page.getByRole('button', { name: /full screen/i })).toHaveCount(0);
            expect(await state(page)).toEqual(IN_PLACE);
            // The sidebar is as tall as the rest of the window, under SharePoint's bars.
            expect(await page.locator('#trackmaster-app .tm-shell').evaluate(function (shell) { return getComputedStyle(shell).getPropertyValue('--tm-top'); })).toBe('156px');

            // Nothing prevents it any more, such as after an effect while the page loads.
            await page.evaluate(function () { document.querySelector('main').style.transform = ''; });
            await expect(page.getByRole('button', { name: isOff ? 'Full screen' : 'Exit full screen', exact: true })).toBeVisible();
            expect((await state(page)).covers).toBe(!isOff);
        });
    }
});

test.describe('Editing the page', function () {
    test('Edit this page brings SharePoint back and selects its Edit button, and the app returns after Publish', async function ({ page }) {
        await openWithBars(page, { owner: true });
        await expect(page.locator('#spCommandBar button')).toHaveText('Edit');
        // SharePoint can draw a button's icon as a letter of an icon font, which is in the button's text.
        await page.evaluate(function () { document.querySelector('#spCommandBar button').prepend('\uE70F'); });
        await personButton(page).click();
        await page.getByRole('menuitem', { name: 'Edit this page' }).click();
        await expect(page.getByText('The page is open for editing.')).toBeVisible();
        expect(await page.evaluate(function () { return window.pretendEdits; })).toBe(1);
        expect(new URL(page.url()).searchParams.get('Mode')).toBe('Edit');
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);

        await page.getByRole('menuitem', { name: 'Publish' }).click();
        await appHasStarted(page);
        // The person was working on the page, so the app does not cover it again until they ask.
        expect(await state(page)).toEqual(IN_PLACE);
        await page.getByRole('button', { name: 'Full screen', exact: true }).click();
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
    });

    test('finds SharePoint\'s Edit button by its data-automation-id when it has another name', async function ({ page }) {
        await openWithBars(page, { owner: true });
        await expect(page.locator('#spCommandBar button')).toHaveText('Edit');
        await page.evaluate(function () {
            const button = document.querySelector('#spCommandBar button');
            button.textContent = 'Modifier';
            button.dataset.automationId = 'pageCommandBarEditButton';
        });
        await personButton(page).click();
        await page.getByRole('menuitem', { name: 'Edit this page' }).click();
        await expect(page.getByText('The page is open for editing.')).toBeVisible();
    });

    test('says where the button is when SharePoint\'s Edit button is not found, and never selects the one of the navigation', async function ({ page }) {
        await openWithBars(page, { owner: true });
        await expect(page.locator('#spCommandBar button')).toHaveText('Edit');
        // The site's navigation has an Edit button of its own.
        await page.evaluate(function () {
            document.getElementById('spCommandBar').replaceChildren();
            window.navigationEdits = 0;
            const header = document.getElementById('spSiteHeader');
            header.appendChild(document.createElement('button')).textContent = 'Edit';
            header.querySelectorAll('button').forEach(function (button) {
                button.addEventListener('click', function () { window.navigationEdits++; });
            });
        });
        await personButton(page).click();
        await page.getByRole('menuitem', { name: 'Edit this page' }).click();
        const dialog = page.getByRole('dialog', { name: 'Edit this page' });
        await expect(dialog).toContainText('TrackMaster could not find SharePoint\'s Edit button. Close this message, then select Edit in the bar at the top of this page.');
        await dialog.getByRole('button', { name: 'Close' }).click();
        expect(await state(page)).toEqual(Object.assign({}, IN_PLACE, { top: expect.any(Number) }));
        expect(await page.evaluate(function () { return [window.pretendEdits, window.navigationEdits]; })).toEqual([0, 0]);
    });

    test('a page that opens in edit mode is never covered, and has no button for full screen', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        await page.goto(PAGE_URL + '?mode=edit');
        await appHasStarted(page);
        await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
        await expect(page.getByRole('button', { name: /full screen/i })).toHaveCount(0);
        expect(await state(page)).toEqual(IN_PLACE);
    });

    test('the app notices while it is in its place that editing starts and ends', async function ({ page }) {
        await openWithBars(page);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        const button = page.getByRole('button', { name: 'Full screen', exact: true });
        await expect(button).toBeVisible();
        await changeAddress(page, '?Mode=Edit');
        await expect(button).toHaveCount(0);
        await changeAddress(page, '');
        await expect(button).toBeVisible();
        expect(await state(page)).toEqual(IN_PLACE);
    });

    test('the app covers the page when SharePoint draws the web part before it changes the address', async function ({ page }) {
        await openLocalSite(page, { open: false, bars: true });
        await page.goto(PAGE_URL + '?Mode=Edit');
        await appHasStarted(page);
        expect(await state(page)).toEqual(IN_PLACE);
        await changeAddress(page, '');
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible();
    });

    test('the part that SharePoint adds to a page that is being edited is a sign too', async function ({ page }) {
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await page.evaluate(function () {
            const zone = document.createElement('div');
            zone.dataset.automationId = 'CanvasZoneEdit';
            document.querySelector('.pretend-scroll').appendChild(zone);
        });
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        await page.evaluate(function () { document.querySelector('[data-automation-id="CanvasZoneEdit"]').remove(); });
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
    });

    test('the app lets go of the page when SharePoint opens it for editing by itself', async function ({ page }) {
        const problems = watchConsole(page);
        await openWithBars(page);
        await expect(page.locator('#spCommandBar button')).toHaveText('Edit');
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        // The web part removes the app from the page, as it does in edit mode.
        await page.evaluate(function () { document.querySelector('#spCommandBar button').click(); });
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);

        // The same when the address changes and the app is still on the page.
        await openWithBars(page);
        await expect.poll(function () { return state(page); }).toEqual(COVERING);
        await changeAddress(page, '?Mode=Edit');
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        await expect(page.getByRole('button', { name: /full screen/i })).toHaveCount(0);
        expect(problems).toEqual([]);
    });
});

test.describe('The place in a long screen', function () {
    // How far a heading of the parts page is from the top of the part of the window that shows the app.
    function headingPlace(page) {
        return page.getByRole('heading', { name: 'Table', exact: true }).evaluate(function (heading) {
            const app = document.querySelector('#trackmaster-app .tm-app');
            const top = app.classList.contains('tm-full') ? app.getBoundingClientRect().top : document.querySelector('.pretend-scroll').getBoundingClientRect().top;
            return Math.round(heading.getBoundingClientRect().top - top);
        });
    }

    test('stays when the person turns full screen off and on', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await expect(page.locator('.tabulator-row')).toHaveCount(6);
        await page.getByRole('heading', { name: 'Table', exact: true }).evaluate(function (heading) {
            document.querySelector('#trackmaster-app .tm-app').scrollTop += heading.getBoundingClientRect().top - 200;
        });
        expect(await headingPlace(page)).toBe(200);
        // The app is a little narrower on the page, so a line of text can wrap that did not before.
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(async function () { return Math.abs(await headingPlace(page) - 200); }).toBeLessThan(80);
        await page.evaluate(function () { document.querySelector('.pretend-scroll').scrollTop += 150; });
        const before = await headingPlace(page);
        await page.getByRole('button', { name: 'Full screen', exact: true }).click();
        await expect.poll(async function () { return Math.abs(await headingPlace(page) - before); }).toBeLessThan(80);
    });

    test('is the top of the app after a person scrolled to the top in full screen', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await expect(page.locator('.tabulator-row')).toHaveCount(6);
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        // The page has other content under the app, so it can stay scrolled by itself.
        await page.evaluate(function () {
            const below = document.createElement('div');
            below.style.height = '2500px';
            const region = document.querySelector('.pretend-scroll');
            region.appendChild(below);
            region.scrollTop = 1500;
        });
        await page.getByRole('button', { name: 'Full screen', exact: true }).click();
        const app = page.locator('#trackmaster-app .tm-app');
        await expect.poll(function () { return app.evaluate(function (element) { return element.scrollTop; }); }).toBeGreaterThan(500);
        await app.evaluate(function (element) { element.scrollTop = 0; });
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return appTop(page); }).toBe(156);
    });

    test('is the top of the app after Exit full screen in a low window, so the top bar still shows', async function ({ page }) {
        await page.setViewportSize({ width: 1366, height: 650 });
        await openWithBars(page, { owner: true, parts: true, moduleLoader: true });
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        await twoFrames(page);
        expect(await page.evaluate(function () { return document.querySelector('.pretend-scroll').scrollTop; })).toBe(0);
        await expect(page.getByRole('button', { name: 'Full screen', exact: true })).toBeInViewport({ ratio: 1 });
    });

    test('the sidebar follows a site header that grows', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(function () { return state(page); }).toEqual(IN_PLACE);
        // Where the page starts under SharePoint's bars, and where the sidebar was told that it starts.
        const tops = function () {
            return page.evaluate(function () {
                return [Math.round(document.querySelector('.pretend-scroll').getBoundingClientRect().top) + 'px',
                    getComputedStyle(document.querySelector('#trackmaster-app .tm-shell')).getPropertyValue('--tm-top')];
            });
        };
        expect(await tops()).toEqual(['156px', '156px']);
        await page.evaluate(function () { document.getElementById('spSiteHeader').style.minHeight = '140px'; });
        await expect.poll(async function () { const both = await tops(); return both[0] === both[1]; }).toBe(true);
        expect((await state(page)).top).toBeGreaterThan(200);
    });
});

test.describe('The sidebar in a low window', function () {
    // Whether the control that has the keyboard focus is in view, with its name.
    function focusedControl(page) {
        return page.evaluate(function () {
            const control = document.activeElement;
            const box = control.getBoundingClientRect();
            const app = document.querySelector('#trackmaster-app .tm-app').getBoundingClientRect();
            const inView = [box.top + 1, box.bottom - 1].every(function (y) {
                return y >= app.top && control.contains(document.elementFromPoint(box.left + box.width / 2, y));
            });
            return control.textContent.trim() + (inView ? '' : ', out of view at ' + Math.round(box.top) + ' to ' + Math.round(box.bottom));
        });
    }

    // Moves through the buttons at the bottom of the sidebar with the Tab key.
    async function bottomButtons(page) {
        await sidebar(page).getByRole('link', { name: 'More' }).focus();
        const reached = [];
        for (let count = 0; count < 3; count++) {
            await page.keyboard.press('Tab');
            reached.push(await focusedControl(page));
        }
        return reached;
    }

    for (const theme of ['calm', 'layered']) {
        test('every button of the sidebar comes into view with the keyboard focus in ' + theme, async function ({ page }) {
            await page.setViewportSize({ width: 853, height: 480 });
            await openWithBars(page, { owner: true, parts: true, moduleLoader: true });
            await expect(page.locator('.tabulator-row')).toHaveCount(6);
            await page.evaluate(function (id) { return window.TrackMaster.look.choose({ theme: id }); }, theme);
            for (const width of ['Collapse sidebar', 'Expand sidebar']) {
                // The first time the sidebar is wide, and the second time it is narrow.
                expect(await bottomButtons(page)).toEqual(['Settings', 'Exit full screen', width]);

                // Outside full screen SharePoint's bars take a part of the window.
                await page.getByRole('button', { name: 'Exit full screen' }).focus();
                await page.keyboard.press('Enter');
                await expect.poll(function () { return focusedControl(page); }).toBe('Full screen');
                expect(await bottomButtons(page)).toEqual(['Settings', 'Full screen', width]);
                await page.getByRole('button', { name: 'Full screen', exact: true }).focus();
                await page.keyboard.press('Enter');
                await expect.poll(function () { return focusedControl(page); }).toBe('Exit full screen');

                // So does a bar that is drawn above the app.
                await addAbove(page, 'pretend-late-bar', 'top: 0; left: 0; right: 0; height: 60px');
                await expect.poll(async function () { return (await state(page)).top; }).toBe(60);
                expect(await bottomButtons(page)).toEqual(['Settings', 'Exit full screen', width]);
                await page.getByRole('button', { name: 'Close pretend-late-bar' }).click();
                await expect.poll(async function () { return (await state(page)).top; }).toBe(0);
                await page.getByRole('button', { name: width }).focus();
                await page.keyboard.press('Enter');
                // The button that was selected keeps the focus with its other name, and stays in view.
                await expect.poll(function () { return focusedControl(page); }).toBe(width === 'Collapse sidebar' ? 'Expand sidebar' : 'Collapse sidebar');
            }
        });
    }
});

test.describe('Parts that stay in one place of the window', function () {
    test('the side panel starts under SharePoint\'s bars, and at the top in full screen', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        const panel = page.getByRole('dialog', { name: 'Meeting with Alex Example' });
        const topOf = function () { return panel.evaluate(function (element) { return Math.round(element.getBoundingClientRect().top); }); };
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        expect(await topOf()).toBe(0);
        // The panel moves when the person leaves full screen while it is open.
        await page.getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(topOf).toBe(156);
        await panel.getByRole('button', { name: 'Close' }).click();
        await page.getByRole('button', { name: 'Open the side panel' }).click();
        expect(await topOf()).toBe(156);
    });

    test('the dialog is in the middle of the window', async function ({ page }) {
        await openWithBars(page, { parts: true, moduleLoader: true });
        await page.getByRole('button', { name: 'Open the dialog' }).click();
        const room = await page.getByRole('dialog', { name: 'Add a person' }).evaluate(function (element) {
            const box = element.getBoundingClientRect();
            return [box.top - (innerHeight - box.bottom), box.left - (innerWidth - box.right)].map(Math.abs);
        });
        expect(Math.max.apply(null, room)).toBeLessThanOrEqual(1);
    });

    test('the drawer starts under SharePoint\'s bars, so its Close button can be reached', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 700 });
        await openWithBars(page);
        const menu = page.getByRole('button', { name: 'Menu', exact: true });
        await menu.click();
        await sidebar(page).getByRole('button', { name: 'Exit full screen' }).click();
        await expect.poll(async function () { return (await state(page)).inertCount; }).toBe(0);
        // The drawer closed, and the focus went back to the Menu button.
        await expect(sidebar(page)).toBeHidden();
        await expect(menu).toBeFocused();
        await menu.click();
        const tops = await page.evaluate(function () {
            return [document.querySelector('.tm-side-holder'), document.querySelector('.pretend-scroll')].map(function (element) {
                return Math.round(element.getBoundingClientRect().top);
            });
        });
        expect(tops[0]).toBe(tops[1]);
        await sidebar(page).getByRole('button', { name: 'Close menu' }).click();
        await expect(sidebar(page)).toBeHidden();
    });
});
