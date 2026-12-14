/*
This file is part of TrackMaster
src/spdev/tests/check-tools.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Small functions that the automated checks of spdev.js, the shared SharePoint library,
         share: the two kinds of made-up page, a page whose library has started, the error of a
         call that must fail, and a way to change one answer of the stand-in for SharePoint.
Notes: See README file for documentation and full license information.
       This file holds no check, so its name does not end in .test.js and the test runner does
       not run it.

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

'use strict';

const assert = require('node:assert');
const standInModule = require('./sharepoint-stand-in');
const { loadLibrary } = require('./load-library');

// ### Load Configuration ###

// The two kinds of page. Some modern pages have no window._spPageContextInfo, so every check
// that depends on how the site is found runs once for each kind.
const PAGES = [
    { name: 'with the page object', hasPageObject: true },
    { name: 'without the page object', hasPageObject: false }
];
// How many times settle lets the promises that are ready run. One request needs far fewer.
const SETTLE_TURNS = 200;

// ### Pages ###

/**
 * Gives the options of loadLibrary for one kind of page on a site.
 * @param {{hasPageObject: boolean}} pageCase One of PAGES.
 * @param {string} [siteUrl] The address of the site the page is on. The default is the first
 *     made-up site.
 * @returns {Object} pageAddress, and pageObject for a page that has the object. The object
 *     names a person who is not the one the stand-in knows, so that a check fails when the
 *     library reads the person from the page.
 */
function pageOptions(pageCase, siteUrl) {
    const address = siteUrl || standInModule.SITE_URL;
    const options = { pageAddress: address + '/SitePages/app.aspx' };
    if (pageCase.hasPageObject) {
        options.pageObject = {
            webAbsoluteUrl: address,
            siteAbsoluteUrl: standInModule.SITE_URL,
            userId: 999,
            userDisplayName: 'Sam Sample',
            userLoginName: 'sam@example.org',
            userEmail: 'sam@example.org'
        };
    }
    return options;
}

/**
 * Runs the library on one kind of page, without starting it.
 * @param {{hasPageObject: boolean}} pageCase One of PAGES.
 * @param {Object} [more]
 * @param {Object} [more.standIn] The stand-in for SharePoint. The default is a new one.
 * @param {string} [more.siteUrl] The address of the site the page is on.
 * @returns {{SPDev: Object, window: Object, standIn: Object, waits: Array<number>, loadAgain: Function}}
 *     What loadLibrary gives.
 */
function loadPage(pageCase, more) {
    const given = more || {};
    const options = pageOptions(pageCase, given.siteUrl);
    if (given.standIn) { options.standIn = given.standIn; }
    return loadLibrary(options);
}

/**
 * Runs the library on one kind of page and waits for SPDev.start().
 * @param {{hasPageObject: boolean}} pageCase One of PAGES.
 * @param {Object} [more] The options of loadPage.
 * @returns {Promise<Object>} What loadLibrary gives, with a library that has found its site.
 */
async function startedPage(pageCase, more) {
    const page = loadPage(pageCase, more);
    await page.SPDev.start();
    return page;
}

// ### Errors ###

// Checks that a value is an error of the library, and gives it back. The library runs in its
// own context, so its errors are tested by name and never with instanceof.
function libraryError(error) {
    assert.ok(error && typeof error === 'object', 'The call failed with a value that is not an error.');
    assert.strictEqual(error.name, 'SPDevError', 'The call failed with an error that is not the library\'s: ' + error);
    assert.strictEqual(typeof error.kind, 'string');
    assert.strictEqual(typeof error.status, 'number');
    assert.strictEqual(typeof error.code, 'string');
    assert.strictEqual(typeof error.detail, 'string');
    assert.strictEqual(typeof error.message, 'string');
    return error;
}

/**
 * Waits for a call that must fail, and gives back its error.
 * @param {(Promise|Function)} action A promise, or a function that returns one.
 * @returns {Promise<Error>} The error, which has name, kind, status, code, and detail.
 * @throws {Error} When the call does not fail, or fails with an error that is not the library's.
 */
