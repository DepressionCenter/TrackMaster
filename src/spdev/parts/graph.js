/*
This file is part of TrackMaster
src/spdev/parts/graph.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: The Microsoft Graph part of spdev.js, the shared SharePoint library. Microsoft Graph is
         Microsoft's service for data outside SharePoint, such as Outlook calendars. This part gets
         a token for it from the SharePoint page, reads with that token as the signed-in person, and
         says which permissions the token has.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, after parts/requests.js and
       parts/site.js, so it can use the functions of the parts before it.
       A script in a web part has no supported way to ask for this token. Both ways below can stop
       working after an update of SharePoint, so an app must keep working without them.
       This part only reads. It has no function that changes something in Microsoft Graph.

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

// ### Load Configuration ###

// The one address that a token is sent to, and the version of the service.
var GRAPH_ORIGIN = 'https://graph.microsoft.com';
var GRAPH_VERSION = '/v1.0';
// The service in the form that the requests part takes.
var GRAPH = {
    name: 'Microsoft Graph',
    afterTimeLimit: 'Try again.',
    afterNoAnswer: 'Check your connection, then try again.',
    gate: null
};
// The longest that the page's own way to get a token may take, in seconds. It can wait forever. It can
// also open a sign-in page, or reload this page, while an administrator has not answered a request
// for a permission. The library cannot prevent that, so an app asks for a token only when it
// needs one.
var PAGE_TOKEN_SECONDS = 20;
// How long the library keeps a token, in seconds. The page keeps its own copy for longer. This
// one is for reads that start together.
var TOKEN_KEEP_SECONDS = 60;
// A token has no space in it. One that has something else in it is never put into a header.
var TOKEN = /^[\x21-\x7e]+$/;
// The picture in one of the sizes that Microsoft documents, in pixels. It is a small one, because
// Microsoft Graph has no size that is larger than the picture a person added.
var GRAPH_PICTURE_PATH = '/me/photos/64x64/$value';
// The kinds of picture that an image may show. An SVG picture can hold a script, so it is not one.
var PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/gif'];

// The token that is kept, as { load, until }, where load is its promise, or null.
var keptToken = null;

// ### The Token ###

// Ends with the result of a promise, or with an error when it takes longer than a number of seconds.
function withinSeconds(seconds, promise) {
    var timer = null;
    var limit = new Promise(function (resolve, reject) {
        timer = setTimeout(function () { reject(new Error('The time limit ended.')); }, seconds * 1000);
    });
    function stop() { clearTimeout(timer); }
    promise.then(stop, stop);
    return Promise.race([promise, limit]);
}

// Asks the page for a token the way that SharePoint's own web parts do. Microsoft does not
// document moduleLoaderPromise, so a page without it, or with another object, gives ''.
async function tokenFromPage() {
    if (!window.moduleLoaderPromise) { return ''; }
    var loader = await window.moduleLoaderPromise;
    var provider = await loader.context.aadTokenProviderFactory.getTokenProvider();
    return provider.getToken(GRAPH_ORIGIN);
}

// Asks SharePoint for a token. Microsoft says that this address is for internal use.
async function tokenFromSharePoint(timeoutSeconds) {
    var answer = await request({
        path: '/_api/SP.OAuth.Token/Acquire', method: 'POST', body: { resource: GRAPH_ORIGIN }, timeoutSeconds: timeoutSeconds
    });
    return answer ? answer.access_token : '';
}

function isToken(value) { return typeof value === 'string' && TOKEN.test(value); }

// Gets a token from the page, or from SharePoint when the page gives none.
async function newToken(timeoutSeconds) {
    var token = '';
    var failure = null;
    try {
        token = await withinSeconds(Math.min(PAGE_TOKEN_SECONDS, timeoutSeconds), tokenFromPage());
    } catch (noToken) {
        // The second way is tried next. The text of this error can name the person, so it is not kept.
        token = '';
    }
    if (isToken(token)) { return token; }
    try {
        token = await tokenFromSharePoint(timeoutSeconds);
    } catch (error) {
        failure = error;
    }
    if (isToken(token)) { return token; }
    // The code and the text are SharePoint's own when SharePoint refused, so the error names SharePoint.
    throw problem('not-available', failure ? failure.status : 0, 'This page could not get a token for Microsoft Graph, ' +
        'Microsoft\'s service for calendars and pictures. Reload this page, then try again. If this message shows again, contact your administrator.',
        { code: failure ? failure.code : '', detail: failure ? failure.detail : '', service: failure ? failure.service : GRAPH.name });
}

// Gives the token that is kept, or a new one. Reads that start together get the same one.
function getToken(timeoutSeconds) {
    if (keptToken && Date.now() < keptToken.until) { return keptToken.load; }
    var kept = { load: newToken(timeoutSeconds), until: Date.now() + TOKEN_KEEP_SECONDS * 1000 };
    keptToken = kept;
    // A failure is not kept, so the next read tries again.
    kept.load.then(null, function () { if (keptToken === kept) { keptToken = null; } });
    return kept.load;
}

// ### Reading ###

// Builds the error for an answer of Microsoft Graph that failed.
function graphError(status, text) {
    var more = saidIn(text);
    more.service = GRAPH.name;
    var http = ' (HTTP ' + status + ').';
    if (status === 401) {
        return problem('signed-out', status, 'Microsoft Graph did not accept the token of this page' + http + ' Reload this page, then try again.', more);
    }
    if (status === 403) {
        return problem('refused', status, 'Microsoft Graph did not allow this' + http + ' SharePoint pages may not have the permission for it, ' +
            'or you may not have access to what was asked for. Contact your administrator.', more);
    }
    if (status === 404) {
        return problem('not-found', status, 'Microsoft Graph did not find what was asked for' + http +
            ' It may have been deleted. If this message shows again, contact your administrator.', more);
    }
    if (status === 429 || status === 503) {
        return problem('busy', status, 'Microsoft Graph is too busy to answer' + http + ' Wait a few minutes, then try again.', more);
    }
    return problem('failed', status, 'Microsoft Graph could not do what was asked' + http +
        ' Try again. If this message shows again, contact your administrator.', more);
}

// The error for an answer of Microsoft Graph that is in another form than the one asked for.
function graphNotData(status) {
    return problem('not-data', status, 'Microsoft Graph answered in a form that this page does not know (HTTP ' + status +
        '). Reload this page, then try again.', { service: GRAPH.name });
}

// Returns the full address for a path of Microsoft Graph, or stops with an error when the
// address is anywhere else. new URL works out any .. between two slashes first.
function graphAddress(path) {
    var address = GRAPH_ORIGIN + GRAPH_VERSION + path;
    var asked = null;
    if (typeof path === 'string' && /^\/[^\/]/.test(path) && !/[\s#\\]/.test(path)) {
        try { asked = new URL(address); } catch (notAnAddress) { asked = null; }
    }
    if (!asked || asked.origin !== GRAPH_ORIGIN || asked.pathname.indexOf(GRAPH_VERSION + '/') !== 0 || ENCODED_SLASH.test(asked.pathname)) {
        throw notSent('a read of Microsoft Graph needs a path such as /me/calendarView, with no space, #, or encoded slash in it.');
    }
    return address;
}

// Sends one read to Microsoft Graph, and gives back the whole answer when it is not an error.
async function readGraph(path, accept, options, asBytes) {
    var address = graphAddress(path);
    var timeoutSeconds = timeLimitOf(options);
    var token = await getToken(timeoutSeconds);
    var answer = await fetchWhenNotBusy(GRAPH, address, {
        method: 'GET',
        // The token says who is asking, so Microsoft Graph gets no cookie.
        credentials: 'same-origin',
        // An answer that sends the browser to another address is an error, so the token goes nowhere else.
        redirect: 'error',
        headers: { 'Accept': accept, 'Authorization': 'Bearer ' + token }
    }, timeoutSeconds, asBytes);
    if (answer.ok) { return answer; }
    // The next read gets a new token. The same read is not sent again, because the page often
    // gives the same token a second time.
    if (answer.status === 401) { keptToken = null; }
    throw graphError(answer.status, answer.text);
}

/**
 * Reads from Microsoft Graph as the signed-in person, with the token that the page gets. What it
 * may read depends on the permissions that the organization's administrators approved for
 * SharePoint pages, and on what the person has access to. A busy answer is waited for and the
 * request is sent again, up to five times. The token is sent to Microsoft Graph only. It is
 * never logged and never put into the browser's storage.
 * Asking for a token can make SharePoint reload the page, so an app that asks while it starts
 * must notice that and stop asking.
 * @param {Object} options
 * @param {string} options.path The path after the version of the service, such as
 *     /me/calendarView?startDateTime=...&endDateTime=...&$select=id&$top=50. It starts with one
 *     slash, and every value in it is already encoded with encodeURIComponent.
 * @param {number} [options.timeoutSeconds] The time limit for each time a request is sent, and for
 *     each of the two ways to get a token. The default is 90 seconds, and the first way to get a
 *     token never takes more than 20.
 * @returns {Promise<Object>} The data of the answer. A long list comes in pages: the answer has
 *     '@odata.nextLink' when there are more.
 * @throws {Error} Of the kind not-available, when the page cannot get a token. An app treats that
 *     as normal and works without Microsoft Graph. Otherwise of one of the kinds that send has.
 *     service is Microsoft Graph, or SharePoint when SharePoint refused to give a token. The
 *     message names no account.
 */
