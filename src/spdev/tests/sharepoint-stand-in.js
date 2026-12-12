/*
This file is part of TrackMaster
src/spdev/tests/sharepoint-stand-in.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The one stand-in for SharePoint Online that the automated checks use. It answers the
         requests of spdev.js, the shared SharePoint library, the way the SharePoint development
         skill says SharePoint does, from made-up sites, lists, rows, and people kept in memory.
         The library's own checks and the app's checks in tests/ both use it.
Notes: See README file for documentation and full license information.
       It needs Node.js only, and no package. Nothing here is sent to the internet.
       The stand-in must not supply what a real page is not known to supply. Where SharePoint's
       real answer has not been seen yet, a comment says so, and an option gives the other answer.
       It knows only the addresses that the library uses today. Add an address when a new part
       of the library needs it, and answer it the way the skill says SharePoint does.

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

// The made-up host and sites. contoso is the made-up name in Microsoft's own examples.
const ORIGIN = 'https://contoso.sharepoint.com';
const SITE_PATH = '/sites/example-site';
const SUBSITE_PATH = '/sites/example-site/team-a';
// SharePoint gives the first 100 rows of a list when the address has no $top.
const ROWS_WITHOUT_TOP = 100;
// The numbers Microsoft documents for each permission, as PermissionKind. Permission n is bit n - 1.
const PERMISSION_KINDS = {
    ViewListItems: 1, AddListItems: 2, EditListItems: 3, DeleteListItems: 4,
    OpenItems: 6, ViewVersions: 7, ManageLists: 12, ViewFormPages: 13, Open: 17, ViewPages: 18,
    AddAndCustomizePages: 19, ManagePermissions: 26, BrowseUserInfo: 28, ManageWeb: 31,
    UseClientIntegration: 37, UseRemoteAPIs: 38, CreateAlerts: 40
};
// A picture of one transparent pixel, which stands for a person's picture.
const ONE_PIXEL_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
// The text SharePoint sends when a request digest is missing or has run out.
const DIGEST_ERROR_TEXT = 'The security validation for this page is invalid and might be corrupted. ' +
    'Please use your web browser\'s Back button to try your operation again.';

// ### Masks ###

/**
 * Builds a permission mask from the names of the permissions in it.
 * @param {Array<string>} kinds Names from PERMISSION_KINDS, such as ['ViewListItems', 'Open'].
 * @returns {{High: string, Low: string}} The mask in the form SharePoint sends it: two numbers as text.
 */
function maskOf(kinds) {
    let high = 0;
    let low = 0;
    kinds.forEach(function (kind) {
        const bit = PERMISSION_KINDS[kind] - 1;
        if (bit < 32) { low = (low | (1 << bit)) >>> 0; } else { high = (high | (1 << (bit - 32))) >>> 0; }
    });
    return { High: String(high), Low: String(low) };
}

// Masks for three kinds of person. Full Control is the one mask that Microsoft documents as a whole.
const MASKS = {
    fullControl: { High: '2147483647', Low: '4294967295' },
    member: maskOf(['ViewListItems', 'AddListItems', 'EditListItems', 'DeleteListItems', 'OpenItems', 'ViewVersions',
        'ViewFormPages', 'Open', 'ViewPages', 'BrowseUserInfo', 'UseClientIntegration', 'UseRemoteAPIs', 'CreateAlerts']),
    visitor: maskOf(['ViewListItems', 'OpenItems', 'ViewVersions', 'ViewFormPages', 'Open', 'ViewPages',
        'BrowseUserInfo', 'UseClientIntegration', 'UseRemoteAPIs', 'CreateAlerts'])
};

// ### Small Functions ###

// Returns the value of a header, whatever the case of its name, or ''.
function headerOf(headers, name) {
    const wanted = name.toLowerCase();
    let found = '';
    Object.keys(headers || {}).forEach(function (key) {
        if (key.toLowerCase() === wanted) { found = String(headers[key]); }
    });
    return found;
}

