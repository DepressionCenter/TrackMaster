/*
This file is part of TrackMaster
tests/look.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-15
Last Modified: 2026-12-15
Summary: Checks, in a browser, of the look of the TrackMaster app on the local test page: the contrast
         of every pair of colors in every palette, the accessibility scan of every palette with
         every theme, the choices in Profile settings, and the change to dark colors with the computer.
Notes: See README file for documentation and full license information.
       Run the build first. See tests/playwright.config.js for how to run the checks.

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
const { openLocalSite } = require('./local-site');
const { WCAG_TAGS, watchConsole, everyConsoleLine, appHasStarted, screenTitle, callApp } = require('./page-tools');

const THEMES = ['calm', 'layered'];
// Every palette, and the lowest contrast that its text may have.
const PALETTES = [
    { id: 'navy', text: 4.5 }, { id: 'sky', text: 4.5 }, { id: 'forest', text: 4.5 }, { id: 'plum', text: 4.5 },
    { id: 'slate', text: 4.5 }, { id: 'night', text: 4.5 }, { id: 'high-contrast-light', text: 7 }, { id: 'high-contrast-dark', text: 7 }
];
// The backgrounds that text, links, and the edges of controls can be on.
const PAGE_BACKGROUNDS = ['paper', 'tint', 'side', 'soft'];
// Each color of text, with every background it can be on.
const TEXT_PAIRS = [
    { color: 'ink', on: PAGE_BACKGROUNDS }, { color: 'text', on: PAGE_BACKGROUNDS }, { color: 'muted', on: PAGE_BACKGROUNDS },
    { color: 'link', on: PAGE_BACKGROUNDS }, { color: 'on-solid', on: ['solid', 'solid-hover'] }, { color: 'on-mark', on: ['mark'] },
    { color: 'red', on: ['red-bg', 'paper', 'tint'] }, { color: 'green', on: ['green-bg', 'paper', 'tint'] }, { color: 'warn', on: ['warn-bg', 'paper', 'tint'] }
];
// The edge of a control, a filled control, and the focus outline need 3 to 1.
const EDGE_PAIRS = [{ color: 'field', on: PAGE_BACKGROUNDS }, { color: 'solid', on: PAGE_BACKGROUNDS }, { color: 'link', on: PAGE_BACKGROUNDS }];
const EDGE_CONTRAST = 3;

const PROFILE_SETTINGS = '#tm/profile-settings';

// What the app's own element says about the look that shows.
function shownLook(page) {
    return page.locator('#trackmaster-app .tm-app').evaluate(function (app) { return [app.dataset.theme, app.dataset.palette]; });
}

// Waits until the browser has a choice for the next visit. The app changes before that.
async function isKept(page, name, value) {
    await expect.poll(async function () { return (await callApp(page, 'core.profile.get', [name])).value; }).toBe(value);
}

// Opens Profile settings.
async function openProfileSettings(page) {
    await openLocalSite(page, { hash: PROFILE_SETTINGS });
    await appHasStarted(page);
    await expect(screenTitle(page)).toHaveText('Profile settings');
}

test.describe('The colors', function () {
    test('every pair of colors in every palette has enough contrast', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const problems = [];
        for (const palette of PALETTES) {
            const ratios = await page.evaluate(function (input) {
                const app = document.querySelector('#trackmaster-app .tm-app');
                const sample = document.createElement('span');
                sample.dataset.palette = input.palette;
                app.appendChild(sample);
                const style = getComputedStyle(sample);
                // The relative luminance of WCAG 2.2, from a color such as #00274c.
                function luminance(name) {
                    const value = style.getPropertyValue('--tm-' + name).trim();
                    if (!/^#[0-9a-f]{6}$/.test(value)) { throw new Error('--tm-' + name + ' is ' + value); }
                    const parts = [1, 3, 5].map(function (at) { return parseInt(value.slice(at, at + 2), 16) / 255; })
                        .map(function (part) { return part <= 0.04045 ? part / 12.92 : Math.pow((part + 0.055) / 1.055, 2.4); });
                    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
                }
                const results = input.pairs.map(function (pair) {
                    const one = luminance(pair.color);
                    const other = luminance(pair.on);
                    return Object.assign({ ratio: (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05) }, pair);
                });
                sample.remove();
                return results;
            }, {
                palette: palette.id,
                pairs: [].concat(
                    TEXT_PAIRS.flatMap(function (pair) { return pair.on.map(function (on) { return { color: pair.color, on: on, least: palette.text }; }); }),
                    EDGE_PAIRS.flatMap(function (pair) { return pair.on.map(function (on) { return { color: pair.color, on: on, least: EDGE_CONTRAST }; }); }))
            });
            expect(ratios.length).toBe(40);
            ratios.filter(function (pair) { return pair.ratio < pair.least; }).forEach(function (pair) {
                problems.push(palette.id + ': ' + pair.color + ' on ' + pair.on + ' is ' + pair.ratio.toFixed(2) + ', and needs ' + pair.least);
            });
        }
        expect(problems).toEqual([]);
    });

    test('the app has the palettes and the themes of these checks, and no other', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const names = await page.evaluate(function () {
            const look = window.TrackMaster.look;
            return { themes: look.themes.map(function (one) { return one.id; }), palettes: look.palettes.map(function (one) { return one.id; }) };
        });
        expect(names).toEqual({ themes: THEMES, palettes: PALETTES.map(function (palette) { return palette.id; }) });
    });

    test('every palette has colors of its own in the style sheet', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        // An element with a palette that the style sheet does not have shows the colors around it.
        const solids = await page.evaluate(function () {
            const app = document.querySelector('#trackmaster-app .tm-app');
            return window.TrackMaster.look.palettes.map(function (palette) {
                const sample = document.createElement('span');
                sample.dataset.palette = palette.id;
                app.appendChild(sample);
                const solid = getComputedStyle(sample).getPropertyValue('--tm-solid').trim();
                sample.remove();
                return solid;
            });
        });
        expect(new Set(solids).size).toBe(PALETTES.length);
    });

    test('a chosen filter button has a focus outline that shows in a contrast theme of the computer', async function ({ page }) {
        await page.emulateMedia({ forcedColors: 'active' });
        await openLocalSite(page, { parts: true, moduleLoader: true });
        await appHasStarted(page);
        await callApp(page, 'look.choose', [{ palette: 'night' }]);
        const chosen = page.getByRole('group', { name: 'Role' }).locator('button[aria-pressed="true"]').first();
        await chosen.focus();
        // A key press makes the browser show the outline.
        await page.keyboard.press('Shift');
        expect(await chosen.evaluate(function (button) {
            const sample = button.parentElement.appendChild(document.createElement('span'));
            sample.style.color = 'CanvasText';
            const textColor = getComputedStyle(sample).color;
            sample.remove();
            return button.matches(':focus-visible') && getComputedStyle(button).outlineColor === textColor;
        })).toBe(true);
    });

    test('Layered has an icon in the header, cards on a tinted page, and rounded filter buttons', async function ({ page }) {
        await openLocalSite(page, { parts: true, moduleLoader: true });
        await appHasStarted(page);
        const shapes = async function (theme) {
            await callApp(page, 'look.choose', [{ theme: theme }]);
            await expect.poll(async function () { return (await shownLook(page))[0]; }).toBe(theme);
            return page.evaluate(function () {
                const style = function (selector) { return getComputedStyle(document.querySelector('#trackmaster-app ' + selector)); };
                return {
                    icon: style('.tm-head-icon').display !== 'none',
                    cardOnTint: style('.tm-card').backgroundColor !== style('.tm-app').backgroundColor,
                    card: style('.tm-card').borderTopLeftRadius,
                    filter: style('.tm-filter').borderTopLeftRadius
                };
            });
        };
        expect(await shapes('calm')).toEqual({ icon: false, cardOnTint: false, card: '4px', filter: '4px' });
        expect(await shapes('layered')).toEqual({ icon: true, cardOnTint: true, card: '8px', filter: '999px' });
    });

    for (const palette of PALETTES) {
        test('the accessibility scan passes on every shared part in ' + palette.id + ', with both themes', async function ({ page }) {
            const problems = watchConsole(page);
            await openLocalSite(page, { parts: true, moduleLoader: true });
            await appHasStarted(page);
            await expect(page.locator('.tabulator-row')).toHaveCount(6);
            for (const theme of THEMES) {
                await callApp(page, 'look.choose', [{ theme: theme, palette: palette.id }]);
                await expect.poll(function () { return shownLook(page); }).toEqual([theme, palette.id]);
                // The colors change over a moment, so the scan waits until they are still.
                await page.evaluate(function () { return Promise.all(document.getAnimations().map(function (one) { return one.finished; })); });
                // The grid's own markup has a problem that another check records. Its text is scanned here.
                const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').exclude('.tabulator').analyze();
                expect(scan.violations).toEqual([]);
                const grid = await new AxeBuilder({ page }).withRules(['color-contrast']).include('.tabulator').analyze();
                expect(grid.violations).toEqual([]);
            }
            expect(problems).toEqual([]);
        });
    }
});

test.describe('Profile settings', function () {
    test('starts with Calm and Navy, changes the app at once, and keeps the choices for the next visit', async function ({ page }) {
        const problems = watchConsole(page);
        await openProfileSettings(page);
        expect(await shownLook(page)).toEqual(['calm', 'navy']);
        const themes = page.getByRole('group', { name: 'Theme' });
        const colors = page.getByRole('group', { name: 'Colors' });
        await expect(themes.getByRole('radio')).toHaveCount(2);
        await expect(colors.getByRole('radio')).toHaveCount(8);
        await expect(themes.getByRole('radio', { name: /^Calm / })).toBeChecked();
        await expect(colors.getByRole('radio', { name: /^Navy / })).toBeChecked();

        // Each theme starts with its own palette until the person chooses one.
        await themes.getByRole('radio', { name: /^Layered / }).check();
        await expect.poll(function () { return shownLook(page); }).toEqual(['layered', 'sky']);
        await expect(colors.getByRole('radio', { name: /^Sky / })).toBeChecked();
        await themes.getByRole('radio', { name: /^Calm / }).check();
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'navy']);

        // A palette that the person chose stays when the theme changes.
        await colors.getByRole('radio', { name: /^Forest / }).check();
        await themes.getByRole('radio', { name: /^Layered / }).check();
        await expect.poll(function () { return shownLook(page); }).toEqual(['layered', 'forest']);
        await isKept(page, 'palette', 'forest');
        await isKept(page, 'theme', 'layered');
        await page.reload();
        await appHasStarted(page);
        await expect.poll(function () { return shownLook(page); }).toEqual(['layered', 'forest']);
        await expect(colors.getByRole('radio', { name: /^Forest / })).toBeChecked();
        expect(problems).toEqual([]);
    });

    test('marks the kept choices also when they arrive right after the screen shows', async function ({ page }) {
        await openProfileSettings(page);
        await callApp(page, 'look.choose', [{ theme: 'layered', palette: 'forest', followsComputer: false }]);
        // A browser draws no frames in a tab that nobody looks at, so the screen and the choices meet there.
        await page.addInitScript(function () { window.requestAnimationFrame = function () { return 0; }; });
        for (let visit = 0; visit < 3; visit++) {
            await page.reload();
            await appHasStarted(page);
            await callApp(page, 'look.load');
            await expect.poll(function () { return shownLook(page); }).toEqual(['layered', 'forest']);
            await expect(page.getByRole('radio', { name: /^Layered / })).toBeChecked();
            await expect(page.getByRole('radio', { name: /^Forest / })).toBeChecked();
            await expect(page.getByRole('checkbox', { name: 'Use dark colors when this computer does' })).not.toBeChecked();
        }
    });

    test('a choice that the person makes while the kept choices are read stays', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await callApp(page, 'look.choose', [{ theme: 'layered', palette: 'forest' }]);
        // The kept choices wait for the answer about the signed-in person, which arrives late here.
        await page.route('**/_api/web/currentuser*', async function (route) {
            await new Promise(function (resolve) { setTimeout(resolve, 600); });
            await route.fallback();
        });
        await page.reload();
        await page.waitForFunction(function () { return !!(window.TrackMaster && window.TrackMaster.look); });
        // The read starts first, so it gets the choices from before this one.
        await page.evaluate(function () {
            window.TrackMaster.look.load();
            return window.TrackMaster.look.choose({ theme: 'calm' });
        });
        await appHasStarted(page);
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'forest']);
        await isKept(page, 'theme', 'calm');
    });

    test('says so when the browser does not keep a choice, and when the choice failed', async function ({ page }) {
        await page.addInitScript(function () {
            window.IDBObjectStore.prototype.put = function () { throw new DOMException('The disk is full.', 'QuotaExceededError'); };
        });
        await openProfileSettings(page);
        await expect(page.locator('#trackmaster-app .tm-callout')).toHaveCount(0);
        await page.getByRole('radio', { name: /^Forest / }).check();
        await expect(page.getByRole('alert')).toContainText('Your browser did not keep this choice, ' +
            'so TrackMaster uses it only until you close this page. To keep it, allow this site to store data in your browser, reload this page, and choose again.');
        expect(await shownLook(page)).toEqual(['calm', 'forest']);

        await page.evaluate(function () { window.TrackMaster.core.profile.set = function () { return Promise.reject(new Error('refused')); }; });
        await page.getByRole('radio', { name: /^Plum / }).check();
        await expect(page.getByRole('alert')).toContainText('TrackMaster could not keep this choice. Reload this page, then choose again. ' +
            'If this message shows again, contact your administrator.');
        await expect(page.locator('#trackmaster-app .tm-callout')).toHaveCount(1);
    });

    test('shows that message right under the choice, in view, in a small window', async function ({ page }) {
        await page.addInitScript(function () {
            window.IDBObjectStore.prototype.put = function () { throw new DOMException('The disk is full.', 'QuotaExceededError'); };
        });
        await page.setViewportSize({ width: 320, height: 640 });
        await openProfileSettings(page);
        const message = page.locator('#trackmaster-app .tm-choices-problem');
        for (const choice of [page.getByRole('radio', { name: /^Layered / }), page.getByRole('radio', { name: /^Night / }),
            page.getByRole('checkbox', { name: 'Use dark colors when this computer does' })]) {
            await choice.click();
            await expect(message).toHaveCount(1);
            await expect(message).toBeInViewport({ ratio: 1 });
            await expect(choice).toBeInViewport({ ratio: 1 });
            await expect(choice).toBeFocused();
        }
    });

    test('works with the keyboard alone', async function ({ page }) {
        await openProfileSettings(page);
        await page.getByRole('radio', { name: /^Calm / }).focus();
        await page.keyboard.press('ArrowDown');
        await expect.poll(function () { return shownLook(page); }).toEqual(['layered', 'sky']);
        await page.keyboard.press('Tab');
        await page.keyboard.press('ArrowDown');
        await expect(page.getByRole('radio', { name: /^Forest / })).toBeFocused();
        await expect.poll(function () { return shownLook(page); }).toEqual(['layered', 'forest']);
        await page.keyboard.press('Tab');
        await expect(page.getByRole('checkbox', { name: 'Use dark colors when this computer does' })).toBeFocused();
    });

    test('a kept value that is not a theme or a palette is not used, and an unknown choice is refused', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openLocalSite(page);
        await appHasStarted(page);
        await callApp(page, 'core.profile.set', ['theme', '"><img src=x>']);
        await callApp(page, 'core.profile.set', ['palette', 'constructor']);
        await callApp(page, 'core.profile.set', ['dark-with-computer', 'no']);
        await page.reload();
        await appHasStarted(page);
        await callApp(page, 'look.load');
        expect(await shownLook(page)).toEqual(['calm', 'navy']);
        expect((await callApp(page, 'look.current')).value.followsComputer).toBe(true);

        const refused = await callApp(page, 'look.choose', [{ theme: 'toString', palette: '<b>' }]);
        expect(refused.ok).toBe(false);
        expect(refused.userMessage).toBe('TrackMaster does not have that theme or color palette. Choose one of the others.');
        expect((await callApp(page, 'look.choose')).ok).toBe(false);
        expect(await shownLook(page)).toEqual(['calm', 'navy']);
        expect(lines.filter(function (line) { return line.indexOf('img') !== -1; })).toEqual([]);
    });
});