async function failureOf(action) {
    let result;
    try {
        result = await (typeof action === 'function' ? action() : action);
    } catch (error) {
        return libraryError(error);
    }
    return assert.fail('The call did not fail. It gave: ' + JSON.stringify(result));
}

/**
 * Runs a function that must throw at once, and gives back its error.
 * @param {Function} action The function.
 * @returns {Error} The error, which has name, kind, status, code, and detail.
 * @throws {Error} When the function does not throw, or throws an error that is not the library's.
 */
function thrownBy(action) {
    let result;
    try {
        result = action();
    } catch (error) {
        return libraryError(error);
    }
    return assert.fail('The call did not throw. It gave: ' + JSON.stringify(result));
}

// ### Values and Answers ###

/**
 * Copies a value through JSON. An object that the library gives has the prototypes of the
 * library's own context, so a check compares a copy of it.
 * @param {*} value The value.
 * @returns {*} The copy.
 */
function plain(value) {
    return JSON.parse(JSON.stringify(value));
}

/**
 * Lets every promise that is ready run, without letting a wait end. A wait of the made-up page
 * ends only after the check gives the event loop a turn, and this function gives it none.
 * @returns {Promise<void>}
 */
async function settle() {
    for (let turn = 0; turn < SETTLE_TURNS; turn += 1) { await Promise.resolve(); }
}

/**
 * Gives a copy of a stand-in whose requests first go through a function of the check, so that
 * one check can change one answer, or do something just before a request is answered.
 * @param {Object} standIn The stand-in for SharePoint.
 * @param {Function} change Called with the address, the settings of the request, and a function
 *     that sends the request on to the stand-in. It returns an answer, or a promise of one.
 * @returns {Object} The copy. Its lists, its settings, and its records of requests are the
 *     same objects as the stand-in's.
 */
function withFetch(standIn, change) {
    return Object.assign({}, standIn, {
        fetch: function (url, init) {
            return Promise.resolve(change(String(url), init || {}, function () { return standIn.fetch(url, init); }));
        }
    });
}

/**
 * Builds an answer in the form that the stand-in for fetch gives.
 * @param {number} status The HTTP status.
 * @param {*} data The data, which becomes JSON text. A string is sent as it is.
 * @param {Object} [headers] The headers of the answer.
 * @returns {Object} An answer with status, ok, headers.get(name), and text().
 */
function answerOf(status, data, headers) {
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    const given = headers || {};
    return {
        status: status,
        ok: status >= 200 && status < 300,
        headers: {
            get: function (name) {
                const found = Object.keys(given).filter(function (key) { return key.toLowerCase() === String(name).toLowerCase(); })[0];
                return found === undefined ? null : String(given[found]);
            }
        },
        text: function () { return Promise.resolve(text); }
    };
}

/**
 * Sends a request on to the stand-in and changes the data of its answer.
 * @param {Function} sendOn The function that withFetch gives, which sends the request on.
 * @param {Function} change Called with the data of the answer. It changes the data in place.
 * @returns {Promise<Object>} The answer, with the changed data.
 */
async function changedAnswer(sendOn, change) {
    const answer = await sendOn();
    const data = JSON.parse(await answer.text());
    change(data);
    return { status: answer.status, ok: answer.ok, headers: answer.headers, text: function () { return Promise.resolve(JSON.stringify(data)); } };
}

// True when a request asks for the contextinfo of a site.
function isContextInfo(url) {
    return /\/_api\/contextinfo$/i.test(url);
}

module.exports = {
    PAGES: PAGES,
    pageOptions: pageOptions,
    loadPage: loadPage,
    startedPage: startedPage,
    failureOf: failureOf,
    thrownBy: thrownBy,
    plain: plain,
    settle: settle,
    withFetch: withFetch,
    answerOf: answerOf,
    changedAnswer: changedAnswer,
    isContextInfo: isContextInfo
};
