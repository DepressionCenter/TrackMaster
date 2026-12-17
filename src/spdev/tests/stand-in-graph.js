/*
This file is part of TrackMaster
src/spdev/tests/stand-in-graph.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: The part of the stand-in that answers for Microsoft Graph: the token that a SharePoint
         page can get, a group calendar, the signed-in person's own calendar, and their picture.
         It answers the way Microsoft's documentation says Microsoft Graph does, for made-up
         events in memory.
Notes: See README file for documentation and full license information.
       sharepoint-stand-in.js uses this file. A check uses sharepoint-stand-in.js, and never
       this file alone. The file holds no check, so its name does not end in .test.js.
       Where the real answer has not been seen yet, a comment says so.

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

// ### Load Configuration ###

const GRAPH_ORIGIN = 'https://graph.microsoft.com';
// The group ID that SharePoint gives for a site with no Microsoft 365 group.
const NO_GROUP = '00000000-0000-0000-0000-000000000000';
// The made-up group of the checks.
const GROUP_ID = '11111111-2222-4333-8444-555555555555';
// The permissions on the token when a check names no others.
const USUAL_PERMISSIONS = ['Calendars.Read', 'Group.Read.All', 'User.Read'];
// The permissions that Microsoft documents for each read, any one of which is enough.
const NEEDED = {
    groupCalendar: ['Group.Read.All', 'Group.ReadWrite.All'],
    ownCalendar: ['Calendars.ReadBasic', 'Calendars.Read', 'Calendars.ReadWrite'],
    picture: ['ProfilePhoto.Read.All', 'ProfilePhoto.ReadWrite.All', 'User.Read', 'User.ReadBasic.All', 'User.Read.All',
        'User.ReadWrite', 'User.ReadWrite.All']
};
// How many events a page of an answer has when the address has no $top, and the most it can have.
const EVENTS_WITHOUT_TOP = 10;
const EVENTS_MAX_TOP = 1000;
// The sizes of picture that Microsoft documents, in pixels.
const PICTURE_SIZES = ['48x48', '64x64', '96x96', '120x120', '240x240', '360x360', '432x432', '504x504', '648x648'];

/**
 * Creates the answers for Microsoft Graph.
 * @param {Object} shared
 * @param {Object} shared.settings The settings of the stand-in. graph is the part for this file.
 * @param {Object} shared.person The signed-in person, as the stand-in keeps them.
 * @param {Function} shared.headerOf Gives the value of a header, whatever the case of its name.
 * @param {Function} shared.queryOf Splits a query string into names and values.
 * @param {Buffer} shared.picture The bytes of the made-up picture.
 * @returns {{answer: Function, token: Function, pageLoader: Function}} The functions of this part.
 */
