/*
This file is part of TrackMaster
tests/site-check.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: Checks of the work of Site check, with no browser: each row when it works, when it does not,
         and when there is nothing to check, the sentences for one and for several, that nothing is
         changed, and that nothing personal reaches the other rows or the browser console.
Notes: See README file for documentation and full license information.
       tests/site-check-screen.spec.js checks the screen. Every name and address here is made up.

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

const { test, expect } = require('@playwright/test');
const { loadApp, finishedSite, changesSent, plain } = require('./setup-tools');
const { GROUP_ID, PROFILE, meeting, graphOptions } = require('./site-check-tools');

// ### Small Functions ###

// Runs Site check on a made-up site that has every list, and gives the report, and its rows by their ids.
async function checked(options, account) {
    const given = options || {};
    const standIn = await finishedSite({ graph: graphOptions(given.graph), profiles: [PROFILE], noProfile: given.noProfile });
    if (given.change) { given.change(standIn); }
    const app = loadApp(standIn);
    const report = plain(await app.TrackMaster.siteCheck.run({ account: account }));
    const row = {};
    report.rows.forEach(function (one) { row[one.id] = one; });
    return { report: report, row: row, app: app, standIn: standIn, problems: app.TrackMaster.siteCheck.countProblems(report) };
}

function statuses(result) { return result.report.rows.map(function (one) { return one.id + ': ' + one.status; }); }

// Makes SharePoint refuse the requests whose path has a pattern in it.
function refusing(pattern, status) {
    return function (standIn) {
        standIn.failWhen(function (request) { return pattern.test(request.path) ? { status: status, text: 'Made up for sam@example.org.' } : null; });
    };
}

// Makes Microsoft Graph answer each read of a calendar with the given data.
function calendarAnswering(data) {
    return function (standIn) {
        const usual = standIn.fetch;
        standIn.fetch = function (url, init) {
            return /\/calendarView\?/.test(String(url)) ?
                Promise.resolve({ status: 200, ok: true, headers: { get: function () { return null; } }, text: function () { return Promise.resolve(JSON.stringify(data)); } }) :
                usual(url, init);
        };
    };
}

test.describe('Site check', function () {
    test('on a site where everything works, every row says so, and nothing is changed', async function () {
        const result = await checked({}, PROFILE.Email);
        expect(statuses(result)).toEqual(['lists: works', 'directory: works', 'token: works', 'permissions: works', 'group: works', 'group-calendar: works',
            'own-calendar: works', 'picture: works']);
        expect(result.problems).toBe(0);
        expect(result.row.lists.says).toBe('This site has all of them: 42 lists and 1 document library.');
        expect(result.row['group-calendar'].says).toBe('TrackMaster can read it. It has 2 events in the next 30 days.');
        expect(result.row['own-calendar'].says)
            .toBe('TrackMaster can read it. It has 3 meetings in the last 14 days. 2 have attendee addresses, and 1 is a Teams meeting.');
        expect(result.report.rows.filter(function (one) { return one.without !== undefined; })).toEqual([]);
        expect(changesSent(result.standIn)).toEqual([]);
        expect(result.app.consoleLines).toEqual([]);
    });

    test('the directory row has the details of the one person, and no other row has anything personal', async function () {
        const result = await checked({}, PROFILE.Email);
        expect(result.row.directory.person).toEqual({
            account: 'sam.sample@example.org', name: 'Sam Sample', email: 'sam.sample@example.org', jobTitle: 'Research Coordinator', department: 'Example Department',
            phone: '734-555-0100', picture: 'https://contoso.sharepoint.com/sites/example-site/_layouts/15/userphoto.aspx?size=M&accountname=sam.sample%40example.org'
        });
        const others = JSON.stringify(result.report.rows.filter(function (one) { return one.id !== 'directory'; }));
        expect(others).not.toMatch(/@|sam|\bpat\b|subject|data:/i);
    });

    test('with no address, the directory is not asked, and the row says how to check it', async function () {
        const result = await checked();
        expect(result.row.directory).toEqual({
            id: 'directory', name: 'A person\'s details from the directory', status: 'skipped',
            says: 'To check this, type a colleague\'s email address above, then select Check.'
        });
        expect(result.standIn.requests.filter(function (request) { return /PeopleManager/i.test(request.path); })).toEqual([]);
        expect(result.problems).toBe(0);
    });

    test('a wrong address is refused before anything is sent', async function () {
        const standIn = await finishedSite({ graph: graphOptions() });
        const app = loadApp(standIn);
        // The app runs in a context of its own, so its promise is waited for here, and not by expect.
        const kind = await app.TrackMaster.siteCheck.run({ account: 'sam' }).then(function () { return 'it ran'; }, function (error) { return error.kind; });
        expect(kind).toBe('not-sent');
        expect(standIn.requests).toEqual([]);
    });

    for (const how of ['null', 'empty', 'not-found']) {
        test('an address with no profile is not a problem of the site, when SharePoint answers with ' + how, async function () {
            const result = await checked({ noProfile: how }, 'nobody@example.org');
            expect([result.row.directory.status, result.app.TrackMaster.siteCheck.statusWords(result.row.directory)]).toEqual(['none', 'Not found']);
            expect(result.row.directory.says).toContain('The directory has no profile for this address. Check the spelling.');
            expect(result.row.directory.without).toBe('Without it, you type the details of a new person yourself.');
            expect(result.problems).toBe(0);
        });
    }

    test('a directory that fails says what to do, also that the address may be the reason', async function () {
        const broken = (await checked({ change: refusing(/PeopleManager/i, 500) }, PROFILE.Email)).row.directory;
        expect(broken.status).toBe('problem');
        expect(broken.says).toContain('(HTTP 500)');
        expect(broken.says).toContain('so try another address first.');
        expect([broken.ownText, broken.service]).toEqual(['Made up for the account', 'SharePoint']);
        const refused = (await checked({ change: refusing(/PeopleManager/i, 403) }, PROFILE.Email)).row.directory;
        expect(refused.says).toContain('(HTTP 403)');
        expect(refused.says).not.toContain('try another address');
    });

    test('missing lists are counted each time, and the row opens List setup', async function () {
        const one = await checked({ change: function (standIn) { standIn.removeList('/Lists/tmTodos'); } });
        expect(one.row.lists).toMatchObject({
            status: 'problem', opensListSetup: true, says: 'This site is missing 1 list. Open List setup to create what is missing.',
            without: 'A screen that uses a missing list or library cannot show or save anything in it.'
        });
        ['/Lists/tmTags', '/Lists/tmTeams', '/tmRecordFiles'].forEach(function (address) { one.standIn.removeList(address); });
        const again = plain(await one.app.TrackMaster.siteCheck.run());
        expect(again.rows[0].says).toBe('This site is missing 3 lists and 1 document library. Open List setup to create what is missing.');
    });

    test('when the lists cannot be read, the row does not say that one is missing', async function () {
        const lists = (await checked({ change: refusing(/\/_api\/web\/lists$/i, 500) })).row.lists;
        expect(lists.status).toBe('problem');
        expect(lists.says).toContain('(HTTP 500)');
        expect([lists.without, lists.opensListSetup]).toEqual([undefined, undefined]);
    });

    test('with no token, one row is a problem and the rows that need a token are not checked', async function () {
        const result = await checked({ graph: { pageToken: 'none' } });
        expect(statuses(result)).toEqual(['lists: works', 'directory: skipped', 'token: problem', 'permissions: skipped', 'group: works', 'group-calendar: skipped',
            'own-calendar: skipped', 'picture: skipped']);
        // The row says what a token is before it says what is wrong.
        expect(result.row.token.says).toMatch(/^A token is a short-lived key that lets this page read from Microsoft Graph as you\. This page could not get a token for Microsoft Graph/);
        expect(result.row.token.without).toBe('Without it, TrackMaster shows no Outlook calendar and no group calendar. TrackMaster\'s own lists do not need it.');
        // SharePoint refused to give one, so the text is SharePoint's, and the console names SharePoint.
        expect([result.row.token.ownText, result.row.token.service]).toEqual(['Access denied for the account', 'SharePoint']);
        expect(result.row.picture.says).toBe('TrackMaster did not check this, because this page has no token for Microsoft Graph.');
        expect(result.problems).toBe(1);
        expect(result.app.consoleLines).toEqual(['TrackMaster: a request to SharePoint failed (not-available, HTTP 403).']);
    });

    test('a site with no group has no group calendar, also when the page has no token', async function () {
        const result = await checked({ graph: { pageToken: 'none', groupId: '00000000-0000-0000-0000-000000000000' } });
        expect([result.row.group.status, result.row['group-calendar'].status, result.row['own-calendar'].status]).toEqual(['none', 'none', 'skipped']);
        expect(result.row['group-calendar'].says).toBe('This site has no Microsoft 365 group, so it has no group calendar.');
    });

    test('the permissions say yes or no, and how many are missing', async function () {
        const some = await checked({ graph: { permissions: ['Calendars.ReadWrite', 'User.Read', 'Mail.Read'] } });
        expect(some.row.permissions).toMatchObject({
            status: 'problem', answers: [{ label: 'Group.Read.All, for the group calendar', value: 'No' },
                { label: 'Calendars.Read, for your own calendar', value: 'Yes, with Calendars.ReadWrite' }, { label: 'User.Read, for your picture', value: 'Yes' }]
        });
        expect(some.row.permissions.says)
            .toBe('The token does not have 1 permission that TrackMaster uses. Ask a Microsoft 365 administrator whether SharePoint pages can have it.');
        expect(some.row.permissions.without).toBe('The rest of this list shows what works now.');
        // Only the permissions that TrackMaster uses are named.
        expect(JSON.stringify(some.report)).not.toContain('Mail.Read');
        const nothing = await checked({ graph: { permissions: [] } });
        expect(nothing.row.permissions.says)
            .toBe('The token does not have 3 permissions that TrackMaster uses. Ask a Microsoft 365 administrator whether SharePoint pages can have them.');
        expect(nothing.row.token.status).toBe('works');
        expect(nothing.row.picture.status).toBe('problem');
        expect(nothing.row.picture.says).toContain('does not have the permission User.Read.');
        expect(nothing.row['own-calendar'].says).toContain('does not have the permission Calendars.Read.');
    });

    for (const name of ['Group.ReadWrite.All', 'Calendars.ReadBasic', 'Calendars.ReadWrite', 'ProfilePhoto.Read.All', 'ProfilePhoto.ReadWrite.All', 'User.ReadBasic.All',
        'User.Read.All', 'User.ReadWrite', 'User.ReadWrite.All']) {
        test('the permission ' + name + ' is enough for one of the three uses', async function () {
            const answers = (await checked({ graph: { permissions: [name] } })).row.permissions.answers;
            expect(answers.map(function (one) { return one.value; }).sort()).toEqual(['No', 'No', 'Yes, with ' + name]);
        });
    }

    test('a token that cannot be read does not stop the rows below it', async function () {
        const result = await checked({ graph: { tokenCannotBeRead: true } });
        expect(result.row.permissions.status).toBe('skipped');
        expect(result.row['group-calendar'].status).toBe('works');
        expect(result.problems).toBe(0);
        // Without the names of the permissions, a refusal says only what Microsoft Graph said.
        const refused = await checked({ graph: { tokenCannotBeRead: true, permissions: [] } });
        expect(statuses(refused).slice(5)).toEqual(['group-calendar: problem', 'own-calendar: problem', 'picture: problem']);
        expect(refused.row.picture.says).toContain('Microsoft Graph did not allow this (HTTP 403).');
        expect(refused.row.picture.says).not.toContain('does not have the permission');
    });

    test('a site with no group has no group calendar, needs no permission for one, and has no problem', async function () {
        const result = await checked({ graph: { groupId: '00000000-0000-0000-0000-000000000000', permissions: ['Calendars.Read', 'User.Read'] } });
        expect([result.row.group.status, result.row['group-calendar'].status, result.row.permissions.status, result.problems]).toEqual(['none', 'none', 'works', 0]);
        expect(result.row.group.says).toContain('TrackMaster works without one.');
        // The number of missing permissions fits the list under it.
        const some = (await checked({ graph: { groupId: '00000000-0000-0000-0000-000000000000', permissions: ['Calendars.Read'] } })).row.permissions;
        expect(some.says).toContain('The token does not have 1 permission that TrackMaster uses.');
        expect(some.answers.map(function (one) { return one.value; })).toEqual(['No, and this site does not need it', 'Yes', 'No']);
    });

    test('a refused group calendar says which of the two reasons it is', async function () {
        const outside = (await checked({ graph: { isInGroup: false } })).row['group-calendar'];
        expect(outside.says).toBe('Microsoft Graph did not allow this (HTTP 403). The token has the permission, so you are probably not a member of the group. ' +
            'Ask an owner of the group to add you, then check again.');
        expect(outside.without).toBe('Without it, the calendar shows only the events of this site\'s own list.');
        expect(outside.service).toBe('Microsoft Graph');
        const lacking = (await checked({ graph: { permissions: ['Calendars.Read', 'User.Read'] } })).row['group-calendar'];
        expect(lacking.says).toBe('Microsoft Graph did not allow this (HTTP 403), because the token does not have the permission Group.Read.All. ' +
            'The permissions on the token, above, say what to do.');
        const unread = (await checked({ graph: { isInGroup: false, tokenCannotBeRead: true } })).row['group-calendar'];
        expect(unread.says).not.toContain('probably');
    });

    test('when the group cannot be read, its calendar is not checked and the other rows go on', async function () {
        const result = await checked({ change: refusing(/\/_api\/site$/, 403) });
        expect([result.row.group.status, result.row['group-calendar'].status, result.row['own-calendar'].status]).toEqual(['problem', 'skipped', 'works']);
        expect(result.row['group-calendar'].says).toBe('TrackMaster did not check this, because it could not read the group of this site.');
        // The site can have a group, so the permission for its calendar still counts.
        const lacking = await checked({ graph: { permissions: ['Calendars.Read', 'User.Read'] }, change: refusing(/\/_api\/site$/, 403) });
        expect(lacking.row.permissions.status).toBe('problem');
    });

    test('a calendar is asked only for the values that a row counts, and never for a subject', async function () {
        const result = await checked();
        const asked = result.standIn.fetchCalls.filter(function (call) { return /\/calendarView\?/.test(call.url); })
            .map(function (call) { return new URL(call.url).searchParams.get('$select'); });
        expect(asked.sort()).toEqual(['id', 'id,attendees,isOnlineMeeting']);
    });

    test('an answer without a list of events is a problem with something to do, and not a mistake in the app', async function () {
        const result = await checked({ change: calendarAnswering({ other: 1 }) });
        for (const id of ['group-calendar', 'own-calendar']) {
            expect(result.row[id]).toMatchObject({ status: 'problem', says: 'Microsoft Graph answered without a list of events. Reload this page, then check again.' });
        }
        expect(result.app.consoleLines).toEqual([]);
    });

    test('an attendee with no email address is not counted as one', async function () {
        const inRoom = Object.assign(meeting(-1), { attendees: [{ emailAddress: { name: 'A made-up room' } }, {}, null] });
        expect((await checked({ graph: { ownEvents: [inRoom] } })).row['own-calendar'].says)
            .toBe('TrackMaster can read it. It has 1 meeting in the last 14 days. 0 have attendee addresses, and 0 are Teams meetings.');
    });

    test('the sentences are right for no events, for one, and for more than one answer holds', async function () {
        const empty = await checked({ graph: { ownEvents: [], groupEvents: [] } });
        expect(empty.row['own-calendar'].says).toBe('TrackMaster can read it. It has no meetings in the last 14 days.');
        expect(empty.row['group-calendar'].says).toBe('TrackMaster can read it. It has no events in the next 30 days.');
        const one = await checked({ graph: { ownEvents: [meeting(-1, true, false)], groupEvents: [meeting(1)] } });
        expect(one.row['own-calendar'].says)
            .toBe('TrackMaster can read it. It has 1 meeting in the last 14 days. 1 has attendee addresses, and 0 are Teams meetings.');
        expect(one.row['group-calendar'].says).toBe('TrackMaster can read it. It has 1 event in the next 30 days.');
        const many = [];
        for (let i = 0; i < 501; i++) { many.push(meeting(-2, i % 2 === 0, true)); }
        expect((await checked({ graph: { ownEvents: many } })).row['own-calendar'].says)
            .toBe('TrackMaster can read it. It has more than 500 meetings in the last 14 days. Of the first 500, 250 have attendee addresses, and 500 are Teams meetings.');
    });

    test('a person with no picture is not a problem', async function () {
        const result = await checked({ graph: { hasPicture: false } });
        expect(result.row.picture).toMatchObject({ status: 'none', says: 'Microsoft Graph has no picture of you. TrackMaster does not need one.' });
        expect(result.problems).toBe(0);
    });

    test('the group is the one that SharePoint names', async function () {
        const result = await checked();
        expect(result.standIn.requests.map(function (request) { return request.path; })).toContain('/v1.0/groups/' + GROUP_ID + '/calendarView');
    });
});
