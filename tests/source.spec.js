/*
This file is part of TrackMaster
tests/source.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Checks of the app's source files. They have nothing that SharePoint blocks or that the project
         rules forbid, they call fetch only inside the shared SharePoint library, they name no tenant,
         they have no icon file, and each one starts with the file header.
Notes: See README file for documentation and full license information.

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
const { REPO_ROOT, sourceFiles } = require('./files');

test.describe('The app\'s source', function () {
    // What the project rules forbid in a browser script, and why.
    const FORBIDDEN = [
        { pattern: /dangerouslySetInnerHTML/, reason: 'Preact\'s way to put markup into the page' },
        { pattern: /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML/, reason: 'markup built from text' },
        { pattern: /document\.write\s*\(/, reason: 'document.write' },
        { pattern: /\beval\s*\(|new\s+Function\s*\(/, reason: 'code built from text' },
        { pattern: /`/, reason: 'a template literal' },
        { pattern: /javascript:/i, reason: 'a javascript: link' },
        { pattern: /setAttribute\(\s*['"]on/i, reason: 'an inline event handler set from code' },
        { pattern: /\bon[a-z]+\s*=\s*["']/, reason: 'an inline event handler' },
        { pattern: /https?:\/\/(cdn|unpkg|cdnjs)\b|jsdelivr/i, reason: 'code loaded from another site' }
    ];

    test('has nothing that SharePoint blocks or the project rules forbid', function () {
        const files = sourceFiles();
        expect(files.length).toBeGreaterThan(3);
        const found = [];
        files.forEach(function (file) {
            FORBIDDEN.forEach(function (rule) {
                if (rule.pattern.test(file.text)) { found.push(file.name + ': ' + rule.reason); }
            });
        });
        expect(found).toEqual([]);
    });

    test('calls fetch only inside the shared SharePoint library', function () {
        const callers = sourceFiles().filter(function (file) {
            return file.name.indexOf('src/app/') === 0 && /\bfetch\s*\(|XMLHttpRequest/.test(file.text);
        }).map(function (file) { return file.name; });
        expect(callers).toEqual([]);
    });

    test('names no tenant and has no icon file', function () {
        const files = sourceFiles();
        const withTenant = files.filter(function (file) {
            // contoso is the made-up name in Microsoft's own examples.
            return /[a-z0-9-]+\.sharepoint\.com/i.test(file.text.replace(/contoso\.sharepoint\.com/gi, ''));
        }).map(function (file) { return file.name; });
        expect(withTenant).toEqual([]);
        const iconFiles = files.filter(function (file) { return /\.svg$/i.test(file.name); }).map(function (file) { return file.name; });
        expect(iconFiles).toEqual([]);
        const iconAddresses = files.filter(function (file) { return /['"(][^'"()\s]*\.svg\b/i.test(file.text); })
            .map(function (file) { return file.name; });
        expect(iconAddresses).toEqual([]);
    });

    test('the web part\'s markup has one div and one script tag, with no code in it', function () {
        const markup = fs.readFileSync(path.join(REPO_ROOT, 'src', 'app', 'trackmaster.html.txt'), 'utf8')
            .replace(/<!--[\s\S]*?-->/g, '').trim().split('\n').map(function (line) { return line.replace(/\r/g, ''); });
        expect(markup).toEqual([
            '<div id="trackmaster-app"></div>',
            '<script src="../SiteAssets/scripts/trackmaster.js"></script>'
        ]);
    });

    test('every source file starts with the file header', function () {
        const missing = sourceFiles().filter(function (file) {
            const start = file.text.slice(0, 400);
            return start.indexOf('This file is part of TrackMaster') === -1;
        }).map(function (file) { return file.name; });
        expect(missing).toEqual([]);
    });
});
