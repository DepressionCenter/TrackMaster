/*
This file is part of TrackMaster
src/spdev/tests/source.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Checks of the source of spdev.js, the shared SharePoint library, and of the text that
         the build joins from it. The source names no app, no tenant, and no site, writes
         nothing to the browser console, keeps nothing in the browser's storage, and sends
         requests from one place only. The joined text has the version and each part once.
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

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test, describe } = require('node:test');
const assert = require('node:assert');
const { joinLibrary, libraryVersion, partFiles, partsIn, LIBRARY_DIR } = require('./load-library');

// ### Load Configuration ###

// The frame of the library, the folder of its parts, and the one part that sends requests.
const FRAME_FILE = 'spdev.js';
const PARTS_FOLDER = 'parts';
const REQUESTS_PART = 'parts/requests.js';
// The one part that names Microsoft Graph, and the address it has.
const GRAPH_PART = 'parts/graph.js';
const GRAPH_ADDRESS = 'https://graph.microsoft.com';
// The first line of the file header that every source file starts with.
const HEADER_FIRST_LINE = 'This file is part of TrackMaster';
// The three lines of the frame that the build replaces.
const MARKER_LINES = [
    '// spdev.js: the build puts the version of the library on this line.',
    'var SPDEV_VERSION = \'\';',
    '// The build puts the parts of the library here.'
];
// The mark of a template literal. It is written as a code, so that this file has none itself.
const BACKTICK = '\x60';
// What the source must not have outside its file header, and why.
const FORBIDDEN = [
    { pattern: /trackmaster/i, reason: 'the name of an app' },
    { pattern: /\bconsole(\.[A-Za-z_$]|\s*\[)|[=(,:]\s*console\s*[;,)]/, reason: 'a call that writes to the browser console' },
    { pattern: /\beval\b/, reason: 'code built from text with eval' },
    { pattern: /\bnew\s+Function\b|\bFunction\s*\(/, reason: 'code built from text with Function' },
    { pattern: /\blocalStorage\b/, reason: 'localStorage' },
    { pattern: /\bsessionStorage\b/, reason: 'sessionStorage' },
    { pattern: /\bindexedDB\b/, reason: 'indexedDB' },
    { pattern: /\bdocument\s*\.\s*cookie\b|\bcookieStore\b/, reason: 'a cookie' },
    { pattern: /XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts/, reason: 'a request that does not go through fetch' },
    { pattern: /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\s*\.\s*write/, reason: 'markup built from text' },
    { pattern: /['"]include['"]|['"]omit['"]/, reason: 'credentials other than same-origin' }
];

// ### Small Functions ###

// Reads a text file of the library with carriage returns removed.
function textOf(name) {
    return fs.readFileSync(path.join(LIBRARY_DIR, name), 'utf8').replace(/\r/g, '');
}

// Gives the names of the files in a folder of the library whose names end a certain way.
function filesIn(folder, ending) {
    return fs.readdirSync(path.join(LIBRARY_DIR, folder)).filter(function (name) { return name.endsWith(ending); }).sort()
        .map(function (name) { return folder + '/' + name; });
}

// The source files of the library: the frame and every file in the folder of parts.
function sourceFiles() {
    return [FRAME_FILE].concat(filesIn(PARTS_FOLDER, '.js')).map(function (name) {
        return { name: name, text: textOf(name) };
    });
}

// Gives the text of a source file without its file header, which is its first block comment.
function withoutHeader(text) {
    const start = text.indexOf('/*');
    const end = text.indexOf('*/', start);
    assert.ok(start !== -1 && end !== -1, 'A source file has no file header.');
    return text.slice(0, start) + text.slice(end + 2);
}

// Counts how often a text has another text in it.
function countOf(text, part) {
    return text.split(part).length - 1;
}

