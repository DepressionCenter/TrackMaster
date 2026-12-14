<!--
This file is part of TrackMaster
skills/sharepoint-development/references/requests.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: One request function and one site address function for browser scripts that call SharePoint Online.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: requests in code

This page is part of the [SharePoint development skill](../SKILL.md). It has the
code for the rules under "Site address and the signed-in person" and "Requests"
there. Read those rules first. The labels (Constraint, Default, Observation, Not
tested) mean the same here.

In a project that has the shared library `spdev.js`, call the library
and do not copy this code. Copy it only into a project that has no shared library,
and keep it in one place there.

Check this code on a test site before you depend on it.

### Settings and small functions

```js
// ### Configuration ###
var JSON_PLAIN = 'application/json;odata=nometadata';
var JSON_VERBOSE = 'application/json;odata=verbose';
var BUSY_TRIES = 5;                  // Times to send again after HTTP 429 or 503
var BUSY_WAIT_MIN_SECONDS = 2;
var BUSY_WAIT_DEFAULT_SECONDS = 10;  // Used when SharePoint sends no Retry-After
var DIGEST_DEFAULT_SECONDS = 1800;   // Used when SharePoint gives no time limit
var DIGEST_EARLY_SECONDS = 60;       // Get a new digest this long before the old one ends

// The browser gives the script's own address only while the file first runs.
var scriptAddress = document.currentScript ? document.currentScript.src : '';
var digests = {};                    // One request digest for each site address

function wait(seconds) {
    return new Promise(function (resolve) { setTimeout(resolve, seconds * 1000); });
}

// Returns value as quoted text for an address, such as 'O''Brien%20%26%20Sons'.
function quoted(value) {
    var text = String(value === null || value === undefined ? '' : value);
    return encodeURIComponent("'" + text.replace(/'/g, "''") + "'");
}

// Returns value as a whole number above 0, so that an ID cannot change an address.
function idOf(value) {
    var id = Number(value);
    if (!Number.isInteger(id) || id < 1) {
        throw new Error('The app expected the number of a row or a person and got something else.');
    }
    return id;
}

// Returns the path of a site address from the host name on, such as /sites/example-site.
function pathOf(address) {
    return decodeURIComponent(new URL(address).pathname).replace(/\/+$/, '');
}

// Replaces every word that has | or @ in it, the marks of a sign-in name or an email address.
function hideAccounts(text) {
    return String(text).replace(/\S*[|@]\S*/g, 'the account');
}

// Turns the text of an answer into an object. Returns null for empty text, and
// for text that is not JSON, such as an error page.
function parse(text) {
    if (!text) { return null; }
    try { return JSON.parse(text); } catch (notJson) { return null; }
}
```

### Address check

```js
// Stops a request whose address is not under the site's /_api/ on the page's host.
function checkAddress(site, url) {
    var allowed = new URL(site + '/_api/');
    var asked = new URL(url);
    // SharePoint ignores letter case in an address, so the comparison does too.
    var inside = asked.href.toLowerCase().indexOf(allowed.href.toLowerCase()) === 0;
    if (/\s/.test(url) || allowed.protocol !== 'https:' ||
            allowed.origin !== window.location.origin || !inside) {
        throw new Error('The app did not send a request, because its address is not on this site. ' +
            'Report this to the person who looks after the app.');
    }
}
```

`new URL` works out any `..` in the address first, so an address cannot leave
`/_api/` that way.

### Errors

```js
// Builds an Error from an answer that failed. The message names no account.
// The screen that shows it adds what the person can do next.
function errorFrom(status, text) {
    var data = parse(text);
    var problem = data && (data['odata.error'] || data.error);
    var said = problem && problem.message;
    if (said && typeof said === 'object') { said = said.value; }
    var error = new Error('SharePoint refused the request (HTTP ' + status + ')' +
        (said ? ': ' + hideAccounts(said) : '.'));
    error.status = status;
    error.code = problem && problem.code ? String(problem.code) : '';
    return error;
}
```

`error.status` lets the caller tell HTTP 412 (someone else saved first) from HTTP
403 (no permission) and HTTP 404 (not found). Each needs a different message for
the person.

### Request digest

```js
// Sends one request, and sends it again after a wait while SharePoint is busy.
async function fetchWhenNotBusy(url, init) {
    for (var tries = 0; ; tries += 1) {
        var answer = await fetch(url, init);
        var busy = answer.status === 429 || answer.status === 503;
        if (!busy || tries >= BUSY_TRIES) { return answer; }
        var seconds = Number(answer.headers.get('Retry-After')) || BUSY_WAIT_DEFAULT_SECONDS;
        await wait(Math.max(BUSY_WAIT_MIN_SECONDS, seconds));
    }
}

// Keeps the digest from a contextinfo answer until shortly before it ends.
function keepDigest(site, info) {
    if (!info || typeof info.FormDigestValue !== 'string' || !info.FormDigestValue) {
        throw new Error('SharePoint gave no request digest. Reload the page, then try again.');
    }
    var seconds = Number(info.FormDigestTimeoutSeconds) || DIGEST_DEFAULT_SECONDS;
    digests[site] = {
        value: info.FormDigestValue,
        until: Date.now() + (seconds - DIGEST_EARLY_SECONDS) * 1000
    };
    return info.FormDigestValue;
}

// Returns the request digest of a site. Asks SharePoint when it has none that is still good.
async function getDigest(site) {
    var kept = digests[site];
    if (kept && Date.now() < kept.until) { return kept.value; }
    var url = site + '/_api/contextinfo';
    checkAddress(site, url);
    var answer = await fetchWhenNotBusy(url, {
        method: 'POST', credentials: 'same-origin', headers: { 'Accept': JSON_PLAIN }
    });
    var text = await answer.text();
    if (!answer.ok) { throw errorFrom(answer.status, text); }
    return keepDigest(site, parse(text));
}
```

