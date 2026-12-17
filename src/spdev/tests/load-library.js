/*
This file is part of TrackMaster
src/spdev/tests/load-library.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Joins the parts of spdev.js the way the build does, and runs the library in Node.js on
         a made-up page, so that its checks need no browser, no build, and no package.
Notes: See README file for documentation and full license information.
       joinLibrary must give the same text as build.sh and build.ps1 write to
       dist/SiteAssets/scripts/spdev.js. A check in tests/build.spec.js compares the two.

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

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const standInModule = require('./sharepoint-stand-in');

// ### Load Configuration ###
const LIBRARY_DIR = path.resolve(__dirname, '..');
const BUILT_FILE = 'spdev.js';
// The three lines of src/spdev/spdev.js that the build replaces. build.sh and build.ps1 have the same lines.
const TITLE_MARKER = '// spdev.js: the build puts the version of the library on this line.';
const VERSION_MARKER = 'var SPDEV_VERSION = \'\';';
const PARTS_MARKER = '// The build puts the parts of the library here.';

// ### Join the Parts ###

// Returns the lines of a text file with carriage returns removed. A last line with no line
// ending is still a line.
function linesOf(filePath) {
    const lines = fs.readFileSync(filePath, 'utf8').replace(/\r/g, '').split('\n');
    if (lines[lines.length - 1] === '') { lines.pop(); }
    return lines;
}

/**
 * Reads the version of the library from src/spdev/version.txt.
 * @returns {string} The first line that is not empty and does not start with #, such as 0.1.0.
 */
function libraryVersion() {
    const lines = linesOf(path.join(LIBRARY_DIR, 'version.txt')).map(function (line) { return line.trim(); });
    return lines.filter(function (line) { return line !== '' && line.charAt(0) !== '#'; })[0] || '';
}

/**
 * Reads the source files of the library from the lines of a list of parts.
 * @param {Array<string>} lines The lines of src/spdev/build-files.txt. A line that is empty
 *     or starts with # names no file.
 * @returns {Array<string>} The source files in the order of the list, such as parts/requests.js.
 * @throws {Error} When a line is not "spdev.js, space, source file". The message has the
 *     number and the text of the line, and says what to do next.
 */
function partsIn(lines) {
    const parts = [];
    lines.forEach(function (line, index) {
        const words = line.trim().split(/\s+/);
        if (!words[0] || words[0].charAt(0) === '#') { return; }
        if (words.length !== 2 || words[0] !== BUILT_FILE) {
            throw new Error('Line ' + (index + 1) + ' of src/spdev/build-files.txt is not "' + BUILT_FILE +
                ', space, source file". The line is "' + line.trim() + '". Correct that line, then run the checks again.');
        }
        parts.push(words[1]);
    });
    return parts;
}

/**
 * Reads src/spdev/build-files.txt.
 * @returns {Array<string>} The source files of the library in the order the build joins them,
 *     such as parts/requests.js.
 * @throws {Error} As partsIn does.
 */
function partFiles() {
    return partsIn(linesOf(path.join(LIBRARY_DIR, 'build-files.txt')));
}

/**
 * Joins the frame of the library and its parts into the text of the built file.
 * @returns {string} The same text that the build writes to dist/SiteAssets/scripts/spdev.js.
 */
function joinLibrary() {
    const version = libraryVersion();
    const partLines = [];
    partFiles().forEach(function (file, index) {
        // One empty line between two parts.
        if (index > 0) { partLines.push(''); }
        linesOf(path.join(LIBRARY_DIR, file)).forEach(function (line) { partLines.push(line); });
    });
    const joined = [];
    linesOf(path.join(LIBRARY_DIR, 'spdev.js')).forEach(function (line) {
        if (line === TITLE_MARKER) {
            joined.push('// spdev.js ' + version + ', the shared SharePoint library of Automators Anonymous. ' +
                'License: GNU GPL v3 or later, in the notice below.');
        } else if (line === VERSION_MARKER) {
            joined.push('var SPDEV_VERSION = \'' + version + '\';');
        } else if (line === PARTS_MARKER) {
            partLines.forEach(function (partLine) { joined.push(partLine); });
        } else {
            joined.push(line);
        }
    });
    return joined.join('\n') + '\n';
}

// ### Run the Library on a Made-Up Page ###