// Says what is wrong with how a file that the build reads was saved, and how to save it, or
// gives '' for a file that is UTF-8 with no byte order mark. The build passes the bytes of a
// file on unchanged, and the checks read the same file as UTF-8 text, so any other encoding
// makes the two differ.
function encodingProblemOf(name, bytes) {
    const nextStep = ' Save it as UTF-8 without a byte order mark (in Visual Studio Code: Save with Encoding, UTF-8), ' +
        'then run the checks again.';
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
        return 'src/spdev/' + name + ' starts with a byte order mark.' + nextStep;
    }
    // A byte that is not valid UTF-8 becomes another character when the file is read as text,
    // so the text no longer gives the same bytes.
    if (!Buffer.from(bytes.toString('utf8'), 'utf8').equals(bytes)) {
        return 'src/spdev/' + name + ' is not saved as UTF-8.' + nextStep;
    }
    return '';
}

// ### The Source ###

describe('The source of the library', function () {
    test('is the frame and the parts that build-files.txt lists, each listed once', function () {
        const listed = partFiles();
        assert.ok(listed.length >= 4);
        assert.deepStrictEqual(listed.slice().sort(), filesIn(PARTS_FOLDER, '.js'));
        assert.strictEqual(new Set(listed).size, listed.length);
        // Every file in the folder of parts is a part.
        assert.deepStrictEqual(fs.readdirSync(path.join(LIBRARY_DIR, PARTS_FOLDER)).sort(),
            listed.map(function (name) { return name.slice(PARTS_FOLDER.length + 1); }).sort());
    });

    test('every file that the build reads is UTF-8 with no byte order mark', function () {
        // The version and the list of parts are checked first, because reading the list of
        // parts fails with another message when the list itself has a byte order mark.
        const fixedFiles = ['version.txt', 'build-files.txt', FRAME_FILE];
        fixedFiles.forEach(function (name) {
            const problem = encodingProblemOf(name, fs.readFileSync(path.join(LIBRARY_DIR, name)));
            assert.strictEqual(problem, '', problem);
        });
        const parts = partFiles();
        assert.ok(parts.length >= 4);
        parts.forEach(function (name) {
            const problem = encodingProblemOf(name, fs.readFileSync(path.join(LIBRARY_DIR, name)));
            assert.strictEqual(problem, '', problem);
        });
    });

    test('the check of how a file was saved finds a byte order mark and a byte that is not UTF-8', function () {
        const good = Buffer.from('// A café © 2026\n', 'utf8');
        assert.strictEqual(encodingProblemOf('parts/people.js', good), '');
        assert.strictEqual(encodingProblemOf('parts/people.js', Buffer.alloc(0)), '');

        const withMark = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), good]);
        assert.strictEqual(encodingProblemOf('version.txt', withMark), 'src/spdev/version.txt starts with a byte order mark. ' +
            'Save it as UTF-8 without a byte order mark (in Visual Studio Code: Save with Encoding, UTF-8), then run the checks again.');

        // The same line saved as Windows-1252: the two letters are one byte each, E9 and A9.
        const windows1252 = Buffer.from('// A café © 2026\n', 'latin1');
        assert.strictEqual(encodingProblemOf('parts/people.js', windows1252), 'src/spdev/parts/people.js is not saved as UTF-8. ' +
            'Save it as UTF-8 without a byte order mark (in Visual Studio Code: Save with Encoding, UTF-8), then run the checks again.');
        // UTF-16, which starts with its own mark, is not UTF-8 either.
        assert.match(encodingProblemOf('spdev.js', Buffer.from('﻿var a = 1;\n', 'utf16le')), /^src\/spdev\/spdev\.js is not saved as UTF-8\./);
        // A file that was cut in the middle of a character.
        assert.match(encodingProblemOf('build-files.txt', good.subarray(0, 9)), /is not saved as UTF-8\./);
    });

    test('a line of the list of parts that is not "spdev.js, space, source file" is an error with the line and the next step', function () {
        assert.deepStrictEqual(partsIn(['# A comment.', '', '  spdev.js   parts/requests.js  ', 'spdev.js parts/site.js']),
            ['parts/requests.js', 'parts/site.js']);
        assert.deepStrictEqual(partsIn([]), []);
        [
            { lines: ['# A comment.', 'spdev.js parts/requests.js', 'spdev.js parts/site.js extra'], number: 3, text: 'spdev.js parts/site.js extra' },
            { lines: ['other.js parts/requests.js'], number: 1, text: 'other.js parts/requests.js' },
            { lines: ['# A comment.', '  parts/requests.js  '], number: 2, text: 'parts/requests.js' }
        ].forEach(function (wrong) {
            assert.throws(function () { partsIn(wrong.lines); }, {
                message: 'Line ' + wrong.number + ' of src/spdev/build-files.txt is not "spdev.js, space, source file". ' +
                    'The line is "' + wrong.text + '". Correct that line, then run the checks again.'
            });
        });
    });

    test('every source file starts with the file header', function () {
        sourceFiles().forEach(function (file) {
            const lines = file.text.split('\n');
            // The frame has one line before the header, where the build puts the version.
            const first = file.name === FRAME_FILE ? 1 : 0;
            assert.strictEqual(lines[first], '/*', file.name);
            assert.strictEqual(lines[first + 1], HEADER_FIRST_LINE, file.name);
            assert.strictEqual(lines[first + 2], 'src/spdev/' + file.name, file.name);
            const header = file.text.slice(0, file.text.indexOf('*/'));
            ['Author(s): ', 'Created: ', 'Last Modified: ', 'Summary: ', 'Notes: ', 'Copyright © ', 'GNU General Public License',
                '<https://www.gnu.org/licenses/>'].forEach(function (part) {
                assert.notStrictEqual(header.indexOf(part), -1, file.name + ' has no "' + part + '" in its header.');
            });
        });
    });

    test('has nothing outside the file headers that the rules of the library forbid', function () {
        const found = [];
        sourceFiles().forEach(function (file) {
            const code = withoutHeader(file.text);
            FORBIDDEN.forEach(function (rule) {
                if (rule.pattern.test(code)) { found.push(file.name + ': ' + rule.reason); }
            });
        });
        assert.deepStrictEqual(found, []);
    });

    test('the patterns for what is forbidden find it', function () {
        // Each line is something the source must not have. A pattern that finds none of them checks nothing.
        const samples = [
            'var name = \'TrackMaster\';',
            'console.log(error.detail);',
            'window.console.error(status);',
            'console[\'warn\'](status);',
            'var log = console;',
            'eval(text);',
            'var run = new Function(text);',
            'var run = Function(\'return 1\');',
            'localStorage.setItem(key, value);',
            'window.sessionStorage.getItem(key);',
            'indexedDB.open(name);',
            'document.cookie = value;',
            'var request = new XMLHttpRequest();',
            'navigator.sendBeacon(url, data);',
            'element.innerHTML = text;',
            'var init = { credentials: \'include\' };'
        ];
        samples.forEach(function (sample) {
            assert.ok(FORBIDDEN.some(function (rule) { return rule.pattern.test(sample); }), 'Nothing finds: ' + sample);
        });
        // A comment that says the word and calls nothing is allowed.
        assert.strictEqual(FORBIDDEN.some(function (rule) { return rule.pattern.test(' * Never write detail to the browser console.'); }), false);
    });

    test('names no tenant and no site, apart from the made-up ones', function () {
        sourceFiles().forEach(function (file) {
            // contoso is the made-up name in Microsoft's own examples, and example-site is the made-up site of these checks.
            assert.doesNotMatch(file.text.replace(/contoso\.sharepoint\.com/gi, ''), /[a-z0-9-]+\.sharepoint\.com/i, file.name);
            assert.doesNotMatch(file.text, /\/(sites|teams)\/(?!example-site\b)[A-Za-z0-9_-]+/, file.name);
            // Outside the header, the only whole address is one on the made-up host, in an example. The
            // part for Microsoft Graph also has the one address of that service.
            (withoutHeader(file.text).match(/https?:\/\/[^\s'"<>)]+/g) || []).forEach(function (address) {
                if (file.name === GRAPH_PART && address === GRAPH_ADDRESS) { return; }
                assert.strictEqual(address.indexOf('https://contoso.sharepoint.com/sites/example-site'), 0, file.name + ' has the address ' + address);
            });
        });
    });

    test('names no person apart from the made-up one in an example', function () {
        sourceFiles().forEach(function (file) {
            (withoutHeader(file.text).match(/[A-Za-z0-9._%+-]+(@|%40)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).forEach(function (account) {
                assert.match(account, /^pat(@|%40)example\.org$/, file.name + ' has the account ' + account);
            });
        });
    });

    test('sends every request with credentials same-origin', function () {
        let count = 0;
        sourceFiles().forEach(function (file) {
            (withoutHeader(file.text).match(/\bcredentials\b\s*:\s*[^,}\n]*/g) || []).forEach(function (setting) {
                count += 1;
                assert.match(setting, /^credentials\s*:\s*'same-origin'\s*$/, file.name + ' has ' + setting);
            });
        });
        assert.ok(count >= 1);
    });

    test('calls fetch in one place, in the requests part', function () {
        sourceFiles().forEach(function (file) {
            const calls = (withoutHeader(file.text).match(/\bfetch\s*\(/g) || []).length;
            assert.strictEqual(calls, file.name === REQUESTS_PART ? 1 : 0, file.name + ' calls fetch ' + calls + ' times.');
        });
    });

    test('adds one name to the page, in the frame', function () {
        sourceFiles().forEach(function (file) {
            const added = withoutHeader(file.text).match(/\bwindow\s*\.\s*[A-Za-z_$][\w$]*\s*=(?!=)/g) || [];
            assert.deepStrictEqual(added, file.name === FRAME_FILE ? ['window.SPDev ='] : [], file.name);
        });
    });

    test('no script under src/spdev has a template literal', function () {
        [FRAME_FILE].concat(filesIn(PARTS_FOLDER, '.js'), filesIn('tests', '.js')).forEach(function (name) {
            assert.strictEqual(textOf(name).indexOf(BACKTICK), -1, name + ' has a template literal.');
        });
    });

    test('the frame has each of the three lines that the build replaces once', function () {
        const lines = textOf(FRAME_FILE).split('\n');
        MARKER_LINES.forEach(function (marker) {
            assert.strictEqual(lines.filter(function (line) { return line === marker; }).length, 1, marker);
        });
        assert.strictEqual(lines[0], MARKER_LINES[0]);
        // No part has one of those lines, so the build cannot replace a line of a part.
        filesIn(PARTS_FOLDER, '.js').forEach(function (name) {
            const partLines = textOf(name).split('\n');
            MARKER_LINES.forEach(function (marker) { assert.strictEqual(partLines.indexOf(marker), -1, name); });
        });
    });
});

