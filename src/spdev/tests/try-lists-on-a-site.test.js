/*
This file is part of TrackMaster
src/spdev/tests/try-lists-on-a-site.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: Checks of try-lists-on-a-site.js, the script that a person pastes into the browser console
         on a test site to try the lists and columns part of the library. The script runs here in
         Node.js against the stand-in for SharePoint. The checks show that it always reaches the
         line "Finished.", numbers its steps in order, prints nothing that names the site or a
         person, and says when a list may be left on the site.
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
const { createStandIn, MASKS, ORIGIN, SITE_PATH } = require('./sharepoint-stand-in');
const { loadLibrary, libraryVersion } = require('./load-library');

// ### Load Configuration ###

const SCRIPT_NAME = 'try-lists-on-a-site.js';
const SCRIPT_TEXT = fs.readFileSync(path.join(__dirname, SCRIPT_NAME), 'utf8');
const LIST_ADDRESS = '/Lists/SpdevTryLists';
const STEP_COUNT = 12;
// How many kinds of column the script creates, with one line for each.
const COLUMN_KINDS = 13;
const NEVER_PRINTED = [ORIGIN, 'contoso', 'sharepoint.com', SITE_PATH, 'example-site', 'https:', 'Pat Example', 'pat@example.org', 'example.org', 'membership'];

const NOT_CREATED = 'Stopped, because the list was not created as asked. This run or an earlier one may have left a list named SpdevTryLists or SPDev Try Lists. ' +
    'Delete every list with one of these names, then delete them from both recycle bins, and run the script again.';

// ### Small Functions ###

/**
 * Runs the script once, the way a browser console does, and waits until it has ended.
 * @param {Object} [options]
 * @param {Object} [options.standInOptions] The options of createStandIn.
 * @param {Function} [options.arrange] Called with the stand-in before the script runs.
 * @param {boolean} [options.hasLibrary] False for a page that has not loaded the library.
 * @returns {Promise<{printed: Array<string>, lines: Array<string>, standIn: Object}>} Each text that
 *     the script gave to console.log, the lines of the last one, and the stand-in.
 */
async function runScript(options) {
    const opts = options || {};
    const standIn = createStandIn(Object.assign({ siteMask: MASKS.fullControl }, opts.standInOptions));
    if (opts.arrange) { opts.arrange(standIn); }
    const page = loadLibrary({ standIn: standIn });
    if (opts.hasLibrary === false) { delete page.window.SPDev; }
    const printed = [];
    const consolePage = { window: page.window, console: { log: function (text) { printed.push(String(text)); } } };
    vm.createContext(consolePage);
    await vm.runInContext(SCRIPT_TEXT, consolePage, { filename: SCRIPT_NAME });
    return { printed: printed, lines: printed.length > 0 ? printed[printed.length - 1].split('\n') : [], standIn: standIn };
}

// Gives the result line of one step, without its number.
function lineOf(run, number) {
    const found = run.lines.filter(function (line) { return line.indexOf(number + '. ') === 0; });
    assert.strictEqual(found.length, 1, 'The results have ' + found.length + ' lines for step ' + number + '.');
    return found[0].slice(String(number).length + 2);
}

function assertNothingPrivate(run) {
    const text = run.printed.join('\n').toLowerCase();
    NEVER_PRINTED.forEach(function (part) { assert.strictEqual(text.indexOf(part.toLowerCase()), -1, 'The output holds "' + part + '".'); });
}

// ### The Checks ###

