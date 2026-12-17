/*
This file is part of TrackMaster
src/spdev/parts/lists.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: The lists and columns part of spdev.js, the shared SharePoint library. It reads the
         lists of a site and the columns of a list, creates each one under its internal name and
         then gives it its display name, changes their settings, sets the level that the members
         of the site have on a list, and moves a list to the recycle bin.
Notes: See README file for documentation and full license information.
       The build puts this file inside src/spdev/spdev.js, after parts/permissions.js, so it can
       use the functions of the parts before it.
       Every list and column has two names. SharePoint builds the internal name from the first
       name it gets, and writes a space or a symbol as a code. So each one is created under its
       internal name, such as FollowUpNote, and gets its display name in a second step.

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

// SharePoint's numbers for a list and for a document library.
var LIST_TEMPLATE = 100;
var LIBRARY_TEMPLATE = 101;
// The internal names that the library accepts: letters and digits, starting with a letter.
var LIST_INTERNAL_NAME = /^[A-Za-z][A-Za-z0-9]{0,63}$/;
var COLUMN_INTERNAL_NAME = /^[A-Za-z][A-Za-z0-9]{0,31}$/;
// The ID of a list or a column, such as 00000000-0000-4000-8000-000000000001.
var GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// What the library reads about each list.
var LIST_QUERY = '$select=Id,Title,Description,ItemCount,BaseTemplate,Hidden,EnableAttachments,EnableVersioning,' +
    'MajorVersionLimit,RootFolder/ServerRelativeUrl&$expand=RootFolder';
var LISTS_PAGE_SIZE = 5000;
// Options for a new column: use the name in the XML as the internal name, and add the column to
// the default view. SharePoint takes their sum.
var COLUMN_KEEP_NAME = 8;
var COLUMN_ADD_TO_VIEW = 16;
// The types of column that the library can create.
var COLUMN_TYPES = ['Text', 'Note', 'Choice', 'MultiChoice', 'Number', 'Currency', 'DateTime', 'Boolean', 'URL', 'User',
    'Lookup', 'LookupMulti', 'Calculated'];
// SharePoint's numbers for what a calculated column gives, and for a calculated column itself.
var CALCULATED_RESULTS = { Text: 2, DateTime: 4, Boolean: 8, Number: 9, Currency: 10 };
var CALCULATED_KIND = 17;
// What happens to a row when the row that it points to is deleted: nothing, it is deleted too, or
// SharePoint refuses. The place of each word is SharePoint's number for it.
var DELETE_RULES = ['None', 'Cascade', 'Restrict'];
// The language that a currency column is written in: United States English, for the dollar sign.
var CURRENCY_LANGUAGE = 1033;
// SharePoint writes "no limit" of a number column as the largest number there is.
var NO_LIMIT = 1e300;
// SharePoint names this as the source of its own columns. A column that was added to the list
// has the ID of the list there.
var OWN_COLUMN_SOURCE = /SourceID="http:\/\/schemas\.microsoft\.com\/sharepoint\/v3[^"]*"/i;
// Columns that SharePoint's own services add to a list later, with the list as their source. A name
// that starts with a code, such as _x0032_026 for 2026, is one that a person typed.
var SERVICE_COLUMN = /^(_(?!x[0-9a-f]{4}_)|MediaService|MediaLength)/i;
// SharePoint's settings of a list for each name that change takes.
var LIST_SETTINGS = {
    display: 'Title', description: 'Description', attachments: 'EnableAttachments', versions: 'EnableVersioning',
    versionLimit: 'MajorVersionLimit', commentsOff: 'DisableCommenting'
};
// SharePoint's settings of a column for each name that changeColumn takes.
var COLUMN_SETTINGS = {
    display: 'Title', description: 'Description', required: 'Required', indexed: 'Indexed', unique: 'EnforceUniqueValues',
    def: 'DefaultValue', defFormula: 'DefaultFormula'
};
// SharePoint's numbers for "everyone can change every row" and "each person can change only
// the rows they added".
var ALL_ROWS = 1;
var OWN_ROWS_ONLY = 2;
// SharePoint's numbers for its permission levels. A site can have levels of its own, whose
// number is 0. Limited Access, number 1, is given by SharePoint itself to a group that can open
// one row or one file, and says nothing about the list.
var LEVEL_NAMES = { 2: 'Read', 3: 'Contribute', 4: 'Design', 5: 'Full Control', 6: 'Edit' };
var LIMITED_ACCESS = 1;
// The levels that setMemberLevel can give.
var MEMBER_LEVELS = { Read: 2, Contribute: 3, Edit: 6 };

// ### Small Functions of This Part ###

// Returns a value as text for XML. A character that XML cannot hold stops the request.
function xmlText(value) {
    var text = String(value);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(text)) {
        throw notSent('the definition of a column has a character that cannot be put into it.');
    }
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

// Returns an ID without braces and in small letters, or stops when it is not one.
function guidOf(value) {
    var id = typeof value === 'string' ? value.replace(/[{}]/g, '').toLowerCase() : '';
    if (!GUID.test(id)) { throw notSent('it needs the ID of a list or a column, and it got something else.'); }
    return id;
}

function pathOfList(id) { return '/_api/web/lists(guid\'' + guidOf(id) + '\')'; }

function pathOfColumn(listId, columnId) { return pathOfList(listId) + '/fields(guid\'' + guidOf(columnId) + '\')'; }

// The error for a new list or column that SharePoint gave another name than the one asked for.
function wrongName(message) { return problem('wrong-name', 200, message); }

function notTheList() {
    return problem('not-data', 200, 'SharePoint did not say what a list is or where it is. Reload this page, then try again. ' +
        'If this message shows again, contact your administrator.');
}

// Sends one request of this part for a site, with the caller's time limit.
function ask(options, path, more) {
    var sent = { site: siteOf(options), path: path, timeoutSeconds: options.timeoutSeconds };
    Object.keys(more || {}).forEach(function (key) { sent[key] = more[key]; });
    return request(sent);
}

// Changes a list or a column. Neither has a version that another person's change could be
// compared with, so the change says that it replaces the settings it names.
function merge(options, path, type, values) {
    var body = { __metadata: { type: type } };
    Object.keys(values).forEach(function (key) { body[key] = values[key]; });
    return ask(options, path, { method: 'MERGE', overwrite: true, body: body });
}

// ### Reading Lists and Columns ###

// Returns what the library gives for one list, or stops when the answer has no ID or no address.
function listFrom(siteAddress, data) {
    var folder = data && data.RootFolder && data.RootFolder.ServerRelativeUrl;
    var id = data && typeof data.Id === 'string' ? data.Id.toLowerCase() : '';
    if (!GUID.test(id) || typeof folder !== 'string' || !folder) { throw notTheList(); }
    var sitePath = pathOf(siteAddress);
    // The address is the one after the site address. SharePoint ignores its letter case.
    var isInside = folder.toLowerCase().indexOf(sitePath.toLowerCase() + '/') === 0;
    var template = Number(data.BaseTemplate) || 0;
    return {
        id: id,
        address: isInside ? folder.slice(sitePath.length) : folder,
        display: typeof data.Title === 'string' ? data.Title : '',
        description: typeof data.Description === 'string' ? data.Description : '',
        rowCount: Number(data.ItemCount) || 0,
        template: template,
        isLibrary: template === LIBRARY_TEMPLATE,
        isHidden: data.Hidden === true,
        attachments: data.EnableAttachments === true,
        versions: data.EnableVersioning === true,
        versionLimit: typeof data.MajorVersionLimit === 'number' ? data.MajorVersionLimit : null,
        commentsOff: null
    };
}

/**
 * Reads every list and library of a site, hidden ones too.
 * @param {Object} [options]
 * @param {boolean} [options.withComments] True to read also whether comments are turned off on
 *     each list, with one more request. Microsoft Learn does not document that setting.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<Array<{id: string, address: string, display: string, description: string, rowCount: number, template: number, isLibrary: boolean, isHidden: boolean, attachments: boolean, versions: boolean, versionLimit: (number|null), commentsOff: (boolean|null)}>>}
 *     Each list: its ID; its address after the site address, such as /Lists/Members; its display
 *     name and description; how many rows it has, and for a library how many files and folders;
 *     SharePoint's number for its kind; whether it is a document library; whether SharePoint hides
 *     it; whether its rows can have attached files; whether SharePoint keeps earlier versions of
 *     its rows; how many it keeps, or null when SharePoint does not say; and whether comments are
 *     off. commentsOff is null when it was not asked for, and
 *     when SharePoint does not know the setting.
 * @throws {Error} As send does. Also of the kind not-data, when a list has no ID or no address
 *     in the answer, so that an answer in an unknown form never looks like a site with fewer lists.
 */
