/*
This file is part of TrackMaster
tests/files.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Small functions that the automated checks share: the folder of the repository, reading every
         file under a folder, and the source files of the app.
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

// Returns every file under a folder as a table from its path, with forward slashes, to its bytes.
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

// Returns every file under src/app (and, once it exists, src/spdev) with its text.
function sourceFiles() {
    const found = [];
    ['app', 'spdev'].forEach(function (folderName) {
        const folder = path.join(REPO_ROOT, 'src', folderName);
        if (!fs.existsSync(folder)) { return; }
        const files = readFolder(folder);
        Object.keys(files).forEach(function (name) {
            found.push({ name: 'src/' + folderName + '/' + name, text: files[name].toString('utf8') });
        });
    });
    return found;
}

module.exports = { REPO_ROOT: REPO_ROOT, readFolder: readFolder, sourceFiles: sourceFiles };