### The request function

`send` gives back the status, the row version, and the data. `request` gives back
only the data, which is what most callers need.

```js
// Sends one request to a full address on the site. See send for the options.
async function sendTo(site, url, options) {
    var opts = options || {};
    var method = String(opts.method || 'GET').toUpperCase();
    checkAddress(site, url);

    var headers = { 'Accept': opts.accept || JSON_PLAIN };
    var init = { method: method === 'GET' ? 'GET' : 'POST', credentials: 'same-origin', headers: headers };
    if (method === 'MERGE' || method === 'PUT' || method === 'DELETE') {
        headers['X-HTTP-Method'] = method;
        if (opts.version) {
            headers['If-Match'] = opts.version;
        } else if (opts.overwrite === true) {
            headers['If-Match'] = '*';   // Replaces the row, whatever another person saved
        } else {
            throw new Error('A change needs the version that was read, or overwrite: true.');
        }
    } else if (method === 'POST' && opts.version) {
        // A POST that changes one row sends its version too. recycle() ignores it, so compare
        // the version first, as the main page says.
        headers['If-Match'] = opts.version;
    }
    if (opts.body !== undefined) {
        init.body = JSON.stringify(opts.body);
        // A body that names a type is in the verbose form, and SharePoint must be told so.
        headers['Content-Type'] = init.body.indexOf('"__metadata"') === -1 ? JSON_PLAIN : JSON_VERBOSE;
    }

    var newDigestTried = false;
    for (;;) {
        if (init.method === 'POST') { headers['X-RequestDigest'] = await getDigest(site); }
        var answer = await fetchWhenNotBusy(url, init);
        var text = await answer.text();
        // The digest ran out early. Get a new one and send the request once more.
        if (answer.status === 403 && /security validation/i.test(text) && !newDigestTried) {
            newDigestTried = true;
            delete digests[site];
            continue;
        }
        if (!answer.ok) { throw errorFrom(answer.status, text); }
        var data = parse(text);
        if (text && data === null) {
            // A sign-in page arrives as HTML with HTTP 200.
            throw new Error('SharePoint answered with a page in place of data. ' +
                'Sign in to SharePoint again, then reload this page.');
        }
        return { status: answer.status, version: answer.headers.get('ETag'), data: data };
    }
}

/**
 * Sends one request to SharePoint as the signed-in person.
 * @param {string} site The site address, with no slash at the end.
 * @param {string} path The rest of the address. It starts with /_api/, and every value in it is already encoded.
 * @param {Object} [options]
 * @param {string} [options.method] GET (the default), POST, MERGE, PUT, or DELETE.
 * @param {Object} [options.body] The body, as an object.
 * @param {string} [options.version] The row version that was read, for MERGE, PUT, and DELETE,
 *     and for a POST that changes one row, such as .../items(5)/recycle().
 * @param {boolean} [options.overwrite] True to replace the row whatever its version is.
 * @param {string} [options.accept] Another Accept header, for the few calls that need one.
 * @returns {Promise<{status: number, version: (string|null), data: (Object|null)}>}
 * @throws {Error} With status and code, when SharePoint refuses the request.
 */
function send(site, path, options) {
    return sendTo(site, site + path, options);
}

// The same as send, and returns only the data.
async function request(site, path, options) {
    return (await send(site, path, options)).data;
}
```

- **Default.** A network error or a time limit ends the request with an error.
  The function does not send it again, because SharePoint may have saved the
  first one.
- **Observation (2026-12, one test site).** `AbortController` stops
  a request at a time limit. The shared library gives each request 90 seconds for
  each time it is sent, unless the caller gives another limit, and reports a
  request it stopped as the kind `time-limit`.

### Reading every page

```js
// Reads every page of a collection. The path must have $top in it.
async function readAll(site, path) {
    var rows = [];
    var next = site + path;
    while (next) {
        var page = (await sendTo(site, next)).data;
        if (!page || !Array.isArray(page.value)) {
            throw new Error('SharePoint answered without a list of rows.');
        }
        rows = rows.concat(page.value);
        // sendTo checks that the link to the next page is still on this site.
        next = page['odata.nextLink'] || page['@odata.nextLink'] || null;
    }
    return rows;
}
```