async function readLists(options) {
    var opts = options || {};
    var siteAddress = siteOf(opts);
    var rows = await readAll({ site: siteAddress, path: '/_api/web/lists?' + LIST_QUERY + '&$top=' + LISTS_PAGE_SIZE, timeoutSeconds: opts.timeoutSeconds });
    var lists = rows.map(function (row) { return listFrom(siteAddress, row); });
    if (opts.withComments !== true) { return lists; }
    var settings;
    try {
        settings = await readAll({ site: siteAddress, path: '/_api/web/lists?$select=Id,DisableCommenting&$top=' + LISTS_PAGE_SIZE, timeoutSeconds: opts.timeoutSeconds });
    } catch (error) {
        // SharePoint answers HTTP 400 for a setting that it does not know.
        if (error && error.kind === 'failed' && error.status === 400) { return lists; }
        throw error;
    }
    settings.forEach(function (row) {
        lists.forEach(function (list) {
            if (row && String(row.Id).toLowerCase() === list.id && typeof row.DisableCommenting === 'boolean') { list.commentsOff = row.DisableCommenting; }
        });
    });
    return lists;
}

// Returns a limit of a number column, or null when the column has none.
function limitOf(value) {
    return typeof value === 'number' && Math.abs(value) < NO_LIMIT ? value : null;
}

