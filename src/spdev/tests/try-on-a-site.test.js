/*
This file is part of TrackMaster
src/spdev/tests/try-on-a-site.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Checks of try-on-a-site.js, the script that a person pastes into the browser console
         on a test site. The script runs here in Node.js against the stand-in for SharePoint,
         with the library on a made-up page and a made-up Image. The checks show that it
         always reaches the line "Finished.", numbers its steps in order, prints no address,
         name, account, or title, and says what to do when a row may be left in the list.
Notes: See README file for documentation and full license information.
       Run every check of the library from the top folder of the repository with:
         node --test "src/spdev/tests/*.test.js"
       These checks show what the script prints for the answers of the stand-in. They do not
       show what a real SharePoint site answers, which is what the script is for.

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

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { createStandIn, ORIGIN, SITE_PATH } = require('./sharepoint-stand-in');
const { loadLibrary, libraryVersion } = require('./load-library');
const tools = require('./check-tools');

// ### Load Configuration ###

// The script, as a person pastes it.
const SCRIPT_TEXT = fs.readFileSync(path.join(__dirname, 'try-on-a-site.js'), 'utf8');
// The list that the script uses, and the columns it reads. A real list has the last three
// without anyone adding them. The stand-in has only the columns that a check gives it.
const LIST_ADDRESS = '/Lists/SpdevTry';
const LIST_COLUMNS = ['Title', 'owshiddenversion', 'Created', 'Attachments'];
// How many steps the script has, and how many rows it adds when every add works.
const STEP_COUNT = 25;
const ROWS_ADDED = 18;
// What the output must never hold: the made-up host, site, and list, the made-up person, and
// the titles of the rows that the script adds.
const NEVER_PRINTED = [ORIGIN, 'contoso', 'sharepoint.com', SITE_PATH, 'example-site', 'https:', LIST_ADDRESS, 'SpdevTry',
    'Pat Example', 'Sam Sample', 'pat@example.org', 'example.org', 'membership', 'CaseCheck', 'O\'Brien', '& Sons'];

// ### Small Functions ###

// True for a request that adds a row: a POST to the rows of a list with no other method named.
function isAdd(url, init) {
    return /\/items\?/.test(url) && init.method === 'POST' && !(init.headers || {})['X-HTTP-Method'];
}

// True for a request that deletes a row.
function isDelete(init) {
    return (init.headers || {})['X-HTTP-Method'] === 'DELETE';
}

// True for a request that moves a row to the recycle bin with recycle().
function isRecycle(url) {
    return /\/recycle\(\)\?/.test(url);
}

/**
 * Runs the script once, the way a browser console does, and waits until it has ended.
 * @param {Object} [options]
 * @param {Object} [options.standInOptions] The options of createStandIn.
 * @param {{hasPageObject: boolean}} [options.pageCase] One of tools.PAGES. The default is a page
 *     without the page object.
 * @param {Function} [options.change] A function as tools.withFetch takes it, to change one
 *     answer. It is called with the address, the settings of the request, and a function that
 *     sends the request on.
 * @param {boolean} [options.hasLibrary] False for a page that has not loaded the library.
 * @param {Function} [options.arrange] Called with the stand-in before the script runs.
 * @returns {Promise<{printed: Array<string>, lines: Array<string>, list: Object, standIn: Object, window: Object}>}
 *     Each text that the script gave to console.log, the lines of the last one, the list
 *     of the stand-in, the stand-in, and the window of the made-up page.
 */