For a very large list, show the rows of each page as they arrive, or stop at a
limit and say so. Do not keep the person waiting for every row.

- **Observation (2026-12, one test site).** Following the link to the
  next page this way gives the same number of rows with `$top=5` as one read with
  `$top=5000`.

### Finding a list

Reading rows works with the list's address. Saving a row also needs the type name
of the list's rows, and creating a column needs the list by its ID. One function
gives both:

```js
// Finds a list by its address, such as /sites/example-site/Lists/Members.
// Returns the path of the list by its ID, and the type name of its rows.
async function findList(site, listAddress) {
    var list = await request(site, '/_api/web/GetList(@a)?@a=' + quoted(listAddress) +
        '&$select=Id,ListItemEntityTypeFullName');
    if (!list || !/^[0-9a-f-]{36}$/i.test(list.Id) || !list.ListItemEntityTypeFullName) {
        throw new Error('SharePoint did not describe the list at ' + listAddress + '.');
    }
    return { path: "/_api/web/lists(guid'" + list.Id + "')", rowType: list.ListItemEntityTypeFullName };
}
```

A path that already has `?@a=` in it takes more values after `&`, not after a
second `?`. `findList` gives a path with no `?`, so a caller can add
`'?$select=...'` to it.

### Site address

```js
// Returns the path before the first folder that SharePoint gives every site, or null.
function pathBefore(path, folders) {
    var found = new RegExp('^(.*?)/(' + folders + ')/', 'i').exec(path);
    return found ? found[1] : null;
}

/**
 * Finds the address of the site this page is on, and has SharePoint confirm it.
 * @returns {Promise<{site: string, siteCollection: string}>} Both without a slash at the end.
 * @throws {Error} When the page gives no address to start from, or SharePoint does not confirm it.
 */
async function findSite() {
    var origin = window.location.origin;
    var context = window._spPageContextInfo;   // Missing on some modern pages
    var guess = context && typeof context.webAbsoluteUrl === 'string' ? context.webAbsoluteUrl : '';
    if (!guess) {
        var pagePath = pathBefore(window.location.pathname, 'SitePages|Pages|Lists|_layouts');
        if (pagePath !== null) { guess = origin + pagePath; }
    }
    if (!guess && scriptAddress.indexOf(origin + '/') === 0) {
        var scriptPath = pathBefore(new URL(scriptAddress).pathname, 'SiteAssets');
        if (scriptPath !== null) { guess = origin + scriptPath; }
    }
    if (!guess) {
        throw new Error('The app could not find the address of this site. ' +
            'Open the app from its page on the SharePoint site.');
    }
    guess = guess.replace(/\/+$/, '');

    var url = guess + '/_api/contextinfo';
    checkAddress(guess, url);
    var answer = await fetchWhenNotBusy(url, {
        method: 'POST', credentials: 'same-origin', headers: { 'Accept': JSON_PLAIN }
    });
    var text = await answer.text();
    if (!answer.ok) { throw errorFrom(answer.status, text); }
    var info = parse(text);
    var site = info && typeof info.WebFullUrl === 'string' ? info.WebFullUrl.replace(/\/+$/, '') : '';
    var collection = info && typeof info.SiteFullUrl === 'string' ? info.SiteFullUrl.replace(/\/+$/, '') : '';
    if (!site || !collection || new URL(site).origin !== origin) {
        throw new Error('SharePoint did not confirm the address of this site. ' +
            'Reload the page. If it happens again, tell the person who looks after the app.');
    }
    keepDigest(site, info);   // The same answer has a request digest
    return { site: site, siteCollection: collection };
}
```

- **Default.** Call `findSite` once, when the app starts, and pass the site address
  to every other function. Do not read the address from the page again later.
- **Observation (2026-12, one test site).** A `nometadata` answer of
  `contextinfo` has the names `WebFullUrl` and `SiteFullUrl`, the same names that
  Microsoft Learn shows in the XML form of the answer.

### The signed-in person

```js
// Returns who is signed in. The id applies to this site collection only.
async function getMe(site) {
    var me = await request(site, '/_api/web/currentuser?$select=Id,Title,LoginName,Email,IsSiteAdmin');
    if (!me || typeof me.Id !== 'number' || !me.LoginName) {
        throw new Error('SharePoint did not say who is signed in. Reload the page, then try again.');
    }
    return {
        id: me.Id,
        name: me.Title || '',
        // The last part of LoginName, in lowercase, is the same on every site collection.
        signInName: String(me.LoginName).split('|').pop().toLowerCase(),
        email: me.Email || '',
        isSiteAdmin: me.IsSiteAdmin === true
    };
}
```

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [People and permissions](people-and-permissions.md)
- [Complete basic operations using SharePoint REST endpoints](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/complete-basic-operations-using-sharepoint-rest-endpoints)
- [Navigate the SharePoint data structure represented in the REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/navigate-the-sharepoint-data-structure-represented-in-the-rest-service)
- [Avoid getting throttled or blocked in SharePoint Online](https://learn.microsoft.com/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online)
