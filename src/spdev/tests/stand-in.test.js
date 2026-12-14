/*
This file is part of TrackMaster
src/spdev/tests/stand-in.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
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

const { createStandIn, versionText, maskOf, MASKS, ORIGIN, SITE_PATH, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = standInModule;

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
        assert.strictEqual(row.headers.ETag, versionText(2, 1));

        const error = get(standIn, listUrl('/Lists/Members', '/items(9)'));
        assert.strictEqual(error.status, 404);
        assert.strictEqual(typeof errorTextOf(error), 'string');
        assert.strictEqual(typeof dataOf(error)['odata.error'].code, 'string');
    });

    test('records the method and the path of each request, and never the query, which can hold a value', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 2);
        get(standIn, listUrl('/Lists/Members', '/items', '$top=5&$filter=Title%20eq%20%27Pat%20Example%27'));
        change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Status: 'Done' }, { 'If-Match': versionText(1, 1) });
        assert.deepStrictEqual(standIn.requests, [
            { method: 'GET', path: SITE_PATH + '/_api/web/GetList(@a)/items' },
            { method: 'POST', path: SITE_PATH + '/_api/contextinfo' },
            { method: 'MERGE', path: SITE_PATH + '/_api/web/GetList(@a)/items(1)' }
        ]);
    });

    test('gives the version of a row as an ID and a number between double quotes, as a test site did', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 2);
        list.rows[1].version = 3;
        const first = get(standIn, listUrl('/Lists/Members', '/items(1)', '$select=Id'));
        const second = get(standIn, listUrl('/Lists/Members', '/items(2)', '$select=Id'));
        assert.match(first.headers.ETag, /^"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12},1"$/);
        assert.match(second.headers.ETag, /^"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12},3"$/);
        assert.strictEqual(first.headers.ETag, versionText(1, 1));
        assert.strictEqual(second.headers.ETag, versionText(2, 3));
        assert.strictEqual(standIn.versionText(2, 3), versionText(2, 3));
        // Two rows with the same number have different versions, because the ID is the row's own.
        assert.notStrictEqual(versionText(1, 1), versionText(2, 1));
        // The version is not a number alone between double quotes.
        assert.doesNotMatch(first.headers.ETag, /^"\d+"$/);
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

    test('the picture page answers HTTP 404 when a check asks for that', function () {
        const standIn = createStandIn({ pictureFound: false });
        const answer = get(standIn, SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org');
        assert.strictEqual(answer.status, 404);
        assert.match(answer.headers['Content-Type'], /^text\/html/);
        assert.strictEqual(Buffer.isBuffer(answer.body), false);
    });

    test('the picture page never answers a picture after the sign-in ended', function () {
        const standIn = createStandIn();
        const url = SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org';
        standIn.signOut('401');
        const refused = get(standIn, url);
        assert.strictEqual(refused.status, 401);
        assert.strictEqual(Buffer.isBuffer(refused.body), false);
        standIn.signOut('page');
        const page = get(standIn, url);
        assert.strictEqual(page.status, 200);
        assert.match(page.headers['Content-Type'], /^text\/html/);
        assert.match(page.body, /^<!DOCTYPE html>/);
        standIn.signIn();
        assert.strictEqual(get(standIn, url).headers['Content-Type'], 'image/png');
    });

    test('a request from the address of a folder is HTTP 404 when a check asks for that', function () {
        const standIn = createStandIn({ folderAnswersForSite: false });
        [SUBSITE_URL + '/Lists/Members/_api/contextinfo', SITE_URL + '/SitePages/_api/contextinfo'].forEach(function (url) {
            const answer = standIn.answer({ method: 'POST', url: url });
            assert.strictEqual(answer.status, 404);
            assert.match(answer.headers['Content-Type'], /^text\/html/);
            assert.strictEqual(answer.body.indexOf('FormDigestValue'), -1);
        });
        assert.strictEqual(get(standIn, SITE_URL + '/SiteAssets/_api/web').status, 404);
        assert.strictEqual(get(standIn, SITE_URL + '/SiteAssets/_layouts/15/userphoto.aspx?size=M').status, 404);
        // The address of a site is answered as before, in any letter case.
        assert.strictEqual(dataOf(standIn.answer({ method: 'POST', url: SUBSITE_URL + '/_api/contextinfo' })).WebFullUrl, SUBSITE_URL);
        assert.strictEqual(dataOf(standIn.answer({ method: 'POST', url: ORIGIN + '/SITES/EXAMPLE-SITE/_api/contextinfo' })).WebFullUrl, SITE_URL);
        assert.strictEqual(get(standIn, SITE_URL + '/_layouts/15/userphoto.aspx?size=M').status, 200);
    });

    test('a check can add a site, such as a subsite with the name of a folder', function () {
        const standIn = createStandIn();
        const subsite = standIn.addSite(SITE_PATH + '/lists', { collection: SITE_PATH, title: 'A subsite named lists' });
        assert.deepStrictEqual(subsite, { path: SITE_PATH + '/lists', collection: SITE_PATH, title: 'A subsite named lists', lists: {} });
        const info = dataOf(standIn.answer({ method: 'POST', url: SITE_URL + '/lists/_api/contextinfo' }));
        assert.strictEqual(info.WebFullUrl, SITE_URL + '/lists');
        assert.strictEqual(info.SiteFullUrl, SITE_URL);
        assert.strictEqual(dataOf(get(standIn, SITE_URL + '/lists/_api/web')).Title, 'A subsite named lists');
        // A list can be added to the new site, and the first site does not have it.
        standIn.addList('/Lists/Members', { sitePath: SITE_PATH + '/lists', rows: [{ Title: 'Row 1' }] });
        const address = encodeURIComponent('\'' + SITE_PATH + '/lists/Lists/Members\'');
        assert.strictEqual(get(standIn, SITE_URL + '/lists/_api/web/GetList(@a)/items?@a=' + address + '&$top=5').status, 200);
        assert.strictEqual(get(standIn, SITE_URL + '/_api/web/GetList(@a)/items?@a=' + address + '&$top=5').status, 404);

        // With no options, the new site is the first site of its own site collection.
        const collection = standIn.addSite('/sites/pages');
        assert.deepStrictEqual(collection, { path: '/sites/pages', collection: '/sites/pages', title: 'pages', lists: {} });
        assert.strictEqual(dataOf(standIn.answer({ method: 'POST', url: ORIGIN + '/sites/pages/_api/contextinfo' })).SiteFullUrl, ORIGIN + '/sites/pages');
    });
});

// ### The Verbose Shape ###

describe('The stand-in\'s answers in the verbose shape', function () {
    // Sends a GET that asks for the verbose shape.
    function getVerbose(standIn, url) {
        return standIn.answer({ method: 'GET', url: url, headers: { Accept: JSON_VERBOSE } });
    }

    test('one object is in d, and the Content-Type says odata=verbose', function () {
        const standIn = createStandIn();
        const answer = getVerbose(standIn, SITE_URL + '/_api/web');
        assert.strictEqual(answer.status, 200);
        assert.match(answer.headers['Content-Type'], /^application\/json;odata=verbose/);
        assert.deepStrictEqual(dataOf(answer), { d: { Title: 'Example Site', Url: SITE_URL, ServerRelativeUrl: SITE_PATH } });
        assert.strictEqual(dataOf(getVerbose(standIn, SITE_URL + '/_api/web/currentuser')).d.Id, 7);
        // The header is read in any letter case, as HTTP says.
        const lower = standIn.answer({ method: 'GET', url: SITE_URL + '/_api/web', headers: { accept: 'application/json; ODATA=VERBOSE' } });
        assert.strictEqual(dataOf(lower).d.Title, 'Example Site');
    });

    test('a collection is in d.results, with the link to the next page in d.__next', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 7);
        const first = dataOf(getVerbose(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5')));
        assert.deepStrictEqual(Object.keys(first), ['d']);
        assert.deepStrictEqual(first.d.results.map(function (row) { return row.Id; }), [1, 2, 3, 4, 5]);
        assert.strictEqual(first.value, undefined);
        assert.strictEqual(first['odata.nextLink'], undefined);
        assert.strictEqual(typeof first.d.__next, 'string');
        const second = dataOf(getVerbose(standIn, first.d.__next));
        assert.deepStrictEqual(second.d.results.map(function (row) { return row.Id; }), [6, 7]);
        assert.strictEqual(Object.prototype.hasOwnProperty.call(second.d, '__next'), false);
        assert.deepStrictEqual(dataOf(getVerbose(standIn, SITE_URL + '/_api/web/associatedownergroup/users?$select=Id&$top=5000')),
            { d: { results: [{ Id: 3 }] } });
    });

    test('the version of a row is in __metadata.etag, and the small shape has none in the body', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 2);
        list.rows[1].version = 4;
        const row = dataOf(getVerbose(standIn, listUrl('/Lists/Members', '/items(2)', '$select=Id,Title')));
        assert.deepStrictEqual(row, { d: { Id: 2, Title: 'Row 2', __metadata: { etag: versionText(2, 4) } } });
        const rows = dataOf(getVerbose(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5')));
        assert.deepStrictEqual(rows.d.results, [{ Id: 1, __metadata: { etag: versionText(1, 1) } }, { Id: 2, __metadata: { etag: versionText(2, 4) } }]);
        assert.deepStrictEqual(dataOf(get(standIn, listUrl('/Lists/Members', '/items(2)', '$select=Id,Title'))), { Id: 2, Title: 'Row 2' });
        assert.deepStrictEqual(dataOf(get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5'))).value, [{ Id: 1 }, { Id: 2 }]);
    });

    test('an answer asked for as odata=minimalmetadata has the version of each row as odata.etag when a check asks for the same text', function () {
        const standIn = createStandIn({ minimalVersionMatchesHeader: true });
        const list = listWithRows(standIn, 2);
        list.rows[1].version = 4;
        const minimal = { method: 'GET', headers: { Accept: 'application/json;odata=minimalmetadata' } };
        const rows = dataOf(standIn.answer(Object.assign({ url: listUrl('/Lists/Members', '/items', '$select=Id&$top=5') }, minimal)));
        assert.deepStrictEqual(rows.value, [{ Id: 1, 'odata.etag': versionText(1, 1) }, { Id: 2, 'odata.etag': versionText(2, 4) }]);
        const row = standIn.answer(Object.assign({ url: listUrl('/Lists/Members', '/items(2)', '$select=Id') }, minimal));
        assert.deepStrictEqual(dataOf(row), { Id: 2, 'odata.etag': versionText(2, 4) });
        assert.strictEqual(row.headers.ETag, versionText(2, 4));
    });

    test('odata.etag is in another form than the ETag header, as on a test site', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 1);
        const minimal = { method: 'GET', headers: { Accept: 'application/json;odata=minimalmetadata' } };
        const rows = dataOf(standIn.answer(Object.assign({ url: listUrl('/Lists/Members', '/items', '$select=Id&$top=5') }, minimal)));
        const row = standIn.answer(Object.assign({ url: listUrl('/Lists/Members', '/items(1)', '$select=Id') }, minimal));
        assert.strictEqual(typeof rows.value[0]['odata.etag'], 'string');
        assert.notStrictEqual(rows.value[0]['odata.etag'], row.headers.ETag);
        // The other form ends with the same number as the header, as on a test site.
        assert.match(rows.value[0]['odata.etag'], /,1"$/);
        assert.match(row.headers.ETag, /,1"$/);
        // The small shape still has no version in the body.
        assert.deepStrictEqual(dataOf(get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=5'))).value, [{ Id: 1 }]);
    });

    test('a column with several values is { results: [...] }, and a list in the small shape', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { columns: ['Title', 'ManagersId'], rows: [{ Title: 'Row 1', ManagersId: [15, 902] }] });
        const url = listUrl('/Lists/Members', '/items(1)', '$select=ManagersId');
        assert.deepStrictEqual(dataOf(getVerbose(standIn, url)).d.ManagersId, { results: [15, 902] });
        assert.deepStrictEqual(dataOf(get(standIn, url)).ManagersId, [15, 902]);
    });

    test('contextinfo and a mask are one level down, under the names that SharePoint gives them', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { mask: MASKS.visitor });
        const info = dataOf(standIn.answer({ method: 'POST', url: SITE_URL + '/_api/contextinfo', headers: { Accept: JSON_VERBOSE } }));
        assert.deepStrictEqual(Object.keys(info.d), ['GetContextWebInformation']);
        assert.match(info.d.GetContextWebInformation.FormDigestValue, /^0x[0-9A-F]+,/);
        assert.strictEqual(info.d.GetContextWebInformation.WebFullUrl, SITE_URL);
        assert.deepStrictEqual(dataOf(getVerbose(standIn, SITE_URL + '/_api/web/effectivebasepermissions')), { d: { EffectiveBasePermissions: MASKS.member } });
        assert.deepStrictEqual(dataOf(getVerbose(standIn, listUrl('/Lists/Members', '/effectivebasepermissions'))),
            { d: { EffectiveBasePermissions: MASKS.visitor } });
    });

    test('an error is in error, with the text in message.value', function () {
        const standIn = createStandIn();
        const missing = getVerbose(standIn, listUrl('/Lists/Members', '/items', '$top=5'));
        assert.strictEqual(missing.status, 404);
        const said = dataOf(missing);
        assert.deepStrictEqual(Object.keys(said), ['error']);
        assert.strictEqual(typeof said.error.code, 'string');
        assert.match(said.error.message.value, /List does not exist/);

        standIn.failNext(403, 'Access denied.', 'a made-up code');
        assert.deepStrictEqual(dataOf(getVerbose(standIn, SITE_URL + '/_api/web')).error,
            { code: 'a made-up code', message: { lang: 'en-US', value: 'Access denied.' } });
        standIn.busyFor(1, 7);
        const busy = getVerbose(standIn, SITE_URL + '/_api/web');
        assert.strictEqual(busy.headers['Retry-After'], '7');
        assert.match(dataOf(busy).error.message.value, /throttled/);
    });

    test('an answer with no body has none in either shape, and a page stays a page', function () {
        const standIn = createStandIn();
        listWithRows(standIn, 1);
        const merged = change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Status: 'Done' }, { 'If-Match': versionText(1, 1), Accept: JSON_VERBOSE });
        assert.strictEqual(merged.status, 204);
        assert.strictEqual(merged.body, '');
        assert.strictEqual(merged.headers.ETag, versionText(1, 2));
        const page = getVerbose(standIn, ORIGIN + '/sites/example-site-2/_api/web');
        assert.strictEqual(page.status, 404);
        assert.match(page.headers['Content-Type'], /^text\/html/);
    });

    test('a new row in the verbose shape is in d, with its version', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const added = change(standIn, 'POST', listUrl('/Lists/Members', '/items'),
            { __metadata: { type: list.rowType }, Title: 'Sam Sample' }, { Accept: JSON_VERBOSE, 'Content-Type': JSON_VERBOSE });
        assert.strictEqual(added.status, 201);
        assert.deepStrictEqual(dataOf(added), { d: { Id: 2, Title: 'Sam Sample', Status: null, __metadata: { etag: versionText(2, 1) } } });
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

    // A list with text, numbers, a Yes/No value, a date and time, and one row with empty values.
    function listOfKinds(standIn) {
        return standIn.addList('/Lists/Members', {
            columns: ['Title', 'Amount', 'Active', 'Joined'],
            rows: [
                { Title: 'Avery', Amount: 10, Active: true, Joined: '2026-12-01T09:00:00Z' },
                { Title: 'blake', Amount: 2.5, Active: false, Joined: '2026-12-10T15:30:00Z' },
                { Title: 'Casey', Amount: -3, Active: true, Joined: '2026-12-10T15:30:00.250Z' },
                { Title: null, Amount: null, Active: null, Joined: null },
                { Title: 'Drew', Amount: 10, Active: false, Joined: '2026-12-11T00:00:00Z' }
            ]
        });
    }

    // Reads the IDs of the rows that a query gives, in the order of the answer.
    function idsFor(standIn, query) {
        const answer = get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=50&' + query));
        assert.strictEqual(answer.status, 200, 'The query was answered with HTTP ' + answer.status + ': ' + query);
        return dataOf(answer).value.map(function (row) { return row.Id; });
    }

    // Reads the IDs of the rows that a filter gives.
    function idsWhere(standIn, filter) {
        return idsFor(standIn, '$filter=' + encodeURIComponent(filter));
    }

    // Gives the HTTP status of a read with a filter.
    function statusWhere(standIn, filter) {
        return get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=50&$filter=' + encodeURIComponent(filter))).status;
    }

    test('a filter compares numbers with eq, ne, gt, ge, lt, and le', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount eq 10'), [1, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount ne 10'), [2, 3, 4]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount gt 2.5'), [1, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount ge 2.5'), [1, 2, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount lt 2.5'), [3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount le -3'), [3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount le 2.5'), [2, 3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Id gt 3'), [4, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Id le 2'), [1, 2]);
        // A number is not equal to text that looks the same.
        assert.deepStrictEqual(idsWhere(standIn, 'Title eq 10'), []);
    });

    test('a filter compares text with eq, ne, gt, ge, lt, and le', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        assert.deepStrictEqual(idsWhere(standIn, 'Title eq \'Casey\''), [3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title ne \'Casey\''), [1, 2, 4, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title gt \'blake\''), [3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title ge \'blake\''), [2, 3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title lt \'Casey\''), [1, 2]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title le \'Casey\''), [1, 2, 3]);
        // A value with a symbol and the word "and" stays one value.
        assert.deepStrictEqual(idsWhere(standIn, 'Title lt \'N & M and more\' and Amount gt 5'), [1, 5]);
    });

    test('a filter compares a date and time written as datetime\'...\'', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined ge datetime\'2026-12-10T15:30:00Z\''), [2, 3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined gt datetime\'2026-12-10T15:30:00Z\''), [3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined eq datetime\'2026-12-10T15:30:00Z\''), [2]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined lt datetime\'2026-12-10T15:30:00Z\''), [1]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined le datetime\'2026-12-10T15:30:00Z\''), [1, 2]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined ne datetime\'2026-12-10T15:30:00Z\''), [1, 3, 4, 5]);
        // The same moment written in another time zone is the same moment.
        assert.deepStrictEqual(idsWhere(standIn, 'Joined eq datetime\'2026-12-10T10:30:00-05:00\''), [2]);
        // A fraction of a second is compared too.
        assert.deepStrictEqual(idsWhere(standIn, 'Joined ge datetime\'2026-12-10T15:30:00.250Z\''), [3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined gt datetime\'2026-12-10T15:30:00.100Z\' and Joined lt datetime\'2026-12-10T15:30:00.900Z\''), [3]);
        // A date and time that the stand-in cannot read matches nothing.
        assert.deepStrictEqual(idsWhere(standIn, 'Joined ge datetime\'yesterday\''), []);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined ge datetime\'2026-12-10\''), []);
    });

    test('a filter compares with null, and with true and false', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        assert.deepStrictEqual(idsWhere(standIn, 'Title eq null'), [4]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title ne null'), [1, 2, 3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount ne null and Amount lt 5'), [2, 3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Joined eq null'), [4]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title gt null'), []);
        assert.deepStrictEqual(idsWhere(standIn, 'Active eq true'), [1, 3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Active eq false'), [2, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Active ne true'), [2, 4, 5]);
        // A Yes/No value written as a number.
        assert.deepStrictEqual(idsWhere(standIn, 'Active eq 1'), [1, 3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Active eq 0'), [2, 5]);
        // The word null between apostrophes is text.
        assert.deepStrictEqual(idsWhere(standIn, 'Title eq \'null\''), []);
    });

    test('ne gives the rows whose value is empty by default, and leaves them out when a check asks', function () {
        const giving = createStandIn();
        listOfKinds(giving);
        assert.deepStrictEqual(idsWhere(giving, 'Title ne \'Casey\''), [1, 2, 4, 5]);
        assert.deepStrictEqual(idsWhere(giving, 'Amount ne 10'), [2, 3, 4]);

        const leavingOut = createStandIn({ neFindsEmpty: false });
        listOfKinds(leavingOut);
        assert.deepStrictEqual(idsWhere(leavingOut, 'Title ne \'Casey\''), [1, 2, 5]);
        assert.deepStrictEqual(idsWhere(leavingOut, 'Amount ne 10'), [2, 3]);
        assert.deepStrictEqual(idsWhere(leavingOut, 'Joined ne datetime\'2026-12-10T15:30:00Z\''), [1, 3, 5]);
        // A comparison with null itself is not changed by that option.
        assert.deepStrictEqual(idsWhere(leavingOut, 'Title ne null'), [1, 2, 3, 5]);
    });

    test('null, a fraction of a second, and a number for a Yes/No value are HTTP 400 when a check asks', function () {
        const standIn = createStandIn({ filterAcceptsUnseenForms: false });
        listOfKinds(standIn);
        ['Title ne null', 'Title eq null', 'Joined ge datetime\'2026-12-10T15:30:00.250Z\'', 'Active eq 0', 'Active eq 1',
            'Amount gt 5 and Title ne null'].forEach(function (filter) {
            assert.strictEqual(statusWhere(standIn, filter), 400, filter);
        });
        // The forms that Microsoft documents are answered as before.
        assert.deepStrictEqual(idsWhere(standIn, 'Joined ge datetime\'2026-12-10T15:30:00Z\''), [2, 3, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Amount eq 10'), [1, 5]);
        assert.deepStrictEqual(idsWhere(standIn, 'Active eq true'), [1, 3]);
        assert.deepStrictEqual(idsWhere(standIn, 'Title ne \'Casey\''), [1, 2, 4, 5]);
    });

    test('a filter is checked before the rows are, so an unknown column is HTTP 400 for a list with no rows', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { columns: ['Title', 'Amount'] });
        assert.strictEqual(statusWhere(standIn, 'Nickname eq \'x\''), 400);
        assert.strictEqual(statusWhere(standIn, 'Amount gt 5 and Nickname ne null'), 400);
        assert.strictEqual(statusWhere(standIn, 'Amount between 1 and 5'), 400);
        assert.strictEqual(statusWhere(standIn, 'Amount gt 5'), 200);
        // A column of another row is a column that the list does not have.
        const other = get(standIn, listUrl('/Lists/Members', '/items', '$top=5&$filter=' + encodeURIComponent('Manager/Title eq \'Pat Example\'')));
        assert.strictEqual(other.status, 400);
        assert.match(errorTextOf(other), /Manager\/Title/);
    });

    test('$orderby orders by one column, ascending unless it says desc', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        // An empty value comes first, and rows with the same value stay in the order of their IDs.
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Amount'), [4, 3, 2, 1, 5]);
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Amount%20asc'), [4, 3, 2, 1, 5]);
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Amount%20desc'), [1, 5, 2, 3, 4]);
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Title'), [4, 1, 2, 3, 5]);
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Title%20DESC'), [5, 3, 2, 1, 4]);
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Joined%20desc'), [5, 3, 2, 1, 4]);
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Id%20desc'), [5, 4, 3, 2, 1]);
        // With a filter, the rows that pass are ordered.
        assert.deepStrictEqual(idsFor(standIn, '$orderby=Title%20desc&$filter=' + encodeURIComponent('Amount ge 2.5')), [5, 2, 1]);
    });

    test('$orderby with an unknown column, two columns, or another word is HTTP 400', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        const statusFor = function (order) {
            return get(standIn, listUrl('/Lists/Members', '/items', '$select=Id&$top=50&$orderby=' + encodeURIComponent(order))).status;
        };
        assert.strictEqual(statusFor('Nickname'), 400);
        assert.strictEqual(statusFor('Manager/Title'), 400);
        assert.strictEqual(statusFor('Title,Amount'), 400);
        assert.strictEqual(statusFor('Title downward'), 400);
        assert.strictEqual(statusFor('Title desc'), 200);
    });

    test('the pages of an ordered read follow the order, and give each row once', function () {
        const standIn = createStandIn();
        listOfKinds(standIn);
        const ids = [];
        const sizes = [];
        let url = listUrl('/Lists/Members', '/items', '$select=Id&$top=2&$orderby=Amount%20desc');
        while (url) {
            const page = dataOf(get(standIn, url));
            sizes.push(page.value.length);
            page.value.forEach(function (row) { ids.push(row.Id); });
            url = page['odata.nextLink'];
        }
        assert.deepStrictEqual(sizes, [2, 2, 1]);
        assert.deepStrictEqual(ids, [1, 5, 2, 3, 4]);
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
        assert.strictEqual(answer.headers.ETag, versionText(3, 1));
        assert.deepStrictEqual(dataOf(answer), { Id: 3, Title: 'Sam Sample', Status: null });
        assert.deepStrictEqual(list.rows[2], { Id: 3, version: 1, values: { Title: 'Sam Sample' } });
    });

    test('a save with an old row version is HTTP 412, and the row is unchanged', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const url = listUrl('/Lists/Members', '/items(1)');

        const first = change(standIn, 'MERGE', url, { Status: 'Done' }, { 'If-Match': versionText(1, 1) });
        assert.strictEqual(first.status, 204);
        assert.strictEqual(first.body, '');
        assert.strictEqual(first.headers.ETag, versionText(1, 2));
        // MERGE changes only the columns in the body.
        assert.deepStrictEqual(list.rows[0], { Id: 1, version: 2, values: { Title: 'Row 1', Status: 'Done' } });

        const second = change(standIn, 'MERGE', url, { Status: 'Mine' }, { 'If-Match': versionText(1, 1) });
        assert.strictEqual(second.status, 412);
        assert.deepStrictEqual(list.rows[0], { Id: 1, version: 2, values: { Title: 'Row 1', Status: 'Done' } });

        const deleted = change(standIn, 'DELETE', url, undefined, { 'If-Match': versionText(1, 1) });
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

    test('a deleted row is removed for good, as on a test site, and the recycle bin stays empty', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 2);
        assert.strictEqual(change(standIn, 'DELETE', listUrl('/Lists/Members', '/items(1)'), undefined, { 'If-Match': versionText(1, 1) }).status, 200);
        assert.deepStrictEqual(list.rows.map(function (row) { return row.Id; }), [2]);
        assert.deepStrictEqual(standIn.recycleBin, []);
        assert.deepStrictEqual(dataOf(get(standIn, SITE_URL + '/_api/web/recyclebin')).value, []);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items(1)')).status, 404);
    });

    test('a POST to recycle() moves the row to the recycle bin and names the item there', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 2);
        const answer = change(standIn, 'POST', listUrl('/Lists/Members', '/items(1)/recycle()'), undefined, { 'If-Match': versionText(1, 1) });
        assert.strictEqual(answer.status, 200);
        const binItemId = dataOf(answer).value;
        assert.match(binItemId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
        assert.notStrictEqual(binItemId, list.id);
        assert.deepStrictEqual(list.rows.map(function (row) { return row.Id; }), [2]);
        assert.deepStrictEqual(standIn.recycleBin, [{ list: '/Lists/Members', Id: 1, Title: 'Row 1' }]);
        // The answer names the item under the ID that the recycle bin lists it with.
        assert.deepStrictEqual(dataOf(get(standIn, SITE_URL + '/_api/web/recyclebin')).value, [{ Id: binItemId, Title: 'Row 1' }]);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items(1)')).status, 404);
    });

    test('a POST to recycle() with an old row version is HTTP 412 when a check asks for that, and the row stays', function () {
        const standIn = createStandIn({ recycleChecksVersion: true });
        const list = listWithRows(standIn, 1);
        list.rows[0].version = 2;
        const answer = change(standIn, 'POST', listUrl('/Lists/Members', '/items(1)/recycle()'), undefined, { 'If-Match': versionText(1, 1) });
        assert.strictEqual(answer.status, 412);
        assert.strictEqual(list.rows.length, 1);
        assert.deepStrictEqual(standIn.recycleBin, []);
    });

    test('a POST to recycle() ignores an old row version, as a test site did', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        list.rows[0].version = 2;
        const answer = change(standIn, 'POST', listUrl('/Lists/Members', '/items(1)/recycle()'), undefined, { 'If-Match': versionText(1, 1) });
        assert.strictEqual(answer.status, 200);
        assert.strictEqual(list.rows.length, 0);
        assert.deepStrictEqual(standIn.recycleBin, [{ list: '/Lists/Members', Id: 1, Title: 'Row 1' }]);
    });

    test('recycle() takes a POST only, and a row that is not there is HTTP 404', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const url = listUrl('/Lists/Members', '/items(1)/recycle()');
        assert.strictEqual(get(standIn, url).status, 405);
        assert.strictEqual(change(standIn, 'DELETE', url, undefined, { 'If-Match': versionText(1, 1) }).status, 405);
        assert.strictEqual(change(standIn, 'POST', listUrl('/Lists/Members', '/items(9)/recycle()'), undefined, { 'If-Match': versionText(9, 1) }).status, 404);
        assert.strictEqual(list.rows.length, 1);
        assert.deepStrictEqual(standIn.recycleBin, []);
    });

    test('an unknown column in a body is HTTP 400, and nothing is saved', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const added = change(standIn, 'POST', listUrl('/Lists/Members', '/items'), { Title: 'Sam Sample', Nickname: 'Sam' });
        assert.strictEqual(added.status, 400);
        assert.match(errorTextOf(added), /Nickname/);
        const merged = change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Nickname: 'Pat' }, { 'If-Match': versionText(1, 1) });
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

    test('a save with no type named is HTTP 400 when a check asks for that, and nothing is saved', function () {
        const standIn = createStandIn({ saveNeedsType: true });
        const list = listWithRows(standIn, 1);
        const items = listUrl('/Lists/Members', '/items');
        const row = listUrl('/Lists/Members', '/items(1)');
        assert.strictEqual(change(standIn, 'POST', items, { Title: 'Sam Sample' }).status, 400);
        assert.strictEqual(change(standIn, 'MERGE', row, { Status: 'Done' }, { 'If-Match': versionText(1, 1) }).status, 400);
        assert.strictEqual(change(standIn, 'PUT', row, { Status: 'Done' }, { 'If-Match': '*' }).status, 400);
        assert.deepStrictEqual(list.rows, [{ Id: 1, version: 1, values: { Title: 'Row 1', Status: 'New' } }]);
        // A save that names the type is accepted, and a DELETE has no body to name one in.
        const verbose = { 'Content-Type': JSON_VERBOSE };
        assert.strictEqual(change(standIn, 'POST', items, { __metadata: { type: list.rowType }, Title: 'Sam Sample' }, verbose).status, 201);
        assert.strictEqual(change(standIn, 'MERGE', row, { __metadata: { type: list.rowType }, Status: 'Done' },
            Object.assign({ 'If-Match': versionText(1, 1) }, verbose)).status, 204);
        assert.strictEqual(change(standIn, 'DELETE', row, undefined, { 'If-Match': versionText(1, 2) }).status, 200);
        assert.deepStrictEqual(list.rows.map(function (kept) { return kept.Id; }), [2]);
    });

    test('a deleted row goes to the recycle bin when a check asks for that, as Microsoft Learn says', function () {
        const standIn = createStandIn({ deleteRecycles: true });
        const list = listWithRows(standIn, 2);
        assert.strictEqual(change(standIn, 'DELETE', listUrl('/Lists/Members', '/items(1)'), undefined, { 'If-Match': versionText(1, 1) }).status, 200);
        assert.deepStrictEqual(list.rows.map(function (row) { return row.Id; }), [2]);
        assert.deepStrictEqual(standIn.recycleBin, [{ list: '/Lists/Members', Id: 1, Title: 'Row 1' }]);
        assert.strictEqual(dataOf(get(standIn, SITE_URL + '/_api/web/recyclebin')).value.length, 1);
        assert.strictEqual(get(standIn, listUrl('/Lists/Members', '/items(1)')).status, 404);
    });

    test('a body whose Content-Type is not a JSON form is HTTP 415, and nothing is saved', function () {
        const standIn = createStandIn();
        const list = listWithRows(standIn, 1);
        const send = function (method, url, contentType) {
            const headers = { Accept: JSON_PLAIN, 'X-RequestDigest': digestOf(standIn), 'If-Match': '*' };
            if (method !== 'POST') { headers['X-HTTP-Method'] = method; }
            if (contentType !== null) { headers['Content-Type'] = contentType; }
            return standIn.answer({ method: 'POST', url: url, headers: headers, body: JSON.stringify({ Title: 'Sam Sample' }) });
        };
        const items = listUrl('/Lists/Members', '/items');
        const row = listUrl('/Lists/Members', '/items(1)');
        [null, '', 'text/plain;charset=UTF-8', 'application/x-www-form-urlencoded', 'text/json', 'application/xml'].forEach(function (contentType) {
            const added = send('POST', items, contentType);
            assert.strictEqual(added.status, 415, String(contentType));
            assert.strictEqual(typeof errorTextOf(added), 'string');
            assert.strictEqual(send('MERGE', row, contentType).status, 415, String(contentType));
            assert.strictEqual(send('PUT', row, contentType).status, 415, String(contentType));
        });
        assert.deepStrictEqual(list.rows, [{ Id: 1, version: 1, values: { Title: 'Row 1', Status: 'New' } }]);
        // A JSON form is accepted in any letter case and with more after it. A DELETE has no body, so it needs none.
        assert.strictEqual(send('POST', items, 'Application/JSON;odata=nometadata;charset=utf-8').status, 201);
        assert.strictEqual(send('POST', items, 'application/json').status, 201);
        assert.strictEqual(change(standIn, 'DELETE', row, undefined, { 'If-Match': '*' }).status, 200);
    });

    test('a request digest is accepted only on the site that gave it', function () {
        const standIn = createStandIn();
        const firstList = listWithRows(standIn, 1);
        const subsiteList = standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH });
        const firstUrl = listUrl('/Lists/Members', '/items');
        const subsiteUrl = SUBSITE_URL + '/_api/web/GetList(@a)/items?@a=' + encodeURIComponent('\'' + SUBSITE_PATH + '/Lists/Members\'');
        const post = function (url, digest) {
            return standIn.answer({
                method: 'POST', url: url, headers: { Accept: JSON_PLAIN, 'Content-Type': JSON_PLAIN, 'X-RequestDigest': digest },
                body: JSON.stringify({ Title: 'Sam Sample' })
            });
        };
        const firstDigest = digestOf(standIn, SITE_URL);
        const subsiteDigest = digestOf(standIn, SUBSITE_URL);

        const wrongSite = post(subsiteUrl, firstDigest);
        assert.strictEqual(wrongSite.status, 403);
        assert.match(errorTextOf(wrongSite), /security validation/);
        assert.strictEqual(post(firstUrl, subsiteDigest).status, 403);
        assert.strictEqual(subsiteList.rows.length, 0);
        assert.strictEqual(firstList.rows.length, 1);

        assert.strictEqual(post(subsiteUrl, subsiteDigest).status, 201);
        assert.strictEqual(post(firstUrl, firstDigest).status, 201);
        // A digest that was asked for from the address of a folder is the digest of the nearest site.
        assert.strictEqual(post(subsiteUrl, digestOf(standIn, SUBSITE_URL + '/Lists/Members')).status, 201);
        assert.strictEqual(subsiteList.rows.length, 2);
    });

    test('the answer to a save can leave out the row version, when a check asks for that', function () {
        const standIn = createStandIn({ saveGivesVersion: false });
        listWithRows(standIn, 1);
        const answer = change(standIn, 'MERGE', listUrl('/Lists/Members', '/items(1)'), { Status: 'Done' }, { 'If-Match': versionText(1, 1) });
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
        assert.strictEqual(answer.headers.get('ETag'), versionText(1, 1));
        assert.strictEqual(answer.headers.get('etag'), versionText(1, 1));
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
