/*
This file is part of TrackMaster
tests/look.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-15
Last Modified: 2026-12-17
Summary: Checks, in a browser, of the look of the TrackMaster app on the local test page: the contrast
         of every pair of colors in every palette, the accessibility scan of every palette with
         every theme, the choices in Profile settings, the text sizes and their slider, and the change
         to dark colors with the computer.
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

const fs = require('fs');
const path = require('path');
const { test, expect, chromium } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { openLocalSite } = require('./local-site');
const { createStandIn } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { REPO_ROOT, WCAG_TAGS, watchConsole, everyConsoleLine, appHasStarted, screenTitle, sidebar, pageWidths, callApp } = require('./page-tools');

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

// The text sizes from the smallest to the largest, with the size of body text in pixels when the
// browser has its usual text size.
const TEXT_SIZES = [
    { id: 'smallest', name: 'Smallest', body: 15 }, { id: 'very-small', name: 'Very small', body: 16 }, { id: 'small', name: 'Small', body: 17 },
    { id: 'medium', name: 'Medium', body: 18 },
    { id: 'large', name: 'Large', body: 20 }, { id: 'very-large', name: 'Very large', body: 22 }, { id: 'largest', name: 'Largest', body: 24 }
];
// No text is smaller than this many pixels, at any text size.
const SMALLEST_TEXT = 12;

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
        expect(refused.userMessage).toBe('TrackMaster does not have that theme, color palette, or text size. Choose one of the others.');
        expect((await callApp(page, 'look.choose')).ok).toBe(false);
        expect(await shownLook(page)).toEqual(['calm', 'navy']);
        expect(lines.filter(function (line) { return line.indexOf('img') !== -1; })).toEqual([]);
    });
});

test.describe('Text size', function () {
    // The size of body text in the app, in pixels.
    function bodySize(page) {
        return page.locator('#trackmaster-app .tm-main').evaluate(function (main) { return parseFloat(getComputedStyle(main).fontSize); });
    }

    function slider(page) { return page.getByRole('slider', { name: 'Text size' }); }

    // The text size of every element that has text of its own, with the icons, in the order of the page.
    function everyTextSize(page) {
        return page.locator('#trackmaster-app .tm-app').evaluate(function (app) {
            return Array.from(app.querySelectorAll('*')).filter(function (element) {
                const hasText = Array.from(element.childNodes).some(function (node) { return node.nodeType === 3 && node.textContent.trim() !== ''; });
                // The list of every icon is a part of the test page, with a style of its own.
                return !element.closest('.tm-parts-icons') && (hasText || /^(input|select|textarea|svg)$/i.test(element.tagName));
            }).map(function (element) {
                return { name: element.tagName.toLowerCase() + '.' + (element.getAttribute('class') || ''), size: parseFloat(getComputedStyle(element).fontSize) };
            });
        });
    }

    test('starts at Medium, and each key moves the slider and changes the text at once', async function ({ page }) {
        const problems = watchConsole(page);
        await openProfileSettings(page);
        await expect(slider(page)).toHaveValue('4');
        await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Medium');
        await expect(page.getByText('Your text size: Medium', { exact: true })).toBeVisible();
        expect(await bodySize(page)).toBe(18);

        await slider(page).focus();
        for (const step of [{ key: 'ArrowRight', at: 4 }, { key: 'ArrowUp', at: 5 }, { key: 'ArrowLeft', at: 4 }, { key: 'End', at: 6 }, { key: 'Home', at: 0 }, { key: 'ArrowRight', at: 1 }]) {
            await page.keyboard.press(step.key);
            const size = TEXT_SIZES[step.at];
            await expect(slider(page)).toHaveAttribute('aria-valuetext', size.name);
            await expect(page.getByText('Your text size: ' + size.name, { exact: true })).toBeVisible();
            await expect.poll(function () { return bodySize(page); }).toBe(size.body);
            await expect(slider(page)).toBeFocused();
        }

        // The choice is kept for the next visit, on every screen.
        await isKept(page, 'text-size', 'very-small');
        await page.reload();
        await appHasStarted(page);
        await expect.poll(function () { return bodySize(page); }).toBe(16);
        await expect(slider(page)).toHaveValue('2');
        await page.goto(page.url().split('#')[0] + '#tm/more');
        await expect(screenTitle(page)).toHaveText('More');
        expect(await bodySize(page)).toBe(16);
        expect(problems).toEqual([]);
    });

    test('has two buttons that do the same without dragging, and they stay under the pointer', async function ({ page }) {
        await openProfileSettings(page);
        const smaller = page.getByRole('button', { name: 'Smaller text', exact: true });
        const larger = page.getByRole('button', { name: 'Larger text', exact: true });
        const said = page.locator('#trackmaster-app .tm-size [role="status"]');
        await expect(said).toHaveText('');
        for (const button of [smaller, larger]) {
            const box = await button.boundingBox();
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
        }
        // The pointer does not move between the clicks, near the top edge of the button.
        const box = await larger.boundingBox();
        for (const size of TEXT_SIZES.slice(4)) {
            await page.mouse.click(box.x + box.width / 2, box.y + 6);
            await expect(slider(page)).toHaveAttribute('aria-valuetext', size.name);
            await expect(said).toHaveText('Text size: ' + size.name);
            await expect(larger).toBeFocused();
        }
        // At the end the button says that it cannot go on, keeps the focus, and changes nothing.
        await expect(larger).toHaveAttribute('aria-disabled', 'true');
        await page.keyboard.press('Enter');
        await expect(slider(page)).toHaveValue('7');
        await expect(larger).toBeFocused();
        await expect(smaller).toHaveAttribute('aria-disabled', 'false');

        await smaller.focus();
        for (let press = 0; press < 8; press++) { await page.keyboard.press('Enter'); }
        await expect(slider(page)).toHaveValue('1');
        await expect(smaller).toHaveAttribute('aria-disabled', 'true');
        expect(await bodySize(page)).toBe(15);
        await isKept(page, 'text-size', 'smallest');
    });

    // The header above the slider gets shorter with the text, and a screen at its top cannot scroll back.
    for (const width of [1280, 768, 390, 320]) {
        test('both buttons stay under a pointer that does not move, in a window ' + width + ' pixels wide', async function ({ page }) {
            await page.setViewportSize({ width: width, height: 800 });
            await openProfileSettings(page);
            for (const step of [{ name: 'Larger text', end: '7' }, { name: 'Smaller text', end: '1' }, { name: 'Larger text', end: '7' }, { name: 'Smaller text', end: '1' }]) {
                // Each round starts at the top of the screen, as when the screen opens.
                await page.locator('#trackmaster-app .tm-app').evaluate(function (app) { app.scrollTop = 0; });
                const box = await page.getByRole('button', { name: step.name, exact: true }).boundingBox();
                const start = Number(await slider(page).inputValue());
                const clicks = Math.abs(Number(step.end) - start);
                for (let click = 1; click <= clicks; click++) {
                    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
                    await expect(slider(page), step.name + ', click ' + click).toHaveValue(String(start + (step.end === '7' ? click : -click)));
                }
            }
            // The space above the part does not add up.
            const space = await page.locator('#trackmaster-app .tm-choices').first().evaluate(function (part) { return parseFloat(getComputedStyle(part).paddingTop); });
            expect(space).toBeLessThan(250);
        });
    }

    test('follows the pointer while a person drags, and the track keeps its width', async function ({ page }) {
        await openProfileSettings(page);
        const track = await slider(page).boundingBox();
        // The middle of the handle at each notch. The handle is 24 pixels wide.
        const notch = function (index) { return track.x + 12 + (track.width - 24) * index / 6; };
        await page.mouse.move(notch(3), track.y + track.height / 2);
        await page.mouse.down();
        for (const index of [4, 5, 6, 5, 2, 0]) {
            await page.mouse.move(notch(index), track.y + track.height / 2);
            await expect(slider(page)).toHaveAttribute('aria-valuetext', TEXT_SIZES[index].name);
            const now = await slider(page).boundingBox();
            expect([now.x, now.width]).toEqual([track.x, track.width]);
        }
        await page.mouse.up();
        await isKept(page, 'text-size', 'smallest');
    });

    test('changes every text of the app, and nothing else', async function ({ page }) {
        await openLocalSite(page, { parts: true, moduleLoader: true });
        await appHasStarted(page);
        const medium = await everyTextSize(page);
        expect(medium.length).toBeGreaterThan(100);
        // The space around the text, and the widths of the sidebar and of the pictures.
        const shape = function () {
            return page.evaluate(function () {
                function style(selector, names) {
                    const computed = getComputedStyle(document.querySelector('#trackmaster-app ' + selector));
                    return names.map(function (name) { return computed.getPropertyValue(name); });
                }
                return [style('.tm-side', ['width']), style('.tm-person-picture', ['width', 'height']), style('.tm-main', ['padding-left', 'padding-bottom']),
                    style('.tm-btn', ['padding-left', 'padding-top', 'min-height']), style('.tm-input', ['padding-left', 'min-height']), style('.tm-brand', ['padding-left', 'gap'])];
            });
        };
        const mediumShape = await shape();
        for (const size of TEXT_SIZES) {
            await callApp(page, 'look.choose', [{ textSize: size.id }]);
            await expect.poll(function () { return bodySize(page); }).toBe(size.body);
            const now = await everyTextSize(page);
            expect(now.length).toBe(medium.length);
            const wrong = now.filter(function (item, index) { return Math.abs(item.size - medium[index].size * size.body / 18) > 0.05; });
            expect(wrong, size.name).toEqual([]);
            const tooSmall = now.filter(function (item) { return item.size < SMALLEST_TEXT; });
            expect(tooSmall, size.name).toEqual([]);
            expect(await shape()).toEqual(mediumShape);
        }
    });

    test('every text size in the style sheet depends on the choice', function () {
        const css = fs.readFileSync(path.join(REPO_ROOT, 'src', 'app', 'trackmaster.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        const sizes = css.match(/font-size:[^;}]+/g);
        expect(sizes.length).toBeGreaterThan(20);
        expect(sizes.filter(function (size) { return size.indexOf('var(--tm-type)') === -1; })).toEqual([]);
    });

    test('is added to the text size that a person set in the browser', async function ({ page }) {
        await openProfileSettings(page);
        await page.evaluate(function () { document.documentElement.style.fontSize = '200%'; });
        expect(await bodySize(page)).toBe(36);
        await slider(page).press('End');
        await expect.poll(function () { return bodySize(page); }).toBe(48);
    });

    test('a kept value that is not a text size is not used, and an unknown one is refused', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        await callApp(page, 'core.profile.set', ['text-size', '9rem;color:red']);
        await page.reload();
        await appHasStarted(page);
        await callApp(page, 'look.load');
        expect((await callApp(page, 'look.current')).value.textSize).toBe('medium');
        const refused = await callApp(page, 'look.choose', [{ textSize: 'constructor' }]);
        expect(refused.ok).toBe(false);
        expect(refused.userMessage).toBe('TrackMaster does not have that theme, color palette, or text size. Choose one of the others.');
        expect(await bodySize(page)).toBe(18);
    });

    test('says so when the browser does not keep the size', async function ({ page }) {
        await page.addInitScript(function () {
            window.IDBObjectStore.prototype.put = function () { throw new DOMException('The disk is full.', 'QuotaExceededError'); };
        });
        await page.setViewportSize({ width: 1280, height: 450 });
        await openProfileSettings(page);
        const before = await slider(page).boundingBox();
        await slider(page).press('ArrowRight');
        await expect(page.getByRole('alert')).toContainText('Your browser did not keep this choice');
        expect(await bodySize(page)).toBe(20);
        // The message is said once. It stays while the person goes on choosing, and moves nothing.
        await page.getByRole('alert').evaluate(function (alert) { alert.dataset.first = 'yes'; });
        for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home']) {
            await slider(page).press(key);
            await expect(page.getByRole('alert')).toHaveAttribute('data-first', 'yes');
        }
        await expect(page.getByRole('alert')).toHaveCount(1);
        expect(Math.abs((await slider(page).boundingBox()).y - before.y)).toBeLessThanOrEqual(2);
    });

    test('leaves the slider room for every size when the browser has large text and the window is narrow', async function () {
        // The text size in the settings of the browser itself, which only a new browser can have.
        const browser = await chromium.launch({ args: ['--blink-settings=defaultFontSize=32'] });
        const page = await browser.newPage({ viewport: { width: 320, height: 900 } });
        await openProfileSettings(page);
        expect(await bodySize(page)).toBe(36);
        // With text this large, the slider can be under the lower edge of the window.
        await slider(page).evaluate(function (input) { input.scrollIntoView({ block: 'center' }); });
        const track = await slider(page).boundingBox();
        expect(track.width).toBeGreaterThan(240);
        for (const index of [0, 1, 2, 3, 4, 5, 6]) {
            await page.mouse.click(track.x + 24 + (track.width - 48) * index / 6, track.y + track.height / 2);
            await expect(slider(page)).toHaveAttribute('aria-valuetext', TEXT_SIZES[index].name);
        }
        for (const size of TEXT_SIZES) {
            await callApp(page, 'look.choose', [{ textSize: size.id }]);
            await expect.poll(function () { return bodySize(page); }).toBe(size.body * 2);
            const widths = await pageWidths(page);
            expect(widths.content, size.name).toBeLessThanOrEqual(widths.window);
        }
        await browser.close();
    });

    test('shows in a contrast theme of the computer which button cannot go on', async function ({ page }) {
        await page.emulateMedia({ forcedColors: 'active' });
        await openProfileSettings(page);
        await slider(page).press('End');
        const color = function (name) { return page.getByRole('button', { name: name, exact: true }).evaluate(function (button) { return getComputedStyle(button).color; }); };
        await expect.poll(function () { return color('Larger text'); }).not.toBe(await color('Smaller text'));
    });

    // Returns what does not fit: a control whose text is wider or taller than it, and text that is over a control
    // next to it. A box that hides what does not fit counts too.
    function misfits(page) {
        return page.locator('#trackmaster-app .tm-app').evaluate(function (app) {
            const isSeen = function (element) { return element.getClientRects().length > 0 && !element.closest('.tm-vh, .tm-skip, .tm-backdrop, [aria-hidden="true"]'); };
            const found = [];
            const nameOf = function (element) { return (element.getAttribute('class') || element.tagName) + ': ' + element.textContent.trim().slice(0, 30); };
            app.querySelectorAll('*').forEach(function (element) {
                if (!isSeen(element) || !element.textContent.trim()) { return; }
                const style = getComputedStyle(element);
                const hides = style.overflowX === 'hidden' || style.overflowY === 'hidden';
                const isBox = element.matches('a, button, label, dt, dd, th, td, .tm-brand, .tm-choice, .tm-badge, .tm-callout, .tm-btn');
                if ((hides || isBox) && style.display !== 'inline' && (element.scrollWidth > element.clientWidth + 2 || element.scrollHeight > element.clientHeight + 2)) {
                    found.push('too small, ' + nameOf(element));
                }
            });
            // The text of each element, as its lines, against every control that is not around it.
            const controls = Array.from(app.querySelectorAll('a, button, input, select, textarea')).filter(isSeen);
            app.querySelectorAll('h1, h2, p, span, label, dt, dd, th, td').forEach(function (element) {
                const hasText = Array.from(element.childNodes).some(function (node) { return node.nodeType === 3 && node.textContent.trim(); });
                if (!hasText || !isSeen(element)) { return; }
                const range = document.createRange();
                range.selectNodeContents(element);
                const inDrawer = !!element.closest('.tm-side-holder');
                Array.from(range.getClientRects()).forEach(function (line) {
                    controls.forEach(function (control) {
                        if (control.contains(element) || element.contains(control) || !!control.closest('.tm-side-holder') !== inDrawer) { return; }
                        const box = control.getBoundingClientRect();
                        const across = Math.min(line.right, box.right) - Math.max(line.left, box.left);
                        const down = Math.min(line.bottom, box.bottom) - Math.max(line.top, box.top);
                        if (across > 2 && down > 4) { found.push(nameOf(element) + ' is over ' + nameOf(control)); }
                    });
                });
            });
            return found;
        });
    }

    test('that check finds a box that is too small, and text over a control', async function ({ page }) {
        await openLocalSite(page, { hash: '#tm/more' });
        await appHasStarted(page);
        expect(await misfits(page)).toEqual([]);
        await page.locator('#trackmaster-app .tm-links a').first().evaluate(function (link) { link.style.cssText = 'height: 1.25rem; min-height: 0; padding: 0'; });
        expect((await misfits(page)).length).toBeGreaterThan(0);
    });

    test('a long word of a title stays whole next to its icon', async function ({ page }) {
        await page.setViewportSize({ width: 320, height: 800 });
        await openLocalSite(page);
        await appHasStarted(page);
        await callApp(page, 'look.choose', [{ theme: 'layered', textSize: 'largest' }]);
        for (const screen of [{ address: 'consultations', lines: 1 }, { address: 'organizations', lines: 1 }, { address: 'publications', lines: 1 }, { address: 'groups', lines: 3 }]) {
            await callApp(page, 'screens.open', [screen.address]);
            await expect.poll(function () { return page.evaluate(function () { return window.location.hash; }); }).toBe('#tm/' + screen.address);
            const lines = await screenTitle(page).evaluate(function (title) { return Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)); });
            expect(lines, screen.address).toBeLessThanOrEqual(screen.lines);
            const widths = await pageWidths(page);
            expect(widths.content).toBeLessThanOrEqual(widths.window);
        }
    });

    for (const size of [TEXT_SIZES[0], TEXT_SIZES[6]]) {
        test('at ' + size.name + ', every screen passes the scan, fits a window of 320 pixels, and cuts off no text', async function ({ page }) {
            await openLocalSite(page, { standIn: createStandIn({ owners: [3, 7] }) });
            await appHasStarted(page);
            await callApp(page, 'look.choose', [{ textSize: size.id }]);
            for (const width of [1280, 320]) {
                await page.setViewportSize({ width: width, height: 800 });
                for (const address of ['home', 'more', 'settings', 'profile-settings', 'settings/list-setup', 'settings/site-check', 'people']) {
                    await callApp(page, 'screens.open', [address]);
                    await expect.poll(function () { return bodySize(page); }).toBe(size.body);
                    await expect(screenTitle(page)).toBeVisible();
                    const widths = await pageWidths(page);
                    expect(widths.content, address + ' at ' + width).toBeLessThanOrEqual(widths.window);
                    expect(await misfits(page), address + ' at ' + width).toEqual([]);
                    const scan = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('#trackmaster-app').analyze();
                    expect(scan.violations).toEqual([]);
                }
            }
            await page.getByRole('button', { name: 'Menu', exact: true }).click();
            await expect(sidebar(page)).toBeVisible();
            expect(await misfits(page), 'the open menu').toEqual([]);
            const widths = await pageWidths(page);
            expect(widths.content).toBeLessThanOrEqual(widths.window);
        });
    }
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
