/*
This file is part of TrackMaster
src/app/parts/data.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Reading and saving the rows of a list. This file has TrackMaster.data.rows, row, add,
         save, and recycle. Each one checks every name and value before it builds an address,
         and sends its request through TrackMaster.core.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       A list is named by the last part of its address, such as tmPeople for /Lists/tmPeople.
       The app finds a list by its address and never by its title, which a site owner can change.
       A change always sends the version of the row that the person started from, so that it
       never replaces what another person saved in the meantime.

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

    // ### Load Configuration ###

    // The name of a list: letters and digits, starting with a letter, and at most 64 characters.
    // A name with a slash, a period, an apostrophe, or a space could change the address of a request.
    var LIST_NAME = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
    // The internal name of a column, such as FollowUpDate.
    var COLUMN_NAME = /^[A-Za-z0-9_]+$/;
    // A column to read: a column name, or a column of the row that a lookup or person column
    // points to, such as Manager/Title.
    var SELECT_NAME = /^[A-Za-z0-9_]+(\/[A-Za-z0-9_]+)?$/;
    // The order of the rows: a column name, with " desc" after it for the reverse order.
    var ORDER_BY = /^([A-Za-z0-9_]+)( desc)?$/;
    // The comparisons a condition may use.
    var COMPARISONS = ['eq', 'ne', 'gt', 'ge', 'lt', 'le'];
    // What a read of rows may ask for. Any other name is refused, so that a misspelled one,
    // such as "were", cannot turn a read of some rows into a read of every row.
    var QUERY_NAMES = ['select', 'where', 'orderBy', 'top'];
    // SharePoint gives at most this many rows in one page.
    var PAGE_SIZE_MAX = 5000;
    // A number as it goes into a filter: digits, with an optional minus sign and decimal part.
    // A very large or very small number is written by the browser with an exponent, and is refused.
    var NUMBER_TEXT = /^-?[0-9]+(\.[0-9]+)?$/;
    // The body of a change names no type, so this name cannot be a column of it.
    var TYPE_KEY = '__metadata';

    // ### Checks of Names and Values ###

    // True for an object written as { ... }, and false for a list, a date, or anything else.
    function isPlainObject(value) {
        if (value === null || typeof value !== 'object') { return false; }
        var parent = Object.getPrototypeOf(value);
        return parent === Object.prototype || parent === null;
    }

    // Returns the address of a list after the site address, such as /Lists/tmPeople.
    function listAddress(list) {
        if (typeof list !== 'string' || !LIST_NAME.test(list)) {
            throw core.notSent('the name of a list must have letters and digits only, start with a letter, ' +
                'and have at most 64 characters, such as tmPeople.');
        }
        return '/Lists/' + list;
    }

    // Returns $select for a list of columns, and $expand for each column of another row.
    function selectQuery(columns) {
        if (!Array.isArray(columns) || columns.length === 0) {
            throw core.notSent('a read needs the list of columns to read, such as [\'Id\', \'Title\'].');
        }
        var expands = [];
        columns.forEach(function (name) {
            if (typeof name !== 'string' || !SELECT_NAME.test(name)) {
                throw core.notSent('the name of a column must have letters, digits, and underscores only, ' +
                    'such as FollowUpDate, or Manager/Title for a column of another row.');
            }
            var slash = name.indexOf('/');
            // SharePoint wants the column of another row named in both places.
            if (slash !== -1 && expands.indexOf(name.slice(0, slash)) === -1) { expands.push(name.slice(0, slash)); }
        });
        return '$select=' + columns.join(',') + (expands.length > 0 ? '&$expand=' + expands.join(',') : '');
    }

    // Returns one value as it goes into a filter, already encoded.
    function valueInFilter(value) {
        if (value === null) { return 'null'; }
        if (typeof value === 'string') { return core.quoted(value); }
        if (typeof value === 'boolean') { return value ? '1' : '0'; }
        if (typeof value === 'number' && isFinite(value) && NUMBER_TEXT.test(String(value))) { return String(value); }
        if (value instanceof Date && !isNaN(value.getTime())) {
            // Such as datetime'2026-12-11T15:30:00.000Z', in UTC, with each colon encoded.
            return encodeURIComponent('datetime\'' + value.toISOString() + '\'');
        }
        throw core.notSent('the value of a condition must be text, a number, true or false, a date, or null.');
    }

    // Returns $filter for a list of conditions, joined with "and", or '' for no condition.
    function filterQuery(where) {
        if (where === undefined || where === null) { return ''; }
        if (!Array.isArray(where)) {
            throw core.notSent('the conditions of a read must be a list, such as ' +
                '[{ column: \'Status\', is: \'eq\', value: \'Done\' }].');
        }
        var conditions = where.map(function (condition) {
            if (!isPlainObject(condition) || typeof condition.column !== 'string' || !COLUMN_NAME.test(condition.column) ||
                    COMPARISONS.indexOf(condition.is) === -1) {
                throw core.notSent('each condition must be in the form { column: \'Status\', is: \'eq\', value: \'Done\' }, ' +
                    'with a column name, and with eq, ne, gt, ge, lt, or le.');
            }
            return condition.column + '%20' + condition.is + '%20' + valueInFilter(condition.value);
        });
        return conditions.length > 0 ? '$filter=' + conditions.join('%20and%20') : '';
    }

    // Returns $orderby for a column name with an optional " desc", or '' for no order.
    function orderQuery(orderBy) {
        if (orderBy === undefined || orderBy === null) { return ''; }
        var found = typeof orderBy === 'string' ? ORDER_BY.exec(orderBy) : null;
        if (!found) {
            throw core.notSent('the order of a read must be a column name, such as LastName, or LastName desc.');
        }
        return '$orderby=' + found[1] + (found[2] ? '%20desc' : '');
    }

    // Returns the page size of a read: the one asked for, or the largest one.
    function pageSize(top) {
        if (top === undefined || top === null) { return PAGE_SIZE_MAX; }
        if (typeof top !== 'number' || !Number.isInteger(top) || top < 1 || top > PAGE_SIZE_MAX) {
            throw core.notSent('the page size of a read must be a whole number from 1 to 5000.');
        }
        return top;
    }

    // Returns a copy of the values of a new row or a change, after checking each column name.
    function bodyOf(values) {
        if (!isPlainObject(values)) {
            throw core.notSent('the values of a row must be an object with column names, such as { Title: \'Example\' }.');
        }
        var body = {};
        Object.keys(values).forEach(function (name) {
            if (!COLUMN_NAME.test(name) || name === TYPE_KEY) {
                throw core.notSent('the name of a column must have letters, digits, and underscores only, such as FollowUpDate.');
            }
            body[name] = values[name];
        });
        return body;
    }

    // Returns the row version that a change sends. SharePoint replaces a row whatever its version
    // is when a change has no version or has *, so both are refused here.
    function versionToSend(version) {
        // A browser removes the spaces around the value of a header, so ' *' would arrive as *.
        if (typeof version !== 'string' || version.trim() === '' || version.trim() === '*') {
            throw core.notSent('a change needs the version of the row that the person started from.');
        }
        return version;
    }

    // Returns the path of the rows of a list, with a query.
    function rowsPath(list, query) {
        return core.listPath({ list: listAddress(list), rest: '/items', query: query });
    }

    // Returns the path of one row of a list, with an optional query.
    function rowPath(list, id, query) {
        return core.listPath({ list: listAddress(list), rest: '/items(' + core.idOf(id) + ')', query: query || '' });
    }

    // True for a row version that SharePoint gave.
    function isVersion(version) {
        return typeof version === 'string' && version !== '';
    }

    // Returns the parts of a row version that matter: the text between the double quotes,
    // without a W/ in front of them, and the number at its end, or null when it has none.
    // SharePoint writes a version as an ID and a number, such as "<ID>,3". A read with minimal
    // metadata gives the same version with another ID in front of the number.
    function versionParts(version) {
        var found = /^\s*(?:W\/)?"?(.*?)"?\s*$/.exec(String(version));
        var text = found ? found[1] : '';
        var number = /([0-9]+)$/.exec(text);
        return { text: text, number: number ? number[1] : null };
    }

    // True when two row versions are the same version. Two forms of one version, such as one
    // with W/ in front, count as the same. The numbers must match, and so must the IDs when
    // both versions have one, so that the version of another row never passes as this row's.
    function sameVersion(first, second) {
        if (first === second) { return true; }
        var one = versionParts(first);
        var other = versionParts(second);
        if (one.number === null || one.number !== other.number) { return false; }
        var oneHasId = one.text.indexOf(',') !== -1;
        var otherHasId = other.text.indexOf(',') !== -1;
        return !oneHasId || !otherHasId || one.text === other.text;
    }

    // Returns the version of a row after a save: the one in the answer to the save, or null
    // when the answer had none. The version is not read in a second request, because another
    // person can save between the two requests. The caller would then get that person's
    // version, and its next save would replace their change without anyone seeing it.
    function versionAfterSave(answerVersion) {
        return isVersion(answerVersion) ? answerVersion : null;
    }

    // ### Read Rows ###

    /**
     * Reads rows of a list, every page of them. The person needs permission to view items of the
     * list (the ViewListItems permission). Without it, SharePoint refuses, and the error is of
     * the kind refused (HTTP 403).
     * @param {string} list The last part of the list's address, such as tmPeople for /Lists/tmPeople.
     * @param {Object} query What to read.
     * @param {Array<string>} query.select The columns to read, by internal name, such as
     *     ['Id', 'Title', 'ManagerId']. A column of the row that a lookup or person column
     *     points to is written as Manager/Title.
     * @param {Array<{column: string, is: string, value: *}>} [query.where] Conditions, which
     *     are joined with "and". is is eq, ne, gt, ge, lt, or le. value is text, a number, true
     *     or false, a Date, or null, and the function puts it into the address safely.
     * @param {string} [query.orderBy] A column name, with " desc" after it for the reverse order.
     * @param {number} [query.top] The page size, a whole number from 1 to 5000. The default is 5000.
     * @returns {Promise<Array<Object>>} The rows, in the order SharePoint gave them.
     * @throws {Error} The promise is rejected with an Error that has kind and userMessage. A
     *     name or a value that is not in the form above is of the kind not-sent, and no request
     *     is sent. Otherwise as TrackMaster.core.readAll does.
     */
    function rows(list, query) {
        try {
            var asked = query === undefined || query === null ? {} : query;
            if (!isPlainObject(asked) || Object.keys(asked).some(function (name) { return QUERY_NAMES.indexOf(name) === -1; })) {
                throw core.notSent('a read of rows takes select, where, orderBy, and top, and nothing else.');
            }
            var parts = [selectQuery(asked.select), filterQuery(asked.where), orderQuery(asked.orderBy),
                '$top=' + pageSize(asked.top)];
            var path = rowsPath(list, parts.filter(function (part) { return part !== ''; }).join('&'));
            return core.readAll({ path: path });
        } catch (failure) {
            return Promise.reject(failure);
        }
    }

    /**
     * Reads one row of a list, with its version. The person needs permission to view items of
     * the list (the ViewListItems permission), as rows does.
     * @param {string} list The last part of the list's address, such as tmPeople.
     * @param {(number|string)} id The ID of the row.
     * @param {Array<string>} [columns] The columns to read, as query.select of rows. With none,
     *     SharePoint gives the columns it gives by default.
     * @returns {Promise<{row: Object, version: string}>} The row, and its version, which save
     *     and recycle send back.
     * @throws {Error} As rows does. Also of the kind not-data, when SharePoint answers without
     *     the row or without its version.
     */
    function row(list, id, columns) {
        try {
            var query = columns === undefined || columns === null ? '' : selectQuery(columns);
            return core.send({ path: rowPath(list, id, query) }).then(function (answer) {
                if (!answer.data || !isVersion(answer.version)) {
                    throw core.problem('not-data', 'SharePoint answered without the row or without its version. ' +
                        'Reload this page, then try again. If this message shows again, contact your ' +
                        'administrator.');
                }
                return { row: answer.data, version: answer.version };
            });
        } catch (failure) {
            return Promise.reject(failure);
        }
    }

    // ### Save Rows ###

    // The body of a new row or a change is sent in the small form, with no type named. The form
    // that Microsoft documents names the row's type in the body. The SharePoint development
    // skill, in skills/sharepoint-development/SKILL.md, records which form was tried on a site.

    /**
     * Adds a row to a list. The person needs permission to add items to the list (the
     * AddListItems permission). Without it, the error is of the kind refused (HTTP 403).
     * @param {string} list The last part of the list's address, such as tmPeople.
     * @param {Object} values The values of the new row, with internal column names as keys,
     *     such as { Title: 'Example', ManagerId: 7 }.
     * @returns {Promise<{row: Object, version: (string|null)}>} The new row as SharePoint
     *     answered it, with its Id, and its version. The version is null when SharePoint gave
     *     none. Read the row before the next change in that case.
     * @throws {Error} As rows does. Also of the kind not-data, when SharePoint says it added
     *     the row and answers without it.
     */
    function add(list, values) {
        try {
            return core.send({ path: rowsPath(list, ''), method: 'POST', body: bodyOf(values) }).then(function (answer) {
                if (!answer.data || typeof answer.data.Id !== 'number') {
                    throw core.problem('not-data', 'SharePoint said it added the row, and answered without it. ' +
                        'Reload this page and look for the row before you add it again.');
                }
                return { row: answer.data, version: versionAfterSave(answer.version) };
            });
        } catch (failure) {
            return Promise.reject(failure);
        }
    }

    /**
     * Changes a row of a list. It changes only the columns in values, and it sends the version
     * of the row that the person started from. It has no way to replace a row whatever its
     * version is. The person needs permission to edit items of the list (the EditListItems
     * permission). Without it, the error is of the kind refused (HTTP 403).
     * @param {string} list The last part of the list's address, such as tmPeople.
     * @param {(number|string)} id The ID of the row.
     * @param {Object} values The columns to change, with internal column names as keys.
     * @param {string} version The version of the row, as row gave it.
     * @returns {Promise<{version: (string|null)}>} The new version of the row. It is null when
     *     SharePoint gave none. Read the row before the next change in that case.
     * @throws {Error} As rows does. With no version, the kind is not-sent and no request is
     *     sent. When someone else saved the row first, the kind is changed (HTTP 412) and
     *     nothing is saved. Read the row again, show the person what changed, and let them decide.
     */
    function save(list, id, values, version) {
        try {
            var change = { path: rowPath(list, id, ''), method: 'MERGE', version: versionToSend(version), body: bodyOf(values) };
            if (Object.keys(change.body).length === 0) {
                throw core.notSent('a change needs at least one column to change.');
            }
            return core.send(change).then(function (answer) {
                return { version: versionAfterSave(answer.version) };
            });
        } catch (failure) {
            return Promise.reject(failure);
        }
    }

    /**
     * Moves a row of a list to the site's recycle bin, where a site owner can restore it. It
     * first reads the row's version, and moves the row only when that version is the one the
     * person started from. The person needs permission to view items and to delete items of
     * the list (the ViewListItems and DeleteListItems permissions). Without them, the error is
     * of the kind refused (HTTP 403).
     * @param {string} list The last part of the list's address, such as tmPeople.
     * @param {(number|string)} id The ID of the row.
     * @param {string} version The version of the row, as row gave it.
     * @returns {Promise<undefined>} Resolves when SharePoint has moved the row to the recycle bin.
     * @throws {Error} As rows does. With no version, the kind is not-sent and no request is
     *     sent. When SharePoint answers the read of the row without its version, the kind is
     *     not-data and nothing is moved. When someone else saved the row after the person read
     *     it, the kind is changed, the status is 0, and nothing is moved. Read the row again, show the person what
     *     changed, and let them decide. A save that lands between the read and the move is not
     *     caught, and the row can then be restored from the recycle bin.
     */
    function recycle(list, id, version) {
        try {
            var startedFrom = versionToSend(version);
            // A delete removes a row for good, so the row goes to recycle(), which moves it to
            // the recycle bin. recycle() ignores the version it is sent, so the version is
            // compared here first.
            var recyclePath = core.listPath({ list: listAddress(list), rest: '/items(' + core.idOf(id) + ')/recycle()', query: '' });
            return core.send({ path: rowPath(list, id, '$select=Id') }).then(function (current) {
                if (!isVersion(current.version)) {
                    throw core.problem('not-data', 'SharePoint answered without the version of the row. Nothing was ' +
                        'removed. Reload this page, then try again. If this message shows again, contact your ' +
                        'administrator.');
                }
                if (!sameVersion(current.version, startedFrom)) {
                    throw core.problem('changed', 'Someone else changed this row after you opened it. Nothing was ' +
                        'removed. Open the row again, then decide whether to remove it.');
                }
                return core.send({ path: recyclePath, method: 'POST', version: startedFrom });
            }).then(function () { return undefined; });
        } catch (failure) {
            return Promise.reject(failure);
        }
    }

    TrackMaster.data.rows = rows;
    TrackMaster.data.row = row;
    TrackMaster.data.add = add;
    TrackMaster.data.save = save;
    TrackMaster.data.recycle = recycle;
})();
