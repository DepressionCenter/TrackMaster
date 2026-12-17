/*
This file is part of TrackMaster
src/spdev/tests/people.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Checks of the people part of spdev.js, the shared SharePoint library: who is signed
         in, the sign-in name in a login name, and the address of a person's picture.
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
const { createStandIn, SITE_PATH, SUBSITE_PATH, SITE_URL, SUBSITE_URL } = require('./sharepoint-stand-in');
const { loadLibrary } = require('./load-library');
const tools = require('./check-tools');

// ### Load Configuration ###

// The made-up person the stand-in knows, as the library gives them.
const PAT = {
    id: 7,
    name: 'Pat Example',
    loginName: 'i:0#.f|membership|pat@example.org',
    signInName: 'pat@example.org',
    email: 'pat@example.org',
    isSiteAdmin: false
};

// Counts the requests for the signed-in person that the stand-in answered for one site.
function currentUserCount(standIn, sitePath) {
    return standIn.requests.filter(function (request) {
        return request.path.toLowerCase() === (sitePath + '/_api/web/currentuser').toLowerCase();
    }).length;
}

// ### Checks for Both Kinds of Page ###

tools.PAGES.forEach(function (pageCase) {
    describe('The signed-in person, ' + pageCase.name, function () {
        test('me gives the ID, the name, the login name, the sign-in name, the email address, and isSiteAdmin', async function () {
            const page = await tools.startedPage(pageCase);
            // The page object of these checks names another person. The answer comes from SharePoint.
            assert.deepStrictEqual(tools.plain(await page.SPDev.people.me()), PAT);
        });

        test('the sign-in name is the last part of the login name, in lowercase', async function () {
            const standIn = createStandIn({
                person: { LoginName: 'i:0#.f|membership|Pat.Example@Example.ORG', Email: 'Pat.Example@example.org', IsSiteAdmin: true }
            });
            const page = await tools.startedPage(pageCase, { standIn: standIn });
            const me = await page.SPDev.people.me();
            assert.strictEqual(me.loginName, 'i:0#.f|membership|Pat.Example@Example.ORG');
            assert.strictEqual(me.signInName, 'pat.example@example.org');
            assert.strictEqual(me.email, 'Pat.Example@example.org');
            assert.strictEqual(me.isSiteAdmin, true);
        });

        test('me asks for the five values it needs, with a GET', async function () {
            const page = await tools.startedPage(pageCase);
            await page.SPDev.people.me();
            const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
            assert.strictEqual(call.url, SITE_URL + '/_api/web/currentuser?$select=Id,Title,LoginName,Email,IsSiteAdmin');
            assert.strictEqual(call.method, 'GET');
        });

        test('me asks SharePoint once for each site', async function () {
            const page = await tools.startedPage(pageCase);
            const together = await Promise.all([page.SPDev.people.me(), page.SPDev.people.me(), page.SPDev.people.me()]);
            together.forEach(function (me) { assert.deepStrictEqual(tools.plain(me), PAT); });
            await page.SPDev.people.me();
            await page.SPDev.people.me({ site: SITE_URL });
            await page.SPDev.people.me({ site: SITE_URL + '/' });
            assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 1);

            assert.deepStrictEqual(tools.plain(await page.SPDev.people.me({ site: SUBSITE_URL })), PAT);
            await page.SPDev.people.me({ site: SUBSITE_URL });
            assert.strictEqual(currentUserCount(page.standIn, SUBSITE_PATH), 1);
            assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 1);
        });

        [
            { name: 'no Id', change: function (person) { delete person.Id; } },
            { name: 'an Id that is text', change: function (person) { person.Id = '7'; } },
            { name: 'an Id of null', change: function (person) { person.Id = null; } },
            { name: 'no LoginName', change: function (person) { delete person.LoginName; } },
            { name: 'an empty LoginName', change: function (person) { person.LoginName = ''; } },
            { name: 'a LoginName that is not text', change: function (person) { person.LoginName = 7; } },
            { name: 'an Id of 0', change: function (person) { person.Id = 0; } },
            { name: 'an Id below 0', change: function (person) { person.Id = -7; } },
            { name: 'an Id that is not a whole number', change: function (person) { person.Id = 7.5; } },
            { name: 'an Id too large to be a whole number', change: function (person) { person.Id = 1e300; } },
            { name: 'a LoginName whose last part is empty', change: function (person) { person.LoginName = 'i:0#.f|membership|'; } },
            { name: 'a LoginName whose last part is only spaces', change: function (person) { person.LoginName = 'i:0#.f|membership|   '; } },
            { name: 'a LoginName that is only spaces', change: function (person) { person.LoginName = '   '; } },
            { name: 'a LoginName that is only a tab and a line break', change: function (person) { person.LoginName = '\t\n'; } }
        ].forEach(function (wrong) {
            test('an answer with ' + wrong.name + ' is an error and never an empty identity, and the next call asks again', async function () {
                const page = await tools.startedPage(pageCase);
                const kept = Object.assign({}, page.standIn.person);
                wrong.change(page.standIn.person);
                const error = await tools.failureOf(page.SPDev.people.me());
                assert.strictEqual(error.kind, 'not-data');
                assert.strictEqual(error.status, 200);
                assert.strictEqual(error.message, 'SharePoint did not say who is signed in. Reload this page, then try again.');

                Object.assign(page.standIn.person, kept);
                assert.deepStrictEqual(tools.plain(await page.SPDev.people.me()), PAT);
                assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 2);
            });
        });

        [
            { name: 'an empty answer', answer: {} },
            { name: 'the verbose form', answer: { d: { Id: 7, LoginName: 'i:0#.f|membership|pat@example.org' } } },
            { name: 'a list', answer: [] },
            { name: 'no body', answer: '' }
        ].forEach(function (wrong) {
            test('an answer that is ' + wrong.name + ' is an error and never an empty identity', async function () {
                const standIn = createStandIn();
                let answer = null;
                const page = await tools.startedPage(pageCase, {
                    standIn: tools.withFetch(standIn, function (url, init, sendOn) { return answer || sendOn(); })
                });
                answer = tools.answerOf(200, wrong.answer);
                assert.strictEqual((await tools.failureOf(page.SPDev.people.me())).kind, 'not-data');
            });
        });

        test('a person with no name and no email address is still a person', async function () {
            const page = await tools.startedPage(pageCase);
            delete page.standIn.person.Title;
            page.standIn.person.Email = null;
            page.standIn.person.IsSiteAdmin = 'true';
            const me = await page.SPDev.people.me();
            assert.deepStrictEqual(tools.plain(me), Object.assign({}, PAT, { name: '', email: '', isSiteAdmin: false }));
        });

        test('a failure is not kept, so the next call asks again', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.failNext(500, 'The server had a problem.');
            const error = await tools.failureOf(page.SPDev.people.me());
            assert.strictEqual(error.kind, 'failed');
            assert.strictEqual(error.status, 500);
            assert.deepStrictEqual(tools.plain(await page.SPDev.people.me()), PAT);
            assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 2);
            await page.SPDev.people.me();
            assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 2);
        });

        test('a failure reaches every call that was waiting for the same answer', async function () {
            const page = await tools.startedPage(pageCase);
            page.standIn.failNext(403, 'Access denied.');
            const errors = await Promise.all([tools.failureOf(page.SPDev.people.me()), tools.failureOf(page.SPDev.people.me())]);
            errors.forEach(function (error) { assert.strictEqual(error.kind, 'refused'); });
            assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 1);
        });

        test('changing the object that me gave does not change the next answer', async function () {
            const page = await tools.startedPage(pageCase);
            const first = await page.SPDev.people.me();
            first.id = 999;
            first.name = 'Sam Sample';
            first.signInName = 'sam@example.org';
            first.isSiteAdmin = true;
            assert.deepStrictEqual(tools.plain(await page.SPDev.people.me()), PAT);
            assert.strictEqual(currentUserCount(page.standIn, SITE_PATH), 1);
        });

        test('me refuses a site on another host, and sends nothing', async function () {
            const page = await tools.startedPage(pageCase);
            const sentBefore = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.people.me({ site: 'https://other.example.org/sites/example-site' }));
            assert.strictEqual(error.kind, 'not-sent');
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
        });
    });

    describe('The address of a picture, ' + pageCase.name, function () {
        test('pictureAddress is on the site, has the size, and has the account encoded', async function () {
            const page = await tools.startedPage(pageCase);
            const sentBefore = page.standIn.fetchCalls.length;
            assert.strictEqual(page.SPDev.people.pictureAddress({ account: 'pat@example.org' }),
                SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org');

            const account = 'pat+o\'brien&size=L#x @example.org';
            const address = page.SPDev.people.pictureAddress({ account: account, size: 'S' });
            assert.strictEqual(address, SITE_URL + '/_layouts/15/userphoto.aspx?size=S&accountname=' + encodeURIComponent(account));
            const parsed = new URL(address);
            assert.strictEqual(parsed.origin + parsed.pathname, SITE_URL + '/_layouts/15/userphoto.aspx');
            assert.strictEqual(parsed.searchParams.get('accountname'), account);
            assert.deepStrictEqual(parsed.searchParams.getAll('size'), ['S']);
            assert.strictEqual(parsed.hash, '');
            // Building the address asks SharePoint nothing.
            assert.strictEqual(page.standIn.fetchCalls.length, sentBefore);
        });

        ['S', 'M', 'L', 's', 'm', 'l'].forEach(function (size) {
            test('pictureAddress takes the size ' + size, async function () {
                const page = await tools.startedPage(pageCase);
                const address = page.SPDev.people.pictureAddress({ account: 'pat@example.org', size: size });
                assert.strictEqual(new URL(address).searchParams.get('size'), size.toUpperCase());
            });
        });

        test('pictureAddress is on another site of the same host when the caller names one', async function () {
            const page = await tools.startedPage(pageCase);
            assert.strictEqual(page.SPDev.people.pictureAddress({ account: 'pat@example.org', site: SUBSITE_URL, size: 'L' }),
                SUBSITE_URL + '/_layouts/15/userphoto.aspx?size=L&accountname=pat%40example.org');
        });

        [
            { name: 'another size', options: { account: 'pat@example.org', size: 'XL' } },
            { name: 'an empty size', options: { account: 'pat@example.org', size: '' } },
            { name: 'a size with more in it', options: { account: 'pat@example.org', size: 'M&accountname=sam@example.org' } },
            { name: 'an empty account', options: { account: '' } },
            { name: 'no account', options: {} },
            { name: 'an account that is not text', options: { account: 7 } },
            { name: 'a site on another host', options: { account: 'pat@example.org', site: 'https://other.example.org/sites/example-site' } }
        ].forEach(function (wrong) {
            test('pictureAddress refuses ' + wrong.name, async function () {
                const page = await tools.startedPage(pageCase);
                const error = tools.thrownBy(function () { return page.SPDev.people.pictureAddress(wrong.options); });
                assert.strictEqual(error.kind, 'not-sent');
                // The message names no account.
                assert.strictEqual(error.message.indexOf('@'), -1);
            });
        });

        test('pictureAddress with no options throws an error of the library', async function () {
            const page = await tools.startedPage(pageCase);
            assert.strictEqual(tools.thrownBy(function () { return page.SPDev.people.pictureAddress(); }).kind, 'not-sent');
        });
    });
});

// ### One Person's Profile ###

describe('The profile of a person in the directory', function () {
    const SAM = {
        AccountName: 'i:0#.f|membership|sam.o\'neil@example.org', DisplayName: 'Sam O\'Neil', Email: 'sam.o\'neil@example.org', Title: 'Research Coordinator',
        PictureUrl: null,
        UserProfileProperties: [{ Key: 'Department', Value: 'Example Department', ValueType: 'Edm.String' }, { Key: 'WorkPhone', Value: '734-555-0100', ValueType: 'Edm.String' },
            { Key: 'PictureURL', Value: 'https://contoso-my.sharepoint.com/picture.jpg', ValueType: 'Edm.String' }, { Key: 'AboutMe', Value: 'Private words', ValueType: 'Edm.String' }]
    };

    async function profilePage(options) { return tools.startedPage(tools.PAGES[1], { standIn: createStandIn(Object.assign({ profiles: [SAM] }, options || {})) }); }

    test('profile asks SharePoint\'s profile service and gives seven values', async function () {
        const page = await profilePage();
        assert.deepStrictEqual(tools.plain(await page.SPDev.people.profile({ account: 'sam.o\'neil@example.org' })), {
            signInName: 'sam.o\'neil@example.org', name: 'Sam O\'Neil', email: 'sam.o\'neil@example.org', jobTitle: 'Research Coordinator',
            department: 'Example Department', phone: '734-555-0100', hasPicture: true
        });
        const call = page.standIn.fetchCalls[page.standIn.fetchCalls.length - 1];
        assert.strictEqual(call.method, 'GET');
        assert.strictEqual(call.url, SITE_URL + '/_api/SP.UserProfiles.PeopleManager/GetPropertiesFor(accountName=@v)?@v=' +
            '\'i%3A0%23.f%7Cmembership%7Csam.o\'\'neil%40example.org\'');
    });

    test('a value that the profile does not have is empty, and a value that is not text too', async function () {
        const page = await profilePage({ profiles: [{ AccountName: 'i:0#.f|membership|pat@example.org', DisplayName: 'Pat Example', Title: 7, UserProfileProperties: [null, { Key: 'WorkPhone', Value: null }] }] });
        assert.deepStrictEqual(tools.plain(await page.SPDev.people.profile({ account: 'pat@example.org' })), {
            signInName: 'pat@example.org', name: 'Pat Example', email: '', jobTitle: '', department: '', phone: '', hasPicture: false
        });
        const bare = await profilePage({ profiles: [{ AccountName: 'i:0#.f|membership|pat@example.org', PictureUrl: 'https://contoso-my.sharepoint.com/a.jpg' }] });
        assert.strictEqual((await bare.SPDev.people.profile({ account: 'pat@example.org' })).hasPicture, true);
    });

    ['null', 'empty', 'not-found'].forEach(function (how) {
        test('an account with no profile gives null when SharePoint answers with ' + how, async function () {
            const page = await profilePage({ noProfile: how });
            assert.strictEqual(await page.SPDev.people.profile({ account: 'nobody@example.org' }), null);
        });
    });

    test('isSignInName takes one address, with a dot or an apostrophe in it too', function () {
        const people = loadLibrary().SPDev.people;
        ['pat@example.org', 'sam.o\'neil@mail.example.org', 'PAT+1@example.org'].forEach(function (one) { assert.strictEqual(people.isSignInName(one), true, one); });
    });

    test('a refusal is an error, and never "no profile"', async function () {
        const page = await profilePage();
        page.standIn.failNext(403, 'Access denied for sam.o\'neil@example.org.');
        const error = await tools.failureOf(page.SPDev.people.profile({ account: 'sam.o\'neil@example.org' }));
        assert.strictEqual(error.kind, 'refused');
        assert.doesNotMatch(error.message + error.detail, /@/);
    });

    test('an answer in another form is an error', async function () {
        const page = await tools.startedPage(tools.PAGES[1], {
            standIn: tools.withFetch(createStandIn(), function (url, init, sendOn) { return /PeopleManager/.test(url) ? tools.answerOf(200, '[]') : sendOn(); })
        });
        assert.strictEqual((await tools.failureOf(page.SPDev.people.profile({ account: 'pat@example.org' }))).kind, 'not-data');
    });

    [undefined, '', '  ', 'pat', 'pat@example', 'two words@example.org', 'i:0#.f|membership|pat@example.org', 'pat@example.org,sam@example.org', 7].forEach(function (wrong) {
        test('profile refuses the account ' + JSON.stringify(wrong) + ' and sends nothing', async function () {
            const page = await profilePage();
            assert.strictEqual(page.SPDev.people.isSignInName(wrong), false);
            const before = page.standIn.fetchCalls.length;
            const error = await tools.failureOf(page.SPDev.people.profile({ account: wrong }));
            assert.strictEqual(error.kind, 'not-sent');
            assert.strictEqual(error.message.indexOf('@'), -1);
            assert.strictEqual(page.standIn.fetchCalls.length, before);
        });
    });
});

// ### Checks That Need No Site ###

describe('The sign-in name in a login name', function () {
    const page = loadLibrary();
    const signInName = page.SPDev.people.signInName;

    test('is the last part of the login name, in lowercase', function () {
        assert.strictEqual(signInName('i:0#.f|membership|pat@example.org'), 'pat@example.org');
        assert.strictEqual(signInName('i:0#.f|membership|Pat.Example@EXAMPLE.org'), 'pat.example@example.org');
        assert.strictEqual(signInName('PAT@EXAMPLE.ORG'), 'pat@example.org');
        assert.strictEqual(signInName('c:0(.s|true'), 'true');
    });

    test('is empty for an empty value', function () {
        assert.strictEqual(signInName(''), '');
        assert.strictEqual(signInName(null), '');
        assert.strictEqual(signInName(undefined), '');
        assert.strictEqual(signInName(), '');
        assert.strictEqual(signInName('i:0#.f|membership|'), '');
    });

    test('asks SharePoint nothing and needs no start', function () {
        assert.strictEqual(page.standIn.fetchCalls.length, 0);
    });
});