// Returns what the library gives for one column, or stops when the answer is not a column.
function columnFrom(data) {
    var id = data && typeof data.Id === 'string' ? data.Id.toLowerCase() : '';
    if (!GUID.test(id) || typeof data.InternalName !== 'string' || !data.InternalName) {
        throw problem('not-data', 200, 'SharePoint did not say what the columns of a list are. Reload this page, then try again. ' +
            'If this message shows again, contact your administrator.');
    }
    var textOf = function (value) { return typeof value === 'string' ? value : ''; };
    var yesNoOf = function (value) { return typeof value === 'boolean' ? value : null; };
    var result = Object.keys(CALCULATED_RESULTS).filter(function (name) { return CALCULATED_RESULTS[name] === data.OutputType; })[0];
    return {
        id: id,
        name: data.InternalName,
        display: textOf(data.Title),
        type: textOf(data.TypeAsString),
        description: textOf(data.Description),
        required: data.Required === true,
        indexed: data.Indexed === true,
        unique: data.EnforceUniqueValues === true,
        choices: Array.isArray(data.Choices) ? data.Choices.slice() : null,
        lookupId: typeof data.LookupList === 'string' && data.LookupList ? data.LookupList.replace(/[{}]/g, '').toLowerCase() : null,
        maxLength: typeof data.MaxLength === 'number' ? data.MaxLength : null,
        min: limitOf(data.MinimumValue),
        max: limitOf(data.MaximumValue),
        def: textOf(data.DefaultValue),
        defFormula: textOf(data.DefaultFormula),
        validation: textOf(data.ValidationFormula),
        onDelete: DELETE_RULES[data.RelationshipDeleteBehavior] || null,
        fillIn: yesNoOf(data.FillInChoice),
        rich: yesNoOf(data.RichText),
        // Other kinds of column have a number of this name too, with another meaning.
        dateTime: data.TypeAsString === 'DateTime' && typeof data.DisplayFormat === 'number' ? data.DisplayFormat === 1 : null,
        result: result || null,
        isHidden: data.Hidden === true,
        isSharePointOwn: data.FromBaseType === true || OWN_COLUMN_SOURCE.test(textOf(data.SchemaXml)) || SERVICE_COLUMN.test(data.InternalName)
    };
}

/**
 * Reads every column of a list, SharePoint's own columns too.
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<Array<{id: string, name: string, display: string, type: string, description: string, required: boolean, indexed: boolean, unique: boolean, choices: (Array<string>|null), lookupId: (string|null), maxLength: (number|null), min: (number|null), max: (number|null), def: string, defFormula: string, validation: string, onDelete: (string|null), fillIn: (boolean|null), rich: (boolean|null), dateTime: (boolean|null), result: (string|null), isHidden: boolean, isSharePointOwn: boolean}>>}
 *     Each column: its ID; its internal name and its display name; SharePoint's name for its
 *     type, such as Text or LookupMulti; its description; whether it is required, has an index,
 *     and has unique values; the options of a choice column; the ID of the list that a lookup
 *     points to; the most characters of a line of text; the limits of a number; its default value
 *     or the formula that gives it; its validation formula; the delete rule of a lookup, which is
 *     None, Cascade, or Restrict as createColumn explains; whether a person can type an option that
 *     a choice column does not have; whether a Note column has formatted text; whether a date has a
 *     time; what a calculated column gives; whether SharePoint hides it; and whether it is one of
 *     SharePoint's own columns and not one that somebody added. A setting that the type of the
 *     column does not have is null.
 * @throws {Error} As send does. Also of the kind not-data, when the answer has no list of
 *     columns, or a column with no internal name.
 */
async function readColumns(options) {
    var opts = options || {};
    var answer = await ask(opts, pathOfList(opts.id) + '/fields');
    // SharePoint gives the columns in one answer. A link to more of them would mean that some
    // are missing here.
    if (!answer || !Array.isArray(answer.value) || answer['odata.nextLink']) { throw columnsNotRead(); }
    return answer.value.map(columnFrom);
}

function columnsNotRead() {
    return problem('not-data', 200, 'SharePoint answered without all the columns of a list. Reload this page, then try again. ' +
        'If this message shows again, contact your administrator.');
}

// ### Creating and Changing a List ###

/**
 * Creates a list or a document library under its internal name, checks the address that
 * SharePoint gave it, and then gives it its display name. The person needs permission to manage
 * lists on the site (the ManageLists permission).
 * @param {Object} options
 * @param {string} options.name The internal name, which becomes the last part of the address:
 *     letters and digits, starting with a letter, such as MemberEvents.
 * @param {string} [options.display] The display name, such as "Member Events". With none, the
 *     list keeps its internal name as its display name.
 * @param {string} [options.description] The description of the list.
 * @param {boolean} [options.isLibrary] True for a document library, whose address has no /Lists/.
 * @param {Array<Object>} [options.lists] The lists of the site, when the caller has just read
 *     them with read. Without them, this function reads them first.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<Object>} The new list, in the form that read gives.
 * @throws {Error} As send does. Of the kind not-sent, when the internal name is not in that form
 *     or the site already has a list at the address; nothing is created then. Of the kind
 *     wrong-name, when SharePoint created the list at another address; the message says what to
 *     delete, and the list keeps its internal name as its display name.
 */
