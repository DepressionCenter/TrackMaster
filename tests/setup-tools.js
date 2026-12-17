/*
This file is part of TrackMaster
tests/setup-tools.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: Runs the parts of the app that draw nothing in Node.js, with the stand-in for SharePoint, so
         that the checks of List setup and Site check need no browser and no build. It also makes the made-up
         sites that those checks start from: one with every list, and one with the 37 earlier lists.
Notes: See README file for documentation and full license information.
       Every name and address here is made up.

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
const { loadLibrary } = require('../src/spdev/tests/load-library');
const { createStandIn, MASKS } = require('../src/spdev/tests/sharepoint-stand-in.js');

// ### Load Configuration ###

const PARTS_FOLDER = path.resolve(__dirname, '..', 'src', 'app', 'parts');
// The parts of the app that List setup and Site check need, in the order the build joins them.
const PARTS = ['core.js', 'data.js', 'lists.js', 'setup.js', 'site-check.js'];
// The five lists and the library that the site with the earlier lists does not have.
const LATER_LISTS = ['/Lists/tmInteractions', '/Lists/tmInteractionPeople', '/Lists/tmSavedViews', '/Lists/tmEmailDomains',
    '/Lists/tmCleanupRules', '/tmRecordFiles'];
// The columns that the earlier lists do not have, and the two that had no index then.
const LATER_COLUMNS = [['/Lists/tmPeople', 'PrimaryTeam'], ['/Lists/tmConsultations', 'MatchKey'], ['/Lists/tmAutomationRequests', 'Person'],
    ['/Lists/tmAutomationRequests', 'Result']];
const LATER_INDEXES = [['/Lists/tmConsultations', 'ConsultationDate'], ['/Lists/tmEvents', 'EventDate']];

// ### Run the Parts ###

/**
 * Runs the app's parts with a stand-in for SharePoint.
 * @param {Object} [standIn] The stand-in. The default is an empty site whose signed-in person has Full Control.
 * @param {Object<string, Function>} [changes] For a part, such as lists.js, a function that gets
 *     its source text and returns another one, so that a check can make a mistake on purpose.
 * @returns {{TrackMaster: Object, standIn: Object, consoleLines: Array<string>}} The app's object,
 *     the stand-in, and every line that the app wrote to the browser console.
 */
function loadApp(standIn, changes) {
    const answers = standIn || ownerStandIn();
    const library = loadLibrary({ standIn: answers });
    const consoleLines = [];
    function keep() { consoleLines.push(Array.prototype.join.call(arguments, ' ')); }
    const names = { TrackMaster: { core: {}, data: {}, ui: {} }, SPDev: library.SPDev, console: { log: keep, warn: keep, error: keep } };
    PARTS.forEach(function (name) {
        const file = path.join(PARTS_FOLDER, name);
        const text = fs.readFileSync(file, 'utf8');
        const change = changes && changes[name];
        const used = change ? change(text) : text;
        if (change && used === text) { throw new Error('The check changed nothing in ' + name + '.'); }
        // The app and the library are on one page, so an error of the library is an Error for the app too.
        library.runInPage(names, used, file);
    });
    return { TrackMaster: names.TrackMaster, standIn: answers, consoleLines: consoleLines };
}

/**
 * A stand-in for an empty site whose signed-in person has Full Control.
 * @param {Object} [options] The options of createStandIn.
 * @returns {Object} The stand-in.
 */
function ownerStandIn(options) {
    return createStandIn(Object.assign({ siteMask: MASKS.fullControl }, options || {}));
}

/**
 * A made-up site on which List setup has created everything.
 * @param {Object} [options] The options of createStandIn.
 * @returns {Promise<Object>} The stand-in of the site. The requests of List setup are not in its log.
 */
async function finishedSite(options) {
    const standIn = ownerStandIn(options);
    await loadApp(standIn).TrackMaster.setup.run();
    standIn.requests.length = 0;
    return standIn;
}

/**
 * A made-up site with the 37 lists of an earlier version: without five lists, the library, and
 * four columns, with two indexes and three options missing, and with attached files turned on.
 * @returns {Promise<Object>} The stand-in of the site.
 */
async function earlierSite() {
    const standIn = await finishedSite();
    LATER_LISTS.forEach(function (address) { standIn.removeList(address); });
    LATER_COLUMNS.forEach(function (one) { removeColumn(standIn, one[0], one[1]); });
    LATER_INDEXES.forEach(function (one) { fieldOf(standIn, one[0], one[1]).Indexed = false; });
    const automationType = fieldOf(standIn, '/Lists/tmAutomationRequests', 'AutomationType');
    automationType.Choices = automationType.Choices.filter(function (option) {
        return option !== 'Update one person' && option !== 'Refresh publications for a contact type';
    });
    const status = fieldOf(standIn, '/Lists/tmAutomationRequests', 'Status');
    status.Choices = status.Choices.filter(function (option) { return option !== 'Failed'; });
    standIn.allLists().forEach(function (list) { list.attachments = true; });
    return standIn;
}

// ### Look at the Made-Up Site ###

/**
 * Gives a column of a made-up list as the stand-in keeps it.
 * @param {Object} standIn The stand-in.
 * @param {string} address The address of the list, such as /Lists/tmPeople.
 * @param {string} name The internal name of the column.
 * @returns {(Object|undefined)} The column, or undefined when the list has none of that name.
 */
function fieldOf(standIn, address, name) {
    return standIn.listAt(address).fields.filter(function (field) { return field.InternalName === name; })[0];
}

// Removes a column from a made-up list, as a person does in the list settings.
function removeColumn(standIn, address, name) {
    const list = standIn.listAt(address);
    list.fields = list.fields.filter(function (field) { return field.InternalName !== name; });
    list.columns = list.columns.filter(function (column) { return column !== name && column !== name + 'Id'; });
}

/**
 * Gives the requests that could change something, without the ones for a request digest.
 * @param {Object} standIn The stand-in.
 * @returns {Array<string>} Each request as its method and its path.
 */
function changesSent(standIn) {
    return standIn.requests.filter(function (request) { return request.method !== 'GET' && !/contextinfo$/.test(request.path); })
        .map(function (request) { return request.method + ' ' + request.path; });
}

/**
 * Gives a copy of a value that has the prototypes of this file, because the app runs in a
 * context of its own.
 * @param {*} value The value.
 * @returns {*} The copy.
 */
function plain(value) { return JSON.parse(JSON.stringify(value)); }

module.exports = {
    loadApp: loadApp,
    ownerStandIn: ownerStandIn,
    finishedSite: finishedSite,
    earlierSite: earlierSite,
    fieldOf: fieldOf,
    removeColumn: removeColumn,
    changesSent: changesSent,
    plain: plain
};
