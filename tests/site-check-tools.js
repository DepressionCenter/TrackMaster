/*
This file is part of TrackMaster
tests/site-check-tools.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: The made-up person, events, and answers of Microsoft Graph that the checks of Site check share.
Notes: See README file for documentation and full license information.
       Every name, address, and ID here is made up.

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

const { GROUP_ID } = require('../src/spdev/tests/sharepoint-stand-in.js');

// ### Load Configuration ###

// A colleague in the directory of the made-up organization.
const PROFILE = {
    AccountName: 'i:0#.f|membership|sam.sample@example.org', DisplayName: 'Sam Sample', Email: 'sam.sample@example.org', Title: 'Research Coordinator',
    PictureUrl: 'https://contoso-my.sharepoint.com/User%20Photos/sam.jpg',
    UserProfileProperties: [{ Key: 'Department', Value: 'Example Department' }, { Key: 'WorkPhone', Value: '734-555-0100' },
        { Key: 'AboutMe', Value: 'Words that no row shows' }]
};
const MILLISECONDS_IN_DAY = 86400000;

// The number in the ID of the last made-up event, so that each one has its own.
let lastEvent = 0;

/**
 * Builds a made-up event that starts a number of days from now.
 * @param {number} days How many days from now. A number below 0 is in the past.
 * @param {boolean} [hasAttendee] True for an event with an attendee who has an email address.
 * @param {boolean} [isOnline] True for a Teams meeting.
 * @returns {Object} The event, as the stand-in keeps it.
 */
function meeting(days, hasAttendee, isOnline) {
    lastEvent += 1;
    return {
        id: 'event-' + lastEvent, start: new Date(Date.now() + days * MILLISECONDS_IN_DAY).toISOString(), subject: 'A made-up subject',
        attendees: hasAttendee ? [{ emailAddress: { name: 'Sam Sample', address: 'sam.sample@example.org' } }] : [], isOnlineMeeting: isOnline === true
    };
}

/**
 * Gives the graph option of a stand-in where everything works: a page that gets a token, a site
 * with a group, 2 events in the next 30 days of the group calendar, and 3 meetings in the last 14
 * days of the person's own.
 * @param {Object} [changes] The values that are different.
 * @returns {Object} The option for createStandIn.
 */
function graphOptions(changes) {
    return Object.assign({
        pageToken: 'works', groupId: GROUP_ID, groupEvents: [meeting(3), meeting(20), meeting(45)],
        ownEvents: [meeting(-1, true, true), meeting(-5, true), meeting(-13), meeting(-20, true), meeting(2, true)]
    }, changes || {});
}

module.exports = { GROUP_ID: GROUP_ID, PROFILE: PROFILE, meeting: meeting, graphOptions: graphOptions };
