/*
This file is part of TrackMaster
src/spdev/tests/sharepoint-stand-in.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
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
       stand-in-lists.js has the answers about creating and changing lists and columns, and
       stand-in-graph.js has the ones of Microsoft Graph.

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

const { createListAnswers } = require('./stand-in-lists');
const { createGraphAnswers, graphSettings, GRAPH_ORIGIN, GROUP_ID, NO_GROUP } = require('./stand-in-graph');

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
// The Content-Type of a JSON answer in each of the two shapes. The Accept header of a request
// chooses the shape.
const SMALL_SHAPE = 'application/json;odata=nometadata;streaming=true;charset=utf-8';
const VERBOSE_SHAPE = 'application/json;odata=verbose;charset=utf-8';
// Where the stand-in keeps the version of a row until an answer is written in its shape.
const ROW_VERSION = 'odata.etag';
// One part of a filter: a column, one of the six comparisons, and a value. The parts are
// joined with "and". Microsoft documents these comparisons and the datetime'...' form.
const FILTER_PART = /^\s*([\w\/]+)\s+(eq|ne|gt|ge|lt|le)\s+(datetime'[^']*'|'(?:[^']|'')*'|[^\s']+)(?:\s+and\s+|\s*$)/i;
// A date and time in a filter, such as datetime'2026-12-11T15:30:00Z'. The fraction of a
// second is optional.
const FILTER_TIME = /^datetime'(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(?:Z|[+-]\d{2}:\d{2}))'$/;
// A date and time in a row, such as 2026-12-11T15:30:00Z, in the form SharePoint gives it.
const ROW_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
// A number in a filter, such as 5, -3, or 2.5.
const FILTER_NUMBER = /^-?\d+(?:\.\d+)?$/;
// The one column and the optional direction of $orderby, such as "Title desc".
const ORDER_BY = /^\s*([\w\/]+)(?:\s+(asc|desc))?\s*$/i;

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

// Masks for four kinds of person. Full Control is the one mask that Microsoft documents as a whole.
const MASKS = {
    fullControl: { High: '2147483647', Low: '4294967295' },
    // Full Control on a site that does not allow custom scripts, where SharePoint takes
    // AddAndCustomizePages away from everyone, as on a test site.
    fullControlWithoutScripts: { High: '2147483647', Low: '4294705151' },
    member: maskOf(['ViewListItems', 'AddListItems', 'EditListItems', 'DeleteListItems', 'OpenItems', 'ViewVersions',
        'ViewFormPages', 'Open', 'ViewPages', 'BrowseUserInfo', 'UseClientIntegration', 'UseRemoteAPIs', 'CreateAlerts']),
    // A person who may create and change lists and may not change who can open them.
    listManager: maskOf(['ViewListItems', 'AddListItems', 'EditListItems', 'DeleteListItems', 'OpenItems', 'ViewVersions', 'ManageLists',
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

// Compares two values of the same kind with one of the six comparisons of a filter.
function holds(left, comparison, right) {
    if (comparison === 'eq') { return left === right; }
    if (comparison === 'ne') { return left !== right; }
    if (comparison === 'gt') { return left > right; }
    if (comparison === 'ge') { return left >= right; }
    if (comparison === 'lt') { return left < right; }
    return left <= right;
}

// Reads the value of one part of a filter: quoted text, null, true or false, a date and time,
// or a number. Anything else is a value of the kind unknown, which matches no row, as a value
// that was encoded twice does.
function filterValue(written) {
    const text = unquoted(written);
    if (text !== null) { return { kind: 'text', value: text }; }
    if (written === 'null') { return { kind: 'null' }; }
    if (written === 'true' || written === 'false') { return { kind: 'yesNo', value: written === 'true' }; }
    const time = FILTER_TIME.exec(written);
    if (time) { return { kind: 'time', value: Date.parse(time[1]), hasFraction: !!time[2] }; }
    if (FILTER_NUMBER.test(written)) { return { kind: 'number', value: Number(written) }; }
    return { kind: 'unknown' };
}

// The ID in the version of a row, made up from the row's Id and clearly not real, so that the
// version of one row is never the text of another row's version.
function rowIdOf(id) {
    return '00000000-0000-0000-0000-' + String(id).padStart(12, '0');
}

/**
 * Builds the version of a row in the form that a test site gave it in the ETag header: an ID
 * and a number between double quotes, such as "00000000-0000-0000-0000-000000000001,3". A
 * check builds the version it expects with it.
 * @param {number} id The Id of the row.
 * @param {number} number The number of the version, which is 1 for a new row.
 * @returns {string} The version, with its double quotes.
 */
