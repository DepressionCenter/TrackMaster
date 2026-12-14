/*
This file is part of TrackMaster
src/spdev/parts/people.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The people part of spdev.js, the shared SharePoint library. It asks SharePoint who is
         signed in, gives the sign-in name in a login name, and gives the address of a
         person's picture.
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

SPDev.people = {
    me: me,
    signInName: signInName,
    pictureAddress: pictureAddress
};