/**
 * Runs the library on a made-up page and gives back what a check needs.
 * @param {Object} [options]
 * @param {Object} [options.standIn] The stand-in for SharePoint that answers the requests. The
 *     default is a new one.
 * @param {string} [options.pageAddress] The address of the page. The default is a page in the
 *     SitePages folder of the first made-up site.
 * @param {Object} [options.pageObject] A value for window._spPageContextInfo. With none, the
 *     page has no such object, as some modern pages do not.
 * @param {string} [options.scriptAddress] The address the library was loaded from. The default
 *     is in the SiteAssets library of the first made-up site. Pass '' for none.
 * @param {boolean} [options.realTimers] True to wait for real time. By default a wait ends
 *     without waiting, the wait that is due first ends first, and its length in seconds is
 *     added to waits when it ends.
 * @returns {{SPDev: Object, window: Object, standIn: Object, waits: Array<number>, loadAgain: Function, moveTime: Function, runInPage: Function}}
 *     The library's object, the made-up page's window, the stand-in, the waits that ended, in
 *     seconds and in the order they ended, loadAgain, which runs the built file once more
 *     on the same page, as a web part can, and gives back the page's SPDev object, and
 *     moveTime, which takes a number of seconds and makes the date and time of the page that
 *     much later, or earlier for a number below 0. Until a check calls moveTime, the page has
 *     the real date and time. moveTime ends no wait. runInPage takes an object of names, the
 *     text of a script, and its file name. It puts the names on the page and runs the script
 *     there, next to the library, as an app on the same page does.
 */
function loadLibrary(options) {
    const opts = options || {};
    const standIn = opts.standIn || standInModule.createStandIn();
    const pageAddress = new URL(opts.pageAddress || standInModule.SITE_URL + '/SitePages/app.aspx');
    const scriptAddress = opts.scriptAddress === undefined ?
        standInModule.SITE_URL + '/SiteAssets/scripts/spdev.js' : opts.scriptAddress;
    const waits = [];
    // The timers that have not ended, the made-up time in milliseconds, and whether the next
    // timer is already set to end.
    const timers = [];
    let madeUpTime = 0;
    let isEndingATimer = false;
    // How far a check has moved the date and time of the page, in milliseconds.
    let timeMovedBy = 0;

    // The Date of the made-up page. It is the real Date, with the time that a check added.
    class PageDate extends Date {
        // With no value, the date is the page's own time. With values, it is the date they name.
        constructor(...values) {
            if (values.length === 0) { super(Date.now() + timeMovedBy); } else { super(...values); }
        }

        // The page's own time, in milliseconds.
        static now() {
            return Date.now() + timeMovedBy;
        }
    }

    // Sets the timer that is due first to end once everything that is ready to run has run.
    function endTimersInOrder() {
        if (isEndingATimer || timers.length === 0) { return; }
        isEndingATimer = true;
        setImmediate(function () {
            isEndingATimer = false;
            let first = 0;
            timers.forEach(function (timer, index) {
                if (timer.due < timers[first].due) { first = index; }
            });
            const timer = timers.splice(first, 1)[0];
            if (!timer) { return; }
            // Two timers that run together end in the order of their lengths, as in a browser.
            madeUpTime = timer.due;
            waits.push(timer.milliseconds / 1000);
            endTimersInOrder();
            timer.callback();
        });
    }

    const window = {
        location: { origin: pageAddress.origin, pathname: pageAddress.pathname, href: pageAddress.href }
    };
    if (opts.pageObject) { window._spPageContextInfo = opts.pageObject; }
    // What SharePoint's own scripts put on a page, through which a script can ask for a token.
    const pageLoader = standIn.pageLoader ? standIn.pageLoader() : undefined;
    if (pageLoader) { window.moduleLoaderPromise = pageLoader; }
    const page = {
        window: window,
        document: { currentScript: scriptAddress ? { src: scriptAddress } : null },
        fetch: standIn.fetch,
        URL: URL,
        atob: atob,
        btoa: btoa,
        Uint8Array: Uint8Array,
        AbortController: AbortController,
        Date: PageDate,
        console: console,
        // A wait ends without waiting, unless the check asked for real time. A time limit is not a
        // wait: it is a timer that is cleared when the answer arrives, so it never ends early here.
        setTimeout: function (callback, milliseconds) {
            if (opts.realTimers) { return setTimeout(callback, milliseconds); }
            const timer = { callback: callback, milliseconds: milliseconds, due: madeUpTime + milliseconds };
            timers.push(timer);
            endTimersInOrder();
            return timer;
        },
        clearTimeout: function (timer) {
            if (opts.realTimers) { clearTimeout(timer); return; }
            const at = timers.indexOf(timer);
            if (at !== -1) { timers.splice(at, 1); }
        }
    };
    vm.createContext(page);
    const builtText = joinLibrary();
    vm.runInContext(builtText, page, { filename: 'spdev.js' });
    return {
        SPDev: window.SPDev,
        window: window,
        standIn: standIn,
        waits: waits,
        loadAgain: function () {
            vm.runInContext(builtText, page, { filename: 'spdev.js' });
            return window.SPDev;
        },
        moveTime: function (seconds) { timeMovedBy += seconds * 1000; },
        runInPage: function (names, text, fileName) {
            Object.assign(page, names);
            return vm.runInContext(text, page, { filename: fileName });
        }
    };
}

module.exports = {
    joinLibrary: joinLibrary,
    libraryVersion: libraryVersion,
    partFiles: partFiles,
    partsIn: partsIn,
    loadLibrary: loadLibrary,
    LIBRARY_DIR: LIBRARY_DIR
};
