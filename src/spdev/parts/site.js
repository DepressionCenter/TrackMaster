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
