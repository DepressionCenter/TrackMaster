// spdev.js 0.1.0, the shared SharePoint library of Automators Anonymous. License: GNU GPL v3 or later, in the notice below.
/*
This file is part of TrackMaster
src/spdev/spdev.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: spdev.js, Automators Anonymous' SharePoint Dev Library: one file with the functions that
         an app on a SharePoint Online page needs to call SharePoint as the person who is signed in.
         This file is the frame of the library. The build puts the files from src/spdev/parts/
         inside it and writes the result to dist/SiteAssets/scripts/spdev.js.
Notes: See README file for documentation and full license information.
       The library adds one name to the page, SPDev. It needs no other library. It names no
       tenant, site, list, or app. Load the built file with a script tag, then call SPDev.start()
       and wait for it before any other function.
       src/spdev/README.md says what the library has. Its rules are in
       skills/sharepoint-development/SKILL.md.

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

(function () {
'use strict';

// A page can load this file more than once. The first copy stays, with what it has found.
if (window.SPDev && typeof window.SPDev.request === 'function') { return; }

// ### Load Configuration ###

// The version of the library. The build replaces the next line with the version in
// src/spdev/version.txt, so keep it exactly as written.
var SPDEV_VERSION = '0.1.0';

// The address of this file. The browser gives it only while the file first runs. The site part
// uses it to find the site when the page gives nothing else to start from.
var scriptAddress = document.currentScript && document.currentScript.src ? document.currentScript.src : '';

// ### The SPDev Object ###

// Every part of the library adds its functions to this one object.
var SPDev = { version: SPDEV_VERSION };

// The build puts the files that src/spdev/build-files.txt lists in place of the next line, in the
// order of that list, so keep it exactly as written.
/*
This file is part of TrackMaster
src/spdev/parts/requests.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The requests part of spdev.js, the shared SharePoint library. It sends one request to
         SharePoint as the signed-in person, checks the address first, gets the request digest,
         waits while SharePoint is busy, stops after a time limit, and turns a failure into an error.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, so it shares one function with the
       other parts. The rules it follows are in skills/sharepoint-development/SKILL.md.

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

// The small answer shape, which every reader in this library expects.
var JSON_PLAIN = 'application/json;odata=nometadata';
// The shape of a body that names a type with __metadata.
var JSON_VERBOSE = 'application/json;odata=verbose';
// How many times a request is sent again after the service says it is busy (HTTP 429 or 503).
var BUSY_TRIES = 5;
// The service says how long to wait in the Retry-After header. The library waits at least this long.
var BUSY_WAIT_MIN_SECONDS = 2;
// The wait when an answer has no Retry-After header.
var BUSY_WAIT_DEFAULT_SECONDS = 10;
// The longest wait the library accepts. A longer one ends the request with an error that says
// the service is busy, because nobody should watch a page that waits longer than this.
var BUSY_WAIT_MAX_SECONDS = 600;
// How long a request digest is good for when SharePoint does not say.
var DIGEST_DEFAULT_SECONDS = 1800;
// A new digest is asked for this long before the old one ends.
var DIGEST_EARLY_SECONDS = 60;
// The time limit for one request, in seconds. A caller can give another with timeoutSeconds.
var TIME_LIMIT_SECONDS = 90;
// The longest text of a service's own that an error keeps as its detail.
var DETAIL_MAX_LENGTH = 500;
// The longest time a browser timer holds, in milliseconds. A browser ends a longer timer at once.
var TIMER_MAX_MILLISECONDS = 2147483647;
// The methods a caller may ask for. MERGE, PUT, and DELETE are sent as a POST with X-HTTP-Method.
var METHODS = ['GET', 'POST', 'MERGE', 'PUT', 'DELETE'];
// What a header that a caller gives may hold: printable ASCII. A browser refuses a line break
// or a character outside Latin-1 in a header, and reports it as if the network had failed.
var HEADER_VALUE = /^[\x20-\x7e]+$/;
// The marks of an account inside one word: | or @, as they are or written as %7C or %40, and a
// backslash between two names, such as contoso\pat.example.
var ACCOUNT_MARKS = /[|@]|%40|%7c|[^\\]\\[^\\]/i;
// The folder of a person's own site, in a path such as /personal/pat_example_org/Documents.
// Its name is made from the person's sign-in name.
var PERSONAL_FOLDER = /(\/personal\/)[^\/\s]+/gi;
// A slash or a backslash written as a % code. In the path of an address it can stand for a
// folder that new URL does not see.
var ENCODED_SLASH = /%2f|%5c/i;

// One request digest for each site address: { value, until }.
var digests = {};
// One promise for each site whose digest is being asked for, so that requests that start
// together ask once.
var digestLoads = {};
// A service that the library sends requests to. name is its name in a message, and the next two
// say what the person can do after no answer came. gate is a promise while the service has asked
// the page to wait, and null otherwise. Every request to that service waits for it, so that the
// page sends nothing else to a busy service. Microsoft Graph, in graph.js, is the other one.
var SHAREPOINT = {
    name: 'SharePoint',
    afterTimeLimit: 'If you were saving, check whether the change was saved before you try again.',
    afterNoAnswer: 'Check your connection. If you have been away for a while, sign in to SharePoint again, then reload this page.',
    gate: null
};

// ### Small Functions ###

// Waits for a number of seconds.
function wait(seconds) {
    return new Promise(function (resolve) { setTimeout(resolve, seconds * 1000); });
}

// Turns the text of an answer into an object. Returns null for empty text, and for text that
// is not JSON, such as an error page.
function parse(text) {
    if (!text) { return null; }
    try { return JSON.parse(text); } catch (notJson) { return null; }
}

// Replaces every word that has the marks of a login name, a sign-in name, or an email address,
// and the name of a person's own site in a path. It cannot find a display name or a value from
// a row, so those stay in the text.
function hideAccounts(text) {
    // The text is split at its spaces and each word is tested once, so a long text takes no
    // longer for each character than a short one.
    var words = String(text).split(/(\s+)/).map(function (word) {
        return ACCOUNT_MARKS.test(word) ? 'the account' : word;
    });
    return words.join('').replace(PERSONAL_FOLDER, '$1the account');
}

/**
 * Builds the Error that every failure in this library becomes.
 * @param {string} kind What happened, as one of these words: not-sent (the library refused to
 *     send the request), no-answer (the request did not reach SharePoint), time-limit, busy,
 *     signed-out (HTTP 401), refused (HTTP 403), not-found (HTTP 404), changed (HTTP 412, someone
 *     else saved first), not-data (the answer was not in the form the library reads),
 *     not-available (the page could not get a token for Microsoft Graph), and failed (any other status).
 * @param {number} status The HTTP status, or 0 when no answer arrived.
 * @param {string} message What happened and what to do next. It has the status and no text of
 *     SharePoint's own, so it names no person and no account.
 * @param {Object} [more] code, SharePoint's own code for the error, and detail, SharePoint's own
 *     text with accounts removed. detail can still hold a person's display name or a value
 *     from a row, so a screen shows it only to the signed-in person, and never stores it or
 *     writes it to the browser console. service is the name of the service that the request was
 *     for, when that is not SharePoint.
 * @returns {Error} The error, with name, kind, status, code, detail, and service, which is
 *     SharePoint or Microsoft Graph.
 */
function problem(kind, status, message, more) {
    var error = new Error(message);
    error.name = 'SPDevError';
    error.kind = kind;
    error.status = status;
    error.code = more && more.code ? String(more.code) : '';
    error.detail = more && more.detail ? String(more.detail) : '';
    error.service = more && more.service ? more.service : SHAREPOINT.name;
    return error;
}

// The error for a request that the library did not send, because the request itself is wrong.
function notSent(reason) {
    return problem('not-sent', 0, 'The request was not sent, because ' + reason +
        ' Contact your administrator.');
}

// Returns the code and the text of a service's own in an answer that failed, with accounts
// removed, in the form that problem takes.
function saidIn(text) {
    var data = parse(text);
    var said = data && (data['odata.error'] || data.error);
    var saidText = said && said.message;
    if (saidText && typeof saidText === 'object') { saidText = saidText.value; }
    return {
        // The code is not known to name an account. It is cleaned the same way as the text all
        // the same, because a screen may show both.
        code: said && said.code ? hideAccounts(said.code).slice(0, DETAIL_MAX_LENGTH) : '',
        detail: typeof saidText === 'string' ? hideAccounts(saidText).slice(0, DETAIL_MAX_LENGTH) : ''
    };
}

// Builds the error for an answer of SharePoint that failed. SharePoint's own text is kept as the
// detail, with accounts removed, and is not part of the message.
function errorFrom(status, text) {
    var more = saidIn(text);
    var http = ' (HTTP ' + status + ').';
    if (status === 401) {
        return problem('signed-out', status, 'SharePoint did not accept your sign-in' + http +
            ' Sign in to SharePoint again, then reload this page.', more);
    }
    if (status === 403) {
        return problem('refused', status, 'SharePoint did not allow the request' + http +
            ' You may not have permission for it. Ask a site owner to check.', more);
    }
    if (status === 404) {
        return problem('not-found', status, 'SharePoint did not find what was asked for' + http +
            ' It may have been moved or deleted. Reload this page, then try again. If this message shows ' +
            'again, contact your administrator.', more);
    }
    if (status === 412) {
        return problem('changed', status, 'Someone else changed this row first' + http +
            ' Nothing was saved. Read the row again, then decide what to save.', more);
    }
    if (status === 429 || status === 503) {
        return problem('busy', status, 'SharePoint is too busy to answer' + http +
            ' Wait a few minutes, then try again.', more);
    }
    return problem('failed', status, 'SharePoint could not do what was asked' + http +
        ' Try again. If this message shows again, contact your administrator.', more);
}

/**
 * Returns a value as quoted text for an address, such as 'O''Brien%20%26%20Sons'. Each
 * apostrophe is written twice, and the whole value is encoded once. Use it for every value
 * in a $filter and for every value of a parameter that starts with @.
 * @param {*} value The value. An empty value gives ''.
 * @returns {string} The quoted and encoded text. Do not encode it again.
 * @throws {Error} Of the kind not-sent, when the text has half of a character that has two
 *     parts, such as half of an emoji, which cannot be put into an address.
 */
function quoted(value) {
    var text = String(value === null || value === undefined ? '' : value);
    try {
        return encodeURIComponent('\'' + text.replace(/'/g, '\'\'') + '\'');
    } catch (cannotEncode) {
        // Half of a character that has two parts, such as half of an emoji, cannot be encoded.
        throw notSent('a value has a character that cannot be put into an address.');
    }
}

/**
 * Returns a value as a whole number above 0, so that the ID of a row or a person cannot
 * change the meaning of an address.
 * @param {*} value The ID, as a number or as text that holds one.
 * @returns {number} The ID.
 * @throws {Error} Of the kind not-sent, when the value is not a whole number above 0.
 */
function idOf(value) {
    var isNumberText = typeof value === 'string' && /^[0-9]+$/.test(value);
    var id = typeof value === 'number' || isNumberText ? Number(value) : NaN;
    if (!Number.isSafeInteger(id) || id < 1) {
        throw notSent('it needs the number of a row or a person, and it got something else.');
    }
    return id;
}

// Returns the path of a site address from the host name on, such as /sites/example-site.
function pathOf(address) {
    return decodeURIComponent(new URL(address).pathname).replace(/\/+$/, '');
}

// True for https, and for http on this computer itself, which a developer's local test page uses.
function isSafeOrigin(address) {
    if (address.protocol === 'https:') { return true; }
    var local = address.hostname === 'localhost' || address.hostname === '127.0.0.1' || address.hostname === '[::1]';
    return address.protocol === 'http:' && local;
}

