/*
This file is part of TrackMaster
src/app/parts/core.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The parts of the app that every screen uses and that draw nothing. This file has
         TrackMaster.core.text, which turns any value into text before a screen shows it.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.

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
     *     Any other object gives '', and so does a list that is inside more than five other lists.
     *     The browser console then gets one line that names no value. The function never throws.
     */
    function text(value) {
        return textAt(value, 0);
    }

    TrackMaster.core.text = text;
})();
