/*
This file is part of TrackMaster
src/spdev/tests/stand-in.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Checks of the stand-in for SharePoint Online itself. It has to answer the way the
         SharePoint development skill says SharePoint does, because the checks of spdev.js, the
         shared SharePoint library, and of the app are only as good as the stand-in.
Notes: See README file for documentation and full license information.
       These checks send requests to the stand-in directly, without the library.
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

const fs = require('node:fs');
const path = require('node:path');
const { test, describe } = require('node:test');
const assert = require('node:assert');
const standInModule = require('./sharepoint-stand-in');
const { loadLibrary } = require('./load-library');

const { createStandIn, maskOf, MASKS, ORIGIN, SITE_PATH, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = standInModule;

// ### Load Configuration ###

const JSON_PLAIN = 'application/json;odata=nometadata';
const JSON_VERBOSE = 'application/json;odata=verbose';

// ### Small Functions ###

// Gives the data of an answer whose body is JSON.
function dataOf(answer) {
    return JSON.parse(answer.body);
}

// Gives SharePoint's own text of an error answer.
function errorTextOf(answer) {
    return dataOf(answer)['odata.error'].message.value;
}

// Asks the stand-in for a request digest of a site and gives it back.
function digestOf(standIn, siteUrl) {
    const answer = standIn.answer({ method: 'POST', url: (siteUrl || SITE_URL) + '/_api/contextinfo', headers: { Accept: JSON_PLAIN } });
    assert.strictEqual(answer.status, 200);
    return dataOf(answer).FormDigestValue;
}

// Gives the address of a list of the first site, found by its address, with what follows it.
function listUrl(listAddress, rest, query) {
    return SITE_URL + '/_api/web/GetList(@a)' + (rest || '') + '?@a=' + encodeURIComponent('\'' + SITE_PATH + listAddress + '\'') +
        (query ? '&' + query : '');
}

// Sends a GET to the stand-in.
function get(standIn, url) {
    return standIn.answer({ method: 'GET', url: url, headers: { Accept: JSON_PLAIN } });
}

// Sends a change to the stand-in the way the library does: a POST with a digest, and with
// X-HTTP-Method for MERGE, PUT, and DELETE.
function change(standIn, method, url, body, more) {
    const headers = Object.assign({ Accept: JSON_PLAIN, 'X-RequestDigest': digestOf(standIn) }, more || {});
    if (method !== 'POST') { headers['X-HTTP-Method'] = method; }
    if (body !== undefined) { headers['Content-Type'] = headers['Content-Type'] || JSON_PLAIN; }
    return standIn.answer({ method: 'POST', url: url, headers: headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

// Adds a made-up list with a number of rows titled Row 1, Row 2, and so on.
function listWithRows(standIn, count) {
    const rows = [];
    for (let number = 1; number <= count; number += 1) { rows.push({ Title: 'Row ' + number, Status: 'New' }); }
    return standIn.addList('/Lists/Members', { columns: ['Title', 'Status'], rows: rows });
}

// ### What the Stand-In Supplies ###

describe('The stand-in for SharePoint', function () {
    test('supplies no window object of its own and no page object', function () {
        const standIn = createStandIn();
        ['window', 'document', '_spPageContextInfo'].forEach(function (name) {
            assert.strictEqual(Object.prototype.hasOwnProperty.call(standInModule, name), false);
            assert.strictEqual(Object.prototype.hasOwnProperty.call(standIn, name), false);
            assert.strictEqual(typeof globalThis[name], 'undefined');
        });
        const text = fs.readFileSync(path.join(__dirname, 'sharepoint-stand-in.js'), 'utf8');
        assert.doesNotMatch(text, /_spPageContextInfo|webAbsoluteUrl|userLoginName/);

        // The made-up page has the object only when a check asks for it.
        assert.strictEqual('_spPageContextInfo' in loadLibrary().window, false);
        assert.strictEqual(loadLibrary({ pageObject: { webAbsoluteUrl: SITE_URL } }).window._spPageContextInfo.webAbsoluteUrl, SITE_URL);
    });

    test('each stand-in has its own lists, its own person, and its own records', function () {
        const first = createStandIn();
        const second = createStandIn();
        first.addList('/Lists/Members', { rows: [{ Title: 'Pat Example' }] });
        first.person.Title = 'Sam Sample';
        get(first, SITE_URL + '/_api/web');
        assert.strictEqual(get(second, listUrl('/Lists/Members', '/items', '$top=5')).status, 404);
        assert.strictEqual(second.person.Title, 'Pat Example');
        assert.strictEqual(second.requests.length, 1);
        assert.strictEqual(first.requests.length, 1);
    });

    test('answers in the small shape: a collection in value, and one object as it is', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 2);
        const rows = get(standIn, listUrl('/Lists/Members', '/items', '$select=Id,Title&$top=5'));
        assert.strictEqual(rows.status, 200);
        assert.match(rows.headers['Content-Type'], /odata=nometadata/);
        assert.deepStrictEqual(dataOf(rows), { value: [{ Id: 1, Title: 'Row 1' }, { Id: 2, Title: 'Row 2' }] });

        const row = get(standIn, listUrl('/Lists/Members', '/items(2)', '$select=Id,Title'));
        assert.deepStrictEqual(dataOf(row), { Id: 2, Title: 'Row 2' });
        assert.strictEqual(row.headers.ETag, '"1"');

        const error = get(standIn, listUrl('/Lists/Members', '/items(9)'));
        assert.strictEqual(error.status, 404);
        assert.strictEqual(typeof errorTextOf(error), 'string');
        assert.strictEqual(typeof dataOf(error)['odata.error'].code, 'string');
    });

    test('records the method and the path of each request, and never the query, which can hold a value', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 2);
        get(standIn, listUrl('/Lists/Members', '/items', '$top=5&$filter=Title%20eq%20%27Pat%20Example%27'));
        change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Status: 'Done' }, { 'If-Match': '"1"' });
        assert.deepStrictEqual(standIn.requests, [
            { method: 'GET', path: SITE_PATH + '/_api/web/GetList(@a)/items' },
            { method: 'POST', path: SITE_PATH + '/_api/contextinfo' },
            { method: 'MERGE', path: SITE_PATH + '/_api/web/GetList(@a)/items(1)' }
        ]);
    });
});

// ### Sites ###

describe('The stand-in\'s sites', function () {
    test('contextinfo answers a POST with the site, its collection, and a request digest, and needs no digest', function () {
        const standIn = createStandIn();
        const answer = standIn.answer({ method: 'POST', url: SITE_URL + '/_api/contextinfo', headers: { Accept: JSON_PLAIN } });
        assert.strictEqual(answer.status, 200);
        const info = dataOf(answer);
        assert.strictEqual(info.WebFullUrl, SITE_URL);
        assert.strictEqual(info.SiteFullUrl, SITE_URL);
        assert.strictEqual(info.FormDigestTimeoutSeconds, 1800);
        assert.match(info.FormDigestValue, /^0x[0-9A-F]+,/);
        // Each answer has a new digest.
        assert.notStrictEqual(digestOf(standIn), info.FormDigestValue);
    });

    test('contextinfo refuses a GET', function () {
        const standIn = createStandIn();
        const answer = get(standIn, SITE_URL + '/_api/contextinfo');
        assert.strictEqual(answer.status, 405);
        assert.strictEqual(answer.body.indexOf('FormDigestValue'), -1);
        assert.strictEqual(answer.body.indexOf('WebFullUrl'), -1);
    });

    test('contextinfo on a subsite answers with the subsite and the first site as its collection', function () {
        const standIn = createStandIn();
        const info = dataOf(standIn.answer({ method: 'POST', url: SUBSITE_URL + '/_api/contextinfo' }));
        assert.strictEqual(info.WebFullUrl, SUBSITE_URL);
        assert.strictEqual(info.SiteFullUrl, SITE_URL);
    });

    test('contextinfo from an address inside a site answers with the nearest site', function () {
        const standIn = createStandIn();
        assert.strictEqual(dataOf(standIn.answer({ method: 'POST', url: SUBSITE_URL + '/Lists/Members/_api/contextinfo' })).WebFullUrl, SUBSITE_URL);
        assert.strictEqual(dataOf(standIn.answer({ method: 'POST', url: SITE_URL + '/SitePages/_api/contextinfo' })).WebFullUrl, SITE_URL);
        assert.strictEqual(dataOf(standIn.answer({ method: 'POST', url: ORIGIN + '/SITES/EXAMPLE-SITE/_api/contextinfo' })).WebFullUrl, SITE_URL);
    });

    test('an address outside the sites it has is answered with a page that is not JSON, and HTTP 404', function () {
        const standIn = createStandIn();
        [ORIGIN + '/sites/example-site-2/_api/web', ORIGIN + '/_api/web', SITE_URL + '/SitePages/app.aspx'].forEach(function (url) {
            const answer = get(standIn, url);
            assert.strictEqual(answer.status, 404);
            assert.match(answer.headers['Content-Type'], /^text\/html/);
            assert.throws(function () { JSON.parse(answer.body); });
        });
    });

    test('another host is not answered with data', function () {
        const standIn = createStandIn();
        const answer = get(standIn, 'https://other.example.org/sites/example-site/_api/web');
        assert.strictEqual(answer.status, 404);
    });

    test('the signed-in person, the permissions, and the owners group are answered for each site', function () {
        const standIn = createStandIn({ owners: [3, 7] });
        [SITE_URL, SUBSITE_URL].forEach(function (siteUrl) {
            assert.deepStrictEqual(dataOf(get(standIn, siteUrl + '/_api/web/currentuser?$select=Id,Title,LoginName,Email,IsSiteAdmin')), {
                Id: 7, Title: 'Pat Example', LoginName: 'i:0#.f|membership|pat@example.org', Email: 'pat@example.org', IsSiteAdmin: false
            });
            // The two halves of a mask arrive as text.
            assert.deepStrictEqual(dataOf(get(standIn, siteUrl + '/_api/web/effectivebasepermissions')), MASKS.member);
            assert.deepStrictEqual(dataOf(get(standIn, siteUrl + '/_api/web/associatedownergroup/users?$select=Id&$top=5000')),
                { value: [{ Id: 3 }, { Id: 7 }] });
        });
        assert.strictEqual(typeof MASKS.member.High, 'string');
        assert.strictEqual(typeof MASKS.member.Low, 'string');
    });

    test('an owners group that only owners may read is refused with HTTP 403', function () {
        const standIn = createStandIn({ ownersGroupReadable: false });
        const answer = get(standIn, SITE_URL + '/_api/web/associatedownergroup/users?$select=Id&$top=5000');
        assert.strictEqual(answer.status, 403);
        assert.match(errorTextOf(answer), /Access denied/);
    });

    test('the address of a person\'s picture is answered with a picture', function () {
        const standIn = createStandIn();
        const answer = get(standIn, SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org');
        assert.strictEqual(answer.status, 200);
        assert.strictEqual(answer.headers['Content-Type'], 'image/png');
        assert.ok(Buffer.isBuffer(answer.body));
    });
});

// ### Masks ###

describe('The stand-in\'s masks', function () {
    test('maskOf puts permission n at bit n - 1, in the low half up to 32 and in the high half above', function () {
        assert.deepStrictEqual(maskOf([]), { High: '0', Low: '0' });
        assert.deepStrictEqual(maskOf(['ViewListItems']), { High: '0', Low: '1' });
        assert.deepStrictEqual(maskOf(['ManageWeb']), { High: '0', Low: '1073741824' });
        assert.deepStrictEqual(maskOf(['UseClientIntegration']), { High: '16', Low: '0' });
        assert.deepStrictEqual(maskOf(['UseRemoteAPIs']), { High: '32', Low: '0' });
        assert.deepStrictEqual(maskOf(['ViewListItems', 'ManageWeb', 'UseRemoteAPIs', 'CreateAlerts']), { High: '160', Low: '1073741825' });
    });

    test('the visitor mask is the mask that the skill records for the Read level', function () {
        assert.deepStrictEqual(MASKS.visitor, { High: '176', Low: '134418529' });
    });

    test('the Full Control mask is the one that Microsoft documents', function () {
        assert.deepStrictEqual(MASKS.fullControl, { High: '2147483647', Low: '4294967295' });
    });

    test('a list can have a mask of its own', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { mask: MASKS.visitor });
        standIn.addList('/Lists/Events');
        assert.deepStrictEqual(dataOf(get(standIn, listUrl('/Lists/Members', '/effectivebasepermissions'))), MASKS.visitor);
        assert.deepStrictEqual(dataOf(get(standIn, listUrl('/Lists/Events', '/effectivebasepermissions'))), MASKS.member);
    });
});

// ### Reading Rows ###

describe('Reading rows from the stand-in', function () {
    test('a read with no $top gives 100 rows and a link to the next page', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 150);
        const first = dataOf(get(standIn, listUrl('/Lists/Members', '/items', '$select=Id')));
        assert.strictEqual(first.value.length, 100);
        assert.strictEqual(typeof first['odata.nextLink'], 'string');

        const second = dataOf(get(standIn, first['odata.nextLink']));
        assert.strictEqual(second.value.length, 50);
        assert.strictEqual(second.value[0].Id, 101);
        assert.strictEqual(second['odata.nextLink'], undefined);
    });

    test('a read with $top gives that many rows, and a link to the next page until none is left', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 13);
        const ids = [];
        const sizes = [];
        let url = listUrl('/Lists/Members', '/items', '$select=Id,Title&$top=5');
        while (url) {
            const page = dataOf(get(standIn, url));
            sizes.push(page.value.length);
            page.value.forEach(function (row) { ids.push(row.Id); });
            url = page['odata.nextLink'];
            // The link is on the same site, under /_api/.
            if (url) { assert.strictEqual(url.indexOf(SITE_URL + '/_api/web/GetList(@a)/items?'), 0); }
        }
        assert.deepStrictEqual(sizes, [5, 5, 3]);
        assert.deepStrictEqual(ids, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    });

    test('a read with $top of 5000 gives every row and no link', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 150);
        const page = dataOf(get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5000')));
        assert.strictEqual(page.value.length, 150);
        assert.strictEqual(page['odata.nextLink'], undefined);
    });

    test('a $top that is not a whole number above 0 is HTTP 400', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 3);
        ['0', '-1', 'all', '1.5'].forEach(function (top) {
            assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items', '$top=' + top)).status, 400);
        });
    });

    test('an unknown column in $select is HTTP 400', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 3);
        const rows = get(standIn, listUrl('/Lists/Members', '/items', '$select=Id,Nickname&$top=5'));
        assert.strictEqual(rows.status, 400);
        assert.match(errorTextOf(rows), /Nickname/);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items(1)', '$select=Nickname')).status, 400);
    });

    test('an unknown column in $filter is HTTP 400', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 3);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items', '$top=5&$filter=Nickname%20eq%20%27x%27')).status, 400);
    });

    test('a filter compares text without letter case by default, and with it when a check asks', function () {
        const filter = '$select=Id&$top=5&$filter=' + encodeURIComponent('Title eq \'ROW 2\'');
        const ignoring = createStandIn();
        listWithRows(ignoring, 3);
        assert.deepStrictEqual(dataOf(get(ignoring, listUrl('/Lists/Members', '/items', filter))).value, [{ Id: 2 }]);

        const comparing = createStandIn({ filterIgnoresCase: false });
        listWithRows(comparing, 3);
        assert.deepStrictEqual(dataOf(get(comparing, listUrl('/Lists/Members', '/items', filter))).value, []);
    });

    test('a filter takes a number, a doubled apostrophe, and parts joined with and', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', {
            columns: ['Title', 'Status'],
            rows: [{ Title: 'O\'Brien', Status: 'New' }, { Title: 'O\'Brien', Status: 'Done' }, { Title: 'Salt and Pepper', Status: 'New' }]
        });
        const read = function (filter) {
            const answer = get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5&$filter=' + encodeURIComponent(filter)));
            assert.strictEqual(answer.status, 200);
            return dataOf(answer).value.map(function (row) { return row.Id; });
        };
        assert.deepStrictEqual(read('Id eq 2'), [2]);
        assert.deepStrictEqual(read('Title eq \'O\'\'Brien\''), [1, 2]);
        assert.deepStrictEqual(read('Title eq \'O\'\'Brien\' and Status eq \'Done\''), [2]);
        assert.deepStrictEqual(read('Title eq \'O\'\'Brien\' and Status eq \'Done\' and Id eq 1'), []);
        // The word "and" inside a quoted value is part of the value.
        assert.deepStrictEqual(read('Title eq \'Salt and Pepper\''), [3]);
        assert.deepStrictEqual(read('Title eq \'Salt and Pepper\' and Status eq \'New\''), [3]);
    });

    test('a value that is encoded twice arrives with % codes in it and matches nothing', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { rows: [{ Title: 'O\'Brien & Sons' }] });
        const once = encodeURIComponent('\'O\'\'Brien & Sons\'');
        const found = get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5&$filter=Title%20eq%20' + once));
        assert.deepStrictEqual(dataOf(found).value, [{ Id: 1 }]);
        const twice = get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5&$filter=Title%20eq%20' + encodeURIComponent(once)));
        assert.strictEqual(twice.status, 200);
        assert.deepStrictEqual(dataOf(twice).value, []);
    });
});

// ### Finding a List ###

describe('Finding a list in the stand-in', function () {
    test('a list is found by its address in any letter case, and not by its title', function () {
        const standIn = createStandIn();
        const list = standIn.addList('/Lists/MemberEvents', { rows: [{ Title: 'Row 1' }] });
        list.title = 'Member Events';
        const byAddress = function (address) {
            return get(standIn, SITE_URL + '/_api/web/GetList(@a)/items?@a=' + encodeURIComponent('\'' + address + '\'') + '&$select=Id&$top=5');
        };
        assert.strictEqual(byAddress(SITE_PATH + '/Lists/MemberEvents').status, 200);
        assert.strictEqual(byAddress('/SITES/EXAMPLE-SITE/LISTS/MEMBEREVENTS').status, 200);
        assert.strictEqual(byAddress('/sites/example-site/lists/memberevents').status, 200);
        assert.strictEqual(dataOf(get(standIn, listUrl('/Lists/MemberEvents'))).Title, 'Member Events');

        assert.strictEqual(byAddress('Member Events').status, 404);
        assert.strictEqual(byAddress('MemberEvents').status, 404);
        assert.strictEqual(byAddress('/Lists/MemberEvents').status, 404);
        assert.strictEqual(byAddress(SITE_PATH + '/Lists/Member Events').status, 404);
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web/lists/getbytitle(\'Member%20Events\')/items?$top=5').status, 404);
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web/lists/getbytitle(\'MemberEvents\')/items?$top=5').status, 404);
    });

    test('a list of one site is not found from another site', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH, rows: [{ Title: 'Row 1' }] });
        const address = encodeURIComponent('\'' + SUBSITE_PATH + '/Lists/Members\'');
        assert.strictEqual(get(standIn, SUBSITE_URL + '/_api/web/GetList(@a)/items?@a=' + address + '&$top=5').status, 200);
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web/GetList(@a)/items?@a=' + address + '&$top=5').status, 404);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items', '$top=5')).status, 404);
    });

    test('a value that is not quoted finds no list', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members');
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web/GetList(@a)/items?@a=' + encodeURIComponent(SITE_PATH + '/Lists/Members') + '&$top=5').status, 404);
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web/GetList(@a)/items?$top=5').status, 404);
    });

    test('a list says its ID and the type name of its rows', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members');
        const list = dataOf(get(standIn, listUrl('/Lists/Members')));
        assert.match(list.Id, /^[0-9a-f-]{36}$/);
        assert.strictEqual(list.ListItemEntityTypeFullName, 'SP.Data.MembersListItem');
    });
});

// ### Changes ###

describe('Changes in the stand-in', function () {
    test('a POST with no request digest, an old one, or a made-up one is HTTP 403 with "security validation"', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const url = listUrl('/Lists/Members', '/items');
        const body = JSON.stringify({ Title: 'Sam Sample' });
        const post = function (headers) {
            return standIn.answer({ method: 'POST', url: url, headers: Object.assign({ Accept: JSON_PLAIN, 'Content-Type': JSON_PLAIN }, headers), body: body });
        };

        const oldDigest = digestOf(standIn);
        standIn.expireDigests();
        [post({}), post({ 'X-RequestDigest': oldDigest }), post({ 'X-RequestDigest': '0x00000000ABCDEF,11 Dec 2026 12:00:00 -0000' })]
            .forEach(function (answer) {
                assert.strictEqual(answer.status, 403);
                assert.match(errorTextOf(answer), /security validation/);
            });
        assert.strictEqual(list.rows.length, 1);

        // The header name is found in any letter case, as HTTP says.
        assert.strictEqual(post({ 'x-requestdigest': digestOf(standIn) }).status, 201);
        assert.strictEqual(list.rows.length, 2);
    });

    test('a MERGE and a DELETE with no request digest change nothing', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        ['MERGE', 'DELETE'].forEach(function (method) {
            const answer = standIn.answer({
                method: 'POST', url: listUrl('/Lists/Members', '/items(1)'),
                headers: { Accept: JSON_PLAIN, 'Content-Type': JSON_PLAIN, 'X-HTTP-Method': method, 'If-Match': '*' },
                body: JSON.stringify({ Status: 'Done' })
            });
            assert.strictEqual(answer.status, 403);
            assert.match(errorTextOf(answer), /security validation/);
        });
        assert.deepStrictEqual(list.rows, [{ Id: 1, version: 1, values: { Title: 'Row 1', Status: 'New' } }]);
    });

    test('a GET needs no request digest', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 1);
        assert.strictEqual(standIn.answer({ method: 'GET', url: listUrl('/Lists/Members', '/items', '$top=5') }).status, 200);
    });

    test('a new row gets the next ID and version 1, and the answer has the row and its version', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 2);
        const answer = change(standIn, 'POST', listUrl('/Lists/Members', '/items'), { Title: 'Sam Sample' });
        assert.strictEqual(answer.status, 201);
        assert.strictEqual(answer.headers.ETag, '"1"');
        assert.deepStrictEqual(dataOf(answer), { Id: 3, Title: 'Sam Sample', Status: null });
        assert.deepStrictEqual(list.rows[2], { Id: 3, version: 1, values: { Title: 'Sam Sample' } });
    });

    test('a save with an old row version is HTTP 412, and the row is unchanged', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const url = listUrl('/Lists/Members', '/items(1)');

        const first = change(standIn, 'MERGE', url, { Status: 'Done' }, { 'If-Match': '"1"' });
        assert.strictEqual(first.status, 204);
        assert.strictEqual(first.body, '');
        assert.strictEqual(first.headers.ETag, '"2"');
        // MERGE changes only the columns in the body.
        assert.deepStrictEqual(list.rows[0], { Id: 1, version: 2, values: { Title: 'Row 1', Status: 'Done' } });

        const second = change(standIn, 'MERGE', url, { Status: 'Mine' }, { 'If-Match': '"1"' });
        assert.strictEqual(second.status, 412);
        assert.deepStrictEqual(list.rows[0], { Id: 1, version: 2, values: { Title: 'Row 1', Status: 'Done' } });

        const deleted = change(standIn, 'DELETE', url, undefined, { 'If-Match': '"1"' });
        assert.strictEqual(deleted.status, 412);
        assert.strictEqual(list.rows.length, 1);
        assert.deepStrictEqual(standIn.recycleBin, []);
    });

    test('a save with If-Match: *, or with no If-Match, replaces the row whatever its version is', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const url = listUrl('/Lists/Members', '/items(1)');
        list.rows[0].version = 5;
        assert.strictEqual(change(standIn, 'MERGE', url, { Status: 'Second' }, { 'If-Match': '*' }).status, 204);
        assert.strictEqual(change(standIn, 'MERGE', url, { Status: 'Third' }).status, 204);
        assert.deepStrictEqual(list.rows[0], { Id: 1, version: 7, values: { Title: 'Row 1', Status: 'Third' } });
    });

    test('a deleted row goes to the recycle bin', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 2);
        assert.strictEqual(change(standIn, 'DELETE', listUrl('/Lists/Members', '/items(1)'), undefined, { 'If-Match': '"1"' }).status, 200);
        assert.deepStrictEqual(list.rows.map(function (row) { return row.Id; }), [2]);
        assert.deepStrictEqual(standIn.recycleBin, [{ list: '/Lists/Members', Id: 1 }]);
        assert.strictEqual(dataOf(get(standIn, SITE_URL + '/_api/web/recyclebin')).value.length, 1);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items(1)')).status, 404);
    });

    test('an unknown column in a body is HTTP 400, and nothing is saved', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const added = change(standIn, 'POST', listUrl('/Lists/Members', '/items'), { Title: 'Sam Sample', Nickname: 'Sam' });
        assert.strictEqual(added.status, 400);
        assert.match(errorTextOf(added), /Nickname/);
        const merged = change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Nickname: 'Pat' }, { 'If-Match': '"1"' });
        assert.strictEqual(merged.status, 400);
        assert.deepStrictEqual(list.rows, [{ Id: 1, version: 1, values: { Title: 'Row 1', Status: 'New' } }]);
    });

    test('a verbose body must name the type of the list\'s rows, and a small body must name none', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const url = listUrl('/Lists/Members', '/items');
        const verbose = { 'Content-Type': JSON_VERBOSE };
        assert.strictEqual(change(standIn, 'POST', url, { __metadata: { type: list.rowType }, Title: 'Sam Sample' }, verbose).status, 201);
        assert.strictEqual(change(standIn, 'POST', url, { __metadata: { type: 'SP.Data.OtherListItem' }, Title: 'Sam Sample' }, verbose).status, 400);
        assert.strictEqual(change(standIn, 'POST', url, { Title: 'Sam Sample' }, verbose).status, 400);
        assert.strictEqual(change(standIn, 'POST', url, { __metadata: { type: list.rowType }, Title: 'Sam Sample' }).status, 400);
        assert.strictEqual(change(standIn, 'POST', url, { Title: 'Lee Example' }).status, 201);
        assert.strictEqual(list.rows.length, 3);
    });

    test('a body that is not JSON is HTTP 400', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 1);
        const answer = standIn.answer({
            method: 'POST', url: listUrl('/Lists/Members', '/items'),
            headers: { 'X-RequestDigest': digestOf(standIn), 'Content-Type': JSON_PLAIN }, body: 'Title=Sam'
        });
        assert.strictEqual(answer.status, 400);
    });

    test('the answer to a save can leave out the row version, when a check asks for that', function () {
        const standIn = createStandIn({ saveGivesVersion: false });
        listWithRows(standIn, 1);
        const answer = change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Status: 'Done' }, { 'If-Match': '"1"' });
        assert.strictEqual(answer.status, 204);
        assert.strictEqual(answer.headers.ETag, undefined);
    });
});

// ### Failures a Check Can Ask For ###

describe('Failures of the stand-in', function () {
    test('a busy answer is HTTP 429 with Retry-After, for as many requests as the check asks', function () {
        const standIn = createStandIn();
        standIn.busyFor(2, 7);
        [1, 2].forEach(function () {
            const answer = get(standIn, SITE_URL + '/_api/web');
            assert.strictEqual(answer.status, 429);
            assert.strictEqual(answer.headers['Retry-After'], '7');
            assert.match(errorTextOf(answer), /throttled/);
        });
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web').status, 200);
    });

    test('a busy answer can be HTTP 503, and can have no Retry-After', function () {
        const standIn = createStandIn();
        standIn.busyFor(1, null, 503);
        const answer = get(standIn, SITE_URL + '/_api/web');
        assert.strictEqual(answer.status, 503);
        assert.strictEqual(Object.prototype.hasOwnProperty.call(answer.headers, 'Retry-After'), false);
    });

    test('a busy answer saves nothing', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const digest = digestOf(standIn);
        standIn.busyFor(1, 5);
        const answer = standIn.answer({
            method: 'POST', url: listUrl('/Lists/Members', '/items'),
            headers: { 'X-RequestDigest': digest, 'Content-Type': JSON_PLAIN }, body: JSON.stringify({ Title: 'Sam Sample' })
        });
        assert.strictEqual(answer.status, 429);
        assert.strictEqual(list.rows.length, 1);
    });

    test('a sign-in that ended is HTTP 401 with a body that is not JSON, or a sign-in page with HTTP 200', function () {
        const standIn = createStandIn();
        standIn.signOut('401');
        const refused = get(standIn, SITE_URL + '/_api/web');
        assert.strictEqual(refused.status, 401);
        assert.throws(function () { JSON.parse(refused.body); });

        standIn.signOut('page');
        const page = get(standIn, SITE_URL + '/_api/web');
        assert.strictEqual(page.status, 200);
        assert.match(page.headers['Content-Type'], /^text\/html/);
        assert.match(page.body, /^<!DOCTYPE html>/);
        assert.strictEqual(standIn.answer({ method: 'POST', url: SITE_URL + '/_api/contextinfo' }).status, 200);
        assert.match(standIn.answer({ method: 'POST', url: SITE_URL + '/_api/contextinfo' }).body, /^<!DOCTYPE html>/);

        standIn.signIn();
        assert.strictEqual(dataOf(get(standIn, SITE_URL + '/_api/web')).Title, 'Example Site');
    });

    test('failNext fails one request with the status, the code, and the text, and the next request is answered', function () {
        const standIn = createStandIn();
        standIn.failNext(403, 'Access denied for pat@example.org.', 'a made-up code');
        const answer = get(standIn, SITE_URL + '/_api/web');
        assert.strictEqual(answer.status, 403);
        assert.strictEqual(errorTextOf(answer), 'Access denied for pat@example.org.');
        assert.strictEqual(dataOf(answer)['odata.error'].code, 'a made-up code');
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web').status, 200);
    });
});

// ### The Stand-In for fetch ###

describe('The stand-in for fetch', function () {
    test('gives an answer with status, ok, headers.get in any letter case, and text', async function () {
        const standIn = createStandIn();
        listWithRows(standIn, 1);
        const answer = await standIn.fetch(listUrl('/Lists/Members', '/items(1)', '$select=Id,Title'), {
            method: 'GET', credentials: 'same-origin', headers: { Accept: JSON_PLAIN }
        });
        assert.strictEqual(answer.status, 200);
        assert.strictEqual(answer.ok, true);
        assert.strictEqual(answer.headers.get('ETag'), '"1"');
        assert.strictEqual(answer.headers.get('etag'), '"1"');
        assert.strictEqual(answer.headers.get('Retry-After'), null);
        assert.deepStrictEqual(JSON.parse(await answer.text()), { Id: 1, Title: 'Row 1' });

        const missing = await standIn.fetch(listUrl('/Lists/Members', '/items(9)'), { method: 'GET' });
        assert.strictEqual(missing.status, 404);
        assert.strictEqual(missing.ok, false);
    });

    test('records each call with its address, method, credentials, and headers', async function () {
        const standIn = createStandIn();
        const headers = { Accept: JSON_PLAIN };
        await standIn.fetch(SITE_URL + '/_api/web', { method: 'GET', credentials: 'same-origin', headers: headers });
        headers.Accept = 'changed after the call';
        await standIn.fetch(SITE_URL + '/_api/web');
        assert.deepStrictEqual(standIn.fetchCalls, [
            { url: SITE_URL + '/_api/web', method: 'GET', credentials: 'same-origin', headers: { Accept: JSON_PLAIN } },
            { url: SITE_URL + '/_api/web', method: 'GET', credentials: undefined, headers: {} }
        ]);
    });

    test('fails as a browser does when the network is down, and records the call', async function () {
        const standIn = createStandIn();
        standIn.setNetworkDown(true);
        await assert.rejects(standIn.fetch(SITE_URL + '/_api/web', { method: 'GET' }), { name: 'TypeError' });
        assert.strictEqual(standIn.fetchCalls.length, 1);
        assert.strictEqual(standIn.requests.length, 0);
        standIn.setNetworkDown(false);
        assert.strictEqual((await standIn.fetch(SITE_URL + '/_api/web', { method: 'GET' })).status, 200);
    });

    test('never answers when a check asks for that, until the caller stops the request', async function () {
        const standIn = createStandIn();
        standIn.setNeverAnswers(true);
        const controller = new AbortController();
        let ended = false;
        const waiting = standIn.fetch(SITE_URL + '/_api/web', { method: 'GET', signal: controller.signal })
            .then(function () { ended = true; }, function (error) { ended = true; throw error; });
        // A turn of the event loop passes, and the request has not ended.
        await new Promise(function (resolve) { setImmediate(resolve); });
        assert.strictEqual(ended, false);
        controller.abort();
        await assert.rejects(waiting, { name: 'AbortError' });
        assert.strictEqual(standIn.requests.length, 0);
    });
});