// Returns the text between the apostrophes of a quoted value, with each doubled apostrophe
// read as one, or null when the value is not quoted.
function unquoted(value) {
    const found = /^'((?:[^']|'')*)'$/.exec(value);
    return found ? found[1].replace(/''/g, '\'') : null;
}

// Splits a query string into names and values. Each is decoded once, as SharePoint does, so a
// value that was encoded twice still has % codes in it and matches nothing.
function queryOf(search) {
    const query = {};
    search.replace(/^\?/, '').split('&').forEach(function (pair) {
        if (!pair) { return; }
        const at = pair.indexOf('=');
        const name = decodeURIComponent(at === -1 ? pair : pair.slice(0, at));
        query[name] = at === -1 ? '' : decodeURIComponent(pair.slice(at + 1));
    });
    return query;
}

// ### The Stand-In ###

/**
 * Creates one stand-in for SharePoint, with its own sites, lists, rows, and signed-in person.
 * @param {Object} [options]
 * @param {Object} [options.person] The signed-in person: Id, Title, LoginName, Email, IsSiteAdmin.
 * @param {{High: string, Low: string}} [options.siteMask] What the person may do on every site.
 *     The default is MASKS.member.
 * @param {Array<number>} [options.owners] The IDs of the people in each site's owners group.
 * @param {boolean} [options.ownersGroupReadable] False to refuse a read of the owners group
 *     with HTTP 403, as a site does when only its owners may see who is in the group.
 * @param {number} [options.digestSeconds] How long a request digest is good for. The default is 1800.
 * @param {boolean} [options.filterIgnoresCase] False to make eq in a filter compare letter case.
 *     Whether SharePoint ignores letter case there has not been seen on a real site.
 * @param {boolean} [options.saveGivesVersion] False to leave the ETag header out of the answer
 *     to a change. Whether SharePoint sends it has not been seen on a real site.
 * @returns {Object} The stand-in. See the end of this function for what it has.
 */