async function createList(options) {
    var opts = options || {};
    if (typeof opts.name !== 'string' || !LIST_INTERNAL_NAME.test(opts.name)) {
        throw notSent('the internal name of a list must have letters and digits only, start with a letter, and have at most 64 characters, such as MemberEvents.');
    }
    var siteAddress = siteOf(opts);
    var wanted = (opts.isLibrary === true ? '/' : '/Lists/') + opts.name;
    var lists = Array.isArray(opts.lists) ? opts.lists : await readLists({ site: siteAddress, timeoutSeconds: opts.timeoutSeconds });
    var taken = lists.filter(function (list) { return String(list.address).toLowerCase() === wanted.toLowerCase(); })[0];
    if (taken) { throw problem('not-sent', 0, 'Nothing was created, because this site already has a list at ' + taken.address + '.'); }

    var created = await ask(opts, '/_api/web/lists', {
        method: 'POST',
        body: {
            __metadata: { type: 'SP.List' }, BaseTemplate: opts.isLibrary === true ? LIBRARY_TEMPLATE : LIST_TEMPLATE,
            Title: opts.name, Description: opts.description === undefined ? '' : String(opts.description)
        }
    });
    var id = created && typeof created.Id === 'string' ? created.Id.toLowerCase() : '';
    if (!GUID.test(id)) { throw notTheList(); }

    // SharePoint builds the address from the first title. Read it back, because SharePoint
    // reports no error when it had to use another address.
    var list = listFrom(siteAddress, await ask(opts, pathOfList(id) + '?' + LIST_QUERY));
    if (list.address.toLowerCase() !== wanted.toLowerCase()) {
        throw wrongName('SharePoint created the list at ' + list.address + ' instead of ' + wanted + '. A deleted list of that address ' +
            'may still be in a recycle bin. Delete the new list. Then delete the earlier list from the site\'s recycle bin and from the ' +
            'second-stage recycle bin, and try again. Leave everything else in both recycle bins.');
    }
    if (typeof opts.display === 'string' && opts.display && opts.display !== opts.name) {
        await merge(opts, pathOfList(id), 'SP.List', { Title: opts.display });
        list.display = opts.display;
    }
    return list;
}

// Returns the SharePoint settings for the changes that a caller named. Stops for a name that is
// not in the table, so that a misspelled one never looks like a change that was made.
function settingsFor(changes, table, others) {
    var names = changes && typeof changes === 'object' ? Object.keys(changes) : [];
    if (names.length === 0) { throw notSent('a change needs at least one setting.'); }
    var values = {};
    names.forEach(function (name) {
        if (Object.prototype.hasOwnProperty.call(table, name)) {
            values[table[name]] = changes[name];
        } else if (others.indexOf(name) === -1) {
            throw notSent('it was asked to change a setting that it does not know.');
        }
    });
    return values;
}

/**
 * Changes settings of a list. It changes only the ones that are named. The person needs
 * permission to manage lists (the ManageLists permission). Turning attached files off removes
 * the files that rows already have.
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {Object} options.changes The new values: display (the display name), description,
 *     attachments (whether rows can have attached files), versions (whether SharePoint keeps
 *     earlier versions of a row), versionLimit (how many it keeps), commentsOff, and onlyOwnRows
 *     (true so that each person can change only the rows they added).
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit. The default is 90 seconds.
 * @returns {Promise<undefined>} Resolves when SharePoint accepted the change. Read the list
 *     again to see that the change is there.
 * @throws {Error} As send does. Of the kind not-sent for a setting that is not in that list.
 */
async function changeList(options) {
    var opts = options || {};
    var values = settingsFor(opts.changes, LIST_SETTINGS, ['onlyOwnRows']);
    if (opts.changes.onlyOwnRows !== undefined) { values.WriteSecurity = opts.changes.onlyOwnRows === true ? OWN_ROWS_ONLY : ALL_ROWS; }
    await merge(opts, pathOfList(opts.id), 'SP.List', values);
}

/**
 * Moves a list and everything in it to the site's recycle bin, where a site owner can restore
 * it. The person needs permission to manage lists (the ManageLists permission).
 * @param {Object} options id, the ID of the list, and site and timeoutSeconds as for read.
 * @returns {Promise<undefined>} Resolves when the list is in the recycle bin.
 * @throws {Error} As send does. Of the kind failed, when a lookup with a delete rule connects the
 *     list to another one. SharePoint then refuses both lists. Take the rule away first, with
 *     changeColumn and the change onDelete: 'None'.
 */
async function recycleList(options) {
    var opts = options || {};
    await ask(opts, pathOfList(opts.id) + '/recycle()', { method: 'POST' });
}

/**
 * Moves a list to the site's recycle bin only when it has no rows. It asks SharePoint for the
 * number of rows right before the move, so a row that somebody added after the caller read the
 * list keeps the list where it is. A row added between the two requests is not seen, and the
 * list can then be restored from the recycle bin.
 * @param {Object} options id, the ID of the list, and site and timeoutSeconds as for read.
 * @returns {Promise<boolean>} True when the list went to the recycle bin, and false when it has rows.
 * @throws {Error} As recycle does. Of the kind not-data, when SharePoint does not say how many
 *     rows the list has; nothing is moved then.
 */
async function recycleEmptyList(options) {
    var opts = options || {};
    var answer = await ask(opts, pathOfList(opts.id) + '?$select=ItemCount');
    if (!answer || typeof answer.ItemCount !== 'number') { throw notTheList(); }
    if (answer.ItemCount > 0) { return false; }
    await recycleList(opts);
    return true;
}

