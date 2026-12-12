/*
This file is part of TrackMaster
tests/build.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Checks of the build. build.sh and build.ps1 write identical files, and dist/ in the repository
         is the same as a new build. A changed or unlisted library file, a wrong version, and an output
         folder that already has files each stop the build with a message.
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

// ### Load Configuration ###
const IS_WINDOWS = process.platform === 'win32';
// On Windows, "bash" alone can be the Windows Subsystem for Linux, which cannot run the build
// from a Windows folder the same way. Git for Windows has the bash that the build is written for.
const GIT_BASH_PATHS = ['C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files (x86)\\Git\\bin\\bash.exe'];
// The version and the build code that the build wrote into dist/.
const BUILT_ENTRY_POINT = path.join(REPO_ROOT, 'dist', 'SiteAssets', 'scripts', 'trackmaster.js');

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
            results.slice(1).forEach(function (other) {
                expect(differences(first.files, other.files), first.name + ' and ' + other.name + ' wrote different files').toEqual([]);
            });

            const distFolder = path.join(REPO_ROOT, 'dist');
            expect(fs.existsSync(distFolder), 'dist/ is missing. Run build.ps1 or build.sh, then commit dist/.').toBe(true);
            expect(differences(first.files, readFolder(distFolder)),
                'dist/ differs from a new build. Run build.ps1 or build.sh, then commit dist/.').toEqual([]);

            // Every line ending is LF, and no file starts with a byte order mark.
            ['SiteAssets/scripts/trackmaster.js', 'SiteAssets/styles/trackmaster.css', 'SitePages/trackmaster.html.txt'].forEach(function (name) {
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
        const listed = fs.readFileSync(path.join(REPO_ROOT, 'src', 'app', 'build-files.txt'), 'utf8').split('\n')
            .map(function (line) { return line.replace(/\r/g, '').trim(); })
            .filter(function (line) { return line && !line.startsWith('#'); })
            .map(function (line) { return line.split(/[ \t]+/)[1]; });
        expect(listed.length).toBeGreaterThan(0);
        let position = -1;
        listed.forEach(function (partFile) {
            const next = built.indexOf('\nsrc/app/' + partFile + '\n');
            expect(next, partFile + ' is missing from the built file, or out of order').toBeGreaterThan(position);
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
            const unchanged = codeOfCopy('unchanged');
            expect(unchanged).toMatch(/^[0-9a-f]{12}$/);
            expect(unchanged, 'A copy of the repository gives another build code than dist/').toBe(codeIn(BUILT_ENTRY_POINT));

            const changes = [
                { label: 'style-sheet', file: ['src', 'app', 'trackmaster.css'], add: '\n/* changed */\n' },
                { label: 'part', file: ['src', 'app', 'parts', 'core.js'], add: '\n// changed\n' },
                { label: 'entry-point', file: ['src', 'app', 'trackmaster.js'], add: '\n// changed\n' },
                { label: 'markup', file: ['src', 'app', 'trackmaster.html.txt'], add: '\n<!-- changed -->\n' },
                { label: 'version', file: ['src', 'app', 'version.txt'], replaceWith: '2.0-beta2\n' }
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
