/*
This file is part of TrackMaster
src/spdev/tests/try-lists-on-a-site.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: A script to paste into the browser console on a test site. It tries the lists and columns
         part of spdev.js on a real SharePoint site: it creates a made-up list with one column of
         each kind, turns comments off, changes a few settings, adds one row, and moves the list
         to the recycle bin. It prints statuses, counts, and yes or no answers only.
Notes: See README file for documentation and full license information.
       It never prints an address, a name, an account, or what a row holds, so its output is
       safe to share with other people.
       Before you run it:
         1. Use a test site, never a site that people use. You need to be an owner of the site.
         2. Open the page that has the app, so that the page has loaded spdev.js.
         3. Open the browser's developer tools (F12), choose Console, paste this whole file,
            and press Enter. If the console asks you to allow pasting, follow what it says.
         4. Wait for the line "Finished." and copy everything from "Results" down to it.
       The script creates one list, named SPDev Try Lists, with one row, and moves it to the
       recycle bin before it ends. When step 2 fails, a list can stay on the site, and the results say
       so. To run the script again, first delete that list from the site's recycle bin and from the
       second-stage recycle bin.
       The other script in this folder, try-on-a-site.js, tries requests and rows.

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

(async function () {
    'use strict';

    // ### Load Configuration ###

    // The internal name and the display name of the made-up list.
    var LIST_NAME = 'SpdevTryLists';
    var LIST_DISPLAY = 'SPDev Try Lists';
    var LIST_ADDRESS = '/Lists/' + LIST_NAME;
    // One column of each kind. The formula of the calculated column names another column in braces.
    // A column that points to a list points to the made-up list itself.
    var COLUMNS = [
        { type: 'Text', name: 'TryText', display: 'Try: a line of text', indexed: true, maxLength: 50, validation: { formula: '=LEN({TryText})<40', message: 'Use fewer than 40 characters.' } },
        { type: 'Note', name: 'TryNote', display: 'Try: several lines' },
        { type: 'Choice', name: 'TryChoice', display: 'Try: one option', choices: ['One', 'Two & three', 'It\'s <four>'], def: 'One' },
        { type: 'MultiChoice', name: 'TryChoices', display: 'Try: several options', choices: ['A', 'B', 'C'] },
        { type: 'Number', name: 'TryNumber', display: 'Try: a number', min: 0, max: 100, decimals: 0 },
        { type: 'Currency', name: 'TryMoney', display: 'Try: an amount ($)' },
        { type: 'DateTime', name: 'TryDate', display: 'Try: a date', dateTime: true, def: '[today]' },
        { type: 'Boolean', name: 'TryYesNo', display: 'Try: yes or no', def: '1' },
        { type: 'URL', name: 'TryLink', display: 'Try: a link' },
        { type: 'User', name: 'TryPerson', display: 'Try: a person' },
        { type: 'Lookup', name: 'TryLookup', display: 'Try: another row', indexed: true },
        { type: 'LookupMulti', name: 'TryLookups', display: 'Try: other rows' },
        { type: 'Calculated', name: 'TryFormula', display: 'Try: a formula', result: 'Text', formula: '={TryText}&" - "&{TryChoice}' }
    ];
    var NEW_OPTIONS = ['One', 'Two & three', 'Five'];
    var ROW_OPTIONS = ['A', 'C'];
    var ONE_DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

    var lines = [];

    // ### Small Functions ###

    // Describes a failure with its kind and status only, never with SharePoint's own text.
    function failureOf(error) {
        if (error && error.name === 'SPDevError') { return 'failed (' + error.kind + ', HTTP ' + error.status + ')'; }
        return 'failed in the script itself (' + (error && error.name ? error.name : 'unknown error') + ')';
    }

    // Runs one try, and keeps its result or its failure, so that a failure never stops the script.
    // Gives true when the try did not fail.
    async function step(number, title, work) {
        try {
            lines.push(number + '. ' + title + ': ' + await work());
            return true;
        } catch (error) {
            lines.push(number + '. ' + title + ': ' + failureOf(error));
            return false;
        }
    }

    // Writes true or false as yes or no.
    function yesNo(value) { return value ? 'yes' : 'no'; }

    // True when two lists of words have the same words in the same order.
    function isSame(one, other) { return Array.isArray(one) && one.length === other.length && one.every(function (word, index) { return word === other[index]; }); }

    // Reads the made-up list as the site has it now.
    async function readList() {
        var lists = await SPDev.lists.read({ withComments: true });
        return lists.filter(function (one) { return one.id === list.id; })[0];
    }

    // Reads the column with an internal name as the site has it now.
    async function readColumn(name) {
        var columns = await SPDev.lists.columns({ id: list.id });
        return columns.filter(function (one) { return one.name === name; })[0];
    }

    // Prints the results. why says what stopped the script early, or is ''.
    function finish(why) {
        console.log('Results (spdev.js ' + SPDev.version + ')\n' + lines.join('\n') + (why ? '\nStopped, because ' + why : '') + '\nFinished.');
    }

    // ### The Tries ###

    if (!window.SPDev || !window.SPDev.lists || typeof window.SPDev.lists.createColumn !== 'function') {
        console.log('This page has not loaded spdev.js, or it has an older copy with no lists part. Open the page that has the app, reload it, then paste the script again.');
        return;
    }
    var SPDev = window.SPDev;
    var list = null;
    console.log('Trying the lists part of spdev.js ' + SPDev.version + ' on this site. This takes about a minute.');

    var isFound = await step(1, 'The library finds the site', async function () {
        await SPDev.start();
        return 'yes';
    });
    if (!isFound) { finish('the library did not find the site.'); return; }

    await step(2, 'Creating a list in two steps', async function () {
        list = await SPDev.lists.create({ name: LIST_NAME, display: LIST_DISPLAY, description: 'A made-up list. It can be deleted.' });
        var found = await readList();
        return 'yes. Its address is the one asked for: ' + yesNo(!!found && found.address === LIST_ADDRESS) +
            '. Its display name is the one asked for: ' + yesNo(!!found && found.display === LIST_DISPLAY);
    });
    if (!list) {
        finish('the list was not created as asked. This run or an earlier one may have left a list named ' + LIST_NAME + ' or ' + LIST_DISPLAY + '. ' +
            'Delete every list with one of these names, then delete them from both recycle bins, and run the script again.');
        return;
    }

    await step(3, 'Turning comments off', async function () {
        var before = (await readList()).commentsOff;
        var failure = '';
        try { await SPDev.lists.change({ id: list.id, changes: { commentsOff: true } }); } catch (error) { failure = ' The try to turn them off: ' + failureOf(error); }
        var after = (await readList()).commentsOff;
        if (before === null) { return 'SharePoint knows the setting: no.' + failure; }
        return 'SharePoint knows the setting: yes. Off before: ' + yesNo(before) + ', off afterward: ' + yesNo(after) + (failure ? '.' + failure : '');
    });

    await step(4, 'Turning attached files off and earlier versions on', async function () {
        await SPDev.lists.change({ id: list.id, changes: { attachments: false, versions: true, versionLimit: 50 } });
        var found = await readList();
        return 'attached files off: ' + yesNo(!found.attachments) + ', earlier versions on: ' + yesNo(found.versions);
    });

    await step(5, 'Creating one column of each kind in two steps', async function () {
        var failures = [];
        for (var i = 0; i < COLUMNS.length; i += 1) {
            var wanted = COLUMNS[i];
            try {
                var made = await SPDev.lists.createColumn({ id: list.id, column: wanted, lookupId: list.id, columns: await SPDev.lists.columns({ id: list.id }) });
                var found = await readColumn(wanted.name);
                if (!found || found.display !== wanted.display) { failures.push(wanted.type + ': the names are not as asked'); }
                if (found && found.type !== wanted.type) { failures.push(wanted.type + ': SharePoint says it has another type'); }
                if (wanted.validation && !(found && found.validation)) { failures.push(wanted.type + ': the rule for its values is missing'); }
                if (made.secondWay) { lines.push('   The calculated column was created the second way. Look at its formula in the list settings.'); }
            } catch (error) {
                failures.push(wanted.type + ': ' + failureOf(error));
            }
        }
        var kinds = {};
        failures.forEach(function (text) { kinds[text.split(':')[0]] = true; });
        return (COLUMNS.length - Object.keys(kinds).length) + ' of ' + COLUMNS.length + ' have both names as asked' + (failures.length > 0 ? '. ' + failures.join('. ') : '');
    });

    await step(6, 'Changing the options of a choice column', async function () {
        await SPDev.lists.changeColumn({ id: list.id, column: await readColumn('TryChoice'), changes: { choices: NEW_OPTIONS } });
        return 'the new options are there: ' + yesNo(isSame((await readColumn('TryChoice')).choices, NEW_OPTIONS));
    });

    var hasRow = false;
    await step(7, 'Adding a row with several options, with no type named in the body', async function () {
        var answer = await SPDev.send({
            path: SPDev.listPath({ list: LIST_ADDRESS, rest: '/items' }), method: 'POST', body: { Title: 'Made-up row', TryText: 'Made up', TryChoices: ROW_OPTIONS }
        });
        hasRow = true;
        var row = await SPDev.request({ path: SPDev.listPath({ list: LIST_ADDRESS, rest: '/items(' + SPDev.idOf(answer.data.Id) + ')', query: '$select=Id,TryChoices,TryDate' }) });
        var age = Math.abs(Date.now() - new Date(row.TryDate).getTime());
        return 'HTTP ' + answer.status + '. Read back the same: ' + yesNo(isSame(row.TryChoices, ROW_OPTIONS)) + '. Its date started as today: ' + yesNo(age < ONE_DAY_MILLISECONDS);
    });

    await step(8, 'A list that has a row stays when the library is asked to remove it only if it is empty', async function () {
        if (!hasRow) { return 'not tried, because step 7 added no row'; }
        var isGone = await SPDev.lists.recycleEmpty({ id: list.id });
        return yesNo(!isGone && !!(await readList()));
    });

    await step(9, 'Giving the site\'s members the level Read on the list', async function () {
        await SPDev.lists.setMemberLevel({ id: list.id, level: 'Read' });
        var levels = (await SPDev.lists.access({ id: list.id })).memberLevels;
        return 'members have Read: ' + yesNo(levels.indexOf('Read') !== -1) + ', and only Read: ' + yesNo(isSame(levels, ['Read']));
    });

    await step(10, 'Letting each person change only their own rows', async function () {
        await SPDev.lists.change({ id: list.id, changes: { onlyOwnRows: true } });
        return yesNo((await SPDev.lists.access({ id: list.id })).onlyOwnRows);
    });

    await step(11, 'Protecting the rows that a lookup points to', async function () {
        await SPDev.lists.changeColumn({ id: list.id, column: await readColumn('TryLookup'), changes: { onDelete: 'Restrict' } });
        var isThere = (await readColumn('TryLookup')).onDelete === 'Restrict';
        // Without the rule, nothing keeps the list from going to the recycle bin in the next step.
        await SPDev.lists.changeColumn({ id: list.id, column: await readColumn('TryLookup'), changes: { onDelete: 'None' } });
        return 'the rule is there: ' + yesNo(isThere) + '. It is gone again: ' + yesNo((await readColumn('TryLookup')).onDelete === 'None');
    });

    await step(12, 'Moving the list to the recycle bin', async function () {
        await SPDev.lists.recycle({ id: list.id });
        return yesNo(!(await readList())) + '. Delete it from the recycle bin of the site and from the second-stage recycle bin before you run the script again';
    });

    finish('');
})();