async function runScript(options) {
    const opts = options || {};
    const standIn = createStandIn(opts.standInOptions);
    const list = standIn.addList(LIST_ADDRESS, { columns: LIST_COLUMNS });

    // SharePoint fills in three columns of every row by itself. The stand-in does not, so they
    // are filled in here before and after each request: the version, the time the row was
    // created, and that the row has no attachment.
    function fillOwnColumns() {
        list.rows.forEach(function (row) {
            row.values.owshiddenversion = row.version;
            if (!row.values.Created) { row.values.Created = new Date().toISOString(); }
            row.values.Attachments = false;
        });
    }
    const answering = tools.withFetch(standIn, async function (url, init, sendOn) {
        fillOwnColumns();
        const answer = await (opts.change ? opts.change(url, init, sendOn) : sendOn());
        fillOwnColumns();
        return answer;
    });

    const pageCase = opts.pageCase || tools.PAGES[1];
    const page = loadLibrary(Object.assign(tools.pageOptions(pageCase), { standIn: answering }));
    if (opts.hasLibrary === false) { delete page.window.SPDev; }
    if (opts.arrange) { opts.arrange(standIn); }

    // Stands in for the browser's Image: it asks the stand-in for the picture, and then calls
    // the listener for load or for error, as a browser does after the script has gone on.
    function MadeUpImage() {
        const listeners = {};
        const image = this;
        image.naturalWidth = 0;
        image.naturalHeight = 0;
        image.addEventListener = function (name, listener) { listeners[name] = listener; };
        Object.defineProperty(image, 'src', {
            set: function (address) {
                const answer = standIn.answer({ method: 'GET', url: address });
                const isPicture = answer.status === 200 && /^image\//.test(String(answer.headers['Content-Type']));
                if (isPicture) { image.naturalWidth = 1; image.naturalHeight = 1; }
                setImmediate(function () {
                    const listener = listeners[isPicture ? 'load' : 'error'];
                    if (listener) { listener(); }
                });
            }
        });
    }

    const printed = [];
    const consolePage = {
        window: page.window,
        Image: MadeUpImage,
        console: { log: function (text) { printed.push(String(text)); } }
    };
    vm.createContext(consolePage);
    await vm.runInContext(SCRIPT_TEXT, consolePage, { filename: 'try-on-a-site.js' });
    return {
        printed: printed,
        lines: printed.length > 0 ? printed[printed.length - 1].split('\n') : [],
        list: list,
        standIn: standIn,
        window: page.window
    };
}

// Gives the result line of one step, without its number.
function lineOf(run, number) {
    const start = number + '. ';
    const found = run.lines.filter(function (line) { return line.indexOf(start) === 0; });
    assert.strictEqual(found.length, 1, 'The results have ' + found.length + ' lines for step ' + number + '.');
    return found[0].slice(start.length);
}

// Checks that nothing personal and nothing that names the site is in what the script printed.
function assertNothingPrivate(run) {
    const text = run.printed.join('\n');
    NEVER_PRINTED.forEach(function (part) {
        assert.strictEqual(text.toLowerCase().indexOf(part.toLowerCase()), -1, 'The output holds "' + part + '".');
    });
}

// ### The Script Against the Stand-In ###