// ### The Text the Build Joins ###

describe('The built text of the library', function () {
    const built = joinLibrary();
    const lines = built.split('\n');
    // The version as it is written in version.txt, read here without the loader's own function.
    const version = textOf('version.txt').split('\n').map(function (line) { return line.trim(); })
        .filter(function (line) { return line !== '' && line.charAt(0) !== '#'; })[0];

    test('the version is one line of version.txt, made of letters, digits, periods, hyphens, and plus signs', function () {
        assert.match(version, /^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/);
        assert.strictEqual(libraryVersion(), version);
        assert.strictEqual(textOf('version.txt').split('\n').filter(function (line) {
            return line.trim() !== '' && line.trim().charAt(0) !== '#';
        }).length, 1);
    });

    test('has the version on its first line', function () {
        assert.strictEqual(lines[0], '// spdev.js ' + version + ', the shared SharePoint library of Automators Anonymous. ' +
            'License: GNU GPL v3 or later, in the notice below.');
    });

    test('has the version in SPDEV_VERSION, once', function () {
        assert.strictEqual(lines.filter(function (line) { return line === 'var SPDEV_VERSION = \'' + version + '\';'; }).length, 1);
        assert.strictEqual(lines.filter(function (line) { return /^\s*var SPDEV_VERSION\b/.test(line); }).length, 1);
    });

    test('has none of the three lines that the build replaces', function () {
        MARKER_LINES.forEach(function (marker) { assert.strictEqual(lines.indexOf(marker), -1, marker); });
    });

    test('has each part once, whole, in the order of build-files.txt', function () {
        let last = -1;
        partFiles().forEach(function (name) {
            const part = textOf(name).replace(/\n+$/, '');
            assert.strictEqual(countOf(built, part), 1, name + ' is not in the built text once.');
            const at = built.indexOf(part);
            assert.ok(at > last, name + ' is not after the part before it.');
            last = at;
        });
    });

    test('has the frame around the parts: its header first, and the line that adds SPDev to the page last', function () {
        const frame = textOf(FRAME_FILE).split('\n');
        const partsAt = frame.indexOf(MARKER_LINES[2]);
        const firstPart = textOf(partFiles()[0]).split('\n')[0];
        const lastPartLines = textOf(partFiles()[partFiles().length - 1]).replace(/\n+$/, '').split('\n');
        // The lines of the frame after the parts are the last lines of the built text.
        const after = frame.slice(partsAt + 1).join('\n');
        assert.ok(built.endsWith(lastPartLines[lastPartLines.length - 1] + '\n' + after));
        assert.match(after, /window\.SPDev = SPDev;\n\n\}\)\(\);\n$/);
        // The lines of the frame before the parts are the first lines, with the two lines that the build replaced.
        const before = frame.slice(1, partsAt).join('\n').replace(MARKER_LINES[1], 'var SPDEV_VERSION = \'' + version + '\';');
        assert.strictEqual(built.indexOf(lines[0] + '\n' + before + '\n' + firstPart + '\n'), 0);
    });

    test('ends with one line ending, and has no carriage return', function () {
        assert.match(built, /[^\n]\n$/);
        assert.strictEqual(built.indexOf('\r'), -1);
    });

    test('is the same text each time it is joined', function () {
        assert.strictEqual(joinLibrary(), built);
    });

    test('runs as a plain script that adds SPDev to the page and no other name', function () {
        const window = { location: { origin: 'https://contoso.sharepoint.com', pathname: '/sites/example-site/SitePages/app.aspx' } };
        const page = { window: window, document: { currentScript: null } };
        vm.createContext(page);
        vm.runInContext(built, page, { filename: 'spdev.js' });
        assert.deepStrictEqual(Object.keys(page).sort(), ['document', 'window']);
        assert.deepStrictEqual(Object.keys(window).sort(), ['SPDev', 'location']);
        assert.strictEqual(window.SPDev.version, version);

        // A second run on the same page keeps the first object.
        const first = window.SPDev;
        vm.runInContext(built, page, { filename: 'spdev.js' });
        assert.strictEqual(window.SPDev, first);
        assert.deepStrictEqual(Object.keys(page).sort(), ['document', 'window']);
    });

    test('a page whose SPDev is not this library gets the library', function () {
        const window = { location: { origin: 'https://contoso.sharepoint.com', pathname: '/sites/example-site/SitePages/app.aspx' }, SPDev: {} };
        const page = { window: window, document: { currentScript: null } };
        vm.createContext(page);
        vm.runInContext(built, page, { filename: 'spdev.js' });
        assert.strictEqual(typeof window.SPDev.request, 'function');
        assert.strictEqual(window.SPDev.version, version);
    });
});