function versionText(id, number) {
    return '"' + rowIdOf(id) + ',' + number + '"';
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
 * @param {boolean} [options.filterIgnoresCase] False to make a filter and $orderby compare
 *     letter case. By default they ignore it, as a filter did on a test site.
 * @param {boolean} [options.saveGivesVersion] False to leave the ETag header out of the answer
 *     to a change. By default the answer has it, as on a test site.
 * @param {boolean} [options.saveNeedsType] True to refuse, with HTTP 400, a save whose body
 *     names no type. By default such a save is accepted, as on a test site.
 * @param {boolean} [options.deleteRecycles] True to put a row that a DELETE removes in the
 *     recycle bin, as one page of Microsoft Learn says. By default a DELETE removes the row for
 *     good, as Microsoft Learn's page on data deletion says and as a test site did.
 * @param {boolean} [options.recycleChecksVersion] True to make a POST to recycle() of one row
 *     refuse an old version in If-Match with HTTP 412. By default it ignores If-Match, as a
 *     test site did.
 * @param {boolean} [options.minimalVersionMatchesHeader] True to give odata.etag, in an answer
 *     asked for as odata=minimalmetadata, as the same text as the ETag header of a read of the
 *     row. By default it is another text, as on a test site.
 * @param {boolean} [options.folderAnswersForSite] False to answer HTTP 404 to a request that
 *     is sent from the address of a folder or library, and not from the address of a site.
 *     By default the request is answered for the nearest site, as on a test site.
 * @param {boolean} [options.pictureFound] False to answer HTTP 404 from the picture page. By
 *     default it gives the picture, as on a test site.
 * @param {boolean} [options.filterAcceptsUnseenForms] False to refuse, with HTTP 400, three
 *     forms of a value in a filter: null, a date and time with a fraction of a second, and a
 *     number compared with a Yes/No value. By default they are accepted, as on a test site.
 * @param {boolean} [options.neFindsEmpty] False to make ne in a filter leave out the rows
 *     whose value is empty. Whether SharePoint gives those rows has not been seen on a real site.
 * @param {string} [options.comments] What SharePoint does with the list setting DisableCommenting:
 *     works (the default), unknown to refuse a request that names it, or ignored to accept a
 *     change and keep the earlier value. Microsoft Learn does not document the setting, and
 *     which of the three a real site does has not been seen.
 * @param {boolean} [options.calculatedFromXmlOnly] True to refuse a calculated column that is
 *     created from its properties, so that a check can see the second way, from XML.
 * @param {string} [options.renamesColumns] The internal name of a column that SharePoint creates
 *     under another name, with a 0 at its end.
 * @param {boolean} [options.hasMembersGroup] False for a site that has no members group.
 * @param {Array<Object>} [options.profiles] The people in the directory, each with AccountName and
 *     what SharePoint's profile service gives: DisplayName, Email, Title, PictureUrl, and
 *     UserProfileProperties as a list of Key and Value.
 * @param {string} [options.noProfile] What the profile service answers for an account that has no
 *     profile: null (the default) for HTTP 200 and odata.null, empty for HTTP 200 and an object
 *     with no account, or not-found for HTTP 404. Which one a real site gives has not been seen.
 * @param {Object} [options.graph] What Microsoft Graph and the page's token give. The default is a
 *     page that cannot get a token, on a site with no group.
 * @param {string} [options.graph.pageToken] How the page's own way to get a token ends: none for a
 *     page without it (the default), works, refused, silent for one that never answers, or reloads
 *     for a page that reloads itself, which only the app's local test page does.
 * @param {boolean} [options.graph.sharePointToken] True when SharePoint's own address for a token works.
 * @param {Array<string>} [options.graph.permissions] The permissions on the token.
 * @param {boolean} [options.graph.tokenCannotBeRead] True for a token whose permissions cannot be read.
 * @param {string} [options.graph.groupId] The ID of the site's Microsoft 365 group.
 * @param {boolean} [options.graph.isInGroup] False for a person who is not in that group.
 * @param {Array<Object>} [options.graph.groupEvents] The events of the group calendar, each with id and start.
 * @param {Array<Object>} [options.graph.ownEvents] The events of the person's own calendar, each
 *     with id, start, attendees, and isOnlineMeeting.
 * @param {boolean} [options.graph.hasPicture] False for a person with no picture.
 * @param {string} [options.graph.pictureType] The Content-Type of the picture.
 * @param {number} [options.graph.busy] How many requests Microsoft Graph first answers with HTTP 429.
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
        recycleBin: [],
        recycledLists: [],
        failWhen: null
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
        saveGivesVersion: opts.saveGivesVersion !== false,
        saveNeedsType: opts.saveNeedsType === true,
        deleteRecycles: opts.deleteRecycles === true,
        recycleChecksVersion: opts.recycleChecksVersion === true,
        minimalVersionMatchesHeader: opts.minimalVersionMatchesHeader === true,
        folderAnswersForSite: opts.folderAnswersForSite !== false,
        pictureFound: opts.pictureFound !== false,
        filterAcceptsUnseenForms: opts.filterAcceptsUnseenForms !== false,
        neFindsEmpty: opts.neFindsEmpty !== false,
        comments: opts.comments || 'works',
        calculatedFromXmlOnly: opts.calculatedFromXmlOnly === true,
        renamesColumns: opts.renamesColumns || '',
        hasMembersGroup: opts.hasMembersGroup !== false,
        profiles: opts.profiles || [],
        noProfile: opts.noProfile || 'null',
        graph: graphSettings(opts.graph)
    };
    // The answers of Microsoft Graph, and the page's own way to get a token for it.
    const graphAnswers = createGraphAnswers({ settings: settings, person: person, headerOf: headerOf, queryOf: queryOf, picture: ONE_PIXEL_PNG });
    // The answers about creating and changing lists and columns.
    const listAnswers = createListAnswers({
        jsonAnswer: jsonAnswer, collectionAnswer: collectionAnswer, errorAnswer: errorAnswer, headerOf: headerOf,
        hasPermission: hasPermission, addList: addList, settings: settings, state: state
    });

    // ### Answers ###

    // Inside the stand-in, an answer with data is { status, headers, json }, where json says
    // what the data is. shaped writes it in the shape that the request asked for.

    // An answer with one object, or with no body when data is null. In the verbose shape
    // SharePoint puts some objects one level down, under a name, and verboseName is that name.
    function jsonAnswer(status, data, moreHeaders, verboseName) {
        return { status: status, headers: moreHeaders || {}, json: { one: data, verboseName: verboseName || '' } };
    }

    // An answer with a collection, and with the link to the next page when there is one.
    function collectionAnswer(items, nextLink) {
        return { status: 200, headers: {}, json: { many: items, next: nextLink || '' } };
    }

    // An answer with an error: SharePoint's own code and SharePoint's own text.
    function errorAnswer(status, code, text, moreHeaders) {
        return { status: status, headers: moreHeaders || {}, json: { error: { code: code, text: text } } };
    }

    // Returns one object as the verbose shape has it: a column with several values is
    // { results: [...] }, and the version of a row is in __metadata.etag.
    function verboseOf(item) {
        if (!item || typeof item !== 'object') { return item; }
        const shown = {};
        Object.keys(item).forEach(function (name) {
            if (name === ROW_VERSION) {
                shown.__metadata = { etag: item[name] };
            } else {
                shown[name] = Array.isArray(item[name]) ? { results: item[name] } : item[name];
            }
        });
        return shown;
    }

    // Returns one object as the small shape has it. That shape has no version of a row in the
    // body. The shape of odata=minimalmetadata keeps it, as odata.etag, as a test site did for
    // the rows of a list. By default that text differs from the ETag header of a read of the
    // row and ends with the same number, as on a test site. The other answer gives the same text.
    function smallOf(item, keepsVersion) {
        if (!item || typeof item !== 'object' || !Object.prototype.hasOwnProperty.call(item, ROW_VERSION)) { return item; }
        if (keepsVersion) {
            if (settings.minimalVersionMatchesHeader) { return item; }
            const otherForm = Object.assign({}, item);
            otherForm[ROW_VERSION] = item[ROW_VERSION].replace(/^"/, '"other,');
            return otherForm;
        }
        const shown = Object.assign({}, item);
        delete shown[ROW_VERSION];
        return shown;
    }

    // Writes an answer in the shape that the Accept header of the request asked for: the
    // verbose shape for odata=verbose, and the small shape otherwise. For odata=minimalmetadata
    // the stand-in gives the small shape with the version of each row in it, and none of the
    // other names that SharePoint adds in that shape.
    function shaped(result, isVerbose, keepsVersion) {
        if (!result.json) { return result; }
        const form = result.json;
        let data = null;
        if (form.error) {
            const said = { code: form.error.code, message: { lang: 'en-US', value: form.error.text } };
            data = isVerbose ? { error: said } : { 'odata.error': said };
        } else if (form.many) {
            if (isVerbose) {
                data = { d: { results: form.many.map(verboseOf) } };
                if (form.next) { data.d.__next = form.next; }
            } else {
                data = { value: form.many.map(function (item) { return smallOf(item, keepsVersion); }) };
                if (form.next) { data['odata.nextLink'] = form.next; }
            }
        } else if (form.one !== null && form.one !== undefined) {
            if (!isVerbose) {
                data = smallOf(form.one, keepsVersion);
            } else if (form.verboseName) {
                data = { d: {} };
                data.d[form.verboseName] = verboseOf(form.one);
            } else {
                data = { d: verboseOf(form.one) };
            }
        }
        const headers = Object.assign({ 'Content-Type': isVerbose ? VERBOSE_SHAPE : SMALL_SHAPE }, result.headers);
        return { status: result.status, headers: headers, body: data === null ? '' : JSON.stringify(data) };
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

    // The page SharePoint sends, with HTTP 404, for an address that it does not have.
    function notFoundPage() {
        return {
            status: 404,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
            body: '<!DOCTYPE html><html lang="en"><head><title>Not found</title></head><body><p>404 FILE NOT FOUND</p></body></html>'
        };
    }

    // What the stand-in answers after the sign-in ended: HTTP 401, or a sign-in page with HTTP 200.
    function signedOutAnswer() {
        if (state.signedOutAs === 'page') { return signInPage(); }
        return { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: '401 UNAUTHORIZED' };
    }

    // The answer for a column that a list does not have.
    function unknownColumn(name) {
        return errorAnswer(400, '-1, Microsoft.SharePoint.SPException', 'The field or property \'' + name + '\' does not exist.');
    }

    // The answer for a query that the stand-in was told to refuse, or cannot read.
    function queryNotValid() {
        return errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'The query is not valid.');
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

    // Finds the site that answers a request: the site at the address before /_api/, or the
    // nearest site when that address is a folder or library inside a site.
    function siteFor(pathBeforeApi) {
        const site = nearestSite(pathBeforeApi);
        // SharePoint answered a request from the address of a library for the nearest site on a
        // test site. The other answer is that the address is not found.
        if (site && !settings.folderAnswersForSite && pathBeforeApi.toLowerCase() !== site.path.toLowerCase()) { return null; }
        return site;
    }

    // Finds a list of a site by its address from the host name on, in any letter case.
    function listAt(site, serverRelativeAddress) {
        const wanted = String(serverRelativeAddress).toLowerCase();
        let found = null;
        Object.keys(site.lists).forEach(function (address) {
            if ((site.path + address).toLowerCase() === wanted) { found = site.lists[address]; }
        });
        return found;
    }

    // True when the signed-in person has a permission on a list, or on the site for no list.
    function hasPermission(site, list, kind) {
        const mask = (list && list.mask) || settings.siteMask;
        const bit = PERMISSION_KINDS[kind] - 1;
        return bit < 32 ? ((Number(mask.Low) >>> bit) & 1) === 1 : ((Number(mask.High) >>> (bit - 32)) & 1) === 1;
    }

    // The version of a row in the form that a test site gave it in the ETag header: an ID and
    // a number between double quotes, such as "00000000-0000-0000-0000-000000000001,3".
    function versionTag(row) {
        return versionText(row.Id, row.version);
    }

    // True when a list has a column. Every list has Id.
    function hasColumn(list, name) {
        return name === 'Id' || list.columns.indexOf(name) !== -1;
    }

    // The value of one column of a row.
    function valueIn(row, column) {
        return column === 'Id' ? row.Id : row.values[column];
    }

    // Returns a row with only the columns that $select names. Without $select, every column.
    // The version of the row is kept with it, and shaped puts it where the verbose shape has
    // it and leaves it out of the small shape.
    function selected(list, row, select) {
        const names = select ? select.split(',').map(function (name) { return name.trim(); }) : ['Id'].concat(list.columns);
        const shown = {};
        for (let i = 0; i < names.length; i++) {
            if (!hasColumn(list, names[i])) { return { unknown: names[i] }; }
            const value = valueIn(row, names[i]);
            shown[names[i]] = value === undefined ? null : value;
        }
        shown[ROW_VERSION] = versionTag(row);
        return { row: shown };
    }

    // ### Filter and Order ###

    // Text in the form that a filter and $orderby compare it in.
    function comparable(text) {
        return settings.filterIgnoresCase ? text.toLowerCase() : text;
    }

    // Reads a filter made of "Column comparison value" parts joined with "and". Returns its
    // parts, or the answer that refuses it. A column of another row, such as Manager/Title,
    // is a column that the list does not have.
    function filterParts(list, filter) {
        const parts = [];
        // One part at a time, so that the word "and" inside a quoted value stays part of the value.
        let rest = filter;
        while (rest) {
            const found = FILTER_PART.exec(rest);
            if (!found) { return { refused: unknownColumn(rest) }; }
            rest = rest.slice(found[0].length);
            if (!hasColumn(list, found[1])) { return { refused: unknownColumn(found[1]) }; }
            const wanted = filterValue(found[3]);
            // SharePoint accepted null, and a fraction of a second, in a filter on a test site.
            // The other answer refuses the query.
            const isUnseenForm = wanted.kind === 'null' || (wanted.kind === 'time' && wanted.hasFraction);
            if (isUnseenForm && !settings.filterAcceptsUnseenForms) { return { refused: queryNotValid() }; }
            parts.push({ column: found[1], comparison: found[2].toLowerCase(), wanted: wanted });
        }
        return { parts: parts };
    }

    // Tests the value of one row against one part of a filter. Returns true or false, or null
    // for a comparison that the stand-in was told to refuse.
    function partHolds(actual, part) {
        const wanted = part.wanted;
        const isEmpty = actual === null || actual === undefined;
        if (wanted.kind === 'unknown') { return false; }
        if (wanted.kind === 'null') {
            if (part.comparison === 'eq') { return isEmpty; }
            return part.comparison === 'ne' && !isEmpty;
        }
        // Whether ne gives the rows whose value is empty has not been seen on a real site.
        if (isEmpty) { return part.comparison === 'ne' && settings.neFindsEmpty; }
        // A value of another kind than the one in the filter is never equal to it.
        const forOtherKind = part.comparison === 'ne';
        if (wanted.kind === 'text') {
            // How SharePoint orders text for gt, ge, lt, and le has not been seen on a real
            // site. The stand-in compares it one character at a time.
            return holds(comparable(String(actual)), part.comparison, comparable(wanted.value));
        }
        if (wanted.kind === 'yesNo') {
            if (typeof actual !== 'boolean') { return forOtherKind; }
            return (part.comparison === 'eq' || part.comparison === 'ne') && holds(actual, part.comparison, wanted.value);
        }
        if (wanted.kind === 'time') {
            const actualTime = typeof actual === 'string' ? Date.parse(actual) : NaN;
            return isNaN(actualTime) ? forOtherKind : holds(actualTime, part.comparison, wanted.value);
        }
        if (typeof actual === 'boolean') {
            // SharePoint accepted 0 for a Yes/No value on a test site. The other answer refuses
            // the query.
            return settings.filterAcceptsUnseenForms ? holds(actual ? 1 : 0, part.comparison, wanted.value) : null;
        }
        return typeof actual === 'number' ? holds(actual, part.comparison, wanted.value) : forOtherKind;
    }

    // Compares two values for $orderby. An empty value comes first, numbers are compared as
    // numbers, two dates and times as moments, and everything else as text. Where SharePoint
    // puts an empty value, and how it orders text that differs only in letter case or accents,
    // has not been seen on a real site, so a check must not depend on either.
    function orderOf(first, second) {
        const firstEmpty = first === null || first === undefined;
        const secondEmpty = second === null || second === undefined;
        if (firstEmpty || secondEmpty) { return firstEmpty === secondEmpty ? 0 : (firstEmpty ? -1 : 1); }
        if (typeof first === 'number' && typeof second === 'number') { return first - second; }
        if (ROW_TIME.test(String(first)) && ROW_TIME.test(String(second))) { return Date.parse(first) - Date.parse(second); }
        const left = comparable(String(first));
        const right = comparable(String(second));
        return left === right ? 0 : (left < right ? -1 : 1);
    }

    // ### Rows ###

    // Answers a read of the rows of a list, with $filter, $orderby, $top, $select, and the
    // mark of the page before.
    function readRows(list, query, address) {
        let rows = list.rows.slice();
        if (query.$filter) {
            const filter = filterParts(list, query.$filter);
            if (filter.refused) { return filter.refused; }
            const kept = [];
            for (let i = 0; i < rows.length; i++) {
                let passes = true;
                for (let j = 0; j < filter.parts.length && passes; j++) {
                    const result = partHolds(valueIn(rows[i], filter.parts[j].column), filter.parts[j]);
                    if (result === null) { return queryNotValid(); }
                    passes = result;
                }
                if (passes) { kept.push(rows[i]); }
            }
            rows = kept;
        }
        if (query.$orderby) {
            // The stand-in knows one column and an optional asc or desc.
            const order = ORDER_BY.exec(query.$orderby);
            if (!order) { return queryNotValid(); }
            if (!hasColumn(list, order[1])) { return unknownColumn(order[1]); }
            const direction = (order[2] || 'asc').toLowerCase() === 'desc' ? -1 : 1;
            rows.sort(function (first, second) {
                const byValue = orderOf(valueIn(first, order[1]), valueIn(second, order[1]));
                // Rows with the same value stay in the order of their IDs.
                return byValue !== 0 ? direction * byValue : first.Id - second.Id;
            });
        }
        // The link to the next page says which row the last page ended with. The next page
        // starts after that row, in the order of this read.
        const token = /p_ID=(\d+)/.exec(query.$skiptoken || '');
        if (token) {
            const lastId = Number(token[1]);
            const at = rows.findIndex(function (row) { return row.Id === lastId; });
            rows = at !== -1 ? rows.slice(at + 1) : rows.filter(function (row) { return row.Id > lastId; });
        }
        const top = query.$top === undefined ? ROWS_WITHOUT_TOP : Number(query.$top);
        if (!Number.isInteger(top) || top < 1) { return queryNotValid(); }
        const page = rows.slice(0, top);
        const shown = [];
        for (let i = 0; i < page.length; i++) {
            const result = selected(list, page[i], query.$select);
            if (result.unknown) { return unknownColumn(result.unknown); }
            shown.push(result.row);
        }
        let nextLink = '';
        if (rows.length > top) {
            // The link keeps the query as it was sent, without the mark of an earlier page.
            const kept = address.search.replace(/^\?/, '').split('&').filter(function (pair) {
                return pair && !/^(\$|%24)skiptoken=/i.test(pair);
            });
            kept.push('%24skiptoken=' + encodeURIComponent('Paged=TRUE&p_ID=' + page[page.length - 1].Id));
            nextLink = address.origin + address.pathname + '?' + kept.join('&');
        }
        return collectionAnswer(shown, nextLink);
    }

    // Reads the body of a save. Returns the values, or an answer that refuses the body.
    function valuesOf(list, request) {
        // The documented body has a JSON Content-Type. Which status SharePoint answers for
        // another one has not been seen on a real site. The library reports HTTP 415 and
        // HTTP 400 the same way, as a failure, so the stand-in has no option for the other one.
        const contentType = headerOf(request.headers, 'Content-Type').toLowerCase();
        if (contentType.indexOf('application/json') !== 0) {
            return { refused: errorAnswer(415, '-1, Microsoft.SharePoint.Client.ClientServiceException',
                'The Content-Type of the request is not a JSON form.') };
        }
        let body;
        try { body = JSON.parse(request.body || ''); } catch (notJson) { body = null; }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'The body is not valid JSON.') };
        }
        const isVerbose = contentType.indexOf('odata=verbose') !== -1;
        if (isVerbose && (!body.__metadata || body.__metadata.type !== list.rowType)) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
                'A type named \'' + (body.__metadata ? body.__metadata.type : '') + '\' could not be resolved by the model.') };
        }
        if (!isVerbose && body.__metadata) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
                'The property \'__metadata\' does not exist on type \'' + list.rowType + '\'.') };
        }
        // A body with no type, in the small form, which SharePoint accepted on a test site. The
        // other answer refuses the save.
        if (!isVerbose && settings.saveNeedsType) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
                'The body names no type for a row of the list.') };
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

    // The ID of the item at one place in the recycle bin. recycle() answers with it, and
    // web/RecycleBin lists the item under it. It starts with f so that it is never a list's ID.
    function binItemId(index) {
        return 'f0000000-0000-4000-8000-' + String(index + 1).padStart(12, '0');
    }

    // The item that the recycle bin holds for a row: its list, its ID, and its title.
    function binItemOf(list, row) {
        const title = row.values.Title;
        return { list: list.address, Id: row.Id, Title: title === undefined ? null : title };
    }

    // Answers a POST to recycle() of one row: the row moves to the recycle bin, and the answer
    // names the item that the recycle bin holds for it. It ignores If-Match, as a test site did.
    // The other answer refuses an old version.
    function recycleRow(list, index, method, request) {
        if (method !== 'POST') { return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.'); }
        const row = list.rows[index];
        const ifMatch = headerOf(request.headers, 'If-Match');
        if (settings.recycleChecksVersion && ifMatch && ifMatch !== '*' && ifMatch !== versionTag(row)) {
            return errorAnswer(412, '-1, Microsoft.SharePoint.Client.ClientServiceException',
                'The request ETag value \'' + ifMatch + '\' does not match the object\'s ETag value \'' + versionTag(row) + '\'.');
        }
        list.rows.splice(index, 1);
        state.recycleBin.push(binItemOf(list, row));
        return jsonAnswer(200, { value: binItemId(state.recycleBin.length - 1) });
    }

    // Answers a request for the rows of a list or for one row. Returns null for an address
    // after the list that the stand-in does not know.
    function answerItems(site, list, rest, method, request, query, address) {
        if (rest === '/items') {
            if (method === 'GET') { return readRows(list, query, address); }
            if (method !== 'POST') { return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.'); }
            const read = valuesOf(list, request);
            if (read.refused) { return read.refused; }
            list.lastId += 1;
            const added = { Id: list.lastId, version: 1, values: Object.assign(listAnswers.defaultsFor(list, read.values), read.values) };
            list.rows.push(added);
            return jsonAnswer(201, selected(list, added, '').row, { ETag: versionTag(added) });
        }
        const found = /^\/items\((\d+)\)(\/recycle\(\))?$/.exec(rest);
        if (!found) { return null; }
        const index = list.rows.findIndex(function (row) { return row.Id === Number(found[1]); });
        if (index === -1) {
            return errorAnswer(404, '-2130575338, System.ArgumentException',
                'Item does not exist. It may have been deleted by another user.');
        }
        const row = list.rows[index];
        if (found[2]) { return recycleRow(list, index, method, request); }
        if (method === 'GET') {
            const result = selected(list, row, query.$select);
            if (result.unknown) { return unknownColumn(result.unknown); }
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
            // A DELETE removes the row for good, as Microsoft Learn's page on data deletion says
            // and as a test site did. Another page of Microsoft Learn says it moves the row to
            // the recycle bin, and the other answer does that.
            if (settings.deleteRecycles) { state.recycleBin.push(binItemOf(list, row)); }
            return jsonAnswer(200, null);
        }
        const read = valuesOf(list, request);
        if (read.refused) { return read.refused; }
        Object.keys(read.values).forEach(function (name) { row.values[name] = read.values[name]; });
        row.version += 1;
        return jsonAnswer(204, null, settings.saveGivesVersion ? { ETag: versionTag(row) } : {});
    }

    // ### People in the Directory ###

    // Answers a read of one person's profile by their login name.
    function answerProfile(account) {
        const found = settings.profiles.find(function (profile) { return profile.AccountName.toLowerCase() === String(account).toLowerCase(); });
        if (found) { return jsonAnswer(200, found); }
        if (settings.noProfile === 'not-found') { return errorAnswer(404, '-1, Microsoft.Office.Server.UserProfiles.UserNotFoundException', 'The user was not found.'); }
        return jsonAnswer(200, settings.noProfile === 'empty' ? { AccountName: null, DisplayName: null, UserProfileProperties: [] } : { 'odata.null': true });
    }

    // ### One Request ###

    // Answers a request to an address under /_api/ of a site.
    function answerApi(site, apiPath, method, request, address) {
        const query = queryOf(address.search);
        const lowerPath = apiPath.toLowerCase();

        if (lowerPath === 'contextinfo') {
            // contextinfo accepts POST only, and needs no request digest.
            if (method !== 'POST') { return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.'); }
            state.digestCount += 1;
            const digest = '0x' + String(state.digestCount).padStart(8, '0') + 'ABCDEF,11 Dec 2026 12:00:00 -0000';
            // A digest is good on the site that gave it.
            state.goodDigests[digest] = site.path;
            // A test site answered with the names WebFullUrl and SiteFullUrl in the small shape.
            // The library's own checks leave one out only to show what the library does with an
            // answer that lacks it.
            return jsonAnswer(200, {
                FormDigestTimeoutSeconds: settings.digestSeconds,
                FormDigestValue: digest,
                LibraryVersion: '16.0.0.0',
                SiteFullUrl: ORIGIN + site.collection,
                WebFullUrl: ORIGIN + site.path
            }, {}, 'GetContextWebInformation');
        }
        // Every other POST needs a request digest that is still good and that this site gave.
        const isPost = String(request.method || 'GET').toUpperCase() === 'POST';
        if (isPost && state.goodDigests[headerOf(request.headers, 'X-RequestDigest')] !== site.path) {
            return errorAnswer(403, '-2130575251, Microsoft.SharePoint.SPException', DIGEST_ERROR_TEXT);
        }
        if (lowerPath === 'sp.oauth.token/acquire') {
            // The address that SharePoint's own pages got a token from. Microsoft says it is for internal use.
            if (method !== 'POST' || !settings.graph.sharePointToken) {
                return errorAnswer(403, '-2147024891, System.UnauthorizedAccessException', 'Access denied for ' + person.Email + '.');
            }
            return jsonAnswer(200, { access_token: graphAnswers.token(), expires_on: '1765990800', resource: GRAPH_ORIGIN, token_type: 'Bearer' });
        }
        if (lowerPath === 'site') { return jsonAnswer(200, { GroupId: settings.graph.groupId }); }
        if (lowerPath === 'sp.userprofiles.peoplemanager/getpropertiesfor(accountname=@v)') { return answerProfile(unquoted(query['@v'] || '')); }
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
            return jsonAnswer(200, { High: settings.siteMask.High, Low: settings.siteMask.Low }, {}, 'EffectiveBasePermissions');
        }
        if (lowerPath === 'web/associatedownergroup/users') {
            if (!settings.ownersGroupReadable) {
                return errorAnswer(403, '-2147024891, System.UnauthorizedAccessException',
                    'Access denied. You do not have permission to perform this action or access this resource.');
            }
            return collectionAnswer(settings.owners.map(function (id) { return { Id: id }; }));
        }
        if (lowerPath === 'web/recyclebin') {
            return collectionAnswer(state.recycleBin.map(function (item, index) {
                return { Id: binItemId(index), Title: item.Title };
            }));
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
                const one = listAnswers.shownList(site, list, query);
                return one.refused || jsonAnswer(200, one.shown);
            }
            if (rest === '/effectivebasepermissions') {
                const mask = list.mask || settings.siteMask;
                return jsonAnswer(200, { High: mask.High, Low: mask.Low }, {}, 'EffectiveBasePermissions');
            }
            const itemsAnswer = answerItems(site, list, rest, method, request, query, address);
            if (itemsAnswer) { return itemsAnswer; }
        }
        const listsAnswer = listAnswers.answer(site, apiPath, method, request, query);
        if (listsAnswer) { return listsAnswer; }
        return errorAnswer(404, '-1, Microsoft.SharePoint.Client.ResourceNotFoundException',
            'Cannot find resource for the request ' + apiPath.split('/').pop() + '.');
    }

    // Finds the answer to one request, before it is written in the shape that the request asked for.
    function answerInside(request, address, method, path) {
        if (address.origin === GRAPH_ORIGIN) { return graphAnswers.answer(request, address); }
        if (address.origin !== ORIGIN) { return errorAnswer(404, '-1, System.Exception', 'This host is not known.'); }
        const pictureAt = path.toLowerCase().indexOf('/_layouts/15/userphoto.aspx');
        if (pictureAt !== -1 && siteFor(path.slice(0, pictureAt))) {
            // The picture page is a page of the site, so it gives no picture after the sign-in
            // ended. A test site gave the picture of the signed-in person. pictureFound: false
            // gives the other answer, HTTP 404, which has not been seen on a real site.
            if (!state.signedIn) { return signedOutAnswer(); }
            if (!settings.pictureFound) { return notFoundPage(); }
            return { status: 200, headers: { 'Content-Type': 'image/png' }, body: ONE_PIXEL_PNG };
        }
        const apiAt = path.toLowerCase().indexOf('/_api/');
        const site = apiAt === -1 ? null : siteFor(path.slice(0, apiAt));
        if (!site) { return notFoundPage(); }
        if (!state.signedIn) { return signedOutAnswer(); }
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
        const failure = state.failWhen ? state.failWhen({ method: method, path: path, body: String(request.body || '') }) : null;
        if (failure) { return errorAnswer(failure.status, failure.code || '-1, Microsoft.SharePoint.SPException', failure.text); }
        return answerApi(site, path.slice(apiAt + '/_api/'.length), method, request, address);
    }

    /**
     * Answers one request the way SharePoint does.
     * @param {Object} request
     * @param {string} request.method GET or POST. A MERGE, PUT, or DELETE arrives as a POST with
     *     the X-HTTP-Method header, as the library sends it.
     * @param {string} request.url The full address.
     * @param {Object} [request.headers] The headers of the request. An Accept header with
     *     odata=verbose asks for the verbose shape. A save needs a Content-Type that starts
     *     with application/json, and a POST needs the request digest of its own site.
     * @param {string} [request.body] The body, as text.
     * @returns {{status: number, headers: Object, body: (string|Buffer)}} The answer. Data is
     *     in the small shape unless the request asked for the verbose shape.
     */
    function answer(request) {
        const address = new URL(request.url);
        const sent = String(request.method || 'GET').toUpperCase();
        const method = sent === 'POST' && headerOf(request.headers, 'X-HTTP-Method') ?
            headerOf(request.headers, 'X-HTTP-Method').toUpperCase() : sent;
        const path = decodeURIComponent(address.pathname);
        // The log has the method and the path only, and never the query, which can hold a value.
        state.requests.push({ method: method, path: path });
        const accept = headerOf(request.headers, 'Accept');
        const isVerbose = /odata=verbose/i.test(accept);
        return shaped(answerInside(request, address, method, path), isVerbose, /odata=minimalmetadata/i.test(accept));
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
            text: function () { return Promise.resolve(Buffer.isBuffer(result.body) ? result.body.toString('latin1') : result.body); },
            arrayBuffer: function () { return Promise.resolve(Uint8Array.from(Buffer.from(result.body)).buffer); }
        });
    }

    /**
     * Adds a made-up site, such as a subsite whose name is the name of a folder that every
     * site has.
     * @param {string} path The path of the site from the host name on, such as
     *     /sites/example-site/lists. It has no slash at the end.
     * @param {Object} [site]
     * @param {string} [site.collection] The path of its site collection. The default is the
     *     site's own path, which makes it the first site of a site collection.
     * @param {string} [site.title] Its title. The default is the last part of its path.
     * @returns {Object} The site, with path, collection, title, and lists.
     */
    function addSite(path, site) {
        const given = site || {};
        const added = { path: path, collection: given.collection || path, title: given.title || path.split('/').pop(), lists: {} };
        sites.push(added);
        return added;
    }

    /**
     * Adds a made-up list to one of the sites.
     * @param {string} address The list's address after the site address, such as /Lists/Members.
     * @param {Object} [list]
     * @param {string} [list.sitePath] The path of the site. The default is the first site.
     * @param {Array<string>} [list.columns] The internal names of its columns, besides Id. The default is ['Title'].
     * @param {Array<Object>} [list.rows] The values of its first rows. Each row gets the next Id and version 1.
     * @param {{High: string, Low: string}} [list.mask] What the person may do on this list. The default is the site's mask.
     * @param {string} [list.title] Its display name. The default is the last part of its address.
     * @param {string} [list.description] Its description.
     * @param {number} [list.template] 100 for a list, which is the default, or 101 for a library.
     * @param {boolean} [list.hidden] True for a list that SharePoint hides from people.
     * @param {boolean} [list.attachments] False when its rows cannot have attached files.
     * @param {boolean} [list.versions] False when SharePoint keeps no earlier versions of its rows.
     * @returns {Object} The list, with rows, each row as { Id, version, values }.
     */
    function addList(address, list) {
        const given = list || {};
        const site = sites.find(function (candidate) { return candidate.path === (given.sitePath || SITE_PATH); });
        const name = address.split('/').pop();
        const added = {
            address: address,
            id: '00000000-0000-4000-8000-' + String(listAnswers.nextListNumber(site)).padStart(12, '0'),
            title: given.title || name,
            rowType: 'SP.Data.' + name + 'ListItem',
            columns: (given.columns || ['Title']).slice(),
            mask: given.mask || null,
            rows: [],
            lastId: 0
        };
        (given.rows || []).forEach(function (values) {
            added.lastId += 1;
            added.rows.push({ Id: added.lastId, version: 1, values: Object.assign({}, values) });
        });
        listAnswers.prepareList(added, given);
        site.lists[address] = added;
        return added;
    }

    return {
        answer: answer,
        fetch: fetchStandIn,
        addList: addList,
        addSite: addSite,
        versionText: versionText,
        // The signed-in person, as SharePoint describes them. A check can change a value.
        person: person,
        /** Gives what the page has as window.moduleLoaderPromise, or undefined for a page without it. */
        pageLoader: graphAnswers.pageLoader,
        /** Gives the token that the page gets for Microsoft Graph. */
        graphToken: graphAnswers.token,
        // What the stand-in answers with. A check can change a value, such as siteMask.
        settings: settings,
        // Every request the stand-in answered, as { method, path }, in order.
        requests: state.requests,
        // Every call of the stand-in for fetch, as { url, method, credentials, headers }, in order.
        fetchCalls: state.fetchCalls,
        // The rows that went to the recycle bin, as { list, Id, Title }.
        recycleBin: state.recycleBin,
        // The addresses of the lists that went to the recycle bin, such as /Lists/Members.
        recycledLists: state.recycledLists,
        /** Deletes every list from both recycle bins, so that its address is free again. */
        emptyRecycleBinOfLists: function () { state.recycledLists.length = 0; },
        /** Gives the list at an address after the site address, such as /Lists/Members, or null. */
        listAt: function (address, sitePath) {
            const site = sites.find(function (candidate) { return candidate.path === (sitePath || SITE_PATH); });
            return listAt(site, site.path + address);
        },
        /** Gives every list of a site, in the order they were added. */
        allLists: function (sitePath) {
            const site = sites.find(function (candidate) { return candidate.path === (sitePath || SITE_PATH); });
            return Object.keys(site.lists).map(function (address) { return site.lists[address]; });
        },
        /** Removes a list for good, as after a person deleted it from both recycle bins. */
        removeList: function (address) { delete sites[0].lists[address]; },
        /** Adds a row to a list of the first site, with the next Id. */
        addRow: function (address, values) {
            const list = sites[0].lists[address];
            list.lastId += 1;
            list.rows.push({ Id: list.lastId, version: 1, values: Object.assign({}, values) });
        },
        /** Adds a column to a list of the first site, as a person does in SharePoint. field has
         * InternalName, Title, TypeAsString, and any other setting. */
        addField: function (address, field) { return listAnswers.addField(sites[0].lists[address], field); },
        /** Makes every request fail for which a function gives { status, text }. The function gets
         * the method, the path, and the body. null answers every request again. */
        failWhen: function (chooses) { state.failWhen = chooses; },
        /** Makes the next requests answer that SharePoint is busy. retryAfter is in seconds, or null for no header. */
        busyFor: function (times, retryAfter, status) {
            state.busy = { times: times, retryAfter: retryAfter === undefined ? 1 : retryAfter, status: status || 429 };
        },
        /** Makes every request digest that was given out no longer good, as when it has run out. */
        expireDigests: function () { state.goodDigests = {}; },
        /** Ends the sign-in. how is '401' for HTTP 401, or 'page' for a sign-in page with HTTP 200. */
        signOut: function (how) { state.signedIn = false; state.signedOutAs = how === 'page' ? 'page' : '401'; },
        /** Starts the sign-in again after signOut. */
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
    versionText: versionText,
    maskOf: maskOf,
    MASKS: MASKS,
    PERMISSION_KINDS: PERMISSION_KINDS,
    GRAPH_ORIGIN: GRAPH_ORIGIN,
    GROUP_ID: GROUP_ID,
    NO_GROUP: NO_GROUP,
    ORIGIN: ORIGIN,
    SITE_PATH: SITE_PATH,
    SUBSITE_PATH: SUBSITE_PATH,
    SITE_URL: ORIGIN + SITE_PATH,
    SUBSITE_URL: ORIGIN + SUBSITE_PATH
};