describe('try-on-a-site.js against the stand-in', function () {
    tools.PAGES.forEach(function (pageCase) {
        test('reaches "Finished." with every step in order and nothing private, ' + pageCase.name, async function () {
            const run = await runScript({ pageCase: pageCase });
            assert.strictEqual(run.printed.length, 2);
            assert.strictEqual(run.printed[0], 'Trying spdev.js ' + libraryVersion() + ' on this site. This takes about a minute. ' +
                'Up to two refused requests show in red, from steps 12 and 23, and they are expected.');
            assert.strictEqual(run.lines[0], 'Results (spdev.js ' + libraryVersion() + ', body form used for changes: small)');
            assert.strictEqual(run.lines[run.lines.length - 1], 'Finished.');

            // The steps are numbered from 1 with no number left out, and each has one line.
            const numbers = run.lines.slice(1, -1).map(function (line) { return Number(/^(\d+)\. /.exec(line)[1]); });
            const expected = [];
            for (let number = 1; number <= STEP_COUNT; number += 1) { expected.push(number); }
            assert.deepStrictEqual(numbers, expected);
            assertNothingPrivate(run);

            assert.strictEqual(lineOf(run, 1), 'The library finds the site: yes, starting from the ' +
                (pageCase.hasPageObject ? 'page object' : 'page address') + '. The page has its own page object: ' +
                (pageCase.hasPageObject ? 'yes' : 'no') + '. This site is a subsite: no');
            assert.strictEqual(lineOf(run, 4), 'SharePoint says who is signed in: has an ID: yes, has a sign-in name: yes, ' +
                'has an email address: yes, site admin: no');
            assert.strictEqual(lineOf(run, 5), 'Site owner, by each of the three checks: site admin: no, Full Control: no, ' +
                'in the owners group: no (1 person in the group). The library says: no');
            assert.strictEqual(lineOf(run, 6), 'The picture of the signed-in person loads: yes, 1 by 1 pixels');
            assert.strictEqual(lineOf(run, 8), 'Adding a row with no type named in the body: HTTP 201. ' +
                'The answer has the new row\'s ID: yes. The answer gives the row version: yes');
            // The stand-in gives a version as an ID and a number between double quotes, as a test site did.
            assert.strictEqual(lineOf(run, 10), 'Reading one row gives its version: HTTP 200. Version in the answer: yes. ' +
                'It is a number between double quotes: no');
            assert.strictEqual(lineOf(run, 12), 'Saving again with the old version is refused: yes, with HTTP 412');
            assert.strictEqual(lineOf(run, 13), 'The version of every row in one read, asked for as odata=minimalmetadata: ' +
                '2 of 2 rows have a version. The one of the first row is the same as the version that a read of that row gives: no');
            assert.strictEqual(lineOf(run, 14), 'The version of every row in one read, from the owshiddenversion column: ' +
                '2 of 2 rows have the column. Between double quotes it is the same as the row version: no');
            assert.strictEqual(lineOf(run, 17), 'Reading every page, 5 rows at a time: 16 rows in pages, 16 rows in one page. The same: yes');

            // The three filters on the columns that every list has: a status and two counts.
            assert.strictEqual(lineOf(run, 19), 'A filter on Created with a date and time that has milliseconds: ' +
                'HTTP 200. 16 rows found, of 16 in the list');
            assert.strictEqual(lineOf(run, 20), 'A filter on the Yes/No column Attachments, with the value written as 0: ' +
                'HTTP 200. 16 rows found, of 16 in the list');
            assert.strictEqual(lineOf(run, 21), 'A filter that compares Title with null: HTTP 200. 16 rows found, of 16 in the list');

            // On a test site a DELETE removed the row for good, and the stand-in does the same.
            assert.strictEqual(lineOf(run, 22), 'A delete with the row version puts the row in the recycle bin: ' +
                'HTTP 200. Rows of this script in the recycle bin before: 0, after: 0');
            // recycle() ignores the version it is sent, as on a test site, so step 23 moves its row too.
            assert.strictEqual(lineOf(run, 23), 'recycle() with an old version is refused: no. ' +
                'SharePoint moved the row to the recycle bin with HTTP 200');
            assert.strictEqual(lineOf(run, 24), 'recycle() with the row version puts the row in the recycle bin: HTTP 200. ' +
                'The answer names the recycle bin item: yes. Rows of this script in the recycle bin before: 1, after: 2');
            assert.strictEqual(lineOf(run, 25), 'Clean up: 15 rows deleted, of 15 that the script still had. The script sent 18 adds.');
            // Every row that the script added is gone, and only the rows of steps 23 and 24 are in the recycle bin.
            assert.strictEqual(run.list.rows.length, 0);
            assert.deepStrictEqual(run.standIn.recycleBin, [
                { list: LIST_ADDRESS, Id: 17, Title: 'SpdevTry row recycled late, changed' },
                { list: LIST_ADDRESS, Id: 18, Title: 'SpdevTry row recycled' }
            ]);
        });
    });

    test('puts the page object back after the step that takes it away', async function () {
        const run = await runScript({ pageCase: tools.PAGES[0] });
        assert.strictEqual(typeof run.window._spPageContextInfo, 'object');
        assert.strictEqual(lineOf(run, 2), 'The site is found the same without the page object: yes, starting from the page address');
    });

    test('the filter on Created is sent with a date and time of one day ago that has milliseconds', async function () {
        const filters = [];
        const before = Date.now();
        const run = await runScript({
            change: function (url, init, sendOn) {
                const found = /[?&]\$filter=([^&]*)/.exec(url);
                if (found) { filters.push(decodeURIComponent(found[1])); }
                return sendOn();
            }
        });
        const created = filters.filter(function (filter) { return filter.indexOf('Created ') === 0; });
        assert.strictEqual(created.length, 1);
        const time = /^Created ge datetime'(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)'$/.exec(created[0]);
        assert.ok(time, 'The filter is not in the form Created ge datetime\'...\' with milliseconds.');
        const oneDay = 24 * 60 * 60 * 1000;
        assert.ok(Date.parse(time[1]) >= before - oneDay && Date.parse(time[1]) <= Date.now() - oneDay);
        assert.ok(filters.indexOf('Attachments eq 0') !== -1);
        assert.ok(filters.indexOf('Title ne null') !== -1);
        // The date and time is in the request only, and never in what the script prints.
        assert.strictEqual(run.printed.join('\n').indexOf(time[1]), -1);
    });

    test('reaches "Finished." and reports each failure when the stand-in gives the answers that have not been seen', async function () {
        const run = await runScript({
            standInOptions: {
                saveNeedsType: true, deleteRecycles: true, recycleChecksVersion: true, minimalVersionMatchesHeader: true,
                folderAnswersForSite: false,
                pictureFound: false, filterAcceptsUnseenForms: false, saveGivesVersion: false
            }
        });
        assert.strictEqual(run.lines[0], 'Results (spdev.js ' + libraryVersion() + ', body form used for changes: verbose)');
        assert.strictEqual(run.lines[run.lines.length - 1], 'Finished.');
        assert.strictEqual(run.lines.length, STEP_COUNT + 2);
        assertNothingPrivate(run);
        assert.strictEqual(lineOf(run, 3), 'contextinfo from the address of a library answers with the nearest site: failed (not-found, HTTP 404)');
        assert.strictEqual(lineOf(run, 6), 'The picture of the signed-in person loads: no');
        assert.strictEqual(lineOf(run, 8), 'Adding a row with no type named in the body: failed (failed, HTTP 400)');
        assert.strictEqual(lineOf(run, 9), 'Adding a row with the type named in the body: HTTP 201. The answer gives the row version: yes');
        assert.strictEqual(lineOf(run, 11), 'Saving with the version that was read: HTTP 204. The answer gives the new version: no');
        assert.strictEqual(lineOf(run, 13), 'The version of every row in one read, asked for as odata=minimalmetadata: ' +
            '1 of 1 row has a version. The one of the first row is the same as the version that a read of that row gives: yes');
        assert.strictEqual(lineOf(run, 19), 'A filter on Created with a date and time that has milliseconds: failed (failed, HTTP 400)');
        assert.strictEqual(lineOf(run, 20), 'A filter on the Yes/No column Attachments, with the value written as 0: failed (failed, HTTP 400)');
        assert.strictEqual(lineOf(run, 21), 'A filter that compares Title with null: failed (failed, HTTP 400)');
        assert.strictEqual(lineOf(run, 22), 'A delete with the row version puts the row in the recycle bin: ' +
            'HTTP 200. Rows of this script in the recycle bin before: 0, after: 1');
        assert.strictEqual(lineOf(run, 23), 'recycle() with an old version is refused: yes, with HTTP 412');
        assert.strictEqual(lineOf(run, 24), 'recycle() with the row version puts the row in the recycle bin: HTTP 200. ' +
            'The answer names the recycle bin item: yes. Rows of this script in the recycle bin before: 1, after: 2');
        // SharePoint refused one add and said so, so the script knows that it added no row.
        assert.strictEqual(lineOf(run, 25), 'Clean up: 15 rows deleted, of 15 that the script still had. The script sent 18 adds.');
        assert.strictEqual(run.list.rows.length, 0);
    });
});

