/*
This file is part of TrackMaster
tests/sharepoint.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Checks, in a browser, of what the TrackMaster app does with SharePoint: finding the site and
         the signed-in person, what it shows when the sign-in has ended or SharePoint refuses, reading
         and saving rows with TrackMaster.data, and keeping a person's choices in the browser. The
         one stand-in for SharePoint answers the app's requests. The checks also show that nothing
         personal reaches the browser console.
Notes: See README file for documentation and full license information.
       Every name and address here is made up.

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
const { openLocalSite, TENANT_ORIGIN, SITE_URL, PAGE_URL } = require('./local-site');
const { createStandIn, versionText, MASKS } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { PERSON_NAME, watchConsole, everyConsoleLine, appLines, appHasStarted, callApp } = require('./page-tools');

// The signed-in person of a stand-in that a check did not change, and the address of their picture.
const PERSON_ACCOUNT = 'pat@example.org';
const PICTURE_ADDRESS = SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org';
// What must never be in a line of the browser console: the person's name, their account in both
// of its spellings, a word of their login name, and the name of the picture page.
const PERSONAL_TEXT = [PERSON_NAME, PERSON_ACCOUNT, 'pat%40example.org', 'membership', 'userphoto'];
// The checks that depend on how the app finds the site run on both kinds of page.
const KINDS_OF_PAGE = [
    { title: 'on a page without the page object', pageObject: false },
    { title: 'on a page with the page object', pageObject: true }
];
// The made-up list of the checks of TrackMaster.data, and a title that has the characters
// that could change the meaning of an address.
const LIST_NAME = 'tmExample';
const LIST_ADDRESS = '/Lists/' + LIST_NAME;
const HARD_TITLE = 'O\'Brien & Sons #1 50%+';
const ROWS_PATH = '/sites/example-site/_api/web/GetList(@a)/items';
// SharePoint's own text for a refused request, with an account in it twice.
const REFUSED_TEXT = 'Access denied for i:0#.f|membership|pat@example.org. Ask pat@example.org to request access.';

// Expects that no line of the browser console has anything personal in it.
function expectNothingPersonal(lines) {
    lines.forEach(function (line) {
        PERSONAL_TEXT.forEach(function (personal) {
            expect(line.toLowerCase(), 'A console line has "' + personal + '" in it').not.toContain(personal.toLowerCase());
        });
    });
}

// Creates a stand-in whose first site has the made-up list, with 13 rows. Row 7 has the hard title.
function standInWithList(options) {
    const standIn = createStandIn(options);
    const rows = [];
    for (let number = 1; number <= 13; number++) {
        rows.push({ Title: number === 7 ? HARD_TITLE : 'Example row ' + number, Status: number % 2 === 0 ? 'Done' : 'New' });
    }
    const list = standIn.addList(LIST_ADDRESS, { columns: ['Title', 'Status', 'Amount'], rows: rows });
    return { standIn: standIn, list: list };
}

// Returns how many requests the stand-in answered for one method and one path.
function countOf(standIn, method, path) {
    return standIn.requests.filter(function (request) {
        return request.method === method && request.path.toLowerCase() === path.toLowerCase();
    }).length;
}

// Waits long enough for a request that the app should not send to show up if it were sent.
function shortWait(page) {
    return page.evaluate(function () { return new Promise(function (resolve) { setTimeout(resolve, 300); }); });
}

// What a person reads when the app itself asked for something that cannot be done. The error's
// own message has the reason, for the developer.
const MISTAKE_MESSAGE = 'TrackMaster could not do this, because of a mistake in the app. ' +
    'Contact your administrator.';

test.describe('The site and the signed-in person', function () {
    for (const kind of KINDS_OF_PAGE) {
        test('TrackMaster.core gives the site and the five values of the person, and the console gets nothing, ' + kind.title, async function ({ page }) {
            const lines = everyConsoleLine(page);
            const standIn = await openLocalSite(page, { pageObject: kind.pageObject });
            await appHasStarted(page);

            expect(await callApp(page, 'core.site')).toEqual({ ok: true, value: SITE_URL });
            const person = { id: 7, name: PERSON_NAME, account: PERSON_ACCOUNT, picture: PICTURE_ADDRESS, isSiteOwner: false };
            expect(await callApp(page, 'core.me')).toEqual({ ok: true, value: person });
            // A second start and more calls of me ask SharePoint nothing more.
            expect(await callApp(page, 'core.start')).toEqual({ ok: true, value: undefined });
            expect(await callApp(page, 'core.me')).toEqual({ ok: true, value: person });
            expect(countOf(standIn, 'POST', '/sites/example-site/_api/contextinfo')).toBe(1);
            expect(countOf(standIn, 'GET', '/sites/example-site/_api/web/currentuser')).toBe(1);
            // A screen that changes what me gave does not change what the app keeps.
            const kept = await page.evaluate(async function () {
                const first = await window.TrackMaster.core.me();
                first.name = 'Changed';
                first.isSiteOwner = true;
                const second = await window.TrackMaster.core.me();
                return [second.name, second.isSiteOwner];
            });
            expect(kept).toEqual([PERSON_NAME, false]);

            expect(lines).toEqual([]);
        });
    }

    test('a second call of start gives the same promise', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        expect(await page.evaluate(function () {
            return window.TrackMaster.core.start() === window.TrackMaster.core.start();
        })).toBe(true);
    });

    test('a person with no email address gets their picture by sign-in name', async function ({ page }) {
        const standIn = createStandIn({ person: { Email: '', LoginName: 'i:0#.f|membership|Pat.Example@Example.org' } });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page);
        const person = (await callApp(page, 'core.me')).value;
        expect(person.account).toBe('pat.example@example.org');
        expect(person.picture).toBe(SITE_URL + '/_layouts/15/userphoto.aspx?size=M&accountname=pat.example%40example.org');
    });

    test('a person with no display name is shown by their sign-in name', async function ({ page }) {
        const standIn = createStandIn({ person: { Title: '' } });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page, PERSON_ACCOUNT);
    });

    test('a display name of spaces only is shown by the sign-in name, and a name is shown as it is', async function ({ page }) {
        await openLocalSite(page, { standIn: createStandIn({ person: { Title: '   ' } }) });
        await appHasStarted(page, PERSON_ACCOUNT);
        await openLocalSite(page, { standIn: createStandIn({ person: { Title: 'Pat Example Jr.' } }) });
        await appHasStarted(page, 'Pat Example Jr.');
        // The words before the name are for screen readers only.
        expect(await page.locator('#trackmaster-app .tm-person-text').textContent()).toBe('Signed in as Pat Example Jr.');
    });

    test('a name that looks like markup shows as those characters, and no dialog opens', async function ({ page }) {
        const markupName = '<img src=x onerror=alert(1)>';
        const dialogs = [];
        page.on('dialog', function (dialog) {
            dialogs.push(dialog.message());
            return dialog.dismiss();
        });
        const problems = watchConsole(page);
        const standIn = createStandIn({ person: { Title: markupName } });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page, markupName);

        // The only image is the person's picture, and the name added no element.
        const pictures = page.locator('#trackmaster-app img');
        await expect(pictures).toHaveCount(1);
        await expect(pictures).toHaveAttribute('src', PICTURE_ADDRESS);
        expect(await page.locator('#trackmaster-app .tm-person-text').evaluate(function (element) {
            return element.querySelectorAll('img, script').length;
        })).toBe(0);
        await shortWait(page);
        expect(dialogs).toEqual([]);
        expect(problems).toEqual([]);
    });

    test('shows the name without a broken image when the picture does not load', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openLocalSite(page, { open: false });
        await page.route(TENANT_ORIGIN + '/**/_layouts/15/userphoto.aspx*', function (route) {
            return route.fulfill({ status: 404, contentType: 'text/html; charset=utf-8', body: '<!DOCTYPE html><title>Not found</title>' });
        });
        await page.goto(PAGE_URL);
        await appHasStarted(page);
        await expect(page.locator('#trackmaster-app img')).toHaveCount(0);
        await expect(page.locator('#trackmaster-app .tm-person-name')).toBeVisible();
        // The browser writes its own line for the picture that did not load. The text of that line
        // names no person. The browser attaches the picture's address to it, which the app cannot stop.
        // The app then needs a token for Microsoft Graph, and SharePoint refuses to give this page one.
        await expect.poll(function () { return appLines(lines); }).toEqual(['TrackMaster: a request to SharePoint failed (not-available, HTTP 403).']);
        expectNothingPersonal(lines);
    });

    const owners = [
        { title: 'an administrator of the site collection', options: { person: { IsSiteAdmin: true } }, isOwner: true, groupReads: 0 },
        { title: 'a person with Full Control', options: { siteMask: MASKS.fullControl }, isOwner: true, groupReads: 0 },
        { title: 'a person in the owners group', options: { owners: [3, 7] }, isOwner: true, groupReads: 1 },
        { title: 'a member', options: {}, isOwner: false, groupReads: 1 },
        { title: 'a member who may not read the owners group', options: { ownersGroupReadable: false }, isOwner: false, groupReads: 1 }
    ];
    for (const item of owners) {
        test('says whether the person is a site owner: ' + item.title, async function ({ page }) {
            const lines = everyConsoleLine(page);
            const standIn = createStandIn(item.options);
            await openLocalSite(page, { standIn: standIn });
            await appHasStarted(page);
            // The sidebar has a Settings button for a site owner only.
            await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(item.isOwner ? 1 : 0);
            expect((await callApp(page, 'core.me')).value.isSiteOwner).toBe(item.isOwner);
            // The three checks run in order, and stop at the first that says yes.
            expect(countOf(standIn, 'GET', '/sites/example-site/_api/web/associatedownergroup/users')).toBe(item.groupReads);
            // A read of the owners group that SharePoint refuses is not a failure, so the app writes no line.
            expect(appLines(lines)).toEqual([]);
            expectNothingPersonal(lines);
        });
    }
});