test.describe('Dark colors with the computer', function () {
    test('follows the computer from light to dark and back, and says so in Profile settings', async function ({ page }) {
        await page.emulateMedia({ colorScheme: 'light' });
        await openProfileSettings(page);
        expect(await shownLook(page)).toEqual(['calm', 'navy']);
        const now = page.locator('#trackmaster-app .tm-choices-now');
        await expect(now).toHaveText('');

        await page.emulateMedia({ colorScheme: 'dark' });
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'night']);
        await expect(now).toHaveText('Your computer is in dark mode now, so TrackMaster shows Night instead of Navy.');
        // The choice of the person is still the one that is marked.
        await expect(page.getByRole('radio', { name: /^Navy / })).toBeChecked();
        // The browser draws its own controls and scroll bars for a dark page too.
        expect(await page.locator('#trackmaster-app .tm-app').evaluate(function (app) { return getComputedStyle(app).colorScheme; })).toBe('dark');

        await page.getByRole('radio', { name: /^High contrast light / }).check();
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'high-contrast-dark']);
        await page.emulateMedia({ colorScheme: 'light' });
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'high-contrast-light']);
        await expect(now).toHaveText('');
    });

    test('can be turned off, and a dark palette stays dark on a light computer', async function ({ page }) {
        await page.emulateMedia({ colorScheme: 'dark' });
        await openProfileSettings(page);
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'night']);
        const follows = page.getByRole('checkbox', { name: 'Use dark colors when this computer does' });
        await expect(follows).toBeChecked();
        await follows.uncheck();
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'navy']);
        await isKept(page, 'dark-with-computer', false);
        await page.reload();
        await appHasStarted(page);
        await expect(follows).not.toBeChecked();
        expect(await shownLook(page)).toEqual(['calm', 'navy']);

        await page.getByRole('radio', { name: /^Night / }).check();
        await page.emulateMedia({ colorScheme: 'light' });
        await expect.poll(function () { return shownLook(page); }).toEqual(['calm', 'night']);
    });
});

test.describe('Profile settings in a narrow window', function () {
    test('needs no sideways scrolling at 320 pixels or at 200% text size', async function ({ page }) {
        for (const size of [{ width: 320, zoom: '100%' }, { width: 640, zoom: '200%' }]) {
            await page.setViewportSize({ width: size.width, height: 800 });
            await openProfileSettings(page);
            await page.evaluate(function (zoom) { document.documentElement.style.fontSize = zoom; }, size.zoom);
            const app = await page.locator('#trackmaster-app .tm-app').evaluate(function (element) { return [element.scrollWidth, element.clientWidth]; });
            expect(app[0]).toBeLessThanOrEqual(app[1]);
        }
    });
});
