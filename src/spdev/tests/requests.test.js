/*
This file is part of TrackMaster
src/spdev/tests/requests.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Checks of the requests part of spdev.js, the shared SharePoint library: which requests
         are not sent, the headers of the ones that are, the request digest, waiting while
         SharePoint is busy, the sign-in, the network, the time limit, saving rows with their
         version, and what an error holds.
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
const { createStandIn, versionText, ORIGIN, SITE_PATH, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = require('./sharepoint-stand-in');
const tools = require('./check-tools');

// ### Load Configuration ###

const JSON_PLAIN = 'application/json;odata=nometadata';
const JSON_VERBOSE = 'application/json;odata=verbose';
// An address on a host that is not the page's host.
const OTHER_HOST_SITE = 'https://other.example.org/sites/example-site';
// SharePoint's own text for an error, with one made-up person's login name and email address in it.
const TEXT_WITH_ACCOUNTS = 'Access denied for i:0#.f|membership|pat@example.org and pat@example.org.';
// What no message may hold: the parts of the account in the text above.
const PERSONAL = ['pat@example.org', 'example.org', 'membership', 'i:0#', '@', '|'];
// The other forms an account takes in SharePoint's own text: a login name with | and no @, an
// account written with % codes, the folder of a person's own site, and a domain and an account
// with a backslash between them. Each has the text the library must give in its place, and the
// parts that must be gone, in any letter case.
const ACCOUNT_FORMS = [
    { name: 'a login name with | and no @', text: 'Access denied for c:0(.s|true.',
        cleaned: 'Access denied for the account', gone: ['c:0', '|', 'true'] },
    { name: 'a login name with | and a domain', text: 'Access denied for i:0#.w|contoso\\pat.example today.',
        cleaned: 'Access denied for the account today.', gone: ['i:0#', '|', 'contoso', 'pat.example'] },
    { name: 'an email address with %40', text: 'Cannot find resource for the request userphoto.aspx?accountname=pat%40example.org.',
        cleaned: 'Cannot find resource for the request the account', gone: ['pat', '%40', 'example.org', 'accountname'] },
    { name: 'a login name with %7C', text: 'Cannot find the user i%3A0%23.f%7Cmembership%7Cpat here.',
        cleaned: 'Cannot find the user the account here.', gone: ['%7C', 'membership', 'pat'] },
    { name: 'a login name with %7c in small letters', text: 'Cannot find the user i%3a0%23.f%7cmembership%7cpat here.',
        cleaned: 'Cannot find the user the account here.', gone: ['%7c', 'membership', 'pat'] },
    { name: 'the folder of a person\'s own site', text: 'The file /personal/pat_example_org/Documents/Notes.docx does not exist.',
        cleaned: 'The file /personal/the account/Documents/Notes.docx does not exist.', gone: ['pat_example_org', 'pat'] },
    { name: 'the folder of a person\'s own site in capital letters, at the end of an address',
        text: 'Open https://contoso.sharepoint.com/PERSONAL/pat_example_org to see it.',
        cleaned: 'Open https://contoso.sharepoint.com/PERSONAL/the account to see it.', gone: ['pat_example_org', 'pat'] },
    { name: 'a domain and an account with a backslash', text: 'The user contoso\\pat.example does not exist.',
        cleaned: 'The user the account does not exist.', gone: ['contoso', 'pat.example', '\\'] }
];
// The longest detail an error keeps.
const DETAIL_MAX_LENGTH = 500;
// The text SharePoint sends when a request digest is missing or has run out.
const DIGEST_TEXT = 'The security validation for this page is invalid and might be corrupted.';
// The longest time a browser timer holds, in seconds.
const TIMER_MAX_SECONDS = 2147483.647;

// ### Small Functions ###

// Adds the made-up list that these checks read and save, and gives the paths of its rows.
function membersOf(page) {
    const list = page.standIn.addList('/Lists/Members', {
        columns: ['Title', 'Status'],
        rows: [{ Title: 'Pat Example', Status: 'New' }]
    });
    return {
        list: list,
        items: page.SPDev.listPath({ list: '/Lists/Members', rest: '/items' }),
        row: function (id, query) {
            return page.SPDev.listPath({ list: '/Lists/Members', rest: '/items(' + page.SPDev.idOf(id) + ')', query: query });
        }
    };
}

// Counts the requests for contextinfo that the stand-in answered for one site.
function contextInfoCount(standIn, sitePath) {
    return standIn.requests.filter(function (request) {
        return request.path.toLowerCase() === (sitePath + '/_api/contextinfo').toLowerCase();
    }).length;
}

// Checks that an error is the one for a request that the library did not send.
function assertNotSent(error) {
    assert.strictEqual(error.kind, 'not-sent');
    assert.strictEqual(error.status, 0);
    assert.match(error.message, /^The request was not sent, because /);
    assert.match(error.message, /Contact your administrator\.$/);
}

// Checks that no part of the made-up account is in a text.
function assertNothingPersonal(text) {
    PERSONAL.forEach(function (personal) {
        assert.strictEqual(String(text).indexOf(personal), -1, 'The text holds "' + personal + '".');
    });
}

// ### Checks for Both Kinds of Page ###

tools.PAGES.forEach(function (pageCase) {
    describe('Requests that are not sent, ' + pageCase.name, function () {
        [
            { name: 'a site on another host', options: { site: OTHER_HOST_SITE, path: '/_api/web' } },
            { name: 'a site on the same host without https', options: { site: 'http://contoso.sharepoint.com/sites/example-site', path: '/_api/web' } },
            { name: 'a site address with an account in it', options: { site: 'https://pat@contoso.sharepoint.com/sites/example-site', path: '/_api/web' } },
            { name: 'a site address with a question mark and a value', options: { site: SITE_URL + '?web=1', path: '/_api/web' } },
            { name: 'a site address that ends in a question mark', options: { site: SITE_URL + '?', path: '/_api/web' } },
            { name: 'a site address with a # in it', options: { site: SITE_URL + '#top', path: '/_api/web' } },
            { name: 'a site address with a space in it', options: { site: SITE_URL + '/team a', path: '/_api/web' } },
            { name: 'a site address with a % that starts no code', options: { site: SITE_URL + '/100%', path: '/_api/web' } },
            { name: 'a site address that is not an address', options: { site: 'not an address', path: '/_api/web' } },
            { name: 'a site address that is not text', options: { site: 5, path: '/_api/web' } },
            { name: 'a path that would change the host', options: { site: ORIGIN, path: '.other.example.org/_api/web' } },
            { name: 'a path that starts with another host', options: { path: '//other.example.org/_api/web' } },
            { name: 'a path that is a whole address on another host', options: { path: OTHER_HOST_SITE + '/_api/web' } },
            { name: 'a path outside /_api/', options: { path: '/_layouts/15/settings.aspx' } },
            { name: 'a path in a folder whose name only starts with _api', options: { path: '/_api2/web' } },
            { name: 'a path of /_api with nothing after it', options: { path: '/_api' } },
            { name: 'no path', options: {} },
            { name: 'a path that is not text', options: { path: 5 } },
            { name: 'a path with a space', options: { path: '/_api/web/lists?$filter=Title eq 1' } },
            { name: 'a path with a tab', options: { path: '/_api/web/lists?$filter=Title\teq%201' } },
            { name: 'a path with a line break', options: { path: '/_api/web/lists\n?$top=5' } },
            { name: 'a path with .. that leaves /_api/', options: { path: '/_api/../_layouts/15/settings.aspx' } },
            { name: 'a path with two .. that leave /_api/', options: { path: '/_api/web/../../_layouts/15/settings.aspx' } },
            { name: 'a path with .. written as %2e%2e', options: { path: '/_api/%2e%2e/_layouts/15/settings.aspx' } },
            { name: 'a path with .. and a backslash', options: { path: '/_api/..\\_layouts/15/settings.aspx' } },
            { name: 'a path with .. that leaves the site', options: { path: '/_api/../../example-site-2/_api/web' } },
            { name: 'a path with .. and a slash written as %2f', options: { path: '/_api/..%2f..%2f_layouts/15/userphoto.aspx' } },
            { name: 'a path with .. and a slash written as %2F', options: { path: '/_api/..%2F..%2F_layouts/15/userphoto.aspx' } },
            { name: 'a path with .. and a backslash written as %5c', options: { path: '/_api/..%5c..%5c_layouts/15/settings.aspx' } },
            { name: 'a path with .. and a backslash written as %5C', options: { path: '/_api/..%5C..%5C_layouts/15/settings.aspx' } },
            { name: 'a path with a slash written as %2f and no ..', options: { path: '/_api/web%2flists?$top=5' } },
            { name: 'an Accept header with a line break', options: { path: '/_api/web', accept: 'application/json;\nodata=verbose' } },
            { name: 'an Accept header with a carriage return and a second header', options: { path: '/_api/web', accept: JSON_PLAIN + '\r\nX-Other: 1' } },
            { name: 'an Accept header with a tab', options: { path: '/_api/web', accept: 'application/json;\todata=verbose' } },
            { name: 'an Accept header with a letter outside ASCII', options: { path: '/_api/web', accept: 'applicatiön/json' } },
            { name: 'an Accept header with a character outside Latin-1', options: { path: '/_api/web', accept: JSON_PLAIN + ' ' } },
            { name: 'an unknown method', options: { path: '/_api/web', method: 'PATCH' } },
            { name: 'a GET with a body', options: { path: '/_api/web', body: { Title: 'Pat Example' } } },
            { name: 'a timeoutSeconds of 0', options: { path: '/_api/web', timeoutSeconds: 0 } },
            { name: 'a timeoutSeconds below 0', options: { path: '/_api/web', timeoutSeconds: -5 } },
            { name: 'a timeoutSeconds that is text', options: { path: '/_api/web', timeoutSeconds: '30' } },
            { name: 'a timeoutSeconds that is not a number', options: { path: '/_api/web', timeoutSeconds: NaN } },
            { name: 'a timeoutSeconds without an end', options: { path: '/_api/web', timeoutSeconds: Infinity } }
        ].forEach(function (refused) {
            test(refused.name + ' is not sent', async function () {
                const page = await tools.startedPage(pageCase);
                const sentBefore = page.standIn.fetchCalls.length;
                assertNotSent(await tools.failureOf(page.SPDev.request(refused.options)));
                assertNotSent(await tools.failureOf(page.SPDev.send(refused.options)));
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            });
        });

        test('a POST whose body cannot be written as JSON is not sent', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const sentBefore = page.standIn.fetchCalls.length;
            const body = { Title: 'Pat Example' };
            body.itself = body;
            assertNotSent(await tools.failureOf(page.SPDev.request({ method: 'POST', path: members.items, body: body })));
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            assert.strictEqual(members.list.rows.length, 1);
        });

        test('a path with .. that stays inside /_api/ is sent', async function () {
            const page = await tools.startedPage(pageCase);
            const person = await page.SPDev.request({ path: '/_api/web/lists/../currentuser' });
            assert.strictEqual(person.Id, 7);
        });

        test('a slash written as %2F in the query is sent, because the address of a list is written that way', async function () {
            const page = await tools.startedPage(pageCase);
            membersOf(page);
            const path = '/_api/web/GetList(@a)/items?@a=\'%2Fsites%2Fexample-site%2FLists%2FMembers\'&$select=Id&$top=5';
            const rows = await page.SPDev.request({ path: path });
            assert.strictEqual(rows.value.length, 1);
            // The same text in the path is refused.
            assertNotSent(await tools.failureOf(page.SPDev.request({ path: '/_api/web/GetList(\'%2Fsites%2Fexample-site%2FLists%2FMembers\')/items?$top=5' })));
        });

        test('an Accept header that a browser would refuse is not sent, and the message says why', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const sentBefore = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.request({
                method: 'POST', path: members.items, body: { Title: 'Sam Sample' }, accept: 'application/json;\nodata=verbose'
            }));
            assertNotSent(error);
            assert.match(error.message, /its Accept header has a character that a header cannot hold\./);
            // Nothing was sent, not even a request for a digest, and nothing was saved.
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            assert.strictEqual(members.list.rows.length, 1);
            // An Accept value that is not text, or is empty, is the usual one.
            await page.SPDev.request({ path: '/_api/web', accept: 5 });
            await page.SPDev.request({ path: '/_api/web', accept: '' });
            page.standIn.fetchCalls.slice(sentBefore).forEach(function (call) { assert.strictEqual(call.headers.Accept, JSON_PLAIN); });
        });

        test('a request with no options is not sent and is not a crash', async function () {
            const page = await tools.startedPage(pageCase);
            const sentBefore = page.standIn.fetchCalls.length;
            assertNotSent(await tools.failureOf(page.SPDev.request()));
            assertNotSent(await tools.failureOf(page.SPDev.send(null)));
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
        });
    });

    describe('Requests that are sent, ' + pageCase.name, function () {
        test('every request has the person\'s own access, the small answer shape, and an address under /_api/', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            await page.SPDev.request({ path: '/_api/web' });
            await page.SPDev.request({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } });
            await page.SPDev.request({ method: 'MERGE', path: members.row(1), overwrite: true, body: { Status: 'Done' } });
            await page.SPDev.readAll({ path: members.items + '&$top=1' });
            await page.SPDev.people.me();
            await page.SPDev.permissions.read();
            await page.SPDev.permissions.read({ list: '/Lists/Members' });
            await page.SPDev.permissions.isSiteOwner();
            await page.SPDev.findSite({ address: SUBSITE_URL });
            await page.SPDev.request({ site: SUBSITE_URL, path: '/_api/web' });

            assert.ok(page.standIn.fetchCalls.length >= 12);
            page.standIn.fetchCalls.forEach(function (call) {
                assert.strictEqual(call.credentials, 'same-origin');
                assert.strictEqual(call.headers.Accept, JSON_PLAIN);
                assert.strictEqual(call.url.indexOf(ORIGIN + '/sites/example-site/'), 0);
                assert.notStrictEqual(call.url.indexOf('/_api/'), -1);
                assert.ok(call.method === 'GET' || call.method === 'POST');
            });
        });

        test('a GET has no request digest and no content type, and send gives the status, the version, and the data', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const read = await page.SPDev.send({ path: members.row(1, '$select=Id,Title,Status') });
            assert.strictEqual(read.status, 200);
            assert.strictEqual(read.version, versionText(1, 1));
            assert.deepStrictEqual(tools.plain(read.data), { Id: 1, Title: 'Pat Example', Status: 'New' });

            const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
            assert.strictEqual(call.method, 'GET');
            assert.deepStrictEqual(Object.keys(call.headers), ['Accept']);

            const data = await page.SPDev.request({ path: members.row(1, '$select=Id,Title,Status') });
            assert.deepStrictEqual(tools.plain(data), tools.plain(read.data));
        });

        test('an answer with no row version gives a version of null', async function () {
            const page = await tools.startedPage(pageCase);
            const read = await page.SPDev.send({ path: '/_api/web' });
            assert.strictEqual(read.version, null);
            assert.strictEqual(read.data.Title, 'Example Site');
        });

        test('the method can be written in small letters', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const added = await page.SPDev.send({ method: 'post', path: members.items, body: { Title: 'Sam Sample' } });
            assert.strictEqual(added.status, 201);
            assert.strictEqual(members.list.rows.length, 2);
        });

        test('a caller can ask for another Accept header', async function () {
            const page = await tools.startedPage(pageCase);
            await page.SPDev.request({ path: '/_api/web', accept: JSON_VERBOSE });
            assert.strictEqual(page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1].headers.Accept, JSON_VERBOSE);
        });

        test('a site option with a slash at the end goes to that site', async function () {
            const page = await tools.startedPage(pageCase);
            const web = await page.SPDev.request({ site: SUBSITE_URL + '/', path: '/_api/web' });
            assert.strictEqual(web.Title, 'Team A');
            assert.strictEqual(page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1].url, SUBSITE_URL + '/_api/web');
        });
    });

    describe('The request digest, ' + pageCase.name, function () {
        test('a POST gets the request digest that start already has, with no new request for it', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const added = await page.SPDev.send({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } });
            assert.strictEqual(added.status, 201);
            assert.strictEqual(added.version, versionText(2, 1));
            assert.strictEqual(added.data.Id, 2);

            const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
            assert.strictEqual(call.method, 'POST');
            assert.match(call.headers['X-RequestDigest'], /^0x[0-9A-F]+,/);
            assert.strictEqual(contextInfoCount(page.standIn, SITE_PATH), 1);
        });

        test('requests that start together ask for the digest once', async function () {
            const page = await tools.startedPage(pageCase);
            const list = page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH });
            const path = page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items' });
            await Promise.all(['Row 1', 'Row 2', 'Row 3'].map(function (title) {
                return page.SPDev.request({ site: SUBSITE_URL, method: 'POST', path: path, body: { Title: title } });
            }));
            assert.strictEqual(contextInfoCount(page.standIn, SUBSITE_PATH), 1);
            assert.strictEqual(list.rows.length, 3);
            // A later POST uses the digest that is kept.
            await page.SPDev.request({ site: SUBSITE_URL, method: 'POST', path: path, body: { Title: 'Row 4' } });
            assert.strictEqual(contextInfoCount(page.standIn, SUBSITE_PATH), 1);
        });

        test('a request for the digest that failed is made again for the next POST', async function () {
            const page = await tools.startedPage(pageCase);
            const list = page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH });
            const options = {
                site: SUBSITE_URL, method: 'POST', body: { Title: 'Row 1' },
                path: page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items' })
            };
            page.standIn.failNext(500, 'The server had a problem.');
            assert.strictEqual((await tools.failureOf(page.SPDev.request(options))).status, 500);
            assert.strictEqual(list.rows.length, 0);
            await page.SPDev.request(options);
            assert.strictEqual(list.rows.length, 1);
            assert.strictEqual(contextInfoCount(page.standIn, SUBSITE_PATH), 2);
        });

        test('a digest that ran out is replaced once, and the request is sent again', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            page.standIn.expireDigests();
            const sentBefore = page.standIn.fetchCalls.length;
            const added = await page.SPDev.send({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } });
            assert.strictEqual(added.status, 201);

            const calls = page.standIn.fetchCalls.slice(sentBefore);
            assert.deepStrictEqual(calls.map(function (call) { return call.url; }),
                [SITE_URL + members.items, SITE_URL + '/_api/contextinfo', SITE_URL + members.items]);
            assert.notStrictEqual(calls[0].headers['X-RequestDigest'], calls[2].headers['X-RequestDigest']);
            // The row was saved one time.
            assert.strictEqual(members.list.rows.length, 2);
        });

        [
            { name: 'the usual Accept header', accept: undefined, sent: JSON_PLAIN },
            { name: 'the caller\'s own Accept header', accept: JSON_VERBOSE, sent: JSON_VERBOSE }
        ].forEach(function (header) {
            test('a request that is sent again after a digest that ran out still has ' + header.name, async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                page.standIn.expireDigests();
                const sentBefore = page.standIn.fetchCalls.length;
                await page.SPDev.send({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' }, accept: header.accept });
                const calls = page.standIn.fetchCalls.slice(sentBefore);
                assert.deepStrictEqual(calls.map(function (call) { return call.url; }),
                    [SITE_URL + members.items, SITE_URL + '/_api/contextinfo', SITE_URL + members.items]);
                assert.deepStrictEqual(calls.map(function (call) { return call.headers.Accept; }), [header.sent, JSON_PLAIN, header.sent]);
                assert.strictEqual(calls[2].headers['Content-Type'], JSON_PLAIN);
                assert.strictEqual(members.list.rows.length, 2);
            });

            test('a request that is sent again after a busy answer still has ' + header.name, async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                page.standIn.busyFor(2, 3);
                const sentBefore = page.standIn.fetchCalls.length;
                await page.SPDev.send({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' }, accept: header.accept });
                await page.SPDev.send({ path: '/_api/web', accept: header.accept });
                const calls = page.standIn.fetchCalls.slice(sentBefore);
                assert.strictEqual(calls.length, 4);
                calls.forEach(function (call) { assert.strictEqual(call.headers.Accept, header.sent); });
                calls.slice(0, 3).forEach(function (call) {
                    assert.strictEqual(call.headers['Content-Type'], JSON_PLAIN);
                    assert.match(call.headers['X-RequestDigest'], /^0x/);
                });
                assert.strictEqual(members.list.rows.length, 2);
            });
        });

        // How long a digest is kept: 60 seconds less than SharePoint says it is good for.
        [
            { name: 'a digest that is good for 1,800 seconds', digestSeconds: 1800, keptFor: 1740 },
            { name: 'a digest that is good for 600 seconds', digestSeconds: 600, keptFor: 540 },
            { name: 'a digest whose answer has no FormDigestTimeoutSeconds', digestSeconds: null, keptFor: 1740 }
        ].forEach(function (kept) {
            // Starts the library on a stand-in whose digests are good for a number of seconds,
            // or whose contextinfo answers do not say how long.
            async function pageWithDigest() {
                const standIn = createStandIn({ digestSeconds: kept.digestSeconds === null ? 30 : kept.digestSeconds });
                const page = await tools.startedPage(pageCase, {
                    standIn: kept.digestSeconds !== null ? standIn : tools.withFetch(standIn, function (url, init, sendOn) {
                        if (!tools.isContextInfo(url)) { return sendOn(); }
                        return tools.changedAnswer(sendOn, function (data) { delete data.FormDigestTimeoutSeconds; });
                    })
                });
                return { page: page, standIn: standIn, members: membersOf(page) };
            }

            test(kept.name + ' is used for a POST sent ' + (kept.keptFor - 1) + ' seconds after it was given', async function () {
                const made = await pageWithDigest();
                made.page.moveTime(kept.keptFor - 1);
                const added = await made.page.SPDev.send({ method: 'POST', path: made.members.items, body: { Title: 'Sam Sample' } });
                assert.strictEqual(added.status, 201);
                assert.strictEqual(contextInfoCount(made.standIn, SITE_PATH), 1);
            });

            test(kept.name + ' is replaced before a POST sent ' + (kept.keptFor + 1) + ' seconds after it was given', async function () {
                const made = await pageWithDigest();
                made.page.moveTime(kept.keptFor + 1);
                const sentBefore = made.standIn.fetchCalls.length;
                const added = await made.page.SPDev.send({ method: 'POST', path: made.members.items, body: { Title: 'Sam Sample' } });
                assert.strictEqual(added.status, 201);
                assert.strictEqual(contextInfoCount(made.standIn, SITE_PATH), 2);
                // The new digest was asked for first, so the POST was sent one time.
                assert.deepStrictEqual(made.standIn.fetchCalls.slice(sentBefore).map(function (call) { return call.url; }),
                    [SITE_URL + '/_api/contextinfo', SITE_URL + made.members.items]);
                // The new digest is kept in its turn.
                await made.page.SPDev.send({ method: 'POST', path: made.members.items, body: { Title: 'Lee Example' } });
                assert.strictEqual(contextInfoCount(made.standIn, SITE_PATH), 2);
            });
        });

        test('a digest is used on the site that gave it, and another site gets its own', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const subsiteList = page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH });
            const subsitePath = page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items' });
            const sentBefore = page.standIn.fetchCalls.length;
            await page.SPDev.request({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } });
            await page.SPDev.request({ site: SUBSITE_URL, method: 'POST', path: subsitePath, body: { Title: 'Row 1' } });
            // The stand-in refuses the digest of one site on another, so the second POST needed its own.
            assert.deepStrictEqual(page.standIn.fetchCalls.slice(sentBefore).map(function (call) { return call.url; }),
                [SITE_URL + members.items, SUBSITE_URL + '/_api/contextinfo', SUBSITE_URL + subsitePath]);
            assert.strictEqual(subsiteList.rows.length, 1);
        });

        test('when the second try is refused the same way, the error is refused and nothing is sent a third time', async function () {
            const standIn = createStandIn();
            let digestsRunOut = false;
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    // Every digest has run out by the time a change arrives.
                    if (digestsRunOut && init.method === 'POST' && !tools.isContextInfo(url)) { standIn.expireDigests(); }
                    return sendOn();
                })
            });
            const members = membersOf(page);
            digestsRunOut = true;
            const sentBefore = standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.request({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } }));
            assert.strictEqual(error.kind, 'refused');
            assert.strictEqual(error.status, 403);
            assert.match(error.message, /HTTP 403/);
            assert.doesNotMatch(error.message, /security validation/i);
            assert.match(error.detail, /security validation/);
            assert.deepStrictEqual(standIn.fetchCalls.slice(sentBefore).map(function (call) { return call.url; }),
                [SITE_URL + members.items, SITE_URL + '/_api/contextinfo', SITE_URL + members.items]);
            assert.strictEqual(members.list.rows.length, 1);
        });

        test('a POST that is refused for another reason is not sent again', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            page.standIn.failNext(403, 'Access denied.');
            const sentBefore = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.request({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } }));
            assert.strictEqual(error.kind, 'refused');
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
            assert.strictEqual(members.list.rows.length, 1);
        });

        test('a GET that is refused is not sent again, whatever the text of the answer', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.failNext(403, DIGEST_TEXT);
            const sentBefore = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
            assert.strictEqual(error.kind, 'refused');
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
        });
    });

    describe('A busy answer, ' + pageCase.name, function () {
        [429, 503].forEach(function (status) {
            test('HTTP ' + status + ' is waited for with the seconds of Retry-After, and the request is sent again', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.busyFor(2, 7, status);
                const sentBefore = page.standIn.fetchCalls.length;
                const web = await page.SPDev.request({ path: '/_api/web' });
                assert.strictEqual(web.Title, 'Example Site');
                assert.deepStrictEqual(page.waits, [7, 7]);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 3);
            });

            test('HTTP ' + status + ' is waited for at least 2 seconds', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.busyFor(1, 1, status);
                await page.SPDev.request({ path: '/_api/web' });
                assert.deepStrictEqual(page.waits, [2]);
            });

            test('HTTP ' + status + ' with no Retry-After is waited for 10 seconds', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.busyFor(1, null, status);
                await page.SPDev.request({ path: '/_api/web' });
                assert.deepStrictEqual(page.waits, [10]);
            });

            test('HTTP ' + status + ' five times is answered on the sixth try', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.busyFor(5, 3, status);
                const sentBefore = page.standIn.fetchCalls.length;
                const web = await page.SPDev.request({ path: '/_api/web' });
                assert.strictEqual(web.Title, 'Example Site');
                assert.deepStrictEqual(page.waits, [3, 3, 3, 3, 3]);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 6);
            });

            test('HTTP ' + status + ' every time ends after 5 more tries with an error of the kind busy', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.busyFor(100, 3, status);
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                assert.strictEqual(error.kind, 'busy');
                assert.strictEqual(error.status, status);
                assert.strictEqual(error.message, 'SharePoint is too busy to answer (HTTP ' + status + '). Wait a few minutes, then try again.');
                assert.deepStrictEqual(page.waits, [3, 3, 3, 3, 3]);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 6);
            });

            test('HTTP ' + status + ' with a Retry-After above 600 seconds ends at once with busy', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.busyFor(1, 601, status);
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                assert.strictEqual(error.kind, 'busy');
                assert.strictEqual(error.status, status);
                assert.deepStrictEqual(page.waits, []);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
            });
        });

        test('a Retry-After of 600 seconds is still waited for', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.busyFor(1, 600);
            await page.SPDev.request({ path: '/_api/web' });
            assert.deepStrictEqual(page.waits, [600]);
        });

        test('a busy answer to start is waited for', async function () {
            const page = tools.loadPage(pageCase);
            page.standIn.busyFor(1, 5);
            assert.strictEqual((await page.SPDev.start()).address, SITE_URL);
            assert.deepStrictEqual(page.waits, [5]);
        });

        test('a POST that got a busy answer is sent again and saved one time', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            page.standIn.busyFor(1, 4);
            const added = await page.SPDev.send({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } });
            assert.strictEqual(added.status, 201);
            assert.deepStrictEqual(page.waits, [4]);
            assert.strictEqual(members.list.rows.length, 2);
        });

        test('while one request waits, another request that starts is not sent until the wait ended', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.busyFor(1, 30);
            const sentBefore = page.standIn.fetchCalls.length;

            const first = page.SPDev.request({ path: '/_api/web' });
            await tools.settle();
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
            assert.deepStrictEqual(page.waits, []);

            const second = page.SPDev.request({ path: '/_api/web/currentuser' });
            await tools.settle();
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
            assert.deepStrictEqual(page.waits, []);

            const answers = await Promise.all([first, second]);
            assert.strictEqual(answers[0].Title, 'Example Site');
            assert.strictEqual(answers[1].Id, 7);
            assert.deepStrictEqual(page.waits, [30]);
            assert.deepStrictEqual(page.standIn.fetchCalls.slice(sentBefore).map(function (call) { return call.url; }),
                [SITE_URL + '/_api/web', SITE_URL + '/_api/web', SITE_URL + '/_api/web/currentuser']);
        });

        test('a short wait that starts later does not end a longer wait early', async function () {
            const standIn = createStandIn();
            // How many waits had ended when each request reached the stand-in.
            const waitsEndedAtEachCall = [];
            let waits = [];
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    waitsEndedAtEachCall.push(waits.length);
                    return sendOn();
                })
            });
            waits = page.waits;
            const callsBefore = waitsEndedAtEachCall.length;

            // Two requests are on their way when SharePoint becomes busy. It asks the first one to
            // wait 30 seconds and the second one to wait 5 seconds.
            standIn.busyFor(1, 30);
            const first = page.SPDev.request({ path: '/_api/web' });
            standIn.busyFor(1, 5);
            const second = page.SPDev.request({ path: '/_api/web/currentuser' });
            await tools.settle();
            const third = page.SPDev.request({ path: '/_api/web/effectivebasepermissions' });
            await Promise.all([first, second, third]);

            assert.deepStrictEqual(page.waits, [5, 30]);
            // The first two calls are the busy answers. Nothing else is sent until both waits ended.
            assert.deepStrictEqual(waitsEndedAtEachCall.slice(callsBefore), [0, 0, 2, 2, 2]);
        });
    });

    describe('The sign-in, the network, and the time limit, ' + pageCase.name, function () {
        // The same request as a read and as a change.
        function optionsFor(method, members) {
            return method === 'GET' ? { path: '/_api/web' } :
                { method: 'POST', path: members.items, body: { Title: 'Sam Sample' } };
        }

        ['GET', 'POST'].forEach(function (method) {
            test('a ' + method + ' after the sign-in ended (HTTP 401) is not sent again and says to sign in again', async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                page.standIn.signOut('401');
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.request(optionsFor(method, members)));
                assert.strictEqual(error.kind, 'signed-out');
                assert.strictEqual(error.status, 401);
                assert.strictEqual(error.message, 'SharePoint did not accept your sign-in (HTTP 401). ' +
                    'Sign in to SharePoint again, then reload this page.');
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
                assert.deepStrictEqual(page.waits, []);
                assert.strictEqual(members.list.rows.length, 1);
            });

            test('a ' + method + ' that gets a sign-in page (HTTP 200) is not sent again and says to sign in again', async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                page.standIn.signOut('page');
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.request(optionsFor(method, members)));
                assert.strictEqual(error.kind, 'not-data');
                assert.strictEqual(error.status, 200);
                assert.strictEqual(error.message, 'SharePoint answered with a page in place of data (HTTP 200). ' +
                    'Sign in to SharePoint again, then reload this page.');
                assert.strictEqual(error.detail, '');
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
                assert.deepStrictEqual(page.waits, []);
            });

            test('a ' + method + ' while the network is down gives no-answer and is not sent again', async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                page.standIn.setNetworkDown(true);
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.request(optionsFor(method, members)));
                assert.strictEqual(error.kind, 'no-answer');
                assert.strictEqual(error.status, 0);
                assert.match(error.message, /^The request did not reach SharePoint\. Check your connection\./);
                assert.match(error.message, /sign in to SharePoint again, then reload this page\.$/);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
                assert.deepStrictEqual(page.waits, []);

                page.standIn.setNetworkDown(false);
                await page.SPDev.request(optionsFor(method, members));
                assert.strictEqual(members.list.rows.length, method === 'GET' ? 1 : 2);
            });

            test('a ' + method + ' that gets no answer stops after 90 seconds, says so, and is not sent again', async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                page.standIn.setNeverAnswers(true);
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.request(optionsFor(method, members)));
                assert.strictEqual(error.kind, 'time-limit');
                assert.strictEqual(error.status, 0);
                assert.strictEqual(error.message, 'SharePoint did not answer within 90 seconds. ' +
                    'If you were saving, check whether the change was saved before you try again.');
                assert.deepStrictEqual(page.waits, [90]);
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
            });
        });

        test('a POST that needs a digest while the network is down gives no-answer after one request', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH });
            page.standIn.setNetworkDown(true);
            const sentBefore = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.request({
                site: SUBSITE_URL, method: 'POST', body: { Title: 'Row 1' },
                path: page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items' })
            }));
            assert.strictEqual(error.kind, 'no-answer');
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
        });

        [
            { seconds: 1, words: '1 second.' },
            { seconds: 3, words: '3 seconds.' },
            { seconds: 0.5, words: '0.5 seconds.' }
        ].forEach(function (limit) {
            test('a caller\'s own time limit of ' + limit.seconds + ' is used and is in the message', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.setNeverAnswers(true);
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web', timeoutSeconds: limit.seconds }));
                assert.strictEqual(error.kind, 'time-limit');
                assert.match(error.message, new RegExp('^SharePoint did not answer within ' + limit.words.replace('.', '\\.') + ' '));
                assert.deepStrictEqual(page.waits, [limit.seconds]);
            });
        });

        test('a time limit does not stop a request that is answered', async function () {
            const page = await tools.startedPage(pageCase);
            const web = await page.SPDev.request({ path: '/_api/web', timeoutSeconds: 1 });
            assert.strictEqual(web.Title, 'Example Site');
            // A timer of the made-up page ends only when the event loop gets a turn. After two
            // turns, a timer that the library did not clear has ended and is in page.waits.
            await new Promise(function (resolve) { setImmediate(resolve); });
            await new Promise(function (resolve) { setImmediate(resolve); });
            assert.deepStrictEqual(page.waits, []);
        });

        test('a very long time limit is held to the longest time a browser timer holds', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.setNeverAnswers(true);
            const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web', timeoutSeconds: 10000000000 }));
            assert.strictEqual(error.kind, 'time-limit');
            assert.deepStrictEqual(page.waits, [TIMER_MAX_SECONDS]);
        });

        test('the time limit applies to start, to the signed-in person, and to a read of every page', async function () {
            const page = tools.loadPage(pageCase);
            page.standIn.setNeverAnswers(true);
            assert.strictEqual((await tools.failureOf(page.SPDev.start({ timeoutSeconds: 4 }))).kind, 'time-limit');
            page.standIn.setNeverAnswers(false);
            await page.SPDev.start();
            page.standIn.setNeverAnswers(true);
            assert.strictEqual((await tools.failureOf(page.SPDev.people.me({ timeoutSeconds: 5 }))).kind, 'time-limit');
            assert.strictEqual((await tools.failureOf(page.SPDev.readAll({ path: '/_api/web/lists?$top=5', timeoutSeconds: 6 }))).kind, 'time-limit');
            assert.strictEqual((await tools.failureOf(page.SPDev.permissions.read({ timeoutSeconds: 7 }))).kind, 'time-limit');
            assert.deepStrictEqual(page.waits, [4, 5, 6, 7]);
        });
    });

    describe('Saving rows, ' + pageCase.name, function () {
        test('MERGE, PUT, and DELETE go out as POST with X-HTTP-Method and the row version in If-Match', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const lastCall = function () { return page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1]; };

            const read = await page.SPDev.send({ path: members.row(1, '$select=Id,Title,Status') });
            const merged = await page.SPDev.send({ method: 'MERGE', path: members.row(1), version: read.version, body: { Status: 'Done' } });
            assert.strictEqual(merged.status, 204);
            assert.strictEqual(merged.data, null);
            assert.strictEqual(merged.version, versionText(1, 2));
            assert.strictEqual(lastCall().method, 'POST');
            assert.strictEqual(lastCall().headers['X-HTTP-Method'], 'MERGE');
            assert.strictEqual(lastCall().headers['If-Match'], versionText(1, 1));
            assert.match(lastCall().headers['X-RequestDigest'], /^0x/);
            // MERGE changes only the columns in the body.
            assert.deepStrictEqual(members.list.rows[0].values, { Title: 'Pat Example', Status: 'Done' });

            const replaced = await page.SPDev.send({ method: 'PUT', path: members.row(1), version: merged.version, body: { Status: 'Closed' } });
            assert.strictEqual(lastCall().method, 'POST');
            assert.strictEqual(lastCall().headers['X-HTTP-Method'], 'PUT');
            assert.strictEqual(lastCall().headers['If-Match'], versionText(1, 2));
            assert.strictEqual(replaced.version, versionText(1, 3));

            const deleted = await page.SPDev.send({ method: 'DELETE', path: members.row(1), version: replaced.version });
            assert.strictEqual(deleted.data, null);
            assert.strictEqual(lastCall().method, 'POST');
            assert.strictEqual(lastCall().headers['X-HTTP-Method'], 'DELETE');
            assert.strictEqual(lastCall().headers['If-Match'], versionText(1, 3));
            assert.strictEqual(members.list.rows.length, 0);
        });

        // A DELETE removes the row for good, as Microsoft Learn's page on data deletion says and
        // as a test site did. Another page of Microsoft Learn says the row goes to the recycle
        // bin, so the check runs both ways.
        [true, false].forEach(function (deleteRecycles) {
            test('a DELETE removes the row and gives no data, ' + (deleteRecycles ? 'when the row goes to' : 'when nothing goes to') + ' the recycle bin', async function () {
                const page = await tools.startedPage(pageCase, { standIn: createStandIn({ deleteRecycles: deleteRecycles }) });
                const members = membersOf(page);
                const deleted = await page.SPDev.send({ method: 'DELETE', path: members.row(1), version: versionText(1, 1) });
                assert.strictEqual(deleted.status, 200);
                assert.strictEqual(deleted.data, null);
                assert.strictEqual(members.list.rows.length, 0);
                assert.strictEqual(page.standIn.recycleBin.length, deleteRecycles ? 1 : 0);
                // The row is gone either way, so a read of it is not-found.
                assert.strictEqual((await tools.failureOf(page.SPDev.request({ path: members.row(1) }))).kind, 'not-found');
            });
        });

        test('a MERGE or a PUT that is answered with no row version gives a version of null', async function () {
            const page = await tools.startedPage(pageCase, { standIn: createStandIn({ saveGivesVersion: false }) });
            const members = membersOf(page);
            const read = await page.SPDev.send({ path: members.row(1, '$select=Id') });
            assert.strictEqual(read.version, versionText(1, 1));
            const merged = await page.SPDev.send({ method: 'MERGE', path: members.row(1), version: read.version, body: { Status: 'Done' } });
            assert.strictEqual(merged.status, 204);
            // The version that was sent in If-Match is not the version of the saved row.
            assert.strictEqual(merged.version, null);
            assert.strictEqual(merged.data, null);
            const replaced = await page.SPDev.send({ method: 'PUT', path: members.row(1), overwrite: true, body: { Status: 'Closed' } });
            assert.strictEqual(replaced.version, null);
            assert.deepStrictEqual(members.list.rows[0], { Id: 1, version: 3, values: { Title: 'Pat Example', Status: 'Closed' } });
        });

        test('a save with no type named, when SharePoint refuses it, is an error of the kind failed and changes nothing', async function () {
            const page = await tools.startedPage(pageCase, { standIn: createStandIn({ saveNeedsType: true }) });
            const members = membersOf(page);
            const rowBefore = tools.plain(members.list.rows[0]);
            const saves = [
                { method: 'POST', path: members.items, body: { Title: 'Sam Sample' } },
                { method: 'MERGE', path: members.row(1), version: versionText(1, 1), body: { Status: 'Done' } },
                { method: 'PUT', path: members.row(1), overwrite: true, body: { Status: 'Done' } }
            ];
            for (const save of saves) {
                const sentBefore = page.standIn.fetchCalls.length;
                const error = await tools.failureOf(page.SPDev.send(save));
                assert.strictEqual(error.kind, 'failed');
                assert.strictEqual(error.status, 400);
                assert.strictEqual(error.message, 'SharePoint could not do what was asked (HTTP 400). ' +
                    'Try again. If this message shows again, contact your administrator.');
                // The save was sent one time.
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
            }
            assert.deepStrictEqual(members.list.rows, [rowBefore]);

            // The same save with the type named is accepted.
            const added = await page.SPDev.send({
                method: 'POST', path: members.items, body: { __metadata: { type: members.list.rowType }, Title: 'Sam Sample' }
            });
            assert.strictEqual(added.status, 201);
            assert.strictEqual(members.list.rows.length, 2);
        });

        ['MERGE', 'PUT', 'DELETE'].forEach(function (method) {
            test(method + ' with no row version and no overwrite is not sent', async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                const sentBefore = page.standIn.fetchCalls.length;
                const refusedOptions = [
                    {},
                    { version: '*' },
                    { version: ' *' },
                    { version: '* ' },
                    { version: '   ' },
                    { version: '*', overwrite: true },
                    { version: '' },
                    { version: 1 },
                    { version: versionText(1, 1) + '\nX-Other: 1' },
                    { overwrite: 'yes' },
                    { overwrite: false },
                    { version: null }
                ];
                for (const more of refusedOptions) {
                    const options = Object.assign({ method: method, path: members.row(1), body: { Status: 'Done' } }, more);
                    if (method === 'DELETE') { delete options.body; }
                    const error = await tools.failureOf(page.SPDev.request(options));
                    assertNotSent(error);
                    assert.match(error.message, /a change needs the row version that was read, or overwrite: true to replace the row\./);
                }
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
                assert.deepStrictEqual(members.list.rows[0], { Id: 1, version: 1, values: { Title: 'Pat Example', Status: 'New' } });
            });
        });

        test('overwrite: true sends If-Match: * and replaces the row whatever its version is', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            members.list.rows[0].version = 8;
            await page.SPDev.request({ method: 'MERGE', path: members.row(1), overwrite: true, body: { Status: 'Done' } });
            const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
            assert.strictEqual(call.headers['X-HTTP-Method'], 'MERGE');
            assert.strictEqual(call.headers['If-Match'], '*');
            assert.strictEqual(members.list.rows[0].values.Status, 'Done');
            assert.strictEqual(members.list.rows[0].version, 9);
        });

        test('a save with an old row version fails with the kind changed and HTTP 412, and the row is unchanged', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const read = await page.SPDev.send({ path: members.row(1, '$select=Id,Title,Status') });
            // Someone else saves the row after it was read.
            await page.SPDev.request({ method: 'MERGE', path: members.row(1), version: read.version, body: { Status: 'Saved by someone else' } });
            const rowBefore = tools.plain(members.list.rows[0]);
            const sentBefore = page.standIn.fetchCalls.length;

            const error = await tools.failureOf(page.SPDev.request({
                method: 'MERGE', path: members.row(1), version: read.version, body: { Status: 'Mine', Title: 'Changed' }
            }));
            assert.strictEqual(error.kind, 'changed');
            assert.strictEqual(error.status, 412);
            assert.strictEqual(error.message, 'Someone else changed this row first (HTTP 412). ' +
                'Nothing was saved. Read the row again, then decide what to save.');
            assert.deepStrictEqual(members.list.rows[0], rowBefore);
            assert.deepStrictEqual(rowBefore, { Id: 1, version: 2, values: { Title: 'Pat Example', Status: 'Saved by someone else' } });
            // The library does not answer HTTP 412 by sending the request again.
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore + 1);
        });

        test('a POST with a row version sends it in If-Match, and a POST with none sends no If-Match', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const lastCall = function () { return page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1]; };
            const recyclePath = page.SPDev.listPath({ list: '/Lists/Members', rest: '/items(1)/recycle()' });

            await page.SPDev.send({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } });
            assert.strictEqual(lastCall().headers['If-Match'], undefined);
            assert.strictEqual(lastCall().headers['X-HTTP-Method'], undefined);

            // overwrite is for MERGE, PUT, and DELETE only. On a POST it adds no If-Match: *.
            await page.SPDev.send({ method: 'POST', path: members.items, overwrite: true, body: { Title: 'Lee Example' } });
            assert.strictEqual(lastCall().headers['If-Match'], undefined);

            const recycled = await page.SPDev.send({ method: 'POST', path: recyclePath, version: versionText(1, 1) });
            assert.strictEqual(recycled.status, 200);
            assert.strictEqual(lastCall().method, 'POST');
            assert.strictEqual(lastCall().headers['If-Match'], versionText(1, 1));
            assert.strictEqual(lastCall().headers['X-HTTP-Method'], undefined);
            assert.match(lastCall().headers['X-RequestDigest'], /^0x/);
            assert.deepStrictEqual(page.standIn.recycleBin, [{ list: '/Lists/Members', Id: 1, Title: 'Pat Example' }]);
        });

        test('a POST to recycle() with an old row version fails with the kind changed when SharePoint checks it', async function () {
            // SharePoint ignored the version on recycle() on a test site. This check uses the
            // other answer, to show that the library reports HTTP 412 there as for any change.
            const page = await tools.startedPage(pageCase, { standIn: createStandIn({ recycleChecksVersion: true }) });
            const members = membersOf(page);
            members.list.rows[0].version = 2;
            const recyclePath = page.SPDev.listPath({ list: '/Lists/Members', rest: '/items(1)/recycle()' });
            const error = await tools.failureOf(page.SPDev.send({ method: 'POST', path: recyclePath, version: versionText(1, 1) }));
            assert.strictEqual(error.kind, 'changed');
            assert.strictEqual(error.status, 412);
            assert.strictEqual(members.list.rows.length, 1);
            assert.deepStrictEqual(page.standIn.recycleBin, []);
        });

        test('a POST with a row version that is *, empty, null, not text, or has a line break is not sent', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const recyclePath = page.SPDev.listPath({ list: '/Lists/Members', rest: '/items(1)/recycle()' });
            const sentBefore = page.standIn.fetchCalls.length;
            const refusedOptions = [
                { version: '*' },
                { version: ' *' },
                { version: '' },
                { version: '   ' },
                { version: 1 },
                { version: versionText(1, 1) + '\nX-Other: 1' },
                // send gives a version of null for an answer with none. Passed on to a POST, it
                // must not turn into a request with no version check.
                { version: null },
                { version: null, overwrite: true }
            ];
            for (const more of refusedOptions) {
                const error = await tools.failureOf(page.SPDev.send(Object.assign({ method: 'POST', path: recyclePath }, more)));
                assertNotSent(error);
                assert.match(error.message, /its row version must be the text of the version that was read, not empty, not \*, and with no line break\./);
            }
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            assert.strictEqual(members.list.rows.length, 1);
        });

        test('a DELETE with an old row version fails with the kind changed, and the row stays', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            members.list.rows[0].version = 2;
            const error = await tools.failureOf(page.SPDev.request({ method: 'DELETE', path: members.row(1), version: versionText(1, 1) }));
            assert.strictEqual(error.kind, 'changed');
            assert.strictEqual(error.status, 412);
            assert.strictEqual(members.list.rows.length, 1);
            assert.deepStrictEqual(page.standIn.recycleBin, []);
        });

        test('a body that names a type goes out in the verbose form, and any other body in the small form', async function () {
            const page = await tools.startedPage(pageCase);
            const members = membersOf(page);
            const contentTypeOfLastCall = function () {
                return page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1].headers['Content-Type'];
            };

            await page.SPDev.request({ method: 'POST', path: members.items, body: { __metadata: { type: members.list.rowType }, Title: 'Sam Sample' } });
            assert.strictEqual(contentTypeOfLastCall(), JSON_VERBOSE);
            assert.strictEqual(members.list.rows[1].values.Title, 'Sam Sample');

            await page.SPDev.request({ method: 'POST', path: members.items, body: { Title: 'Lee Example' } });
            assert.strictEqual(contentTypeOfLastCall(), JSON_PLAIN);
            assert.strictEqual(members.list.rows[2].values.Title, 'Lee Example');

            // The stand-in has no such address, so these three fail. The header is what is checked.
            const elsewhere = '/_api/web/somewhere';
            await tools.failureOf(page.SPDev.request({ method: 'POST', path: elsewhere, body: { queryParams: { __metadata: { type: 'SP.Example' }, Text: 'x' } } }));
            assert.strictEqual(contentTypeOfLastCall(), JSON_VERBOSE);
            await tools.failureOf(page.SPDev.request({ method: 'POST', path: elsewhere, body: { rows: [{ Title: 'x' }, { __metadata: { type: 'SP.Example' } }] } }));
            assert.strictEqual(contentTypeOfLastCall(), JSON_VERBOSE);
            // The word as a value names no type.
            await tools.failureOf(page.SPDev.request({ method: 'POST', path: elsewhere, body: { Title: '__metadata', More: { Text: '"__metadata"' } } }));
            assert.strictEqual(contentTypeOfLastCall(), JSON_PLAIN);
        });

        test('a POST with no body has no content type', async function () {
            const page = await tools.startedPage(pageCase);
            await tools.failureOf(page.SPDev.request({ method: 'POST', path: '/_api/web/somewhere' }));
            const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
            assert.strictEqual(call.method, 'POST');
            assert.strictEqual(call.headers['Content-Type'], undefined);
        });
    });

    describe('Errors, ' + pageCase.name, function () {
        test('the message of an error holds no account, and the detail says "the account" in its place', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.failNext(403, TEXT_WITH_ACCOUNTS);
            const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
            assert.strictEqual(error.kind, 'refused');
            assert.strictEqual(error.status, 403);
            assert.strictEqual(error.message, 'SharePoint did not allow the request (HTTP 403). ' +
                'You may not have permission for it. Ask a site owner to check.');
            assert.strictEqual(error.detail, 'Access denied for the account and the account');
            assert.strictEqual(error.code, '-1, Microsoft.SharePoint.SPException');
            assertNothingPersonal(error.message);
            assertNothingPersonal(error.detail);
            assertNothingPersonal(error.code);
            assertNothingPersonal(String(error));
            // The stack also has the names of files, so only the account itself is looked for in it.
            assert.strictEqual(String(error.stack).indexOf('pat@example.org'), -1);
            assert.strictEqual(String(error.stack).indexOf('membership'), -1);
        });

        // The whole message for each status: what happened, the status, and what to do next.
        const FAILED_NEXT_STEP = 'Try again. If this message shows again, contact your administrator.';
        [
            { status: 400, kind: 'failed', message: 'SharePoint could not do what was asked (HTTP 400). ' + FAILED_NEXT_STEP },
            { status: 401, kind: 'signed-out', message: 'SharePoint did not accept your sign-in (HTTP 401). ' +
                'Sign in to SharePoint again, then reload this page.' },
            { status: 403, kind: 'refused', message: 'SharePoint did not allow the request (HTTP 403). ' +
                'You may not have permission for it. Ask a site owner to check.' },
            { status: 404, kind: 'not-found', message: 'SharePoint did not find what was asked for (HTTP 404). ' +
                'It may have been moved or deleted. Reload this page, then try again. If this message shows ' +
                'again, contact your administrator.' },
            { status: 409, kind: 'failed', message: 'SharePoint could not do what was asked (HTTP 409). ' + FAILED_NEXT_STEP },
            { status: 412, kind: 'changed', message: 'Someone else changed this row first (HTTP 412). ' +
                'Nothing was saved. Read the row again, then decide what to save.' },
            { status: 500, kind: 'failed', message: 'SharePoint could not do what was asked (HTTP 500). ' + FAILED_NEXT_STEP }
        ].forEach(function (failure) {
            test('HTTP ' + failure.status + ' is an error of the kind ' + failure.kind + ', with the status and no account in its message', async function () {
                const page = await tools.startedPage(pageCase);
                const members = membersOf(page);
                const calls = [
                    function () { return page.SPDev.request({ path: '/_api/web' }); },
                    function () { return page.SPDev.request({ method: 'POST', path: members.items, body: { Title: 'Sam Sample' } }); },
                    function () { return page.SPDev.readAll({ path: members.items + '&$top=5' }); },
                    function () { return page.SPDev.people.me(); },
                    function () { return page.SPDev.permissions.read(); },
                    function () { return page.SPDev.findSite({ address: SUBSITE_URL }); }
                ];
                for (const call of calls) {
                    page.standIn.failNext(failure.status, TEXT_WITH_ACCOUNTS);
                    const error = await tools.failureOf(call);
                    assert.strictEqual(error.kind, failure.kind);
                    assert.strictEqual(error.status, failure.status);
                    // The message has the status and no text of SharePoint's own.
                    assert.strictEqual(error.message, failure.message);
                    assertNothingPersonal(error.message);
                    assertNothingPersonal(error.detail);
                    assert.match(error.detail, /the account/);
                }
                assert.strictEqual(members.list.rows.length, 1);
            });
        });

        test('the detail of an error is at most 500 characters, and a cut never leaves part of an account', async function () {
            const page = await tools.startedPage(pageCase);
            const longTexts = [
                'Access denied. '.repeat(200) + TEXT_WITH_ACCOUNTS,
                'x'.repeat(DETAIL_MAX_LENGTH - 8) + ' pat@example.org ' + 'y'.repeat(300),
                ('pat@example.org ').repeat(100),
                'z'.repeat(5000)
            ];
            for (const text of longTexts) {
                page.standIn.failNext(403, text);
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                assert.ok(error.detail.length <= DETAIL_MAX_LENGTH, 'The detail has ' + error.detail.length + ' characters.');
                assert.ok(error.detail.length > 0);
                assertNothingPersonal(error.detail);
                assertNothingPersonal(error.message);
                assert.ok(error.message.length < 200);
            }
        });

        test('an account in SharePoint\'s own code for an error is removed too', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.failNext(403, 'Access denied.', 'Denied for i:0#.f|membership|pat@example.org');
            const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
            assert.strictEqual(error.code, 'Denied for the account');
            assertNothingPersonal(error.code);
        });

        ACCOUNT_FORMS.forEach(function (form) {
            test('the detail and the code of an error hold no account written as ' + form.name, async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.failNext(403, form.text, form.text);
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                assert.strictEqual(error.detail, form.cleaned);
                assert.strictEqual(error.code, form.cleaned);
                form.gone.forEach(function (part) {
                    [error.detail, error.code, error.message, String(error)].forEach(function (text) {
                        assert.strictEqual(text.toLowerCase().indexOf(part.toLowerCase()), -1, 'The text holds "' + part + '".');
                    });
                });
            });
        });

        test('the detail is at most 500 characters after an account in any form is replaced', async function () {
            const page = await tools.startedPage(pageCase);
            const longTexts = [
                'x'.repeat(DETAIL_MAX_LENGTH - 20) + ' /personal/pat_example_org/Documents/Notes.docx ' + 'y'.repeat(300),
                ('contoso\\pat.example ').repeat(100),
                ('/personal/pat_example_org/a ').repeat(100),
                ('accountname=pat%40example.org ').repeat(100),
                'z'.repeat(498) + ' contoso\\pat.example'
            ];
            for (const text of longTexts) {
                page.standIn.failNext(403, text, text);
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                [error.detail, error.code].forEach(function (cleaned) {
                    assert.ok(cleaned.length <= DETAIL_MAX_LENGTH, 'The text has ' + cleaned.length + ' characters.');
                    assert.ok(cleaned.length > 0);
                    ['pat_example_org', 'pat.example', 'pat%40', 'example.org', 'contoso\\'].forEach(function (part) {
                        assert.strictEqual(cleaned.indexOf(part), -1, 'The text holds "' + part + '".');
                    });
                });
            }
        });

        test('the detail keeps a display name and a value from a row, which the library cannot tell from other words', async function () {
            const page = await tools.startedPage(pageCase);
            // A screen may show these texts only to the signed-in person, and never stores them.
            const texts = [
                'The file is checked out for editing by Pat Example.',
                'The expression "LastName eq \'Example\' and FirstName eq \'Pat" is not valid.'
            ];
            for (const text of texts) {
                page.standIn.failNext(403, text);
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                assert.strictEqual(error.detail, text);
                // The message still has no text of SharePoint's own.
                assert.strictEqual(error.message.indexOf('Pat'), -1);
                assert.strictEqual(error.message.indexOf('Example'), -1);
            }
            // The name next to an account stays, and the account does not.
            page.standIn.failNext(403, 'Access denied for Pat Example <pat@example.org>.');
            assert.strictEqual((await tools.failureOf(page.SPDev.request({ path: '/_api/web' }))).detail, 'Access denied for Pat Example the account');
        });

        test('an error answer whose body is not JSON still gives the status', async function () {
            const standIn = createStandIn();
            let answer = null;
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) { return answer || sendOn(); })
            });
            const bodies = [
                '<!DOCTYPE html><html lang="en"><head><title>Error</title></head><body><p>Something went wrong for pat@example.org</p></body></html>',
                'Something went wrong for pat@example.org',
                '',
                '{"odata.error":',
                '"text"',
                '[1, 2]',
                'null'
            ];
            for (const body of bodies) {
                answer = tools.answerOf(500, body);
                const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
                assert.strictEqual(error.kind, 'failed');
                assert.strictEqual(error.status, 500);
                assert.strictEqual(error.message, 'SharePoint could not do what was asked (HTTP 500). ' +
                    'Try again. If this message shows again, contact your administrator.');
                assert.strictEqual(error.detail, '');
                assert.strictEqual(error.code, '');
            }
        });

        test('an error in the form that addresses under /_api/v2.1/ use gives its text as the detail', async function () {
            const standIn = createStandIn();
            let answer = null;
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) { return answer || sendOn(); })
            });
            answer = tools.answerOf(400, { error: { code: 'invalidRequest', message: 'No access for pat@example.org here' } });
            const error = await tools.failureOf(page.SPDev.request({ path: '/_api/v2.1/termStore' }));
            assert.strictEqual(error.kind, 'failed');
            assert.strictEqual(error.status, 400);
            assert.strictEqual(error.code, 'invalidRequest');
            assert.strictEqual(error.detail, 'No access for the account here');
            assertNothingPersonal(error.message);
        });

        test('an answer that says it worked and is not JSON is an error, and never empty data', async function () {
            const standIn = createStandIn();
            let answer = null;
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) { return answer || sendOn(); })
            });
            answer = tools.answerOf(200, '<!DOCTYPE html><html lang="en"><head><title>Page</title></head><body></body></html>');
            const error = await tools.failureOf(page.SPDev.request({ path: '/_api/web' }));
            assert.strictEqual(error.kind, 'not-data');
            assert.strictEqual(error.status, 200);
        });
    });
});