test.describe('A request that fails', function () {
    const signIns = [
        { title: 'HTTP 401', how: '401', line: 'TrackMaster: a request to SharePoint failed (signed-out, HTTP 401).',
          message: 'SharePoint did not accept your sign-in (HTTP 401). Sign in to SharePoint again, then reload this page.' },
        { title: 'a sign-in page', how: 'page', line: 'TrackMaster: a request to SharePoint failed (not-data, HTTP 200).',
          message: 'SharePoint answered with a page in place of data (HTTP 200). Sign in to SharePoint again, then reload this page.' }
    ];
    for (const kind of KINDS_OF_PAGE) {
        for (const item of signIns) {
            test('says to sign in again and reload when the sign-in has ended with ' + item.title + ', ' + kind.title, async function ({ page }) {
                const lines = everyConsoleLine(page);
                const standIn = createStandIn();
                standIn.signOut(item.how);
                await openLocalSite(page, { standIn: standIn, pageObject: kind.pageObject });

                // The word before the message is for screen readers.
                await expect(page.getByRole('alert')).toHaveText('Error: TrackMaster could not find out who is signed in. ' + item.message);
                await expect(page.getByRole('status')).toHaveCount(0);
                await expect(page.locator('#trackmaster-app img')).toHaveCount(0);
                // The request is not sent again, because a page cannot sign in again.
                await shortWait(page);
                expect(standIn.requests).toEqual([{ method: 'POST', path: '/sites/example-site/_api/contextinfo' }]);
                // The console line has the kind and the status only.
                expect(appLines(lines)).toEqual([item.line]);
                expectNothingPersonal(lines);

                // A start that failed can be called again, once the person has signed in.
                standIn.signIn();
                expect(await callApp(page, 'core.start')).toEqual({ ok: true, value: undefined });
                expect((await callApp(page, 'core.me')).value.name).toBe(PERSON_NAME);
            });
        }
    }

    test('says to sign in again when the sign-in ends after the app has started, and does not send the change again', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const read = (await callApp(page, 'data.row', [LIST_NAME, 1])).value;
        made.standIn.signOut('401');
        const before = made.standIn.requests.length;

        const saved = await callApp(page, 'data.save', [LIST_NAME, 1, { Title: 'Saved after the sign-in ended' }, read.version]);
        expect([saved.ok, saved.kind, saved.status]).toEqual([false, 'signed-out', 401]);
        expect(saved.userMessage).toBe('SharePoint did not accept your sign-in (HTTP 401). Sign in to SharePoint again, then reload this page.');
        await shortWait(page);
        expect(made.standIn.requests.slice(before)).toEqual([{ method: 'MERGE', path: ROWS_PATH + '(1)' }]);
        expect(made.list.rows[0].values.Title).toBe('Example row 1');
        expect(appLines(lines)).toEqual(['TrackMaster: a request to SharePoint failed (signed-out, HTTP 401).']);
    });

    test('a call before the app has found the site is not sent, and says what to do', async function ({ page }) {
        const standIn = createStandIn();
        standIn.signOut('401');
        await openLocalSite(page, { standIn: standIn });
        await expect(page.getByRole('alert')).toBeVisible();
        const before = standIn.requests.length;

        const site = await callApp(page, 'core.site');
        expect(site.ok).toBe(false);
        expect(site.userMessage).toBe('TrackMaster has not found this site yet. Reload this page. ' +
            'If this message shows again, contact your administrator.');
        const request = await callApp(page, 'core.request', [{ path: '/_api/web' }]);
        expect([request.ok, request.kind, request.userMessage]).toEqual([false, 'not-sent', site.userMessage]);
        const rows = await callApp(page, 'data.rows', [LIST_NAME, { select: ['Id'] }]);
        expect([rows.ok, rows.kind, rows.userMessage]).toEqual([false, 'not-sent', site.userMessage]);
        expect(standIn.requests.length).toBe(before);
    });

    test('shows no account, on the page or in the console, when SharePoint refuses the start', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const standIn = createStandIn();
        standIn.failNext(403, REFUSED_TEXT);
        await openLocalSite(page, { standIn: standIn });

        await expect(page.getByRole('alert')).toHaveText('Error: TrackMaster could not find out who is signed in. SharePoint did ' +
            'not allow the request (HTTP 403). You may not have permission for it. Ask a site owner to check.');
        const shown = await page.locator('#trackmaster-app').innerText();
        expect(shown).not.toContain(PERSON_ACCOUNT);
        expect(shown).not.toContain('membership');
        expect(appLines(lines)).toEqual(['TrackMaster: a request to SharePoint failed (refused, HTTP 403).']);
        expectNothingPersonal(lines);
    });

    test('gives a message with no account, and one console line with the status only, when SharePoint refuses a request', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const standIn = await openLocalSite(page);
        await appHasStarted(page);
        expect(lines).toEqual([]);

        for (const name of ['core.request', 'core.send', 'core.readAll']) {
            standIn.failNext(403, REFUSED_TEXT);
            const result = await callApp(page, name, [{ path: '/_api/web?$top=1' }]);
            expect(result.ok).toBe(false);
            expect([result.name, result.kind, result.status]).toEqual(['SPDevError', 'refused', 403]);
            expect(result.userMessage).toBe('SharePoint did not allow the request (HTTP 403). You may not have permission for it. ' +
                'Ask a site owner to check.');
            expect(result.userMessage).toBe(result.message);
            // The library keeps SharePoint's own text apart, with each account replaced.
            expect(result.detail).toBe('Access denied for the account Ask the account to request access.');
        }
        expect(appLines(lines)).toEqual([
            'TrackMaster: a request to SharePoint failed (refused, HTTP 403).',
            'TrackMaster: a request to SharePoint failed (refused, HTTP 403).',
            'TrackMaster: a request to SharePoint failed (refused, HTTP 403).'
        ]);
        expectNothingPersonal(lines);
    });

    test('refuses an address outside this site before it is sent', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const standIn = await openLocalSite(page);
        await appHasStarted(page);
        const before = standIn.requests.length;
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });

        const elsewhere = [
            { path: '/_api/web', site: 'https://example.org/sites/example-site' },
            { path: '/_api/../../other-site/_api/web' },
            { path: '/SitePages/trackmaster.aspx' }
        ];
        for (const options of elsewhere) {
            const result = await callApp(page, 'core.request', [options]);
            expect([result.ok, result.kind, result.status]).toEqual([false, 'not-sent', 0]);
            expect(result.userMessage).toContain('The request was not sent, because');
        }
        expect(requested).toEqual([]);
        expect(standIn.requests.length).toBe(before);
        expect(appLines(lines)).toEqual([
            'TrackMaster: a request to SharePoint failed (not-sent, no HTTP status).',
            'TrackMaster: a request to SharePoint failed (not-sent, no HTTP status).',
            'TrackMaster: a request to SharePoint failed (not-sent, no HTTP status).'
        ]);
    });

    test('reads a subsite when a call names it', async function ({ page }) {
        const standIn = await openLocalSite(page);
        await appHasStarted(page);
        const subsite = await callApp(page, 'core.request', [{ site: SITE_URL + '/team-a', path: '/_api/web' }]);
        expect(subsite.ok).toBe(true);
        expect(subsite.value.Title).toBe('Team A');
        const own = await callApp(page, 'core.request', [{ path: '/_api/web' }]);
        expect(own.value.Title).toBe('Example Site');
        expect(countOf(standIn, 'GET', '/sites/example-site/team-a/_api/web')).toBe(1);
    });

    test('waits and sends the request again when SharePoint is busy', async function ({ page }) {
        const standIn = createStandIn();
        // One busy answer, which asks for a wait of 1 second. The library waits 2 seconds, its shortest wait.
        standIn.busyFor(1, 1);
        // The time at which the page sent each request for the site.
        const sentAt = [];
        page.on('request', function (request) {
            if (request.url().endsWith('/sites/example-site/_api/contextinfo')) { sentAt.push(Date.now()); }
        });
        await openLocalSite(page, { standIn: standIn });
        await appHasStarted(page);
        expect(countOf(standIn, 'POST', '/sites/example-site/_api/contextinfo')).toBe(2);
        expect(sentAt).toHaveLength(2);
        // A little less than 2 seconds is allowed, because the two times are read outside the page.
        expect(sentAt[1] - sentAt[0]).toBeGreaterThanOrEqual(1900);
    });

    test('gets a new request digest once when the first one has run out', async function ({ page }) {
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        made.standIn.expireDigests();
        const before = made.standIn.requests.length;
        const added = await callApp(page, 'data.add', [LIST_NAME, { Title: 'Added after the digest ran out' }]);
        expect(added.ok).toBe(true);
        expect(added.value.row.Id).toBe(14);
        expect(made.list.rows).toHaveLength(14);
        // The add that SharePoint refused, one request for a new digest, and the add again.
        expect(made.standIn.requests.slice(before)).toEqual([
            { method: 'POST', path: ROWS_PATH },
            { method: 'POST', path: '/sites/example-site/_api/contextinfo' },
            { method: 'POST', path: ROWS_PATH }
        ]);
    });

    test('quoted, idOf, and listPath are the shared library\'s functions', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        expect(await callApp(page, 'core.quoted', [HARD_TITLE]))
            .toEqual({ ok: true, value: '\'O\'\'Brien%20%26%20Sons%20%231%2050%25%2B\'' });
        expect(await callApp(page, 'core.idOf', ['214'])).toEqual({ ok: true, value: 214 });
        for (const notAnId of [0, -1, 1.5, '1)', '1 or 1', null, '']) {
            const result = await callApp(page, 'core.idOf', [notAnId]);
            expect([result.ok, result.kind]).toEqual([false, 'not-sent']);
            expect(result.userMessage).toContain('The request was not sent, because');
        }
        expect(await callApp(page, 'core.listPath', [{ list: LIST_ADDRESS, rest: '/items', query: '$top=5' }])).toEqual({
            ok: true, value: '/_api/web/GetList(@a)/items?@a=\'%2Fsites%2Fexample-site%2FLists%2FtmExample\'&$top=5'
        });
    });
});