// ### Creating and Changing a Column ###

// Returns the internal names that a formula has in braces, such as ['StartDate'] for {StartDate}.
function columnsInFormula(formula) {
    return (String(formula).match(/\{[A-Za-z_][A-Za-z0-9_]*\}/g) || []).map(function (name) { return name.slice(1, -1); });
}

// Writes a formula the way SharePoint reads it in the properties of a column: with the display
// names that the columns have now, in square brackets.
function withDisplayNames(formula, columns) {
    return String(formula).replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, function (whole, name) {
        if (name === 'ID') { return '[ID]'; }
        var found = (Array.isArray(columns) ? columns : []).filter(function (column) { return column.name === name; })[0];
        if (!found) { throw notSent('a formula names the column ' + name + ', which is not on the list.'); }
        return '[' + found.display + ']';
    });
}

// Writes a formula the way the XML of a column holds it: with internal names.
function withInternalNames(formula) {
    return String(formula).replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, '$1');
}

// True for a column that has an index: one that asks for it, one with unique values, and a
// lookup that protects rows. SharePoint needs an index for the last two.
function needsIndex(column) {
    return column.indexed === true || column.unique === true || !!column.onDelete;
}

// Stops when a definition cannot become a column.
function checkDefinition(column, lookupId) {
    if (!column || typeof column !== 'object' || COLUMN_TYPES.indexOf(column.type) === -1) {
        throw notSent('a column needs a type that the library can create, such as Text or Choice.');
    }
    if (typeof column.name !== 'string' || !COLUMN_INTERNAL_NAME.test(column.name)) {
        throw notSent('the internal name of a column must have letters and digits only, start with a letter, and have at most 32 characters, such as FollowUpNote.');
    }
    if (typeof column.display !== 'string' || !column.display.trim()) { throw notSent('a column needs a display name.'); }
    if ((column.type === 'Choice' || column.type === 'MultiChoice') && (!Array.isArray(column.choices) || column.choices.length === 0)) {
        throw notSent('a choice column needs its options.');
    }
    if (column.type === 'Lookup' || column.type === 'LookupMulti') { guidOf(lookupId); }
    if (column.type === 'Calculated' && (!CALCULATED_RESULTS[column.result] || typeof column.formula !== 'string')) {
        throw notSent('a calculated column needs a formula, and what it gives: Text, DateTime, Boolean, Number, or Currency.');
    }
}

// Builds the XML of a column. All three of its names are the internal name, so that SharePoint
// has nothing to write as a code.
function columnXml(column, lookupId) {
    var attributes = [];
    var inner = '';
    function add(name, value) { attributes.push(name + '="' + xmlText(value) + '"'); }
    function yesNo(value) { return value === true ? 'TRUE' : 'FALSE'; }
    add('Type', column.type);
    add('Name', column.name);
    add('StaticName', column.name);
    add('DisplayName', column.name);
    add('Required', yesNo(column.required));
    if (column.desc) { add('Description', column.desc); }
    if (needsIndex(column)) { add('Indexed', 'TRUE'); }
    if (column.unique === true) { add('EnforceUniqueValues', 'TRUE'); }

    if (column.type === 'Text' && column.maxLength) { add('MaxLength', column.maxLength); }
    if (column.type === 'Note') {
        add('NumLines', column.lines || 6);
        add('RichText', yesNo(column.rich));
        if (column.rich === true) { add('RichTextMode', 'FullHtml'); add('IsolateStyles', 'TRUE'); }
    }
    if (column.type === 'Choice') { add('Format', column.radio === true ? 'RadioButtons' : 'Dropdown'); }
    if (column.type === 'Choice' || column.type === 'MultiChoice') {
        add('FillInChoice', yesNo(column.type === 'Choice' && column.fillIn));
        inner += '<CHOICES>' + column.choices.map(function (choice) { return '<CHOICE>' + xmlText(choice) + '</CHOICE>'; }).join('') + '</CHOICES>';
    }
    if (column.type === 'Currency') { add('LCID', CURRENCY_LANGUAGE); add('Decimals', 2); }
    if (column.type === 'Number' && column.decimals !== undefined) { add('Decimals', column.decimals); }
    if (column.type === 'Number' || column.type === 'Currency') {
        if (column.min !== undefined) { add('Min', column.min); }
        if (column.max !== undefined) { add('Max', column.max); }
    }
    if (column.type === 'DateTime') { add('Format', column.dateTime === true ? 'DateTime' : 'DateOnly'); add('FriendlyDisplayFormat', 'Disabled'); }
    if (column.type === 'URL') { add('Format', 'Hyperlink'); }
    if (column.type === 'User') {
        add('List', 'UserInfo'); add('ShowField', 'NameWithPictureAndDetails'); add('UserSelectionMode', 'PeopleOnly'); add('UserSelectionScope', 0);
    }
    if (column.type === 'Lookup' || column.type === 'LookupMulti') {
        add('List', '{' + guidOf(lookupId) + '}');
        add('ShowField', 'Title');
        if (column.type === 'LookupMulti') { add('Mult', 'TRUE'); }
        if (column.type === 'Lookup' && column.onDelete) { add('RelationshipDeleteBehavior', column.onDelete); }
    }
    if (column.type === 'Calculated') {
        add('ResultType', column.result); add('ReadOnly', 'TRUE'); add('Format', 'DateOnly'); add('LCID', CURRENCY_LANGUAGE);
        if (column.result === 'Currency') { add('Decimals', 2); }
        inner += '<Formula>' + xmlText(withInternalNames(column.formula)) + '</Formula><FieldRefs>' +
            columnsInFormula(column.formula).filter(function (name, index, all) { return all.indexOf(name) === index; })
                .map(function (name) { return '<FieldRef Name="' + xmlText(name) + '"/>'; }).join('') + '</FieldRefs>';
    }
    if (column.def !== undefined) { inner += '<Default>' + xmlText(column.def) + '</Default>'; }
    if (column.defFormula) { inner += '<DefaultFormula>' + xmlText(column.defFormula) + '</DefaultFormula>'; }
    return '<Field ' + attributes.join(' ') + (inner ? '>' + inner + '</Field>' : ' />');
}

