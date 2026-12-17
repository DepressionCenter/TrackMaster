/*
This file is part of TrackMaster
tests/local-site.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-16
Summary: Checks, in a browser, of the local server that a person starts with "node tests/local-site.js".
         The page is then on this computer's own address, and the stand-in for SharePoint knows only
         the made-up host, so the local server changes each address on the way in and on the way out.
         The checks show that the app starts there and reads and saves rows of the made-up list.
Notes: See README file for documentation and full license information.
       Every name and address here is made up. The local server listens on this computer only,
       on a port that is free, and each check stops it when it ends.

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
const { serve, answerSharePoint, isForSharePoint, EXAMPLE_LIST, TENANT_ORIGIN, SITE_PATH } = require('./local-site');
const { createStandIn, versionText } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { PERSON_NAME, watchConsole, appHasStarted, callApp } = require('./page-tools');

test.describe('The local server that a person starts', function () {
    test('shows the app with the made-up person, and reads and saves rows of the made-up list', async function ({ page }) {
        const problems = watchConsole(page);
        const site = await serve(0);
        try {
            expect(site.pageAddress).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/sites\/example-site\/SitePages\/trackmaster\.aspx$/);
            expect([site.person, site.list, site.rowCount]).toEqual([PERSON_NAME, '/Lists/' + EXAMPLE_LIST, 3]);
            const localSite = new URL(site.pageAddress).origin + SITE_PATH;

            await page.goto(site.pageAddress);
            await appHasStarted(page, site.person);
            // The app found the site on this computer's own address, and the picture loaded from it.
            expect(await callApp(page, 'core.site')).toEqual({ ok: true, value: localSite });
            const picture = page.locator('#trackmaster-app img');
            await expect(picture).toHaveAttribute('src', localSite + '/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org');
            expect(await picture.evaluate(function (image) { return image.complete && image.naturalWidth > 0; })).toBe(true);

            // Three pages of one row each: the link to the next page is on this computer's address too.
            const rows = await callApp(page, 'data.rows', [EXAMPLE_LIST, { select: ['Id', 'Title'], top: 1 }]);
            expect(rows.ok).toBe(true);
            expect(rows.value.map(function (row) { return row.Id; })).toEqual([1, 2, 3]);

            // The body of a POST reaches the stand-in, and the row stays while the local server runs.
            const added = await callApp(page, 'data.add', [EXAMPLE_LIST, { Title: 'Added from the page', Status: 'New' }]);
            expect(added).toEqual({ ok: true, value: { row: { Id: 4, Title: 'Added from the page', Status: 'New' }, version: versionText(4, 1) } });
            const saved = await callApp(page, 'data.save', [EXAMPLE_LIST, 4, { Status: 'Done' }, added.value.version]);
            expect(saved).toEqual({ ok: true, value: { version: versionText(4, 2) } });
            await page.reload();
            await appHasStarted(page, site.person);
            expect((await callApp(page, 'data.row', [EXAMPLE_LIST, 4, ['Title', 'Status']])).value)
                .toEqual({ row: { Title: 'Added from the page', Status: 'Done' }, version: versionText(4, 2) });
            expect(problems).toEqual([]);
        } finally {
            await site.close();
        }
    });

    test('lets a person try List setup, because the made-up person is a site owner', async function ({ page }) {
        const site = await serve(0);
        try {
            await page.goto(site.pageAddress + '#tm/settings/list-setup');
            await appHasStarted(page, site.person);
            await page.getByRole('button', { name: 'Check', exact: true }).click();
            await expect(page.getByText('List setup would create 42 lists and 1 document library and add 504 columns.')).toBeVisible();
        } finally {
            await site.close();
        }
    });

    test('does not answer after it is stopped', async function ({ page }) {
        const site = await serve(0);
        await site.close();
        await expect(page.goto(site.pageAddress)).rejects.toThrow();
    });
});

test.describe('The answers of the local server', function () {
    test('only the REST service and the picture page go to the stand-in', function () {
        expect(isForSharePoint('/sites/example-site/_api/web')).toBe(true);
        expect(isForSharePoint('/sites/example-site/_API/contextinfo')).toBe(true);
        expect(isForSharePoint('/sites/example-site/_layouts/15/userphoto.aspx')).toBe(true);
        expect(isForSharePoint('/sites/example-site/SitePages/trackmaster.aspx')).toBe(false);
        expect(isForSharePoint('/sites/example-site/SiteAssets/scripts/spdev.js')).toBe(false);
    });

    test('an address on this computer goes to the stand-in as the made-up host, and comes back as this computer\'s address', function () {
        const standIn = createStandIn();
        const localOrigin = 'http://127.0.0.1:8377';
        const result = answerSharePoint(standIn, { method: 'POST', url: localOrigin + SITE_PATH + '/_api/contextinfo' }, localOrigin);
        expect(result.status).toBe(200);
        const info = JSON.parse(result.body);
        expect([info.WebFullUrl, info.SiteFullUrl]).toEqual([localOrigin + SITE_PATH, localOrigin + SITE_PATH]);
        expect(result.body).not.toContain(TENANT_ORIGIN);

        // In the automated checks the page is on the made-up host, and nothing is changed.
        const unchanged = answerSharePoint(standIn, { method: 'POST', url: TENANT_ORIGIN + SITE_PATH + '/_api/contextinfo' });
        expect(JSON.parse(unchanged.body).WebFullUrl).toBe(TENANT_ORIGIN + SITE_PATH);
        // A picture is not JSON, so its bytes stay as they are.
        const picture = answerSharePoint(standIn, { method: 'GET', url: localOrigin + SITE_PATH + '/_layouts/15/userphoto.aspx?size=M' }, localOrigin);
        expect([picture.status, picture.headers['Content-Type'], Buffer.isBuffer(picture.body)]).toEqual([200, 'image/png', true]);
    });
});
