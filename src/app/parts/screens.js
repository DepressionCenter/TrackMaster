/*
This file is part of TrackMaster
src/app/parts/screens.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-14
Last Modified: 2026-12-17
Summary: The table of screens, the address of each screen, and the browser's Back button. A source
         file adds its screens with TrackMaster.screens.add, and the shell builds the sidebar, the
         More and Settings screens, and the addresses from the table. The browser's address shows
         #tm/ and then the screen's address, such as #tm/person/214, so a screen can be bookmarked,
         sent to a colleague, and reached with the Back button.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       This file draws nothing. The shell in ui.js draws the screens.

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

    // The browser's address shows this and then the screen's address, such as #tm/person/214.
    var PREFIX = '#tm/';
    // The address of a screen in the table: words of lowercase letters and digits joined with
    // hyphens, and parts joined with slashes, such as settings/list-setup.
    var ADDRESS = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
    // One part of an address that a person opens or that a link names. It can hold a row
    // number, such as 214 in person/214. Nothing else can be in it, so an address never holds
    // markup, a query, or a script.
    var OPEN_PART = /^[A-Za-z0-9_.-]{1,100}$/;
    // The address of the screen that opens when the browser's address names no screen.
    var HOME = 'home';
    // Where a screen's button or link goes: the sidebar, the More screen, the Settings screen,
    // or nowhere, for a screen that is opened only from another screen.
    var PLACES = ['sidebar', 'more', 'settings', 'none'];
    // The places whose screen lists its entries as links. Only these can link to a page of SharePoint.
    var LINK_PLACES = ['more', 'settings'];
    // The address of a page of SharePoint itself, after the site address, such as
    // /_layouts/15/RecycleBin.aspx?view=5. It names no other site and leaves no folder.
    var SITE_PAGE = /^\/_layouts\/15\/[A-Za-z]+\.aspx(?:\?[A-Za-z0-9=&]+)?$/;
    // The name of a file in TrackMaster.loadFile, such as trackmaster-migration.js.
    var FILE_NAME = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.js$/;
    // The phases of the implementation plan, for a screen that is not built yet.
    var PHASE_MIN = 1;
    var PHASE_MAX = 12;

    // The entries of the table, by address.
    var table = {};
    // The functions to call when the table or the browser's address changes.
    var listeners = [];
    // True once the function that answers the browser's Back button is in place.
    var watchesAddress = false;

    // ### Checks of an Entry ###

    // Builds the Error for a wrong call of add. It names the mistake for the developer. A screen
    // is added by the app's own code, so the message never reaches a person.
    function wrongEntry(reason) {
        return new Error('TrackMaster.screens.add did not add the screen, because ' + reason);
    }

    // Returns the checked and frozen copy of an entry, or throws.
    function checkedEntry(screen) {
        if (screen === null || typeof screen !== 'object') { throw wrongEntry('a screen must be an object.'); }
        if (typeof screen.address !== 'string' || !ADDRESS.test(screen.address)) {
            throw wrongEntry('the address must have words of lowercase letters and digits, joined with hyphens ' +
                'and slashes, such as settings/list-setup.');
        }
        if (typeof screen.title !== 'string' || !screen.title.trim()) { throw wrongEntry('the screen needs a title.'); }
        var place = screen.place === undefined ? 'none' : screen.place;
        if (PLACES.indexOf(place) === -1) { throw wrongEntry('the place must be sidebar, more, settings, or none.'); }
        if (screen.icon !== undefined && (typeof screen.icon !== 'string' || !TrackMaster.ui.hasIcon(screen.icon))) {
            throw wrongEntry('the icon must be the name of an icon in the table of icons, such as person-plus.');
        }
        ['about', 'group'].forEach(function (name) {
            if (screen[name] !== undefined && (typeof screen[name] !== 'string' || !screen[name].trim())) {
                throw wrongEntry('its ' + name + ' must be text.');
            }
        });
        var order = screen.order === undefined ? 0 : screen.order;
        if (typeof order !== 'number' || !isFinite(order)) { throw wrongEntry('the order must be a number.'); }
        if (screen.file !== undefined && (typeof screen.file !== 'string' || !FILE_NAME.test(screen.file))) {
            throw wrongEntry('the file must be the name of a file in the scripts folder, such as trackmaster-migration.js.');
        }
        if (screen.sitePage !== undefined) {
            if (typeof screen.sitePage !== 'string' || !SITE_PAGE.test(screen.sitePage)) {
                throw wrongEntry('the site page must be the address of a page of SharePoint after the site address, ' +
                    'such as /_layouts/15/RecycleBin.aspx?view=5.');
            }
            if (LINK_PLACES.indexOf(place) === -1) { throw wrongEntry('only a screen in more or settings can have a site page.'); }
        }
        var hasView = typeof screen.view === 'function';
        var hasPhase = screen.phase !== undefined;
        if (hasPhase && (!Number.isInteger(screen.phase) || screen.phase < PHASE_MIN || screen.phase > PHASE_MAX)) {
            throw wrongEntry('the phase of a screen that is not built yet must be a whole number from ' +
                PHASE_MIN + ' to ' + PHASE_MAX + '.');
        }
        if (!hasView && !hasPhase) { throw wrongEntry('the screen needs a view, or the phase it is planned for.'); }
        return Object.freeze({
            address: screen.address,
            title: screen.title.trim(),
            about: screen.about,
            group: screen.group,
            icon: screen.icon,
            place: place,
            order: order,
            siteOwnersOnly: screen.siteOwnersOnly === true,
            file: screen.file,
            // Once the screen is built, its link opens the screen.
            sitePage: hasView ? undefined : screen.sitePage,
            view: hasView ? screen.view : null,
            phase: hasPhase ? screen.phase : null
        });
    }

    // ### The Table ###

    // Calls every listener. A listener that throws stops nothing else.
    function tellListeners() {
        listeners.slice().forEach(function (listener) {
            try { listener(); } catch (failure) { console.error('TrackMaster: a listener of the table of screens failed. ' + failure); }
        });
    }

    /**
     * Adds one screen to the table of screens, or replaces the screen that has the same address.
     * A later phase replaces the entry of a screen that is not built yet by adding a screen with
     * the same address, so it changes no shared file. The sidebar and the More and Settings
     * screens show the change at once.
     * @param {Object} screen The entry.
     * @param {string} screen.address The address alone, such as settings/list-setup: words of
     *     lowercase letters and digits, joined with hyphens and slashes. A person opens a row of
     *     the screen by adding its number, such as person/214. The screen's view then gets the
     *     parts after its address, such as ['214'].
     * @param {string} screen.title The title that the sidebar, a link, and the screen itself show.
     * @param {string} [screen.about] A few words on what the screen is for, which More and
     *     Settings show under its title, such as "Schools, departments, and partners".
     * @param {string} [screen.group] The heading that More or Settings shows the screen under,
     *     such as Records.
     * @param {string} [screen.icon] The name of the icon in the table of icons, such as people.
     * @param {string} [screen.place] Where the screen's button or link goes: sidebar, more,
     *     settings, or none. The default is none, for a screen opened from another screen.
     * @param {number} [screen.order] The order among the entries of the same place, smallest
     *     first. Entries with the same order are in the order of their titles.
     * @param {boolean} [screen.siteOwnersOnly] True to hide the screen from everyone who is not
     *     a site owner, and to show "Only site owners can open this screen." to a person who
     *     types its address. SharePoint permissions still decide what a person can change.
     * @param {string} [screen.file] A file that TrackMaster.loadFile loads before the screen
     *     shows, such as trackmaster-migration.js.
     * @param {string} [screen.sitePage] A page of SharePoint itself that does the work of the
     *     screen, as its address after the site address, such as /_layouts/15/RecycleBin.aspx?view=5.
     *     More or Settings then links to that page, in a new tab, until the screen has a view.
     * @param {Function} [screen.view] The Preact component that shows the screen. It gets four
     *     properties: address, the full address that was opened; parts, the parts after the
     *     entry's address; person, the signed-in person as TrackMaster.core.me gives them; and
     *     entry, this entry.
     * @param {number} [screen.phase] For a screen that is not built yet, the phase of the
     *     implementation plan it is planned for, from 1 to 12. The screen then shows one line
     *     that says so. An entry needs a view or a phase.
     * @returns {undefined} Nothing.
     * @throws {Error} When the entry is not in that form. The message names the mistake, for
     *     the developer who adds the screen.
     */
    function add(screen) {
        var entry = checkedEntry(screen);
        table[entry.address] = entry;
        tellListeners();
    }

    /**
     * Gives the entry of a screen by its address alone.
     * @param {string} address The address, such as settings/list-setup.
     * @returns {(Object|null)} The entry, as add froze it, or null when the table has none.
     */
    function find(address) {
        return typeof address === 'string' && Object.prototype.hasOwnProperty.call(table, address) ? table[address] : null;
    }

    /**
     * Gives the entries of one place, in their order.
     * @param {string} place sidebar, more, settings, or none.
     * @returns {Array<Object>} The entries, smallest order first, and by title among equal orders.
     */
    function entries(place) {
        return Object.keys(table).map(function (address) { return table[address]; })
            .filter(function (entry) { return entry.place === place; })
            .sort(function (one, other) {
                if (one.order !== other.order) { return one.order - other.order; }
                return one.title < other.title ? -1 : (one.title > other.title ? 1 : 0);
            });
    }

    // ### The Browser's Address ###

    // Returns the parts of an address, such as ['person', '214'], or null when a part is not
    // in the allowed form.
    function partsOf(address) {
        if (typeof address !== 'string' || !address) { return null; }
        var parts = address.split('/');
        for (var i = 0; i < parts.length; i++) {
            if (!OPEN_PART.test(parts[i])) { return null; }
        }
        return parts;
    }

    // What current gives for an address that names no screen.
    function unknown(address) {
        return { address: address, entry: null, parts: [] };
    }

    /**
     * Reads the screen that the browser's address names. The hash of the address is #tm/ and
     * then the screen's address. An address with no hash, or with a hash that does not start
     * with #tm/, names Home.
     * @returns {{address: string, entry: (Object|null), parts: Array<string>}} The address
     *     that was opened, such as person/214; the entry of the screen, which is the entry
     *     whose address is the longest start of the opened address, or null when no entry
     *     matches; and the parts of the opened address after the entry's address, such as
     *     ['214']. For an address that is not in the allowed form, address is '' and entry is
     *     null, so nothing that was typed is shown anywhere.
     */
    function current() {
        var hash = window.location.hash;
        if (typeof hash !== 'string' || hash.indexOf(PREFIX) !== 0) {
            return { address: HOME, entry: find(HOME), parts: [] };
        }
        var rest = hash.slice(PREFIX.length);
        try { rest = decodeURIComponent(rest); } catch (notEncoded) { return unknown(''); }
        var parts = partsOf(rest);
        if (!parts) { return unknown(''); }
        for (var count = parts.length; count >= 1; count--) {
            var entry = find(parts.slice(0, count).join('/'));
            if (entry) { return { address: rest, entry: entry, parts: parts.slice(count) }; }
        }
        return unknown(rest);
    }

    // Returns an address without the #tm/ that the browser shows, or null when the address is
    // not in the allowed form. It takes either form, such as person/214 or #tm/person/214.
    function addressAlone(address) {
        if (typeof address !== 'string') { return null; }
        var alone = address.indexOf(PREFIX) === 0 ? address.slice(PREFIX.length) : address;
        return partsOf(alone) ? alone : null;
    }

    /**
     * Gives the address of a screen as a link needs it, such as #tm/person/214.
     * @param {string} address The address alone, such as person/214, or the form the browser
     *     shows, such as #tm/person/214.
     * @returns {string} The address for the href of a link.
     * @throws {Error} When the address is not in the allowed form: parts of letters, digits,
     *     hyphens, underscores, and periods, joined with slashes.
     */
    function href(address) {
        var alone = addressAlone(address);
        if (alone === null) {
            throw new Error('TrackMaster.screens.href was given an address that is not in the allowed form.');
        }
        return PREFIX + alone;
    }

    /**
     * Opens a screen by its address. The browser's address changes, so the Back button returns
     * to the screen before it.
     * @param {string} address The address alone, such as person/214, or the form the browser
     *     shows, such as #tm/person/214.
     * @returns {undefined} Nothing.
     * @throws {Error} When the address is not in the allowed form, as href does.
     */
    function open(address) {
        window.location.hash = href(address);
    }

    /**
     * Calls a function whenever the table of screens or the browser's address changes, so that
     * the shell draws the screen the address names. The function gets no value; it calls
     * current for the screen.
     * @param {Function} listener The function to call.
     * @returns {Function} A function that stops the calls.
     */
    function onChange(listener) {
        if (typeof listener !== 'function') { throw new Error('TrackMaster.screens.onChange needs a function.'); }
        if (!watchesAddress) {
            watchesAddress = true;
            window.addEventListener('hashchange', tellListeners);
        }
        listeners.push(listener);
        return function () {
            var index = listeners.indexOf(listener);
            if (index !== -1) { listeners.splice(index, 1); }
        };
    }

    /**
     * Says whether the screen of an entry is open, or a screen inside it, such as
     * settings/list-setup for the Settings entry. The sidebar marks that entry's link.
     * @param {Object} entry An entry of the table.
     * @param {string} address The address that was opened, as current gives it.
     * @returns {boolean} True when the address is the entry's address or starts with it and a slash.
     */
    function isOpen(entry, address) {
        if (!entry || typeof address !== 'string') { return false; }
        return address === entry.address || address.indexOf(entry.address + '/') === 0;
    }

    // ### The Screens of Phase 1 ###

    // The screens that later phases build. Each one shows that it is not built yet, with the
    // phase it is planned for. A later phase replaces an entry by adding a screen with the same
    // address. The sidebar has Home, People, Peer-to-Peer, Consultations, Events, Programs,
    // Calendar, Files, Reports, and More, and Settings for site owners. ui.js adds More and
    // Settings, which list the entries of their places as links.
    var PLANNED = [
        { address: 'home', title: 'Home', icon: 'house-door', place: 'sidebar', order: 10, phase: 2 },
        { address: 'people', title: 'People', icon: 'people', place: 'sidebar', order: 20, phase: 3 },
        { address: 'peer-to-peer', title: 'Peer-to-Peer', icon: 'mortarboard', place: 'sidebar', order: 30, phase: 5 },
        { address: 'consultations', title: 'Consultations', icon: 'chat-left-text', place: 'sidebar', order: 40, phase: 4 },
        { address: 'events', title: 'Events', icon: 'calendar-event', place: 'sidebar', order: 50, phase: 4 },
        { address: 'programs', title: 'Programs', icon: 'briefcase', place: 'sidebar', order: 60, phase: 5 },
        { address: 'calendar', title: 'Calendar', icon: 'calendar3', place: 'sidebar', order: 70, phase: 10 },
        { address: 'files', title: 'Files', icon: 'folder2-open', place: 'sidebar', order: 80, phase: 10 },
        { address: 'reports', title: 'Reports', icon: 'bar-chart', place: 'sidebar', order: 90, phase: 9 },
        { address: 'organizations', title: 'Organizations', about: 'Schools, departments, and partners', group: 'Records', icon: 'building', place: 'more', order: 10, phase: 3 },
        { address: 'referrals', title: 'Referrals', about: 'People sent from one team to another', group: 'Records', icon: 'signpost-2', place: 'more', order: 20, phase: 4 },
        { address: 'publications', title: 'Publications', about: 'Papers and talks, with their authors', group: 'Records', icon: 'book', place: 'more', order: 30, phase: 7 },
        { address: 'email-tracker', title: 'Email tracker', about: 'Emails you record for people and groups', group: 'Records', icon: 'envelope', place: 'more', order: 40, phase: 11 },
        { address: 'form-review', title: 'Form review', about: 'New form answers to check', group: 'Records', icon: 'clipboard-check', place: 'more', order: 50, phase: 8 },
        { address: 'groups', title: 'Groups and communities', about: 'Groups, and who belongs to each one', group: 'Records', icon: 'diagram-3', place: 'more', order: 60, phase: 7 },
        { address: 'add-people', title: 'Add people in bulk', about: 'Paste a list of names or email addresses', group: 'Bulk entry', icon: 'person-plus', place: 'more', order: 70, phase: 6 },
        { address: 'import', title: 'Import', about: 'Add rows from a spreadsheet', group: 'Bulk entry', icon: 'box-arrow-in-down', place: 'more', order: 80, phase: 6 },
        { address: 'grid-entry', title: 'Grid entry', about: 'Type several rows at once', group: 'Bulk entry', icon: 'grid-3x3', place: 'more', order: 90, phase: 6 },
        { address: 'recycle-bin', title: 'Recycle bin', about: 'Restore something that was deleted', group: 'This site', icon: 'trash', place: 'more', order: 100, sitePage: '/_layouts/15/RecycleBin.aspx?view=5', phase: 8 },
        { address: 'settings/list-setup', title: 'List setup', about: 'Create the lists on this site, or add what is missing', icon: 'list-check', place: 'settings', order: 10, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/site-check', title: 'Site check', about: 'See what works on this site', icon: 'check2-square', place: 'settings', order: 20, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/migration', title: 'Migration from TrackMaster 1.0', about: 'Copy the rows of the old lists to the new lists', icon: 'box-arrow-in-right', place: 'settings', order: 30, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/teams', title: 'Teams', about: 'Change the leader and the members of a team', icon: 'person-badge', place: 'settings', order: 40, siteOwnersOnly: true, phase: 11 },
        { address: 'settings/field-settings', title: 'Field settings', about: 'Choose what each team sees on a form', icon: 'ui-radios', place: 'settings', order: 50, siteOwnersOnly: true, phase: 11 },
        { address: 'settings/reminder-rules', title: 'Reminder rules', about: 'Choose when TrackMaster adds a to-do', icon: 'bell', place: 'settings', order: 60, siteOwnersOnly: true, phase: 8 },
        { address: 'settings/cleanup', title: 'Cleanup', about: 'Remove old rows', icon: 'trash', place: 'settings', order: 70, siteOwnersOnly: true, phase: 8 },
        { address: 'settings/research-terms-and-tags', title: 'Research terms and tags', about: 'Change the terms and tags people choose from', icon: 'tags', place: 'settings', order: 80, siteOwnersOnly: true, phase: 7 },
        { address: 'settings/email-address-endings', title: 'Email address endings', about: 'Match email addresses to organizations', icon: 'at', place: 'settings', order: 90, siteOwnersOnly: true, phase: 6 },
        { address: 'settings/automation-requests', title: 'Automation requests', about: 'See what TrackMaster asked Power Automate to do', icon: 'lightning', place: 'settings', order: 100, siteOwnersOnly: true, phase: 11 }
    ];

    TrackMaster.screens = {
        add: add,
        find: find,
        entries: entries,
        current: current,
        href: href,
        open: open,
        onChange: onChange,
        isOpen: isOpen,
        home: HOME,
        prefix: PREFIX
    };

    PLANNED.forEach(add);
})();