describe(SCRIPT_NAME + ' against the stand-in', function () {
    test('tries every step in order, prints nothing private, and moves its list to the recycle bin', async function () {
        const run = await runScript();
        assert.strictEqual(run.printed.length, 2);
        assert.strictEqual(run.lines[0], 'Results (spdev.js ' + libraryVersion() + ')');
        assert.strictEqual(run.lines[run.lines.length - 1], 'Finished.');
        const numbers = run.lines.filter(function (line) { return /^\d+\. /.test(line); }).map(function (line) { return parseInt(line, 10); });
        assert.deepStrictEqual(numbers, Array.from({ length: STEP_COUNT }, function (value, index) { return index + 1; }));
        assertNothingPrivate(run);

        assert.strictEqual(lineOf(run, 2), 'Creating a list in two steps: yes. Its address is the one asked for: yes. Its display name is the one asked for: yes');
        assert.strictEqual(lineOf(run, 3), 'Turning comments off: SharePoint knows the setting: yes. Off before: no, off afterward: yes');
        assert.strictEqual(lineOf(run, 4), 'Turning attached files off and earlier versions on: attached files off: yes, earlier versions on: yes');
        assert.strictEqual(lineOf(run, 5), 'Creating one column of each kind in two steps: ' + COLUMN_KINDS + ' of ' + COLUMN_KINDS + ' have both names as asked');
        assert.strictEqual(lineOf(run, 6), 'Changing the options of a choice column: the new options are there: yes');
        assert.strictEqual(lineOf(run, 7), 'Adding a row with several options, with no type named in the body: HTTP 201. Read back the same: yes. Its date started as today: yes');
        assert.strictEqual(lineOf(run, 8), 'A list that has a row stays when the library is asked to remove it only if it is empty: yes');
        assert.strictEqual(lineOf(run, 9), 'Giving the site\'s members the level Read on the list: members have Read: yes, and only Read: yes');
        assert.strictEqual(lineOf(run, 10), 'Letting each person change only their own rows: yes');
        assert.strictEqual(lineOf(run, 11), 'Protecting the rows that a lookup points to: the rule is there: yes. It is gone again: yes');
        assert.match(lineOf(run, 12), /^Moving the list to the recycle bin: yes\. Delete it from the recycle bin/);
        assert.strictEqual(run.standIn.listAt(LIST_ADDRESS), null);
    });

    test('a column that SharePoint names differently is counted and named by its kind', async function () {
        const run = await runScript({ standInOptions: { renamesColumns: 'TryNumber' } });
        assert.strictEqual(lineOf(run, 5), 'Creating one column of each kind in two steps: 12 of 13 have both names as asked. Number: failed (wrong-name, HTTP 200)');
    });

    test('a site that does not know the setting for comments says so', async function () {
        const run = await runScript({ standInOptions: { comments: 'unknown' } });
        assert.strictEqual(lineOf(run, 3), 'Turning comments off: SharePoint knows the setting: no. The try to turn them off: failed (failed, HTTP 400)');
    });

    test('a site that accepts the setting for comments and does not keep it says so', async function () {
        const run = await runScript({ standInOptions: { comments: 'ignored' } });
        assert.strictEqual(lineOf(run, 3), 'Turning comments off: SharePoint knows the setting: yes. Off before: no, off afterward: no');
    });

    test('a list that is still there from an earlier run stops the script with what to do', async function () {
        const run = await runScript({ arrange: function (standIn) { standIn.addList(LIST_ADDRESS, {}); } });
        assert.strictEqual(lineOf(run, 2), 'Creating a list in two steps: failed (not-sent, HTTP 0)');
        assert.deepStrictEqual(run.lines.slice(-2), [NOT_CREATED, 'Finished.']);
        assert.ok(run.standIn.listAt(LIST_ADDRESS));
    });

    test('a list that SharePoint created at another address stops the script, which says that this run may have left it', async function () {
        const run = await runScript({ arrange: function (standIn) { standIn.recycledLists.push(LIST_ADDRESS); } });
        assert.strictEqual(lineOf(run, 2), 'Creating a list in two steps: failed (wrong-name, HTTP 200)');
        assert.deepStrictEqual(run.lines.slice(-2), [NOT_CREATED, 'Finished.']);
    });

    test('a row that SharePoint refuses leaves the list where it is, and every later step has its own result', async function () {
        const run = await runScript({ arrange: function (standIn) {
            standIn.failWhen(function (request) { return request.method === 'POST' && /\/items$/.test(request.path.split('?')[0]) ? { status: 400, text: 'Refused for pat@example.org.' } : null; });
        } });
        assert.strictEqual(lineOf(run, 7), 'Adding a row with several options, with no type named in the body: failed (failed, HTTP 400)');
        assert.strictEqual(lineOf(run, 8), 'A list that has a row stays when the library is asked to remove it only if it is empty: not tried, because step 7 added no row');
        assert.match(lineOf(run, 9), /members have Read: yes/);
        assert.match(lineOf(run, 10), /: yes$/);
        assert.match(lineOf(run, 12), /: yes\./);
        assertNothingPrivate(run);
    });

    test('a person who may not manage lists gets a refusal and the line "Finished."', async function () {
        const run = await runScript({ standInOptions: { siteMask: MASKS.member } });
        assert.strictEqual(lineOf(run, 2), 'Creating a list in two steps: failed (refused, HTTP 403)');
        assert.strictEqual(run.lines[run.lines.length - 1], 'Finished.');
    });

    test('a page that has not loaded the library gets one line that says what to do', async function () {
        const run = await runScript({ hasLibrary: false });
        assert.deepStrictEqual(run.printed, ['This page has not loaded spdev.js, or it has an older copy with no lists part. Open the page that has the app, reload it, then paste the script again.']);
        assert.strictEqual(run.standIn.requests.length, 0);
    });

    test('its header says that the output is safe to share, and it prints with console.log only', function () {
        assert.match(SCRIPT_TEXT.slice(0, SCRIPT_TEXT.indexOf('*/')), /so its output is\s+safe to share with other people\./);
        assert.doesNotMatch(SCRIPT_TEXT, /console\.(?!log\b)/);
    });
});
