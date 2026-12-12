/*
This file is part of TrackMaster
src/spdev/tests/site.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Checks of the site part of spdev.js, the shared SharePoint library: where the first
         guess of the site address comes from, what SharePoint has to confirm, how often start
         asks, and what a page gets when it loads the library twice.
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
const { createStandIn, ORIGIN, SITE_PATH, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = require('./sharepoint-stand-in');
const { loadLibrary, libraryVersion } = require('./load-library');
const tools = require('./check-tools');

// ### Load Configuration ###

// An address on a host that is not the page's host.
const OTHER_HOST_SITE = 'https://other.example.org/sites/example-site';
// A page that is in none of the folders that SharePoint gives every site.
const PAGE_IN_NO_KNOWN_FOLDER = SITE_URL + '/custom/app.aspx';

// Counts the requests for contextinfo that the stand-in answered for one site.
function contextInfoCount(standIn, sitePath) {
    return standIn.requests.filter(function (request) {
        return request.path.toLowerCase() === (sitePath + '/_api/contextinfo').toLowerCase();
    }).length;
}

// ### Where the First Guess Comes From ###

describe('The first guess of the site address', function () {
    test('comes from the page object when the page has one', async function () {
        const page = loadLibrary({
            pageObject: { webAbsoluteUrl: SITE_URL },
            pageAddress: PAGE_IN_NO_KNOWN_FOLDER,
            scriptAddress: ''
        });
        const found = await page.SPDev.start();
        assert.deepStrictEqual(tools.plain(found), {
            address: SITE_URL, path: SITE_PATH, collection: SITE_URL, foundFrom: 'page object'
        });
    });

    test('comes from the page object before the page address', async function () {
        const page = loadLibrary({
            pageObject: { webAbsoluteUrl: SUBSITE_URL },
            pageAddress: SITE_URL + '/SitePages/app.aspx'
        });
        const found = await page.SPDev.start();
        assert.strictEqual(found.address, SUBSITE_URL);
        assert.strictEqual(found.foundFrom, 'page object');
    });

    test('comes from the page address when the page has no object', async function () {
        const page = loadLibrary({ pageAddress: SITE_URL + '/SitePages/app.aspx', scriptAddress: '' });
        const found = await page.SPDev.start();
        assert.deepStrictEqual(tools.plain(found), {
            address: SITE_URL, path: SITE_PATH, collection: SITE_URL, foundFrom: 'page address'
        });
    });

    ['/SitePages/app.aspx', '/Pages/app.aspx', '/Lists/Members/AllItems.aspx', '/_layouts/15/viewlsts.aspx',
        '/sitepages/app.aspx'].forEach(function (pagePath) {
        test('comes from a page address that ends in ' + pagePath, async function () {
            const page = loadLibrary({ pageAddress: SITE_URL + pagePath, scriptAddress: '' });
            const found = await page.SPDev.start();
            assert.strictEqual(found.address, SITE_URL);
            assert.strictEqual(found.foundFrom, 'page address');
        });
    });

    test('comes from the page address when the page object has no site address', async function () {
        const page = loadLibrary({ pageObject: { userId: 999 }, scriptAddress: '' });
        const found = await page.SPDev.start();
        assert.strictEqual(found.address, SITE_URL);
        assert.strictEqual(found.foundFrom, 'page address');
    });

    test('comes from the script address when the page gives nothing else', async function () {
        const page = loadLibrary({
            pageAddress: PAGE_IN_NO_KNOWN_FOLDER,
            // The web part adds ?pnp= and a number to the address of the script.
            scriptAddress: SITE_URL + '/SiteAssets/scripts/spdev.js?pnp=123'
        });
        const found = await page.SPDev.start();
        assert.deepStrictEqual(tools.plain(found), {
            address: SITE_URL, path: SITE_PATH, collection: SITE_URL, foundFrom: 'script address'
        });
    });

    test('from the script address is the subsite when the script is in the subsite', async function () {
        const page = loadLibrary({
            pageAddress: SUBSITE_URL + '/custom/app.aspx',
            scriptAddress: SUBSITE_URL + '/SiteAssets/scripts/spdev.js'
        });
        const found = await page.SPDev.start();
        assert.strictEqual(found.address, SUBSITE_URL);
        assert.strictEqual(found.collection, SITE_URL);
        assert.strictEqual(found.foundFrom, 'script address');
    });

    test('has no slash at the end when the page object has one', async function () {
        const page = loadLibrary({ pageObject: { webAbsoluteUrl: SITE_URL + '/' } });
        const found = await page.SPDev.start();
        assert.strictEqual(found.address, SITE_URL);
        assert.strictEqual(found.path, SITE_PATH);
    });
});

// ### An Address That Is Refused, and No Address ###

describe('A first guess that cannot be used', function () {
    [
        { name: 'on another host', address: OTHER_HOST_SITE },
        { name: 'on the same host without https', address: 'http://contoso.sharepoint.com/sites/example-site' },
        { name: 'with a question mark in it', address: SITE_URL + '?web=1' },
        { name: 'with a # in it', address: SITE_URL + '#top' },
        { name: 'with a space in it', address: SITE_URL + '/team a' },
        { name: 'with an account in it', address: 'https://pat@contoso.sharepoint.com/sites/example-site' },
        { name: 'with a % that starts no code', address: SITE_URL + '/100%' }
    ].forEach(function (refused) {
        test('a page object whose address is ' + refused.name + ' is refused, and nothing is sent', async function () {
            const page = loadLibrary({ pageObject: { webAbsoluteUrl: refused.address } });
            const error = await tools.failureOf(page.SPDev.start());
            assert.strictEqual(error.kind, 'not-sent');
            assert.strictEqual(error.status, 0);
            assert.strictEqual(page.standIn.fetchCalls.length, 0);
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.site(); }).kind, 'not-sent');
        });
    });

    test('no address to start from is an error that says what to do, and nothing is sent', async function () {
        const page = loadLibrary({ pageAddress: PAGE_IN_NO_KNOWN_FOLDER, scriptAddress: '' });
        const error = await tools.failureOf(page.SPDev.start());
        assert.strictEqual(error.kind, 'not-data');
        assert.strictEqual(error.status, 0);
        assert.match(error.message, /could not be found/);
        assert.match(error.message, /Open the app from its page on the SharePoint site\./);
        assert.strictEqual(page.standIn.fetchCalls.length, 0);
    });

    test('a script address on another host is not used', async function () {
        const page = loadLibrary({
            pageAddress: PAGE_IN_NO_KNOWN_FOLDER,
            scriptAddress: 'https://other.example.org/SiteAssets/scripts/spdev.js'
        });
        const error = await tools.failureOf(page.SPDev.start());
        assert.strictEqual(error.kind, 'not-data');
        assert.strictEqual(page.standIn.fetchCalls.length, 0);
    });

    test('a script address outside SiteAssets is not used', async function () {
        const page = loadLibrary({
            pageAddress: PAGE_IN_NO_KNOWN_FOLDER,
            scriptAddress: SITE_URL + '/Shared%20Documents/spdev.js'
        });
        const error = await tools.failureOf(page.SPDev.start());
        assert.strictEqual(error.kind, 'not-data');
        assert.strictEqual(page.standIn.fetchCalls.length, 0);
    });
});

// ### Loading the Library ###

describe('Loading the library', function () {
    test('adds one object to the page, SPDev, with the names that apps use', function () {
        const page = loadLibrary();
        assert.deepStrictEqual(Object.keys(page.window).sort(), ['SPDev', 'location']);
        assert.deepStrictEqual(Object.keys(page.SPDev).sort(), ['findSite', 'idOf', 'listPath', 'people', 'permissions',
            'quoted', 'readAll', 'request', 'send', 'site', 'start', 'version']);
        assert.deepStrictEqual(Object.keys(page.SPDev.people).sort(), ['me', 'pictureAddress', 'signInName']);
        assert.deepStrictEqual(Object.keys(page.SPDev.permissions).sort(), ['has', 'isSiteOwner', 'kinds', 'read']);
        assert.strictEqual(page.SPDev.version, libraryVersion());
        assert.match(page.SPDev.version, /^[0-9A-Za-z][0-9A-Za-z.+-]*$/);
    });

    test('sends nothing until the app calls a function', async function () {
        const page = loadLibrary();
        await tools.settle();
        assert.strictEqual(page.standIn.fetchCalls.length, 0);
    });

    tools.PAGES.forEach(function (pageCase) {
        test('running the built file a second time keeps the first SPDev object, ' + pageCase.name, async function () {
            const page = await tools.startedPage(pageCase);
            const first = page.SPDev;
            const sentBefore = page.standIn.fetchCalls.length;
            const second = page.loadAgain();
            assert.strictEqual(second, first);
            assert.strictEqual(page.window.SPDev, first);
            // The first copy still knows the site, so the app does not have to start again.
            assert.strictEqual(page.SPDev.site().address, SITE_URL);
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
        });
    });
});

// ### Checks for Both Kinds of Page ###

tools.PAGES.forEach(function (pageCase) {
    describe('The site, ' + pageCase.name, function () {
        test('start finds the site the page is on, and site gives it afterwards', async function () {
            const page = tools.loadPage(pageCase);
            const found = await page.SPDev.start();
            assert.deepStrictEqual(tools.plain(found), {
                address: SITE_URL, path: SITE_PATH, collection: SITE_URL,
                foundFrom: pageCase.hasPageObject ? 'page object' : 'page address'
            });
            assert.deepStrictEqual(tools.plain(page.SPDev.site()), tools.plain(found));
        });

        test('on a subsite the site is the subsite, and the collection is the first site', async function () {
            const page = tools.loadPage(pageCase, { siteUrl: SUBSITE_URL });
            const found = await page.SPDev.start();
            assert.deepStrictEqual(tools.plain(found), {
                address: SUBSITE_URL, path: SUBSITE_PATH, collection: SITE_URL,
                foundFrom: pageCase.hasPageObject ? 'page object' : 'page address'
            });
            // A request with no site named goes to the subsite.
            const web = await page.SPDev.request({ path: '/_api/web?$select=Title' });
            assert.strictEqual(web.Title, 'Team A');
        });

        test('start asks SharePoint once, however often it is called', async function () {
            const page = tools.loadPage(pageCase);
            const together = await Promise.all([page.SPDev.start(), page.SPDev.start(), page.SPDev.start()]);
            const later = await page.SPDev.start();
            together.concat([later]).forEach(function (found) { assert.strictEqual(found.address, SITE_URL); });
            assert.strictEqual(contextInfoCount(page.standIn, SITE_PATH), 1);
            assert.strictEqual(page.standIn.fetchCalls.length, 1);
        });

        test('the first request is a POST for contextinfo with the person\'s own access', async function () {
            const page = await tools.startedPage(pageCase);
            const call = page.standIn.fetchCalls[0];
            assert.strictEqual(call.url, SITE_URL + '/_api/contextinfo');
            assert.strictEqual(call.method, 'POST');
            assert.strictEqual(call.credentials, 'same-origin');
            assert.strictEqual(call.headers.Accept, 'application/json;odata=nometadata');
        });

        test('start can be called again after a failure', async function () {
            const page = tools.loadPage(pageCase);
            page.standIn.failNext(500, 'The server had a problem.');
            const error = await tools.failureOf(page.SPDev.start());
            assert.strictEqual(error.kind, 'failed');
            assert.strictEqual(error.status, 500);
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.site(); }).kind, 'not-sent');

            const found = await page.SPDev.start();
            assert.strictEqual(found.address, SITE_URL);
            assert.strictEqual(page.SPDev.site().address, SITE_URL);
            assert.strictEqual(contextInfoCount(page.standIn, SITE_PATH), 2);
        });

        test('site before start throws, and a request before start is not sent', async function () {
            const page = tools.loadPage(pageCase);
            const thrown = tools.thrownBy(function () { return page.SPDev.site(); });
            assert.strictEqual(thrown.kind, 'not-sent');
            assert.strictEqual(thrown.status, 0);
            assert.match(thrown.message, /Call SPDev\.start\(\) and wait for it first\./);

            const calls = [
                function () { return page.SPDev.request({ path: '/_api/web' }); },
                function () { return page.SPDev.send({ path: '/_api/web' }); },
                function () { return page.SPDev.readAll({ path: '/_api/web/lists?$top=5' }); },
                function () { return page.SPDev.people.me(); },
                function () { return page.SPDev.permissions.read(); },
                function () { return page.SPDev.permissions.isSiteOwner(); }
            ];
            for (const call of calls) {
                assert.strictEqual((await tools.failureOf(call)).kind, 'not-sent');
            }
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.listPath({ list: '/Lists/Members' }); }).kind, 'not-sent');
            assert.strictEqual(tools.thrownBy(function () {
                return page.SPDev.people.pictureAddress({ account: 'pat@example.org' });
            }).kind, 'not-sent');
            assert.strictEqual(page.standIn.fetchCalls.length, 0);
        });

        test('site throws while start has not finished', async function () {
            const page = tools.loadPage(pageCase);
            const starting = page.SPDev.start();
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.site(); }).kind, 'not-sent');
            await starting;
            assert.strictEqual(page.SPDev.site().address, SITE_URL);
        });

        test('changing what site gave does not change the next answer', async function () {
            const page = await tools.startedPage(pageCase);
            const first = page.SPDev.site();
            first.address = OTHER_HOST_SITE;
            first.path = '/changed';
            assert.strictEqual(page.SPDev.site().address, SITE_URL);
            assert.strictEqual(page.SPDev.site().path, SITE_PATH);
            const started = await page.SPDev.start();
            started.address = OTHER_HOST_SITE;
            assert.strictEqual((await page.SPDev.start()).address, SITE_URL);
        });

        test('an answer with no WebFullUrl is an error, and start works once SharePoint confirms', async function () {
            let leaveOut = true;
            const standIn = createStandIn();
            const page = tools.loadPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (!leaveOut) { return sendOn(); }
                    return tools.changedAnswer(sendOn, function (data) { delete data.WebFullUrl; });
                })
            });
            const error = await tools.failureOf(page.SPDev.start());
            assert.strictEqual(error.kind, 'not-data');
            assert.strictEqual(error.status, 200);
            assert.match(error.message, /did not confirm the address of this site/);
            assert.match(error.message, /Reload this page\./);
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.site(); }).kind, 'not-sent');

            leaveOut = false;
            assert.strictEqual((await page.SPDev.start()).address, SITE_URL);
        });

        [
            { name: 'no SiteFullUrl', change: function (data) { delete data.SiteFullUrl; } },
            { name: 'a WebFullUrl on another host', change: function (data) { data.WebFullUrl = OTHER_HOST_SITE; } },
            { name: 'a SiteFullUrl on another host', change: function (data) { data.SiteFullUrl = OTHER_HOST_SITE; } },
            { name: 'a WebFullUrl that is not text', change: function (data) { data.WebFullUrl = 5; } },
            { name: 'no request digest', change: function (data) { delete data.FormDigestValue; } }
        ].forEach(function (wrong) {
            test('an answer with ' + wrong.name + ' is an error, and the site is not kept', async function () {
                const standIn = createStandIn();
                const page = tools.loadPage(pageCase, {
                    standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                        return tools.changedAnswer(sendOn, wrong.change);
                    })
                });
                const error = await tools.failureOf(page.SPDev.start());
                assert.strictEqual(error.kind, 'not-data');
                assert.strictEqual(tools.thrownBy(function () { return page.SPDev.site(); }).kind, 'not-sent');
                // No request went to the other host.
                page.standIn.fetchCalls.forEach(function (call) { assert.strictEqual(call.url.indexOf(ORIGIN + '/'), 0); });
            });
        });

        test('an answer that is JSON and not an object is an error', async function () {
            const standIn = createStandIn();
            const page = tools.loadPage(pageCase, {
                standIn: tools.withFetch(standIn, function () { return tools.answerOf(200, '"text in place of an object"'); })
            });
            assert.strictEqual((await tools.failureOf(page.SPDev.start())).kind, 'not-data');
        });

        test('a sign-in page in place of the answer is an error that says to sign in again', async function () {
            const page = tools.loadPage(pageCase);
            page.standIn.signOut('page');
            const error = await tools.failureOf(page.SPDev.start());
            assert.strictEqual(error.kind, 'not-data');
            assert.strictEqual(error.status, 200);
            assert.match(error.message, /Sign in to SharePoint again, then reload this page\./);
            assert.strictEqual(page.standIn.fetchCalls.length, 1);
        });

        test('a sign-in that ended is an error that says to sign in again', async function () {
            const page = tools.loadPage(pageCase);
            page.standIn.signOut('401');
            const error = await tools.failureOf(page.SPDev.start());
            assert.strictEqual(error.kind, 'signed-out');
            assert.strictEqual(error.status, 401);
            assert.match(error.message, /Sign in to SharePoint again, then reload this page\./);
            assert.strictEqual(page.standIn.fetchCalls.length, 1);
        });

        test('a timeoutSeconds that is not a number above 0 is refused, and nothing is sent', async function () {
            const page = tools.loadPage(pageCase);
            for (const wrong of [0, -1, '30', NaN, Infinity]) {
                assert.strictEqual((await tools.failureOf(page.SPDev.start({ timeoutSeconds: wrong }))).kind, 'not-sent');
            }
            assert.strictEqual(page.standIn.fetchCalls.length, 0);
            assert.strictEqual((await page.SPDev.start({ timeoutSeconds: 30 })).address, SITE_URL);
        });

        test('findSite confirms another site on the same host, and keeps the page\'s own site', async function () {
            const page = await tools.startedPage(pageCase);
            const other = await page.SPDev.findSite({ address: SUBSITE_URL });
            assert.deepStrictEqual(tools.plain(other), {
                address: SUBSITE_URL, path: SUBSITE_PATH, collection: SITE_URL, foundFrom: 'caller'
            });
            assert.strictEqual(page.SPDev.site().address, SITE_URL);
        });

        test('findSite gives the nearest site for an address inside a site', async function () {
            const page = await tools.startedPage(pageCase);
            const other = await page.SPDev.findSite({ address: SUBSITE_URL + '/Lists/Members/' });
            assert.strictEqual(other.address, SUBSITE_URL);
            assert.strictEqual(other.collection, SITE_URL);
        });

        test('findSite keeps the request digest of the site it confirmed', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH });
            await page.SPDev.findSite({ address: SUBSITE_URL });
            await page.SPDev.request({
                site: SUBSITE_URL, method: 'POST', body: { Title: 'Pat Example' },
                path: page.SPDev.listPath({ site: SUBSITE_URL, list: '/Lists/Members', rest: '/items' })
            });
            assert.strictEqual(contextInfoCount(page.standIn, SUBSITE_PATH), 1);
        });

        test('findSite with no address finds the page\'s site again and asks again', async function () {
            const page = await tools.startedPage(pageCase);
            const found = await page.SPDev.findSite();
            assert.strictEqual(found.address, SITE_URL);
            assert.strictEqual(found.foundFrom, pageCase.hasPageObject ? 'page object' : 'page address');
            assert.strictEqual(contextInfoCount(page.standIn, SITE_PATH), 2);
        });

        test('findSite refuses an address that is not on this host, and sends nothing', async function () {
            const page = await tools.startedPage(pageCase);
            const sentBefore = page.standIn.fetchCalls.length;
            for (const address of [OTHER_HOST_SITE, SITE_URL + '?x=1', SITE_URL + '/team a', 'not an address', 5,
                'http://contoso.sharepoint.com/sites/example-site', '//other.example.org/sites/example-site']) {
                assert.strictEqual((await tools.failureOf(page.SPDev.findSite({ address: address }))).kind, 'not-sent');
            }
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
        });

        test('findSite for a site that SharePoint does not have is an error with the status', async function () {
            const page = await tools.startedPage(pageCase);
            // The stand-in answers with a page that is not JSON for a site it does not have.
            const error = await tools.failureOf(page.SPDev.findSite({ address: ORIGIN + '/sites/example-site-2' }));
            assert.strictEqual(error.kind, 'not-found');
            assert.strictEqual(error.status, 404);
            assert.match(error.message, /HTTP 404/);
            assert.strictEqual(error.detail, '');
        });
    });
});
