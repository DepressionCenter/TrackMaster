/*
This file is part of TrackMaster
tests/files.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Small functions that the automated checks share: the folder of the repository, reading every
         file under a folder, and the source files of the app and of the shared SharePoint library.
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

const REPO_ROOT = path.resolve(__dirname, '..');
// In src/spdev, these are not source files that the build reads: the license text, the notice,
// the library's own page, and the folder with its checks.
const NOT_SOURCE = /^(LICENSE|NOTICE|README\.md|tests\/.*)$/;

/**
 * Reads every file under a folder.
 * @param {string} folder The full path of the folder.
 * @returns {Object<string, Buffer>} A table from each file's path inside the folder, with
 *     forward slashes, to its bytes.
 */
function readFolder(folder) {
    const files = {};
    function walk(current, prefix) {
        fs.readdirSync(current, { withFileTypes: true }).forEach(function (entry) {
            const full = path.join(current, entry.name);
            if (entry.isDirectory()) { walk(full, prefix + entry.name + '/'); }
            else { files[prefix + entry.name] = fs.readFileSync(full); }
        });
    }
    walk(folder, '');
    return files;
}

/**
 * Reads the source files of the app, in src/app, and of the shared SharePoint library, in
 * src/spdev. A folder that is missing is left out.
 * @returns {Array<{name: string, text: string}>} Each file's path from the top of the
 *     repository, such as src/app/parts/core.js, and its text.
 */
function sourceFiles() {
    const found = [];
    ['app', 'spdev'].forEach(function (folderName) {
        const folder = path.join(REPO_ROOT, 'src', folderName);
        if (!fs.existsSync(folder)) { return; }
        const files = readFolder(folder);
        Object.keys(files).forEach(function (name) {
            if (folderName === 'spdev' && NOT_SOURCE.test(name)) { return; }
            found.push({ name: 'src/' + folderName + '/' + name, text: files[name].toString('utf8') });
        });
    });
    return found;
}

module.exports = { REPO_ROOT: REPO_ROOT, readFolder: readFolder, sourceFiles: sourceFiles };
