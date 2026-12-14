/*
This file is part of TrackMaster
src/spdev/tests/permissions.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Checks of the permissions part of spdev.js, the shared SharePoint library: reading
         what the signed-in person may do on a site or a list, testing one permission by its
         name or its number, and saying whether the person is a site owner.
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
const { createStandIn, MASKS, PERMISSION_KINDS, SITE_PATH, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = require('./sharepoint-stand-in');
const { loadLibrary } = require('./load-library');
const tools = require('./check-tools');

// ### Load Configuration ###

// The numbers Microsoft documents for each permission the library names, as PermissionKind.
const KINDS = {
    ViewListItems: 1, AddListItems: 2, EditListItems: 3, DeleteListItems: 4,
    OpenItems: 6, ViewVersions: 7, ManageLists: 12, ViewFormPages: 13, Open: 17, ViewPages: 18,
    AddAndCustomizePages: 19, ManagePermissions: 26, BrowseUserInfo: 28, ManageWeb: 31,
    UseClientIntegration: 37, UseRemoteAPIs: 38, CreateAlerts: 40, FullMask: 65
};
// The mask that only Full Control has.
const FULL_MASK = { high: 0x7FFFFFFF, low: 0xFFFFFFFF };
// The masks that the SharePoint development skill records for three permission levels, on its
// page about people and permissions, with the permissions that page lists for each.
const RECORDED_LEVELS = [
    { name: 'Read', mask: { high: 176, low: 134418529 },
      kinds: ['ViewListItems', 'OpenItems', 'ViewVersions', 'ViewFormPages', 'Open', 'ViewPages', 'BrowseUserInfo',
          'UseClientIntegration', 'UseRemoteAPIs', 'CreateAlerts'] },
    { name: 'Add Only', mask: { high: 0, low: 196611 },
      kinds: ['ViewListItems', 'AddListItems', 'Open', 'ViewPages'] },
    { name: 'Limited Access', mask: { high: 560, low: 134287360 },
      kinds: ['ViewFormPages', 'Open', 'BrowseUserInfo', 'UseClientIntegration', 'UseRemoteAPIs'] }
];

// ### Small Functions ###

// Builds the mask that has only the permissions with the given numbers. It uses whole numbers
// of any size, so it does not repeat the bit arithmetic of the library.
function maskWith(numbers) {
    let mask = 0n;
    numbers.forEach(function (number) { mask |= 1n << BigInt(number - 1); });
    return { high: Number(mask >> 32n), low: Number(mask & 0xFFFFFFFFn) };
}

// Gives the names of the permissions that the library finds in a mask, apart from FullMask.
function kindsIn(SPDev, mask) {
    return Object.keys(KINDS).filter(function (name) {
        return name !== 'FullMask' && SPDev.permissions.has(mask, name);
    }).sort();
}

// Gives the paths of the requests that the stand-in answered from a position on.
function pathsFrom(standIn, position) {
    return standIn.requests.slice(position).map(function (request) { return request.path; });
}

// Makes one kind of request fail: the stand-in answers the next request whose address matches
// a pattern with a status and a text.
function failingAt(standIn, pattern, status) {
    return tools.withFetch(standIn, function (url, init, sendOn) {
        if (pattern.test(url)) { standIn.failNext(status, 'The request failed for i:0#.f|membership|pat@example.org.'); }
        return sendOn();
    });
}

// ### Checks for Both Kinds of Page ###

tools.PAGES.forEach(function (pageCase) {
    describe('Reading permissions, ' + pageCase.name, function () {
        test('read gives the mask of the site as two numbers', async function () {
            const page = await tools.startedPage(pageCase);
            const mask = await page.SPDev.permissions.read();
            assert.strictEqual(typeof mask.high, 'number');
            assert.strictEqual(typeof mask.low, 'number');
            assert.deepStrictEqual(tools.plain(mask), { high: Number(MASKS.member.High), low: Number(MASKS.member.Low) });
            const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
            assert.strictEqual(call.url, SITE_URL + '/_api/web/effectivebasepermissions');
            assert.strictEqual(call.method, 'GET');
        });

        test('read gives the mask of a list, which can differ from the mask of the site', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/Members', { mask: MASKS.visitor });
            page.standIn.addList('/Lists/Events');
            const ofList = await page.SPDev.permissions.read({ list: '/Lists/Members' });
            assert.deepStrictEqual(tools.plain(ofList), { high: Number(MASKS.visitor.High), low: Number(MASKS.visitor.Low) });
            assert.strictEqual(page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1].url,
                SITE_URL + '/_api/web/GetList(@a)/effectivebasepermissions?@a=\'%2Fsites%2Fexample-site%2FLists%2FMembers\'');
            assert.strictEqual(page.SPDev.permissions.has(ofList, 'AddListItems'), false);
            assert.strictEqual(page.SPDev.permissions.has(ofList, 'ViewListItems'), true);

            // A list with no mask of its own has the mask of the site.
            const ofOtherList = await page.SPDev.permissions.read({ list: '/Lists/Events' });
            assert.deepStrictEqual(tools.plain(ofOtherList), tools.plain(await page.SPDev.permissions.read()));
            assert.strictEqual(page.SPDev.permissions.has(ofOtherList, 'AddListItems'), true);
        });

        test('read gives the mask on another site of the same host', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.addList('/Lists/Members', { sitePath: SUBSITE_PATH, mask: MASKS.fullControl });
            const ofSite = await page.SPDev.permissions.read({ site: SUBSITE_URL });
            assert.deepStrictEqual(tools.plain(ofSite), { high: Number(MASKS.member.High), low: Number(MASKS.member.Low) });
            const ofList = await page.SPDev.permissions.read({ site: SUBSITE_URL, list: '/Lists/Members' });
            assert.deepStrictEqual(tools.plain(ofList), FULL_MASK);
            assert.strictEqual(page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1].url,
                SUBSITE_URL + '/_api/web/GetList(@a)/effectivebasepermissions?@a=\'%2Fsites%2Fexample-site%2Fteam-a%2FLists%2FMembers\'');
        });

        test('read is asked each time, because permissions can change', async function () {
            const page = await tools.startedPage(pageCase);
            assert.strictEqual(page.SPDev.permissions.has(await page.SPDev.permissions.read(), 'ManageLists'), false);
            page.standIn.settings.siteMask = MASKS.fullControl;
            assert.strictEqual(page.SPDev.permissions.has(await page.SPDev.permissions.read(), 'ManageLists'), true);
        });

        test('a mask whose halves are numbers and not text is read too', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.settings.siteMask = { High: 176, Low: 134418529 };
            assert.deepStrictEqual(tools.plain(await page.SPDev.permissions.read()), { high: 176, low: 134418529 });
        });

        [
            { name: 'no High and no Low', mask: {} },
            { name: 'no Low', mask: { High: '176' } },
            { name: 'no High', mask: { Low: '134418529' } },
            { name: 'a High that is not a number', mask: { High: 'abc', Low: '1' } },
            { name: 'a Low that is empty', mask: { High: '0', Low: '' } },
            { name: 'a Low of null', mask: { High: '0', Low: null } },
            { name: 'a High below 0', mask: { High: -1, Low: 1 } },
            { name: 'a High with a sign as text', mask: { High: '-1', Low: '1' } },
            { name: 'a Low that is not a whole number', mask: { High: 0, Low: 1.5 } },
            { name: 'a High above 32 bits', mask: { High: '4294967296', Low: '0' } },
            { name: 'a Low in another notation', mask: { High: '0', Low: '0x10' } },
            { name: 'halves that are objects', mask: { High: { value: 1 }, Low: { value: 1 } } }
        ].forEach(function (wrong) {
            test('an answer with ' + wrong.name + ' is an error of the kind not-data, and never "no permission"', async function () {
                const page = await tools.startedPage(pageCase);
                page.standIn.addList('/Lists/Members', { mask: wrong.mask });
                page.standIn.settings.siteMask = wrong.mask;
                const calls = [
                    function () { return page.SPDev.permissions.read(); },
                    function () { return page.SPDev.permissions.read({ list: '/Lists/Members' }); },
                    function () { return page.SPDev.permissions.isSiteOwner(); }
                ];
                for (const call of calls) {
                    const error = await tools.failureOf(call);
                    assert.strictEqual(error.kind, 'not-data');
                    assert.strictEqual(error.status, 200);
                    assert.strictEqual(error.message, 'SharePoint did not say what you may do here. Reload this page, then try again.');
                }
            });
        });

        [
            { name: 'the verbose form', answer: { d: { EffectiveBasePermissions: { High: '176', Low: '134418529' } } } },
            { name: 'the mask one level down', answer: { EffectiveBasePermissions: { High: '176', Low: '134418529' } } },
            { name: 'the names in small letters', answer: { high: '176', low: '134418529' } },
            { name: 'a list', answer: ['176', '134418529'] },
            { name: 'no body', answer: '' }
        ].forEach(function (wrong) {
            test('an answer in ' + wrong.name + ' is an error of the kind not-data', async function () {
                const standIn = createStandIn();
                let answer = null;
                const page = await tools.startedPage(pageCase, {
                    standIn: tools.withFetch(standIn, function (url, init, sendOn) { return answer || sendOn(); })
                });
                answer = tools.answerOf(200, wrong.answer);
                assert.strictEqual((await tools.failureOf(page.SPDev.permissions.read())).kind, 'not-data');
            });
        });

        test('read of a list that SharePoint does not have is an error of the kind not-found', async function () {
            const page = await tools.startedPage(pageCase);
            const error = await tools.failureOf(page.SPDev.permissions.read({ list: '/Lists/Members' }));
            assert.strictEqual(error.kind, 'not-found');
            assert.strictEqual(error.status, 404);
        });

        test('read that SharePoint refuses is an error of the kind refused, and never "no permission"', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.failNext(403, 'Access denied.');
            const error = await tools.failureOf(page.SPDev.permissions.read());
            assert.strictEqual(error.kind, 'refused');
            assert.strictEqual(error.status, 403);
        });

        [
            { name: 'a list address in the wrong form', options: { list: 'Lists/Members' } },
            { name: 'an empty list address', options: { list: '' } },
            { name: 'a list address with ..', options: { list: '/Lists/../../_catalogs/users' } },
            { name: 'a site on another host', options: { site: 'https://other.example.org/sites/example-site' } }
        ].forEach(function (wrong) {
            test('read with ' + wrong.name + ' is not sent', async function () {
                const page = await tools.startedPage(pageCase);
                const sentBefore = page.standIn.fetchCalls.length;
                assert.strictEqual((await tools.failureOf(page.SPDev.permissions.read(wrong.options))).kind, 'not-sent');
                assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
            });
        });

        test('the masks of the stand-in give the permissions of an owner, a member, and a visitor', async function () {
            const page = await tools.startedPage(pageCase);
            const has = page.SPDev.permissions.has;

            const member = await page.SPDev.permissions.read();
            assert.strictEqual(has(member, 'AddListItems'), true);
            assert.strictEqual(has(member, 'ManageLists'), false);
            assert.strictEqual(has(member, 'FullMask'), false);

            page.standIn.settings.siteMask = MASKS.visitor;
            const visitor = await page.SPDev.permissions.read();
            assert.strictEqual(has(visitor, 'ViewListItems'), true);
            assert.strictEqual(has(visitor, 'AddListItems'), false);
            assert.strictEqual(has(visitor, 'UseRemoteAPIs'), true);

            page.standIn.settings.siteMask = MASKS.fullControl;
            const owner = await page.SPDev.permissions.read();
            assert.deepStrictEqual(tools.plain(owner), FULL_MASK);
            Object.keys(KINDS).forEach(function (name) { assert.strictEqual(has(owner, name), true, name); });
        });
    });

    describe('Site owners, ' + pageCase.name, function () {
        test('a site collection administrator is a site owner, with no further request', async function () {
            const standIn = createStandIn({ person: { IsSiteAdmin: true }, siteMask: MASKS.visitor, owners: [] });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            const position = standIn.requests.length;
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), true);
            assert.deepStrictEqual(pathsFrom(standIn, position), [SITE_PATH + '/_api/web/currentuser']);
        });

        [MASKS.fullControl, MASKS.fullControlWithoutScripts].forEach(function (mask) {
            test('a person with Full Control is a site owner, and the owners group is not read, with mask ' + mask.High + ' and ' + mask.Low, async function () {
                const standIn = createStandIn({ siteMask: mask, owners: [] });
                const page = await tools.startedPage(pageCase, { standIn: standIn });
                const position = standIn.requests.length;
                assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), true);
                assert.deepStrictEqual(pathsFrom(standIn, position),
                    [SITE_PATH + '/_api/web/currentuser', SITE_PATH + '/_api/web/effectivebasepermissions']);
            });
        });

        test('a member of the owners group is a site owner', async function () {
            const standIn = createStandIn({ owners: [3, 7, 12] });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            const position = standIn.requests.length;
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), true);
            assert.deepStrictEqual(pathsFrom(standIn, position), [
                SITE_PATH + '/_api/web/currentuser',
                SITE_PATH + '/_api/web/effectivebasepermissions',
                SITE_PATH + '/_api/web/associatedownergroup/users'
            ]);
            // The read of the group asks for a page size, so that it is not cut at 100 people.
            assert.strictEqual(standIn.fetchCalls[standIn.fetchCalls.length - 1].url,
                SITE_URL + '/_api/web/associatedownergroup/users?$select=Id&$top=5000');
        });

        test('a person who is none of the three is not a site owner', async function () {
            const standIn = createStandIn({ owners: [3, 12] });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), false);
            // A person with every permission but one is not an owner by the mask.
            standIn.settings.siteMask = { High: '2147483647', Low: '4294967294' };
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), false);
        });

        test('an owners group with nobody in it gives no', async function () {
            const standIn = createStandIn({ owners: [] });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), false);
        });

        test('an owners group that the person may not read (HTTP 403) gives no, and not an error', async function () {
            const standIn = createStandIn({ owners: [7], ownersGroupReadable: false });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), false);
            assert.strictEqual(standIn.requests[standIn.requests.length - 1].path, SITE_PATH + '/_api/web/associatedownergroup/users');
        });

        test('a site with no owners group (HTTP 404) gives no, and not an error', async function () {
            const standIn = createStandIn({ owners: [7] });
            const page = await tools.startedPage(pageCase, { standIn: failingAt(standIn, /associatedownergroup/, 404) });
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner(), false);
        });

        [
            { status: 500, kind: 'failed' },
            { status: 401, kind: 'signed-out' },
            { status: 400, kind: 'failed' },
            { status: 412, kind: 'changed' }
        ].forEach(function (failure) {
            test('HTTP ' + failure.status + ' for the owners group is an error, and not a no', async function () {
                const standIn = createStandIn({ owners: [7] });
                const page = await tools.startedPage(pageCase, { standIn: failingAt(standIn, /associatedownergroup/, failure.status) });
                const error = await tools.failureOf(page.SPDev.permissions.isSiteOwner());
                assert.strictEqual(error.kind, failure.kind);
                assert.strictEqual(error.status, failure.status);
                assert.strictEqual(error.message.indexOf('@'), -1);
            });
        });

        test('a sign-in page in place of the owners group is an error, and not a no', async function () {
            const standIn = createStandIn({ owners: [7] });
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (/associatedownergroup/.test(url)) { standIn.signOut('page'); }
                    return sendOn();
                })
            });
            assert.strictEqual((await tools.failureOf(page.SPDev.permissions.isSiteOwner())).kind, 'not-data');
        });

        test('the network going down for the owners group is an error, and not a no', async function () {
            const standIn = createStandIn({ owners: [7] });
            const page = await tools.startedPage(pageCase, {
                standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                    if (/associatedownergroup/.test(url)) { standIn.setNetworkDown(true); }
                    return sendOn();
                })
            });
            assert.strictEqual((await tools.failureOf(page.SPDev.permissions.isSiteOwner())).kind, 'no-answer');
        });

        [
            { name: 'the signed-in person', pattern: /currentuser/ },
            { name: 'the permissions', pattern: /effectivebasepermissions/ }
        ].forEach(function (step) {
            [403, 404, 500].forEach(function (status) {
                test('HTTP ' + status + ' for ' + step.name + ' is an error, and not a no', async function () {
                    const standIn = createStandIn({ owners: [7] });
                    const page = await tools.startedPage(pageCase, { standIn: failingAt(standIn, step.pattern, status) });
                    const error = await tools.failureOf(page.SPDev.permissions.isSiteOwner());
                    assert.strictEqual(error.status, status);
                });
            });
        });

        [
            { name: 'no list of people', answer: { Id: 7 } },
            { name: 'the verbose form', answer: { d: { results: [{ Id: 7 }] } } },
            { name: 'people with no Id', answer: { value: [{ Title: 'Pat Example' }] } },
            { name: 'an Id that is text', answer: { value: [{ Id: '7' }] } },
            { name: 'a person that is null', answer: { value: [null] } }
        ].forEach(function (wrong) {
            test('an owners group answered with ' + wrong.name + ' is an error, and not a no', async function () {
                const standIn = createStandIn({ owners: [7] });
                const page = await tools.startedPage(pageCase, {
                    standIn: tools.withFetch(standIn, function (url, init, sendOn) {
                        return /associatedownergroup/.test(url) ? tools.answerOf(200, wrong.answer) : sendOn();
                    })
                });
                const error = await tools.failureOf(page.SPDev.permissions.isSiteOwner());
                assert.strictEqual(error.kind, 'not-data');
                assert.strictEqual(error.status, 200);
                assert.match(error.message, /Reload this page, then try again\./);
            });
        });

        test('isSiteOwner answers for another site of the same host', async function () {
            const standIn = createStandIn({ owners: [7] });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            const position = standIn.requests.length;
            assert.strictEqual(await page.SPDev.permissions.isSiteOwner({ site: SUBSITE_URL }), true);
            assert.deepStrictEqual(pathsFrom(standIn, position), [
                SUBSITE_PATH + '/_api/web/currentuser',
                SUBSITE_PATH + '/_api/web/effectivebasepermissions',
                SUBSITE_PATH + '/_api/web/associatedownergroup/users'
            ]);
        });

        test('isSiteOwner refuses a site on another host, and sends nothing', async function () {
            const page = await tools.startedPage(pageCase);
            const sentBefore = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.permissions.isSiteOwner({ site: 'https://other.example.org/sites/example-site' }));
            assert.strictEqual(error.kind, 'not-sent');
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
        });
    });
});

// ### Checks That Need No Site ###

describe('Testing one permission', function () {
    const SPDev = loadLibrary().SPDev;
    const has = SPDev.permissions.has;

    test('the table of permissions has the numbers that Microsoft documents', function () {
        assert.deepStrictEqual(tools.plain(SPDev.permissions.kinds), KINDS);
        // The stand-in builds its masks from the same numbers.
        Object.keys(PERMISSION_KINDS).forEach(function (name) { assert.strictEqual(PERMISSION_KINDS[name], KINDS[name], name); });
    });

    Object.keys(KINDS).filter(function (name) { return name !== 'FullMask'; }).forEach(function (name) {
        test(name + ' is found by its name and by its number, ' + KINDS[name] + ', and by nothing else', function () {
            const mask = maskWith([KINDS[name]]);
            assert.strictEqual(has(mask, name), true);
            assert.strictEqual(has(mask, KINDS[name]), true);
            assert.deepStrictEqual(kindsIn(SPDev, mask), [name]);
            for (let number = 1; number <= 64; number += 1) {
                assert.strictEqual(has(mask, number), number === KINDS[name], 'number ' + number);
            }
            assert.strictEqual(has(mask, 'FullMask'), false);
            assert.strictEqual(has(mask, 65), false);

            // A mask with every permission but this one does not have it.
            const others = [];
            for (let number = 1; number <= 64; number += 1) { if (number !== KINDS[name]) { others.push(number); } }
            assert.strictEqual(has(maskWith(others), name), false);
        });
    });

    test('ManageWeb, number 31, is bit 30 of the low half', function () {
        const mask = { high: 0, low: 1073741824 };
        assert.strictEqual(has(mask, 'ManageWeb'), true);
        assert.strictEqual(has(mask, 31), true);
        assert.strictEqual(has(mask, 30), false);
        assert.strictEqual(has(mask, 32), false);
    });

    test('number 32 is bit 31 of the low half, which is a negative number when it is shifted the usual way', function () {
        const mask = { high: 0, low: 2147483648 };
        assert.strictEqual(has(mask, 32), true);
        assert.strictEqual(has(mask, 31), false);
        assert.strictEqual(has(mask, 'ManageWeb'), false);
        assert.strictEqual(has(mask, 33), false);
        assert.strictEqual(has(mask, 1), false);
        assert.strictEqual(has({ high: 0, low: 4294967295 }, 32), true);
        assert.strictEqual(has({ high: 4294967295, low: 2147483647 }, 32), false);
    });

    test('UseRemoteAPIs, number 38, is bit 5 of the high half', function () {
        const mask = { high: 32, low: 0 };
        assert.strictEqual(has(mask, 'UseRemoteAPIs'), true);
        assert.strictEqual(has(mask, 38), true);
        assert.strictEqual(has(mask, 'UseClientIntegration'), false);
        assert.strictEqual(has(mask, 6), false);
        // The same bit in the low half is another permission.
        assert.strictEqual(has({ high: 0, low: 32 }, 'UseRemoteAPIs'), false);
        assert.strictEqual(has({ high: 0, low: 32 }, 'OpenItems'), true);
    });

    test('numbers 33 and 64 are the first and the last bit of the high half', function () {
        assert.strictEqual(has({ high: 1, low: 0 }, 33), true);
        assert.strictEqual(has({ high: 1, low: 0 }, 1), false);
        assert.strictEqual(has({ high: 2147483648, low: 0 }, 64), true);
        assert.strictEqual(has({ high: 2147483648, low: 0 }, 63), false);
        assert.strictEqual(has({ high: 0, low: 4294967295 }, 33), false);
    });

    test('FullMask is true for the full mask, and for the full mask without AddAndCustomizePages only', function () {
        assert.strictEqual(has(FULL_MASK, 'FullMask'), true);
        assert.strictEqual(has(FULL_MASK, 65), true);
        assert.strictEqual(has({ high: '2147483647', low: '4294967295' }, 'FullMask'), true);
        // A site that does not allow custom scripts takes AddAndCustomizePages (bit 18 of Low)
        // away from everyone. This is the mask of a site admin on such a test site.
        assert.strictEqual(has({ high: '2147483647', low: '4294705151' }, 'FullMask'), true);
        assert.strictEqual(has({ high: 0x7FFFFFFF, low: (0xFFFFFFFF - Math.pow(2, 18)) }, 65), true);
        [
            // Without AddAndCustomizePages and one more permission.
            { high: 0x7FFFFFFF, low: (0xFFFFFFFF - Math.pow(2, 18) - 1) },
            { high: 0x7FFFFFFE, low: (0xFFFFFFFF - Math.pow(2, 18)) },
            { high: 0x7FFFFFFF, low: 0xFFFFFFFE },
            { high: 0x7FFFFFFE, low: 0xFFFFFFFF },
            { high: 0xFFFFFFFF, low: 0xFFFFFFFF },
            { high: 0, low: 0xFFFFFFFF },
            { high: 0x7FFFFFFF, low: 0 },
            { high: 0, low: 0 },
            maskWith(Object.keys(KINDS).filter(function (name) { return name !== 'FullMask'; }).map(function (name) { return KINDS[name]; }))
        ].forEach(function (mask) {
            assert.strictEqual(has(mask, 'FullMask'), false, JSON.stringify(mask));
            assert.strictEqual(has(mask, 65), false, JSON.stringify(mask));
        });
    });

    test('a mask whose halves are text, as SharePoint sends them, is tested the same way', function () {
        assert.strictEqual(has({ high: '176', low: '134418529' }, 'ViewListItems'), true);
        assert.strictEqual(has({ high: '176', low: '134418529' }, 'UseRemoteAPIs'), true);
        assert.strictEqual(has({ high: '176', low: '134418529' }, 'AddListItems'), false);
    });

    RECORDED_LEVELS.forEach(function (level) {
        test('the mask that the skill records for ' + level.name + ' gives the permissions that the skill lists', function () {
            assert.deepStrictEqual(kindsIn(SPDev, level.mask), level.kinds.slice().sort());
            assert.strictEqual(has(level.mask, 'FullMask'), false);
        });
    });

    [
        { name: 'null', mask: null },
        { name: 'missing', mask: undefined },
        { name: 'an empty object', mask: {} },
        { name: 'in the form SharePoint sends, with High and Low', mask: { High: '2147483647', Low: '4294967295' } },
        { name: 'without a low half', mask: { high: 2147483647 } },
        { name: 'with a half that is not a number', mask: { high: 'x', low: 4294967295 } },
        { name: 'with a half below 0', mask: { high: -1, low: 4294967295 } },
        { name: 'with a half that is not a whole number', mask: { high: 1.5, low: 4294967295 } },
        { name: 'with a half above 32 bits', mask: { high: 4294967296, low: 4294967295 } },
        { name: 'with a half that is NaN', mask: { high: NaN, low: 4294967295 } },
        { name: 'text', mask: 'everything' },
        { name: 'a number', mask: 4294967295 }
    ].forEach(function (unreadable) {
        test('a mask that is ' + unreadable.name + ' gives false for every permission', function () {
            Object.keys(KINDS).forEach(function (name) {
                assert.strictEqual(has(unreadable.mask, name), false, name);
                assert.strictEqual(has(unreadable.mask, KINDS[name]), false, name);
            });
        });
    });

    ['Everything', 'fullmask', 'managelists', '', '12', 0, 66, -1, 1.5, NaN, Infinity, null, undefined, true, 'toString',
        'constructor', '__proto__', 'hasOwnProperty', [12], { number: 12 }].forEach(function (unknown) {
        test('a permission of ' + (typeof unknown === 'string' ? '"' + unknown + '"' : String(unknown)) +
            ' (' + typeof unknown + ') is refused, for a mask that can be read and for one that cannot', function () {
            [FULL_MASK, null].forEach(function (mask) {
                const error = tools.thrownBy(function () { return has(mask, unknown); });
                assert.strictEqual(error.kind, 'not-sent');
                assert.match(error.message, /a permission that is not in the table of permissions\./);
            });
        });
    });

    test('changing the table that the library gives does not change what has tests', function () {
        const page = loadLibrary();
        page.SPDev.permissions.kinds.ManageLists = 1;
        page.SPDev.permissions.kinds.Everything = 2;
        assert.strictEqual(page.SPDev.permissions.has(maskWith([12]), 'ManageLists'), true);
        assert.strictEqual(page.SPDev.permissions.has(maskWith([1]), 'ManageLists'), false);
        assert.strictEqual(tools.thrownBy(function () { return page.SPDev.permissions.has(FULL_MASK, 'Everything'); }).kind, 'not-sent');
    });

    test('has asks SharePoint nothing and needs no start', function () {
        const page = loadLibrary();
        page.SPDev.permissions.has(FULL_MASK, 'ManageLists');
        assert.strictEqual(page.standIn.fetchCalls.length, 0);
    });
});