// Creates a column from its XML and gives what SharePoint answered.
function createFromXml(options, column, xml) {
    return ask(options, pathOfList(options.id) + '/fields/createfieldasxml', {
        method: 'POST',
        body: { parameters: { SchemaXml: xml, Options: COLUMN_KEEP_NAME + (options.inDefaultView === true ? COLUMN_ADD_TO_VIEW : 0) } }
    });
}

// Creates a calculated column. SharePoint can refuse a formula in one form and accept it in the
// other, so a refusal is followed by a second way. Any other failure is not, because SharePoint
// may have created the column.
async function createCalculated(options, column) {
    var formula = withDisplayNames(column.formula, options.columns);
    var body = { __metadata: { type: 'SP.FieldCalculated' }, FieldTypeKind: CALCULATED_KIND, Title: column.name, Formula: formula, OutputType: CALCULATED_RESULTS[column.result] };
    if (column.result === 'DateTime') { body.DateFormat = 0; }
    try {
        return { data: await ask(options, pathOfList(options.id) + '/fields', { method: 'POST', body: body }), secondWay: false };
    } catch (error) {
        if (!error || error.kind !== 'failed') { throw error; }
        return { data: await createFromXml(options, column, columnXml(column)), secondWay: true };
    }
}

/**
 * Creates a column under its internal name, compares the name that SharePoint gave it, and then
 * gives it its display name. The person needs permission to manage the list (the ManageLists
 * permission).
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {Object} options.column The definition of the column.
 * @param {string} options.column.type Text, Note, Choice, MultiChoice, Number, Currency, DateTime,
 *     Boolean, URL, User, Lookup, LookupMulti, or Calculated.
 * @param {string} options.column.name The internal name: letters and digits, starting with a
 *     letter, and at most 32 characters, such as FollowUpNote.
 * @param {string} options.column.display The display name, such as "Follow Up Note".
 * @param {boolean} [options.column.required] True when a row needs a value.
 * @param {boolean} [options.column.indexed] True for an index.
 * @param {boolean} [options.column.unique] True when no two rows can have the same value. The
 *     column then gets an index too.
 * @param {string} [options.column.desc] The description.
 * @param {string} [options.column.def] The default value, as text. For a Yes/No column, 1 or 0.
 * @param {string} [options.column.defFormula] A formula that gives the default value.
 * @param {Array<string>} [options.column.choices] The options of a choice column.
 * @param {boolean} [options.column.fillIn] True when a person can type another option.
 * @param {boolean} [options.column.radio] True for option buttons in place of a menu.
 * @param {number} [options.column.maxLength] The most characters of a line of text.
 * @param {boolean} [options.column.rich] True for formatted text in a Note column.
 * @param {number} [options.column.lines] How many lines a Note column shows.
 * @param {number} [options.column.decimals] How many decimals a number shows.
 * @param {number} [options.column.min] The smallest number.
 * @param {number} [options.column.max] The largest number.
 * @param {boolean} [options.column.dateTime] True for a date with a time.
 * @param {string} [options.column.onDelete] For a Lookup column: Restrict, to protect a row that
 *     another row points to, or Cascade, to delete both.
 * @param {string} [options.column.result] What a calculated column gives: Text, DateTime,
 *     Boolean, Number, or Currency.
 * @param {string} [options.column.formula] The formula of a calculated column. It names another
 *     column by its internal name in braces, such as {StartDate}.
 * @param {{formula: string, message: string}} [options.column.validation] A rule for the value,
 *     and what a person reads when the value breaks it. Its formula may name this column only.
 * @param {string} [options.lookupId] For a lookup column, the ID of the list it points to.
 * @param {Array<Object>} [options.columns] For a calculated column, the columns of the list, as
 *     columns gives them, because SharePoint reads a formula with their display names.
 * @param {boolean} [options.inDefaultView] True to show the column in the default view of the list.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<{column: Object, secondWay: boolean}>} The new column, in the form that
 *     columns gives, and whether SharePoint refused the first way of creating a calculated
 *     column. The formula is then worth a look in the list settings.
 * @throws {Error} As send does. Of the kind not-sent, when the definition cannot become a
 *     column; nothing is created then. Of the kind wrong-name, when SharePoint gave the column
 *     another internal name; the message says what to delete. When SharePoint created the column and
 *     then refused its display name or its rule, the error has createdColumn: the new column with
 *     the names it has now.
 */
