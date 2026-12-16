/*
This file is part of TrackMaster
tests/page-tools.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-15
Summary: Small functions that the checks in a browser share: the version and the build code that the
         page should show, what the page writes to the browser console, waiting until the app has
         started, finding the sidebar and the screen's heading, and calling a function of the app
         from a check.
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

const fs = require('fs');
const path = require('path');
const { expect } = require('@playwright/test');
const { DIST_DIR } = require('./local-site');

const REPO_ROOT = path.resolve(__dirname, '..');
// The accessibility rules that a scan applies: WCAG 2.0, 2.1, and 2.2, levels A and AA.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// The signed-in person of a stand-in that a check did not change.
const PERSON_NAME = 'Pat Example';

/**
 * Reads the version in src/app/version.txt.
 * @returns {string} The first line that is not empty and does not start with #, such as 2.0-beta1.
 */
function versionInSource() {
    const lines = fs.readFileSync(path.join(REPO_ROOT, 'src', 'app', 'version.txt'), 'utf8').split('\n');
    for (const line of lines) {
        const trimmed = line.replace(/\r/g, '').trim();
        if (trimmed && !trimmed.startsWith('#')) { return trimmed; }
    }
    return '';
}

/**
 * Reads the build code that the build wrote into dist/SiteAssets/scripts/trackmaster.js.
 * @returns {string} The 12 characters of the build code, or '' when the file has none.
 */
function buildCodeInDist() {
    const built = fs.readFileSync(path.join(DIST_DIR, 'SiteAssets', 'scripts', 'trackmaster.js'), 'utf8');
    const found = /^var TM_BUILD = '([0-9a-f]{12})';$/m.exec(built);
    return found ? found[1] : '';
}

/**
 * Collects what the page writes to the browser console as errors and warnings, and the errors
 * it does not catch. A script or a style sheet that the page's policy blocks shows up here.
 * Call it before the page opens.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @returns {Array<string>} A list that gets each line as it is written.
 */
function watchConsole(page) {
    const problems = [];
    page.on('console', function (message) {
        if (message.type() === 'error' || message.type() === 'warning') { problems.push(message.text()); }
    });
    page.on('pageerror', function (error) { problems.push(String(error)); });
    return problems;
}

/**
 * Collects every line the page writes to the browser console, of every kind, and the errors it
 * does not catch. A check uses it to show that nothing personal reaches the console.
 * Call it before the page opens.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @returns {Array<string>} A list that gets each line as it is written.
 */
function everyConsoleLine(page) {
    const lines = [];
    page.on('console', function (message) { lines.push(message.text()); });
    page.on('pageerror', function (error) { lines.push(String(error)); });
    return lines;
}

/**
 * Returns the console lines that the app itself wrote. The browser adds a line of its own for
 * each answer with an error status, which names no person.
 * @param {Array<string>} lines The lines from watchConsole or everyConsoleLine.
 * @returns {Array<string>} The lines that start with TrackMaster.
 */
function appLines(lines) {
    return lines.filter(function (line) { return line.indexOf('TrackMaster') === 0; });
}

/**
 * Waits until the app shows its shell with the signed-in person in the top bar, and until the
 * person's picture has loaded or has been left out.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @param {string} [name] The display name of the signed-in person. The default is Pat Example.
 * @returns {Promise<void>}
 */
async function appHasStarted(page, name) {
    await expect(page.getByRole('region', { name: 'TrackMaster' })).toBeVisible();
    await expect(page.locator('#trackmaster-app .tm-person-name')).toHaveText(name || PERSON_NAME);
    await page.waitForFunction(function () {
        const picture = document.querySelector('#trackmaster-app .tm-person-picture');
        return !picture || picture.complete;
    });
}

/**
 * The heading of the screen that is open, which is the one h1 inside the shell.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @returns {import('@playwright/test').Locator} The heading.
 */
function screenTitle(page) {
    return page.locator('#trackmaster-app .tm-main h1');
}

/**
 * The sidebar of the app.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @returns {import('@playwright/test').Locator} The sidebar, which is a navigation landmark.
 */
function sidebar(page) {
    return page.getByRole('navigation', { name: 'TrackMaster screens' });
}

/**
 * Says whether the page, or the app when it covers the window and scrolls by itself, needs
 * sideways scrolling.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @returns {Promise<{content: number, window: number}>} The width of the content and of the window.
 */
function pageWidths(page) {
    return page.evaluate(function () {
        const app = document.querySelector('#trackmaster-app .tm-app');
        return {
            content: Math.max(document.documentElement.scrollWidth, app ? app.scrollWidth : 0),
            window: document.documentElement.clientWidth
        };
    });
}

/**
 * The button with the signed-in person's picture and name, which opens their menu.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @returns {import('@playwright/test').Locator} The button.
 */
function personButton(page) {
    return page.getByRole('button', { name: /^Signed in as / });
}

/**
 * Calls one function of the app in the page, and gives back how it ended.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @param {string} name The function's name after TrackMaster, such as data.rows or core.profile.get.
 * @param {Array} [args] The values to call it with.
 * @returns {Promise<Object>} { ok: true, value } when the function gave a value or its promise
 *     resolved. Otherwise { ok: false } with the error's name, kind, status, code, detail,
 *     message, and userMessage.
 */
function callApp(page, name, args) {
    return page.evaluate(function (input) {
        let owner = null;
        let target = window.TrackMaster;
        input.name.split('.').forEach(function (part) {
            owner = target;
            target = target[part];
        });
        let result;
        try {
            result = Promise.resolve(target.apply(owner, input.args));
        } catch (error) {
            result = Promise.reject(error);
        }
        return result.then(function (value) {
            return { ok: true, value: value };
        }, function (error) {
            return {
                ok: false, name: error.name, kind: error.kind, status: error.status, code: error.code,
                detail: error.detail, message: error.message, userMessage: error.userMessage
            };
        });
    }, { name: name, args: args || [] });
}

module.exports = {
    REPO_ROOT: REPO_ROOT,
    WCAG_TAGS: WCAG_TAGS,
    PERSON_NAME: PERSON_NAME,
    versionInSource: versionInSource,
    buildCodeInDist: buildCodeInDist,
    watchConsole: watchConsole,
    everyConsoleLine: everyConsoleLine,
    appLines: appLines,
    appHasStarted: appHasStarted,
    screenTitle: screenTitle,
    sidebar: sidebar,
    pageWidths: pageWidths,
    personButton: personButton,
    callApp: callApp
};