// ### Rows That Stay in the List ###

describe('The clean-up step of try-on-a-site.js', function () {
    [
        { name: 'one row that fails', failing: [5], kind: 'failed', status: 500, left: 1,
            line: 'Clean up: 14 rows deleted, of 15 that the script still had. 1 row could not be deleted. ' +
                'The try failed (failed, HTTP 500). Delete that row by hand, or delete the list. The script sent 18 adds.' },
        { name: 'three rows that fail', failing: [3, 5, 9], kind: 'refused', status: 403, left: 3,
            line: 'Clean up: 12 rows deleted, of 15 that the script still had. 3 rows could not be deleted. ' +
                'The last try failed (refused, HTTP 403). Delete those rows by hand, or delete the list. The script sent 18 adds.' }
    ].forEach(function (failure) {
        test('goes on after ' + failure.name + ', and reports both counts and what to do', async function () {
            let deletes = 0;
            const made = { standIn: null };
            const run = await runScript({
                arrange: function (standIn) { made.standIn = standIn; },
                change: function (url, init, sendOn) {
                    // The first delete is step 22. Steps 23 and 24 send recycle() and no delete, so
                    // the clean-up sends every other delete.
                    if (isDelete(init)) {
                        deletes += 1;
                        if (failure.failing.indexOf(deletes) !== -1) { made.standIn.failNext(failure.status, 'The request failed for pat@example.org.'); }
                    }
                    return sendOn();
                }
            });
            assert.strictEqual(run.lines[run.lines.length - 1], 'Finished.');
            assert.strictEqual(lineOf(run, 25), failure.line);
            // Every row was tried, and only the rows that failed are left. The rows of steps 23
            // and 24 left the list through recycle() and not through a DELETE.
            assert.strictEqual(deletes, ROWS_ADDED - 2);
            assert.strictEqual(run.list.rows.length, failure.left);
            assertNothingPrivate(run);
        });
    });

    test('goes on after the read of a row fails, and still deletes the rows after it', async function () {
        let readsInCleanUp = 0;
        let recycles = 0;
        const made = { standIn: null };
        const run = await runScript({
            arrange: function (standIn) { made.standIn = standIn; },
            change: function (url, init, sendOn) {
                if (isRecycle(url)) { recycles += 1; }
                // After the two recycles of steps 23 and 24, each read of one row is the read
                // before a delete of the clean-up.
                if (recycles >= 2 && init.method === 'GET' && /\/items\(\d+\)\?/.test(url)) {
                    readsInCleanUp += 1;
                    if (readsInCleanUp === 2) { made.standIn.signOut('401'); } else { made.standIn.signIn(); }
                }
                return sendOn();
            }
        });
        assert.strictEqual(lineOf(run, 25), 'Clean up: 14 rows deleted, of 15 that the script still had. 1 row could not be deleted. ' +
            'The try failed (signed-out, HTTP 401). Delete that row by hand, or delete the list. The script sent 18 adds.');
        assert.strictEqual(run.list.rows.length, 1);
    });

    test('says that rows may still be in the list when no add gave the ID of its row', async function () {
        const run = await runScript({
            change: async function (url, init, sendOn) {
                if (!isAdd(url, init)) { return sendOn(); }
                // SharePoint adds the row and answers with no body.
                await sendOn();
                return tools.answerOf(204, '');
            }
        });
        assert.strictEqual(run.lines[run.lines.length - 1], 'Finished.');
        assert.strictEqual(lineOf(run, 8), 'Adding a row with no type named in the body: HTTP 204. ' +
            'The answer has the new row\'s ID: no. The answer gives the row version: no');
        assert.strictEqual(lineOf(run, 25), 'Clean up: 0 rows deleted, of 0 that the script still had. The script sent 18 adds. ' +
            'It could not tell whether 18 adds added a row, so rows may still be in the list. ' +
            'Open the list and delete what is left, or delete the list.');
        assert.strictEqual(run.list.rows.length, ROWS_ADDED);
        assertNothingPrivate(run);
    });

    test('says that a row may still be in the list when one add got no answer after SharePoint saved it', async function () {
        let adds = 0;
        const run = await runScript({
            change: async function (url, init, sendOn) {
                if (!isAdd(url, init)) { return sendOn(); }
                adds += 1;
                if (adds !== 3) { return sendOn(); }
                // The third add reaches SharePoint, and its answer does not reach the page.
                await sendOn();
                throw new TypeError('Failed to fetch');
            }
        });
        assert.strictEqual(lineOf(run, 15), 'eq in a filter ignores the case of letters: failed (no-answer, HTTP 0)');
        assert.strictEqual(lineOf(run, 25), 'Clean up: 14 rows deleted, of 14 that the script still had. The script sent 18 adds. ' +
            'It could not tell whether 1 add added a row, so a row may still be in the list. ' +
            'Open the list and delete what is left, or delete the list.');
        assert.strictEqual(run.list.rows.length, 1);
    });
});