function createStandIn(options) {
    const opts = options || {};
    const state = {
        signedIn: true,
        signedOutAs: '',
        networkDown: false,
        neverAnswers: false,
        busy: null,
        nextFailure: null,
        digestCount: 0,
        goodDigests: {},
        requests: [],
        fetchCalls: [],
        recycleBin: []
    };
    const person = Object.assign({
        Id: 7,
        Title: 'Pat Example',
        LoginName: 'i:0#.f|membership|pat@example.org',
        Email: 'pat@example.org',
        IsSiteAdmin: false
    }, opts.person || {});
    const sites = [
        { path: SITE_PATH, collection: SITE_PATH, title: 'Example Site', lists: {} },
        { path: SUBSITE_PATH, collection: SITE_PATH, title: 'Team A', lists: {} }
    ];
    const settings = {
        siteMask: opts.siteMask || MASKS.member,
        owners: opts.owners || [3],
        ownersGroupReadable: opts.ownersGroupReadable !== false,
        digestSeconds: opts.digestSeconds === undefined ? 1800 : opts.digestSeconds,
        filterIgnoresCase: opts.filterIgnoresCase !== false,
        saveGivesVersion: opts.saveGivesVersion !== false
    };

    // ### Answers ###

    function jsonAnswer(status, data, moreHeaders) {
        const headers = Object.assign({ 'Content-Type': 'application/json;odata=nometadata;streaming=true;charset=utf-8' },
            moreHeaders || {});
        return { status: status, headers: headers, body: data === null ? '' : JSON.stringify(data) };
    }

    // The form of an error in the small answer shape.
    function errorAnswer(status, code, text, moreHeaders) {
        return jsonAnswer(status, { 'odata.error': { code: code, message: { lang: 'en-US', value: text } } }, moreHeaders);
    }

    // The page SharePoint sends, with HTTP 200, in place of data when the sign-in has ended.
    function signInPage() {
        return {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
            body: '<!DOCTYPE html><html lang="en"><head><title>Sign in to your account</title></head>' +
                '<body><p>Sign in</p></body></html>'
        };
    }

    // ### Sites and Lists ###

    // Finds the site that an address is in: the site with the longest path that the address starts with.
    function nearestSite(pathBeforeApi) {
        const lower = pathBeforeApi.toLowerCase();
        let found = null;
        sites.forEach(function (candidate) {
            const sitePath = candidate.path.toLowerCase();
            const isInside = lower === sitePath || lower.indexOf(sitePath + '/') === 0;
            if (isInside && (!found || candidate.path.length > found.path.length)) { found = candidate; }
        });
        return found;
    }

    function listAt(site, serverRelativeAddress) {
        const wanted = String(serverRelativeAddress).toLowerCase();
        let found = null;
        Object.keys(site.lists).forEach(function (address) {
            if ((site.path + address).toLowerCase() === wanted) { found = site.lists[address]; }
        });
        return found;
    }

    function versionTag(row) {
        return '"' + row.version + '"';
    }

    // Returns a row with only the columns that $select names. Without $select, every column.
    function selected(list, row, select) {
        const names = select ? select.split(',').map(function (name) { return name.trim(); }) : ['Id'].concat(list.columns);
        const shown = {};
        for (let i = 0; i < names.length; i++) {
            if (names[i] !== 'Id' && list.columns.indexOf(names[i]) === -1) { return { unknown: names[i] }; }
            shown[names[i]] = names[i] === 'Id' ? row.Id : (row.values[names[i]] === undefined ? null : row.values[names[i]]);
        }
        return { row: shown };
    }

    // Tests one row against a filter made of "Column eq value" parts joined with "and".
    // Returns true or false, or the name of a column the list does not have.
    function passesFilter(list, row, filter) {
        // One part at a time, so that the word "and" inside a quoted value stays part of the value.
        const onePart = /^\s*(\w+)\s+eq\s+('(?:[^']|'')*'|[^\s']+)(?:\s+and\s+|\s*$)/i;
        let rest = filter;
        while (rest) {
            const found = onePart.exec(rest);
            if (!found) { return { unknown: rest }; }
            rest = rest.slice(found[0].length);
            const column = found[1];
            if (column !== 'Id' && list.columns.indexOf(column) === -1) { return { unknown: column }; }
            const actual = column === 'Id' ? row.Id : row.values[column];
            const text = unquoted(found[2]);
            if (text === null) {
                if (Number(found[2]) !== actual) { return { passes: false }; }
            } else {
                const left = settings.filterIgnoresCase ? String(actual).toLowerCase() : String(actual);
                const right = settings.filterIgnoresCase ? text.toLowerCase() : text;
                if (actual === null || actual === undefined || left !== right) { return { passes: false }; }
            }
        }
        return { passes: true };
    }

    // ### Rows ###

    function readRows(list, query, address) {
        let rows = list.rows.slice();
        if (query.$filter) {
            const kept = [];
            for (let i = 0; i < rows.length; i++) {
                const result = passesFilter(list, rows[i], query.$filter);
                if (result.unknown) {
                    return errorAnswer(400, '-1, Microsoft.SharePoint.SPException',
                        'The field or property \'' + result.unknown + '\' does not exist.');
                }
                if (result.passes) { kept.push(rows[i]); }
            }
            rows = kept;
        }
        // The link to the next page says which row the last page ended with.
        const token = /p_ID=(\d+)/.exec(query.$skiptoken || '');
        if (token) { rows = rows.filter(function (row) { return row.Id > Number(token[1]); }); }
        const top = query.$top === undefined ? ROWS_WITHOUT_TOP : Number(query.$top);
        if (!Number.isInteger(top) || top < 1) {
            return errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'The query is not valid.');
        }
        const page = rows.slice(0, top);
        const shown = [];
        for (let i = 0; i < page.length; i++) {
            const result = selected(list, page[i], query.$select);
            if (result.unknown) {
                return errorAnswer(400, '-1, Microsoft.SharePoint.SPException',
                    'The field or property \'' + result.unknown + '\' does not exist.');
            }
            shown.push(result.row);
        }
        const answer = { value: shown };
        if (rows.length > top) {
            // The link keeps the query as it was sent, without the mark of an earlier page.
            const kept = address.search.replace(/^\?/, '').split('&').filter(function (pair) {
                return pair && !/^(\$|%24)skiptoken=/i.test(pair);
            });
            kept.push('%24skiptoken=' + encodeURIComponent('Paged=TRUE&p_ID=' + page[page.length - 1].Id));
            answer['odata.nextLink'] = address.origin + address.pathname + '?' + kept.join('&');
        }
        return jsonAnswer(200, answer);
    }

    // Reads the body of a save. Returns the values, or an answer that refuses the body.
    function valuesOf(list, request) {
        let body;
        try { body = JSON.parse(request.body || ''); } catch (notJson) { body = null; }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'The body is not valid JSON.') };
        }
        const contentType = headerOf(request.headers, 'Content-Type').toLowerCase();
        const isVerbose = contentType.indexOf('odata=verbose') !== -1;
        if (isVerbose && (!body.__metadata || body.__metadata.type !== list.rowType)) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
                'A type named \'' + (body.__metadata ? body.__metadata.type : '') + '\' could not be resolved by the model.') };
        }
        // A body with no type, in the small form. This has not been seen on a real site yet.
        if (!isVerbose && body.__metadata) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
                'The property \'__metadata\' does not exist on type \'' + list.rowType + '\'.') };
        }
        const values = {};
        const names = Object.keys(body).filter(function (name) { return name !== '__metadata'; });
        for (let i = 0; i < names.length; i++) {
            if (list.columns.indexOf(names[i]) === -1) {
                return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
                    'The property \'' + names[i] + '\' does not exist on type \'' + list.rowType + '\'.') };
            }
            values[names[i]] = body[names[i]];
        }
        return { values: values };
    }

    function answerItems(site, list, rest, method, request, query, address) {
        if (rest === '/items') {
            if (method === 'GET') { return readRows(list, query, address); }
            if (method !== 'POST') { return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.'); }
            const read = valuesOf(list, request);
            if (read.refused) { return read.refused; }
            list.lastId += 1;
            const added = { Id: list.lastId, version: 1, values: read.values };
            list.rows.push(added);
            return jsonAnswer(201, selected(list, added, '').row, { ETag: versionTag(added) });
        }
        const found = /^\/items\((\d+)\)$/.exec(rest);
        if (!found) { return null; }
        const index = list.rows.findIndex(function (row) { return row.Id === Number(found[1]); });
        if (index === -1) {
            return errorAnswer(404, '-2130575338, System.ArgumentException',
                'Item does not exist. It may have been deleted by another user.');
        }
        const row = list.rows[index];
        if (method === 'GET') {
            const result = selected(list, row, query.$select);
            if (result.unknown) {
                return errorAnswer(400, '-1, Microsoft.SharePoint.SPException',
                    'The field or property \'' + result.unknown + '\' does not exist.');
            }
            return jsonAnswer(200, result.row, { ETag: versionTag(row) });
        }
        if (method !== 'MERGE' && method !== 'PUT' && method !== 'DELETE') {
            return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.');
        }
        // With no If-Match, or with *, SharePoint replaces the row whatever its version is.
        const ifMatch = headerOf(request.headers, 'If-Match');
        if (ifMatch && ifMatch !== '*' && ifMatch !== versionTag(row)) {
            return errorAnswer(412, '-1, Microsoft.SharePoint.Client.ClientServiceException',
                'The request ETag value \'' + ifMatch + '\' does not match the object\'s ETag value \'' + versionTag(row) + '\'.');
        }
        if (method === 'DELETE') {
            list.rows.splice(index, 1);
            state.recycleBin.push({ list: list.address, Id: row.Id });
            return jsonAnswer(200, null);
        }
        const read = valuesOf(list, request);
        if (read.refused) { return read.refused; }
        Object.keys(read.values).forEach(function (name) { row.values[name] = read.values[name]; });
        row.version += 1;
        return jsonAnswer(204, null, settings.saveGivesVersion ? { ETag: versionTag(row) } : {});
    }

    // ### One Request ###

    function answerApi(site, apiPath, method, request, address) {
        const query = queryOf(address.search);
        const lowerPath = apiPath.toLowerCase();

        if (lowerPath === 'contextinfo') {
            // contextinfo accepts POST only, and needs no request digest.
            if (method !== 'POST') { return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.'); }
            state.digestCount += 1;
            const digest = '0x' + String(state.digestCount).padStart(8, '0') + 'ABCDEF,11 Dec 2026 12:00:00 -0000';
            state.goodDigests[digest] = true;
            return jsonAnswer(200, {
                FormDigestTimeoutSeconds: settings.digestSeconds,
                FormDigestValue: digest,
                LibraryVersion: '16.0.0.0',
                SiteFullUrl: ORIGIN + site.collection,
                WebFullUrl: ORIGIN + site.path
            });
        }
        // Every other POST needs a request digest that is still good.
        if (request.method === 'POST' && !state.goodDigests[headerOf(request.headers, 'X-RequestDigest')]) {
            return errorAnswer(403, '-2130575251, Microsoft.SharePoint.SPException', DIGEST_ERROR_TEXT);
        }
        if (lowerPath === 'web') {
            return jsonAnswer(200, { Title: site.title, Url: ORIGIN + site.path, ServerRelativeUrl: site.path });
        }
        if (lowerPath === 'web/currentuser') {
            return jsonAnswer(200, {
                Id: person.Id, Title: person.Title, LoginName: person.LoginName,
                Email: person.Email, IsSiteAdmin: person.IsSiteAdmin
            });
        }
        if (lowerPath === 'web/effectivebasepermissions') {
            return jsonAnswer(200, { High: settings.siteMask.High, Low: settings.siteMask.Low });
        }
        if (lowerPath === 'web/associatedownergroup/users') {
            if (!settings.ownersGroupReadable) {
                return errorAnswer(403, '-2147024891, System.UnauthorizedAccessException',
                    'Access denied. You do not have permission to perform this action or access this resource.');
            }
            return jsonAnswer(200, { value: settings.owners.map(function (id) { return { Id: id }; }) });
        }
        if (lowerPath === 'web/recyclebin') {
            return jsonAnswer(200, { value: state.recycleBin.map(function (item, index) { return { Id: 'recycled-' + (index + 1) }; }) });
        }
        const listCall = /^web\/getlist\(([^)]*)\)(\/.*)?$/i.exec(apiPath);
        if (listCall) {
            const named = listCall[1].charAt(0) === '@' ? query[listCall[1]] : decodeURIComponent(listCall[1]);
            const listAddress = named === undefined ? null : unquoted(named);
            const list = listAddress === null ? null : listAt(site, listAddress);
            if (!list) {
                return errorAnswer(404, '-2130575322, System.IO.FileNotFoundException',
                    'List does not exist. The page you selected contains a list that does not exist. ' +
                    'It may have been deleted by another user.');
            }
            const rest = (listCall[2] || '').toLowerCase();
            if (rest === '') {
                return jsonAnswer(200, { Id: list.id, Title: list.title, ListItemEntityTypeFullName: list.rowType });
            }
            if (rest === '/effectivebasepermissions') {
                const mask = list.mask || settings.siteMask;
                return jsonAnswer(200, { High: mask.High, Low: mask.Low });
            }
            const itemsAnswer = answerItems(site, list, rest, method, request, query, address);
            if (itemsAnswer) { return itemsAnswer; }
        }
        return errorAnswer(404, '-1, Microsoft.SharePoint.Client.ResourceNotFoundException',
            'Cannot find resource for the request ' + apiPath.split('/').pop() + '.');
    }

    /**
     * Answers one request the way SharePoint does.
     * @param {Object} request
     * @param {string} request.method GET or POST. A MERGE, PUT, or DELETE arrives as a POST with
     *     the X-HTTP-Method header, as the library sends it.
     * @param {string} request.url The full address.
     * @param {Object} [request.headers] The headers of the request.
     * @param {string} [request.body] The body, as text.
     * @returns {{status: number, headers: Object, body: (string|Buffer)}} The answer.
     */
    function answer(request) {
        const address = new URL(request.url);
        const sent = String(request.method || 'GET').toUpperCase();
        const method = sent === 'POST' && headerOf(request.headers, 'X-HTTP-Method') ?
            headerOf(request.headers, 'X-HTTP-Method').toUpperCase() : sent;
        const path = decodeURIComponent(address.pathname);
        // The log has the method and the path only, and never the query, which can hold a value.
        state.requests.push({ method: method, path: path });

        if (address.origin !== ORIGIN) { return errorAnswer(404, '-1, System.Exception', 'This host is not known.'); }
        const pictureAt = path.toLowerCase().indexOf('/_layouts/15/userphoto.aspx');
        if (pictureAt !== -1 && nearestSite(path.slice(0, pictureAt))) {
            return { status: 200, headers: { 'Content-Type': 'image/png' }, body: ONE_PIXEL_PNG };
        }
        const apiAt = path.toLowerCase().indexOf('/_api/');
        const site = apiAt === -1 ? null : nearestSite(path.slice(0, apiAt));
        if (!site) {
            return { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' },
                body: '<!DOCTYPE html><html lang="en"><head><title>Not found</title></head><body><p>404 FILE NOT FOUND</p></body></html>' };
        }
        if (!state.signedIn) {
            if (state.signedOutAs === 'page') { return signInPage(); }
            return { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: '401 UNAUTHORIZED' };
        }
        if (state.busy && state.busy.times > 0) {
            state.busy.times -= 1;
            const busyHeaders = state.busy.retryAfter === null ? {} : { 'Retry-After': String(state.busy.retryAfter) };
            return errorAnswer(state.busy.status, '-1, Microsoft.SharePoint.SPException',
                'The request has been throttled. Please try again later.', busyHeaders);
        }
        if (state.nextFailure) {
            const failure = state.nextFailure;
            state.nextFailure = null;
            return errorAnswer(failure.status, failure.code, failure.text);
        }
        return answerApi(site, path.slice(apiAt + '/_api/'.length), method, request, address);
    }

    /**
     * Stands in for the browser's fetch, for checks that run in Node.js without a browser.
     * @param {string} url The full address.
     * @param {Object} [init] method, headers, body, credentials, and signal, as fetch takes them.
     * @returns {Promise<Object>} An answer with status, ok, headers.get(name), and text().
     */
    function fetchStandIn(url, init) {
        const settingsOfCall = init || {};
        state.fetchCalls.push({
            url: String(url),
            method: String(settingsOfCall.method || 'GET'),
            credentials: settingsOfCall.credentials,
            headers: Object.assign({}, settingsOfCall.headers || {})
        });
        if (state.networkDown) { return Promise.reject(new TypeError('Failed to fetch')); }
        if (state.neverAnswers) {
            // The answer never comes. The promise ends only when the caller's time limit stops the request.
            return new Promise(function (resolve, reject) {
                if (!settingsOfCall.signal) { return; }
                settingsOfCall.signal.addEventListener('abort', function () {
                    const stopped = new Error('The operation was aborted.');
                    stopped.name = 'AbortError';
                    reject(stopped);
                });
            });
        }
        const result = answer({
            method: settingsOfCall.method, url: String(url), headers: settingsOfCall.headers, body: settingsOfCall.body
        });
        return Promise.resolve({
            status: result.status,
            ok: result.status >= 200 && result.status < 300,
            headers: { get: function (name) { return headerOf(result.headers, name) || null; } },
            text: function () { return Promise.resolve(Buffer.isBuffer(result.body) ? result.body.toString('latin1') : result.body); }
        });
    }

    /**
     * Adds a made-up list to one of the sites.
     * @param {string} address The list's address after the site address, such as /Lists/Members.
     * @param {Object} [list]
     * @param {string} [list.sitePath] The path of the site. The default is the first site.
     * @param {Array<string>} [list.columns] The internal names of its columns, besides Id. The default is ['Title'].
     * @param {Array<Object>} [list.rows] The values of its first rows. Each row gets the next Id and version 1.
     * @param {{High: string, Low: string}} [list.mask] What the person may do on this list. The default is the site's mask.
     * @returns {Object} The list, with rows, each row as { Id, version, values }.
     */
    function addList(address, list) {
        const given = list || {};
        const site = sites.find(function (candidate) { return candidate.path === (given.sitePath || SITE_PATH); });
        const name = address.split('/').pop();
        const added = {
            address: address,
            id: '00000000-0000-4000-8000-' + String(Object.keys(site.lists).length + 1).padStart(12, '0'),
            title: name,
            rowType: 'SP.Data.' + name + 'ListItem',
            columns: given.columns || ['Title'],
            mask: given.mask || null,
            rows: [],
            lastId: 0
        };
        (given.rows || []).forEach(function (values) {
            added.lastId += 1;
            added.rows.push({ Id: added.lastId, version: 1, values: Object.assign({}, values) });
        });
        site.lists[address] = added;
        return added;
    }

    return {
        answer: answer,
        fetch: fetchStandIn,
        addList: addList,
        // The signed-in person, as SharePoint describes them. A check can change a value.
        person: person,
        // What the stand-in answers with. A check can change a value, such as siteMask.
        settings: settings,
        // Every request the stand-in answered, as { method, path }, in order.
        requests: state.requests,
        // Every call of the stand-in for fetch, as { url, method, credentials, headers }, in order.
        fetchCalls: state.fetchCalls,
        // The rows that were deleted, as { list, Id }.
        recycleBin: state.recycleBin,
        /** Makes the next requests answer that SharePoint is busy. retryAfter is in seconds, or null for no header. */
        busyFor: function (times, retryAfter, status) {
            state.busy = { times: times, retryAfter: retryAfter === undefined ? 1 : retryAfter, status: status || 429 };
        },
        /** Makes every request digest that was given out no longer good, as when it has run out. */
        expireDigests: function () { state.goodDigests = {}; },
        /** Ends the sign-in. how is '401' for HTTP 401, or 'page' for a sign-in page with HTTP 200. */
        signOut: function (how) { state.signedIn = false; state.signedOutAs = how === 'page' ? 'page' : '401'; },
        signIn: function () { state.signedIn = true; state.signedOutAs = ''; },
        /** Makes the next request fail with a status, SharePoint's own code, and SharePoint's own text. */
        failNext: function (status, text, code) {
            state.nextFailure = { status: status, text: text, code: code || '-1, Microsoft.SharePoint.SPException' };
        },
        /** Makes the stand-in for fetch fail as a browser does when the network is down. */
        setNetworkDown: function (isDown) { state.networkDown = isDown; },
        /** Makes the stand-in for fetch never answer, so that a time limit can be checked. */
        setNeverAnswers: function (never) { state.neverAnswers = never; }
    };
}

module.exports = {
    createStandIn: createStandIn,
    maskOf: maskOf,
    MASKS: MASKS,
    PERMISSION_KINDS: PERMISSION_KINDS,
    ORIGIN: ORIGIN,
    SITE_PATH: SITE_PATH,
    SUBSITE_PATH: SUBSITE_PATH,
    SITE_URL: ORIGIN + SITE_PATH,
    SUBSITE_URL: ORIGIN + SUBSITE_PATH
};
