/*
This file is part of TrackMaster
src/spdev/parts/site.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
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

// Returns the path before the first of the named folders, or null when the path has none.
function pathBefore(path, folders) {
    var found = new RegExp('^(.*?)/(' + folders + ')/', 'i').exec(path);
    return found ? found[1] : null;
}

// Returns a first guess of the site address, and where it came from, or null. Every value from
// the page's own object is optional, because some modern pages do not have that object.
function guessSite() {
    var origin = window.location.origin;
    var context = window._spPageContextInfo;
    if (context && typeof context.webAbsoluteUrl === 'string' && context.webAbsoluteUrl) {
        return { address: context.webAbsoluteUrl, from: 'page object' };
    }
    var pagePath = pathBefore(window.location.pathname, PAGE_FOLDERS);
    if (pagePath !== null) { return { address: origin + pagePath, from: 'page address' }; }
    if (scriptAddress.indexOf(origin + '/') === 0) {
        var scriptPath = pathBefore(new URL(scriptAddress).pathname, SCRIPT_FOLDERS);
        if (scriptPath !== null) { return { address: origin + scriptPath, from: 'script address' }; }
    }
    return null;
}

// Returns a copy of what the library knows about a site, so that a caller cannot change it.
function copyOfSite(found) {
    return { address: found.address, path: found.path, collection: found.collection, foundFrom: found.foundFrom };
}

/**
 * Finds the address of a site and has SharePoint confirm it. With no options, it finds the
 * site the page is on: from the page's own object when the page has one, otherwise from the
 * page address, otherwise from the address of this script. With an address, it confirms
 * that address, which is the way to check the address of another site that a person typed.
 * It keeps nothing, so start is the function an app calls first.
 * @param {Object} [options]
 * @param {string} [options.address] The address of a site on the same host to confirm.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<{address: string, path: string, collection: string, foundFrom: string}>}
 *     The site address that SharePoint confirmed, such as
 *     https://contoso.sharepoint.com/sites/example-site, its path from the host name on, the
 *     address of its site collection, and where the first guess came from: page object, page
 *     address, script address, or caller. No address ends in a slash.
 * @throws {Error} Of the kind not-data when the page gives no address to start from, or when
 *     SharePoint does not confirm one on this host. Otherwise as send does.
 */
async function findSite(options) {
    var opts = options || {};
    var guess = opts.address ? { address: opts.address, from: 'caller' } : guessSite();
    if (!guess) {
        throw problem('not-data', 0, 'The address of this site could not be found. ' +
            'Open the app from its page on the SharePoint site.');
    }
    var guessed = cleanSite(guess.address);
    var info = await readContextInfo(guessed, timeLimitOf(opts));

    var address = '';
    var collection = '';
    try {
        // cleanSite also refuses an address on another host.
        address = cleanSite(info.WebFullUrl);
        collection = cleanSite(info.SiteFullUrl);
    } catch (notConfirmed) {
        throw problem('not-data', 200, 'SharePoint did not confirm the address of this site. Reload this page. ' +
            'If it happens again, tell the person who looks after the app.');
    }
    // The same answer has a request digest for the site.
    keepDigest(address, info);
    return { address: address, path: pathOf(address), collection: collection, foundFrom: guess.from };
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
 *     the first guess came from.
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
