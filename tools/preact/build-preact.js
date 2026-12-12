/*
This file is part of TrackMaster
tools/preact/build-preact.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Builds src/lib/preact.min.js, one plain script with Preact and its hooks, from the Preact
         package that package-lock.json names. Also copies Preact's license text to
         src/lib/preact.license.txt and updates the two checksums in src/lib/sha256sums.txt.
Notes: See README file for documentation and full license information.
       Usage, from this folder, after "npm ci":
         node build-preact.js          Writes the three files.
         node build-preact.js --check  Writes nothing. Fails when a file in src/lib differs from a new build.
       Exit codes: 0 when the files were written or match, 1 when a check or the build failed.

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

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ### Load Configuration ###
const TOOL_FOLDER = __dirname;
const LIB_FOLDER = path.join(TOOL_FOLDER, '..', '..', 'src', 'lib');
const ENTRY_FILE = path.join(TOOL_FOLDER, 'preact-entry.js');
const PACKAGE_FILE = path.join(TOOL_FOLDER, 'package.json');
const PREACT_FOLDER = path.join(TOOL_FOLDER, 'node_modules', 'preact');
const SCRIPT_NAME = 'preact.min.js';
const LICENSE_NAME = 'preact.license.txt';
const CHECKSUM_NAME = 'sha256sums.txt';
// The oldest browsers the built file must run in. Every browser that SharePoint Online supports is newer.
const BROWSER_TARGET = ['chrome100', 'edge100', 'firefox100', 'safari15'];

// Stops the tool with a message that says what happened and what to do next.
function fail(message) {
    console.error('The Preact tool stopped: ' + message);
    process.exit(1);
}

// Returns the SHA-256 checksum of some bytes, as 64 lowercase characters.
function sha256(bytes) {
    return crypto.createHash('sha256').update(bytes).digest('hex');
}

// Returns the lines of sha256sums.txt as a table from file name to checksum. A missing file gives an empty table.
function readChecksums(checksumPath) {
    const table = {};
    if (!fs.existsSync(checksumPath)) { return table; }
    fs.readFileSync(checksumPath, 'utf8').split('\n').forEach(function (line) {
        const parts = line.replace(/\r/g, '').trim().split(/\s+/);
        if (parts.length === 2) { table[parts[1]] = parts[0].toLowerCase(); }
    });
    return table;
}

// Writes the table back in the form "checksum, two spaces, file name", sorted by file name, with LF line endings.
function writeChecksums(checksumPath, table) {
    const lines = Object.keys(table).sort().map(function (name) { return table[name] + '  ' + name; });
    fs.writeFileSync(checksumPath, lines.join('\n') + '\n');
}

// ### Validate Inputs ###

// Returns the version of the Preact package in node_modules, after checking that it is
// the exact version that package.json asks for.
function readPreactVersion() {
    const wanted = JSON.parse(fs.readFileSync(PACKAGE_FILE, 'utf8')).devDependencies.preact;
    if (!/^\d+\.\d+\.\d+$/.test(wanted)) {
        fail('package.json must name one exact version of preact, such as 11.3.0, and it names "' + wanted +
            '". Correct it, run "npm install", then run this tool again.');
    }
    const installedFile = path.join(PREACT_FOLDER, 'package.json');
    if (!fs.existsSync(installedFile)) {
        fail('the Preact package is not installed. Run "npm ci" in tools/preact, then run this tool again.');
    }
    const installed = JSON.parse(fs.readFileSync(installedFile, 'utf8')).version;
    if (installed !== wanted) {
        fail('package.json asks for Preact ' + wanted + ', but node_modules has ' + installed +
            '. Run "npm ci" in tools/preact, then run this tool again.');
    }
    return installed;
}

// ### Build the File ###

// Builds the script in memory and returns its bytes. Two builds from the same packages give the same bytes.
async function buildScript(version) {
    let esbuild;
    try {
        esbuild = require('esbuild');
    } catch (missing) {
        fail('esbuild is not installed. Run "npm ci" in tools/preact, then run this tool again.');
    }
    const result = await esbuild.build({
        entryPoints: [ENTRY_FILE],
        bundle: true,
        format: 'iife',
        platform: 'browser',
        target: BROWSER_TARGET,
        minify: true,
        charset: 'ascii',
        legalComments: 'none',
        write: false,
        logLevel: 'silent',
        banner: {
            js: '/* Preact ' + version + ', with its hooks. MIT License, Copyright (c) 2015-present Jason Miller. ' +
                'The license text is in preact.license.txt. Built from the preact package on npm by ' +
                'tools/preact/build-preact.js in the TrackMaster repository. Do not edit this file by hand. */'
        }
    });
    if (result.errors.length > 0 || result.outputFiles.length !== 1) {
        fail('esbuild did not build the file. Run the tool again. If it fails again, run "npm ci" first.');
    }
    return Buffer.from(result.outputFiles[0].contents);
}

// ### Save or Compare Results ###

async function main() {
    const checkOnly = process.argv.indexOf('--check') !== -1;
    const version = readPreactVersion();
    const script = await buildScript(version);
    // The license text is stored with LF line endings, whatever the package has.
    const license = Buffer.from(fs.readFileSync(path.join(PREACT_FOLDER, 'LICENSE'), 'utf8').replace(/\r/g, ''));
    const scriptPath = path.join(LIB_FOLDER, SCRIPT_NAME);
    const licensePath = path.join(LIB_FOLDER, LICENSE_NAME);
    const checksumPath = path.join(LIB_FOLDER, CHECKSUM_NAME);

    if (checkOnly) {
        const problems = [];
        [[scriptPath, script, SCRIPT_NAME], [licensePath, license, LICENSE_NAME]].forEach(function (item) {
            if (!fs.existsSync(item[0])) {
                problems.push('src/lib/' + item[2] + ' is missing.');
            } else if (!fs.readFileSync(item[0]).equals(item[1])) {
                problems.push('src/lib/' + item[2] + ' differs from a new build of Preact ' + version + '.');
            }
        });
        const listed = readChecksums(checksumPath);
        if (listed[SCRIPT_NAME] !== sha256(script)) {
            problems.push('src/lib/' + CHECKSUM_NAME + ' has another checksum for ' + SCRIPT_NAME + '.');
        }
        if (listed[LICENSE_NAME] !== sha256(license)) {
            problems.push('src/lib/' + CHECKSUM_NAME + ' has another checksum for ' + LICENSE_NAME + '.');
        }
        if (problems.length > 0) {
            fail(problems.join(' ') + ' Nobody should edit these files by hand. Run "node build-preact.js" ' +
                'to write them again, then look at what changed before you commit it.');
        }
        console.log('src/lib/' + SCRIPT_NAME + ' is the same as a new build of Preact ' + version +
            ' (' + script.length + ' bytes).');
        return;
    }

    fs.mkdirSync(LIB_FOLDER, { recursive: true });
    fs.writeFileSync(scriptPath, script);
    fs.writeFileSync(licensePath, license);
    const table = readChecksums(checksumPath);
    table[SCRIPT_NAME] = sha256(script);
    table[LICENSE_NAME] = sha256(license);
    writeChecksums(checksumPath, table);
    console.log('Wrote src/lib/' + SCRIPT_NAME + ' with Preact ' + version + ' (' + script.length + ' bytes), ' +
        'src/lib/' + LICENSE_NAME + ', and their checksums in src/lib/' + CHECKSUM_NAME + '.');
}

main().catch(function (error) {
    fail('an unexpected error happened (' + error.message + '). Run "npm ci" in tools/preact, then run this tool again.');
});
