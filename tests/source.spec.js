/*
This file is part of TrackMaster
tests/source.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Checks of the app's source files. They have nothing that SharePoint blocks or that the project
         rules forbid, they send no request outside the shared SharePoint library, only one part of
         the app calls that library, they name no tenant and no site, they name only icons that are in
         the table of icons, they have no icon file, and each one starts with the file header.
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
    // What the project rules forbid in a browser script, and why. onlyIn limits a rule to the
    // files whose names end that way.
    const FORBIDDEN = [
        { pattern: /dangerouslySetInnerHTML/, reason: 'Preact\'s way to put markup into the page' },
        { pattern: /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|setHTMLUnsafe|createContextualFragment|parseFromString|\bsrcdoc\b/,
          reason: 'markup built from text' },
        { pattern: /document\.write(ln)?\s*\(/, reason: 'document.write' },
        { pattern: /\beval\b|\bFunction\s*\(/, reason: 'code built from text' },
        { pattern: /`/, reason: 'a template literal', onlyIn: '.js' },
        { pattern: /javascript:/i, reason: 'a javascript: link' },
        { pattern: /setAttribute\(\s*['"]on/i, reason: 'an inline event handler set from code' },
        { pattern: /\bon(click|dblclick|change|input|submit|reset|load|error|focus\w*|blur|key\w+|mouse\w+|pointer\w+|touch\w+|drag\w*|drop|paste|copy|cut|scroll|wheel)\s*=\s*["']/i,
          reason: 'an inline event handler' }
    ];
    // The one file that may add a script element to the page. It loads only the files in its own table.
    const ENTRY_POINT = 'src/app/trackmaster.js';
    // The one part of the app that may call the shared SharePoint library.
    const CORE_PART = 'src/app/parts/core.js';

    test('has nothing that SharePoint blocks or the project rules forbid', function () {
        const files = sourceFiles();
        expect(files.length).toBeGreaterThan(3);
        const found = [];
        files.forEach(function (file) {
            FORBIDDEN.forEach(function (rule) {
                if (rule.onlyIn && !file.name.endsWith(rule.onlyIn)) { return; }
                if (rule.pattern.test(file.text)) { found.push(file.name + ': ' + rule.reason); }
            });
        });
        expect(found).toEqual([]);
    });

    test('adds a script element to the page only in the entry point', function () {
        const others = sourceFiles().filter(function (file) {
            return file.name !== ENTRY_POINT && /createElement\(\s*['"]script['"]/i.test(file.text);
        }).map(function (file) { return file.name; });
        expect(others).toEqual([]);
        // The entry point builds each address from its own folder and a name in its table of files.
        const entryPoint = sourceFiles().find(function (file) { return file.name === ENTRY_POINT; });
        expect(entryPoint.text).toMatch(/script\.src = address;/);
        expect(entryPoint.text.match(/createElement\(\s*['"]script['"]/g)).toHaveLength(1);
    });

    test('sends no request outside the shared SharePoint library', function () {
        // The word alone is enough to fail, in a comment too, so that no form of the call gets past.
        const callers = sourceFiles().filter(function (file) {
            return file.name.indexOf('src/app/') === 0 && /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(file.text);
        }).map(function (file) { return file.name; });
        expect(callers).toEqual([]);
    });

    test('calls the shared SharePoint library only in core.js', function () {
        const appFiles = sourceFiles().filter(function (file) { return file.name.indexOf('src/app/') === 0; });
        expect(appFiles.length).toBeGreaterThan(3);
        // The entry point names the library in its table of files, so that it can load it. No
        // other file of the app names it, in a comment either, besides core.js.
        const mentions = appFiles.filter(function (file) { return /\bSPDev\b/.test(file.text); })
            .map(function (file) { return file.name; }).sort();
        expect(mentions).toEqual([CORE_PART, ENTRY_POINT]);
        // Only core.js uses a function of the library. Every screen and every other part calls
        // TrackMaster.core, which gives a failed request its message and its console line.
        const callers = appFiles.filter(function (file) { return /\bSPDev\s*[.\[]/.test(file.text); })
            .map(function (file) { return file.name; });
        expect(callers).toEqual([CORE_PART]);
        // The library is started in one place, so the site is found once.
        const starts = appFiles.find(function (file) { return file.name === CORE_PART; }).text.match(/\bSPDev\.start\(/g);
        expect(starts).toHaveLength(1);
    });

    test('names only icons that are in the table of icons', function () {
        const files = sourceFiles();
        const iconsFile = files.find(function (file) { return file.name === 'src/app/parts/icons.js'; });
        expect(iconsFile).toBeTruthy();
        // The keys of the table: a name in quotes, then a colon and an opening bracket.
        const inTable = [];
        const keyPattern = /^\s*'([a-z0-9-]+)':\s*\[/gm;
        let key;
        while ((key = keyPattern.exec(iconsFile.text)) !== null) { inTable.push(key[1]); }
        expect(inTable.length).toBeGreaterThan(30);
        expect(new Set(inTable).size).toBe(inTable.length);
        // Every name the app draws or puts in an entry, as icon('name') or icon: 'name'.
        const missing = [];
        files.filter(function (file) { return file.name.indexOf('src/app/') === 0; }).forEach(function (file) {
            const usePattern = /\bicon(?:\(\s*|:\s*)'([^']*)'/g;
            let use;
            while ((use = usePattern.exec(file.text)) !== null) {
                if (inTable.indexOf(use[1]) === -1) { missing.push(file.name + ': ' + use[1]); }
            }
        });
        expect(missing).toEqual([]);
    });

    test('names no tenant and has no icon file', function () {
        const files = sourceFiles();
        const withTenant = files.filter(function (file) {
            // contoso is the made-up name in Microsoft's own examples.
            return /[a-z0-9-]+\.sharepoint\.com/i.test(file.text.replace(/contoso\.sharepoint\.com/gi, ''));
        }).map(function (file) { return file.name; });
        expect(withTenant).toEqual([]);
        // example-site is the made-up site in this repository's examples.
        const withSite = files.filter(function (file) {
            return /\/(sites|teams)\/(?!example-site\b)[A-Za-z0-9_-]+/.test(file.text);
        }).map(function (file) { return file.name; });
        expect(withSite).toEqual([]);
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
