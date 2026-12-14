/*
This file is part of TrackMaster
src/spdev/tests/reading.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Checks of reading and of values in spdev.js, the shared SharePoint library: readAll
         follows the link to the next page and never gives an empty result for an answer it
         cannot read, and quoted, idOf, and listPath put a value into an address safely.
Notes: See README file for documentation and full license information.
       Run every check of the library from the top folder of the repository with:
         node --test "src/spdev/tests/*.test.js"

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

const { test, describe } = require('node:test');
const assert = require('node:assert');
const { createStandIn, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = require('./sharepoint-stand-in');
const { loadLibrary } = require('./load-library');
const tools = require('./check-tools');

// ### Load Configuration ###

// Values that must stay values when they are in an address: an apostrophe, the characters
// that have a meaning in an address, and text that would be markup if a page showed it as such.
const NAME_WITH_SYMBOLS = 'O\'Brien & Sons #1 50%+';
const NAME_LIKE_MARKUP = '<img src=x onerror=alert(1)>';
// An address on a host that is not the page's host.
const OTHER_HOST = 'https://other.example.org';

// ### Small Functions ###

// Adds a made-up list with a number of rows titled Row 1, Row 2, and so on.
function listWithRows(page, count) {
    const rows = [];
    for (let number = 1; number <= count; number += 1) { rows.push({ Title: 'Row ' + number }); }
    return page.standIn.addList('/Lists/Members', { rows: rows });
}

// Gives the path that reads the rows of the made-up list, with query options.
function itemsPath(page, query) {
    return page.SPDev.listPath({ list: '/Lists/Members', rest: '/items', query: query });
}

// Counts the reads of rows that reached the stand-in.
function itemReads(page) {
    return page.standIn.fetchCalls.filter(function (call) { return /\/items\?/.test(call.url); }).length;
}

// ### Checks for Both Kinds of Page ###

tools.PAGES.forEach(function (pageCase) {
    describe('Reading every page, ' + pageCase.name, function () {
        test('13 rows with $top=5 are 13 rows in 3 requests', async function () {
            const page = await tools.startedPage(pageCase);
            listWithRows(page, 13);
            const rows = await page.SPDev.readAll({ path: itemsPath(page, '$select=Id,Title&$top=5') });
            assert.ok(Array.isArray(rows));
            assert.strictEqual(rows.length, 13);
            assert.deepStrictEqual(tools.plain(rows).map(function (row) { return row.Id; }), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
            assert.strictEqual(rows[12].Title, 'Row 13');
            assert.strictEqual(itemReads(page), 3);
        });

        test('a list that fits in one page is one request, and a list with no rows is an empty list', async function () {
            const page = await tools.startedPage(pageCase);
            const list = listWithRows(page, 5);
            assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') })).length, 5);
            assert.strictEqual(itemReads(page), 1);
            list.rows.length = 0;
            const rows = await page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') });
            assert.ok(Array.isArray(rows));
            assert.strictEqual(rows.length, 0);
        });

        test('$top written as %24top is accepted', async function () {
            const page = await tools.startedPage(pageCase);
            listWithRows(page, 7);
            assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, '%24select=Id&%24top=3') })).length, 7);
            assert.strictEqual(itemReads(page), 3);
        });

        test('a read of every page on another site of the same host follows the links of that site', async function () {
            const page = await tools.startedPage(pageCase);
            const rows = [];
            for (let number = 1; number <= 4; number += 1) { rows.push({ Title: 'Row ' + number }); }
            page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH, rows: rows });
            const path = page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items', query: '$select=Id&$top=3' });
            assert.strictEqual((await page.SPDev.readAll({ site: SUBSITE_URL, path: path })).length, 4);
        });

        [
            { name: 'no $top', query: '$select=Id,Title' },
            { name: 'a $top that is not a number', query: '$select=Id&$top=all' },
            { name: 'a $top with no number', query: '$select=Id&$top=' },
            { name: 'the word top in another option only', query: '$select=Id&$orderby=top=5' }
        ].forEach(function (wrong) {
            test('a read of every page with ' + wrong.name + ' is not sent', async function () {
                const page = await tools.startedPage(pageCase);
                listWithRows(page, 3);
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, wrong.query) }));
                assert.strictEqual(error.kind, 'not-sent');
                assert.match(error.message, /must have \$top in its path, such as \$top=5000\./);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            });
        });

        [
            { name: 'a site on another host', options: { site: OTHER_HOST + '/sites/example-site', path: '/_api/web/lists?$top=5' } },
            { name: 'a site address with a question mark', options: { site: SITE_URL + '?web=1', path: '/_api/web/lists?$top=5' } },
            { name: 'a path outside /_api/', options: { path: '/_layouts/15/settings.aspx?$top=5' } },
            { name: 'a path with a space', options: { path: '/_api/web/lists?$filter=Title eq 1&$top=5' } },
            { name: 'a path with .. that leaves /_api/', options: { path: '/_api/../_layouts/15/settings.aspx?$top=5' } },
            { name: 'no path', options: {} },
            { name: 'a timeoutSeconds of 0', options: { path: '/_api/web/lists?$top=5', timeoutSeconds: 0 } }
        ].forEach(function (refused) {
            test('a read of every page with ' + refused.name + ' is not sent', async function () {
                const page = await tools.startedPage(pageCase);
                const sentBefore = page.standIn.fetchCalls.length;
                assert.strictEqual((await tools.failureOf(page.SPDev.readAll(refused.options))).kind, 'not-sent');
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            });
        });

        [
            { name: 'on another host', link: OTHER_HOST + '/sites/example-site/_api/web/lists?$top=5' },
            { name: 'outside /_api/', link: SITE_URL + '/_layouts/15/settings.aspx?$top=5' },
            { name: 'on another site of the same host', link: SUBSITE_URL + '/_api/web/lists?$top=5' },
            { name: 'with .. that leaves /_api/', link: SITE_URL + '/_api/../_layouts/15/settings.aspx' },
            { name: 'with a space in it', link: SITE_URL + '/_api/web/lists?$filter=Title eq 1' }
        ].forEach(function (wrong) {
            test('a link to the next page ' + wrong.name + ' stops with an error and is not requested', async function () {
                const standIn = createStandIn();
                let changeLink = false;
                const page = await tools.startedPage(pageCase, {
                    standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                        if (!changeLink) { return sendOn(); }
                        return tools.changedAnswer(sendOn, function (data) { data['odata.nextLink'] = wrong.link; });
                    })
                });
                listWithRows(page, 13);
                changeLink = true;
                const sentBefore = standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }));
                assert.strictEqual(error.kind, 'not-sent');
                // The first page was read, and the link was not followed.
                assert.strictEqual(standIn.fetchCalls.length, sentBefore + 1);
                standIn.fetchCalls.forEach(function (call) { assert.notStrictEqual(call.url, wrong.link); });
            });
        });

        test('a link to the next page that repeats stops with an error', async function () {
            const standIn = createStandIn();
            let repeat = false;
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (!repeat) { return sendOn(); }
                    // Every answer says that the next page is the page that was just read.
                    return tools.changedAnswer(sendOn, function (data) { data['odata.nextLink'] = url; });
                })
            });
            listWithRows(page, 13);
            repeat = true;
            const sentBefore = standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }));
            assert.strictEqual(error.kind, 'not-data');
            assert.match(error.message, /a link to the next page that cannot be followed/);
            assert.match(error.message, /Reload this page, then try again\./);
            assert.strictEqual(standIn.fetchCalls.length, sentBefore + 1);
        });

        test('a link to the next page that leads back to an earlier page stops with an error', async function () {
            const standIn = createStandIn();
            let firstAddress = '';
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (!/\/items\?/.test(url)) { return sendOn(); }
                    if (!firstAddress) { firstAddress = url; return sendOn(); }
                    // The second page says that the next page is the first one.
                    return tools.changedAnswer(sendOn, function (data) { data['odata.nextLink'] = firstAddress; });
                })
            });
            listWithRows(page, 13);
            const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }));
            assert.strictEqual(error.kind, 'not-data');
            assert.strictEqual(itemReads(page), 2);
        });

        test('a link to the next page that is not text stops with an error', async function () {
            const standIn = createStandIn();
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (!/\/items\?/.test(url)) { return sendOn(); }
                    return tools.changedAnswer(sendOn, function (data) { data['odata.nextLink'] = { next: true }; });
                })
            });
            listWithRows(page, 3);
            assert.strictEqual((await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }))).kind, 'not-data');
        });

        test('the link to the next page in the form of /_api/v2.1/ is followed too', async function () {
            const standIn = createStandIn();
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (!/\/items\?/.test(url)) { return sendOn(); }
                    return tools.changedAnswer(sendOn, function (data) {
                        if (data['odata.nextLink']) {
                            data['@odata.nextLink'] = data['odata.nextLink'];
                            delete data['odata.nextLink'];
                        }
                    });
                })
            });
            listWithRows(page, 13);
            assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') })).length, 13);
        });

        [
            { name: 'one object and no list of rows', path: '/_api/web?$top=5' },
            { name: 'the verbose form', answer: { d: { results: [{ Id: 1 }] } } },
            { name: 'a list of rows that is not a list', answer: { value: 'three rows' } },
            { name: 'a list with no object around it', answer: [{ Id: 1 }] },
            { name: 'no body', answer: '' },
            { name: 'the word null', answer: 'null' }
        ].forEach(function (wrong) {
            test('an answer with ' + wrong.name + ' is an error, and never an empty result', async function () {
                const standIn = createStandIn();
                let answer = null;
                const page = await tools.startedPage(pageCase, {
                    standIn: tools.withFetch(standIn, function (url, init, sendOn) { return answer || sendOn(); })
                });
                listWithRows(page, 3);
                if (wrong.answer !== undefined) { answer = tools.answerOf(200, wrong.answer); }
                const error = await tools.failureOf(page.SPDev.readAll({ path: wrong.path || itemsPath(page, '$select=Id&$top=5') }));
                assert.strictEqual(error.kind, 'not-data');
                assert.strictEqual(error.status, 200);
                assert.match(error.message, /^SharePoint answered /);
            });
        });

        test('an answer without a list of rows says so and says what to do next', async function () {
            const page = await tools.startedPage(pageCase);
            const error = await tools.failureOf(page.SPDev.readAll({ path: '/_api/web?$top=5' }));
            assert.strictEqual(error.message, 'SharePoint answered without a list of rows. Reload this page, ' +
                'then try again. If this message shows again, contact your administrator.');
        });

        test('an error page in place of data is an error, and never an empty result', async function () {
            const page = await tools.startedPage(pageCase);
            listWithRows(page, 3);
            page.standIn.signOut('page');
            const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }));
            assert.strictEqual(error.kind, 'not-data');
            assert.strictEqual(error.status, 200);
            assert.match(error.message, /a page in place of data/);
        });

        test('a failure on a later page is an error, and the rows of the earlier pages are not given', async function () {
            const standIn = createStandIn();
            let reads = 0;
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (/\/items\?/.test(url)) {
                        reads += 1;
                        if (reads === 2) { standIn.failNext(500, 'The server had a problem.'); }
                    }
                    return sendOn();
                })
            });
            listWithRows(page, 13);
            const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }));
            assert.strictEqual(error.kind, 'failed');
            assert.strictEqual(error.status, 500);
            assert.strictEqual(reads, 2);
        });

        test('an unknown column in $select is an error with the status', async function () {
            const page = await tools.startedPage(pageCase);
            listWithRows(page, 3);
            const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id,Nickname&$top=5') }));
            assert.strictEqual(error.kind, 'failed');
            assert.strictEqual(error.status, 400);
            assert.match(error.detail, /Nickname/);
        });

        test('a list that SharePoint does not have is an error of the kind not-found', async function () {
            const page = await tools.startedPage(pageCase);
            const error = await tools.failureOf(page.SPDev.readAll({ path: itemsPath(page, '$select=Id&$top=5') }));
            assert.strictEqual(error.kind, 'not-found');
            assert.strictEqual(error.status, 404);
        });
    });

    describe('Values in an address, ' + pageCase.name, function () {
        [NAME_WITH_SYMBOLS, NAME_LIKE_MARKUP, 'It\'s \'quoted\'', 'Salt and Pepper', 'Zo\u00eb Example 100%'].forEach(function (name) {
            test('a row titled ' + name + ' is saved, found by a filter built with quoted, and read back with the same characters', async function () {
                const page = await tools.startedPage(pageCase);
                const list = page.standIn.addList('/Lists/Members', { rows: [{ Title: 'Pat Example' }, { Title: 'Sam Sample' }] });

                const added = await page.SPDev.request({ method: 'POST', path: itemsPath(page), body: { Title: name } });
                assert.strictEqual(added.Title, name);
                assert.strictEqual(list.rows[2].values.Title, name);

                const filter = '$select=Id,Title&$top=5&$filter=Title%20eq%20' + page.SPDev.quoted(name);
                const found = await page.SPDev.readAll({ path: itemsPath(page, filter) });
                assert.deepStrictEqual(tools.plain(found), [{ Id: 3, Title: name }]);

                const row = await page.SPDev.request({
                    path: page.SPDev.listPath({ list: '/Lists/Members', rest: '/items(' + page.SPDev.idOf(added.Id) + ')', query: '$select=Id,Title' })
                });
                assert.strictEqual(row.Title, name);
            });

            test('a value of ' + name + ' that is encoded twice finds nothing', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.addList('/Lists/Members', { rows: [{ Title: name }] });
                const once = '$select=Id,Title&$top=5&$filter=Title%20eq%20' + page.SPDev.quoted(name);
                const twice = '$select=Id,Title&$top=5&$filter=Title%20eq%20' + encodeURIComponent(page.SPDev.quoted(name));
                assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, once) })).length, 1);
                assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, twice) })).length, 0);
            });
        });

        test('a value cannot add a condition to a filter', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/Members', { rows: [{ Title: 'Pat Example' }, { Title: 'Sam Sample' }] });
            // Without quoted, this text would end the value and add "or Id eq 2" to the filter.
            const typed = 'Pat Example\' or Id eq 2 or Title eq \'';
            const filter = '$select=Id,Title&$top=5&$filter=Title%20eq%20' + page.SPDev.quoted(typed);
            assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, filter) })).length, 0);
        });

        test('a value cannot add an option to the address', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/Members', { rows: [{ Title: 'Pat Example' }, { Title: 'Sam Sample' }] });
            const typed = 'Pat Example\'&$top=1&$select=Nickname#';
            const filter = '$select=Id,Title&$top=5&$filter=Title%20eq%20' + page.SPDev.quoted(typed);
            // The stand-in would answer HTTP 400 for the column Nickname if the value became an option.
            assert.strictEqual((await page.SPDev.readAll({ path: itemsPath(page, filter) })).length, 0);
        });

        test('quoted refuses text with half of a two-part character, which cannot be put into an address', function () {
            const page = loadLibrary();
            ['Smile \uD83D', '\uDE00 first'].forEach(function (value) {
                let error = null;
                try { page.SPDev.quoted(value); } catch (thrown) { error = thrown; }
                assert.ok(error, 'quoted did not refuse the value');
                assert.strictEqual(error.name, 'SPDevError');
                assert.strictEqual(error.kind, 'not-sent');
                // The message names the problem and never the value.
                assert.ok(error.message.indexOf('Smile') === -1 && error.message.indexOf('first') === -1);
            });
            // A whole two-part character is encoded.
            assert.strictEqual(page.SPDev.quoted('\uD83D\uDE00'), '\'%F0%9F%98%80\'');
        });

        test('listPath gives a path that finds the list by its address, with the value quoted and encoded once', async function () {
            const page = await tools.startedPage(pageCase);
            assert.strictEqual(page.SPDev.listPath({ list: '/Lists/Members' }),
                '/_api/web/GetList(@a)?@a=\'%2Fsites%2Fexample-site%2FLists%2FMembers\'');
            assert.strictEqual(page.SPDev.listPath({ list: '/Lists/Members', rest: '/items(5)', query: '$select=Id&$top=5' }),
                '/_api/web/GetList(@a)/items(5)?@a=\'%2Fsites%2Fexample-site%2FLists%2FMembers\'&$select=Id&$top=5');
            assert.strictEqual(page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items' }),
                '/_api/web/GetList(@a)/items?@a=\'%2Fsites%2Fexample-site%2Fteam-a%2FLists%2FMembers\'');
            assert.strictEqual(page.SPDev.listPath({ list: '/Lists/O\'Brien&Sons' }),
                '/_api/web/GetList(@a)?@a=\'%2Fsites%2Fexample-site%2FLists%2FO\'\'Brien%26Sons\'');
        });

        test('listPath finds a list whose address has an apostrophe and a symbol', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/O\'Brien&Sons', { rows: [{ Title: 'Pat Example' }] });
            const rows = await page.SPDev.readAll({ path: page.SPDev.listPath({ list: '/Lists/O\'Brien&Sons', rest: '/items', query: '$select=Id&$top=5' }) });
            assert.strictEqual(rows.length, 1);
        });

        [
            { name: 'with ..', list: '/Lists/../../_catalogs/users' },
            { name: 'with a question mark', list: '/Lists/Members?x=1' },
            { name: 'with a #', list: '/Lists/Members#top' },
            { name: 'with a backslash', list: '/Lists\\Members' },
            { name: 'with a tab', list: '/Lists/Team\tMembers' },
            { name: 'with a line break', list: '/Lists/Members\n' },
            { name: 'with a carriage return', list: '/Lists/Team\rMembers' },
            { name: 'with a space that is not a plain space', list: '/Lists/Team Members' },
            { name: 'with a line separator', list: '/Lists/Team Members' },
            { name: 'with a space and ..', list: '/Shared Documents/../Lists/Members' },
            { name: 'with a space and a question mark', list: '/Shared Documents?x=1' },
            { name: 'that does not start with /', list: 'Lists/Members' },
            { name: 'that is a whole address', list: SITE_URL + '/Lists/Members' },
            { name: 'that is only /', list: '/' },
            { name: 'that is empty', list: '' },
            { name: 'that is not text', list: 5 },
            { name: 'that is missing', list: undefined }
        ].forEach(function (wrong) {
            test('listPath refuses a list address ' + wrong.name, async function () {
                const page = await tools.startedPage(pageCase);
                const error = tools.thrownBy(function () { return page.SPDev.listPath({ list: wrong.list }); });
                assert.strictEqual(error.kind, 'not-sent');
                assert.match(error.message, /the address of a list must be in the form \/Lists\/Members\./);
            });
        });

        [
            { name: 'a # in rest', options: { list: '/Lists/Members', rest: '/items#5' }, says: /what follows the list must be in the form/ },
            { name: 'a ? in rest', options: { list: '/Lists/Members', rest: '/items?$select=Id' }, says: /what follows the list must be in the form/ },
            { name: 'a space in rest', options: { list: '/Lists/Members', rest: '/items 5' }, says: /what follows the list must be in the form/ },
            { name: 'a line break in rest', options: { list: '/Lists/Members', rest: '/items\n' }, says: /what follows the list must be in the form/ },
            { name: 'a # in query', options: { list: '/Lists/Members', rest: '/items', query: '$select=Id#x' }, says: /the query options must be in the form/ },
            { name: 'a space in query', options: { list: '/Lists/Members', rest: '/items', query: '$top=5 ' }, says: /the query options must be in the form/ }
        ].forEach(function (wrong) {
            test('listPath refuses ' + wrong.name + ', so the @a parameter is never moved or dropped', async function () {
                const page = await tools.startedPage(pageCase);
                const error = tools.thrownBy(function () { return page.SPDev.listPath(wrong.options); });
                assert.strictEqual(error.kind, 'not-sent');
                assert.match(error.message, wrong.says);
            });
        });

        test('listPath takes a list address with a plain space, and encodes the space once', async function () {
            const page = await tools.startedPage(pageCase);
            assert.strictEqual(page.SPDev.listPath({ list: '/Shared Documents' }),
                '/_api/web/GetList(@a)?@a=\'%2Fsites%2Fexample-site%2FShared%20Documents\'');
            assert.strictEqual(page.SPDev.listPath({ list: '/Lists/Team Members', rest: '/items', query: '$select=Id&$top=5' }),
                '/_api/web/GetList(@a)/items?@a=\'%2Fsites%2Fexample-site%2FLists%2FTeam%20Members\'&$select=Id&$top=5');
            // The path has no space in it, so the library sends it.
            assert.doesNotMatch(page.SPDev.listPath({ list: '/Shared Documents' }), /\s/);
        });

        test('a list whose address has a space is read, saved to, and asked for its permissions', async function () {
            const page = await tools.startedPage(pageCase);
            const list = page.standIn.addList('/Shared Documents', { rows: [{ Title: 'Notes' }] });
            const items = page.SPDev.listPath({ list: '/Shared Documents', rest: '/items', query: '$select=Id,Title&$top=5' });
            assert.deepStrictEqual(tools.plain(await page.SPDev.readAll({ path: items })), [{ Id: 1, Title: 'Notes' }]);
            await page.SPDev.request({ method: 'POST', path: page.SPDev.listPath({ list: '/Shared Documents', rest: '/items' }), body: { Title: 'More notes' } });
            assert.strictEqual(list.rows.length, 2);
            const mask = await page.SPDev.permissions.read({ list: '/Shared Documents' });
            assert.strictEqual(page.SPDev.permissions.has(mask, 'ViewListItems'), true);
            // The same address written with %20 names another list, which the stand-in does not have.
            const twice = page.SPDev.listPath({ list: '/Shared%20Documents', rest: '/items', query: '$select=Id&$top=5' });
            assert.strictEqual((await tools.failureOf(page.SPDev.readAll({ path: twice }))).kind, 'not-found');
        });

        test('listPath refuses a site on another host and no options', async function () {
            const page = await tools.startedPage(pageCase);
            assert.strictEqual(tools.thrownBy(function () {
                return page.SPDev.listPath({ site: OTHER_HOST + '/sites/example-site', list: '/Lists/Members' });
            }).kind, 'not-sent');
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.listPath(); }).kind, 'not-sent');
        });
    });
});

// ### Checks That Need No Site ###

describe('Values that need no site', function () {
    const SPDev = loadLibrary().SPDev;

    test('quoted writes each apostrophe twice and encodes the whole value once', function () {
        assert.strictEqual(SPDev.quoted('O\'Brien & Sons'), '\'O\'\'Brien%20%26%20Sons\'');
        assert.strictEqual(SPDev.quoted(NAME_WITH_SYMBOLS), '\'O\'\'Brien%20%26%20Sons%20%231%2050%25%2B\'');
        assert.strictEqual(SPDev.quoted(NAME_LIKE_MARKUP), '\'%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E\'');
        assert.strictEqual(SPDev.quoted('plain'), '\'plain\'');
        assert.strictEqual(SPDev.quoted(5), '\'5\'');
        assert.strictEqual(SPDev.quoted('\'\''), '\'\'\'\'\'\'');
    });

    test('quoted gives an empty quoted value for an empty value', function () {
        assert.strictEqual(SPDev.quoted(''), '\'\'');
        assert.strictEqual(SPDev.quoted(null), '\'\'');
        assert.strictEqual(SPDev.quoted(undefined), '\'\'');
        assert.strictEqual(SPDev.quoted(), '\'\'');
    });

    test('quoted leaves nothing in a value that has a meaning in an address', function () {
        [NAME_WITH_SYMBOLS, NAME_LIKE_MARKUP, 'a&b=c', 'a#b', 'a?b', 'a/b\\c', 'a b\tc\nd', '100%25', 'a+b'].forEach(function (value) {
            const text = SPDev.quoted(value);
            assert.match(text, /^'[A-Za-z0-9%'().!~*_-]*'$/);
            assert.strictEqual(decodeURIComponent(text), '\'' + value.replace(/'/g, '\'\'') + '\'');
        });
    });

    test('idOf accepts a whole number above 0, as a number or as text', function () {
        assert.strictEqual(SPDev.idOf(5), 5);
        assert.strictEqual(SPDev.idOf('5'), 5);
        assert.strictEqual(SPDev.idOf(1), 1);
        assert.strictEqual(SPDev.idOf('0012'), 12);
        assert.strictEqual(SPDev.idOf(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
    });

    [0, -1, 1.5, '5)', '', null, NaN, Number.MAX_SAFE_INTEGER + 1, '9007199254740993', undefined, Infinity, '1.5', '-1',
        ' 5', '5 ', '1e3', '0x10', '5)/recycle', true, [5], { id: 5 }].forEach(function (wrong) {
        test('idOf refuses ' + (typeof wrong === 'string' ? '"' + wrong + '"' : String(wrong)) + ' (' + typeof wrong + ')', function () {
            const error = tools.thrownBy(function () { return SPDev.idOf(wrong); });
            assert.strictEqual(error.kind, 'not-sent');
            assert.strictEqual(error.status, 0);
            assert.match(error.message, /it needs the number of a row or a person, and it got something else\./);
        });
    });
});