// Returns a site address in one form: on the page's host, with no slash at the end.
// Stops with an error for an address on another host, and for one with a space, a question
// mark, or a # in it.
function cleanSite(address) {
    var parsed = null;
    if (typeof address === 'string' && address && !/[\s?#]/.test(address)) {
        try {
            parsed = new URL(address);
            // pathOf decodes the path, and a path with a % that starts no code cannot be decoded.
            decodeURIComponent(parsed.pathname);
        } catch (notAnAddress) {
            parsed = null;
        }
    }
    if (!parsed || parsed.origin !== window.location.origin || !isSafeOrigin(parsed) ||
            parsed.username || parsed.password) {
        throw notSent('the site address it was given is not a site on this page\'s host.');
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

// Returns the site a call is for: the one in its options, or the site the page is on.
function siteOf(options) {
    if (options && options.site !== undefined && options.site !== null && options.site !== '') {
        return cleanSite(options.site);
    }
    return site().address;
}

// Stops a request whose address is not under the site's /_api/ on the page's host.
// new URL works out any .. between two slashes first, so an address cannot leave /_api/ that
// way. It does not work out a slash that is written as %2f or %5c, so the path may hold none.
// The query may: the value of a parameter that starts with @ is encoded and has %2F in it.
function checkAddress(siteAddress, url) {
    var allowed = null;
    var asked = null;
    try {
        allowed = new URL(siteAddress + '/_api/');
        asked = new URL(url);
    } catch (notAnAddress) {
        allowed = null;
    }
    // SharePoint ignores letter case in an address, so the comparison does too.
    var inside = !!allowed && !!asked && asked.href.toLowerCase().indexOf(allowed.href.toLowerCase()) === 0;
    if (!inside || /\s/.test(url) || ENCODED_SLASH.test(asked.pathname) || !isSafeOrigin(allowed) ||
            allowed.origin !== window.location.origin || asked.username || asked.password) {
        throw notSent('its address is not under /_api/ on this site, or it has a space or an encoded slash in it.');
    }
}

// True when a body names a type with __metadata, at any depth. Such a body is in the verbose form.
function namesAType(value) {
    if (!value || typeof value !== 'object') { return false; }
    if (Object.prototype.hasOwnProperty.call(value, '__metadata')) { return true; }
    return Object.keys(value).some(function (key) { return namesAType(value[key]); });
}

/**
 * Builds the part of an address that finds a list by its own address, which a site owner
 * cannot change, and not by its title, which they can.
 * @param {Object} options
 * @param {string} options.list The list's address after the site address, such as /Lists/Members
 *     or /Shared Documents. Write a space as a space, and not as %20.
 * @param {string} [options.rest] What follows the list, such as /items or /items(5).
 * @param {string} [options.query] Query options, already encoded, such as $select=Id,Title&$top=5000.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @returns {string} The path, such as /_api/web/GetList(@a)/items?@a='%2Fsites%2Fexample-site%2FLists%2FMembers'&$top=5000.
 * @throws {Error} Of the kind not-sent, when the list address is not in that form, when rest
 *     has a ?, a #, or white space, or when query has a # or white space.
 */
function listPath(options) {
    var opts = options || {};
    var list = opts.list;
    // A plain space is allowed, because quoted encodes it. Any other white space is refused.
    if (typeof list !== 'string' || list.charAt(0) !== '/' || list.length < 2 || /\.\.|[\\?#]|[^\S ]/.test(list)) {
        throw notSent('the address of a list must be in the form /Lists/Members.');
    }
    var rest = opts.rest === undefined || opts.rest === null ? '' : String(opts.rest);
    var query = opts.query === undefined || opts.query === null ? '' : String(opts.query);
    // rest and query join the address as they are, so a ?, a #, or white space in them would
    // move or drop the @a parameter. They are refused before anything is sent.
    if (/[?#\s]/.test(rest)) {
        throw notSent('what follows the list must be in the form /items or /items(5), with no ?, #, or space.');
    }
    if (/[#\s]/.test(query)) {
        throw notSent('the query options must be in the form $select=Id&$top=5000, with no # and no space.');
    }
    return '/_api/web/GetList(@a)' + rest + '?@a=' + quoted(pathOf(siteOf(opts)) + list) + (query ? '&' + query : '');
}

// ### Send and Wait ###

// Sends one request to a service and reads the whole answer inside the time limit, as text, or
// as bytes when the caller asks for them and the answer is not an error. Nothing is sent again
// here: after a time limit or a network error, SharePoint may have saved the first request.
async function fetchAnswer(service, url, init, timeoutSeconds, asBytes) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timedOut = false;
    var timer = null;
    var settings = {};
    Object.keys(init).forEach(function (key) { settings[key] = init[key]; });
    if (controller) {
        settings.signal = controller.signal;
        timer = setTimeout(function () {
            timedOut = true;
            controller.abort();
        }, Math.min(timeoutSeconds * 1000, TIMER_MAX_MILLISECONDS));
    }
    try {
        var answer = await fetch(url, settings);
        var bytes = asBytes && answer.ok ? new Uint8Array(await answer.arrayBuffer()) : null;
        var text = bytes ? '' : await answer.text();
        return { status: answer.status, ok: answer.ok, headers: answer.headers, text: text, bytes: bytes };
    } catch (noAnswer) {
        if (timedOut) {
            throw problem('time-limit', 0, service.name + ' did not answer within ' + timeoutSeconds +
                (timeoutSeconds === 1 ? ' second. ' : ' seconds. ') + service.afterTimeLimit, { service: service.name });
        }
        throw problem('no-answer', 0, 'The request did not reach ' + service.name + '. ' + service.afterNoAnswer, { service: service.name });
    } finally {
        if (timer !== null) { clearTimeout(timer); }
    }
}

// Sends one request to a service, and sends it again after a wait while the service is busy.
// While it waits, every other request of the page to the same service waits too.
async function fetchWhenNotBusy(service, url, init, timeoutSeconds, asBytes) {
    for (var tries = 0; ; tries += 1) {
        while (service.gate) { await service.gate; }
        var answer = await fetchAnswer(service, url, init, timeoutSeconds, asBytes);
        var busy = answer.status === 429 || answer.status === 503;
        if (!busy || tries >= BUSY_TRIES) { return answer; }
        var asked = Number(answer.headers.get('Retry-After'));
        var seconds = Math.max(BUSY_WAIT_MIN_SECONDS, asked > 0 ? asked : BUSY_WAIT_DEFAULT_SECONDS);
        if (seconds > BUSY_WAIT_MAX_SECONDS) { return answer; }
        holdRequests(service, seconds);
    }
}

// Makes every request to a service wait for a number of seconds, because the service asked for
// that. A wait that is already running is waited for too, so that a short wait which starts
// later does not end a longer one early.
function holdRequests(service, seconds) {
    var gate = Promise.all([service.gate, wait(seconds)]).then(function () {
        if (service.gate === gate) { service.gate = null; }
    });
    service.gate = gate;
}

// The time limit a call asked for, or the usual one.
function timeLimitOf(options) {
    var asked = options ? options.timeoutSeconds : undefined;
    if (asked === undefined || asked === null) { return TIME_LIMIT_SECONDS; }
    if (typeof asked !== 'number' || !isFinite(asked) || asked <= 0) {
        throw notSent('timeoutSeconds must be a number above 0.');
    }
    return asked;
}

// ### Request Digest ###

// Keeps the digest from a contextinfo answer until shortly before it ends.
function keepDigest(siteAddress, info) {
    if (!info || typeof info.FormDigestValue !== 'string' || !info.FormDigestValue) {
        throw problem('not-data', 200, 'SharePoint gave no request digest, the short-lived code that a ' +
            'change needs. Reload this page, then try again.');
    }
    var seconds = Number(info.FormDigestTimeoutSeconds) > 0 ? Number(info.FormDigestTimeoutSeconds) : DIGEST_DEFAULT_SECONDS;
    digests[siteAddress] = {
        value: info.FormDigestValue,
        until: Date.now() + (seconds - DIGEST_EARLY_SECONDS) * 1000
    };
    return info.FormDigestValue;
}

// Asks SharePoint for the contextinfo of a site address: the nearest site, its site collection,
// and a request digest.
async function readContextInfo(siteAddress, timeoutSeconds) {
    var url = siteAddress + '/_api/contextinfo';
    checkAddress(siteAddress, url);
    var answer = await fetchWhenNotBusy(SHAREPOINT, url, {
        method: 'POST', credentials: 'same-origin', headers: { 'Accept': JSON_PLAIN }
    }, timeoutSeconds);
    if (!answer.ok) { throw errorFrom(answer.status, answer.text); }
    var info = parse(answer.text);
    if (info === null) { throw pageInPlaceOfData(answer.status); }
    return info;
}

// Returns the request digest of a site. Asks SharePoint when it has none that is still good.
function getDigest(siteAddress, timeoutSeconds) {
    var kept = digests[siteAddress];
    if (kept && Date.now() < kept.until) { return Promise.resolve(kept.value); }
    if (!digestLoads[siteAddress]) {
        var forget = function () { delete digestLoads[siteAddress]; };
        digestLoads[siteAddress] = readContextInfo(siteAddress, timeoutSeconds).then(function (info) {
            forget();
            return keepDigest(siteAddress, info);
        }, function (error) {
            forget();
            throw error;
        });
    }
    return digestLoads[siteAddress];
}

// The error for an answer that says it worked and holds a page, not data. SharePoint sends a
// sign-in page that way.
function pageInPlaceOfData(status) {
    return problem('not-data', status, 'SharePoint answered with a page in place of data (HTTP ' + status +
        '). Sign in to SharePoint again, then reload this page.');
}

// ### The Request Function ###

// Sends one request to a full address on a site. See send for the options.
async function sendTo(siteAddress, url, options) {
    var opts = options || {};
    var method = String(opts.method || 'GET').toUpperCase();
    if (METHODS.indexOf(method) === -1) {
        throw notSent('the method must be GET, POST, MERGE, PUT, or DELETE.');
    }
    checkAddress(siteAddress, url);
    var timeoutSeconds = timeLimitOf(opts);

    var hasOwnAccept = typeof opts.accept === 'string' && opts.accept !== '';
    if (hasOwnAccept && !HEADER_VALUE.test(opts.accept)) {
        throw notSent('its Accept header has a character that a header cannot hold.');
    }
    var headers = { 'Accept': hasOwnAccept ? opts.accept : JSON_PLAIN };
    var init = { method: method === 'GET' ? 'GET' : 'POST', credentials: 'same-origin', headers: headers };
    var changesRow = method === 'MERGE' || method === 'PUT' || method === 'DELETE';
    var hasVersion = opts.version !== undefined && opts.version !== null;
    if (changesRow) { headers['X-HTTP-Method'] = method; }
    // A POST sends the row version too when the caller names one, such as a POST to recycle()
    // of one row. A version of null is refused there: send gives null for an answer with no
    // version, and passing it on must not turn into a request with no version check.
    if (changesRow || (method === 'POST' && opts.version !== undefined)) {
        if (typeof opts.version === 'string' && HEADER_VALUE.test(opts.version) && opts.version.trim() !== '' && opts.version.trim() !== '*') {
            headers['If-Match'] = opts.version;
        } else if (changesRow && opts.overwrite === true && !hasVersion) {
            // The caller said to replace the row, whatever another person saved since it was read.
            headers['If-Match'] = '*';
        } else if (changesRow) {
            throw notSent('a change needs the row version that was read, or overwrite: true to replace the row.');
        } else {
            throw notSent('its row version must be the text of the version that was read, not empty, not *, ' +
                'and with no line break.');
        }
    }
    if (opts.body !== undefined && opts.body !== null) {
        if (method === 'GET') { throw notSent('a GET request has no body.'); }
        try { init.body = JSON.stringify(opts.body); } catch (notJson) { init.body = undefined; }
        if (typeof init.body !== 'string') { throw notSent('its body cannot be written as JSON.'); }
        // A body that names a type is in the verbose form, and SharePoint must be told so.
        headers['Content-Type'] = namesAType(opts.body) ? JSON_VERBOSE : JSON_PLAIN;
    }

    var newDigestTried = false;
    for (;;) {
        if (init.method === 'POST') { headers['X-RequestDigest'] = await getDigest(siteAddress, timeoutSeconds); }
        var answer = await fetchWhenNotBusy(SHAREPOINT, url, init, timeoutSeconds);
        // The digest ran out early. Get a new one and send the request once more. SharePoint
        // refused the first one, so it saved nothing.
        if (answer.status === 403 && init.method === 'POST' && !newDigestTried && /security validation/i.test(answer.text)) {
            newDigestTried = true;
            delete digests[siteAddress];
            continue;
        }
        if (!answer.ok) { throw errorFrom(answer.status, answer.text); }
        var data = parse(answer.text);
        if (answer.text && data === null) { throw pageInPlaceOfData(answer.status); }
        return { status: answer.status, version: answer.headers.get('ETag') || null, data: data };
    }
}

/**
 * Sends one request to SharePoint as the signed-in person, and gives back the status and the
 * row version with the data. A busy answer is waited for and the request is sent again, up to
 * five times. A request digest that ran out is replaced once. Nothing else is sent again.
 * A read of rows must have $top in its path, because SharePoint gives only the first 100 rows
 * without it. send does not check that. readAll refuses a path with no $top.
 * @param {Object} options
 * @param {string} options.path The address after the site address. It starts with /_api/, and
 *     every value in it is already quoted and encoded, with quoted and idOf.
 * @param {string} [options.site] Another site on the same host, with no slash at the end. The
 *     default is the site the page is on, which start found.
 * @param {string} [options.method] GET (the default), POST, MERGE, PUT, or DELETE.
 * @param {Object} [options.body] The body, as an object. A body that names a type with __metadata
 *     is sent in the verbose form, and any other body in the small form.
 * @param {string} [options.version] The row version that was read, for MERGE, PUT, and DELETE,
 *     and for a POST that changes one row, such as a POST to .../items(5)/recycle(). For MERGE,
 *     PUT, and DELETE, SharePoint refuses the change with HTTP 412 when someone else saved the
 *     row since then. recycle() ignores the version, so a caller compares it first. A POST
 *     with a version of null is not sent.
 * @param {boolean} [options.overwrite] True, with no version, to replace the row whatever its
 *     version is. Use it only when replacing the row is the purpose.
 * @param {string} [options.accept] Another Accept header, for the few calls that need one. It
 *     may hold printable ASCII only.
 * @param {number} [options.timeoutSeconds] The time limit for each time the request is sent.
 *     The default is 90 seconds.
 * @returns {Promise<{status: number, version: (string|null), data: (Object|null)}>} The HTTP
 *     status, the row version from the ETag header when the answer has one, and the data, which
 *     is null for an answer with no body.
 * @throws {Error} The promise is rejected with an Error that has kind, status, code, and detail.
 *     Its message says what happened and what to do next, and names no account. detail is
 *     SharePoint's own text with accounts removed. It can still hold a person's display name
 *     or a value from a row, so a screen shows it only to the signed-in person, and never
 *     stores it or writes it to the browser console.
 */
function send(options) {
    try {
        var opts = options || {};
        var siteAddress = siteOf(opts);
        if (typeof opts.path !== 'string' || opts.path.indexOf('/_api/') !== 0) {
            throw notSent('its path must start with /_api/.');
        }
        return sendTo(siteAddress, siteAddress + opts.path, opts);
    } catch (error) {
        return Promise.reject(error);
    }
}

/**
 * Sends one request to SharePoint the same way as send, and gives back only the data.
 * A read of rows must have $top in its path, because SharePoint gives only the first 100 rows
 * without it. request does not check that. readAll refuses a path with no $top.
 * @param {Object} options The options of send.
 * @returns {Promise<(Object|null)>} The data of the answer, or null for an answer with no body.
 * @throws {Error} As send does.
 */
function request(options) {
    return send(options).then(function (answer) { return answer.data; });
}

/**
 * Reads every page of a collection, such as the rows of a list, and gives back all of them.
 * @param {Object} options
 * @param {string} options.path The address after the site address. It starts with /_api/ and
 *     must have $top in it, because SharePoint gives only the first 100 rows without it.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit for each page. The default is 90 seconds.
 * @returns {Promise<Array<Object>>} The rows of every page, in the order SharePoint gave them.
 * @throws {Error} As send does. Also of the kind not-data, when an answer has no list of rows,
 *     or when the link to the next page is one that was already read.
 */
async function readAll(options) {
    var opts = options || {};
    var siteAddress = siteOf(opts);
    if (typeof opts.path !== 'string' || opts.path.indexOf('/_api/') !== 0) {
        throw notSent('its path must start with /_api/.');
    }
    if (!/[?&](\$|%24)top=[0-9]+(&|$)/i.test(opts.path)) {
        throw notSent('a read of every page must have $top in its path, such as $top=5000.');
    }
    var rows = [];
    var seen = {};
    var next = siteAddress + opts.path;
    while (next) {
        seen[next] = true;
        // sendTo checks that the link to the next page is still under this site's /_api/.
        var page = (await sendTo(siteAddress, next, { timeoutSeconds: opts.timeoutSeconds })).data;
        if (!page || !Array.isArray(page.value)) {
            throw problem('not-data', 200, 'SharePoint answered without a list of rows. Reload this page, ' +
                'then try again. If this message shows again, contact your administrator.');
        }
        rows = rows.concat(page.value);
        next = page['odata.nextLink'] || page['@odata.nextLink'] || null;
        if (next !== null && (typeof next !== 'string' || seen[next])) {
            throw problem('not-data', 200, 'SharePoint gave a link to the next page that cannot be followed. ' +
                'Reload this page, then try again.');
        }
    }
    return rows;
}

SPDev.request = request;
SPDev.send = send;
SPDev.readAll = readAll;
SPDev.quoted = quoted;
SPDev.idOf = idOf;
SPDev.listPath = listPath;

/*
This file is part of TrackMaster
src/spdev/parts/site.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The site part of spdev.js, the shared SharePoint library. It finds the address of the
         site the page is on, without depending on the page's own object, and has SharePoint
         confirm it. It also confirms the address of another site on the same host.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, after parts/requests.js, so it can
       use the functions of that part.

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

// The folders that SharePoint gives every site. The site address is what comes before one of
// them in the address of a page, and before SiteAssets in the address of a script.
var PAGE_FOLDERS = 'SitePages|Pages|Lists|_layouts';
var SCRIPT_FOLDERS = 'SiteAssets';

// The site the page is on, once SharePoint has confirmed it, and null before that.
var foundSite = null;
// The promise of a start that has not finished, and null otherwise.
var startLoad = null;

// ### Find the Site ###

// Returns the paths that a path gives as guesses of the site: the path before each place
// where one of the named folders is in it, the longest path first. A site can have the name
// of one of the folders, such as a subsite named lists, so the longer path comes first:
// SharePoint answers for the nearest site from an address that is too long, and it cannot
// find a subsite from an address that is too short. Returns no path when the path has none
// of the folders.
function pathsBefore(path, folders) {
    var folder = new RegExp('/(?:' + folders + ')/', 'ig');
    var paths = [];
    var found = folder.exec(path);
    while (found) {
        var before = path.slice(0, found.index);
        if (paths.indexOf(before) === -1) { paths.unshift(before); }
        // The next search starts inside this match, because two folder names can share a slash.
        folder.lastIndex = found.index + 1;
        found = folder.exec(path);
    }
    return paths;
}

// Returns the guesses of the site address in the order to try them, each with where it came
// from. The page's own object, when the page has one, gives the only guess. Every value from
// that object is optional, because some modern pages do not have it.
function guessSites() {
    var origin = window.location.origin;
    var context = window._spPageContextInfo;
    if (context && typeof context.webAbsoluteUrl === 'string' && context.webAbsoluteUrl) {
        return [{ address: context.webAbsoluteUrl, from: 'page object' }];
    }
    var guesses = [];
    pathsBefore(window.location.pathname, PAGE_FOLDERS).forEach(function (path) {
        guesses.push({ address: origin + path, from: 'page address' });
    });
    if (scriptAddress.indexOf(origin + '/') === 0) {
        pathsBefore(new URL(scriptAddress).pathname, SCRIPT_FOLDERS).forEach(function (path) {
            guesses.push({ address: origin + path, from: 'script address' });
        });
    }
    return guesses;
}

// Asks SharePoint which site one address is in. Returns the site, or null when the answer
// names no site on this host. Stops with an error when the request fails.
async function askAbout(guessed, from, timeoutSeconds) {
    var info = await readContextInfo(guessed, timeoutSeconds);
    var address = '';
    var collection = '';
    try {
        // cleanSite also refuses an address on another host.
        address = cleanSite(info.WebFullUrl);
        collection = cleanSite(info.SiteFullUrl);
    } catch (notConfirmed) {
        return null;
    }
    // The same answer has a request digest for the site.
    keepDigest(address, info);
    return { address: address, path: pathOf(address), collection: collection, foundFrom: from };
}

// Returns a copy of what the library knows about a site, so that a caller cannot change it.
function copyOfSite(found) {
    return { address: found.address, path: found.path, collection: found.collection, foundFrom: found.foundFrom };
}

/**
 * Finds the address of a site and has SharePoint confirm it. With no options, it finds the
 * site the page is on. The page's own object, when the page has one, gives the only guess.
 * Otherwise the guesses are tried in this order until SharePoint confirms one: the address
 * before each folder that every site has (SitePages, Pages, Lists, or _layouts) in the page
 * address, the longest address first, then the same from the address of this script, before
 * SiteAssets. A guess that SharePoint does not find
 * (HTTP 404) or does not confirm is followed by the next guess. Any other failure ends the
 * search at once. With an address, it confirms that address, which is the way to check the
 * address of another site that a person typed.
 * It does not keep the site, so start is the function an app calls first. It keeps the
 * request digest that came with the answer.
 * @param {Object} [options]
 * @param {string} [options.address] The address of a site on the same host to confirm.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<{address: string, path: string, collection: string, foundFrom: string}>}
 *     The site address that SharePoint confirmed, such as
 *     https://contoso.sharepoint.com/sites/example-site, its path from the host name on, the
 *     address of its site collection, and where the guess that SharePoint confirmed came
 *     from: page object, page address, script address, or caller. No address ends in a slash.
 * @throws {Error} Of the kind not-data when the page gives no address to start from, or when
 *     SharePoint does not confirm one on this host. Of the kind not-sent, with a message that
 *     says what address to use, when options.address is not a site on this host; nothing is
 *     sent then. Otherwise as send does. When no guess is confirmed, the error is the one of
 *     the last guess.
 */
async function findSite(options) {
    var opts = options || {};
    var guesses = opts.address ? [{ address: opts.address, from: 'caller' }] : guessSites();
    if (guesses.length === 0) {
        throw problem('not-data', 0, 'The address of this site could not be found. ' +
            'Open the app from its page on the SharePoint site.');
    }
    var timeoutSeconds = timeLimitOf(opts);
    var asked = {};
    var lastError = null;
    for (var i = 0; i < guesses.length; i += 1) {
        var guessed;
        try {
            guessed = cleanSite(guesses[i].address);
        } catch (notASite) {
            // An address the caller gave is often one a person typed, so the message says what
            // address to use instead of asking for help.
            if (guesses[i].from !== 'caller') { throw notASite; }
            throw problem('not-sent', 0, 'The address was not checked, because it is not a site on this host. ' +
                'Use the address of a site on ' + window.location.origin + ', such as ' +
                window.location.origin + '/sites/example-site.');
        }
        // The page address and the script address often give the same guess. It is asked once.
        if (asked[guessed]) { continue; }
        asked[guessed] = true;
        var found = null;
        try {
            found = await askAbout(guessed, guesses[i].from, timeoutSeconds);
        } catch (error) {
            // Only an address that SharePoint does not have is followed by the next guess. A
            // sign-in that ended, a refusal, or a network failure would end the next guess too.
            if (!error || error.kind !== 'not-found') { throw error; }
            lastError = error;
            continue;
        }
        if (found) { return found; }
        lastError = problem('not-data', 200, 'SharePoint did not confirm the address of this site. Reload this page. ' +
            'If this message shows again, contact your administrator.');
    }
    throw lastError;
}

/**
 * Finds the site the page is on, once, and keeps it. Call it and wait for it before any other
 * function of the library. A call after the first gives the same site without asking again.
 * A start that failed can be called again.
 * @param {Object} [options]
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<{address: string, path: string, collection: string, foundFrom: string}>}
 *     What findSite gives for the site the page is on.
 * @throws {Error} As findSite does.
 */
function start(options) {
    if (foundSite) { return Promise.resolve(copyOfSite(foundSite)); }
    if (!startLoad) {
        var opts = options || {};
        startLoad = findSite({ timeoutSeconds: opts.timeoutSeconds }).then(function (found) {
            foundSite = found;
            startLoad = null;
            return copyOfSite(found);
        }, function (error) {
            startLoad = null;
            throw error;
        });
    }
    return startLoad;
}

/**
 * Gives the site the page is on, which start found and SharePoint confirmed.
 * @returns {{address: string, path: string, collection: string, foundFrom: string}} The site
 *     address, its path from the host name on, the address of its site collection, and where
 *     the guess that SharePoint confirmed came from.
 * @throws {Error} Of the kind not-sent, when start has not finished yet.
 */
function site() {
    if (!foundSite) {
        throw notSent('the library has not found the site yet. Call SPDev.start() and wait for it first.');
    }
    return copyOfSite(foundSite);
}

SPDev.start = start;
SPDev.site = site;
SPDev.findSite = findSite;

/*
This file is part of TrackMaster
src/spdev/parts/people.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The people part of spdev.js, the shared SharePoint library. It asks SharePoint who is
         signed in, gives the sign-in name in a login name, gives the address of a person's
         picture, and reads one person's profile from the directory.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, after parts/site.js, so it can use
       the functions of the parts before it.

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

// The sizes of picture that SharePoint's own picture page gives: small, medium, and large.
var PICTURE_SIZES = ['S', 'M', 'L'];

// What SharePoint puts before a person's sign-in name to make their login name.
var LOGIN_NAME_START = 'i:0#.f|membership|';
// A sign-in name: one address, with nothing around it.
var SIGN_IN_NAME = /^[^\s@|,;<>"]+@[^\s@|,;<>"]+\.[^\s@|,;<>"]+$/;

// One promise for each site whose signed-in person is being read or has been read.
var meLoads = {};

// ### The Signed-In Person ###

/**
 * Gives the sign-in name in a login name: its last part, in lowercase. The same person has the
 * same sign-in name in every site collection, and a different ID in each.
 * @param {string} loginName A login name, such as i:0#.f|membership|pat@example.org.
 * @returns {string} The sign-in name, such as pat@example.org, or '' for an empty value.
 */
function signInName(loginName) {
    return String(loginName === null || loginName === undefined ? '' : loginName).split('|').pop().toLowerCase();
}

// Returns a copy of a person, so that a caller cannot change the one the library keeps.
function copyOfPerson(person) {
    return {
        id: person.id, name: person.name, loginName: person.loginName,
        signInName: person.signInName, email: person.email, isSiteAdmin: person.isSiteAdmin
    };
}

/**
 * Asks SharePoint who is signed in, once for each site, and keeps the answer for later calls.
 * It never reads the person from the page, and it never gives an empty identity.
 * @param {Object} [options]
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<{id: number, name: string, loginName: string, signInName: string, email: string, isSiteAdmin: boolean}>}
 *     The person's ID in this site collection, display name, whole login name, sign-in name,
 *     email address, and whether they are a site admin, which SharePoint once called an
 *     administrator of the site collection.
 * @throws {Error} Of the kind not-data, when the ID in the answer is not a whole number above
 *     0, or when its login name has no sign-in name. Otherwise as send does. A call after a
 *     failure asks SharePoint again.
 */
function me(options) {
    var opts = options || {};
    var siteAddress;
    try { siteAddress = siteOf(opts); } catch (error) { return Promise.reject(error); }
    if (!meLoads[siteAddress]) {
        meLoads[siteAddress] = request({
            site: siteAddress,
            path: '/_api/web/currentuser?$select=Id,Title,LoginName,Email,IsSiteAdmin',
            timeoutSeconds: opts.timeoutSeconds
        }).then(function (answer) {
            // An ID of 0 and a login name whose last part is empty or only spaces name nobody.
            var hasId = !!answer && Number.isSafeInteger(answer.Id) && answer.Id >= 1;
            var ownName = hasId && typeof answer.LoginName === 'string' ? signInName(answer.LoginName) : '';
            if (ownName.trim() === '') {
                throw problem('not-data', 200, 'SharePoint did not say who is signed in. Reload this page, then try again.');
            }
            return {
                id: answer.Id,
                name: typeof answer.Title === 'string' ? answer.Title : '',
                loginName: answer.LoginName,
                signInName: ownName,
                email: typeof answer.Email === 'string' ? answer.Email : '',
                isSiteAdmin: answer.IsSiteAdmin === true
            };
        }).then(null, function (error) {
            delete meLoads[siteAddress];
            throw error;
        });
    }
    return meLoads[siteAddress].then(copyOfPerson);
}

/**
 * Gives the address of a person's picture on SharePoint's own picture page. The address holds
 * the person's account, so use it only as the address of an image, and never write it to the
 * browser console.
 * @param {Object} options
 * @param {string} options.account The person's email address or sign-in name.
 * @param {string} [options.size] S, M (the default), or L.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @returns {string} The address, such as
 *     https://contoso.sharepoint.com/sites/example-site/_layouts/15/userphoto.aspx?size=M&accountname=pat%40example.org.
 * @throws {Error} Of the kind not-sent, when the account is empty or the size is not one of the three.
 */
function pictureAddress(options) {
    var opts = options || {};
    var size = opts.size === undefined || opts.size === null ? 'M' : String(opts.size).toUpperCase();
    if (typeof opts.account !== 'string' || !opts.account || PICTURE_SIZES.indexOf(size) === -1) {
        throw notSent('a picture needs an account, and a size of S, M, or L.');
    }
    return siteOf(opts) + '/_layouts/15/userphoto.aspx?size=' + size + '&accountname=' + encodeURIComponent(opts.account);
}

// ### One Person's Profile ###

/**
 * Says whether a text has the form of one person's sign-in name, such as pat@example.org. It does
 * not say whether the person exists.
 * @param {*} value The text, such as one that a person typed.
 * @returns {boolean} True for one address in the form of an email address, with nothing around it.
 */
function isSignInName(value) {
    return typeof value === 'string' && SIGN_IN_NAME.test(value);
}

// Returns one value of a profile as text. SharePoint gives most of them in a list of keys and
// values. A value that nobody filled in, and one that the person keeps private, gives ''.
function profileValue(answer, key) {
    var all = Array.isArray(answer.UserProfileProperties) ? answer.UserProfileProperties : [];
    var found = all.filter(function (one) { return !!one && one.Key === key; })[0];
    return found && typeof found.Value === 'string' ? found.Value : '';
}

/**
 * Reads one person's profile from the organization's directory, through SharePoint's own profile
 * service. It only reads, and it does not add the person to the site. SharePoint answers with the
 * whole profile, and this function gives only the seven values below.
 * @param {Object} options
 * @param {string} options.account The person's sign-in name, such as pat@example.org. It is often
 *     the same as their email address.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<({signInName: string, name: string, email: string, jobTitle: string, department: string, phone: string, hasPicture: boolean}|null)>}
 *     The profile, with '' for each value that it does not have, or null when the directory has no
 *     profile for the account. A person can be without a profile until they first open SharePoint.
 *     pictureAddress gives the address of the picture.
 * @throws {Error} Of the kind not-sent, when the account is not in that form. Of the kind
 *     not-data, when the answer is in a form the library does not know. Otherwise as send does.
 */
async function profile(options) {
    var opts = options || {};
    var siteAddress = siteOf(opts);
    if (!isSignInName(opts.account)) {
        throw notSent('a profile needs the sign-in name of one person, in the form of an email address.');
    }
    var answer;
    try {
        answer = await request({
            site: siteAddress,
            path: '/_api/SP.UserProfiles.PeopleManager/GetPropertiesFor(accountName=@v)?@v=' + quoted(LOGIN_NAME_START + opts.account),
            timeoutSeconds: opts.timeoutSeconds
        });
    } catch (error) {
        if (error && error.kind === 'not-found') { return null; }
        throw error;
    }
    if (Array.isArray(answer) || (answer !== null && typeof answer !== 'object')) {
        throw problem('not-data', 200, 'SharePoint gave a profile in a form that this page does not know. Reload this page, then try again.');
    }
    // SharePoint has more than one way to say that an account has no profile. Each one names no account.
    if (answer === null || typeof answer.AccountName !== 'string' || answer.AccountName === '') { return null; }
    return {
        signInName: signInName(answer.AccountName),
        name: typeof answer.DisplayName === 'string' ? answer.DisplayName : '',
        email: typeof answer.Email === 'string' ? answer.Email : '',
        jobTitle: typeof answer.Title === 'string' ? answer.Title : '',
        department: profileValue(answer, 'Department'),
        phone: profileValue(answer, 'WorkPhone'),
        // One of the two can be empty while the other has the address.
        hasPicture: !!answer.PictureUrl || profileValue(answer, 'PictureURL') !== ''
    };
}

SPDev.people = {
    me: me,
    signInName: signInName,
    isSignInName: isSignInName,
    pictureAddress: pictureAddress,
    profile: profile
};

/*
This file is part of TrackMaster
src/spdev/parts/permissions.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The permissions part of spdev.js, the shared SharePoint library. It reads what the
         signed-in person may do on a site or a list, tests one permission by the number that
         Microsoft documents for it, and says whether the person is a site owner.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, after parts/people.js, so it can
       use the functions of the parts before it.
       A check here only tells a screen what to offer. SharePoint decides what is allowed.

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

// The permissions an app asks about. The numbers are Microsoft's PermissionKind. Permission n
// is bit n - 1 of the mask. FullMask stands for Full Control as a whole.
var PERMISSION_KINDS = {
    ViewListItems: 1, AddListItems: 2, EditListItems: 3, DeleteListItems: 4,
    OpenItems: 6, ViewVersions: 7, ManageLists: 12, ViewFormPages: 13, Open: 17, ViewPages: 18,
    AddAndCustomizePages: 19, ManagePermissions: 26, BrowseUserInfo: 28, ManageWeb: 31,
    UseClientIntegration: 37, UseRemoteAPIs: 38, CreateAlerts: 40, FullMask: 65
};
// The two halves of Microsoft's FullMask, every permission.
var FULL_MASK_HIGH = 0x7FFFFFFF;
var FULL_MASK_LOW = 0xFFFFFFFF;
// On a site that does not allow custom scripts, SharePoint takes AddAndCustomizePages
// (permission 19, bit 18 of Low) away from everyone, owners and site admins too. Full Control
// then lacks that one bit, so the test for FullMask allows it to be missing.
var NO_SCRIPT_BIT = 1 << 18;
// How many people of the site's owners group are read in one page.
var OWNERS_PAGE_SIZE = 5000;

// ### Permissions ###

// Returns one half of a mask as a whole number from 0 to 4294967295, or null when it is not one.
// SharePoint sends each half as text, such as "134418529".
function maskHalf(value) {
    var isNumberText = typeof value === 'string' && /^[0-9]+$/.test(value);
    var half = typeof value === 'number' || isNumberText ? Number(value) : NaN;
    return Number.isInteger(half) && half >= 0 && half <= 0xFFFFFFFF ? half : null;
}

/**
 * Reads what the signed-in person may do on a site, or on one list of it.
 * @param {Object} [options]
 * @param {string} [options.list] The list's address after the site address, such as
 *     /Lists/Members. With no list, the answer is for the site itself.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<{high: number, low: number}>} The mask, as two whole numbers. Test it with has.
 * @throws {Error} Of the kind not-data, when the answer is not a mask, so that an answer in an
 *     unknown form is never read as "no permission". Otherwise as send does.
 */
async function readPermissions(options) {
    var opts = options || {};
    var siteAddress = siteOf(opts);
    var path = opts.list === undefined || opts.list === null ?
        '/_api/web/effectivebasepermissions' :
        listPath({ site: siteAddress, list: opts.list, rest: '/effectivebasepermissions' });
    var answer = await request({ site: siteAddress, path: path, timeoutSeconds: opts.timeoutSeconds });
    var high = answer ? maskHalf(answer.High) : null;
    var low = answer ? maskHalf(answer.Low) : null;
    if (high === null || low === null) {
        throw problem('not-data', 200, 'SharePoint did not say what you may do here. Reload this page, then try again.');
    }
    return { high: high, low: low };
}

/**
 * Tests one permission in a mask that read gave.
 * @param {{high: number, low: number}} mask The mask from read.
 * @param {(number|string)} kind The permission, as its PermissionKind number or as its name in
 *     SPDev.permissions.kinds, such as 'ManageLists'. FullMask asks for Full Control: every
 *     permission, except that AddAndCustomizePages may be missing, as it is for everyone on a
 *     site that does not allow custom scripts.
 * @returns {boolean} True when the mask has the permission. False for a mask that cannot be
 *     read, which is the safe answer for a permission.
 * @throws {Error} Of the kind not-sent, when kind is not a name in the table or a whole number
 *     from 1 to 65.
 */
function hasPermission(mask, kind) {
    var number = typeof kind === 'string' && Object.prototype.hasOwnProperty.call(PERMISSION_KINDS, kind) ?
        PERMISSION_KINDS[kind] : kind;
    if (typeof number !== 'number' || !Number.isInteger(number) || number < 1 || number > PERMISSION_KINDS.FullMask) {
        throw notSent('it asked about a permission that is not in the table of permissions.');
    }
    var high = mask ? maskHalf(mask.high) : null;
    var low = mask ? maskHalf(mask.low) : null;
    if (high === null || low === null) { return false; }
    if (number === PERMISSION_KINDS.FullMask) { return high === FULL_MASK_HIGH && ((low | NO_SCRIPT_BIT) >>> 0) === FULL_MASK_LOW; }
    var bit = number - 1;
    // 1 << 31 is a negative number, so the bits are read with >>> and never compared with > 0.
    if (bit < 32) { return ((low >>> bit) & 1) === 1; }
    return ((high >>> (bit - 32)) & 1) === 1;
}

/**
 * Says whether the signed-in person is an owner of a site. It tries three checks in order and
 * stops at the first that says yes: the person is a site admin (once called an administrator
 * of the site collection), the person has Full Control on the site, as has(mask, 'FullMask')
 * tests it, or the person is named directly in the site's owners group. The third check does
 * not see a person who is in that group only through another group, such as the owners of a
 * Microsoft 365 group on a group-connected site or an Entra security group. Such an owner is
 * normally found by the Full Control check.
 * Prefer a test of the one permission an action needs, with read and has.
 * @param {Object} [options]
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<boolean>} True when one of the three checks says yes.
 * @throws {Error} As send does. Also of the kind not-data, when a person of the owners group
 *     has no ID in the answer. When SharePoint does not let the person read the owners group,
 *     or the site has none, the third check says no and is not an error, because an owner can
 *     always read that group.
 */
async function isSiteOwner(options) {
    var opts = options || {};
    var siteAddress = siteOf(opts);
    var person = await me({ site: siteAddress, timeoutSeconds: opts.timeoutSeconds });
    if (person.isSiteAdmin) { return true; }
    var mask = await readPermissions({ site: siteAddress, timeoutSeconds: opts.timeoutSeconds });
    if (hasPermission(mask, PERMISSION_KINDS.FullMask)) { return true; }
    var owners;
    try {
        owners = await readAll({
            site: siteAddress,
            path: '/_api/web/associatedownergroup/users?$select=Id&$top=' + OWNERS_PAGE_SIZE,
            timeoutSeconds: opts.timeoutSeconds
        });
    } catch (error) {
        if (error && (error.kind === 'refused' || error.kind === 'not-found')) { return false; }
        throw error;
    }
    var isOwner = false;
    // A group inside the owners group is one row with its own ID, so only a person named
    // directly in the owners group matches.
    owners.forEach(function (owner) {
        // A row with no ID is an answer in an unknown form. It is an error, and never "not an owner".
        if (!owner || typeof owner.Id !== 'number') {
            throw problem('not-data', 200, 'SharePoint did not say who the owners of this site are. ' +
                'Reload this page, then try again.');
        }
        if (owner.Id === person.id) { isOwner = true; }
    });
    return isOwner;
}

// Returns a copy of the table of permissions, so that a caller cannot change it.
function copyOfKinds() {
    var kinds = {};
    Object.keys(PERMISSION_KINDS).forEach(function (name) { kinds[name] = PERMISSION_KINDS[name]; });
    return kinds;
}

SPDev.permissions = {
    read: readPermissions,
    has: hasPermission,
    isSiteOwner: isSiteOwner,
    kinds: copyOfKinds()
};

/*
This file is part of TrackMaster
src/spdev/parts/lists.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: The lists and columns part of spdev.js, the shared SharePoint library. It reads the
         lists of a site and the columns of a list, creates each one under its internal name and
         then gives it its display name, changes their settings, sets the level that the members
         of the site have on a list, and moves a list to the recycle bin.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, after parts/permissions.js, so it can
       use the functions of the parts before it.
       Every list and column has two names. SharePoint builds the internal name from the first
       name it gets, and writes a space or a symbol as a code. So each one is created under its
       internal name, such as FollowUpNote, and gets its display name in a second step.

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

// SharePoint's numbers for a list and for a document library.
var LIST_TEMPLATE = 100;
var LIBRARY_TEMPLATE = 101;
// The internal names that the library accepts: letters and digits, starting with a letter.
var LIST_INTERNAL_NAME = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
var COLUMN_INTERNAL_NAME = /^[A-Za-z][A-Za-z0-9]{0,31}$/;
// The ID of a list or a column, such as 00000000-0000-4000-8000-000000000001.
var GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// What the library reads about each list.
var LIST_QUERY = '$select=Id,Title,Description,ItemCount,BaseTemplate,Hidden,EnableAttachments,EnableVersioning,' +
    'MajorVersionLimit,RootFolder/ServerRelativeUrl&$expand=RootFolder';
var LISTS_PAGE_SIZE = 5000;
// Options for a new column: use the name in the XML as the internal name, and add the column to
// the default view. SharePoint takes their sum.
var COLUMN_KEEP_NAME = 8;
var COLUMN_ADD_TO_VIEW = 16;
// The types of column that the library can create.
var COLUMN_TYPES = ['Text', 'Note', 'Choice', 'MultiChoice', 'Number', 'Currency', 'DateTime', 'Boolean', 'URL', 'User',
    'Lookup', 'LookupMulti', 'Calculated'];
// SharePoint's numbers for what a calculated column gives, and for a calculated column itself.
var CALCULATED_RESULTS = { Text: 2, DateTime: 4, Boolean: 8, Number: 9, Currency: 10 };
var CALCULATED_KIND = 17;
// What happens to a row when the row that it points to is deleted: nothing, it is deleted too, or
// SharePoint refuses. The place of each word is SharePoint's number for it.
var DELETE_RULES = ['None', 'Cascade', 'Restrict'];
// The language that a currency column is written in: United States English, for the dollar sign.
var CURRENCY_LANGUAGE = 1033;
// SharePoint writes "no limit" of a number column as the largest number there is.
var NO_LIMIT = 1e300;
// SharePoint names this as the source of its own columns. A column that was added to the list
// has the ID of the list there.
var OWN_COLUMN_SOURCE = /SourceID="http:\/\/schemas\.microsoft\.com\/sharepoint\/v3[^"]*"/i;
// Columns that SharePoint's own services add to a list later, with the list as their source. A name
// that starts with a code, such as _x0032_026 for 2026, is one that a person typed.
var SERVICE_COLUMN = /^(_(?!x[0-9a-f]{4}_)|MediaService|MediaLength)/i;
// SharePoint's settings of a list for each name that change takes.
var LIST_SETTINGS = {
    display: 'Title', description: 'Description', attachments: 'EnableAttachments', versions: 'EnableVersioning',
    versionLimit: 'MajorVersionLimit', commentsOff: 'DisableCommenting'
};
// SharePoint's settings of a column for each name that changeColumn takes.
var COLUMN_SETTINGS = {
    display: 'Title', description: 'Description', required: 'Required', indexed: 'Indexed', unique: 'EnforceUniqueValues',
    def: 'DefaultValue', defFormula: 'DefaultFormula'
};
// SharePoint's numbers for "everyone can change every row" and "each person can change only
// the rows they added".
var ALL_ROWS = 1;
var OWN_ROWS_ONLY = 2;
// SharePoint's numbers for its permission levels. A site can have levels of its own, whose
// number is 0. Limited Access, number 1, is given by SharePoint itself to a group that can open
// one row or one file, and says nothing about the list.
var LEVEL_NAMES = { 2: 'Read', 3: 'Contribute', 4: 'Design', 5: 'Full Control', 6: 'Edit' };
var LIMITED_ACCESS = 1;
// The levels that setMemberLevel can give.
var MEMBER_LEVELS = { Read: 2, Contribute: 3, Edit: 6 };

// ### Small Functions of This Part ###

// Returns a value as text for XML. A character that XML cannot hold stops the request.
function xmlText(value) {
    var text = String(value);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(text)) {
        throw notSent('the definition of a column has a character that cannot be put into it.');
    }
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

// Returns an ID without braces and in small letters, or stops when it is not one.
function guidOf(value) {
    var id = typeof value === 'string' ? value.replace(/[{}]/g, '').toLowerCase() : '';
    if (!GUID.test(id)) { throw notSent('it needs the ID of a list or a column, and it got something else.'); }
    return id;
}

function pathOfList(id) { return '/_api/web/lists(guid\'' + guidOf(id) + '\')'; }

function pathOfColumn(listId, columnId) { return pathOfList(listId) + '/fields(guid\'' + guidOf(columnId) + '\')'; }

// The error for a new list or column that SharePoint gave another name than the one asked for.
function wrongName(message) { return problem('wrong-name', 200, message); }

function notTheList() {
    return problem('not-data', 200, 'SharePoint did not say what a list is or where it is. Reload this page, then try again. ' +
        'If this message shows again, contact your administrator.');
}

// Sends one request of this part for a site, with the caller's time limit.
function ask(options, path, more) {
    var sent = { site: siteOf(options), path: path, timeoutSeconds: options.timeoutSeconds };
    Object.keys(more || {}).forEach(function (key) { sent[key] = more[key]; });
    return request(sent);
}

// Changes a list or a column. Neither has a version that another person's change could be
// compared with, so the change says that it replaces the settings it names.
function merge(options, path, type, values) {
    var body = { __metadata: { type: type } };
    Object.keys(values).forEach(function (key) { body[key] = values[key]; });
    return ask(options, path, { method: 'MERGE', overwrite: true, body: body });
}

// ### Reading Lists and Columns ###

// Returns what the library gives for one list, or stops when the answer has no ID or no address.
function listFrom(siteAddress, data) {
    var folder = data && data.RootFolder && data.RootFolder.ServerRelativeUrl;
    var id = data && typeof data.Id === 'string' ? data.Id.toLowerCase() : '';
    if (!GUID.test(id) || typeof folder !== 'string' || !folder) { throw notTheList(); }
    var sitePath = pathOf(siteAddress);
    // The address is the one after the site address. SharePoint ignores its letter case.
    var isInside = folder.toLowerCase().indexOf(sitePath.toLowerCase() + '/') === 0;
    var template = Number(data.BaseTemplate) || 0;
    return {
        id: id,
        address: isInside ? folder.slice(sitePath.length) : folder,
        display: typeof data.Title === 'string' ? data.Title : '',
        description: typeof data.Description === 'string' ? data.Description : '',
        rowCount: Number(data.ItemCount) || 0,
        template: template,
        isLibrary: template === LIBRARY_TEMPLATE,
        isHidden: data.Hidden === true,
        attachments: data.EnableAttachments === true,
        versions: data.EnableVersioning === true,
        versionLimit: typeof data.MajorVersionLimit === 'number' ? data.MajorVersionLimit : null,
        commentsOff: null
    };
}

/**
 * Reads every list and library of a site, hidden ones too.
 * @param {Object} [options]
 * @param {boolean} [options.withComments] True to read also whether comments are turned off on
 *     each list, with one more request. Microsoft Learn does not document that setting.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<Array<{id: string, address: string, display: string, description: string, rowCount: number, template: number, isLibrary: boolean, isHidden: boolean, attachments: boolean, versions: boolean, versionLimit: (number|null), commentsOff: (boolean|null)}>>}
 *     Each list: its ID; its address after the site address, such as /Lists/Members; its display
 *     name and description; how many rows it has, and for a library how many files and folders;
 *     SharePoint's number for its kind; whether it is a document library; whether SharePoint hides
 *     it; whether its rows can have attached files; whether SharePoint keeps earlier versions of
 *     its rows; how many it keeps, or null when SharePoint does not say; and whether comments are
 *     off. commentsOff is null when it was not asked for, and
 *     when SharePoint does not know the setting.
 * @throws {Error} As send does. Also of the kind not-data, when a list has no ID or no address
 *     in the answer, so that an answer in an unknown form never looks like a site with fewer lists.
 */
async function readLists(options) {
    var opts = options || {};
    var siteAddress = siteOf(opts);
    var rows = await readAll({ site: siteAddress, path: '/_api/web/lists?' + LIST_QUERY + '&$top=' + LISTS_PAGE_SIZE, timeoutSeconds: opts.timeoutSeconds });
    var lists = rows.map(function (row) { return listFrom(siteAddress, row); });
    if (opts.withComments !== true) { return lists; }
    var settings;
    try {
        settings = await readAll({ site: siteAddress, path: '/_api/web/lists?$select=Id,DisableCommenting&$top=' + LISTS_PAGE_SIZE, timeoutSeconds: opts.timeoutSeconds });
    } catch (error) {
        // SharePoint answers HTTP 400 for a setting that it does not know.
        if (error && error.kind === 'failed' && error.status === 400) { return lists; }
        throw error;
    }
    settings.forEach(function (row) {
        lists.forEach(function (list) {
            if (row && String(row.Id).toLowerCase() === list.id && typeof row.DisableCommenting === 'boolean') { list.commentsOff = row.DisableCommenting; }
        });
    });
    return lists;
}

// Returns a limit of a number column, or null when the column has none.
function limitOf(value) {
    return typeof value === 'number' && Math.abs(value) < NO_LIMIT ? value : null;
}

// Returns what the library gives for one column, or stops when the answer is not a column.
function columnFrom(data) {
    var id = data && typeof data.Id === 'string' ? data.Id.toLowerCase() : '';
    if (!GUID.test(id) || typeof data.InternalName !== 'string' || !data.InternalName) {
        throw problem('not-data', 200, 'SharePoint did not say what the columns of a list are. Reload this page, then try again. ' +
            'If this message shows again, contact your administrator.');
    }
    var textOf = function (value) { return typeof value === 'string' ? value : ''; };
    var yesNoOf = function (value) { return typeof value === 'boolean' ? value : null; };
    var result = Object.keys(CALCULATED_RESULTS).filter(function (name) { return CALCULATED_RESULTS[name] === data.OutputType; })[0];
    return {
        id: id,
        name: data.InternalName,
        display: textOf(data.Title),
        type: textOf(data.TypeAsString),
        description: textOf(data.Description),
        required: data.Required === true,
        indexed: data.Indexed === true,
        unique: data.EnforceUniqueValues === true,
        choices: Array.isArray(data.Choices) ? data.Choices.slice() : null,
        lookupId: typeof data.LookupList === 'string' && data.LookupList ? data.LookupList.replace(/[{}]/g, '').toLowerCase() : null,
        maxLength: typeof data.MaxLength === 'number' ? data.MaxLength : null,
        min: limitOf(data.MinimumValue),
        max: limitOf(data.MaximumValue),
        def: textOf(data.DefaultValue),
        defFormula: textOf(data.DefaultFormula),
        validation: textOf(data.ValidationFormula),
        onDelete: DELETE_RULES[data.RelationshipDeleteBehavior] || null,
        fillIn: yesNoOf(data.FillInChoice),
        rich: yesNoOf(data.RichText),
        // Other kinds of column have a number of this name too, with another meaning.
        dateTime: data.TypeAsString === 'DateTime' && typeof data.DisplayFormat === 'number' ? data.DisplayFormat === 1 : null,
        result: result || null,
        isHidden: data.Hidden === true,
        isSharePointOwn: data.FromBaseType === true || OWN_COLUMN_SOURCE.test(textOf(data.SchemaXml)) || SERVICE_COLUMN.test(data.InternalName)
    };
}

/**
 * Reads every column of a list, SharePoint's own columns too.
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<Array<{id: string, name: string, display: string, type: string, description: string, required: boolean, indexed: boolean, unique: boolean, choices: (Array<string>|null), lookupId: (string|null), maxLength: (number|null), min: (number|null), max: (number|null), def: string, defFormula: string, validation: string, onDelete: (string|null), fillIn: (boolean|null), rich: (boolean|null), dateTime: (boolean|null), result: (string|null), isHidden: boolean, isSharePointOwn: boolean}>>}
 *     Each column: its ID; its internal name and its display name; SharePoint's name for its
 *     type, such as Text or LookupMulti; its description; whether it is required, has an index,
 *     and has unique values; the options of a choice column; the ID of the list that a lookup
 *     points to; the most characters of a line of text; the limits of a number; its default value
 *     or the formula that gives it; its validation formula; the delete rule of a lookup, which is
 *     None, Cascade, or Restrict as createColumn explains; whether a person can type an option that
 *     a choice column does not have; whether a Note column has formatted text; whether a date has a
 *     time; what a calculated column gives; whether SharePoint hides it; and whether it is one of
 *     SharePoint's own columns and not one that somebody added. A setting that the type of the
 *     column does not have is null.
 * @throws {Error} As send does. Also of the kind not-data, when the answer has no list of
 *     columns, or a column with no internal name.
 */
async function readColumns(options) {
    var opts = options || {};
    var answer = await ask(opts, pathOfList(opts.id) + '/fields');
    // SharePoint gives the columns in one answer. A link to more of them would mean that some
    // are missing here.
    if (!answer || !Array.isArray(answer.value) || answer['odata.nextLink']) { throw columnsNotRead(); }
    return answer.value.map(columnFrom);
}

function columnsNotRead() {
    return problem('not-data', 200, 'SharePoint answered without all the columns of a list. Reload this page, then try again. ' +
        'If this message shows again, contact your administrator.');
}

// ### Creating and Changing a List ###

/**
 * Creates a list or a document library under its internal name, checks the address that
 * SharePoint gave it, and then gives it its display name. The person needs permission to manage
 * lists on the site (the ManageLists permission).
 * @param {Object} options
 * @param {string} options.name The internal name, which becomes the last part of the address:
 *     letters and digits, starting with a letter, such as MemberEvents.
 * @param {string} [options.display] The display name, such as "Member Events". With none, the
 *     list keeps its internal name as its display name.
 * @param {string} [options.description] The description of the list.
 * @param {boolean} [options.isLibrary] True for a document library, whose address has no /Lists/.
 * @param {Array<Object>} [options.lists] The lists of the site, when the caller has just read
 *     them with read. Without them, this function reads them first.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<Object>} The new list, in the form that read gives.
 * @throws {Error} As send does. Of the kind not-sent, when the internal name is not in that form
 *     or the site already has a list at the address; nothing is created then. Of the kind
 *     wrong-name, when SharePoint created the list at another address; the message says what to
 *     delete, and the list keeps its internal name as its display name.
 */
async function createList(options) {
    var opts = options || {};
    if (typeof opts.name !== 'string' || !LIST_INTERNAL_NAME.test(opts.name)) {
        throw notSent('the internal name of a list must have letters and digits only, start with a letter, and have at most 64 characters, such as MemberEvents.');
    }
    var siteAddress = siteOf(opts);
    var wanted = (opts.isLibrary === true ? '/' : '/Lists/') + opts.name;
    var lists = Array.isArray(opts.lists) ? opts.lists : await readLists({ site: siteAddress, timeoutSeconds: opts.timeoutSeconds });
    var taken = lists.filter(function (list) { return String(list.address).toLowerCase() === wanted.toLowerCase(); })[0];
    if (taken) { throw problem('not-sent', 0, 'Nothing was created, because this site already has a list at ' + taken.address + '.'); }

    var created = await ask(opts, '/_api/web/lists', {
        method: 'POST',
        body: {
            __metadata: { type: 'SP.List' }, BaseTemplate: opts.isLibrary === true ? LIBRARY_TEMPLATE : LIST_TEMPLATE,
            Title: opts.name, Description: opts.description === undefined ? '' : String(opts.description)
        }
    });
    var id = created && typeof created.Id === 'string' ? created.Id.toLowerCase() : '';
    if (!GUID.test(id)) { throw notTheList(); }

    // SharePoint builds the address from the first title. Read it back, because SharePoint
    // reports no error when it had to use another address.
    var list = listFrom(siteAddress, await ask(opts, pathOfList(id) + '?' + LIST_QUERY));
    if (list.address.toLowerCase() !== wanted.toLowerCase()) {
        throw wrongName('SharePoint created the list at ' + list.address + ' instead of ' + wanted + '. A deleted list of that address ' +
            'may still be in a recycle bin. Delete the new list. Then delete the earlier list from the site\'s recycle bin and from the ' +
            'second-stage recycle bin, and try again. Leave everything else in both recycle bins.');
    }
    if (typeof opts.display === 'string' && opts.display && opts.display !== opts.name) {
        await merge(opts, pathOfList(id), 'SP.List', { Title: opts.display });
        list.display = opts.display;
    }
    return list;
}

// Returns the SharePoint settings for the changes that a caller named. Stops for a name that is
// not in the table, so that a misspelled one never looks like a change that was made.
function settingsFor(changes, table, others) {
    var names = changes && typeof changes === 'object' ? Object.keys(changes) : [];
    if (names.length === 0) { throw notSent('a change needs at least one setting.'); }
    var values = {};
    names.forEach(function (name) {
        if (Object.prototype.hasOwnProperty.call(table, name)) {
            values[table[name]] = changes[name];
        } else if (others.indexOf(name) === -1) {
            throw notSent('it was asked to change a setting that it does not know.');
        }
    });
    return values;
}

/**
 * Changes settings of a list. It changes only the ones that are named. The person needs
 * permission to manage lists (the ManageLists permission). Turning attached files off removes
 * the files that rows already have.
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {Object} options.changes The new values: display (the display name), description,
 *     attachments (whether rows can have attached files), versions (whether SharePoint keeps
 *     earlier versions of a row), versionLimit (how many it keeps), commentsOff, and onlyOwnRows
 *     (true so that each person can change only the rows they added).
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<undefined>} Resolves when SharePoint accepted the change. Read the list
 *     again to see that the change is there.
 * @throws {Error} As send does. Of the kind not-sent for a setting that is not in that list.
 */
async function changeList(options) {
    var opts = options || {};
    var values = settingsFor(opts.changes, LIST_SETTINGS, ['onlyOwnRows']);
    if (opts.changes.onlyOwnRows !== undefined) { values.WriteSecurity = opts.changes.onlyOwnRows === true ? OWN_ROWS_ONLY : ALL_ROWS; }
    await merge(opts, pathOfList(opts.id), 'SP.List', values);
}

/**
 * Moves a list and everything in it to the site's recycle bin, where a site owner can restore
 * it. The person needs permission to manage lists (the ManageLists permission).
 * @param {Object} options id, the ID of the list, and site and timeoutSeconds as for read.
 * @returns {Promise<undefined>} Resolves when the list is in the recycle bin.
 * @throws {Error} As send does. Of the kind failed, when a lookup with a delete rule connects the
 *     list to another one. SharePoint then refuses both lists. Take the rule away first, with
 *     changeColumn and the change onDelete: 'None'.
 */
async function recycleList(options) {
    var opts = options || {};
    await ask(opts, pathOfList(opts.id) + '/recycle()', { method: 'POST' });
}

/**
 * Moves a list to the site's recycle bin only when it has no rows. It asks SharePoint for the
 * number of rows right before the move, so a row that somebody added after the caller read the
 * list keeps the list where it is. A row added between the two requests is not seen, and the
 * list can then be restored from the recycle bin.
 * @param {Object} options id, the ID of the list, and site and timeoutSeconds as for read.
 * @returns {Promise<boolean>} True when the list went to the recycle bin, and false when it has rows.
 * @throws {Error} As recycle does. Of the kind not-data, when SharePoint does not say how many
 *     rows the list has; nothing is moved then.
 */
async function recycleEmptyList(options) {
    var opts = options || {};
    var answer = await ask(opts, pathOfList(opts.id) + '?$select=ItemCount');
    if (!answer || typeof answer.ItemCount !== 'number') { throw notTheList(); }
    if (answer.ItemCount > 0) { return false; }
    await recycleList(opts);
    return true;
}

// ### Creating and Changing a Column ###

// Returns the internal names that a formula has in braces, such as ['StartDate'] for {StartDate}.
function columnsInFormula(formula) {
    return (String(formula).match(/\{[A-Za-z_][A-Za-z0-9_]*\}/g) || []).map(function (name) { return name.slice(1, -1); });
}

// Writes a formula the way SharePoint reads it in the properties of a column: with the display
// names that the columns have now, in square brackets.
function withDisplayNames(formula, columns) {
    return String(formula).replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, function (whole, name) {
        if (name === 'ID') { return '[ID]'; }
        var found = (Array.isArray(columns) ? columns : []).filter(function (column) { return column.name === name; })[0];
        if (!found) { throw notSent('a formula names the column ' + name + ', which is not on the list.'); }
        return '[' + found.display + ']';
    });
}

// Writes a formula the way the XML of a column holds it: with internal names.
function withInternalNames(formula) {
    return String(formula).replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, '$1');
}

// True for a column that has an index: one that asks for it, one with unique values, and a
// lookup that protects rows. SharePoint needs an index for the last two.
function needsIndex(column) {
    return column.indexed === true || column.unique === true || !!column.onDelete;
}

// Stops when a definition cannot become a column.
function checkDefinition(column, lookupId) {
    if (!column || typeof column !== 'object' || COLUMN_TYPES.indexOf(column.type) === -1) {
        throw notSent('a column needs a type that the library can create, such as Text or Choice.');
    }
    if (typeof column.name !== 'string' || !COLUMN_INTERNAL_NAME.test(column.name)) {
        throw notSent('the internal name of a column must have letters and digits only, start with a letter, and have at most 32 characters, such as FollowUpNote.');
    }
    if (typeof column.display !== 'string' || !column.display.trim()) { throw notSent('a column needs a display name.'); }
    if ((column.type === 'Choice' || column.type === 'MultiChoice') && (!Array.isArray(column.choices) || column.choices.length === 0)) {
        throw notSent('a choice column needs its options.');
    }
    if (column.type === 'Lookup' || column.type === 'LookupMulti') { guidOf(lookupId); }
    if (column.type === 'Calculated' && (!CALCULATED_RESULTS[column.result] || typeof column.formula !== 'string')) {
        throw notSent('a calculated column needs a formula, and what it gives: Text, DateTime, Boolean, Number, or Currency.');
    }
}

// Builds the XML of a column. All three of its names are the internal name, so that SharePoint
// has nothing to write as a code.
function columnXml(column, lookupId) {
    var attributes = [];
    var inner = '';
    function add(name, value) { attributes.push(name + '="' + xmlText(value) + '"'); }
    function yesNo(value) { return value === true ? 'TRUE' : 'FALSE'; }
    add('Type', column.type);
    add('Name', column.name);
    add('StaticName', column.name);
    add('DisplayName', column.name);
    add('Required', yesNo(column.required));
    if (column.desc) { add('Description', column.desc); }
    if (needsIndex(column)) { add('Indexed', 'TRUE'); }
    if (column.unique === true) { add('EnforceUniqueValues', 'TRUE'); }

    if (column.type === 'Text' && column.maxLength) { add('MaxLength', column.maxLength); }
    if (column.type === 'Note') {
        add('NumLines', column.lines || 6);
        add('RichText', yesNo(column.rich));
        if (column.rich === true) { add('RichTextMode', 'FullHtml'); add('IsolateStyles', 'TRUE'); }
    }
    if (column.type === 'Choice') { add('Format', column.radio === true ? 'RadioButtons' : 'Dropdown'); }
    if (column.type === 'Choice' || column.type === 'MultiChoice') {
        add('FillInChoice', yesNo(column.type === 'Choice' && column.fillIn));
        inner += '<CHOICES>' + column.choices.map(function (choice) { return '<CHOICE>' + xmlText(choice) + '</CHOICE>'; }).join('') + '</CHOICES>';
    }
    if (column.type === 'Currency') { add('LCID', CURRENCY_LANGUAGE); add('Decimals', 2); }
    if (column.type === 'Number' && column.decimals !== undefined) { add('Decimals', column.decimals); }
    if (column.type === 'Number' || column.type === 'Currency') {
        if (column.min !== undefined) { add('Min', column.min); }
        if (column.max !== undefined) { add('Max', column.max); }
    }
    if (column.type === 'DateTime') { add('Format', column.dateTime === true ? 'DateTime' : 'DateOnly'); add('FriendlyDisplayFormat', 'Disabled'); }
    if (column.type === 'URL') { add('Format', 'Hyperlink'); }
    if (column.type === 'User') {
        add('List', 'UserInfo'); add('ShowField', 'NameWithPictureAndDetails'); add('UserSelectionMode', 'PeopleOnly'); add('UserSelectionScope', 0);
    }
    if (column.type === 'Lookup' || column.type === 'LookupMulti') {
        add('List', '{' + guidOf(lookupId) + '}');
        add('ShowField', 'Title');
        if (column.type === 'LookupMulti') { add('Mult', 'TRUE'); }
        if (column.type === 'Lookup' && column.onDelete) { add('RelationshipDeleteBehavior', column.onDelete); }
    }
    if (column.type === 'Calculated') {
        add('ResultType', column.result); add('ReadOnly', 'TRUE'); add('Format', 'DateOnly'); add('LCID', CURRENCY_LANGUAGE);
        if (column.result === 'Currency') { add('Decimals', 2); }
        inner += '<Formula>' + xmlText(withInternalNames(column.formula)) + '</Formula><FieldRefs>' +
            columnsInFormula(column.formula).filter(function (name, index, all) { return all.indexOf(name) === index; })
                .map(function (name) { return '<FieldRef Name="' + xmlText(name) + '"/>'; }).join('') + '</FieldRefs>';
    }
    if (column.def !== undefined) { inner += '<Default>' + xmlText(column.def) + '</Default>'; }
    if (column.defFormula) { inner += '<DefaultFormula>' + xmlText(column.defFormula) + '</DefaultFormula>'; }
    return '<Field ' + attributes.join(' ') + (inner ? '>' + inner + '</Field>' : ' />');
}

// Creates a column from its XML and gives what SharePoint answered.
function createFromXml(options, column, xml) {
    return ask(options, pathOfList(options.id) + '/fields/createfieldasxml', {
        method: 'POST',
        body: { parameters: { SchemaXml: xml, Options: COLUMN_KEEP_NAME + (options.inDefaultView === true ? COLUMN_ADD_TO_VIEW : 0) } }
    });
}

// Creates a calculated column. SharePoint can refuse a formula in one form and accept it in the
// other, so a refusal is followed by a second way. Any other failure is not, because SharePoint
// may have created the column.
async function createCalculated(options, column) {
    var formula = withDisplayNames(column.formula, options.columns);
    var body = { __metadata: { type: 'SP.FieldCalculated' }, FieldTypeKind: CALCULATED_KIND, Title: column.name, Formula: formula, OutputType: CALCULATED_RESULTS[column.result] };
    if (column.result === 'DateTime') { body.DateFormat = 0; }
    try {
        return { data: await ask(options, pathOfList(options.id) + '/fields', { method: 'POST', body: body }), secondWay: false };
    } catch (error) {
        if (!error || error.kind !== 'failed') { throw error; }
        return { data: await createFromXml(options, column, columnXml(column)), secondWay: true };
    }
}

/**
 * Creates a column under its internal name, compares the name that SharePoint gave it, and then
 * gives it its display name. The person needs permission to manage the list (the ManageLists
 * permission).
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {Object} options.column The definition of the column.
 * @param {string} options.column.type Text, Note, Choice, MultiChoice, Number, Currency, DateTime,
 *     Boolean, URL, User, Lookup, LookupMulti, or Calculated.
 * @param {string} options.column.name The internal name: letters and digits, starting with a
 *     letter, and at most 32 characters, such as FollowUpNote.
 * @param {string} options.column.display The display name, such as "Follow Up Note".
 * @param {boolean} [options.column.required] True when a row needs a value.
 * @param {boolean} [options.column.indexed] True for an index.
 * @param {boolean} [options.column.unique] True when no two rows can have the same value. The
 *     column then gets an index too.
 * @param {string} [options.column.desc] The description.
 * @param {string} [options.column.def] The default value, as text. For a Yes/No column, 1 or 0.
 * @param {string} [options.column.defFormula] A formula that gives the default value.
 * @param {Array<string>} [options.column.choices] The options of a choice column.
 * @param {boolean} [options.column.fillIn] True when a person can type another option.
 * @param {boolean} [options.column.radio] True for option buttons in place of a menu.
 * @param {number} [options.column.maxLength] The most characters of a line of text.
 * @param {boolean} [options.column.rich] True for formatted text in a Note column.
 * @param {number} [options.column.lines] How many lines a Note column shows.
 * @param {number} [options.column.decimals] How many decimals a number shows.
 * @param {number} [options.column.min] The smallest number.
 * @param {number} [options.column.max] The largest number.
 * @param {boolean} [options.column.dateTime] True for a date with a time.
 * @param {string} [options.column.onDelete] For a Lookup column: Restrict, to protect a row that
 *     another row points to, or Cascade, to delete both.
 * @param {string} [options.column.result] What a calculated column gives: Text, DateTime,
 *     Boolean, Number, or Currency.
 * @param {string} [options.column.formula] The formula of a calculated column. It names another
 *     column by its internal name in braces, such as {StartDate}.
 * @param {{formula: string, message: string}} [options.column.validation] A rule for the value,
 *     and what a person reads when the value breaks it. Its formula may name this column only.
 * @param {string} [options.lookupId] For a lookup column, the ID of the list it points to.
 * @param {Array<Object>} [options.columns] For a calculated column, the columns of the list, as
 *     columns gives them, because SharePoint reads a formula with their display names.
 * @param {boolean} [options.inDefaultView] True to show the column in the default view of the list.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<{column: Object, secondWay: boolean}>} The new column, in the form that
 *     columns gives, and whether SharePoint refused the first way of creating a calculated
 *     column. The formula is then worth a look in the list settings.
 * @throws {Error} As send does. Of the kind not-sent, when the definition cannot become a
 *     column; nothing is created then. Of the kind wrong-name, when SharePoint gave the column
 *     another internal name; the message says what to delete. When SharePoint created the column and
 *     then refused its display name or its rule, the error has createdColumn: the new column with
 *     the names it has now.
 */
async function createColumn(options) {
    var opts = options || {};
    var column = opts.column;
    var path = pathOfList(opts.id);
    checkDefinition(column, opts.lookupId);
    var made = column.type === 'Calculated' ?
        await createCalculated(opts, column) :
        { data: await createFromXml(opts, column, columnXml(column, opts.lookupId)), secondWay: false };
    var created = columnFrom(made.data);
    if (created.name !== column.name) {
        throw wrongName('SharePoint named the column ' + created.name + ' instead of ' + column.name +
            '. Delete that column in the list settings, then try again.');
    }

    // Only the display name changes here. The internal name stays. A calculated column that was
    // created from its properties also gets its description now.
    var changes = {};
    if (column.display !== column.name) { changes.Title = column.display; }
    if (column.type === 'Calculated' && column.desc) { changes.Description = column.desc; }
    if (column.type === 'Calculated' && column.result === 'Currency') { changes.CurrencyLocaleId = CURRENCY_LANGUAGE; }
    var columnPath = path + '/fields(guid\'' + created.id + '\')';
    created.type = column.type;
    try {
        if (Object.keys(changes).length > 0) {
            await merge(opts, columnPath, column.type === 'Calculated' ? 'SP.FieldCalculated' : 'SP.Field', changes);
        }
        created.display = column.display;
        if (column.desc) { created.description = column.desc; }
        if (column.validation) { await addValidation(opts, columnPath, created, column.validation); }
    } catch (error) {
        error.createdColumn = created;
        throw error;
    }
    return { column: created, secondWay: made.secondWay };
}

// Gives a column its validation rule. SharePoint reads the formula with the display name that
// the column has now, so this comes after every change of the name.
async function addValidation(options, columnPath, column, validation) {
    var formula = withDisplayNames(validation.formula, [column]);
    await merge(options, columnPath, 'SP.Field', { ValidationFormula: formula, ValidationMessage: String(validation.message || '') });
    column.validation = formula;
}

/**
 * Changes settings of a column. It changes only the ones that are named. The internal name and
 * the type of a column never change. The person needs permission to manage the list (the
 * ManageLists permission).
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {Object} options.column The column, as columns gives it.
 * @param {Object} options.changes The new values: display, description, required, indexed, unique
 *     (which also gives the column an index), choices, def, defFormula, validation, and onDelete
 *     (which also gives the column an index), each in the form that createColumn takes. None
 *     takes the delete rule away.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<undefined>} Resolves when SharePoint accepted the change. Read the columns
 *     again to see that the change is there.
 * @throws {Error} As send does. Of the kind not-sent for a setting that is not in that list, for
 *     options of a column that is not a choice column, or for a delete rule of a column that is
 *     not a Lookup column.
 */
async function changeColumn(options) {
    var opts = options || {};
    var column = opts.column || {};
    var changes = opts.changes;
    var values = settingsFor(changes, COLUMN_SETTINGS, ['choices', 'validation', 'onDelete']);
    var path = pathOfColumn(opts.id, column.id);
    var type = 'SP.Field';
    if (changes.unique === true) { values.Indexed = true; }
    if (changes.onDelete !== undefined) {
        if (column.type !== 'Lookup' || DELETE_RULES.indexOf(changes.onDelete) === -1) {
            throw notSent('only a lookup column with one value has a delete rule, and it must be None, Cascade, or Restrict.');
        }
        if (changes.onDelete !== 'None' && column.indexed !== true) { values.Indexed = true; }
    }
    if (changes.choices !== undefined) {
        if ((column.type !== 'Choice' && column.type !== 'MultiChoice') || !Array.isArray(changes.choices) || changes.choices.length === 0) {
            throw notSent('only a choice column has options, and it needs at least one.');
        }
        // SharePoint knows the options only on the type of the column itself.
        type = column.type === 'Choice' ? 'SP.FieldChoice' : 'SP.FieldMultiChoice';
        values.Choices = { __metadata: { type: 'Collection(Edm.String)' }, results: changes.choices.map(String) };
    }
    if (Object.keys(values).length > 0) { await merge(opts, path, type, values); }
    // The delete rule comes after the index that it needs, and only the type of a lookup knows it.
    if (changes.onDelete !== undefined) { await merge(opts, path, 'SP.FieldLookup', { RelationshipDeleteBehavior: DELETE_RULES.indexOf(changes.onDelete) }); }
    if (changes.validation) {
        await addValidation(opts, path, { name: column.name, display: changes.display === undefined ? column.display : changes.display }, changes.validation);
    }
}

// ### Who Can Change a List ###

// Reads the ID of the site's members group, or null when the site has none.
async function membersGroupId(options) {
    try {
        var group = await ask(options, '/_api/web/associatedmembergroup?$select=Id');
        return group && typeof group.Id === 'number' ? group.Id : null;
    } catch (error) {
        if (error && error.kind === 'not-found') { return null; }
        throw error;
    }
}

// Reads the levels that a group has on the site or on a list, by name.
async function levelsOf(options, path, groupId) {
    var rows = await readAll({ site: siteOf(options), path: path + '/roleassignments?$expand=RoleDefinitionBindings&$top=' + LISTS_PAGE_SIZE, timeoutSeconds: options.timeoutSeconds });
    var levels = [];
    rows.forEach(function (row) {
        if (!row || typeof row.PrincipalId !== 'number' || !Array.isArray(row.RoleDefinitionBindings)) {
            throw problem('not-data', 200, 'SharePoint did not say who can open a list. Reload this page, then try again. ' +
                'If this message shows again, contact your administrator.');
        }
        if (row.PrincipalId !== groupId) { return; }
        row.RoleDefinitionBindings.forEach(function (level) {
            if (level.RoleTypeKind === LIMITED_ACCESS) { return; }
            levels.push(LEVEL_NAMES[level.RoleTypeKind] || String(level.Name || 'another level'));
        });
    });
    return levels;
}

/**
 * Reads who can change the rows of a list: whether the list has permissions of its own, whether
 * each person can change only their own rows, and the level of the site's members.
 * @param {Object} options id, the ID of the list, and site and timeoutSeconds as for read.
 * @returns {Promise<{hasOwnPermissions: boolean, onlyOwnRows: boolean, hasMembersGroup: boolean, memberLevels: Array<string>, siteMemberLevels: Array<string>}>}
 *     memberLevels has the names of the levels that the site's members group has on the list, such
 *     as Read, Contribute, or Edit, and siteMemberLevels the ones it has on the site. Both leave
 *     out Limited Access, which SharePoint gives by itself. Both are empty when the site has no
 *     members group.
 * @throws {Error} As send does. Of the kind not-data, when the answer does not say who has which level.
 */
async function readAccess(options) {
    var opts = options || {};
    var path = pathOfList(opts.id);
    var state = await ask(opts, path + '?$select=HasUniqueRoleAssignments,WriteSecurity');
    if (!state || typeof state.HasUniqueRoleAssignments !== 'boolean') { throw notTheList(); }
    var groupId = await membersGroupId(opts);
    var siteLevels = groupId === null ? [] : await levelsOf(opts, '/_api/web', groupId);
    var levels = siteLevels.slice();
    if (groupId !== null && state.HasUniqueRoleAssignments) { levels = await levelsOf(opts, path, groupId); }
    return {
        hasOwnPermissions: state.HasUniqueRoleAssignments, onlyOwnRows: state.WriteSecurity === OWN_ROWS_ONLY,
        hasMembersGroup: groupId !== null, memberLevels: levels, siteMemberLevels: siteLevels
    };
}

/**
 * Gives the members of the site one level on a list, in place of the levels they have there. A
 * list that still has the site's permissions first gets a copy of them, so the owners and the
 * visitors keep theirs. A row that has permissions of its own keeps them. A call that stopped partway can be sent again. The person needs
 * permission to manage permissions (the ManagePermissions permission), which a site owner has.
 * @param {Object} options id, the ID of the list; level, which is Read, Contribute, or Edit; and
 *     site and timeoutSeconds as for read.
 * @returns {Promise<undefined>} Resolves when SharePoint accepted every step.
 * @throws {Error} As send does. Of the kind not-found, when the site has no members group;
 *     nothing is changed then.
 */
async function setMemberLevel(options) {
    var opts = options || {};
    var path = pathOfList(opts.id);
    if (!Object.prototype.hasOwnProperty.call(MEMBER_LEVELS, opts.level)) { throw notSent('the level must be Read, Contribute, or Edit.'); }
    var groupId = await membersGroupId(opts);
    if (groupId === null) {
        throw problem('not-found', 0, 'This site has no members group, so nobody\'s level was changed. Set the permissions of the list by hand.');
    }
    var level = await ask(opts, '/_api/web/roledefinitions/getbytype(' + MEMBER_LEVELS[opts.level] + ')?$select=Id');
    var levelId = idOf(level && level.Id);
    var state = await ask(opts, path + '?$select=HasUniqueRoleAssignments');
    if (!state || state.HasUniqueRoleAssignments !== true) {
        // clearSubscopes would also take away the permissions that somebody gave a single row.
        await ask(opts, path + '/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=false)', { method: 'POST' });
    }
    if ((await levelsOf(opts, path, groupId)).length > 0) {
        await ask(opts, path + '/roleassignments/getbyprincipalid(' + groupId + ')', { method: 'DELETE', overwrite: true });
    }
    await ask(opts, path + '/roleassignments/addroleassignment(principalid=' + groupId + ',roledefid=' + levelId + ')', { method: 'POST' });
}

SPDev.lists = {
    read: readLists,
    columns: readColumns,
    create: createList,
    change: changeList,
    recycle: recycleList,
    recycleEmpty: recycleEmptyList,
    createColumn: createColumn,
    changeColumn: changeColumn,
    access: readAccess,
    setMemberLevel: setMemberLevel
};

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

window.SPDev = SPDev;

})();
