/*
This file is part of TrackMaster
src/spdev/tests/try-on-a-site.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: A script to paste into the browser console on a test site. It tries, on a real
         SharePoint site, the things about requests that the SharePoint development skill marks
         "Not tested", through the copy of spdev.js that the page loaded. It prints statuses,
         counts, yes or no answers, the two numbers of the person's permissions, and the
         pattern of a row version, with each digit shown as 9 and each letter as a.
Notes: See README file for documentation and full license information.
       It never prints an address, a name, an account, or what a row holds, so its output is
       safe to share with other people.
       Before you run it:
         1. Use a test site, never a site that people use.
         2. On the test site, create one list by hand: Site contents, New, List, Blank list,
            with the name SpdevTry and nothing else changed. Its address then ends in
            /Lists/SpdevTry. If you gave it another name, change LIST below.
         3. Open the page that has the app, so that the page has loaded spdev.js.
         4. Open the browser's developer tools (F12), choose Console, paste this whole file,
            and press Enter. If the console asks you to allow pasting, follow what it says.
         5. Wait for the line "Finished." and copy everything from "Results" down to it.
       The browser console shows up to two refused requests in red, from steps 12 and 23. Those
       steps send an old row version on purpose, so the red lines are expected.
       The script adds about 18 rows to the list. Step 24 moves one row to the site's recycle
       bin, and step 23 may move another. The script deletes every other row before it ends.
       When step 22 shows more rows in the recycle bin after its delete than before it, every
       row that the script deletes goes to the recycle bin too. You can delete the script's
       rows from the recycle bin afterward. If the last step says that a row could not be
       deleted, or that a row may still be in the list, delete what is left by hand. Delete
       the list when you no longer need it.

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

    // The address of the made-up list after the site address.
    var LIST = '/Lists/SpdevTry';
    // How many rows the paging step adds, and how many it asks for in one page.
    var PAGING_ROWS = 12;
    var PAGING_PAGE_SIZE = 5;
    // Titles of the rows the script adds. None of them is about a real person.
    var TITLE_PLAIN = 'SpdevTry row';
    var TITLE_CASE = 'SpdevTry CaseCheck';
    var TITLE_SYMBOLS = 'O\'Brien & Sons #1 50%+';
    // One day in milliseconds. The filter on Created asks for the rows of the last day.
    var ONE_DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
    // The kinds of failure after which SharePoint may have added the row all the same: no
    // answer came, or the answer was not data.
    var KINDS_WITH_NO_RESULT = ['time-limit', 'no-answer', 'not-data'];

    var lines = [];
    var addedIds = [];
    // How many adds the script sent, and for how many of them it cannot tell whether SharePoint
    // added a row.
    var addsSent = 0;
    var addsWithNoResult = 0;
    // The form of body that added a row: 'small' with no type named, or 'verbose' with the type.
    var workingForm = '';
    var rowType = '';

    // ### Small Functions ###

    // Keeps one line of the results, with the number of its step.
    function say(step, text) {
        lines.push(step + '. ' + text);
    }

    // Describes a failure with its kind and status only, never with SharePoint's own text.
    function failureOf(error) {
        if (error && error.name === 'SPDevError') { return 'failed (' + error.kind + ', HTTP ' + error.status + ')'; }
        return 'failed in the script itself (' + (error && error.name ? error.name : 'unknown error') + ')';
    }

    // Runs one try, and keeps its result or its failure, so that a failure never stops the script.
    async function step(number, title, work) {
        try {
            say(number, title + ': ' + await work());
        } catch (error) {
            say(number, title + ': ' + failureOf(error));
        }
    }

    // Writes true or false as yes or no.
    function yesNo(value) {
        return value ? 'yes' : 'no';
    }

    // Writes a count of rows, such as "1 row" or "3 rows".
    function rowsWord(count) {
        return count + (count === 1 ? ' row' : ' rows');
    }

    // Gives the path of the rows of the list, with query options.
    function itemsPath(query) {
        return SPDev.listPath({ list: LIST, rest: '/items', query: query });
    }

    // Gives the path of one row of the list, with query options.
    function rowPath(id, query) {
        return SPDev.listPath({ list: LIST, rest: '/items(' + SPDev.idOf(id) + ')', query: query });
    }

    // Adds one row in the given form and gives the answer of send. It counts the add, and
    // whether its result is known, so that the last step can say when a row may be left.
    async function addRow(title, form) {
        var body = { Title: title };
        if (form === 'verbose') { body.__metadata = { type: rowType }; }
        addsSent += 1;
        var answer;
        try {
            answer = await SPDev.send({ path: itemsPath(''), method: 'POST', body: body });
        } catch (error) {
            var isLibraryError = !!error && error.name === 'SPDevError';
            if (!isLibraryError || KINDS_WITH_NO_RESULT.indexOf(error.kind) !== -1) { addsWithNoResult += 1; }
            throw error;
        }
        if (answer.data && typeof answer.data.Id === 'number') {
            addedIds.push(answer.data.Id);
        } else {
            // SharePoint said it added a row and did not give its ID, so the script cannot delete it.
            addsWithNoResult += 1;
        }
        return answer;
    }

    // The body of a change, in the form that added a row.
    function changeBody(title) {
        var body = { Title: title };
        if (workingForm === 'verbose') { body.__metadata = { type: rowType }; }
        return body;
    }

    // Reads the rows that a filter finds, and gives the HTTP status and two counts: the rows
    // found, and the rows in the list. The filter is already encoded. No value is given.
    async function countWhere(filter) {
        var answer = await SPDev.send({ path: itemsPath('$select=Id&$top=5000&$filter=' + filter) });
        var found = answer.data && Array.isArray(answer.data.value) ? answer.data.value.length : 0;
        var all = await SPDev.readAll({ path: itemsPath('$select=Id&$top=5000') });
        return 'HTTP ' + answer.status + '. ' + rowsWord(found) + ' found, of ' + all.length + ' in the list';
    }

    // Counts the items in the site's recycle bin whose title starts as the titles of this
    // script's rows do. Items from an earlier run of the script count too.
    async function binCount() {
        var items = await SPDev.readAll({ path: '/_api/web/RecycleBin?$select=Id,Title&$top=5000' });
        return items.filter(function (item) { return typeof item.Title === 'string' && item.Title.indexOf(TITLE_PLAIN) === 0; }).length;
    }

    // Gives the pattern of a row version, with each digit written as 9 and each letter as a,
    // such as "9" or "{aaaaaaaa-9999-...},9". It shows the form without the value.
    function patternOf(version) {
        return String(version).replace(/[0-9]/g, '9').replace(/[A-Za-z]/g, 'a').slice(0, 80);
    }

    // Moves one row to the recycle bin with recycle(), sending the given row version.
    function recycleRow(id, version) {
        return SPDev.send({
            path: SPDev.listPath({ list: LIST, rest: '/items(' + SPDev.idOf(id) + ')/recycle()', query: '' }),
            method: 'POST',
            version: version
        });
    }

    // Says how many adds the script sent, and what to do when it cannot tell whether some of
    // them added a row.
    function addsNote() {
        var text = 'The script sent ' + addsSent + (addsSent === 1 ? ' add.' : ' adds.');
        if (addsWithNoResult === 0) { return text; }
        return text + ' It could not tell whether ' + addsWithNoResult + (addsWithNoResult === 1 ? ' add' : ' adds') +
            ' added a row, so ' + (addsWithNoResult === 1 ? 'a row' : 'rows') + ' may still be in the list. ' +
            'Open the list and delete what is left, or delete the list.';
    }

    // ### The Tries ###

    if (!window.SPDev || typeof window.SPDev.start !== 'function') {
        console.log('This page has not loaded spdev.js. Open the page that has the app, then paste the script again.');
        return;
    }
    var SPDev = window.SPDev;
    console.log('Trying spdev.js ' + SPDev.version + ' on this site. This takes about a minute. ' +
        'Up to two refused requests show in red, from steps 12 and 23, and they are expected.');

    var site = null;
    await step(1, 'The library finds the site', async function () {
        site = await SPDev.start();
        return 'yes, starting from the ' + site.foundFrom + '. The page has its own page object: ' +
            yesNo(!!window._spPageContextInfo) + '. This site is a subsite: ' + yesNo(site.address !== site.collection);
    });
    if (!site) {
        console.log('Results\n' + lines.join('\n') + '\nStopped, because the library did not find the site.\nFinished.');
        return;
    }

    await step(2, 'The site is found the same without the page object', async function () {
        var pageObject = window._spPageContextInfo;
        if (!pageObject) { return 'this page has no page object, so step 1 already tried it'; }
        var found;
        try {
            window._spPageContextInfo = undefined;
            found = await SPDev.findSite();
        } finally {
            window._spPageContextInfo = pageObject;
        }
        return yesNo(found.address === site.address) + ', starting from the ' + found.foundFrom;
    });

    await step(3, 'contextinfo from the address of a library answers with the nearest site', async function () {
        var found = await SPDev.findSite({ address: site.address + '/SiteAssets' });
        return yesNo(found.address === site.address);
    });

    var me = null;
    await step(4, 'SharePoint says who is signed in', async function () {
        me = await SPDev.people.me();
        return 'has an ID: ' + yesNo(typeof me.id === 'number') + ', has a sign-in name: ' + yesNo(!!me.signInName) +
            ', has an email address: ' + yesNo(!!me.email) + ', site admin: ' + yesNo(me.isSiteAdmin);
    });

    await step(5, 'Site owner, by each of the three checks', async function () {
        var mask = await SPDev.permissions.read();
        var fullControl = SPDev.permissions.has(mask, 'FullMask');
        var inOwners = 'not read';
        try {
            var owners = await SPDev.readAll({ path: '/_api/web/associatedownergroup/users?$select=Id&$top=5000' });
            inOwners = yesNo(!!me && owners.some(function (owner) { return owner.Id === me.id; })) +
                ' (' + owners.length + (owners.length === 1 ? ' person' : ' people') + ' in the group)';
        } catch (error) {
            inOwners = failureOf(error);
        }
        return 'site admin: ' + yesNo(!!me && me.isSiteAdmin) + ', Full Control: ' + yesNo(fullControl) +
            ', in the owners group: ' + inOwners + '. The library says: ' + yesNo(await SPDev.permissions.isSiteOwner()) +
            '. The permission numbers are High ' + mask.high + ' and Low ' + mask.low;
    });

    await step(6, 'The picture of the signed-in person loads', function () {
        if (!me) { return 'not tried, because step 4 failed'; }
        return new Promise(function (resolve) {
            var picture = new Image();
            picture.addEventListener('load', function () {
                resolve('yes, ' + picture.naturalWidth + ' by ' + picture.naturalHeight + ' pixels');
            });
            picture.addEventListener('error', function () { resolve('no'); });
            picture.src = SPDev.people.pictureAddress({ account: me.email || me.signInName });
        });
    });

    await step(7, 'The list is found by its address', async function () {
        var list = await SPDev.request({ path: SPDev.listPath({ list: LIST, query: '$select=Id,ListItemEntityTypeFullName' }) });
        rowType = list && typeof list.ListItemEntityTypeFullName === 'string' ? list.ListItemEntityTypeFullName : '';
        var mask = await SPDev.permissions.read({ list: LIST });
        return 'yes. It names the type of its rows: ' + yesNo(!!rowType) + '. On this list you may add rows: ' +
            yesNo(SPDev.permissions.has(mask, 'AddListItems')) + ', change rows: ' + yesNo(SPDev.permissions.has(mask, 'EditListItems')) +
            ', delete rows: ' + yesNo(SPDev.permissions.has(mask, 'DeleteListItems')) + ', manage the list: ' +
            yesNo(SPDev.permissions.has(mask, 'ManageLists'));
    });

    await step(8, 'Adding a row with no type named in the body', async function () {
        var answer = await addRow(TITLE_PLAIN, 'small');
        workingForm = 'small';
        return 'HTTP ' + answer.status + '. The answer has the new row\'s ID: ' + yesNo(!!answer.data && typeof answer.data.Id === 'number') +
            '. The answer gives the row version: ' + yesNo(!!answer.version);
    });

    await step(9, 'Adding a row with the type named in the body', async function () {
        if (!rowType) { return 'not tried, because step 7 did not give the type'; }
        var answer = await addRow(TITLE_PLAIN, 'verbose');
        if (!workingForm) { workingForm = 'verbose'; }
        return 'HTTP ' + answer.status + '. The answer gives the row version: ' + yesNo(!!answer.version);
    });

    if (!workingForm) {
        console.log('Results\n' + lines.join('\n') + '\nStopped, because no row could be added. ' + addsNote() + '\nFinished.');
        return;
    }

    var firstId = addedIds[0];
    var firstVersion = null;
    var oldVersion = null;
    await step(10, 'Reading one row gives its version', async function () {
        var answer = await SPDev.send({ path: rowPath(firstId, '$select=Id,Title') });
        firstVersion = answer.version;
        return 'HTTP ' + answer.status + '. Version in the answer: ' + yesNo(!!firstVersion) +
            '. It is a number between double quotes: ' + yesNo(/^"\d+"$/.test(String(firstVersion))) +
            (firstVersion ? '. Its pattern: ' + patternOf(firstVersion) : '');
    });

    await step(11, 'Saving with the version that was read', async function () {
        if (!firstVersion) { return 'not tried, because step 10 gave no version'; }
        var answer = await SPDev.send({ path: rowPath(firstId, ''), method: 'MERGE', version: firstVersion, body: changeBody(TITLE_PLAIN + ' changed') });
        oldVersion = firstVersion;
        var newVersion = answer.version;
        if (newVersion) { firstVersion = newVersion; }
        return 'HTTP ' + answer.status + '. The answer gives the new version: ' + yesNo(!!newVersion) +
            (newVersion ? '. It differs from the old one: ' + yesNo(newVersion !== oldVersion) : '');
    });

    await step(12, 'Saving again with the old version is refused', async function () {
        if (!oldVersion) { return 'not tried, because step 11 did not save'; }
        try {
            var answer = await SPDev.send({ path: rowPath(firstId, ''), method: 'MERGE', version: oldVersion, body: changeBody(TITLE_PLAIN + ' changed twice') });
            return 'no. SharePoint saved it with HTTP ' + answer.status;
        } catch (error) {
            return error && error.kind === 'changed' ? 'yes, with HTTP ' + error.status : failureOf(error);
        }
    });

    await step(13, 'The version of every row in one read, asked for as odata=minimalmetadata', async function () {
        var answer = await SPDev.request({ path: itemsPath('$select=Id&$top=5000'), accept: 'application/json;odata=minimalmetadata' });
        var rows = answer && Array.isArray(answer.value) ? answer.value : [];
        var withVersion = rows.filter(function (row) { return typeof row['odata.etag'] === 'string' && row['odata.etag']; }).length;
        var first = rows.filter(function (row) { return row.Id === firstId; })[0];
        var current = await SPDev.send({ path: rowPath(firstId, '$select=Id') });
        var same = !!first && first['odata.etag'] === current.version;
        return withVersion + ' of ' + rows.length + (rows.length === 1 ? ' row has' : ' rows have') + ' a version. ' +
            'The one of the first row is the same as the version that a read of that row gives: ' + yesNo(same);
    });

    await step(14, 'The version of every row in one read, from the owshiddenversion column', async function () {
        var rows = await SPDev.readAll({ path: itemsPath('$select=Id,owshiddenversion&$top=5000') });
        var withVersion = rows.filter(function (row) { return row.owshiddenversion !== undefined && row.owshiddenversion !== null; });
        var first = rows.filter(function (row) { return row.Id === firstId; })[0];
        var current = await SPDev.send({ path: rowPath(firstId, '$select=Id') });
        var same = !!first && '"' + first.owshiddenversion + '"' === current.version;
        return withVersion.length + ' of ' + rows.length + (rows.length === 1 ? ' row has' : ' rows have') +
            ' the column. Between double quotes it is the same as the row version: ' + yesNo(same);
    });

    await step(15, 'eq in a filter ignores the case of letters', async function () {
        await addRow(TITLE_CASE, workingForm);
        var answer = await SPDev.request({ path: itemsPath('$select=Id&$top=10&$filter=Title%20eq%20' + SPDev.quoted(TITLE_CASE.toLowerCase())) });
        var exact = await SPDev.request({ path: itemsPath('$select=Id&$top=10&$filter=Title%20eq%20' + SPDev.quoted(TITLE_CASE)) });
        return yesNo(answer.value.length > 0) + ' (' + answer.value.length + ' found in lowercase, ' + exact.value.length + ' found as written)';
    });

    await step(16, 'A filter whose value is encoded once finds a title with an apostrophe, &, #, % and +', async function () {
        await addRow(TITLE_SYMBOLS, workingForm);
        var answer = await SPDev.request({ path: itemsPath('$select=Id,Title&$top=10&$filter=Title%20eq%20' + SPDev.quoted(TITLE_SYMBOLS)) });
        var sameText = answer.value.length > 0 && answer.value[0].Title === TITLE_SYMBOLS;
        return answer.value.length + ' found. It was read back with the same characters: ' + yesNo(sameText);
    });

    await step(17, 'Reading every page, ' + PAGING_PAGE_SIZE + ' rows at a time', async function () {
        for (var i = 0; i < PAGING_ROWS; i += 1) { await addRow(TITLE_PLAIN + ' ' + (i + 1), workingForm); }
        var inPages = await SPDev.readAll({ path: itemsPath('$select=Id&$top=' + PAGING_PAGE_SIZE) });
        var inOne = await SPDev.readAll({ path: itemsPath('$select=Id&$top=5000') });
        return inPages.length + ' rows in pages, ' + inOne.length + ' rows in one page. The same: ' + yesNo(inPages.length === inOne.length);
    });

    await step(18, 'A time limit of one thousandth of a second stops a request', async function () {
        try {
            await SPDev.request({ path: '/_api/web/currentuser?$select=Id', timeoutSeconds: 0.001 });
            return 'no. The answer arrived first';
        } catch (error) {
            return error && error.kind === 'time-limit' ? 'yes' : failureOf(error);
        }
    });

    // The next three tries use only the columns that every list has. The script added every
    // row of its own within the last day, with a title and with no attachment, so each filter
    // finds all of them when SharePoint accepts the form of its value.
    await step(19, 'A filter on Created with a date and time that has milliseconds', function () {
        var oneDayAgo = new Date(Date.now() - ONE_DAY_MILLISECONDS).toISOString();
        return countWhere('Created%20ge%20datetime' + SPDev.quoted(oneDayAgo));
    });

    await step(20, 'A filter on the Yes/No column Attachments, with the value written as 0', function () {
        return countWhere('Attachments%20eq%200');
    });

    await step(21, 'A filter that compares Title with null', function () {
        return countWhere('Title%20ne%20null');
    });

    await step(22, 'A delete with the row version puts the row in the recycle bin', async function () {
        var before = await binCount();
        var current = await SPDev.send({ path: rowPath(firstId, '$select=Id') });
        var answer = await SPDev.send({ path: rowPath(firstId, ''), method: 'DELETE', version: current.version });
        addedIds = addedIds.filter(function (id) { return id !== firstId; });
        var after = await binCount();
        return 'HTTP ' + answer.status + '. Rows of this script in the recycle bin before: ' + before + ', after: ' + after;
    });

    await step(23, 'recycle() with an old version is refused', async function () {
        var added = await addRow(TITLE_PLAIN + ' recycled late', workingForm);
        if (!added.data || typeof added.data.Id !== 'number') { return 'not tried, because the add gave no ID'; }
        var id = added.data.Id;
        var read = await SPDev.send({ path: rowPath(id, '$select=Id') });
        await SPDev.send({ path: rowPath(id, ''), method: 'MERGE', version: read.version, body: changeBody(TITLE_PLAIN + ' recycled late, changed') });
        try {
            var answer = await recycleRow(id, read.version);
            addedIds = addedIds.filter(function (kept) { return kept !== id; });
            return 'no. SharePoint moved the row to the recycle bin with HTTP ' + answer.status;
        } catch (error) {
            return error && error.kind === 'changed' ? 'yes, with HTTP ' + error.status : failureOf(error);
        }
    });

    await step(24, 'recycle() with the row version puts the row in the recycle bin', async function () {
        var added = await addRow(TITLE_PLAIN + ' recycled', workingForm);
        if (!added.data || typeof added.data.Id !== 'number') { return 'not tried, because the add gave no ID'; }
        var id = added.data.Id;
        var before = await binCount();
        var read = await SPDev.send({ path: rowPath(id, '$select=Id') });
        var answer = await recycleRow(id, read.version);
        addedIds = addedIds.filter(function (kept) { return kept !== id; });
        var after = await binCount();
        var namesItem = !!answer.data && typeof answer.data.value === 'string' && answer.data.value !== '';
        return 'HTTP ' + answer.status + '. The answer names the recycle bin item: ' + yesNo(namesItem) +
            '. Rows of this script in the recycle bin before: ' + before + ', after: ' + after;
    });

    await step(25, 'Clean up', async function () {
        var deleted = 0;
        var notDeleted = 0;
        var lastFailure = '';
        var ids = addedIds.slice();
        // A row that fails does not stop the others. Each row is tried once.
        for (var i = 0; i < ids.length; i += 1) {
            try {
                var current = await SPDev.send({ path: rowPath(ids[i], '$select=Id') });
                await SPDev.send({ path: rowPath(ids[i], ''), method: 'DELETE', version: current.version });
                deleted += 1;
            } catch (error) {
                notDeleted += 1;
                lastFailure = failureOf(error);
            }
        }
        var text = rowsWord(deleted) + ' deleted, of ' + ids.length + ' that the script still had.';
        if (notDeleted > 0) {
            text += ' ' + rowsWord(notDeleted) + ' could not be deleted. The ' + (notDeleted === 1 ? 'try ' : 'last try ') + lastFailure +
                '. Delete ' + (notDeleted === 1 ? 'that row' : 'those rows') + ' by hand, or delete the list.';
        }
        return text + ' ' + addsNote();
    });

    console.log('Results (spdev.js ' + SPDev.version + ', body form used for changes: ' + workingForm + ')\n' + lines.join('\n') + '\nFinished.');
})();
