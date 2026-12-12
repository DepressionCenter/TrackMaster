/*
This file is part of TrackMaster
tests/preact.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Checks of src/lib/preact.min.js: it is the same as a new build from the versions in the lock
         file of tools/preact, it names its version and license, and it uses no eval and no module loader.
Notes: See README file for documentation and full license information.
       These checks need the packages of the Preact tool. Run "npm ci" in tools/preact first.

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
const path = require('path');
const { test, expect } = require('@playwright/test');
const { REPO_ROOT } = require('./files');

test.describe('The Preact file', function () {
    test('is the same as a new build from the versions in the lock file', function () {
        const toolFolder = path.join(REPO_ROOT, 'tools', 'preact');
        expect(fs.existsSync(path.join(toolFolder, 'node_modules', 'preact')),
            'The Preact tool has no packages yet. Run "npm ci" in tools/preact, then run the checks again.').toBe(true);
        const result = childProcess.spawnSync(process.execPath, [path.join(toolFolder, 'build-preact.js'), '--check'],
            { encoding: 'utf8', windowsHide: true });
        expect(result.status, String(result.stdout) + String(result.stderr)).toBe(0);
        expect(result.stdout).toContain('is the same as a new build of Preact');
    });

    test('names its version and license on its first line, and uses no eval and no module loader', function () {
        const file = fs.readFileSync(path.join(REPO_ROOT, 'src', 'lib', 'preact.min.js'), 'utf8');
        const wanted = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tools', 'preact', 'package.json'), 'utf8')).devDependencies.preact;
        expect(file.split('\n')[0]).toContain('Preact ' + wanted + ', with its hooks. MIT License');
        expect(file).not.toMatch(/\beval\s*\(|new Function\b|define\.amd|\bimport\s*\(/);
    });
});