// ### The Three Ways Out ###

describe('The ways try-on-a-site.js ends', function () {
    test('a page that has not loaded the library gets one line that says what to do, and no results', async function () {
        const run = await runScript({ hasLibrary: false });
        assert.deepStrictEqual(run.printed,
            ['This page has not loaded spdev.js. Open the page that has the app, then paste the script again.']);
        assert.strictEqual(run.standIn.fetchCalls.length, 0);
    });

    test('a site that is not found ends with "Finished." after step 1', async function () {
        const run = await runScript({ arrange: function (standIn) { standIn.signOut('401'); } });
        assert.deepStrictEqual(run.lines, [
            'Results',
            '1. The library finds the site: failed (signed-out, HTTP 401)',
            'Stopped, because the library did not find the site.',
            'Finished.'
        ]);
        assert.strictEqual(run.list.rows.length, 0);
    });

    test('a list that takes no row ends with "Finished." and the number of adds that were sent', async function () {
        const made = { standIn: null };
        const run = await runScript({
            arrange: function (standIn) { made.standIn = standIn; },
            change: function (url, init, sendOn) {
                if (isAdd(url, init)) { made.standIn.failNext(403, 'Access denied.'); }
                return sendOn();
            }
        });
        assert.deepStrictEqual(run.lines.slice(-4), [
            '8. Adding a row with no type named in the body: failed (refused, HTTP 403)',
            '9. Adding a row with the type named in the body: failed (refused, HTTP 403)',
            'Stopped, because no row could be added. The script sent 2 adds.',
            'Finished.'
        ]);
        assert.strictEqual(run.list.rows.length, 0);
    });

    test('a list whose adds get no answer ends with "Finished." and says that rows may be left', async function () {
        const run = await runScript({
            change: async function (url, init, sendOn) {
                if (!isAdd(url, init)) { return sendOn(); }
                await sendOn();
                throw new TypeError('Failed to fetch');
            }
        });
        assert.deepStrictEqual(run.lines.slice(-2), [
            'Stopped, because no row could be added. The script sent 2 adds. It could not tell whether 2 adds added a row, ' +
                'so rows may still be in the list. Open the list and delete what is left, or delete the list.',
            'Finished.'
        ]);
        assert.strictEqual(run.list.rows.length, 2);
    });
});