test.describe('TrackMaster.data', function () {
    for (const kind of KINDS_OF_PAGE) {
        test('rows reads every page of a list, ' + kind.title, async function ({ page }) {
            const lines = everyConsoleLine(page);
            const made = standInWithList();
            await openLocalSite(page, { standIn: made.standIn, pageObject: kind.pageObject });
            await appHasStarted(page);

            const read = await callApp(page, 'data.rows', [LIST_NAME, { select: ['Id', 'Title'], top: 5 }]);
            expect(read.ok).toBe(true);
            expect(read.value).toHaveLength(13);
            expect(read.value.map(function (row) { return row.Id; })).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
            expect(read.value[6]).toEqual({ Id: 7, Title: HARD_TITLE });
            // Three pages of 5, 5, and 3 rows.
            expect(countOf(made.standIn, 'GET', ROWS_PATH)).toBe(3);

            // With no page size, one page holds every row.
            const whole = await callApp(page, 'data.rows', [LIST_NAME, { select: ['Id'] }]);
            expect(whole.value).toHaveLength(13);
            expect(countOf(made.standIn, 'GET', ROWS_PATH)).toBe(4);
            // The text of a row never reaches the console.
            expect(lines).toEqual([]);
        });
    }

    test('where finds the row whose title has an apostrophe, an ampersand, a number sign, a percent sign, and a plus sign', async function ({ page }) {
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);

        const byTitle = await callApp(page, 'data.rows', [LIST_NAME, {
            select: ['Id', 'Title', 'Status'], where: [{ column: 'Title', is: 'eq', value: HARD_TITLE }]
        }]);
        expect(byTitle).toEqual({ ok: true, value: [{ Id: 7, Title: HARD_TITLE, Status: 'New' }] });

        // Two conditions are joined with "and".
        const both = await callApp(page, 'data.rows', [LIST_NAME, {
            select: ['Id'], where: [{ column: 'Title', is: 'eq', value: HARD_TITLE }, { column: 'Status', is: 'eq', value: 'New' }]
        }]);
        expect(both).toEqual({ ok: true, value: [{ Id: 7 }] });
        const neither = await callApp(page, 'data.rows', [LIST_NAME, {
            select: ['Id'], where: [{ column: 'Title', is: 'eq', value: HARD_TITLE }, { column: 'Status', is: 'eq', value: 'Done' }]
        }]);
        expect(neither).toEqual({ ok: true, value: [] });
        // A number goes in as it is.
        const byId = await callApp(page, 'data.rows', [LIST_NAME, { select: ['Title'], where: [{ column: 'Id', is: 'eq', value: 7 }] }]);
        expect(byId).toEqual({ ok: true, value: [{ Title: HARD_TITLE }] });
        // A value that tries to end the quoted text and add a condition finds nothing.
        const injected = await callApp(page, 'data.rows', [LIST_NAME, {
            select: ['Id'], where: [{ column: 'Title', is: 'eq', value: 'x\' or Id eq 1 or Title eq \'x' }]
        }]);
        expect(injected).toEqual({ ok: true, value: [] });
    });

    test('rows writes each kind of value, the order, and the page size into the address, with no space in it', async function ({ page }) {
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });

        // The stand-in knows only eq, so it answers HTTP 400. The check is of the address that was sent.
        const result = await callApp(page, 'data.rows', [LIST_NAME, {
            select: ['Id', 'Title', 'Manager/Title', 'Manager/Id'],
            where: [
                { column: 'Amount', is: 'gt', value: 2.5 },
                { column: 'Amount', is: 'le', value: -3 },
                { column: 'Status', is: 'ne', value: null },
                { column: 'Active', is: 'eq', value: true },
                { column: 'Hidden_x0020_Flag', is: 'eq', value: false },
                { column: 'Created', is: 'ge', value: new Date(Date.UTC(2026, 11, 11, 15, 30, 0)) },
                { column: 'Title', is: 'lt', value: 'N & M' }
            ],
            orderBy: 'Title desc',
            top: 50
        }]);
        expect([result.ok, result.kind, result.status]).toEqual([false, 'failed', 400]);
        expect(result.userMessage).toBe('SharePoint could not do what was asked (HTTP 400). Try again. ' +
            'If this message shows again, contact your administrator.');
        expect(requested).toHaveLength(1);
        // The browser writes each apostrophe of a query as %27. Everything else is as the app built it.
        expect(requested[0].replace(/%27/g, '\'')).toBe(SITE_URL + '/_api/web/GetList(@a)/items' +
            '?@a=\'%2Fsites%2Fexample-site%2FLists%2FtmExample\'' +
            '&$select=Id,Title,Manager/Title,Manager/Id&$expand=Manager' +
            '&$filter=Amount%20gt%202.5%20and%20Amount%20le%20-3%20and%20Status%20ne%20null%20and%20Active%20eq%201' +
            '%20and%20Hidden_x0020_Flag%20eq%200%20and%20Created%20ge%20datetime\'2026-12-11T15%3A30%3A00.000Z\'' +
            '%20and%20Title%20lt%20\'N%20%26%20M\'' +
            '&$orderby=Title%20desc&$top=50');
        expect(requested[0]).not.toMatch(/\s/);
    });

    test('add, row, save, and recycle work in that order', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const changes = [];
        page.on('request', function (request) {
            if (request.method() === 'POST' && request.url().indexOf('/items') !== -1) {
                changes.push({ url: request.url(), headers: request.headers(), body: request.postData() });
            }
        });

        const added = await callApp(page, 'data.add', [LIST_NAME, { Title: HARD_TITLE, Status: 'New' }]);
        expect(added).toEqual({ ok: true, value: { row: { Id: 14, Title: HARD_TITLE, Status: 'New', Amount: null }, version: versionText(14, 1) } });

        const read = await callApp(page, 'data.row', [LIST_NAME, 14]);
        expect(read).toEqual(added);
        const some = await callApp(page, 'data.row', [LIST_NAME, '14', ['Id', 'Status']]);
        expect(some).toEqual({ ok: true, value: { row: { Id: 14, Status: 'New' }, version: versionText(14, 1) } });

        const saved = await callApp(page, 'data.save', [LIST_NAME, 14, { Status: 'Done', Amount: 12.5 }, read.value.version]);
        expect(saved).toEqual({ ok: true, value: { version: versionText(14, 2) } });
        // Only the columns in the change changed.
        expect(made.list.rows[13].values).toEqual({ Title: HARD_TITLE, Status: 'Done', Amount: 12.5 });
        expect((await callApp(page, 'data.row', [LIST_NAME, 14, ['Status']])).value).toEqual({ row: { Status: 'Done' }, version: versionText(14, 2) });

        const recycled = await callApp(page, 'data.recycle', [LIST_NAME, 14, saved.value.version]);
        expect(recycled).toEqual({ ok: true, value: undefined });
        expect(made.standIn.recycleBin).toEqual([{ list: LIST_ADDRESS, Id: 14, Title: HARD_TITLE }]);
        expect(made.list.rows).toHaveLength(13);
        expect(lines).toEqual([]);

        // The row is gone, and the app says so.
        const gone = await callApp(page, 'data.row', [LIST_NAME, 14]);
        expect([gone.ok, gone.kind, gone.status]).toEqual([false, 'not-found', 404]);
        expect(gone.userMessage).toContain('SharePoint did not find what was asked for (HTTP 404).');
        expect(appLines(lines)).toEqual(['TrackMaster: a request to SharePoint failed (not-found, HTTP 404).']);
        expectNothingPersonal(lines);

        // The new row and the change went in the small form, with no type named. The change and
        // the move to the recycle bin sent the version that was read. The move is a POST to
        // recycle(), because a DELETE removed a row for good on a test site.
        expect(changes).toHaveLength(3);
        expect(changes[0].headers['content-type']).toBe('application/json;odata=nometadata');
        expect(JSON.parse(changes[0].body)).toEqual({ Title: HARD_TITLE, Status: 'New' });
        expect(changes[1].headers['content-type']).toBe('application/json;odata=nometadata');
        expect([changes[1].headers['x-http-method'], changes[1].headers['if-match']]).toEqual(['MERGE', versionText(14, 1)]);
        expect(JSON.parse(changes[1].body)).toEqual({ Status: 'Done', Amount: 12.5 });
        expect(changes[2].url).toContain('/items(14)/recycle()?@a=');
        expect([changes[2].headers['x-http-method'], changes[2].headers['if-match']]).toEqual([undefined, versionText(14, 2)]);
        expect(changes[2].body).toBeNull();
    });

    test('save with an old version says that someone else saved first, and changes nothing', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);

        const read = (await callApp(page, 'data.row', [LIST_NAME, 3])).value;
        // Another person saves the row in the meantime.
        made.list.rows[2].values.Title = 'Saved by another person';
        made.list.rows[2].version = 2;
        const before = made.standIn.requests.length;

        const saved = await callApp(page, 'data.save', [LIST_NAME, 3, { Title: 'Saved too late' }, read.version]);
        expect([saved.ok, saved.name, saved.kind, saved.status]).toEqual([false, 'SPDevError', 'changed', 412]);
        expect(saved.userMessage).toBe('Someone else changed this row first (HTTP 412). Nothing was saved. ' +
            'Read the row again, then decide what to save.');
        expect(made.list.rows[2].values.Title).toBe('Saved by another person');
        expect(made.list.rows[2].version).toBe(2);
        // The change was sent once, and not again.
        expect(made.standIn.requests.length).toBe(before + 1);

        // recycle() ignores the version it is sent, as on a test site, so the app compares the
        // row's version first. It reads the row, sees another version, and moves nothing.
        const beforeRecycle = made.standIn.requests.length;
        const recycled = await callApp(page, 'data.recycle', [LIST_NAME, 3, read.version]);
        expect([recycled.ok, recycled.name, recycled.kind, recycled.status]).toEqual([false, 'TrackMasterError', 'changed', 0]);
        expect(recycled.userMessage).toBe('Someone else changed this row after you opened it. Nothing was removed. ' +
            'Open the row again, then decide whether to remove it.');
        expect(made.standIn.requests.slice(beforeRecycle)).toEqual([{ method: 'GET', path: ROWS_PATH + '(3)' }]);
        expect(made.list.rows).toHaveLength(13);
        expect(made.standIn.recycleBin).toEqual([]);
        // The app's own check writes no line to the console. The refused save wrote one.
        expect(appLines(lines)).toEqual(['TrackMaster: a request to SharePoint failed (changed, HTTP 412).']);
        expectNothingPersonal(lines);

        // With the version that the row has now, the row moves to the recycle bin.
        const current = (await callApp(page, 'data.row', [LIST_NAME, 3, ['Id']])).value;
        expect(await callApp(page, 'data.recycle', [LIST_NAME, 3, current.version])).toEqual({ ok: true, value: undefined });
        expect(made.standIn.recycleBin).toEqual([{ list: LIST_ADDRESS, Id: 3, Title: 'Saved by another person' }]);
    });

    test('recycle counts two forms of the same version as the same, and another number or another row\'s version as a change', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        // The version of row 5 with W/ in front is the same version, so the row moves to the
        // recycle bin.
        expect(await callApp(page, 'data.recycle', [LIST_NAME, 5, 'W/' + versionText(5, 1)])).toEqual({ ok: true, value: undefined });
        expect(made.standIn.recycleBin).toEqual([{ list: LIST_ADDRESS, Id: 5, Title: 'Example row 5' }]);
        // Another number is another version, so nothing moves.
        const refused = await callApp(page, 'data.recycle', [LIST_NAME, 6, versionText(6, 2)]);
        expect([refused.ok, refused.kind, refused.status]).toEqual([false, 'changed', 0]);
        expect(made.list.rows).toHaveLength(12);
        // The version of another row, with the same number and another ID, is not the version
        // of this row. The app reads the row once, sees the difference, and moves nothing.
        const beforeOtherRow = made.standIn.requests.length;
        const otherRow = await callApp(page, 'data.recycle', [LIST_NAME, 8, versionText(9, 1)]);
        expect([otherRow.ok, otherRow.name, otherRow.kind, otherRow.status]).toEqual([false, 'TrackMasterError', 'changed', 0]);
        expect(otherRow.userMessage).toBe('Someone else changed this row after you opened it. Nothing was removed. ' +
            'Open the row again, then decide whether to remove it.');
        expect(made.standIn.requests.slice(beforeOtherRow)).toEqual([{ method: 'GET', path: ROWS_PATH + '(8)' }]);
        expect(made.list.rows).toHaveLength(12);
        expect(made.standIn.recycleBin).toEqual([{ list: LIST_ADDRESS, Id: 5, Title: 'Example row 5' }]);
        // The app's own check writes no line to the console.
        expect(appLines(lines)).toEqual([]);
        expectNothingPersonal(lines);
    });

    test('save gives no version, and reads nothing more, when the answer to the change has none', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList({ saveGivesVersion: false });
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const before = made.standIn.requests.length;

        // A second request for the version could give the version of another person's later
        // save, so the app sends none. The screen reads the row before its next change.
        const saved = await callApp(page, 'data.save', [LIST_NAME, 2, { Status: 'New' }, versionText(2, 1)]);
        expect(saved).toEqual({ ok: true, value: { version: null } });
        expect(made.list.rows[1].values.Status).toBe('New');
        expect(made.standIn.requests.slice(before)).toEqual([{ method: 'MERGE', path: ROWS_PATH + '(2)' }]);
        // A read of the row gives the version that the next change needs.
        const read = await callApp(page, 'data.row', [LIST_NAME, 2, ['Id', 'Status']]);
        expect(read.value.version).toBe(versionText(2, 2));
        const again = await callApp(page, 'data.save', [LIST_NAME, 2, { Status: 'Done' }, read.value.version]);
        expect(again).toEqual({ ok: true, value: { version: null } });
        expect(made.list.rows[1].values.Status).toBe('Done');
        expect(lines).toEqual([]);
    });

    test('save with no column to change rejects and sends nothing', async function ({ page }) {
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const before = made.standIn.requests.length;
        const saved = await callApp(page, 'data.save', [LIST_NAME, 1, {}, versionText(1, 1)]);
        expect([saved.ok, saved.kind, saved.userMessage]).toEqual([false, 'not-sent', MISTAKE_MESSAGE]);
        expect(saved.message).toBe('TrackMaster did not send a request, because a change needs at least one column to change.');
        expect(made.standIn.requests.length).toBe(before);
        expect(made.list.rows[0].version).toBe(1);
    });

    test('save and recycle with no version reject and send nothing', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const before = made.standIn.requests.length;
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });

        const message = 'TrackMaster did not send a request, because a change needs the version of the row that the person ' +
            'started from.';
        // A browser removes the spaces around the value of a header, so ' *' would arrive as *,
        // which replaces the row whatever its version is.
        for (const version of [undefined, null, '', '*', ' *', '* ', '   ', 1, { overwrite: true }]) {
            const saved = await callApp(page, 'data.save', [LIST_NAME, 1, { Title: 'Replaced' }, version]);
            expect([saved.ok, saved.kind, saved.status, saved.message, saved.userMessage])
                .toEqual([false, 'not-sent', 0, message, MISTAKE_MESSAGE]);
            const recycled = await callApp(page, 'data.recycle', [LIST_NAME, 1, version]);
            expect([recycled.ok, recycled.kind, recycled.status, recycled.message, recycled.userMessage])
                .toEqual([false, 'not-sent', 0, message, MISTAKE_MESSAGE]);
        }
        expect(requested).toEqual([]);
        expect(made.standIn.requests.length).toBe(before);
        expect(made.list.rows[0].values.Title).toBe('Example row 1');
        expect(made.list.rows).toHaveLength(13);
        expect(lines).toEqual([]);
    });

    test('a name that is not a list name rejects and sends nothing', async function ({ page }) {
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const before = made.standIn.requests.length;
        const requested = [];
        page.on('request', function (request) { requested.push(request.url()); });

        const message = 'TrackMaster did not send a request, because the name of a list must have letters and digits only, ' +
            'start with a letter, and have at most 64 characters, such as tmPeople.';
        const names = ['x/../y', 'Members\')', '', '1tmExample', 'tm Example', 'tmExample?$top=1', '/Lists/tmExample',
            'tmExample/items(1)', 'tm_Example', 'a'.repeat(65), null, undefined, 7, ['tmExample'], { name: 'tmExample' }];
        for (const name of names) {
            const calls = [
                ['data.rows', [name, { select: ['Id'] }]],
                ['data.row', [name, 1]],
                ['data.add', [name, { Title: 'New' }]],
                ['data.save', [name, 1, { Title: 'New' }, versionText(1, 1)]],
                ['data.recycle', [name, 1, versionText(1, 1)]]
            ];
            for (const call of calls) {
                const result = await callApp(page, call[0], call[1]);
                expect([result.ok, result.name, result.kind, result.message, result.userMessage], call[0] + ' with the name ' + String(name))
                    .toEqual([false, 'TrackMasterError', 'not-sent', message, MISTAKE_MESSAGE]);
            }
        }
        expect(requested).toEqual([]);
        // The longest name that is allowed is a name, and SharePoint answers that it has no such list.
        const longest = await callApp(page, 'data.rows', ['a'.repeat(64), { select: ['Id'] }]);
        expect([longest.ok, longest.kind]).toEqual([false, 'not-found']);
        expect(made.standIn.requests.length).toBe(before + 1);
        expect(made.list.rows).toHaveLength(13);
    });

    test('a column name, a condition, an order, a page size, an ID, or a value that is not in its form rejects and sends nothing', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const made = standInWithList();
        await openLocalSite(page, { standIn: made.standIn });
        await appHasStarted(page);
        const before = made.standIn.requests.length;

        const queries = [
            undefined, {}, { select: [] }, { select: 'Id,Title' }, { select: ['First Name'] }, { select: ['Id,Title'] },
            { select: ['Title&$top=1'] }, { select: ['Manager/Title/Id'] }, { select: ['Id', 7] }, { select: ['*'] },
            { select: ['Id'], where: { column: 'Title', is: 'eq', value: 'x' } },
            { select: ['Id'], where: [{ column: 'First Name', is: 'eq', value: 'x' }] },
            { select: ['Id'], where: [{ column: 'Title', is: 'like', value: 'x' }] },
            { select: ['Id'], where: [{ column: 'Title', is: 'eq' }] },
            { select: ['Id'], where: [{ column: 'Title', is: 'eq', value: { text: 'x' } }] },
            { select: ['Id'], where: [{ column: 'Title', is: 'eq', value: ['x'] }] },
            { select: ['Id'], where: [{ column: 'Amount', is: 'eq', value: Infinity }] },
            { select: ['Id'], where: [{ column: 'Amount', is: 'eq', value: 1e21 }] },
            { select: ['Id'], where: ['Title eq 1'] },
            { select: ['Id'], orderBy: 'Title asc' }, { select: ['Id'], orderBy: 'Title desc,Id' }, { select: ['Id'], orderBy: 7 },
            { select: ['Id'], top: 0 }, { select: ['Id'], top: 5001 }, { select: ['Id'], top: 2.5 }, { select: ['Id'], top: '5' },
            { select: ['Id'], filter: 'Id eq 1' }, ['Id']
        ];
        for (const query of queries) {
            const result = await callApp(page, 'data.rows', [LIST_NAME, query]);
            expect([result.ok, result.kind, result.status], 'rows with the query ' + JSON.stringify(query)).toEqual([false, 'not-sent', 0]);
            expect(result.message).toContain('TrackMaster did not send a request, because');
            expect(result.userMessage).toBe(MISTAKE_MESSAGE);
        }
        // Half of a two-part character, such as half of an emoji, cannot be put into an address.
        const halfCharacter = await callApp(page, 'data.rows', [LIST_NAME, { select: ['Id'], where: [{ column: 'Title', is: 'eq', value: 'Smile \uD83D' }] }]);
        expect([halfCharacter.ok, halfCharacter.kind, typeof halfCharacter.userMessage]).toEqual([false, 'not-sent', 'string']);
        expect(halfCharacter.userMessage).not.toContain('Smile');
        // A date that is not a date is made in the page, because a check cannot pass one to the page.
        const notADate = await page.evaluate(function (list) {
            return window.TrackMaster.data.rows(list, { select: ['Id'], where: [{ column: 'Created', is: 'ge', value: new Date(NaN) }] })
                .then(function () { return 'sent'; }, function (error) { return error.kind; });
        }, LIST_NAME);
        expect(notADate).toBe('not-sent');
        for (const columns of [[], ['First Name'], 'Id', ['Id', null]]) {
            const result = await callApp(page, 'data.row', [LIST_NAME, 1, columns]);
            expect([result.ok, result.kind]).toEqual([false, 'not-sent']);
        }
        for (const id of [0, -1, 1.5, '1)', '1)/recycle', null, undefined, {}]) {
            for (const call of [['data.row', [LIST_NAME, id]], ['data.save', [LIST_NAME, id, { Title: 'x' }, versionText(1, 1)]], ['data.recycle', [LIST_NAME, id, versionText(1, 1)]]]) {
                const result = await callApp(page, call[0], call[1]);
                expect([result.ok, result.kind], call[0] + ' with the ID ' + String(id)).toEqual([false, 'not-sent']);
                expect(typeof result.userMessage).toBe('string');
            }
        }
        const values = [undefined, null, 'Title', 7, ['Title'], new Date(0), { 'First Name': 'Pat' }, { 'Title\'': 'x' },
            { __metadata: { type: 'SP.Data.tmExampleListItem' }, Title: 'x' }];
        for (const value of values) {
            const added = await callApp(page, 'data.add', [LIST_NAME, value]);
            expect([added.ok, added.kind], 'add with the values ' + JSON.stringify(value)).toEqual([false, 'not-sent']);
            const saved = await callApp(page, 'data.save', [LIST_NAME, 1, value, versionText(1, 1)]);
            expect([saved.ok, saved.kind], 'save with the values ' + JSON.stringify(value)).toEqual([false, 'not-sent']);
        }
        expect(made.standIn.requests.length).toBe(before);
        expect(made.list.rows).toHaveLength(13);
        // The shared library refuses a wrong ID, and each refusal gets one console line. None names a value.
        expectNothingPersonal(lines);
        expect(appLines(lines)).toHaveLength(lines.length);
        appLines(lines).forEach(function (line) {
            expect(line).toBe('TrackMaster: a request to SharePoint failed (not-sent, no HTTP status).');
        });
    });
});