async function graphRead(options) {
    var answer = await readGraph(options ? options.path : undefined, 'application/json', options, false);
    var data = parse(answer.text);
    if (!data || typeof data !== 'object') { throw graphNotData(answer.status); }
    return data;
}

/**
 * Gives the names of the permissions on the page's token for Microsoft Graph, to show to an
 * administrator. Microsoft says that a page may read a token only to find out why something does
 * not work, and that its form can change. So never decide from this list what an app does: send
 * the read, and see whether it works.
 * @param {Object} [options]
 * @param {number} [options.timeoutSeconds] The time limit for each of the two ways to get a
 *     token, as read has it.
 * @returns {Promise<(Array<string>|null)>} The names in order, such as Calendars.Read, or null
 *     when the token cannot be read.
 * @throws {Error} Of the kind not-available, when the page cannot get a token.
 */
async function graphPermissions(options) {
    var token = await getToken(timeLimitOf(options));
    var claims = null;
    try {
        // The middle part of the token is JSON in the base64 form that addresses use.
        claims = parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch (cannotBeRead) {
        claims = null;
    }
    if (!claims || typeof claims.scp !== 'string') { return null; }
    return claims.scp.split(' ').filter(function (name) { return name !== ''; }).sort();
}

/**
 * Reads the signed-in person's picture from Microsoft Graph.
 * @param {Object} [options]
 * @param {number} [options.timeoutSeconds] The time limit, as read has it.
 * @returns {Promise<string>} The picture as an address for an image, which starts with data: and
 *     holds the picture itself. A person with no picture gives ''.
 * @throws {Error} Of the kind not-data, when the answer is not a picture. Otherwise as read does.
 */
async function graphPicture(options) {
    var answer;
    try {
        answer = await readGraph(GRAPH_PICTURE_PATH, PICTURE_TYPES.join(', '), options, true);
    } catch (error) {
        if (error && error.kind === 'not-found') { return ''; }
        throw error;
    }
    var type = String(answer.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    if (PICTURE_TYPES.indexOf(type) === -1 || answer.bytes.length === 0) { throw graphNotData(answer.status); }
    var characters = [];
    for (var i = 0; i < answer.bytes.length; i += 1) { characters.push(String.fromCharCode(answer.bytes[i])); }
    return 'data:' + type + ';base64,' + btoa(characters.join(''));
}

SPDev.graph = {
    read: graphRead,
    permissions: graphPermissions,
    picture: graphPicture
};