// ### The Text of the Script ###

describe('The text of try-on-a-site.js', function () {
    test('every function with a name has a comment above it', function () {
        const lines = SCRIPT_TEXT.replace(/\r/g, '').split('\n');
        const named = [];
        lines.forEach(function (line, index) {
            const found = /^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(line);
            if (!found) { return; }
            named.push(found[1]);
            assert.match(lines[index - 1], /^\s*\/\/ \S/, 'The function ' + found[1] + ' has no comment above it.');
        });
        ['say', 'failureOf', 'step', 'yesNo', 'rowsWord', 'itemsPath', 'rowPath', 'addRow', 'changeBody', 'countWhere',
            'binCount', 'recycleRow', 'addsNote']
            .forEach(function (name) { assert.notStrictEqual(named.indexOf(name), -1, 'The script has no function named ' + name + '.'); });
    });

    test('its header says that the output is safe to share, and names no place to paste it', function () {
        const header = SCRIPT_TEXT.slice(0, SCRIPT_TEXT.indexOf('*/'));
        assert.match(header, /so its output is\s+safe to share with other people\./);
        assert.doesNotMatch(header, /pull request/i);
    });

    test('prints with console.log only, and each step has its own number', function () {
        assert.doesNotMatch(SCRIPT_TEXT, /console\.(?!log\b)/);
        const numbers = (SCRIPT_TEXT.match(/await step\((\d+),/g) || []).map(function (call) { return Number(/\d+/.exec(call)[0]); });
        const expected = [];
        for (let number = 1; number <= STEP_COUNT; number += 1) { expected.push(number); }
        assert.deepStrictEqual(numbers, expected);
    });
});
