/*
This file is part of TrackMaster
tests/excel.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: Checks, in a browser, of the Excel files that the app writes: every value is text, a value
         that looks like a formula stays text, and a value that Excel cannot store is made safe.
Notes: See README file for documentation and full license information.
       The checks read each downloaded file with the same copy of SheetJS that the app uses, and look
       into the XML inside it where SheetJS would hide a difference.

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

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const XLSX = require('../src/lib/xlsx.full.min.js');
const { openLocalSite, TENANT_ORIGIN } = require('./local-site');
const { REPO_ROOT, appHasStarted, callApp, watchConsole } = require('./page-tools');

// The longest text that a cell of an Excel file can have.
const CELL_MAX = 32767;

// Asks the app for a file, and gives its name, its bytes, and the workbook in it.
async function downloaded(page, options) {
    const waiting = page.waitForEvent('download');
    const result = await callApp(page, 'excel.download', [options]);
    expect(result.ok).toBe(true);
    const download = await waiting;
    const bytes = fs.readFileSync(await download.path());
    return { name: download.suggestedFilename(), bytes: bytes, book: XLSX.read(bytes, { cellNF: true }) };
}

// Reads one file inside an Excel file, which is a zip file, as text.
function partOf(bytes, name) {
    const entry = XLSX.CFB.find(XLSX.CFB.read(bytes, { type: 'buffer' }), name);
    return entry ? Buffer.from(entry.content).toString('utf8') : '';
}

function rowsOf(book, name) { return XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, raw: true }); }

test.describe('A downloaded Excel file', function () {
    test.beforeEach(async function ({ page }) {
        await openLocalSite(page);
        await appHasStarted(page);
    });

    test('has the headings and the rows of each sheet, and the name that was asked for', async function ({ page }) {
        const problems = watchConsole(page);
        const file = await downloaded(page, {
            fileName: 'TrackMaster example',
            sheets: [{ name: 'People', columns: ['Name', 'School'], rows: [['Alex Example', 'Example High School'], ['Sam Sample', '']] },
                { name: 'Notes', columns: ['Note'], rows: [] }]
        });
        expect(file.name).toBe('TrackMaster example.xlsx');
        expect(file.book.SheetNames).toEqual(['People', 'Notes']);
        expect(rowsOf(file.book, 'People')).toEqual([['Name', 'School'], ['Alex Example', 'Example High School'], ['Sam Sample', '']]);
        expect(rowsOf(file.book, 'Notes')).toEqual([['Note']]);
        expect(problems).toEqual([]);
    });

    test('stores every value as text, and a value that looks like a formula, a number, or markup stays as it is', async function ({ page }) {
        const values = ['=1+1', '=HYPERLINK("https://example.org","Open")', '+1', '-1', '@SUM(A1)', '007', '2026-12-16', 'TRUE', '<b>bold</b> & "quoted"', ' a space first', 'two\nlines', '\tafter a tab'];
        const file = await downloaded(page, { fileName: 'values', sheets: [{ name: 'Values', columns: ['Value'], rows: values.map(function (value) { return [value]; }) }] });
        expect(rowsOf(file.book, 'Values').slice(1).map(function (row) { return row[0]; })).toEqual(values);
        values.forEach(function (value, index) {
            const cell = file.book.Sheets.Values['A' + (index + 2)];
            // The format @ is Excel's Text format. A person who edits the cell does not turn it into a formula.
            expect([cell.t, cell.z, cell.f], value).toEqual(['s', '@', undefined]);
        });
        const sheet = partOf(file.bytes, '/xl/worksheets/sheet1.xml');
        expect(sheet).not.toMatch(/<f[ >]/);
        // Each cell has the number of a text in the table of texts, which is how Excel itself stores text.
        expect(sheet.match(/<c [^>]*t="s"/g)).toHaveLength(values.length + 1);
    });

    test('writes a number, true, and an empty value as the text a person reads', async function ({ page }) {
        const file = await downloaded(page, { fileName: 'kinds', sheets: [{ name: 'Kinds', columns: ['A', 'B', 'C', 'D'], rows: [[12, true, null, undefined]] }] });
        expect(rowsOf(file.book, 'Kinds')[1]).toEqual(['12', 'true', '', '']);
    });

    test('keeps a name with a SharePoint code in it, which Excel would otherwise turn into a space', async function ({ page }) {
        const names = ['Favorite_x0020_Color', '_x0020_x0020_', 'plain_x_name'];
        const file = await downloaded(page, { fileName: 'codes', sheets: [{ name: 'Codes', columns: ['Name'], rows: names.map(function (name) { return [name]; }) }] });
        expect(rowsOf(file.book, 'Codes').slice(1).map(function (row) { return row[0]; })).toEqual(names);
        expect(partOf(file.bytes, '/xl/sharedStrings.xml')).toContain('Favorite_x005F_x0020_Color');
    });

    test('leaves out characters that an Excel file cannot have, and cuts a text that is too long', async function ({ page }) {
        const file = await downloaded(page, {
            fileName: 'limits',
            sheets: [{ name: 'Limits', columns: ['Value'], rows: [['a\u0000b\u0007c\u001fd'], ['half \ud83d of a pair'], ['x'.repeat(CELL_MAX + 5)], ['y'.repeat(CELL_MAX)]] }]
        });
        const rows = rowsOf(file.book, 'Limits').slice(1).map(function (row) { return row[0]; });
        expect(rows[0]).toBe('abcd');
        expect(rows[1]).toBe('half  of a pair');
        expect([rows[2].length, rows[2].slice(-1)]).toEqual([CELL_MAX, '…']);
        expect(rows[3]).toBe('y'.repeat(CELL_MAX));
    });

    test('gets a file name and sheet names that Windows and Excel accept', async function ({ page }) {
        const file = await downloaded(page, {
            fileName: 'A/B: "list"?', sheets: [{ name: 'Lists [1/2]: a name that is longer than Excel allows', columns: ['A'], rows: [] }, { name: '', columns: ['A'], rows: [] }]
        });
        expect(file.name).toBe('A B list.xlsx');
        expect(file.book.SheetNames[0]).toBe('Lists 1 2 a name that is longer');
        expect(file.book.SheetNames[1]).toBe('Sheet 2');
    });

    test('a library file that is missing gives a message that says what to do, and a later try works', async function ({ page }) {
        const address = TENANT_ORIGIN + '/**/xlsx.full.min.js*';
        await page.route(address, function (route) { return route.fulfill({ status: 404, body: 'Not found' }); });
        const options = { fileName: 'later', sheets: [{ name: 'A', columns: ['A'], rows: [] }] };
        const first = await callApp(page, 'excel.download', [options]);
        expect(first.ok).toBe(false);
        expect(first.userMessage).toContain('TrackMaster could not load xlsx.full.min.js');
        await page.unroute(address);
        expect((await downloaded(page, options)).name).toBe('later.xlsx');
    });

    test('a call with no sheet is refused before anything is loaded', async function ({ page }) {
        const result = await callApp(page, 'excel.download', [{ fileName: 'empty', sheets: [] }]);
        expect(result.ok).toBe(false);
        expect(result.userMessage).toMatch(/administrator/);
        expect(await page.locator('script[src*="xlsx.full.min.js"]').count()).toBe(0);
    });
});

test('the file that reads the downloads here is the one that the app loads', function () {
    const own = fs.readFileSync(path.join(REPO_ROOT, 'src', 'lib', 'xlsx.full.min.js'));
    expect(own.equals(fs.readFileSync(path.join(REPO_ROOT, 'dist', 'SiteAssets', 'scripts', 'xlsx.full.min.js')))).toBe(true);
});