function createGraphAnswers(shared) {
    const settings = shared.settings;

    // ### The Token ###

    function encoded(value) { return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url'); }

    /**
     * Gives the token that a page gets. It has three parts like a real one, names the signed-in
     * person in the middle part, and has a made-up signature.
     * @returns {string} The token, or one that cannot be read when the check asked for that.
     */
    function token() {
        if (settings.graph.tokenCannotBeRead) { return 'made-up-token-that-has-no-parts'; }
        return encoded({ typ: 'JWT', alg: 'none' }) + '.' +
            encoded({ aud: GRAPH_ORIGIN, name: shared.person.Title + ' é', upn: shared.person.Email, scp: settings.graph.permissions.join(' ') }) +
            '.made-up-signature';
    }

    /**
     * Gives what a SharePoint page has as window.moduleLoaderPromise, or undefined for a page
     * that has none. Microsoft does not document that name. A page of a real site had it.
     * @returns {(Promise<Object>|undefined)} The promise.
     */
    function pageLoader() {
        const how = settings.graph.pageToken;
        if (how === 'none') { return undefined; }
        const provider = {
            getToken: function (resource) {
                if (how === 'silent' || how === 'reloads') { return new Promise(function () { /* It never ends. */ }); }
                if (how === 'refused' || resource !== GRAPH_ORIGIN) { return Promise.reject(new Error('login_required for ' + shared.person.Email)); }
                return Promise.resolve(token());
            }
        };
        return Promise.resolve({ context: { aadTokenProviderFactory: { getTokenProvider: function () { return Promise.resolve(provider); } } } });
    }

    // ### Answers ###

    function jsonAnswer(status, data, moreHeaders) {
        return {
            status: status,
            // A browser lets a page read the answer of another host only with the first of these headers.
            headers: Object.assign({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Retry-After',
                'Content-Type': 'application/json;odata.metadata=minimal;odata.streaming=true;charset=utf-8' }, moreHeaders || {}),
            body: JSON.stringify(data)
        };
    }

    function errorAnswer(status, code, text, moreHeaders) {
        return jsonAnswer(status, { error: { code: code, message: text, innerError: { date: '2026-12-17T12:00:00' } } }, moreHeaders);
    }

    function isAllowed(names) {
        return names.some(function (name) { return settings.graph.permissions.indexOf(name) !== -1; });
    }

    // The answer to a read that the token has no permission for, or that Microsoft Graph refuses
    // for this person. Which code a real answer has is not known, so nothing may depend on it.
    function refused() {
        return errorAnswer(403, 'ErrorAccessDenied', 'Access is denied for ' + shared.person.Email + '. Check credentials and try again.');
    }

    // Answers a read of the events between two moments, with $select, $top, and $skip.
    function events(all, address) {
        const query = shared.queryOf(address.search);
        const start = Date.parse(query.startDateTime || '');
        const end = Date.parse(query.endDateTime || '');
        const top = query.$top === undefined ? EVENTS_WITHOUT_TOP : Number(query.$top);
        if (isNaN(start) || isNaN(end) || end <= start || !Number.isInteger(top) || top < 1 || top > EVENTS_MAX_TOP) {
            return errorAnswer(400, 'ErrorInvalidParameter', 'The parameters of the request are not valid.');
        }
        const names = query.$select ? query.$select.split(',') : null;
        const inside = all.filter(function (event) {
            const at = Date.parse(event.start);
            return at >= start && at <= end;
        });
        const skipped = Number(query.$skip || 0);
        const page = inside.slice(skipped, skipped + top).map(function (event) {
            const shown = {};
            (names || Object.keys(event)).forEach(function (name) { shown[name] = event[name] === undefined ? null : event[name]; });
            shown.id = event.id;
            return shown;
        });
        const data = { value: page };
        if (skipped + top < inside.length) {
            const next = new URL(address.href);
            next.searchParams.set('$skip', String(skipped + top));
            data['@odata.nextLink'] = next.href;
        }
        return jsonAnswer(200, data);
    }

    /**
     * Answers one request to Microsoft Graph.
     * @param {Object} request method and headers.
     * @param {URL} address The address of the request.
     * @returns {{status: number, headers: Object, body: (string|Buffer)}} The answer.
     */
    function answer(request, address) {
        if (String(request.method || 'GET').toUpperCase() !== 'GET') { return errorAnswer(405, 'MethodNotAllowed', 'The method is not allowed.'); }
        if (shared.headerOf(request.headers, 'Authorization') !== 'Bearer ' + token()) {
            return errorAnswer(401, 'InvalidAuthenticationToken', 'The access token is not valid.');
        }
        if (settings.graph.busy > 0) {
            settings.graph.busy -= 1;
            return errorAnswer(429, 'TooManyRequests', 'Too many requests.', { 'Retry-After': '3' });
        }
        const groupCalendar = /^\/v1\.0\/groups\/([0-9a-f-]{36})\/calendarView$/i.exec(address.pathname);
        if (groupCalendar) {
            // A person who is not in the group cannot read its calendar, also when the token has the permission.
            if (!isAllowed(NEEDED.groupCalendar) || !settings.graph.isInGroup) { return refused(); }
            if (groupCalendar[1].toLowerCase() !== settings.graph.groupId) { return errorAnswer(404, 'Request_ResourceNotFound', 'The group does not exist.'); }
            return events(settings.graph.groupEvents, address);
        }
        if (address.pathname === '/v1.0/me/calendarView') {
            return isAllowed(NEEDED.ownCalendar) ? events(settings.graph.ownEvents, address) : refused();
        }
        const picture = /^\/v1\.0\/me\/photos\/([0-9x]+)\/\$value$/.exec(decodeURIComponent(address.pathname));
        if (picture && PICTURE_SIZES.indexOf(picture[1]) !== -1) {
            if (!isAllowed(NEEDED.picture)) { return refused(); }
            if (!settings.graph.hasPicture) { return errorAnswer(404, 'ErrorItemNotFound', 'The photo wasn\'t found.'); }
            return {
                status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': settings.graph.pictureType }, body: shared.picture
            };
        }
        return errorAnswer(400, 'BadRequest', 'Resource not found for the segment.');
    }

    return { answer: answer, token: token, pageLoader: pageLoader };
}

/**
 * Gives the settings for Microsoft Graph, with the usual value for each one that is left out.
 * @param {Object} [given] The graph option of createStandIn.
 * @returns {Object} The settings.
 */
function graphSettings(given) {
    return Object.assign({
        pageToken: 'none', sharePointToken: false, permissions: USUAL_PERMISSIONS.slice(), tokenCannotBeRead: false, groupId: NO_GROUP, isInGroup: true,
        groupEvents: [], ownEvents: [], hasPicture: true, pictureType: 'image/jpeg', busy: 0
    }, given || {});
}

module.exports = {
    createGraphAnswers: createGraphAnswers,
    graphSettings: graphSettings,
    GRAPH_ORIGIN: GRAPH_ORIGIN,
    GROUP_ID: GROUP_ID,
    NO_GROUP: NO_GROUP
};
