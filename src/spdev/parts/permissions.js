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