test.describe('TrackMaster.core.profile', function () {
    test('a value that was set is read back after the page is opened again, and another person does not see it', async function ({ page }) {
        const lines = everyConsoleLine(page);
        const standIn = await openLocalSite(page);
        await appHasStarted(page);

        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
        const choice = { team: 3, shownColumns: ['Title', 'Status'], narrow: true };
        // set answers true when the browser has the choice for the next visit, and false when it does not.
        expect(await callApp(page, 'core.profile.set', ['current-team', choice])).toEqual({ ok: true, value: true });
        expect(await callApp(page, 'core.profile.set', ['list.sort-order', 'Title desc'])).toEqual({ ok: true, value: true });
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: choice });

        await page.reload();
        await appHasStarted(page);
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: choice });
        expect(await callApp(page, 'core.profile.get', ['list.sort-order'])).toEqual({ ok: true, value: 'Title desc' });
        // The database has one object store, and each key has the site, the person, and the choice.
        const kept = await page.evaluate(function () {
            return new Promise(function (resolve, reject) {
                const opening = window.indexedDB.open('trackmaster:profile');
                opening.addEventListener('error', function () { reject(opening.error); });
                opening.addEventListener('success', function () {
                    const database = opening.result;
                    const stores = Array.from(database.objectStoreNames);
                    const asked = database.transaction(stores[0], 'readonly').objectStore(stores[0]).getAllKeys();
                    asked.addEventListener('success', function () {
                        database.close();
                        resolve({ stores: stores, keys: asked.result });
                    });
                });
            });
        });
        expect(kept.stores).toHaveLength(1);
        expect(kept.keys).toEqual([[SITE_URL, 7, 'current-team'], [SITE_URL, 7, 'list.sort-order']]);
        // The name of everything the app keeps in the browser starts with trackmaster:.
        const names = await page.evaluate(async function () {
            return (await window.indexedDB.databases()).map(function (database) { return database.name; });
        });
        expect(names).toEqual(['trackmaster:profile']);

        // Another person signs in on the same browser.
        standIn.person.Id = 8;
        standIn.person.Title = 'Sam Example';
        await page.reload();
        await appHasStarted(page, 'Sam Example');
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
        expect(await callApp(page, 'core.profile.set', ['current-team', { team: 5 }])).toEqual({ ok: true, value: true });

        // The first person still has their own choice, and can remove it.
        standIn.person.Id = 7;
        standIn.person.Title = PERSON_NAME;
        await page.reload();
        await appHasStarted(page);
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: choice });
        expect(await callApp(page, 'core.profile.remove', ['current-team'])).toEqual({ ok: true, value: undefined });
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
        expect(await callApp(page, 'core.profile.remove', ['never-kept'])).toEqual({ ok: true, value: undefined });
        expect(lines).toEqual([]);
    });

    test('a name with a slash, or any name that is not in its form, rejects', async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
        const message = 'TrackMaster did not read or keep a choice, because its name must have letters, digits, hyphens, ' +
            'and periods only, such as current-team.';
        for (const name of ['team/current', '', 'current team', 'team:current', '../team', null, undefined, 7, ['team']]) {
            for (const action of ['get', 'set', 'remove']) {
                const result = await callApp(page, 'core.profile.' + action, [name, 'value']);
                expect([result.ok, result.name, result.kind, result.message, result.userMessage], action + ' with the name ' + String(name))
                    .toEqual([false, 'TrackMasterError', 'not-sent', message, MISTAKE_MESSAGE]);
            }
        }
        // A value that is not data is refused too, and the choice keeps its earlier value.
        expect((await callApp(page, 'core.profile.set', ['current-team', 4])).ok).toBe(true);
        const notData = await page.evaluate(function () {
            return window.TrackMaster.core.profile.set('current-team', function () {}).then(
                function () { return 'kept'; },
                function (error) { return [error.message, error.userMessage]; });
        });
        expect(notData).toEqual(['TrackMaster did not keep a choice, because its value must be data, such as text, a number, ' +
            'or a list.', MISTAKE_MESSAGE]);
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: 4 });
    });

    // Four ways a browser can keep the app from its database. Each one changes the page's
    // IndexedDB before the app runs.
    const noDatabase = [
        { title: 'has no IndexedDB', change: function () {
            Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
        } },
        { title: 'refuses to open IndexedDB', change: function () {
            Object.defineProperty(window, 'indexedDB', { configurable: true, value: {
                open: function () { throw new DOMException('The operation is insecure.', 'SecurityError'); }
            } });
        } },
        { title: 'answers a request to open IndexedDB with an error', change: function () {
            Object.defineProperty(window, 'indexedDB', { configurable: true, value: {
                open: function () {
                    const opening = new EventTarget();
                    setTimeout(function () { opening.dispatchEvent(new Event('error')); }, 0);
                    return opening;
                }
            } });
        } },
        // The shell reads a choice when the page opens. That read works here, so the page says nothing until a choice is kept.
        { title: 'opens IndexedDB and then refuses to keep a value in it', saysAtOnce: false, change: function () {
            window.IDBObjectStore.prototype.put = function () { throw new DOMException('The disk is full.', 'QuotaExceededError'); };
        } }
    ];
    for (const item of noDatabase) {
        test('keeps the choices until the page closes, and says so once, when the browser ' + item.title, async function ({ page }) {
            const lines = everyConsoleLine(page);
            // Playwright runs this before the page's own scripts. The page's policy does not apply to it.
            await page.addInitScript(item.change);
            await openLocalSite(page);
            await appHasStarted(page);
            const memoryLine = 'TrackMaster cannot use this browser\'s own database (IndexedDB), ' +
                'so it keeps a person\'s choices only until this page closes.';
            // The shell reads the width of the sidebar when it opens, so the page says so at once,
            // and only once, however many choices are read or kept after that.
            await expect.poll(function () { return lines.slice(); }).toEqual(item.saysAtOnce === false ? [] : [memoryLine]);

            expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
            expect(await callApp(page, 'core.profile.set', ['current-team', { team: 3 }])).toEqual({ ok: true, value: false });
            expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: { team: 3 } });
            expect(await callApp(page, 'core.profile.remove', ['current-team'])).toEqual({ ok: true, value: undefined });
            expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
            expect(await callApp(page, 'core.profile.set', ['current-team', 'kept for now'])).toEqual({ ok: true, value: false });
            expect(lines).toEqual([memoryLine]);

            // The choice is gone when the page is opened again, and the new page says so once more.
            await page.reload();
            await appHasStarted(page);
            expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
            expect(await callApp(page, 'core.profile.set', ['current-team', 'kept again'])).toEqual({ ok: true, value: false });
            expect(lines).toEqual([memoryLine, memoryLine]);
            expectNothingPersonal(lines);
        });
    }

    test('keeps only the choice that the database refuses in memory, and keeps a refused remove until the page closes', async function ({ page }) {
        const lines = everyConsoleLine(page);
        await openLocalSite(page);
        await appHasStarted(page);
        // The database works, and keeps the current team.
        expect(await callApp(page, 'core.profile.set', ['current-team', { team: 3 }])).toEqual({ ok: true, value: true });

        // From now on the database refuses every write. The current team is still read from it.
        await page.evaluate(function () {
            window.IDBObjectStore.prototype.put = function () { throw new DOMException('The disk is full.', 'QuotaExceededError'); };
        });
        expect(await callApp(page, 'core.profile.set', ['sort', 'name'])).toEqual({ ok: true, value: false });
        expect(await callApp(page, 'core.profile.get', ['sort'])).toEqual({ ok: true, value: 'name' });
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: { team: 3 } });
        expect(lines).toHaveLength(1);

        // A remove that the database refuses still makes the choice read as removed in this page.
        await page.evaluate(function () {
            window.IDBObjectStore.prototype.delete = function () { throw new DOMException('The disk is full.', 'QuotaExceededError'); };
        });
        expect(await callApp(page, 'core.profile.remove', ['current-team'])).toEqual({ ok: true, value: undefined });
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: undefined });
        expect(await callApp(page, 'core.profile.remove', ['sort'])).toEqual({ ok: true, value: undefined });
        expect(await callApp(page, 'core.profile.get', ['sort'])).toEqual({ ok: true, value: undefined });
        // A set after the refused remove is read again, from memory.
        expect(await callApp(page, 'core.profile.set', ['current-team', { team: 4 }])).toEqual({ ok: true, value: false });
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: { team: 4 } });
        expect(lines).toHaveLength(1);

        // The database still holds what it kept before it refused, and nothing of what it refused.
        await page.reload();
        await appHasStarted(page);
        expect(await callApp(page, 'core.profile.get', ['current-team'])).toEqual({ ok: true, value: { team: 3 } });
        expect(await callApp(page, 'core.profile.get', ['sort'])).toEqual({ ok: true, value: undefined });
        expect(lines).toHaveLength(1);
        expectNothingPersonal(lines);
    });
});
