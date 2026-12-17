/*
This file is part of TrackMaster
src/app/parts/core.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The parts of the app that every screen uses and that draw nothing. This file has
         TrackMaster.core.text, which turns any value into text before a screen shows it. It finds
         the site the app is open on, its title, and the signed-in person, sends the app's
         requests to SharePoint and to Microsoft Graph, reads and changes the lists of a site, and
         keeps a person's own choices in the browser.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       This is the one part of the app that calls SPDev, the shared SharePoint library in
       spdev.js. Every screen and every other part calls the functions of TrackMaster.core, so
       that each failed request gets a message for the person and one line in the browser console.
       The browser console gets the kind of a failure and its HTTP status. It never gets a name,
       an account, an address, or SharePoint's own text.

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

    // ### Load Configuration ###

    // The kinds of failure that the shared SharePoint library names. The console line of a failed
    // request has one of these words, and never a word that came from anywhere else.
    var FAILURE_KINDS = ['not-sent', 'no-answer', 'time-limit', 'busy', 'signed-out', 'refused',
        'not-found', 'changed', 'not-data', 'not-available', 'wrong-name', 'failed'];
    // The services that the library names in an error. The console line names one of these.
    var SERVICES = ['SharePoint', 'Microsoft Graph'];
    // The group ID that SharePoint gives for a site with no Microsoft 365 group, and the form of one.
    var NO_GROUP = /^0{8}-0{4}-0{4}-0{4}-0{12}$/;
    var GROUP_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    // The start of a name in the browser's storage for the tab. Under it the app counts the visits to
    // the page that ended while the page was waiting for a token for Microsoft Graph.
    var UNFINISHED_NAME = 'trackmaster:graph-unfinished:';
    // After this many of those visits in a row, the app no longer asks for a token in this tab,
    // because SharePoint reloads the page each time.
    var UNFINISHED_LIMIT = 2;
    // The same for the picture, which the app asks for by itself while it starts.
    var PICTURE_LIMIT = 1;
    // What a person reads then.
    var RELOADS_MESSAGE = 'This page was reloaded each time TrackMaster waited for Microsoft Graph, Microsoft\'s service for calendars and pictures, so TrackMaster stopped asking. ' +
        'SharePoint can do that while a request for a permission waits for an administrator. Ask a Microsoft 365 administrator to ' +
        'approve or reject the waiting requests on the API access page of the SharePoint admin center. Then open TrackMaster in a new tab.';
    // What a person reads when a failure has no message of its own.
    var GENERAL_MESSAGE = 'TrackMaster could not finish a request to SharePoint. Reload this page. ' +
        'If this message shows again, contact your administrator.';
    // What a person reads when the app itself asked for something that cannot be done, such as
    // a read of a list whose name is not a list name. The person cannot correct it, so the text
    // says who can. The error's own message has the reason, for the developer.
    var MISTAKE_MESSAGE = 'TrackMaster could not do this, because of a mistake in the app. ' +
        'Contact your administrator.';
    // The name of the database for a person's own choices. Other apps on the same SharePoint
    // address share the browser's storage, so every name the app keeps there starts with trackmaster:.
    var PROFILE_DATABASE = 'trackmaster:profile';
    // The one object store of that database.
    var PROFILE_STORE = 'choices';
    // The name of a choice: letters, digits, hyphens, and periods, such as current-team.
    var PROFILE_NAME = /^[A-Za-z0-9.-]+$/;

    // The address of the site the app is open on, as text, or '' before the app has started.
    var appSite = '';
    // The signed-in person, or null before the app has started.
    var signedIn = null;
    // The promise of the start, or null when the app has not started or the last start failed.
    var startLoad = null;
    // The promise of the site's title, or null before it is read or after a failed read.
    var titleLoad = null;
    // The errors that already have their line in the browser console. The same error can pass
    // through more than one function of this file, and it gets one line.
    var toldConsole = typeof WeakSet === 'function' ? new WeakSet() : null;
    // The promise of the open database, or of null when the browser gives none.
    var databaseLoad = null;
    // True once every choice is kept in keptUntilPageCloses, because the browser's database
    // cannot be opened.
    var usesMemory = false;
    // True once the console has been told that choices are kept until the page closes.
    var saidMemory = false;
    // How many visits to this page in a row ended while the page waited for a token, before this
    // visit. It is 0 again after such a wait ends in this visit, and null before the app has looked.
    var unfinishedVisits = null;
    // The choices that are kept until the page closes, by the text of their key. A choice whose
    // value is REMOVED was removed in this page while the database still holds it.
    var keptUntilPageCloses = {};
    var REMOVED = {};

    // ### Values as Text ###

    // The console gets one line when a screen passes a value that is not text. It gets no more
    // than one, because a list screen can pass the same wrong value for every row.
    var warnedAboutObject = false;
    // How many lists inside lists the function reads. A list that holds itself would never end.
    var LIST_DEPTH_LIMIT = 5;

    // Tells the console once that a value was not text. It names no value.
    function warnOnce() {
        if (warnedAboutObject) { return; }
        warnedAboutObject = true;
        console.warn('TrackMaster.core.text got a value that is not text and showed nothing in its place.');
    }

    // Does the work of text. depth counts the lists that this value is inside.
    function textAt(value, depth) {
        if (value === null || value === undefined) { return ''; }
        if (typeof value === 'string') { return value; }
        if (typeof value === 'number') { return isFinite(value) ? String(value) : ''; }
        if (typeof value === 'boolean' || typeof value === 'bigint') { return String(value); }
        try {
            if (Array.isArray(value)) {
                if (depth >= LIST_DEPTH_LIMIT) { warnOnce(); return ''; }
                var parts = [];
                for (var i = 0; i < value.length; i++) { parts.push(textAt(value[i], depth + 1)); }
                return parts.join(', ');
            }
            if (value instanceof Date) { return isNaN(value.getTime()) ? '' : value.toISOString(); }
        } catch (unusualObject) {
            // An object that only looks like a list or a date is treated as any other object.
        }
        warnOnce();
        return '';
    }

    /**
     * Turns a value into text, so that a screen can show it. Every value that comes from
     * SharePoint, a file, or a person goes through this function before it is given to preact.h.
     * Preact shows text as text, so a value such as <img src=x> shows as those characters.
     * A value that is an object could be read by Preact as an element, so an object never
     * leaves this function.
     * @param {*} value Any value.
     * @returns {string} The value as text. An empty value gives ''. A list gives its values with
     *     ', ' between them. A date gives its ISO 8601 text in UTC, such as 2026-12-11T15:30:00.000Z.
     *     Any other object gives '', and so does a list that is inside five or more other lists.
     *     The browser console then gets one line that names no value. The function never throws.
     */
    function text(value) {
        return textAt(value, 0);
    }

    TrackMaster.core.text = text;

    // ### Failures ###

    /**
     * Builds the Error for something the app refused to do before it sent a request, such as a
     * read of a list whose name is not a list name. It has the same properties as an error of
     * the shared SharePoint library, so a screen reads both the same way.
     * @param {string} reason The end of the sentence "TrackMaster did not send a request,
     *     because ...", with its period, such as 'a save needs the version of the row.'
     *     It must not hold a value that a person typed or that came from SharePoint.
     * @returns {Error} The error, with name TrackMasterError, kind not-sent, status 0, and empty
     *     code and detail. Its message has the reason, for the developer. Its userMessage, the
     *     text to show to the person, says that the app has a mistake and who to tell, because
     *     the person cannot correct the reason. It gets no line in the browser console.
     */
    function notSent(reason) {
        return mistake(problem('not-sent', 'TrackMaster did not send a request, because ' + reason));
    }

    // Gives an error of the app's own the text for a mistake in the app as its userMessage, and
    // returns it. The error's message keeps the reason.
    function mistake(error) {
        error.userMessage = MISTAKE_MESSAGE;
        return error;
    }

    /**
     * Builds an Error of the app's own, for a failure that the shared SharePoint library did
     * not report, such as a call with a wrong value. It has the same properties as an error
     * of the library, so a screen reads both the same way. It gets no line in the browser console.
     * @param {string} kind One of the library's words for what happened, such as not-sent or not-data.
     * @param {string} message What happened and what to do next, for the person. It must not
     *     hold a value that a person typed or that came from SharePoint.
     * @returns {Error} The error, with name TrackMasterError, the kind, status 0, empty code
     *     and detail, and the message as message and as userMessage.
     */
    function problem(kind, message) {
        var error = new Error(message);
        error.name = 'TrackMasterError';
        error.kind = kind;
        error.status = 0;
        error.code = '';
        error.detail = '';
        error.userMessage = message;
        return error;
    }

    // The error for a call that needs the site before the app has found it.
    function notStarted() {
        var error = notSent('it has not found this site yet.');
        error.userMessage = 'TrackMaster has not found this site yet. Reload this page. ' +
            'If this message shows again, contact your administrator.';
        return error;
    }

    // Writes one line about a failed request to the browser console: the kind of failure and the
    // HTTP status. Both are checked first, so the line can hold nothing else.
    function tellConsole(error) {
        if (toldConsole) {
            if (toldConsole.has(error)) { return; }
            toldConsole.add(error);
        }
        var isKnown = error.name === 'SPDevError' && FAILURE_KINDS.indexOf(error.kind) !== -1;
        var hasStatus = isKnown && Number.isInteger(error.status) && error.status > 0;
        var service = isKnown && SERVICES.indexOf(error.service) !== -1 ? error.service : SERVICES[0];
        console.error('TrackMaster: a request to ' + service + ' failed (' + (isKnown ? error.kind : 'unknown') +
            (hasStatus ? ', HTTP ' + error.status : ', no HTTP status') + ').');
    }

    // Gives a failure its userMessage and its line in the browser console, and returns it.
    // The message of an error from the shared SharePoint library says what happened and what
    // to do next, and names no account, so it is the text for the person. An error that this
    // file built already has its text, and gets no line.
    function explained(failure) {
        var error = failure instanceof Error ? failure : new Error(GENERAL_MESSAGE);
        if (error.name === 'TrackMasterError') { return error; }
        if (typeof error.userMessage !== 'string' || !error.userMessage) {
            error.userMessage = error.name === 'SPDevError' && error.message ? error.message : GENERAL_MESSAGE;
        }
        tellConsole(error);
        return error;
    }

    // Returns a promise that rejects with the explained failure when load rejects.
    function withExplanation(load) {
        return load.then(null, function (failure) { throw explained(failure); });
    }

    // ### The Site and the Signed-In Person ###

    // Returns a copy of the signed-in person, so that a screen cannot change the one kept here.
    function copyOfPerson(person) {
        return {
            id: person.id, name: person.name, account: person.account,
            picture: person.picture, isSiteOwner: person.isSiteOwner
        };
    }

    // Asks the shared SharePoint library who is signed in and whether they are a site owner.
    function readPerson() {
        return SPDev.people.me({ site: appSite }).then(function (person) {
            return SPDev.permissions.isSiteOwner({ site: appSite }).then(function (isSiteOwner) {
                return {
                    id: person.id,
                    name: person.name,
                    account: person.signInName,
                    // SharePoint's picture page takes an email address. A person with none is
                    // asked for by sign-in name.
                    picture: SPDev.people.pictureAddress({ site: appSite, account: person.email || person.signInName }),
                    isSiteOwner: isSiteOwner === true
                };
            });
        });
    }

    /**
     * Finds the site the app is open on and the signed-in person, once. The app calls it
     * before it shows a screen. It asks SharePoint to confirm the site address, who is signed
     * in, and whether they are a site owner.
     * @returns {Promise<undefined>} Resolves when site and me have their answers. A second call
     *     gives the same promise, and asks SharePoint nothing more.
     * @throws {Error} The promise is rejected with the Error of the shared SharePoint library,
     *     with userMessage added. A call after a failure asks SharePoint again.
     */
    function start() {
        if (!startLoad) {
            startLoad = withExplanation(SPDev.start().then(function (found) {
                appSite = found.address;
                return readPerson();
            }).then(function (person) {
                signedIn = person;
            })).then(null, function (error) {
                startLoad = null;
                throw error;
            });
        }
        return startLoad;
    }

    /**
     * Gives the address of the site the app is open on, which SharePoint confirmed.
     * @returns {string} The address with no slash at the end, such as
     *     https://contoso.sharepoint.com/sites/example-site.
     * @throws {Error} With userMessage, when start has not finished yet.
     */
    function site() {
        if (!appSite) { throw notStarted(); }
        return appSite;
    }

    /**
     * Gives the signed-in person. It starts the app when that has not happened yet, and it asks
     * SharePoint once for each time the page is loaded.
     * @returns {Promise<{id: number, name: string, account: string, picture: string, isSiteOwner: boolean}>}
     *     The person's ID on this site, their display name, their sign-in name, such as
     *     pat@example.org, the address of their picture on SharePoint's own picture page, and
     *     whether they are a site owner of this site. Use picture only as the address of an
     *     image. It holds the account, so never write it to the browser console. When the
     *     picture does not load, the browser writes its own line to the console of the
     *     person's own browser, and that line has the address. The app cannot stop that line.
     * @throws {Error} As start does.
     */
    function me() {
        return start().then(function () { return copyOfPerson(signedIn); });
    }

    /**
     * Gives the title of the site the app is open on, such as "Example Site", which the sidebar
     * shows under the name TrackMaster. It starts the app first when that has not happened yet,
     * and asks SharePoint once for each time the page is loaded.
     * @returns {Promise<string>} The title as text. A site with no title gives ''.
     * @throws {Error} As request does. A call after a failure asks SharePoint again.
     */
    function siteTitle() {
        if (!titleLoad) {
            titleLoad = start().then(function () {
                return request({ path: '/_api/web?$select=Title' });
            }).then(function (data) {
                return text(data && data.Title);
            }).then(null, function (error) {
                titleLoad = null;
                throw error;
            });
        }
        return titleLoad;
    }

    // ### Requests ###

    // Returns a copy of the options of a call with the app's own site in it, unless the caller
    // named another site.
    function optionsWithSite(options) {
        var given = options || {};
        var copy = {};
        Object.keys(given).forEach(function (key) { copy[key] = given[key]; });
        if (copy.site === undefined || copy.site === null || copy.site === '') { copy.site = site(); }
        return copy;
    }

    // Calls one of the three request functions of the shared SharePoint library.
    function callLibrary(name, options) {
        var load;
        try {
            load = SPDev[name](optionsWithSite(options));
        } catch (failure) {
            load = Promise.reject(failure);
        }
        return withExplanation(load);
    }

    /**
     * Sends one request to SharePoint as the signed-in person, and gives back the data only.
     * @param {Object} options The options of SPDev.send: path (the address after the site
     *     address, which starts with /_api/, with every value already put in with quoted and
     *     idOf), method, body, version, overwrite, accept, timeoutSeconds, and site. With no
     *     site, the request goes to the site the app is open on.
     * @returns {Promise<(Object|null)>} The data of the answer, or null for an answer with no body.
     * @throws {Error} The promise is rejected with the library's Error, which has kind, status,
     *     code, and detail, with userMessage added: what happened and what to do next, with no
     *     account in it. Show userMessage to the person. The browser console gets one line with
     *     the kind and the HTTP status.
     */
    function request(options) {
        return callLibrary('request', options);
    }

    /**
     * Sends one request to SharePoint the same way as request, and gives back the status and
     * the row version with the data.
     * @param {Object} options The options of request.
     * @returns {Promise<{status: number, version: (string|null), data: (Object|null)}>} The HTTP
     *     status, the row version when the answer has one, and the data.
     * @throws {Error} As request does.
     */
    function send(options) {
        return callLibrary('send', options);
    }

    /**
     * Reads every page of a long answer, such as the rows of a list.
     * @param {Object} options path, which must have $top in it, timeoutSeconds, and site. With
     *     no site, the read is of the site the app is open on.
     * @returns {Promise<Array<Object>>} The rows of every page, in the order SharePoint gave them.
     * @throws {Error} As request does.
     */
    function readAll(options) {
        return callLibrary('readAll', options);
    }

    /**
     * Returns a value as quoted and encoded text for an address, such as 'O''Brien%20%26%20Sons'.
     * Use it for every text value in a filter. It is the shared SharePoint library's function.
     * @param {*} value The value. An empty value gives ''.
     * @returns {string} The quoted and encoded text. Do not encode it again.
     * @throws {Error} With kind not-sent and userMessage, when the text has a character that
     *     cannot be put into an address, such as half of an emoji.
     */
    function quoted(value) {
        try { return SPDev.quoted(value); } catch (failure) { throw explained(failure); }
    }

    /**
     * Returns the ID of a row or a person as a whole number above 0, so that it cannot change
     * the meaning of an address. It is the shared SharePoint library's function.
     * @param {*} value The ID, as a number or as text that holds one.
     * @returns {number} The ID.
     * @throws {Error} With kind not-sent and userMessage, when the value is not a whole number above 0.
     */
    function idOf(value) {
        try { return SPDev.idOf(value); } catch (failure) { throw explained(failure); }
    }

    /**
     * Builds the part of an address that finds a list by its own address and not by its title.
     * It is the shared SharePoint library's function.
     * @param {Object} options list (the list's address after the site address, such as
     *     /Lists/tmPeople), rest (what follows the list, such as /items), query (query options,
     *     already encoded), and site. With no site, the list is on the site the app is open on.
     * @returns {string} The path for request, send, or readAll, which starts with /_api/.
     * @throws {Error} With kind not-sent and userMessage, when the list address is not in that
     *     form, or when the app has not started.
     */
    function listPath(options) {
        try { return SPDev.listPath(optionsWithSite(options)); } catch (failure) { throw explained(failure); }
    }

    // ### Lists, Columns, and Permissions ###

    // Calls one function of a part of the shared SharePoint library. It starts the app first,
    // so that a call with no site finds the site the app is open on.
    function callPart(part, name, options) {
        return start().then(function () { return withExplanation(SPDev[part][name](optionsWithSite(options))); });
    }

    /**
     * Says whether the signed-in person has one permission on a site or on a list. It only tells
     * a screen what to offer. SharePoint decides what is allowed.
     * @param {Object} options kind, the name of the permission, such as ManageLists; list, the
     *     list's address after the site address, or none for the site itself; and site. With no
     *     site, the question is about the site the app is open on.
     * @returns {Promise<boolean>} True when the person has the permission.
     * @throws {Error} As request does.
     */
    function hasPermission(options) {
        return callPart('permissions', 'read', options).then(function (mask) {
            return SPDev.permissions.has(mask, options.kind);
        });
    }

    /**
     * The lists and columns of a site: read, columns, create, change, createColumn, changeColumn,
     * access, setMemberLevel, recycle, and recycleEmpty. Each one is the function of the same
     * name in the shared SharePoint library, with its options and its results. With no site, it
     * works on the site the app is open on. A failure has userMessage, as request gives it.
     */
    var lists = {};
    ['read', 'columns', 'create', 'change', 'createColumn', 'changeColumn', 'access', 'setMemberLevel', 'recycle', 'recycleEmpty'].forEach(function (name) {
        lists[name] = function (options) { return callPart('lists', name, options); };
    });

    // ### The Directory ###

    /**
     * Says whether a text has the form of one person's account, such as pat@example.org. It is
     * the shared SharePoint library's function.
     * @param {*} value The text that a person typed, with no space around it.
     * @returns {boolean} True for one address in the form of an email address.
     */
    function isAccount(value) {
        return SPDev.people.isSignInName(value);
    }

    /**
     * Reads one person's details from the organization's directory, through SharePoint. It
     * changes nothing, and the app keeps nothing of it.
     * @param {Object} options account, the person's account, such as pat@example.org.
     * @returns {Promise<({account: string, name: string, email: string, jobTitle: string, department: string, phone: string, picture: string}|null)>}
     *     The details, with '' for each one that the directory does not have, or null when it has
     *     no such person. picture is the address of their picture on SharePoint's own picture
     *     page, or '' for a person with none. Use it only as the address of an image.
     * @throws {Error} As request does. Of the kind not-sent, when the account is not in that form.
     */
    function directoryPerson(options) {
        return callPart('people', 'profile', options).then(function (found) {
            if (!found) { return null; }
            return {
                account: found.signInName, name: found.name, email: found.email, jobTitle: found.jobTitle,
                department: found.department, phone: found.phone,
                picture: found.hasPicture ? SPDev.people.pictureAddress({ site: appSite, account: found.email || found.signInName }) : ''
            };
        });
    }

    // ### Microsoft Graph ###

    /**
     * Gives the ID of the Microsoft 365 group that the site is connected to. Its calendar is the
     * group calendar.
     * @returns {Promise<string>} The ID, or '' for a site with no group.
     * @throws {Error} As request does.
     */
    function groupId() {
        return start().then(function () {
            return request({ path: '/_api/site?$select=GroupId' });
        }).then(function (data) {
            var id = text(data && data.GroupId);
            return GROUP_ID.test(id) && !NO_GROUP.test(id) ? id.toLowerCase() : '';
        });
    }

    // Reads or writes the count of unfinished visits in the browser's storage for the tab. Gives
    // null when the browser refuses the storage.
    function unfinished(count) {
        var name = UNFINISHED_NAME + appSite;
        try {
            if (count === undefined) { return Number(window.sessionStorage.getItem(name)) || 0; }
            if (count > 0) { window.sessionStorage.setItem(name, String(count)); } else { window.sessionStorage.removeItem(name); }
            return count;
        } catch (refused) {
            return null;
        }
    }

    // Gives the count of unfinished visits before this one.
    function earlierUnfinished() {
        if (unfinishedVisits === null) { unfinishedVisits = unfinished() || 0; }
        return unfinishedVisits;
    }

    // Calls one function of the library's Microsoft Graph part. It first waits for the token, because
    // only that wait can make SharePoint reload the page. During the wait, the tab's storage has a
    // count, which stays there when the page is reloaded, so the next visit knows about it. limit is
    // the count at which this call is no longer made.
    function callGraph(name, options, limit) {
        var given = options || {};
        return start().then(function () {
            if (earlierUnfinished() >= limit) {
                var stopped = problem('not-available', RELOADS_MESSAGE);
                stopped.service = SERVICES[1];
                throw stopped;
            }
            // Without the count, no visit would know that the one before it was reloaded. The page could
            // then reload again and again, so the app asks for no picture by itself.
            if (unfinished(earlierUnfinished() + 1) === null && limit === PICTURE_LIMIT) { return ''; }
            function end() { unfinishedVisits = 0; unfinished(0); }
            // The library keeps the token for a minute, so the call after this wait uses the same one.
            return withExplanation(SPDev.graph.permissions({ timeoutSeconds: given.timeoutSeconds }).then(function (names) {
                end();
                return name === 'permissions' ? names : SPDev.graph[name](given);
            }, function (error) { end(); throw error; }));
        });
    }

    /**
     * Microsoft Graph, Microsoft's service for what is outside SharePoint, such as Outlook
     * calendars: read, permissions, and picture. Each one is the function of the same name in the
     * shared SharePoint library, with its options and its results, and each one only reads. A
     * failure has userMessage, as request gives it. The kind not-available means that the page cannot
     * get a token, and a screen then works without Microsoft Graph. A call can make SharePoint
     * reload the page, so a screen calls it only when the person needs what it gives. After two
     * visits in a row that ended that way, every call gives an error of the kind not-available until
     * the tab closes.
     */
    var graph = {};
    ['read', 'permissions', 'picture'].forEach(function (name) {
        graph[name] = function (options) { return callGraph(name, options, UNFINISHED_LIMIT); };
    });

    /**
     * Gives the signed-in person's picture from Microsoft Graph, for when the one from SharePoint
     * does not load. The app calls it while it starts, so it asks for nothing when the visit
     * before this one in the tab ended while the page waited for a token, or when the browser does
     * not let the app keep the count that would show that.
     * @returns {Promise<string>} The picture as the address of an image, or '' when there is none.
     * @throws {Error} As graph.picture does.
     */
    function otherPicture() {
        return callGraph('picture', {}, PICTURE_LIMIT);
    }

    /**
     * Says whether the visit before this one in the tab ended while the page waited for a token
     * for Microsoft Graph. A screen that the person used then is empty again, and can say why. Use
     * it after the app has started.
     * @returns {boolean} True when that visit ended that way, and no wait has ended well since.
     */
    function leftWhileWaiting() {
        return earlierUnfinished() > 0;
    }

    // ### A Person's Own Choices ###

    // Tells the console once that choices are kept only until this page closes. The line names
    // no person, no site, and no choice.
    function sayMemoryOnce() {
        if (saidMemory) { return; }
        saidMemory = true;
        console.warn('TrackMaster cannot use this browser\'s own database (IndexedDB), ' +
            'so it keeps a person\'s choices only until this page closes.');
    }

    // Keeps every choice in this page only from now on, because the browser has no database
    // or refuses to open it.
    function useMemory() {
        usesMemory = true;
        sayMemoryOnce();
    }

    // Opens the database, once, and creates its object store the first time. Resolves with the
    // database, or with null when the browser has no database or refuses to open it.
    function openDatabase() {
        if (usesMemory) { return Promise.resolve(null); }
        if (!databaseLoad) {
            databaseLoad = new Promise(function (resolve) {
                var opening;
                try {
                    opening = window.indexedDB.open(PROFILE_DATABASE, 1);
                } catch (refused) {
                    resolve(null);
                    return;
                }
                opening.addEventListener('upgradeneeded', function () {
                    if (!opening.result.objectStoreNames.contains(PROFILE_STORE)) {
                        opening.result.createObjectStore(PROFILE_STORE);
                    }
                });
                opening.addEventListener('success', function () {
                    var database = opening.result;
                    // The browser closes the database when a person clears the site's data. The next
                    // call opens it again.
                    var forget = function () { databaseLoad = null; };
                    database.addEventListener('versionchange', function () { database.close(); forget(); });
                    database.addEventListener('close', forget);
                    resolve(database);
                });
                opening.addEventListener('error', function () { resolve(null); });
                opening.addEventListener('blocked', function () { resolve(null); });
            }).then(function (database) {
                if (!database) { useMemory(); }
                return database;
            });
        }
        return databaseLoad;
    }

    // Returns a copy of a value, as the database keeps one. The browser throws DataCloneError
    // for a value that is not data, such as a function.
    function copyOfValue(value) {
        if (typeof structuredClone === 'function') { return structuredClone(value); }
        if (typeof value === 'function' || typeof value === 'symbol') {
            var notData = new Error('The value is not data.');
            notData.name = 'DataCloneError';
            throw notData;
        }
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    // The error for a choice whose value the browser cannot copy.
    function valueIsNotData() {
        return mistake(problem('not-sent', 'TrackMaster did not keep a choice, because its value must be ' +
            'data, such as text, a number, or a list.'));
    }

    // Does one thing with one choice in the page's own memory: get, set, remove, has, or
    // mark-removed. It keeps and gives a copy, as the database does, so a screen works the same
    // either way. mark-removed keeps the REMOVED marker, which stands for a choice that was
    // removed in this page while the database still holds it: has says yes, and get gives
    // undefined. set gives false, because the value is gone when the page closes.
    function inMemory(action, key, value) {
        var keyText = JSON.stringify(key);
        if (action === 'set') {
            var copy;
            try { copy = copyOfValue(value); } catch (failure) { throw valueIsNotData(); }
            keptUntilPageCloses[keyText] = copy;
            return false;
        }
        if (action === 'remove') { delete keptUntilPageCloses[keyText]; return undefined; }
        if (action === 'mark-removed') { keptUntilPageCloses[keyText] = REMOVED; return undefined; }
        var kept = Object.prototype.hasOwnProperty.call(keptUntilPageCloses, keyText);
        if (action === 'has') { return kept; }
        return kept && keptUntilPageCloses[keyText] !== REMOVED ? copyOfValue(keptUntilPageCloses[keyText]) : undefined;
    }

    // Does one thing with one choice in the database: get, set, or remove. Resolves with the
    // value for get, with true for set, and with undefined for remove.
    function inDatabase(database, action, key, value) {
        return new Promise(function (resolve, reject) {
            var transaction = database.transaction(PROFILE_STORE, action === 'get' ? 'readonly' : 'readwrite');
            var store = transaction.objectStore(PROFILE_STORE);
            var asked = action === 'get' ? store.get(key) : (action === 'set' ? store.put(value, key) : store.delete(key));
            transaction.addEventListener('complete', function () {
                if (action === 'get') { resolve(asked.result); } else { resolve(action === 'set' ? true : undefined); }
            });
            transaction.addEventListener('abort', function () { reject(transaction.error || new Error('The browser stopped the change.')); });
        });
    }

    // Does one thing with one choice of the signed-in person on this site. A choice that the
    // database refuses to keep, for a reason such as a full disk, is kept in the page's own
    // memory until the page closes. A choice that the database refuses to remove is marked as
    // removed in memory until the page closes, so a read of it gives nothing. The database
    // stays open, so the other choices are still read from it.
    function withChoice(action, name, value) {
        if (typeof name !== 'string' || !PROFILE_NAME.test(name)) {
            return Promise.reject(mistake(problem('not-sent', 'TrackMaster did not read or keep a choice, because its ' +
                'name must have letters, digits, hyphens, and periods only, such as current-team.')));
        }
        return start().then(function () {
            // The key has the site and the person, so that two sites, or two people who use one
            // browser, do not share choices.
            var key = [appSite, signedIn.id, name];
            return openDatabase().then(function (database) {
                if (!database) { return inMemory(action, key, value); }
                if (action === 'get' && inMemory('has', key)) { return inMemory('get', key); }
                if (action === 'remove') { inMemory('remove', key); }
                return inDatabase(database, action, key, value).then(function (result) {
                    // The database has the value now, so the copy in memory is no longer needed.
                    if (action === 'set') { inMemory('remove', key); }
                    return result;
                }, function (failure) {
                    // A value that the browser cannot copy, such as a function, is the caller's mistake.
                    if (failure && failure.name === 'DataCloneError') { throw valueIsNotData(); }
                    // The browser refused for another reason, such as a full disk.
                    sayMemoryOnce();
                    if (action === 'remove') { inMemory('mark-removed', key); return undefined; }
                    return inMemory(action, key, value);
                });
            });
        });
    }

    /**
     * A person's own choices, such as the current team, kept in the browser's own database
     * (IndexedDB) under the name trackmaster:profile. Each choice is kept for one site and one
     * person. When the browser has no database or refuses to open it, the choices are kept until
     * the page closes, and the browser console gets one line that says so. When the database
     * refuses to keep or to remove one choice, that choice is kept, or stays removed, until the
     * page closes, and the others stay in the database. Never keep a password,
     * a key, or any other secret here, and keep nothing about another person.
     * Each function starts the app first when that has not happened yet.
     */
    var profile = {
        /**
         * Reads one choice.
         * @param {string} name The name of the choice: letters, digits, hyphens, and periods,
         *     such as current-team.
         * @returns {Promise<*>} The value, or undefined when the person has not made the choice
         *     on this site in this browser.
         * @throws {Error} The promise is rejected with an Error that has userMessage, when the
         *     name is not in that form, or when the app cannot start.
         */
        get: function (name) { return withChoice('get', name); },
        /**
         * Keeps one choice.
         * @param {string} name The name of the choice, as for get.
         * @param {*} value The value: text, a number, true or false, a date, or a list or an
         *     object of those.
         * @returns {Promise<boolean>} True when the browser has the choice for the next visit.
         *     False when it is kept only until the page closes.
         * @throws {Error} As get does. Also when the value is not data, such as a function.
         */
        set: function (name, value) { return withChoice('set', name, value); },
        /**
         * Removes one choice.
         * @param {string} name The name of the choice, as for get.
         * @returns {Promise<undefined>} Resolves when the choice is gone. A choice that was
         *     never kept is not an error.
         * @throws {Error} As get does.
         */
        remove: function (name) { return withChoice('remove', name); }
    };

    TrackMaster.core.start = start;
    TrackMaster.core.site = site;
    TrackMaster.core.me = me;
    TrackMaster.core.siteTitle = siteTitle;
    TrackMaster.core.request = request;
    TrackMaster.core.send = send;
    TrackMaster.core.readAll = readAll;
    TrackMaster.core.quoted = quoted;
    TrackMaster.core.idOf = idOf;
    TrackMaster.core.listPath = listPath;
    TrackMaster.core.hasPermission = hasPermission;
    TrackMaster.core.lists = lists;
    TrackMaster.core.isAccount = isAccount;
    TrackMaster.core.directoryPerson = directoryPerson;
    TrackMaster.core.groupId = groupId;
    TrackMaster.core.graph = graph;
    TrackMaster.core.otherPicture = otherPicture;
    TrackMaster.core.leftWhileWaiting = leftWhileWaiting;
    TrackMaster.core.notSent = notSent;
    TrackMaster.core.problem = problem;
    TrackMaster.core.profile = profile;
})();
