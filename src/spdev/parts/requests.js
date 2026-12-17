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