async function createColumn(options) {
    var opts = options || {};
    var column = opts.column;
    var path = pathOfList(opts.id);
    checkDefinition(column, opts.lookupId);
    var made = column.type === 'Calculated' ?
        await createCalculated(opts, column) :
        { data: await createFromXml(opts, column, columnXml(column, opts.lookupId)), secondWay: false };
    var created = columnFrom(made.data);
    if (created.name !== column.name) {
        throw wrongName('SharePoint named the column ' + created.name + ' instead of ' + column.name +
            '. Delete that column in the list settings, then try again.');
    }

    // Only the display name changes here. The internal name stays. A calculated column that was
    // created from its properties also gets its description now.
    var changes = {};
    if (column.display !== column.name) { changes.Title = column.display; }
    if (column.type === 'Calculated' && column.desc) { changes.Description = column.desc; }
    if (column.type === 'Calculated' && column.result === 'Currency') { changes.CurrencyLocaleId = CURRENCY_LANGUAGE; }
    var columnPath = path + '/fields(guid\'' + created.id + '\')';
    created.type = column.type;
    try {
        if (Object.keys(changes).length > 0) {
            await merge(opts, columnPath, column.type === 'Calculated' ? 'SP.FieldCalculated' : 'SP.Field', changes);
        }
        created.display = column.display;
        if (column.desc) { created.description = column.desc; }
        if (column.validation) { await addValidation(opts, columnPath, created, column.validation); }
    } catch (error) {
        error.createdColumn = created;
        throw error;
    }
    return { column: created, secondWay: made.secondWay };
}

// Gives a column its validation rule. SharePoint reads the formula with the display name that
// the column has now, so this comes after every change of the name.
async function addValidation(options, columnPath, column, validation) {
    var formula = withDisplayNames(validation.formula, [column]);
    await merge(options, columnPath, 'SP.Field', { ValidationFormula: formula, ValidationMessage: String(validation.message || '') });
    column.validation = formula;
}

/**
 * Changes settings of a column. It changes only the ones that are named. The internal name and
 * the type of a column never change. The person needs permission to manage the list (the
 * ManageLists permission).
 * @param {Object} options
 * @param {string} options.id The ID of the list, as read gives it.
 * @param {Object} options.column The column, as columns gives it.
 * @param {Object} options.changes The new values: display, description, required, indexed, unique
 *     (which also gives the column an index), choices, def, defFormula, validation, and onDelete
 *     (which also gives the column an index), each in the form that createColumn takes. None
 *     takes the delete rule away.
 * @param {string} [options.site] Another site on the same host. The default is the site the page is on.
 * @param {number} [options.timeoutSeconds] The time limit of each request. The default is 90 seconds.
 * @returns {Promise<undefined>} Resolves when SharePoint accepted the change. Read the columns
 *     again to see that the change is there.
 * @throws {Error} As send does. Of the kind not-sent for a setting that is not in that list, for
 *     options of a column that is not a choice column, or for a delete rule of a column that is
 *     not a Lookup column.
 */
async function changeColumn(options) {
    var opts = options || {};
    var column = opts.column || {};
    var changes = opts.changes;
    var values = settingsFor(changes, COLUMN_SETTINGS, ['choices', 'validation', 'onDelete']);
    var path = pathOfColumn(opts.id, column.id);
    var type = 'SP.Field';
    if (changes.unique === true) { values.Indexed = true; }
    if (changes.onDelete !== undefined) {
        if (column.type !== 'Lookup' || DELETE_RULES.indexOf(changes.onDelete) === -1) {
            throw notSent('only a lookup column with one value has a delete rule, and it must be None, Cascade, or Restrict.');
        }
        if (changes.onDelete !== 'None' && column.indexed !== true) { values.Indexed = true; }
    }
    if (changes.choices !== undefined) {
        if ((column.type !== 'Choice' && column.type !== 'MultiChoice') || !Array.isArray(changes.choices) || changes.choices.length === 0) {
            throw notSent('only a choice column has options, and it needs at least one.');
        }
        // SharePoint knows the options only on the type of the column itself.
        type = column.type === 'Choice' ? 'SP.FieldChoice' : 'SP.FieldMultiChoice';
        values.Choices = { __metadata: { type: 'Collection(Edm.String)' }, results: changes.choices.map(String) };
    }
    if (Object.keys(values).length > 0) { await merge(opts, path, type, values); }
    // The delete rule comes after the index that it needs, and only the type of a lookup knows it.
    if (changes.onDelete !== undefined) { await merge(opts, path, 'SP.FieldLookup', { RelationshipDeleteBehavior: DELETE_RULES.indexOf(changes.onDelete) }); }
    if (changes.validation) {
        await addValidation(opts, path, { name: column.name, display: changes.display === undefined ? column.display : changes.display }, changes.validation);
    }
}

// ### Who Can Change a List ###

