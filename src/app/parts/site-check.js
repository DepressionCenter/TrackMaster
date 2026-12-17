/*
This file is part of TrackMaster
src/app/parts/site-check.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: The work of Site check, with no screen. It tries each thing that TrackMaster needs from the
         site and from Microsoft 365, and says whether it works, what to do when it does not, and
         what TrackMaster does without it.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js, after setup.js.
       It only reads. It gives counts of events, and never a subject or a name in one. The details
       of the one person that a site owner asks for are the only personal details in a report. They
       are for the screen alone.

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

    var core = TrackMaster.core;
    var setup = TrackMaster.setup;
    var table = TrackMaster.lists;
    var text = core.text;

    // ### Load Configuration ###

    var MILLISECONDS_IN_DAY = 86400000;
    // The days that the two calendar reads cover, and the most events that each one counts.
    var GROUP_DAYS_AHEAD = 30;
    var OWN_DAYS_BACK = 14;
    var EVENTS_COUNTED = 500;
    // The permissions that TrackMaster uses, and what for. Any name in others does the same.
    // Microsoft documents them on the page of each read.
    var PERMISSIONS = [
        { name: 'Group.Read.All', use: 'the group calendar', others: ['Group.ReadWrite.All'] },
        { name: 'Calendars.Read', use: 'your own calendar', others: ['Calendars.ReadBasic', 'Calendars.ReadWrite'] },
        { name: 'User.Read', use: 'your picture', others: ['ProfilePhoto.Read.All', 'ProfilePhoto.ReadWrite.All', 'User.ReadBasic.All',
            'User.Read.All', 'User.ReadWrite', 'User.ReadWrite.All'] }
    ];
    var GROUP_CALENDAR = PERMISSIONS[0];
    var OWN_CALENDAR = PERMISSIONS[1];
    var OWN_PICTURE = PERMISSIONS[2];
    // The rows of a report, in their order, with what TrackMaster does when one does not work. The
    // row of the lists says that only when one is missing, so it is not here.
    var ROWS = [
        { id: 'lists', name: 'TrackMaster\'s lists and document library' },
        { id: 'directory', name: 'A person\'s details from the directory', without: 'Without it, you type the details of a new person yourself.' },
        { id: 'token', name: 'A token for Microsoft Graph', without: 'Without it, TrackMaster shows no Outlook calendar and no group calendar. TrackMaster\'s own lists do not need it.' },
        { id: 'permissions', name: 'The permissions on the token', without: 'The rest of this list shows what works now.' },
        { id: 'group', name: 'The Microsoft 365 group of this site', without: 'Without it, the calendar shows only the events of this site\'s own list.' },
        { id: 'group-calendar', name: 'The group calendar', without: 'Without it, the calendar shows only the events of this site\'s own list.' },
        { id: 'own-calendar', name: 'Your own Outlook calendar', without: 'Without it, you type the details of a meeting yourself.' },
        { id: 'picture', name: 'Your picture from Microsoft Graph', without: 'Without it, TrackMaster shows only your name when your picture in SharePoint does not load.' }
    ];
    // What a person reads for each status of a row.
    var STATUS_WORDS = { works: 'Works', problem: 'Does not work', none: 'None', skipped: 'Not checked' };
    var NO_TOKEN = 'TrackMaster did not check this, because this page has no token for Microsoft Graph.';
    // The row of the token starts with this, whatever the result is.
    var ABOUT_TOKEN = 'A token is a short-lived key that lets this page read from Microsoft Graph as you. ';

    // ### Words ###

    function number(count) { return count.toLocaleString('en-US'); }

    // Says how many events an answer has. An answer with a link to more has only the first ones.
    function eventWords(answer, one, many) {
        var count = answer.value.length;
        if (count === 0) { return 'no ' + many; }
        if (answer['@odata.nextLink']) { return 'more than ' + number(count) + ' ' + many; }
        return number(count) + ' ' + (count === 1 ? one : many);
    }

    // ### The Result of One Row ###

    function works(says, more) { return Object.assign({ status: 'works', says: says }, more || {}); }
    function none(says, word) { return Object.assign({ status: 'none', says: says }, word ? { word: word } : {}); }
    function skipped(says) { return { status: 'skipped', says: says }; }
    function doesNotWork(says, more) { return Object.assign({ status: 'problem', says: says }, more || {}); }

    // The result for a request that failed. says replaces the message of the failure when a row
    // knows more about it. A mistake in the app has no message for the person, and gets its line in
    // the console.
    function failed(error, says) {
        if (!error || typeof error.userMessage !== 'string' || error.userMessage === '') {
            console.error('TrackMaster: one row of Site check stopped because of a mistake in the app.');
            return doesNotWork('TrackMaster could not check this, because of a mistake in the app. Contact your administrator.');
        }
        return doesNotWork(says || error.userMessage, { ownText: text(error.detail), service: text(error.service) || 'SharePoint' });
    }

    // Tries one thing, and gives what a row makes of the answer or of the failure. whenItFails
    // gives the words for a failure that the row knows more about, or '' for the usual ones.
    function tried(load, whenItWorks, whenItFails) {
        return load.then(whenItWorks).then(null, function (error) { return failed(error, whenItFails && error ? whenItFails(error) : ''); });
    }

    // ### The Site ###

    function checkLists() {
        return tried(setup.missing({ again: true }), function (missing) {
            if (missing.lists + missing.libraries > 0) {
                return doesNotWork('This site is missing ' + setup.listsAndLibraries(missing.lists, missing.libraries) + '. Open List setup to create what is missing.',
                    { opensListSetup: true, without: 'A screen that uses a missing list or library cannot show or save anything in it.' });
            }
            var libraries = table.all.filter(function (definition) { return definition.library === true; }).length;
            return works('This site has all of them: ' + setup.listsAndLibraries(table.all.length - libraries, libraries) + '.');
        });
    }

    function checkDirectory(account) {
        if (!account) { return Promise.resolve(skipped('To check this, type a colleague\'s email address above, then select Check.')); }
        return tried(core.directoryPerson({ account: account }), function (person) {
            return person ? works('SharePoint gave these details. TrackMaster does not keep them.', { person: person }) :
                none('The directory has no profile for this address. Check the spelling. A person can also be without a profile until they first open SharePoint, so try another colleague.', 'Not found');
        }, function (error) {
            // Microsoft does not document how SharePoint answers for an address that it does not know.
            return error.status >= 500 ? error.userMessage + ' SharePoint can also answer this way for an address that it does not know, so try another address first.' : '';
        });
    }

    function checkGroup(group) {
        return tried(group, function (id) {
            return id ? works('This site is connected to a Microsoft 365 group, so it has a group calendar.') :
                none('This site is not connected to a Microsoft 365 group, so it has no group calendar. TrackMaster works without one.');
        });
    }

    // ### Microsoft Graph ###

    // The name on the token that gives one of the permissions, or '' when none does.
    function permissionOn(names, permission) {
        return [permission.name].concat(permission.others).filter(function (name) { return names.indexOf(name) !== -1; })[0] || '';
    }

    // The words for a read that Microsoft Graph refused because the token does not have the
    // permission for it, or '' for any other failure.
    function lackingWords(error, names, permission) {
        return error.kind === 'refused' && names !== null && !permissionOn(names, permission) ? 'Microsoft Graph did not allow this (HTTP ' + error.status +
            '), because the token does not have the permission ' + permission.name + '. The permissions on the token, above, say what to do.' : '';
    }

    // names is null for a token that cannot be read. hasNoGroup is true for a site with no group,
    // which does not need the permission for the group calendar.
    function checkPermissions(names, hasNoGroup) {
        if (names === null) { return skipped('TrackMaster could not read the permissions on this token. The rest of this list still shows what works.'); }
        var lacking = 0;
        var answers = PERMISSIONS.map(function (permission) {
            var found = permissionOn(names, permission);
            var isNeeded = !(hasNoGroup && permission === GROUP_CALENDAR);
            if (!found && isNeeded) { lacking += 1; }
            return {
                label: permission.name + ', for ' + permission.use,
                value: found ? (found === permission.name ? 'Yes' : 'Yes, with ' + found) : (isNeeded ? 'No' : 'No, and this site does not need it')
            };
        });
        if (lacking === 0) { return works('The token has every permission that TrackMaster needs on this site.', { answers: answers }); }
        return doesNotWork('The token does not have ' + (lacking === 1 ? '1 permission' : lacking + ' permissions') + ' that TrackMaster uses. ' +
            'Ask a Microsoft 365 administrator whether SharePoint pages can have ' + (lacking === 1 ? 'it.' : 'them.'), { answers: answers });
    }

    // Reads the events of one calendar that start in a number of days, with the named values only.
    function readEvents(calendar, from, days, values) {
        var to = new Date(from.getTime() + days * MILLISECONDS_IN_DAY);
        return core.graph.read({
            path: calendar + '/calendarView?startDateTime=' + encodeURIComponent(from.toISOString()) + '&endDateTime=' + encodeURIComponent(to.toISOString()) +
                '&$select=' + values + '&$top=' + EVENTS_COUNTED
        }).then(function (answer) {
            if (!Array.isArray(answer.value)) { throw core.problem('not-data', 'Microsoft Graph answered without a list of events. Reload this page, then check again.'); }
            return answer;
        });
    }

    function checkGroupCalendar(id, names) {
        return tried(readEvents('/groups/' + encodeURIComponent(id), new Date(), GROUP_DAYS_AHEAD, 'id'), function (answer) {
            return works('TrackMaster can read it. It has ' + eventWords(answer, 'event', 'events') + ' in the next ' + GROUP_DAYS_AHEAD + ' days.');
        }, function (error) {
            if (error.kind !== 'refused' || names === null) { return ''; }
            // With the permission on the token, the other reason for a refusal is left.
            return lackingWords(error, names, GROUP_CALENDAR) || 'Microsoft Graph did not allow this (HTTP ' + error.status + '). The token has the permission, ' +
                'so you are probably not a member of the group. Ask an owner of the group to add you, then check again.';
        });
    }

    // Says how many meetings have attendees whom TrackMaster could match to people, and how many
    // are in Teams. Of a longer list, it counts the meetings of the first page.
    function meetingWords(answer) {
        var all = answer.value;
        if (all.length === 0) { return ''; }
        var withAddress = all.filter(function (meeting) {
            return Array.isArray(meeting.attendees) && meeting.attendees.some(function (one) { return !!one && !!one.emailAddress && !!one.emailAddress.address; });
        }).length;
        var online = all.filter(function (meeting) { return meeting.isOnlineMeeting === true; }).length;
        return (answer['@odata.nextLink'] ? ' Of the first ' + number(all.length) + ', ' : ' ') + number(withAddress) +
            (withAddress === 1 ? ' has' : ' have') + ' attendee addresses, and ' + number(online) + (online === 1 ? ' is a Teams meeting.' : ' are Teams meetings.');
    }

    function checkOwnCalendar(names) {
        var from = new Date(Date.now() - OWN_DAYS_BACK * MILLISECONDS_IN_DAY);
        return tried(readEvents('/me', from, OWN_DAYS_BACK, 'id,attendees,isOnlineMeeting'), function (answer) {
            return works('TrackMaster can read it. It has ' + eventWords(answer, 'meeting', 'meetings') + ' in the last ' + OWN_DAYS_BACK + ' days.' + meetingWords(answer));
        }, function (error) { return lackingWords(error, names, OWN_CALENDAR); });
    }

    function checkPicture(names) {
        return tried(core.graph.picture(), function (picture) {
            return picture ? works('Microsoft Graph gives your picture. TrackMaster uses it only when your picture in SharePoint does not load.') :
                none('Microsoft Graph has no picture of you. TrackMaster does not need one.');
        }, function (error) { return lackingWords(error, names, OWN_PICTURE); });
    }

    // Checks everything that needs a token. group is the promise of the group's ID.
    async function checkGraph(group) {
        var names;
        var noToken = null;
        try {
            names = await core.graph.permissions();
        } catch (error) {
            noToken = failed(error);
            noToken.says = ABOUT_TOKEN + noToken.says;
        }
        // null when the group could not be read. The row of the group says why.
        var id = await group.then(null, function () { return null; });
        var groupCalendar;
        if (id === '') {
            groupCalendar = none('This site has no Microsoft 365 group, so it has no group calendar.');
        } else if (noToken) {
            groupCalendar = skipped(NO_TOKEN);
        } else {
            groupCalendar = id ? checkGroupCalendar(id, names) : skipped('TrackMaster did not check this, because it could not read the group of this site.');
        }
        if (noToken) {
            return { token: noToken, permissions: skipped(NO_TOKEN), groupCalendar: groupCalendar, ownCalendar: skipped(NO_TOKEN), picture: skipped(NO_TOKEN) };
        }
        var results = await Promise.all([groupCalendar, checkOwnCalendar(names), checkPicture(names)]);
        return {
            token: works(ABOUT_TOKEN + 'This page can get one. Microsoft Graph is the Microsoft service that has Outlook calendars and pictures.'),
            permissions: checkPermissions(names, id === ''), groupCalendar: results[0], ownCalendar: results[1], picture: results[2]
        };
    }

    // ### The Report ###

    /**
     * Tries each thing that TrackMaster needs from the site and from Microsoft 365. It changes
     * nothing. A failure of one thing is a row of the report, and does not stop the others.
     * @param {Object} [options]
     * @param {string} [options.account] The account of a colleague, such as pat@example.org, whose
     *     details the directory is asked for. With none, that row says that it was not checked.
     * @returns {Promise<{site: string, rows: Array<Object>}>} The address of the site, and one row
     *     for each thing. A row has id, name, status (works, problem, none, or skipped), and says,
     *     which is what was found and what to do. A row with a problem, and the row of the directory
     *     when it has no such person, has without: what TrackMaster does without it. The row of the
     *     lists has it only when one is missing. A row can also have answers, a list of label and
     *     value; person, the details of the colleague; opensListSetup, when List setup corrects it;
     *     word, another word for its status; and ownText and service, for a failure: the text of the
     *     service's own, and the service's name.
     * @throws {Error} Of the kind not-sent, when the account is not in the form of an email
     *     address. Otherwise as TrackMaster.core.start does.
     */
    async function run(options) {
        var account = options && options.account ? options.account : '';
        if (account && !core.isAccount(account)) { throw core.notSent('an account must be in the form of an email address.'); }
        await core.start();
        var group = core.groupId();
        var results = await Promise.all([checkLists(), checkDirectory(account), checkGroup(group), checkGraph(group)]);
        var graph = results[3];
        var byId = {
            lists: results[0], directory: results[1], token: graph.token, permissions: graph.permissions, group: results[2],
            'group-calendar': graph.groupCalendar, 'own-calendar': graph.ownCalendar, picture: graph.picture
        };
        return {
            site: core.site(),
            rows: ROWS.map(function (row) {
                var result = Object.assign({ id: row.id, name: row.name }, byId[row.id]);
                if (row.without && (result.status === 'problem' || (row.id === 'directory' && result.status === 'none'))) { result.without = row.without; }
                return result;
            })
        };
    }

    /**
     * Counts the things in a report that do not work.
     * @param {Object} report The report that run gave.
     * @returns {number} How many rows have a problem.
     */
    function countProblems(report) {
        return report.rows.filter(function (row) { return row.status === 'problem'; }).length;
    }

    /**
     * Gives the status of a row as a person reads it.
     * @param {Object} row A row of a report.
     * @returns {string} Works, Does not work, None, Not checked, or the row's own word.
     */
    function statusWords(row) { return row.word || STATUS_WORDS[row.status]; }

    TrackMaster.siteCheck = { run: run, countProblems: countProblems, statusWords: statusWords };
})();
