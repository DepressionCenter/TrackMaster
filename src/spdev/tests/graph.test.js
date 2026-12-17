/*
This file is part of TrackMaster
src/spdev/tests/graph.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: Checks of the Microsoft Graph part of spdev.js: getting a token in two ways, reading with
         it, refusing every address that is not a read of Microsoft Graph, the permissions on the
         token, and the signed-in person's picture.
Notes: See README file for documentation and full license information.
       Run the checks with: node --test "src/spdev/tests/*.test.js"
       They need Node.js only. Every name, address, and ID is made up.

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
const { createStandIn, GRAPH_ORIGIN, GROUP_ID } = require('./sharepoint-stand-in');
const tools = require('./check-tools');

// ### Load Configuration ###

const PAGE = tools.PAGES[1];
const OWN_CALENDAR = '/me/calendarView?startDateTime=2026-12-03T00%3A00%3A00Z&endDateTime=2026-12-17T00%3A00%3A00Z&$select=id&$top=100';
const GROUP_CALENDAR = OWN_CALENDAR.replace('/me/', '/groups/' + GROUP_ID + '/');
const MEETINGS = [{ id: 'one', start: '2026-12-04T15:00:00Z' }, { id: 'two', start: '2026-12-10T15:00:00Z' }, { id: 'later', start: '2027-01-10T15:00:00Z' }];
const TOKEN_ADDRESS = /\/_api\/SP\.OAuth\.Token\/Acquire$/;

// ### Small Functions ###

// A started page with the given answers of Microsoft Graph. The page's own way to get a token works.
function graphPage(graph, more) {
    const options = Object.assign({ pageToken: 'works', groupId: GROUP_ID, ownEvents: MEETINGS, groupEvents: MEETINGS }, graph || {});
    return tools.startedPage(PAGE, { standIn: (more || function (standIn) { return standIn; })(createStandIn({ graph: options })) });
}

function callsTo(page, pattern) { return page.standIn.fetchCalls.filter(function (call) { return pattern.test(call.url); }); }
function graphCalls(page) { return callsTo(page, /^https:\/\/graph\.microsoft\.com\//); }

// Changes the answer of Microsoft Graph, and sends every other request on.
function withGraphAnswer(change) {
    return function (standIn) {
        return tools.withFetch(standIn, function (url, init, sendOn) { return url.indexOf(GRAPH_ORIGIN) === 0 ? change(url, init, sendOn) : sendOn(); });
    };
}

// An answer of Microsoft Graph whose bytes are read with the given function.
function bytesAnswer(read) {
    return {
        status: 200, ok: true, headers: { get: function (name) { return name === 'Content-Type' ? 'image/png' : null; } },
        text: function () { return Promise.resolve(''); }, arrayBuffer: read
    };
}

// An error of this part says that it is about Microsoft Graph, and names no account. service is
// the service that the failure came from, which is Microsoft Graph unless the check names another.
function checkGraphError(error, service) {
    assert.strictEqual(error.service, service || 'Microsoft Graph');
    assert.doesNotMatch(error.message + error.detail + error.code, /@|pat/i);
    assert.match(error.message, /Microsoft Graph/);
}

// ### Reading ###

describe('Reading from Microsoft Graph', function () {
    test('read sends one GET with the token of the page, and gives the data', async function () {
        let sent = null;
        const page = await graphPage({}, withGraphAnswer(function (url, init, sendOn) { sent = { url: url, init: init }; return sendOn(); }));
        const data = tools.plain(await page.SPDev.graph.read({ path: OWN_CALENDAR }));
        assert.deepStrictEqual(data.value, [{ id: 'one' }, { id: 'two' }]);
        assert.strictEqual(sent.url, GRAPH_ORIGIN + '/v1.0' + OWN_CALENDAR);
        assert.strictEqual(sent.init.method, 'GET');
        assert.strictEqual(sent.init.credentials, 'same-origin');
        // An answer that sends the browser to another address would take the token with it.
        assert.strictEqual(sent.init.redirect, 'error');
        assert.deepStrictEqual(tools.plain(sent.init.headers), { Accept: 'application/json', Authorization: 'Bearer ' + page.standIn.graphToken() });
        assert.strictEqual(callsTo(page, TOKEN_ADDRESS).length, 0);
    });

    test('the token goes to Microsoft Graph and nowhere else', async function () {
        const page = await graphPage();
        await page.SPDev.graph.read({ path: OWN_CALENDAR });
        await page.SPDev.request({ path: '/_api/web' });
        page.standIn.fetchCalls.forEach(function (call) {
            const hasToken = JSON.stringify(call).indexOf(page.standIn.graphToken()) !== -1;
            assert.strictEqual(hasToken, call.url.indexOf(GRAPH_ORIGIN + '/') === 0, call.url);
        });
    });

    ['none', 'refused', 'silent'].forEach(function (how) {
        test('read gets the token from SharePoint when the page\'s own way ends as ' + how, async function () {
            const page = await graphPage({ pageToken: how, sharePointToken: true });
            assert.strictEqual((await page.SPDev.graph.read({ path: OWN_CALENDAR })).value.length, 2);
            assert.strictEqual(callsTo(page, TOKEN_ADDRESS).length, 1);
            // A page that never answers is given up after 20 seconds.
            assert.deepStrictEqual(page.waits, how === 'silent' ? [20] : []);
        });

        test('with no token at all, read says that Microsoft Graph is not available, when the page\'s own way ends as ' + how, async function () {
            const page = await graphPage({ pageToken: how });
            const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
            // SharePoint refused the last try, so the status and the text are SharePoint's own.
            checkGraphError(error, 'SharePoint');
            assert.strictEqual(error.kind, 'not-available');
            assert.strictEqual(error.status, 403);
            assert.match(error.detail, /^Access denied for the account/);
            assert.strictEqual(graphCalls(page).length, 0);
        });
    });

    test('with an answer of SharePoint that has no token in it, the error is about Microsoft Graph', async function () {
        const page = await graphPage({ pageToken: 'none' }, function (standIn) {
            return tools.withFetch(standIn, function (url, init, sendOn) { return TOKEN_ADDRESS.test(url) ? tools.answerOf(200, {}) : sendOn(); });
        });
        const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
        checkGraphError(error);
        assert.deepStrictEqual([error.kind, error.status, error.detail], ['not-available', 0, '']);
    });

    test('a page that never gives a token is given up after the caller\'s own time limit, when that is shorter', async function () {
        const page = await graphPage({ pageToken: 'silent', sharePointToken: true });
        await page.SPDev.graph.permissions({ timeoutSeconds: 5 });
        page.moveTime(61);
        await page.SPDev.graph.read({ path: OWN_CALENDAR, timeoutSeconds: 60 });
        assert.deepStrictEqual(page.waits, [5, 20]);
    });

    [null, '', 'two words', 'a\nb', { access_token: 'x' }].forEach(function (value) {
        test('a token from the page that is ' + JSON.stringify(value) + ' is not used', async function () {
            const standIn = createStandIn();
            standIn.pageLoader = function () {
                const provider = { getToken: function () { return Promise.resolve(value); } };
                return Promise.resolve({ context: { aadTokenProviderFactory: { getTokenProvider: function () { return Promise.resolve(provider); } } } });
            };
            const page = await tools.startedPage(PAGE, { standIn: standIn });
            assert.strictEqual((await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }))).kind, 'not-available');
            assert.strictEqual(graphCalls(page).length, 0);
        });
    });

    test('reads that start together ask for one token, and a read a minute later asks again', async function () {
        const page = await graphPage({ pageToken: 'none', sharePointToken: true });
        await Promise.all([page.SPDev.graph.read({ path: OWN_CALENDAR }), page.SPDev.graph.read({ path: GROUP_CALENDAR }), page.SPDev.graph.permissions()]);
        assert.strictEqual(callsTo(page, TOKEN_ADDRESS).length, 1);
        page.moveTime(61);
        await page.SPDev.graph.read({ path: OWN_CALENDAR });
        assert.strictEqual(callsTo(page, TOKEN_ADDRESS).length, 2);
    });

    test('a failure to get a token is not kept', async function () {
        const page = await graphPage({ pageToken: 'none' });
        await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
        page.standIn.settings.graph.sharePointToken = true;
        assert.strictEqual((await page.SPDev.graph.read({ path: OWN_CALENDAR })).value.length, 2);
    });

    [undefined, '', 'me/calendarView', '//evil.example.org/me', '/../beta/me', '/me/../../beta/me', '/me/%2e%2e/%2e%2e/beta/me', '/me%2Fmessages', '/me/messages x', '/me#x', '/me\\x',
        'https://graph.microsoft.com/v1.0/me', 7].forEach(function (wrong) {
        test('read refuses the path ' + JSON.stringify(wrong) + ' and asks for no token', async function () {
            const page = await graphPage({ pageToken: 'none', sharePointToken: true });
            const before = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.graph.read({ path: wrong }));
            assert.strictEqual(error.kind, 'not-sent');
            assert.strictEqual(page.standIn.fetchCalls.length, before);
        });
    });

    test('read with no options, and with a wrong time limit, is refused', async function () {
        const page = await graphPage();
        assert.strictEqual((await tools.failureOf(page.SPDev.graph.read())).kind, 'not-sent');
        assert.strictEqual((await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR, timeoutSeconds: 0 }))).kind, 'not-sent');
        assert.strictEqual(graphCalls(page).length, 0);
    });
});

// ### Failures ###

describe('A failure of Microsoft Graph', function () {
    test('a read that the token does not allow is refused, with no account in the error', async function () {
        const page = await graphPage({ permissions: ['User.Read'] });
        const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
        checkGraphError(error);
        assert.deepStrictEqual([error.kind, error.status, error.code], ['refused', 403, 'ErrorAccessDenied']);
        assert.match(error.detail, /^Access is denied for the account/);
    });

    [[401, 'signed-out'], [403, 'refused'], [404, 'not-found'], [400, 'failed'], [500, 'failed']].forEach(function (one) {
        test('HTTP ' + one[0] + ' is an error of the kind ' + one[1] + ', and nothing is sent again', async function () {
            let count = 0;
            const page = await graphPage({}, withGraphAnswer(function () { count += 1; return tools.answerOf(one[0], { error: { code: 'MadeUp', message: 'Made up for pat@example.org.' } }); }));
            const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
            checkGraphError(error);
            assert.deepStrictEqual([error.kind, error.status, error.code, error.detail], [one[1], one[0], 'MadeUp', 'Made up for the account']);
            assert.match(error.message, new RegExp('\\(HTTP ' + one[0] + '\\)'));
            assert.strictEqual(count, 1);
        });
    });

    test('after HTTP 401 the next read asks for a new token', async function () {
        let refuse = true;
        const page = await graphPage({ pageToken: 'none', sharePointToken: true }, withGraphAnswer(function (url, init, sendOn) { return refuse ? tools.answerOf(401, '') : sendOn(); }));
        await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
        refuse = false;
        await page.SPDev.graph.read({ path: OWN_CALENDAR });
        assert.strictEqual(callsTo(page, TOKEN_ADDRESS).length, 2);
    });

    test('a busy answer is waited for, as long as Microsoft Graph asks, and sent again', async function () {
        const page = await graphPage({ busy: 2 });
        assert.strictEqual((await page.SPDev.graph.read({ path: OWN_CALENDAR })).value.length, 2);
        assert.deepStrictEqual(page.waits, [3, 3]);
    });

    test('Microsoft Graph that stays busy is an error after five more tries', async function () {
        const page = await graphPage({ busy: 99 });
        const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
        checkGraphError(error);
        assert.deepStrictEqual([error.kind, error.status, graphCalls(page).length], ['busy', 429, 6]);

        const closed = await graphPage({}, withGraphAnswer(function () { return tools.answerOf(503, ''); }));
        const other = await tools.failureOf(closed.SPDev.graph.read({ path: OWN_CALENDAR }));
        checkGraphError(other);
        assert.deepStrictEqual([other.kind, other.status], ['busy', 503]);
    });

    test('while Microsoft Graph is busy, a request to SharePoint does not wait', async function () {
        const page = await graphPage({ busy: 1 });
        const order = [];
        const reading = page.SPDev.graph.read({ path: OWN_CALENDAR }).then(function () { order.push('Microsoft Graph'); });
        await tools.settle();
        await page.SPDev.request({ path: '/_api/web' }).then(function () { order.push('SharePoint'); });
        await reading;
        assert.deepStrictEqual(order, ['SharePoint', 'Microsoft Graph']);
    });

    test('no answer, and no answer in time, name Microsoft Graph', async function () {
        const page = await graphPage({}, withGraphAnswer(function () { return Promise.reject(new TypeError('Failed to fetch')); }));
        const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
        checkGraphError(error);
        assert.strictEqual(error.kind, 'no-answer');

        const silent = await graphPage({}, withGraphAnswer(function (url, init) {
            return new Promise(function (resolve, reject) { init.signal.addEventListener('abort', function () { reject(new Error('stopped')); }); });
        }));
        const late = await tools.failureOf(silent.SPDev.graph.read({ path: OWN_CALENDAR, timeoutSeconds: 5 }));
        checkGraphError(late);
        assert.strictEqual(late.kind, 'time-limit');
        assert.match(late.message, /within 5 seconds/);
    });

    test('an answer that is not data is an error', async function () {
        for (const body of ['<!DOCTYPE html><p>Sign in</p>', '']) {
            const page = await graphPage({}, withGraphAnswer(function () { return tools.answerOf(200, body); }));
            const error = await tools.failureOf(page.SPDev.graph.read({ path: OWN_CALENDAR }));
            checkGraphError(error);
            assert.strictEqual(error.kind, 'not-data');
        }
    });

    test('an error about SharePoint says so', async function () {
        const page = await graphPage();
        page.standIn.failNext(500, 'Made up.');
        assert.strictEqual((await tools.failureOf(page.SPDev.request({ path: '/_api/web' }))).service, 'SharePoint');
    });
});

// ### The Permissions on the Token ###

describe('The permissions on the token', function () {
    test('permissions gives their names in order, and nothing else of the token', async function () {
        const page = await graphPage({ permissions: ['User.Read', 'Calendars.Read', 'Group.Read.All'] });
        assert.deepStrictEqual(tools.plain(await page.SPDev.graph.permissions()), ['Calendars.Read', 'Group.Read.All', 'User.Read']);
        assert.strictEqual(graphCalls(page).length, 0);
    });

    test('permissions gives null for a token that cannot be read, and reads still use it', async function () {
        const page = await graphPage({ tokenCannotBeRead: true });
        assert.strictEqual(await page.SPDev.graph.permissions(), null);
        assert.strictEqual((await page.SPDev.graph.read({ path: OWN_CALENDAR })).value.length, 2);
    });

    test('permissions gives an empty list for a token with no permission, and an error with no token', async function () {
        assert.deepStrictEqual(tools.plain(await (await graphPage({ permissions: [] })).SPDev.graph.permissions()), []);
        const page = await graphPage({ pageToken: 'none' });
        assert.strictEqual((await tools.failureOf(page.SPDev.graph.permissions())).kind, 'not-available');
    });
});

// ### The Picture ###

describe('The signed-in person\'s picture', function () {
    test('picture gives it as a data address that an image can show', async function () {
        const page = await graphPage();
        const address = await page.SPDev.graph.picture();
        assert.match(address, /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);
        const bytes = Buffer.from(address.split(',')[1], 'base64');
        assert.strictEqual(bytes.subarray(1, 4).toString('latin1'), 'PNG');
        assert.strictEqual(graphCalls(page)[0].url, GRAPH_ORIGIN + '/v1.0/me/photos/64x64/$value');
    });

    test('picture gives an empty text for a person with no picture', async function () {
        assert.strictEqual(await (await graphPage({ hasPicture: false })).SPDev.graph.picture(), '');
    });

    ['text/html', 'image/svg+xml', 'image/jpeg2', ''].forEach(function (type) {
        test('picture refuses an answer of the type ' + JSON.stringify(type), async function () {
            const error = await tools.failureOf((await graphPage({ pictureType: type })).SPDev.graph.picture());
            checkGraphError(error);
            assert.strictEqual(error.kind, 'not-data');
        });
    });

    test('picture takes a type with more after it, and an error is an error', async function () {
        assert.match(await (await graphPage({ pictureType: 'Image/PNG; charset=binary' })).SPDev.graph.picture(), /^data:image\/png;base64,/);
        const error = await tools.failureOf((await graphPage({ permissions: ['Calendars.Read'] })).SPDev.graph.picture());
        assert.strictEqual(error.kind, 'refused');
        assert.match(error.detail, /^Access is denied for the account/);
    });

    test('picture refuses an answer with nothing in it', async function () {
        const page = await graphPage({}, withGraphAnswer(function () {
            return Promise.resolve(bytesAnswer(function () { return Promise.resolve(new ArrayBuffer(0)); }));
        }));
        const error = await tools.failureOf(page.SPDev.graph.picture());
        checkGraphError(error);
        assert.strictEqual(error.kind, 'not-data');
    });

    test('the time limit also covers a picture that stops before its end', { timeout: 20000 }, async function () {
        const page = await graphPage({}, withGraphAnswer(function (url, init) {
            return Promise.resolve(bytesAnswer(function () {
                return new Promise(function (resolve, reject) { init.signal.addEventListener('abort', function () { reject(new Error('stopped')); }); });
            }));
        }));
        const error = await tools.failureOf(page.SPDev.graph.picture({ timeoutSeconds: 5 }));
        checkGraphError(error);
        assert.strictEqual(error.kind, 'time-limit');
    });
});