// Reads the ID of the site's members group, or null when the site has none.
async function membersGroupId(options) {
    try {
        var group = await ask(options, '/_api/web/associatedmembergroup?$select=Id');
        return group && typeof group.Id === 'number' ? group.Id : null;
    } catch (error) {
        if (error && error.kind === 'not-found') { return null; }
        throw error;
    }
}

// Reads the levels that a group has on the site or on a list, by name.
async function levelsOf(options, path, groupId) {
    var rows = await readAll({ site: siteOf(options), path: path + '/roleassignments?$expand=RoleDefinitionBindings&$top=' + LISTS_PAGE_SIZE, timeoutSeconds: options.timeoutSeconds });
    var levels = [];
    rows.forEach(function (row) {
        if (!row || typeof row.PrincipalId !== 'number' || !Array.isArray(row.RoleDefinitionBindings)) {
            throw problem('not-data', 200, 'SharePoint did not say who can open a list. Reload this page, then try again. ' +
                'If this message shows again, contact your administrator.');
        }
        if (row.PrincipalId !== groupId) { return; }
        row.RoleDefinitionBindings.forEach(function (level) {
            if (level.RoleTypeKind === LIMITED_ACCESS) { return; }
            levels.push(LEVEL_NAMES[level.RoleTypeKind] || String(level.Name || 'another level'));
        });
    });
    return levels;
}

/**
 * Reads who can change the rows of a list: whether the list has permissions of its own, whether
 * each person can change only their own rows, and the level of the site's members.
 * @param {Object} options id, the ID of the list, and site and timeoutSeconds as for read.
 * @returns {Promise<{hasOwnPermissions: boolean, onlyOwnRows: boolean, hasMembersGroup: boolean, memberLevels: Array<string>, siteMemberLevels: Array<string>}>}
 *     memberLevels has the names of the levels that the site's members group has on the list, such
 *     as Read, Contribute, or Edit, and siteMemberLevels the ones it has on the site. Both leave
 *     out Limited Access, which SharePoint gives by itself. Both are empty when the site has no
 *     members group.
 * @throws {Error} As send does. Of the kind not-data, when the answer does not say who has which level.
 */
async function readAccess(options) {
    var opts = options || {};
    var path = pathOfList(opts.id);
    var state = await ask(opts, path + '?$select=HasUniqueRoleAssignments,WriteSecurity');
    if (!state || typeof state.HasUniqueRoleAssignments !== 'boolean') { throw notTheList(); }
    var groupId = await membersGroupId(opts);
    var siteLevels = groupId === null ? [] : await levelsOf(opts, '/_api/web', groupId);
    var levels = siteLevels.slice();
    if (groupId !== null && state.HasUniqueRoleAssignments) { levels = await levelsOf(opts, path, groupId); }
    return {
        hasOwnPermissions: state.HasUniqueRoleAssignments, onlyOwnRows: state.WriteSecurity === OWN_ROWS_ONLY,
        hasMembersGroup: groupId !== null, memberLevels: levels, siteMemberLevels: siteLevels
    };
}

/**
 * Gives the members of the site one level on a list, in place of the levels they have there. A
 * list that still has the site's permissions first gets a copy of them, so the owners and the
 * visitors keep theirs. A row that has permissions of its own keeps them. A call that stopped partway can be sent again. The person needs
 * permission to manage permissions (the ManagePermissions permission), which a site owner has.
 * @param {Object} options id, the ID of the list; level, which is Read, Contribute, or Edit; and
 *     site and timeoutSeconds as for read.
 * @returns {Promise<undefined>} Resolves when SharePoint accepted every step.
 * @throws {Error} As send does. Of the kind not-found, when the site has no members group;
 *     nothing is changed then.
 */
async function setMemberLevel(options) {
    var opts = options || {};
    var path = pathOfList(opts.id);
    if (!Object.prototype.hasOwnProperty.call(MEMBER_LEVELS, opts.level)) { throw notSent('the level must be Read, Contribute, or Edit.'); }
    var groupId = await membersGroupId(opts);
    if (groupId === null) {
        throw problem('not-found', 0, 'This site has no members group, so nobody\'s level was changed. Set the permissions of the list by hand.');
    }
    var level = await ask(opts, '/_api/web/roledefinitions/getbytype(' + MEMBER_LEVELS[opts.level] + ')?$select=Id');
    var levelId = idOf(level && level.Id);
    var state = await ask(opts, path + '?$select=HasUniqueRoleAssignments');
    if (!state || state.HasUniqueRoleAssignments !== true) {
        // clearSubscopes would also take away the permissions that somebody gave a single row.
        await ask(opts, path + '/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=false)', { method: 'POST' });
    }
    if ((await levelsOf(opts, path, groupId)).length > 0) {
        await ask(opts, path + '/roleassignments/getbyprincipalid(' + groupId + ')', { method: 'DELETE', overwrite: true });
    }
    await ask(opts, path + '/roleassignments/addroleassignment(principalid=' + groupId + ',roledefid=' + levelId + ')', { method: 'POST' });
}

SPDev.lists = {
    read: readLists,
    columns: readColumns,
    create: createList,
    change: changeList,
    recycle: recycleList,
    recycleEmpty: recycleEmptyList,
    createColumn: createColumn,
    changeColumn: changeColumn,
    access: readAccess,
    setMemberLevel: setMemberLevel
};
