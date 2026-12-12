/*
This file is part of TrackMaster
tests/build.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Checks of the build. build.sh and build.ps1 write identical files, and dist/ in the repository
         is the same as a new build. The built spdev.js, the shared SharePoint library, is the text that
         the library's own checks run. A changed or unlisted library file, a wrong version, a wrong list
         of parts, a missing marker line, and an output folder that already has files each stop the
         build with a message.
Notes: See README file for documentation and full license information.
       These checks need bash and PowerShell 7 (pwsh) on the computer. On Windows they also run
       Windows PowerShell 5.1. They never change dist/ or src/: each build writes to a new folder
       in the computer's folder for temporary files.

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

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { REPO_ROOT, readFolder } = require('./files');
const { joinLibrary } = require('../src/spdev/tests/load-library.js');

// ### Load Configuration ###
const IS_WINDOWS = process.platform === 'win32';
// On Windows, "bash" alone can be the Windows Subsystem for Linux, which cannot run the build
// from a Windows folder the same way. Git for Windows has the bash that the build is written for.
const GIT_BASH_PATHS = ['C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files (x86)\\Git\\bin\\bash.exe'];
// The version and the build code that the build wrote into dist/.
const BUILT_ENTRY_POINT = path.join(REPO_ROOT, 'dist', 'SiteAssets', 'scripts', 'trackmaster.js');
// The shared SharePoint library: its path inside a build's output folder, and the three lines of its
// frame, src/spdev/spdev.js, that the build replaces. build.sh and build.ps1 have the same three lines.
const BUILT_LIBRARY_NAME = 'SiteAssets/scripts/spdev.js';
const LIBRARY_MARKERS = [
    '// spdev.js: the build puts the version of the library on this line.',
    'var SPDEV_VERSION = \'\';',
    '// The build puts the parts of the library here.'
];

// Returns the bash of Git for Windows: the one named in TRACKMASTER_BASH, the one that belongs
// to the git on the PATH, or the one in a usual folder. Stops with a message when there is none.
function gitBashOnWindows() {
    const candidates = GIT_BASH_PATHS.slice();
    const asked = childProcess.spawnSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true });
    if (!asked.error && asked.status === 0) {
        // git answers with a folder such as C:/Program Files/Git/mingw64/libexec/git-core.
        candidates.unshift(path.resolve(String(asked.stdout).trim(), '..', '..', '..', 'bin', 'bash.exe'));
    }
    const found = candidates.find(function (candidate) { return fs.existsSync(candidate); });
    if (!found) {
        throw new Error('The check could not find the bash of Git for Windows. Install Git for Windows, ' +
            'or set TRACKMASTER_BASH to the full path of its bash.exe, then run the checks again.');
    }
    return found;
}

// Each way of running the build: its name, the program, and the values that come before the output folder.
function buildTools(root) {
    const bash = process.env.TRACKMASTER_BASH || (IS_WINDOWS ? gitBashOnWindows() : 'bash');
    const tools = [
        { name: 'build.sh with bash', program: bash, before: [path.join(root, 'build.sh').replace(/\\/g, '/')], folderFlag: [] },
        { name: 'build.ps1 with PowerShell 7', program: 'pwsh',
          before: ['-NoLogo', '-NoProfile', '-File', path.join(root, 'build.ps1')], folderFlag: ['-OutputFolder'] }
    ];
    if (IS_WINDOWS) {
        tools.push({ name: 'build.ps1 with Windows PowerShell 5.1', program: 'powershell.exe',
            before: ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'build.ps1')],
            folderFlag: ['-OutputFolder'] });
    }
    return tools;
}

// Runs one build. Returns its exit code and what it printed. outputFolder may be empty.
function runBuild(tool, outputFolder) {
    const values = tool.before.concat(outputFolder ? tool.folderFlag.concat([outputFolder.replace(/\\/g, '/')]) : []);
    // Windows PowerShell 5.1 loads the wrong commands when it gets the list of module folders
    // of the PowerShell 7 that started the checks, so each build starts without that list.
    const environment = Object.assign({}, process.env);
    Object.keys(environment).forEach(function (name) {
        if (name.toLowerCase() === 'psmodulepath') { delete environment[name]; }
    });
    const result = childProcess.spawnSync(tool.program, values, { encoding: 'utf8', windowsHide: true, env: environment });
    if (result.error) {
        throw new Error('The check could not run ' + tool.name + ' (' + result.error.code + '). Install ' +
            (tool.folderFlag.length === 0 ? 'bash, or set TRACKMASTER_BASH to the full path of bash' : tool.program) +
            ', then run the checks again.');
    }
    return { status: result.status, output: String(result.stdout) + String(result.stderr) };
}

// Lists the paths in which two folders differ: a file in one only, or with other bytes.
function differences(first, second) {
    const names = Object.keys(first).concat(Object.keys(second)).filter(function (name, index, all) {
        return all.indexOf(name) === index;
    }).sort();
    return names.filter(function (name) {
        return !first[name] || !second[name] || !first[name].equals(second[name]);
    });
}

// Copies the build scripts and src/ to a new folder, so a check can change a file without touching the repository.
function copyOfRepository() {
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'trackmaster-copy-'));
    fs.copyFileSync(path.join(REPO_ROOT, 'build.sh'), path.join(copy, 'build.sh'));
    fs.copyFileSync(path.join(REPO_ROOT, 'build.ps1'), path.join(copy, 'build.ps1'));
    fs.cpSync(path.join(REPO_ROOT, 'src'), path.join(copy, 'src'), { recursive: true });
    return copy;
}

function newFolder(prefix) {
    return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function removeFolder(folder) {
    fs.rmSync(folder, { recursive: true, force: true });
}

// Returns the lines of a text file with carriage returns removed.
function linesOf(file) {
    return fs.readFileSync(file, 'utf8').split('\n').map(function (line) { return line.replace(/\r/g, ''); });
}

// Returns the lines of a version file or a list of parts that are not empty and are not comments.
function linesWithValues(file) {
    return linesOf(file).map(function (line) { return line.trim(); })
        .filter(function (line) { return line && !line.startsWith('#'); });
}

// Returns the source files that a list of parts names, in the order of the list.
function listedParts(listFile) {
    return linesWithValues(listFile).map(function (line) { return line.split(/[ \t]+/)[1]; });
}

// Runs every build on a copy of the repository and checks that each one stops with the message.
// label goes into the names of the output folders, so that two runs on one copy use different folders.
function expectEveryBuildStops(copy, label, message) {
    buildTools(copy).forEach(function (tool) {
        const run = runBuild(tool, path.join(copy, 'out-' + label + '-' + tool.program.replace(/[^a-z]/gi, '')));
        expect(run.status, tool.name + ' printed: ' + run.output).toBe(1);
        expect(run.output, tool.name).toContain(message);
    });
}

// ### Checks ###

test.describe('The build', function () {
    // The builds run one after the other, because each one reads the same source files.
    test.describe.configure({ mode: 'serial' });

    test('build.sh and build.ps1 write identical files, and dist/ is the same as a new build', function () {
        const work = newFolder('trackmaster-build-');
        try {
            const results = buildTools(REPO_ROOT).map(function (tool, index) {
                const folder = path.join(work, 'build-' + index);
                const run = runBuild(tool, folder);
                expect(run.status, tool.name + ' printed: ' + run.output).toBe(0);
                return { name: tool.name, files: readFolder(folder) };
            });
            const first = results[0];
            expect(Object.keys(first.files).length).toBeGreaterThan(5);

            // Every build writes the shared SharePoint library, and it is the text that the library's
            // own checks run.
            const joinedLibrary = Buffer.from(joinLibrary(), 'utf8');
            results.forEach(function (result) {
                const builtLibrary = result.files[BUILT_LIBRARY_NAME];
                expect(builtLibrary, result.name + ' did not write ' + BUILT_LIBRARY_NAME).toBeTruthy();
                expect(builtLibrary.equals(joinedLibrary), result.name + ' wrote a ' + BUILT_LIBRARY_NAME +
                    ' that differs from the text of joinLibrary() in src/spdev/tests/load-library.js').toBe(true);
            });
            results.slice(1).forEach(function (other) {
                expect(differences(first.files, other.files), first.name + ' and ' + other.name + ' wrote different files').toEqual([]);
            });

            const distFolder = path.join(REPO_ROOT, 'dist');
            expect(fs.existsSync(distFolder), 'dist/ is missing. Run build.ps1 or build.sh, then commit dist/.').toBe(true);
            expect(differences(first.files, readFolder(distFolder)),
                'dist/ differs from a new build. Run build.ps1 or build.sh, then commit dist/.').toEqual([]);

            // Every line ending is LF, and no file starts with a byte order mark.
            [BUILT_LIBRARY_NAME, 'SiteAssets/scripts/trackmaster.js', 'SiteAssets/styles/trackmaster.css', 'SitePages/trackmaster.html.txt'].forEach(function (name) {
                expect(first.files[name].includes(13), name + ' has a carriage return').toBe(false);
                expect(first.files[name][0] === 0xEF && first.files[name][1] === 0xBB, name + ' starts with a byte order mark').toBe(false);
            });
        } finally {
            removeFolder(work);
        }
    });

    test('the built file has the version, the build code, and every part, in order', function () {
        const built = fs.readFileSync(path.join(REPO_ROOT, 'dist', 'SiteAssets', 'scripts', 'trackmaster.js'), 'utf8');
        expect(built).toMatch(/^var TM_VERSION = '[0-9A-Za-z][0-9A-Za-z.+-]*';$/m);
        expect(built).toMatch(/^var TM_BUILD = '[0-9a-f]{12}';$/m);
        expect(built).not.toContain('// The build puts the parts of the app here.');
        const listed = listedParts(path.join(REPO_ROOT, 'src', 'app', 'build-files.txt'));
        expect(listed.length).toBeGreaterThan(0);
        let position = -1;
        listed.forEach(function (partFile) {
            const next = built.indexOf('\nsrc/app/' + partFile + '\n');
            expect(next, partFile + ' is missing from the built file, or out of order').toBeGreaterThan(position);
            position = next;
        });
    });

    test('the built library has its version on the first line and in its code, and every part, in order', function () {
        const built = linesOf(path.join(REPO_ROOT, 'dist', BUILT_LIBRARY_NAME));
        const version = linesWithValues(path.join(REPO_ROOT, 'src', 'spdev', 'version.txt'))[0];
        expect(version).toMatch(/^[0-9A-Za-z][0-9A-Za-z.+-]*$/);
        expect(built[0]).toBe('// spdev.js ' + version + ', the shared SharePoint library of Automators Anonymous. ' +
            'License: GNU GPL v3 or later, in the notice below.');
        // The one line that sets the version is the line with the version of src/spdev/version.txt.
        expect(built.filter(function (line) { return line.indexOf('var SPDEV_VERSION =') === 0; }))
            .toEqual(['var SPDEV_VERSION = \'' + version + '\';']);
        LIBRARY_MARKERS.forEach(function (marker) {
            expect(built, 'The built library still has the line: ' + marker).not.toContain(marker);
        });
        const listed = listedParts(path.join(REPO_ROOT, 'src', 'spdev', 'build-files.txt'));
        expect(listed.length).toBeGreaterThan(0);
        let position = -1;
        listed.forEach(function (partFile) {
            const next = built.indexOf('src/spdev/' + partFile, position + 1);
            expect(next, partFile + ' is missing from the built library, or out of order').toBeGreaterThan(position);
            position = next;
        });
    });

    test('the build code changes when any file the build reads changes', function () {
        const copy = copyOfRepository();
        try {
            // One way of running the build is enough, because the first check shows that they all write the same files.
            const tool = buildTools(copy)[1];
            const codeIn = function (file) {
                const found = /^var TM_BUILD = '([0-9a-f]{12})';$/m.exec(fs.readFileSync(file, 'utf8'));
                return found ? found[1] : '';
            };
            const codeOfCopy = function (label) {
                const folder = path.join(copy, 'out-' + label);
                const run = runBuild(tool, folder);
                expect(run.status, label + ': ' + run.output).toBe(0);
                return codeIn(path.join(folder, 'SiteAssets', 'scripts', 'trackmaster.js'));
            };
            expect(fs.existsSync(path.join(copy, 'src', 'spdev', 'spdev.js')), 'The copy has no src/spdev').toBe(true);
            const firstLibraryPart = listedParts(path.join(copy, 'src', 'spdev', 'build-files.txt'))[0];
            const unchanged = codeOfCopy('unchanged');
            expect(unchanged).toMatch(/^[0-9a-f]{12}$/);
            expect(unchanged, 'A copy of the repository gives another build code than dist/').toBe(codeIn(BUILT_ENTRY_POINT));

            const changes = [
                { label: 'style-sheet', file: ['src', 'app', 'trackmaster.css'], add: '\n/* changed */\n' },
                { label: 'part', file: ['src', 'app', 'parts', 'core.js'], add: '\n// changed\n' },
                { label: 'entry-point', file: ['src', 'app', 'trackmaster.js'], add: '\n// changed\n' },
                { label: 'markup', file: ['src', 'app', 'trackmaster.html.txt'], add: '\n<!-- changed -->\n' },
                { label: 'version', file: ['src', 'app', 'version.txt'], replaceWith: '2.0-beta2\n' },
                { label: 'library-part', file: ['src', 'spdev'].concat(firstLibraryPart.split('/')), add: '\n// changed\n' },
                { label: 'library-frame', file: ['src', 'spdev', 'spdev.js'], add: '\n// changed\n' },
                { label: 'library-version', file: ['src', 'spdev', 'version.txt'], replaceWith: '9.9.9-check\n' },
                { label: 'library-list', file: ['src', 'spdev', 'build-files.txt'], add: '\n# changed\n' }
            ];
            const seen = [unchanged];
            changes.forEach(function (change) {
                const file = path.join.apply(path, [copy].concat(change.file));
                const before = fs.readFileSync(file);
                if (change.replaceWith) { fs.writeFileSync(file, change.replaceWith); }
                else { fs.appendFileSync(file, change.add); }
                const code = codeOfCopy(change.label);
                expect(seen, 'A change to the ' + change.label + ' gave a build code that was seen before').not.toContain(code);
                seen.push(code);
                fs.writeFileSync(file, before);
            });
        } finally {
            removeFolder(copy);
        }
    });

    test('a changed library file stops both builds with a message that names it', function () {
        const copy = copyOfRepository();
        try {
            fs.appendFileSync(path.join(copy, 'src', 'lib', 'tabulator.min.js'), '\n// changed');
            buildTools(copy).forEach(function (tool) {
                const run = runBuild(tool, path.join(copy, 'out-' + tool.program.replace(/[^a-z]/gi, '')));
                expect(run.status, tool.name).toBe(1);
                expect(run.output, tool.name).toContain('Build failed: src/lib/tabulator.min.js does not match its checksum in src/lib/sha256sums.txt.');
            });
        } finally {
            removeFolder(copy);
        }
    });

    test('a file in src/lib with no checksum stops both builds with a message that names it', function () {
        const copy = copyOfRepository();
        try {
            fs.writeFileSync(path.join(copy, 'src', 'lib', 'extra.min.js'), 'var extra = 1;\n');
            buildTools(copy).forEach(function (tool) {
                const run = runBuild(tool, path.join(copy, 'out-' + tool.program.replace(/[^a-z]/gi, '')));
                expect(run.status, tool.name).toBe(1);
                expect(run.output, tool.name).toContain('Build failed: src/lib/extra.min.js is not listed in src/lib/sha256sums.txt.');
            });
        } finally {
            removeFolder(copy);
        }
    });

    test('a version with characters that are not allowed stops both builds', function () {
        const copy = copyOfRepository();
        try {
            fs.writeFileSync(path.join(copy, 'src', 'app', 'version.txt'), "# A comment\n2.0'; alert(1); '\n");
            buildTools(copy).forEach(function (tool) {
                const run = runBuild(tool, path.join(copy, 'out-' + tool.program.replace(/[^a-z]/gi, '')));
                expect(run.status, tool.name).toBe(1);
                expect(run.output, tool.name).toContain('Build failed: src/app/version.txt must have one version, such as 2.0-beta1');
            });
        } finally {
            removeFolder(copy);
        }
    });

    test('a source file outside src/app in the list of parts stops both builds', function () {
        const copy = copyOfRepository();
        try {
            fs.appendFileSync(path.join(copy, 'src', 'app', 'build-files.txt'), 'trackmaster.js ../lib/xlsx.full.min.js\n');
            buildTools(copy).forEach(function (tool) {
                const run = runBuild(tool, path.join(copy, 'out-' + tool.program.replace(/[^a-z]/gi, '')));
                expect(run.status, tool.name).toBe(1);
                expect(run.output, tool.name).toContain('Build failed: src/app/build-files.txt names the source file ../lib/xlsx.full.min.js.');
            });
        } finally {
            removeFolder(copy);
        }
    });

    test('a library version with characters that are not allowed stops both builds', function () {
        const copy = copyOfRepository();
        try {
            fs.writeFileSync(path.join(copy, 'src', 'spdev', 'version.txt'), "# A comment\n0.1'; alert(1); '\n");
            expectEveryBuildStops(copy, 'version',
                'Build failed: src/spdev/version.txt must have one version, such as 0.1.0, made of letters, digits, periods, hyphens, and plus signs.');
        } finally {
            removeFolder(copy);
        }
    });

    test('a source file outside src/spdev in the library\'s list of parts stops both builds', function () {
        const copy = copyOfRepository();
        try {
            fs.appendFileSync(path.join(copy, 'src', 'spdev', 'build-files.txt'), '\nspdev.js ../app/parts/core.js\n');
            expectEveryBuildStops(copy, 'outside',
                'Build failed: src/spdev/build-files.txt names the source file ../app/parts/core.js. A source file is a path inside src/spdev/, such as parts/requests.js,');
        } finally {
            removeFolder(copy);
        }
    });

    test('a built file other than spdev.js in the library\'s list of parts stops both builds', function () {
        const copy = copyOfRepository();
        try {
            const firstPart = listedParts(path.join(copy, 'src', 'spdev', 'build-files.txt'))[0];
            fs.appendFileSync(path.join(copy, 'src', 'spdev', 'build-files.txt'), '\ntrackmaster.js ' + firstPart + '\n');
            expectEveryBuildStops(copy, 'built-file',
                'Build failed: src/spdev/build-files.txt names the built file trackmaster.js, and the only built file that this list may name is spdev.js.');
        } finally {
            removeFolder(copy);
        }
    });

    test('a part of the library that is listed twice, or is missing, stops both builds with a message that names it', function () {
        const copy = copyOfRepository();
        try {
            const list = path.join(copy, 'src', 'spdev', 'build-files.txt');
            const before = fs.readFileSync(list);
            const firstPart = listedParts(list)[0];
            fs.appendFileSync(list, '\nspdev.js ' + firstPart + '\n');
            expectEveryBuildStops(copy, 'twice', 'Build failed: src/spdev/build-files.txt lists ' + firstPart + ' twice.');
            fs.writeFileSync(list, before);
            fs.appendFileSync(list, '\nspdev.js parts/not-there.js\n');
            expectEveryBuildStops(copy, 'missing',
                'Build failed: src/spdev/parts/not-there.js is listed in src/spdev/build-files.txt but the file is missing.');
        } finally {
            removeFolder(copy);
        }
    });

    test('a missing file of the library stops both builds with a message that names it', function () {
        const copy = copyOfRepository();
        try {
            fs.rmSync(path.join(copy, 'src', 'spdev', 'version.txt'));
            expectEveryBuildStops(copy, 'no-version',
                'Build failed: src/spdev/version.txt is missing. Restore it from git and run the build again.');
        } finally {
            removeFolder(copy);
        }
    });

    test('a frame of the library without one of its three lines stops both builds with a message that names the line', function () {
        const copy = copyOfRepository();
        try {
            const frame = path.join(copy, 'src', 'spdev', 'spdev.js');
            const frameLines = linesOf(frame);
            LIBRARY_MARKERS.forEach(function (marker, index) {
                expect(frameLines.filter(function (line) { return line === marker; }), 'src/spdev/spdev.js and its line: ' + marker).toHaveLength(1);
                fs.writeFileSync(frame, frameLines.filter(function (line) { return line !== marker; }).join('\n'));
                expectEveryBuildStops(copy, 'line-' + index,
                    'Build failed: src/spdev/spdev.js must contain the line "' + marker + '" exactly once, but it appears 0 times.');
            });
        } finally {
            removeFolder(copy);
        }
    });

    test('an output folder that already has files is refused, and its files stay', function () {
        const work = newFolder('trackmaster-used-');
        try {
            const kept = path.join(work, 'keep.txt');
            fs.writeFileSync(kept, 'This file must stay.\n');
            buildTools(REPO_ROOT).forEach(function (tool) {
                const run = runBuild(tool, work);
                expect(run.status, tool.name).toBe(1);
                expect(run.output, tool.name).toContain('already has files in it. Give a folder that is empty or does not exist yet.');
                expect(fs.readFileSync(kept, 'utf8'), tool.name).toBe('This file must stay.\n');
                expect(fs.readdirSync(work), tool.name).toEqual(['keep.txt']);
            });
        } finally {
            removeFolder(work);
        }
    });
});
