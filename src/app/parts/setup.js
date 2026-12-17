/*
This file is part of TrackMaster
src/app/parts/setup.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: The work of List setup, with no screen. It compares the lists of a site with the table
         of lists, says what is missing or differs, creates and corrects it, adds the starting
         rows, and moves empty lists to the recycle bin on a test site.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js, after lists.js.
       setup-screens.js has the screen. The migration uses check and addStartingRows too.
       One function, compare, says how a site differs from the table. Check shows its answer. A
       run carries it out, then reads the site again and compares once more, so that the report
       says what is on the site and not what was asked for.
       A report names lists, columns, options, and numbers of rows. It never has a value of a row.
       A line keeps SharePoint's own text apart, in detail. A screen can show it. It never goes
       into a file.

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
    var table = TrackMaster.lists;

    // ### Load Configuration ###

    // How many columns of a new list its default view shows. The app uses no view. They are for
    // a person who checks data in SharePoint itself.
    var COLUMNS_IN_VIEW = 12;
    // How many earlier versions of a row SharePoint keeps on a new list.
    var VERSION_LIMIT = 50;
    // The end of a line about a setting that differs and that a run leaves.
    var STAYS = ' List setup does not change it.';
    // What a calculated column gives, in a person's words.
    var RESULT_WORDS = { Text: 'text', Number: 'a number', Currency: 'an amount of money', DateTime: 'a date', Boolean: 'yes or no' };
    // A line names the new columns of a list only when there are at most this many.
    var NAMES_IN_LINE = 5;
    // SharePoint's number for a document library.
    var LIBRARY_TEMPLATE = 101;
    var ROWS_PAGE_SIZE = 5000;
    // The most characters of a line of text when nobody chose another limit.
    var SHAREPOINT_TEXT_LIMIT = 255;
    // The failures after which the rest of a run would fail too, or after which SharePoint may
    // have made the last change. The run stops, and it is safe to start again.
    var STOP_KINDS = ['signed-out', 'not-data', 'no-answer', 'time-limit', 'busy'];
    // A character that SharePoint wrote as a code in an internal name, such as _x0020_ for a space.
    var NAME_WITH_CODES = /_x[0-9a-f]{4}_/i;
    // What a person reads for each status of a list.
    var STATUS_WORDS = {
        create: 'To create', change: 'To change', same: 'Up to date', problem: 'Problem',
        created: 'Created', changed: 'Changed', unfinished: 'Not finished'
    };
    var WAITING_WORDS = 'Waiting for the cutover';
    var STEP_LABELS = {
        check: ['Read the lists of this site', 'Read the columns of each list', 'Compare them with TrackMaster\'s lists'],
        run: ['Read this site', 'Create the lists', 'Add the columns', 'Add the columns that point to another list', 'Add the calculated columns',
            'Correct the settings', 'Set who can change three of the lists', 'Add the starting rows', 'Check the result'],
        remove: ['Read this site', 'Move the empty lists to the recycle bin']
    };
    var SAFE_AGAIN = ' List setup is safe to run again. It leaves what is already there.';

    // True while a run or a removal works in this page, so that two of them never change one site
    // at the same time.
    var isWorking = false;
    // The promise of what the site is missing, or null before it is read.
    var missingLoad = null;

    // ### Words ###

    function countOf(count, one, many) { return count.toLocaleString('en-US') + ' ' + (count === 1 ? one : many); }

    // Joins words the way a sentence does: "A", "A and B", or "A, B, and C".
    function joined(words) {
        if (words.length < 3) { return words.join(' and '); }
        return words.slice(0, -1).join(', ') + ', and ' + words[words.length - 1];
    }

    function inQuotes(text) { return '"' + text + '"'; }

    function listsAndLibraries(lists, libraries) {
        var words = [];
        if (lists > 0) { words.push(countOf(lists, 'list', 'lists')); }
        if (libraries > 0) { words.push(countOf(libraries, 'document library', 'document libraries')); }
        return joined(words);
    }

    function kindWord(definition) { return definition.library === true ? 'document library' : 'list'; }

    // One thing that differs, in words for before the change and for after it: the two forms of
    // the verb, and the rest of the sentence.
    function wordsOf(before, after, rest) { return { before: before + ' ' + rest, after: after + ' ' + rest }; }

    // One line of a report. kind is change, waiting, note, or problem. about says what the line is
    // about, so that one problem never gets two lines.
    function lineOf(kind, about, column, text, error) {
        return {
            kind: kind, about: about, column: column, text: text,
            status: error && typeof error.status === 'number' ? error.status : 0, detail: error && error.detail ? String(error.detail) : ''
        };
    }

    // What an error says to the person.
    function messageOf(error) {
        return error && typeof error.userMessage === 'string' && error.userMessage ? error.userMessage :
            'TrackMaster could not finish this, because of a mistake in the app. Contact your administrator.';
    }

    function stopsTheRun(error) { return !error || !error.kind || STOP_KINDS.indexOf(error.kind) !== -1; }

    // ### The Steps That a Screen Shows ###

    // Keeps the state of each step, and gives the caller a copy at every change. A caller that
    // throws stops nothing.
    function stepsOf(name, onStep) {
        var steps = STEP_LABELS[name].map(function (label) { return { label: label, state: 'waiting', detail: '' }; });
        var at = -1;
        function tell() {
            if (typeof onStep !== 'function') { return; }
            try { onStep(steps.map(function (step) { return { label: step.label, state: step.state, detail: step.detail }; })); } catch (failure) {
                console.error('TrackMaster: a screen could not show a step of List setup.');
            }
        }
        function end(state) { if (at >= 0 && steps[at].state === 'running') { steps[at].state = state; steps[at].detail = ''; } }
        return {
            next: function () { end('done'); at += 1; steps[at].state = 'running'; tell(); },
            skip: function () { end('done'); at += 1; steps[at].state = 'skipped'; tell(); },
            detail: function (text) { steps[at].detail = text; tell(); },
            finish: function () { end('done'); tell(); },
            fail: function () { end('failed'); tell(); }
        };
    }

    // The detail of a step that goes through the lists, such as "List 3 of 43: People".
    function listDetail(index, definition) { return 'List ' + (index + 1) + ' of ' + table.all.length + ': ' + definition.display; }

    // ### Read a Site ###

    function isLookup(definition) { return definition.type === 'Lookup' || definition.type === 'LookupMulti'; }

    function hasOptions(definition) { return definition.type === 'Choice' || definition.type === 'MultiChoice'; }

    // Finds a list of a site by its address after the site address, in any letter case.
    function listAt(lists, address) {
        return lists.filter(function (list) { return list.address.toLowerCase() === address.toLowerCase(); })[0] || null;
    }

    function listCalled(lists, display) {
        return lists.filter(function (list) { return list.display.toLowerCase() === display.toLowerCase(); })[0] || null;
    }

    // Finds a column by its internal name.
    function columnNamed(columns, name) {
        return columns.filter(function (column) { return column.name === name; })[0] || null;
    }

    function isRightKind(list, definition) { return (list.template === LIBRARY_TEMPLATE) === (definition.library === true); }

    // Counts the rows that have each option of a choice column that a run would remove.
    async function countRows(site, definition, columnDefinition, options) {
        var rows = await core.readAll({
            site: site, path: core.listPath({ site: site, list: table.address(definition.name), rest: '/items', query: '$select=Id,' + columnDefinition.name + '&$top=' + ROWS_PAGE_SIZE })
        });
        var counts = {};
        options.forEach(function (option) {
            counts[option] = rows.filter(function (row) { return [].concat(row[columnDefinition.name]).indexOf(option) !== -1; }).length;
        });
        return counts;
    }

    function isOnSite(state, listId) { return state.lists.some(function (list) { return list.id === listId; }); }

    // Counts the TrackMaster lists that have a column that points to a copy of this list that is no
    // longer on the site. Restoring that copy keeps every link, and a new list would not.
    function countOldLinks(state, definition) {
        return table.all.filter(function (other) {
            var found = state.found[other.name];
            return !!found && table.columns(other.name).some(function (columnDefinition) {
                var column = isLookup(columnDefinition) && columnDefinition.to === definition.name ? columnNamed(found.columns, columnDefinition.name) : null;
                return !!column && !!column.lookupId && !isOnSite(state, column.lookupId);
            });
        }).length;
    }

    // Returns the column that somebody added with the display name that a TrackMaster column needs,
    // or null when the name is free. SharePoint's own columns can share a name with another one.
    function holderOfName(found, definitions, columnDefinition) {
        return found.columns.filter(function (column) {
            var isOurs = definitions.some(function (other) { return other.name === column.name; });
            return !isOurs && !column.isSharePointOwn && !column.isHidden && column.display.toLowerCase() === columnDefinition.display.toLowerCase();
        })[0] || null;
    }

    // Returns the options that a choice column has on the site and not in the table.
    function extraOptions(column, columnDefinition) {
        return (column.choices || []).filter(function (option) { return columnDefinition.choices.indexOf(option) === -1; });
    }

    // Reads what the comparison needs about one list: its columns, how many rows have an option
    // that would go, and who can change the list.
    async function readList(site, definition, list) {
        var found = { list: list, columns: [], optionRows: {}, access: null, accessError: null };
        if (!isRightKind(list, definition)) { return found; }
        found.columns = await core.lists.columns({ site: site, id: list.id });
        var definitions = table.columns(definition.name);
        for (var i = 0; i < definitions.length; i++) {
            var column = columnNamed(found.columns, definitions[i].name);
            if (!column || !hasOptions(definitions[i]) || column.type !== definitions[i].type) { continue; }
            var extra = extraOptions(column, definitions[i]);
            if (extra.length === 0) { continue; }
            // A list with no rows needs no read.
            found.optionRows[column.name] = list.rowCount > 0 ? await countRows(site, definition, definitions[i], extra) : {};
        }
        if (definition.membersRole) {
            try {
                found.access = await core.lists.access({ site: site, id: list.id });
            } catch (error) {
                if (stopsTheRun(error)) { throw error; }
                found.accessError = error;
            }
        }
        return found;
    }

    // Reads the site: every list on it, and for each TrackMaster list what readList gives, by
    // the list's internal name.
    async function readSite(site, steps) {
        var lists = await core.lists.read({ site: site, withComments: true });
        var found = {};
        if (steps.columns) { steps.columns(); }
        for (var i = 0; i < table.all.length; i++) {
            var definition = table.all[i];
            var list = listAt(lists, table.address(definition.name));
            if (!list) { continue; }
            steps.detail(listDetail(i, definition));
            found[definition.name] = await readList(site, definition, list);
        }
        return { site: site, lists: lists, found: found, rowKeys: await readRowKeys(site, found) };
    }

    // Reads the Legacy Keys of the rows on the lists that have starting rows, in small letters.
    async function readRowKeys(site, found) {
        var keys = {};
        for (var i = 0; i < table.startingRows.length; i++) {
            var name = table.startingRows[i].list;
            if (keys[name]) { continue; }
            keys[name] = [];
            // With no columns given, the caller only wants the keys, and the lists are on the site.
            var isThere = !found || (found[name] && columnNamed(found[name].columns, 'LegacyKey'));
            if (!isThere) { continue; }
            var rows = await core.readAll({
                site: site, path: core.listPath({ site: site, list: table.address(name), rest: '/items', query: '$select=Id,LegacyKey&$top=' + ROWS_PAGE_SIZE })
            });
            keys[name] = rows.map(function (row) { return String(row.LegacyKey || '').toLowerCase(); });
        }
        return keys;
    }

    function missingRows(rowKeys) {
        return table.startingRows.filter(function (row) { return rowKeys[row.list].indexOf(row.key.toLowerCase()) === -1; });
    }

    // ### Compare a Site with the Table ###

    // The definition of the Title column, in the form of any other column. SharePoint makes that
    // column itself, so List setup never creates it.
    function titleOf(definition) {
        var given = definition.title || {};
        return {
            type: 'Text', name: 'Title', display: given.display || 'Title', required: given.required === true, indexed: given.indexed === true,
            unique: given.unique === true, desc: given.desc, def: given.def, defFormula: given.defFormula
        };
    }

    function sameOrder(one, other) { return one.length === other.length && one.every(function (value, index) { return value === other[index]; }); }

    // Says what a change of the options of a choice column does.
    function optionWords(definition, column, counts) {
        var words = [];
        var added = definition.choices.filter(function (option) { return (column.choices || []).indexOf(option) === -1; });
        var extra = extraOptions(column, definition);
        if (added.length === 1) { words.push(wordsOf('Add', 'Added', 'the option ' + inQuotes(added[0]) + ' to ' + definition.display + '.')); }
        if (added.length > 1) {
            words.push(wordsOf('Add', 'Added', added.length + ' options to ' + definition.display + ': ' + joined(added.map(inQuotes)) + '.'));
        }
        extra.forEach(function (option) {
            var count = (counts || {})[option] || 0;
            var kept = count === 0 ? ' No row has it.' : (count === 1 ? ' 1 row has it, and it keeps it.' : ' ' + countOf(count, 'row', 'rows') + ' have it, and they keep it.');
            words.push(wordsOf('Remove', 'Removed', 'the option ' + inQuotes(option) + ' from ' + definition.display + '.' + kept));
        });
        if (words.length === 0) { words.push(wordsOf('Put', 'Put', 'the options of ' + definition.display + ' in TrackMaster\'s order.')); }
        return words;
    }

    // Compares the settings of one column that is on the site with its definition. Returns the
    // changes that a run makes, the words for each one, and the lines about what it leaves.
    // isNameTaken is true when another column has the display name, which then stays as it is.
    function compareColumn(definition, column, optionRows, isNameTaken) {
        var changes = {};
        var words = [];
        var notes = [];
        function differs(name, value, text) { changes[name] = value; words.push(text); }
        var isTitle = definition.name === 'Title';
        if (column.display !== definition.display && !isNameTaken) {
            differs('display', definition.display, wordsOf('Change', 'Changed', 'the display name of ' + definition.name + ' from ' + inQuotes(column.display) + ' to ' + inQuotes(definition.display) + '.'));
        }
        if (column.description !== (definition.desc || '')) {
            differs('description', definition.desc || '', wordsOf('Change', 'Changed', 'the description of ' + definition.display + '.'));
        }
        if (definition.type !== 'Calculated' && column.required !== (definition.required === true)) {
            differs('required', definition.required === true, wordsOf('Make', 'Made', definition.display + (definition.required === true ? ' required.' : ' optional.')));
        }
        // An index, unique values, and a rule are only added. SharePoint adds an index by itself,
        // and somebody may have added any of the three on purpose.
        var needsIndex = definition.indexed === true || definition.unique === true || !!definition.onDelete;
        if (needsIndex && !column.indexed) { differs('indexed', true, wordsOf('Add', 'Added', 'an index to ' + definition.display + '.')); }
        if (definition.unique === true && !column.unique) {
            differs('unique', true, wordsOf('Make', 'Made', 'SharePoint refuse two rows with the same ' + definition.display + '.'));
        }
        if (definition.validation && !column.validation) {
            differs('validation', definition.validation, wordsOf('Add', 'Added', 'the rule for the values of ' + definition.display + '.'));
        }
        if (hasOptions(definition) && !sameOrder(column.choices || [], definition.choices)) {
            changes.choices = definition.choices;
            words = words.concat(optionWords(definition, column, optionRows));
        }

        // List setup says that these differ, and leaves them.
        function stays(sentence) { notes.push(sentence + STAYS); }
        function left(what, onSite, wanted) { stays(what + ' is ' + onSite + ' on this site, and TrackMaster ' + (wanted === undefined ? 'sets none' : 'uses ' + wanted) + '.'); }
        if (isLookup(definition)) {
            var target = table.find(definition.to).display;
            if (definition.onDelete && column.onDelete !== definition.onDelete) {
                differs('onDelete', definition.onDelete, wordsOf('Make', 'Made', 'SharePoint refuse to delete a row of ' + target + ' while ' + definition.display + ' points to it.'));
            }
            if (!definition.onDelete && column.onDelete === 'Restrict') {
                stays('SharePoint refuses to delete a row of ' + target + ' while ' + definition.display + ' points to it. TrackMaster does not set that.');
            }
            if (!definition.onDelete && column.onDelete === 'Cascade') {
                stays('When somebody deletes a row of ' + target + ', SharePoint also deletes the rows of this list whose ' + definition.display + ' points to it. TrackMaster does not set that.');
            }
        }
        // SharePoint makes the Title column, so TrackMaster's default value is added when that column
        // has none of either kind. Any other default value that differs stays.
        if (isTitle && !column.def && !column.defFormula && (definition.def !== undefined || definition.defFormula)) {
            if (definition.defFormula) {
                differs('defFormula', definition.defFormula, wordsOf('Add', 'Added', 'the formula for the default value of ' + definition.display + '.'));
            } else {
                differs('def', definition.def, wordsOf('Add', 'Added', 'the default value of ' + definition.display + '.'));
            }
        } else if (!sameDefault(definition, column)) {
            left('The default value of ' + definition.display, column.defFormula ? 'a formula' : column.def ? inQuotes(column.def) : 'empty',
                definition.defFormula ? 'a formula' : definition.def === undefined ? undefined : inQuotes(definition.def));
        }
        var textLimit = definition.maxLength || SHAREPOINT_TEXT_LIMIT;
        if (definition.type === 'Text' && column.maxLength !== null && column.maxLength !== textLimit) { left('The text limit of ' + definition.display, column.maxLength, textLimit); }
        if (column.min !== (definition.min === undefined ? null : definition.min)) { left('The smallest number in ' + definition.display, column.min === null ? 'not set' : column.min, definition.min); }
        if (column.max !== (definition.max === undefined ? null : definition.max)) { left('The largest number in ' + definition.display, column.max === null ? 'not set' : column.max, definition.max); }
        formNotes(definition, column).forEach(stays);
        return { definition: definition, column: column, changes: changes, words: words, notes: notes };
    }

    // Says how the form of a column's values differs from the table. A setting that SharePoint does
    // not give for the column is null, and says nothing.
    function formNotes(definition, column) {
        var notes = [];
        function differ(onSite, wanted) { return onSite !== null && onSite !== wanted; }
        function has(onSite, wanted) { notes.push(definition.display + ' has ' + onSite + ' on this site, and TrackMaster uses ' + wanted + '.'); }
        var canType = definition.type === 'Choice' && definition.fillIn === true;
        if (hasOptions(definition) && differ(column.fillIn, canType)) {
            notes.push(canType ? 'People cannot type an option of their own in ' + definition.display + ' on this site, and TrackMaster allows that.' :
                'People can type an option of their own in ' + definition.display + ' on this site, and TrackMaster does not allow that.');
        }
        if (definition.type === 'DateTime' && differ(column.dateTime, definition.dateTime === true)) {
            if (column.dateTime) { has('a date and a time', 'a date only'); } else { has('a date only', 'a date and a time'); }
        }
        if (definition.type === 'Note' && differ(column.rich, definition.rich === true)) {
            if (column.rich) { has('formatted text', 'plain text'); } else { has('plain text', 'formatted text'); }
        }
        if (definition.type === 'Calculated' && differ(column.result, definition.result)) {
            notes.push('The formula of ' + definition.display + ' gives ' + RESULT_WORDS[column.result] + ' on this site, and TrackMaster uses ' + RESULT_WORDS[definition.result] + '.');
        }
        return notes;
    }

    // True when a column on the site has the default value of the table. It compares no formula with
    // another one, because SharePoint can keep a formula in another form than the one it was given.
    function sameDefault(definition, column) {
        if (column.defFormula || definition.defFormula) { return !!column.defFormula && !!definition.defFormula; }
        return definition.def === undefined ? !column.def : sameValue(definition, column.def);
    }

    // True when a default value on the site is the one in the table. A number can be written in
    // more than one way, such as 1 and 1.0.
    function sameValue(definition, onSite) {
        if ((definition.type === 'Number' || definition.type === 'Currency') && onSite !== '') { return Number(onSite) === Number(definition.def); }
        return String(onSite) === String(definition.def);
    }

    // Returns the list that has the display name that a TrackMaster list needs, or null when the
    // name is free. A TrackMaster list that has another one's name gives it up during a run, so it
    // does not count.
    function holderOf(state, definition, list) {
        var holder = listCalled(state.lists, definition.display);
        if (!holder || (list && holder.id === list.id)) { return null; }
        var isOurs = table.all.some(function (other) { return table.address(other.name).toLowerCase() === holder.address.toLowerCase(); });
        return isOurs ? null : holder;
    }

    // Adds what differs in the settings of a list, and the lines about what a run leaves.
    function compareListSettings(state, definition, list, work, row) {
        var changes = {};
        function differs(name, value, words) { changes[name] = value; work.listWords.push(words); }
        if (list.display !== definition.display && !holderOf(state, definition, list)) {
            differs('display', definition.display, wordsOf('Change', 'Changed', 'the display name of the list from ' + inQuotes(list.display) + ' to ' + inQuotes(definition.display) + '.'));
        }
        if (list.description !== (definition.desc || '')) { differs('description', definition.desc || '', wordsOf('Change', 'Changed', 'the description of the list.')); }
        if (definition.library !== true) {
            if (!list.versions) {
                differs('versions', true, wordsOf('Turn', 'Turned', 'on earlier versions of rows.'));
                changes.versionLimit = VERSION_LIMIT;
            } else if (list.versionLimit !== null && list.versionLimit !== VERSION_LIMIT) {
                var kept = list.versionLimit === 0 ? 'every version' : list.versionLimit === 1 ? 'the last version' : 'the last ' + list.versionLimit + ' versions';
                row.lines.push(lineOf('note', 'versions', '', 'SharePoint keeps ' + kept + ' of each row on this site, and TrackMaster uses ' + VERSION_LIMIT + '.' + STAYS));
            }
            // Turning attached files off removes the files that rows have, so List setup does that
            // only on a list with no rows.
            if (list.attachments && list.rowCount === 0) {
                work.attachmentWords = wordsOf('Turn', 'Turned', 'off attached files.');
                differs('attachments', false, work.attachmentWords);
            }
            if (list.attachments && list.rowCount > 0) {
                row.lines.push(lineOf('note', 'attachments', '', 'Rows on this list can have attached files. The list has rows, so List setup leaves this setting as it is, because ' +
                    'turning it off removes the files. Move the files to the Record Files library first. Then turn off attachments in the advanced settings of the list.'));
            }
            if (list.commentsOff === false) { work.comments = wordsOf('Turn', 'Turned', 'off comments.'); }
        }
        work.listChanges = changes;
    }

    // Adds what differs in who can change a list.
    function compareAccess(definition, found, work, row) {
        var level = definition.membersRole;
        if (!level) { return; }
        var giveLevel = wordsOf('Give', 'Gave', 'site members the level ' + level + ' on this list.');
        var ownRows = wordsOf('Let', 'Let', 'each person change only the rows they added.');
        if (!found) {
            // A new list. Its lines come with the rest of what a run does to it.
            if (definition.onlyOwnRows) { work.access.push({ about: 'own-rows', words: ownRows }); }
            work.access.push({ about: 'level', level: level, words: giveLevel });
            return;
        }
        if (found.accessError) {
            row.lines.push(lineOf('problem', 'level', '', 'List setup could not read who can change this list. ' + messageOf(found.accessError), found.accessError));
            return;
        }
        var access = found.access;
        if (definition.onlyOwnRows && !access.onlyOwnRows) { work.access.push({ about: 'own-rows', words: ownRows }); }
        if (!access.hasMembersGroup) {
            row.lines.push(lineOf('problem', 'level', '', noMembersGroup(level)));
            return;
        }
        var levels = access.memberLevels;
        if (access.hasOwnPermissions && levels.length === 1 && levels[0] === level) { return; }
        // A run that stopped leaves the list with a copy of the site's levels, or with no level for
        // the members. A later run finishes that. Any other level is one that somebody chose.
        var isUnfinished = !access.hasOwnPermissions || levels.length === 0 || levels.slice().sort().join() === access.siteMemberLevels.slice().sort().join();
        if (isUnfinished) { work.access.push({ about: 'level', level: level, words: giveLevel }); return; }
        row.lines.push(lineOf('note', 'level', '', 'Site members have the level ' + joined(levels) + ' on this list, and TrackMaster uses ' + level + '. Somebody may have chosen that, ' +
            'so List setup leaves it. To change it, open the permissions of the list in its settings.'));
    }

    function noMembersGroup(level) {
        return 'This site has no members group, so List setup cannot give site members the level ' + level + '. Set the permissions of the list by hand.';
    }

    // Adds the lines about columns that are on the site and not in the table.
    function notesAboutOthers(definition, found, row) {
        var known = ['Title'].concat(table.columns(definition.name).map(function (column) { return column.name; }));
        found.columns.forEach(function (column) {
            if (known.indexOf(column.name) !== -1 || column.isSharePointOwn || column.isHidden) { return; }
            if (NAME_WITH_CODES.test(column.name)) {
                var better = column.display.replace(/[^A-Za-z0-9]/g, '') || 'FavoriteColor';
                row.lines.push(lineOf('note', 'other', column.name, 'Somebody added the column ' + column.display + ', and its internal name is ' + column.name + '. Reports and flows have to use that name. ' +
                    'For a name that is easier to read, create the column as ' + better + ' first, and then rename it. List setup leaves this column as it is.'));
            } else {
                row.lines.push(lineOf('note', 'other', column.name, 'Somebody added the column ' + column.display + '. List setup leaves it as it is.'));
            }
        });
    }

    // Compares one list. Returns its row of the report, and the work that a run has to do.
    function compareList(state, definition) {
        var found = state.found[definition.name] || null;
        var address = table.address(definition.name);
        var definitions = table.columns(definition.name);
        var row = { name: definition.name, display: definition.display, address: address, isLibrary: definition.library === true, status: 'same', isWaiting: false,
            columnsToAdd: 0, columnsAdded: 0, columnsThere: 0, settings: 0, lines: [] };
        var work = { definition: definition, creates: false, isBlocked: false, listChanges: {}, listWords: [], attachmentWords: null, comments: null, columnsToAdd: [], columnChanges: [], access: [] };
        var holder = holderOf(state, definition, found && found.list);
        if (holder) {
            row.isWaiting = true;
            row.lines.push(lineOf('waiting', 'display', '', 'The list at ' + holder.address + ' has the display name ' + inQuotes(definition.display) + '. This ' + kindWord(definition) +
                ' keeps the name ' + inQuotes(definition.name) + ' until the cutover. Run List setup again after the other list has a new name.'));
        }

        if (!found) {
            work.creates = true;
            work.columnsToAdd = definitions;
            row.columnsToAdd = definitions.length;
            // A list that SharePoint put at another address still has its internal name as its
            // display name, so the next one with that name would be refused.
            var misplaced = listCalled(state.lists, definition.name);
            if (misplaced) {
                work.isBlocked = true;
                row.lines.push(lineOf('problem', 'address', '', 'SharePoint created this ' + kindWord(definition) + ' at ' + misplaced.address + ' instead of ' + address + '. Delete it in its settings. ' +
                    'Then delete it and the earlier one from the site\'s recycle bin and from the second-stage recycle bin, and run List setup again. Leave everything else in both recycle bins.'));
            }
            var oldLinks = countOldLinks(state, definition);
            if (!misplaced && oldLinks > 0) {
                work.isBlocked = true;
                row.lines.push(lineOf('problem', 'old-links', '', 'List setup does not create this list, because ' + (oldLinks === 1 ? '1 list has a column that points' : oldLinks + ' lists have columns that point') +
                    ' to an earlier copy of it. Restore that copy from the recycle bin of this site, then run List setup again.'));
            }
            compareAccess(definition, null, work, row);
            return { row: row, work: work };
        }
        if (!isRightKind(found.list, definition)) {
            work.isBlocked = true;
            row.lines.push(lineOf('problem', 'address', '', 'This site has a ' + (definition.library === true ? 'list' : 'document library') + ' at ' + address + ', and TrackMaster needs a ' +
                kindWord(definition) + ' there. SharePoint cannot change one into the other. Delete it in its settings. Then delete it from the site\'s recycle bin and from the ' +
                'second-stage recycle bin, and run List setup again. Leave everything else in both recycle bins.'));
            return { row: row, work: work };
        }

        compareListSettings(state, definition, found.list, work, row);
        var withTitle = (definition.library === true ? [] : [titleOf(definition)]).concat(definitions);
        withTitle.forEach(function (columnDefinition) {
            var column = columnNamed(found.columns, columnDefinition.name);
            var nameHolder = holderOfName(found, withTitle, columnDefinition);
            if (nameHolder) {
                row.lines.push(lineOf('problem', 'name-taken', columnDefinition.name, 'Somebody added a column with the display name ' + nameHolder.display + ', and its internal name is ' + nameHolder.name +
                    '. TrackMaster needs that display name for its own column ' + columnDefinition.name + '. Rename the added column in the list settings, then run List setup again.'));
            }
            if (!column) {
                if (columnDefinition.name === 'Title') { row.lines.push(lineOf('problem', 'missing', 'Title', 'This list has no Title column, and List setup cannot create one. Delete the list and run List setup again.')); return; }
                // Without a free display name, the new column keeps its internal name until a later run.
                work.columnsToAdd.push(nameHolder ? Object.assign({}, columnDefinition, { display: columnDefinition.name }) : columnDefinition);
                row.columnsToAdd += 1;
                return;
            }
            if (columnDefinition.name !== 'Title') { row.columnsThere += 1; }
            if (column.type !== columnDefinition.type) {
                row.lines.push(lineOf('problem', 'type', column.name, columnDefinition.display + ' is a column of the type ' + column.type + ' on this site, and TrackMaster needs the type ' + columnDefinition.type +
                    '. SharePoint cannot change it. Delete the column in the list settings, then run List setup again. Deleting a column also deletes its values.'));
                return;
            }
            if (isLookup(columnDefinition)) {
                var target = state.found[columnDefinition.to];
                if (!target && column.lookupId && !isOnSite(state, column.lookupId)) {
                    row.lines.push(lineOf('problem', 'lookup', column.name, columnDefinition.display + ' points to a copy of ' + table.find(columnDefinition.to).display + ' that is no longer on this site. Restore that copy from ' +
                        'the recycle bin of this site, then run List setup again. If it is not there, delete this column in the list settings first. Deleting a column also deletes its values.'));
                    return;
                }
                if (column.lookupId !== (target ? target.list.id : null)) {
                    row.lines.push(lineOf('problem', 'lookup', column.name, columnDefinition.display + ' points to another list than ' + table.find(columnDefinition.to).display +
                        '. SharePoint cannot change that. Delete the column in the list settings, then run List setup again. Deleting a column also deletes its values.'));
                    return;
                }
            }
            var compared = compareColumn(columnDefinition, column, found.optionRows[column.name], !!nameHolder);
            compared.notes.forEach(function (text) { row.lines.push(lineOf('note', 'left', column.name, text)); });
            if (compared.words.length > 0) { work.columnChanges.push(compared); }
        });
        compareAccess(definition, found, work, row);
        notesAboutOthers(definition, found, row);
        return { row: row, work: work };
    }

    // Says which columns a run adds to a list: their names when there are few.
    function columnWords(definitions) {
        var names = definitions.map(function (column) { return column.display; });
        if (names.length === 1) { return wordsOf('Add', 'Added', 'the column ' + names[0] + '.'); }
        return wordsOf('Add', 'Added', names.length + ' columns' + (names.length <= NAMES_IN_LINE ? ': ' + joined(names) : '') + '.');
    }

    // Adds a line for everything that a run would do to a list, and gives the list its status.
    function describeWork(row, work) {
        var lines = [];
        function add(about, column, words) { lines.push(lineOf('change', about, column, words.before)); }
        if (work.creates) {
            add('create', '', wordsOf('Create', 'Created', 'the ' + kindWord(work.definition) + ' with ' + countOf(work.columnsToAdd.length, 'column', 'columns') + '.'));
        } else {
            work.listWords.forEach(function (words) { add('settings', '', words); });
            if (work.comments) { add('comments', '', work.comments); }
            if (work.columnsToAdd.length > 0) { add('columns', '', columnWords(work.columnsToAdd)); }
        }
        work.columnChanges.forEach(function (change) { change.words.forEach(function (words) { add('settings', change.definition.name, words); }); });
        work.access.forEach(function (change) { add(change.about, '', change.words); });
        if (!work.creates) { row.settings = lines.filter(function (line) { return line.about !== 'columns'; }).length; }
        var hasProblem = row.lines.some(function (line) { return line.kind === 'problem'; });
        if (hasProblem) { row.status = 'problem'; } else if (work.creates) { row.status = 'create'; } else if (lines.length > 0) { row.status = 'change'; }
        if (!work.isBlocked) { row.lines = row.lines.concat(lines); }
        row.lines = inOrder(row.lines);
    }

    // Puts the lines of a list in the order a person needs them: problems, what is waiting, what
    // changes, and notes.
    function inOrder(lines) {
        var order = ['problem', 'waiting', 'change', 'note'];
        return order.reduce(function (sorted, kind) { return sorted.concat(lines.filter(function (line) { return line.kind === kind; })); }, []);
    }

    // Compares a whole site. Returns the comparison of each list, in the order of the table, the
    // notes about the site, and how many lists a person has to correct before a run can work.
    function compare(state) {
        var compared = table.all.map(function (definition) { return compareList(state, definition); });
        var ours = table.all.filter(function (definition) { return state.found[definition.name] && definition.library !== true; });
        var isUnknown = ours.length > 0 && ours.every(function (definition) { return state.found[definition.name].list.commentsOff === null; });
        return { lists: compared, notes: isUnknown ? [COMMENTS_UNKNOWN] : [], blocked: compared.filter(function (one) { return one.work.isBlocked; }).length };
    }
    var COMMENTS_UNKNOWN = 'SharePoint does not say whether comments are on for these lists, so List setup cannot turn them off. ' +
        'Turn them off by hand in the advanced settings of each list.';

    // ### Check ###

    // Stops before anything is sent when the table of lists has a mistake.
    function checkTable() {
        var mistakes = table.mistakes();
        if (mistakes.length > 0) {
            var error = core.notSent('the table of lists has ' + countOf(mistakes.length, 'mistake', 'mistakes') + ': ' + mistakes.join(' '));
            error.userMessage = 'List setup did nothing, because TrackMaster\'s own table of lists has a mistake. Contact your administrator.';
            throw error;
        }
    }

    // Gives the site of a call: the one in its options, or the site the app is open on.
    async function siteOf(options) {
        await core.start();
        return options && options.site ? options.site : core.site();
    }

    function rowCounts(rowKeys, added, lines) {
        var wanted = table.startingRows.length;
        return { wanted: wanted, there: wanted - missingRows(rowKeys).length, added: added, lines: lines };
    }

    /**
     * Compares the lists of a site with the table of lists, and changes nothing. The person needs
     * permission to read the site's lists.
     * @param {Object} [options]
     * @param {string} [options.site] Another site on the same host. The default is the site the
     *     app is open on.
     * @param {Function} [options.onStep] Called with the steps, in the form that
     *     TrackMaster.ui.Progress takes, each time one of them changes.
     * @returns {Promise<Object>} The report: kind, which is check; site, its address; lists, with
     *     one row for each list; startingRows, with how many TrackMaster has (wanted) and how
     *     many the site has (there); notes about the whole site; blocked, which is
     *     how many lists the person has to correct before a run can change anything; and
     *     stopped, which is ''. A row has the list's name, display, address, isLibrary, its status (create, change, same, or
     *     problem), isWaiting when another list has its display name, columnsToAdd, columnsThere,
     *     settings (how many settings differ), and its lines. A line has its kind (problem,
     *     waiting, change, or note), the internal name of the column it is about, its text, the
     *     HTTP status, and detail, which is SharePoint's own text.
     * @throws {Error} As TrackMaster.core.request does. Of the kind not-sent, when the table of
     *     lists has a mistake; nothing is sent then.
     */
    async function check(options) {
        checkTable();
        var site = await siteOf(options);
        var steps = stepsOf('check', options && options.onStep);
        steps.next();
        try {
            var state = await readSite(site, { columns: steps.next, detail: steps.detail });
            steps.next();
            var compared = compare(state);
            var rows = compared.lists.map(function (one) { describeWork(one.row, one.work); return one.row; });
            steps.finish();
            return { kind: 'check', site: site, lists: rows, startingRows: rowCounts(state.rowKeys, 0, []), notes: compared.notes, blocked: compared.blocked, stopped: '' };
        } catch (error) {
            steps.fail();
            throw error;
        }
    }

    // ### Run ###

    // Keeps what a run did to each list: the lines about it, how many columns it added, and how
    // many of its pieces of work are still to do.
    function newLog(compared) {
        var log = { byList: {}, rows: { added: 0, lines: [] }, commentsRefused: false, commentsUnknown: false };
        compared.lists.forEach(function (one) {
            var work = one.work;
            // A new list has one more piece of work than its columns: setting up its Title column.
            var pieces = (work.creates ? 1 : 0) + (hasTitleWork(work) ? 1 : 0) + work.columnsToAdd.length + work.columnChanges.length + work.access.length +
                (Object.keys(work.listChanges).length > 0 ? 1 : 0) + (work.comments ? 1 : 0);
            log.byList[work.definition.name] = { created: false, added: [], lines: [], left: pieces, isDone: false };
        });
        return log;
    }

    // True for a new list, whose Title column gets its name and its settings near the end of a run.
    function hasTitleWork(work) { return work.creates && work.definition.library !== true; }

    function didPiece(entry, about, column, words) {
        entry.left -= 1;
        (words || []).forEach(function (one) { entry.lines.push(lineOf('change', about, column, one.after)); });
    }

    function failedPiece(entry, about, column, text, error) {
        entry.left -= 1;
        entry.lines.push(lineOf('problem', about, column, text + ' ' + messageOf(error), error));
    }

    // Does one piece of work. A refusal becomes a problem line, and the run goes on. A failure
    // that the rest of the run would meet too stops the run.
    async function attempt(entry, about, column, text, action) {
        try { return { value: await action() }; } catch (error) {
            if (stopsTheRun(error)) { throw error; }
            failedPiece(entry, about, column, text, error);
            return null;
        }
    }

    // Turns comments off on one list. Microsoft Learn does not document this setting, so the
    // first refusal decides what the other lists get: no more tries.
    async function turnCommentsOff(run, entry, id, words) {
        if (run.log.commentsUnknown) { return; }
        if (!run.log.commentsRefused) {
            try {
                await core.lists.change({ site: run.site, id: id, changes: { commentsOff: true } });
                if (words) { entry.lines.push(lineOf('change', 'comments', '', words.after)); }
                return;
            } catch (error) {
                if (stopsTheRun(error)) { throw error; }
                var lists = await core.lists.read({ site: run.site, withComments: true });
                run.log.commentsUnknown = lists.every(function (list) { return list.commentsOff === null; });
                run.log.commentsRefused = !run.log.commentsUnknown;
                if (run.log.commentsUnknown) { return; }
            }
        }
        entry.lines.push(lineOf('problem', 'comments', '', 'Comments are still on, because SharePoint did not let List setup turn them off. ' +
            'Turn them off by hand in the advanced settings of the list.'));
    }

    // A display name that one TrackMaster list has and another one needs. The list that has it
    // gets its own internal name first, so that two lists can also trade their names.
    async function freeNames(run) {
        for (var i = 0; i < table.all.length; i++) {
            var definition = table.all[i];
            var found = run.state.found[definition.name];
            if (!found || found.list.display === definition.display) { continue; }
            var isNeeded = table.all.some(function (other) { return other !== definition && other.display.toLowerCase() === found.list.display.toLowerCase(); });
            if (!isNeeded) { continue; }
            await attempt(run.log.byList[definition.name], 'settings', '', 'List setup could not change the display name of this list.', function () {
                return core.lists.change({ site: run.site, id: found.list.id, changes: { display: definition.name } });
            });
        }
    }

    // Creates one list, checks its address, and gives it its settings.
    async function createOne(run, work) {
        var definition = work.definition;
        var entry = run.log.byList[definition.name];
        var made = await attempt(entry, 'address', '', 'List setup could not create this ' + kindWord(definition) + '.', function () {
            return core.lists.create({ site: run.site, name: definition.name, description: definition.desc || '', isLibrary: definition.library === true, lists: run.state.lists });
        });
        if (!made) { return; }
        var list = made.value;
        entry.created = true;
        entry.left -= 1;
        run.state.lists.push(list);
        run.state.found[definition.name] = { list: list, columns: [] };
        // The list has its internal name so far, because its address comes from its first name. A
        // library keeps SharePoint's own settings for versions and has no attached files.
        var changes = {};
        if (!holderOf(run.state, definition, list)) { changes.display = definition.display; }
        if (definition.library !== true) { changes.attachments = false; changes.versions = true; changes.versionLimit = VERSION_LIMIT; }
        if (Object.keys(changes).length > 0) {
            await attempt({ left: 0, lines: entry.lines }, 'settings', '', 'List setup could not give this ' + kindWord(definition) + ' its display name and settings.', function () {
                return core.lists.change({ site: run.site, id: list.id, changes: changes });
            });
            if (changes.display) { list.display = changes.display; }
        }
        if (definition.library !== true) { await turnCommentsOff(run, entry, list.id, null); }
        run.state.found[definition.name].columns = await core.lists.columns({ site: run.site, id: list.id });
    }

    async function createLists(run, steps) {
        await freeNames(run);
        for (var i = 0; i < run.work.length; i++) {
            var work = run.work[i];
            if (!work.creates || work.isBlocked) { continue; }
            steps.detail(listDetail(i, work.definition));
            await createOne(run, work);
        }
    }

    // The names of the columns that go into the default view of a new list: the first ones that
    // are not long text, calculated, or kept out of it by the table.
    function viewColumns(definition) {
        return table.columns(definition.name).filter(function (column) {
            return column.view !== false && column.type !== 'Note' && column.type !== 'Calculated';
        }).slice(0, COLUMNS_IN_VIEW).map(function (column) { return column.name; });
    }

    // Adds the missing columns of one kind to every list. SharePoint needs the list that a lookup
    // points to, and the columns that a formula names, so each kind has its own turn.
    async function addColumns(run, steps, isWanted) {
        for (var i = 0; i < run.work.length; i++) {
            var work = run.work[i];
            var wanted = work.columnsToAdd.filter(isWanted);
            if (wanted.length === 0) { continue; }
            steps.detail(listDetail(i, work.definition));
            for (var j = 0; j < wanted.length; j++) { await addColumn(run, work, wanted[j]); }
        }
    }

    async function addColumn(run, work, column) {
        var entry = run.log.byList[work.definition.name];
        var found = run.state.found[work.definition.name];
        var made;
        try {
            made = await core.lists.createColumn({
                site: run.site, id: found.list.id, column: column, columns: found.columns,
                lookupId: column.to ? run.state.found[column.to].list.id : undefined,
                inDefaultView: viewColumns(work.definition).indexOf(column.name) !== -1
            });
        } catch (error) {
            // SharePoint can create a column and then refuse its display name or its rule. The column
            // is there then, and a formula can name it.
            var isThere = !!error && !!error.createdColumn;
            if (isThere) { found.columns.push(error.createdColumn); entry.added.push(column); }
            if (stopsTheRun(error)) { throw error; }
            if (isThere) { failedPiece(entry, 'settings', column.name, 'List setup added the column ' + column.display + ', but could not finish its display name or its rule.', error); return; }
            failedPiece(entry, 'missing', column.name, 'List setup could not add the column ' + column.display + '.', error);
            return;
        }
        entry.left -= 1;
        entry.added.push(column);
        found.columns.push(made.column);
        if (made.secondWay) {
            entry.lines.push(lineOf('note', 'formula', column.name, 'SharePoint refused the first way of creating the calculated column ' + column.display +
                ', so List setup created it in a second way. Open the column in the list settings and check its formula.'));
        }
    }

    // A display name that one TrackMaster column of a list has and another one needs. The column that
    // has it gets its own internal name first, so that two columns can also trade their names.
    async function freeColumnNames(run) {
        for (var i = 0; i < run.work.length; i++) {
            var work = run.work[i];
            if (work.creates) { continue; }
            var found = run.state.found[work.definition.name];
            var definitions = (work.definition.library === true ? [] : [titleOf(work.definition)]).concat(table.columns(work.definition.name));
            for (var j = 0; j < definitions.length; j++) { await freeColumnName(run, work, found, definitions, definitions[j]); }
        }
    }

    async function freeColumnName(run, work, found, definitions, definition) {
        var column = columnNamed(found.columns, definition.name);
        if (!column || column.display === definition.display) { return; }
        var isNeeded = definitions.some(function (other) { return other !== definition && other.display.toLowerCase() === column.display.toLowerCase(); });
        if (!isNeeded) { return; }
        var entry = run.log.byList[work.definition.name];
        var made = await attempt({ left: 0, lines: entry.lines }, 'settings', definition.name, 'List setup could not change the display name of ' + definition.name + '.', function () {
            return core.lists.changeColumn({ site: run.site, id: found.list.id, column: column, changes: { display: definition.name } });
        });
        if (made) { column.display = definition.name; }
    }

    // Corrects the settings of the lists and the columns that were there before the run, and
    // sets up the Title column of the new lists. That comes after the calculated columns, whose
    // formulas name the column Title.
    async function correctSettings(run, steps) {
        for (var i = 0; i < run.work.length; i++) {
            var work = run.work[i];
            var entry = run.log.byList[work.definition.name];
            var found = run.state.found[work.definition.name];
            steps.detail(listDetail(i, work.definition));
            if (Object.keys(work.listChanges).length > 0) { await changeOneList(run, work, entry, found.list.id); }
            if (work.comments) { await turnCommentsOff(run, entry, found.list.id, work.comments); entry.left -= 1; }
            var changes = work.columnChanges;
            if (hasTitleWork(work)) {
                var title = compareColumn(titleOf(work.definition), columnNamed(found.columns, 'Title'));
                if (title.words.length > 0) { await changeOneColumn(run, { left: 0, lines: entry.lines }, found.list.id, title, true); }
                entry.left -= 1;
            }
            for (var j = 0; j < changes.length; j++) { await changeOneColumn(run, entry, found.list.id, changes[j], false); }
        }
    }

    // Asks SharePoint how many rows a list has now.
    async function rowsNow(site, definition) {
        var answer = await core.request({ site: site, path: core.listPath({ site: site, list: table.address(definition.name), query: '$select=ItemCount' }) });
        if (!answer || typeof answer.ItemCount !== 'number') { throw core.problem('not-data', 'SharePoint did not say how many rows a list has. Reload this page, then try again.'); }
        return answer.ItemCount;
    }

    // Takes the change of attached files out of the work when the list has rows by now, because it
    // removes the files that rows have. A run can be several minutes old at this point.
    async function keepFilesOfNewRows(run, work) {
        if (work.listChanges.attachments !== false || await rowsNow(run.site, work.definition) === 0) { return; }
        delete work.listChanges.attachments;
        work.listWords = work.listWords.filter(function (words) { return words !== work.attachmentWords; });
    }

    async function changeOneList(run, work, entry, id) {
        var checked = await attempt(entry, 'settings', '', 'List setup could not change the settings of this list.', function () { return keepFilesOfNewRows(run, work); });
        if (!checked) { return; }
        if (Object.keys(work.listChanges).length === 0) { entry.left -= 1; return; }
        var made = await attempt(entry, 'settings', '', 'List setup could not change the settings of this list.', function () {
            return core.lists.change({ site: run.site, id: id, changes: work.listChanges });
        });
        if (made) { didPiece(entry, 'settings', '', work.listWords); }
    }

    async function changeOneColumn(run, entry, id, change, isPartOfCreating) {
        var made = await attempt(entry, 'settings', change.definition.name, 'List setup could not change the settings of ' + change.definition.display + '.', function () {
            return core.lists.changeColumn({ site: run.site, id: id, column: change.column, changes: change.changes });
        });
        if (made) { didPiece(entry, 'settings', change.definition.name, isPartOfCreating ? [] : change.words); }
    }

    async function setAccess(run, steps) {
        for (var i = 0; i < run.work.length; i++) {
            var work = run.work[i];
            var entry = run.log.byList[work.definition.name];
            for (var j = 0; j < work.access.length; j++) {
                steps.detail(listDetail(i, work.definition));
                await setOneAccess(run, entry, run.state.found[work.definition.name].list.id, work.access[j]);
            }
        }
    }

    async function setOneAccess(run, entry, id, change) {
        try {
            if (change.level) { await core.lists.setMemberLevel({ site: run.site, id: id, level: change.level }); }
            else { await core.lists.change({ site: run.site, id: id, changes: { onlyOwnRows: true } }); }
            didPiece(entry, change.about, '', [change.words]);
        } catch (error) {
            if (stopsTheRun(error)) { throw error; }
            if (change.level && error.kind === 'not-found' && error.status === 0) {
                entry.left -= 1;
                entry.lines.push(lineOf('problem', change.about, '', noMembersGroup(change.level)));
                return;
            }
            failedPiece(entry, change.about, '', 'List setup could not set who can change this list.', error);
        }
    }

    // Adds the starting rows that a site does not have. rowKeys has the keys of the rows that are
    // there. It counts each row in result right away, and adds a line for each one that SharePoint
    // refused, so that the counts are right when a failure stops it.
    async function addRows(site, rowKeys, result) {
        var missing = missingRows(rowKeys);
        for (var i = 0; i < missing.length; i++) {
            var row = missing[i];
            try {
                await core.send({ site: site, path: core.listPath({ site: site, list: table.address(row.list), rest: '/items' }), method: 'POST', body: row.values });
                result.added += 1;
                rowKeys[row.list].push(row.key.toLowerCase());
            } catch (error) {
                if (stopsTheRun(error)) { throw error; }
                result.lines.push(lineOf('problem', 'row', '', 'List setup could not add the starting row ' + inQuotes(row.values.Title) + '. ' + messageOf(error), error));
            }
        }
    }

    /**
     * Adds the starting rows that a site does not have yet. It finds a row by its Legacy Key, so
     * it adds no row twice, and it never changes one that is there. List setup and the migration
     * both use it. The person needs permission to add items to the four lists.
     * @param {Object} [options] site, another site on the same host. The default is the site the
     *     app is open on.
     * @returns {Promise<{wanted: number, there: number, added: number, lines: Array<Object>}>} How
     *     many starting rows TrackMaster has, how many were there before, how many were added,
     *     and a line for each one that SharePoint refused.
     * @throws {Error} As TrackMaster.core.request does, such as when one of the lists is missing.
     */
    async function addStartingRows(options) {
        var site = await siteOf(options);
        var keys = await readRowKeys(site, null);
        var counts = rowCounts(keys, 0, []);
        await addRows(site, keys, counts);
        return counts;
    }

    // Stops a run for a person who may not create lists, before anything is changed.
    async function checkMayManage(site) {
        if (!(await core.hasPermission({ site: site, kind: 'ManageLists' }))) {
            throw core.problem('refused', 'You do not have permission to manage lists on this site, so List setup changed nothing. Ask a site owner to run it.');
        }
    }

    // Builds the row of the report for one list, from what the run did and from what the site has
    // afterward. after is null when the site could not be read again.
    function finishedRow(before, after, entry, isStopped) {
        var row = after ? after.row : before.row;
        var lines = [];
        var done = entry.added.length;
        if (entry.created) {
            var all = before.work.columnsToAdd.length;
            lines.push(lineOf('change', 'create', '', 'Created the ' + kindWord(before.work.definition) + ' with ' + (done === all ? countOf(all, 'column', 'columns') : done + ' of its ' + all + ' columns') + '.'));
        } else if (done > 0) {
            lines.push(lineOf('change', 'columns', '', columnWords(entry.added).after));
        }
        lines = lines.concat(entry.lines);
        // What the site says now. A problem that the run already has a line for is not said twice.
        var isSaid = function (about, column) { return lines.some(function (line) { return line.kind === 'problem' && line.about === about && line.column === column; }); };
        if (after) {
            row.lines.forEach(function (line) { if (line.kind !== 'change' && !(line.kind === 'problem' && isSaid(line.about, line.column))) { lines.push(line); } });
            if (!isStopped) { lines = lines.concat(notKept(after.work, isSaid)); }
        } else {
            // The site could not be read again, so what the first comparison said still counts.
            lines = lines.concat(row.lines.filter(function (line) { return line.kind !== 'change' && !(line.kind === 'problem' && isSaid(line.about, line.column)); }));
        }
        var hasProblem = lines.some(function (line) { return line.kind === 'problem'; });
        var isLeft = isStopped && (after ? hasWorkLeft(after.work) : entry.left > 0);
        var settings = entry.created ? 0 : lines.filter(function (line) { return line.kind === 'change' && line.about !== 'columns'; }).length;
        var status = 'same';
        if (hasProblem) { status = 'problem'; } else if (isLeft) { status = 'unfinished'; } else if (entry.created) { status = 'created'; } else if (settings > 0 || done > 0) { status = 'changed'; }
        row.lines = inOrder(lines);
        row.status = status;
        row.settings = settings;
        row.columnsAdded = done;
        return row;
    }

    function hasWorkLeft(work) {
        return work.creates || work.columnsToAdd.length > 0 || work.columnChanges.length > 0 || work.access.length > 0 || !!work.comments || Object.keys(work.listChanges).length > 0;
    }

    // The lines about changes that SharePoint accepted and that are not on the site afterward.
    function notKept(work, isSaid) {
        var lines = [];
        function add(about, column, words) {
            if (isSaid(about, column)) { return; }
            lines.push(lineOf('problem', about, column, 'SharePoint did not keep this change: ' + words.before + ' Make it by hand in the settings of the list, or run List setup again.'));
        }
        work.listWords.forEach(function (words) { add('settings', '', words); });
        if (work.comments) { add('comments', '', work.comments); }
        work.columnsToAdd.forEach(function (column) { if (!work.creates) { add('missing', column.name, columnWords([column])); } });
        work.columnChanges.forEach(function (change) { change.words.forEach(function (words) { add('settings', change.definition.name, words); }); });
        work.access.forEach(function (change) { add(change.about, '', change.words); });
        return lines;
    }

    function notAsNeeded(count) {
        return (count === 1 ? '1 list is' : count + ' lists are') + ' not on this site as TrackMaster needs ' + (count === 1 ? 'it' : 'them') + '. Correct that first, then run List setup again.';
    }

    // Creates and corrects everything, in the order that SharePoint needs. Returns what stopped
    // the run, or ''.
    async function carryOut(run, steps, withRows) {
        steps.next();
        var blocked = run.work.filter(function (work) { return work.isBlocked; }).length;
        if (blocked > 0) { return 'List setup changed nothing, because ' + notAsNeeded(blocked); }
        await createLists(run, steps);
        var missing = run.work.filter(function (work) { return work.creates && !run.log.byList[work.definition.name].created; }).length;
        if (missing > 0) { return 'List setup stopped before it added columns, because ' + notAsNeeded(missing); }
        steps.next();
        await freeColumnNames(run);
        await addColumns(run, steps, function (column) { return !isLookup(column) && column.type !== 'Calculated'; });
        steps.next();
        await addColumns(run, steps, isLookup);
        steps.next();
        await addColumns(run, steps, function (column) { return column.type === 'Calculated'; });
        steps.next();
        await correctSettings(run, steps);
        steps.next();
        await setAccess(run, steps);
        if (!withRows) { steps.skip(); return ''; }
        steps.next();
        await addRows(run.site, run.state.rowKeys, run.log.rows);
        return '';
    }

    // Allows one run or one removal at a time in this page.
    async function alone(action) {
        if (isWorking) { throw core.problem('not-sent', 'List setup is already running in this page. Wait until it finishes.'); }
        isWorking = true;
        try { return await action(); } finally {
            isWorking = false;
            // What the site is missing can be different now.
            missingLoad = null;
        }
    }

    /**
     * Creates the lists, the library, and the columns that a site is missing, and corrects the
     * ones that differ from the table of lists. Nothing that is on the site is removed, except an
     * option of a choice column that the table does not have. A run that stopped is safe to start
     * again. Then it reads the site once more, so the report says what is really there. The
     * person needs permission to manage lists (the ManageLists permission), and permission to
     * manage permissions for the three lists that have their own.
     * @param {Object} [options]
     * @param {string} [options.site] Another site on the same host. The default is the site the
     *     app is open on.
     * @param {boolean} [options.addStartingRows] True to add the starting rows that are missing.
     * @param {Function} [options.onStep] As for check.
     * @returns {Promise<Object>} The report, in the form that check gives, with kind run. The
     *     status of a row is created, changed, same, problem, or unfinished. columnsAdded and
     *     settings count what the run did, startingRows.added how many rows it added, and
     *     startingRows.lines the rows that SharePoint refused. stopped says why the run ended
     *     early, and is '' when it did not.
     * @throws {Error} As check does, and before anything is changed only. Of the kind refused,
     *     when the person may not manage lists. Of the kind not-sent, while another run works.
     */
    function run(options) {
        return alone(async function () {
            checkTable();
            var opts = options || {};
            var site = await siteOf(opts);
            var steps = stepsOf('run', opts.onStep);
            steps.next();
            var before;
            var current;
            try {
                await checkMayManage(site);
                var state = await readSite(site, { detail: steps.detail });
                before = compare(state);
                current = { site: site, state: state, work: before.lists.map(function (one) { return one.work; }), log: newLog(before) };
            } catch (error) {
                steps.fail();
                throw error;
            }
            var rowsBefore = rowCounts(current.state.rowKeys, 0, []);
            var stopped = '';
            var canReadAgain = true;
            try {
                stopped = await carryOut(current, steps, opts.addStartingRows === true);
            } catch (error) {
                canReadAgain = false;
                stopped = messageOf(error) + SAFE_AGAIN;
                if (!error || !error.kind) { console.error('TrackMaster: List setup stopped because of a mistake in the app.'); }
            }
            var after = null;
            if (canReadAgain) {
                // A run that stopped before its last steps goes from there to the last one.
                if (stopped) { steps.fail(); } else { steps.next(); }
                try {
                    after = compare(await readSite(site, { detail: stopped ? function () {} : steps.detail }));
                } catch (error) {
                    stopped = stopped || 'List setup made its changes and could not read the site again to check them. ' + messageOf(error) + ' Then select Check.';
                }
            }
            if (stopped) { steps.fail(); } else { steps.finish(); }
            return {
                kind: 'run', site: site,
                lists: before.lists.map(function (one, index) {
                    return finishedRow(one, after ? after.lists[index] : null, current.log.byList[one.work.definition.name], stopped !== '');
                }),
                startingRows: { wanted: rowsBefore.wanted, there: rowsBefore.there, added: current.log.rows.added, lines: current.log.rows.lines },
                notes: after ? after.notes : [], blocked: (after || before).blocked, stopped: stopped
            };
        });
    }

    // ### The Report in Words ###

    function sumOf(report, name) { return report.lists.reduce(function (sum, row) { return sum + row[name]; }, 0); }

    function countStatus(report, status, isLibrary) {
        return report.lists.filter(function (row) { return row.status === status && row.isLibrary === isLibrary; }).length;
    }

    // How many lists or libraries a report creates. A list that was created and has a problem counts too.
    function countCreated(report, isLibrary) {
        return report.lists.filter(function (row) {
            return row.isLibrary === isLibrary && row.lines.some(function (line) { return line.about === 'create'; });
        }).length;
    }

    /**
     * Says what a report means, in a few sentences.
     * @param {Object} report The report that check or run gave.
     * @returns {Array<string>} The sentences, such as "List setup would create 42 lists and 1
     *     document library and add 504 columns."
     */
    function summary(report) {
        var isRun = report.kind === 'run';
        if (!isRun && report.blocked > 0) { return ['List setup cannot change anything on this site until you correct ' + countOf(report.blocked, 'list', 'lists') + '.']; }
        var sentences = [];
        var parts = [];
        var created = listsAndLibraries(countCreated(report, false), countCreated(report, true));
        var columns = sumOf(report, isRun ? 'columnsAdded' : 'columnsToAdd');
        var settings = sumOf(report, 'settings');
        if (created) { parts.push((isRun ? 'created ' : 'create ') + created); }
        if (columns > 0) { parts.push((isRun ? 'added ' : 'add ') + countOf(columns, 'column', 'columns')); }
        var start = isRun ? 'List setup ' : 'List setup would ';
        if (parts.length > 0) { sentences.push(start + joined(parts) + '.'); }
        if (settings > 0) {
            // The settings get a sentence of their own, because there can be many of them.
            if (parts.length > 0) { start = isRun ? 'It ' : 'It would '; }
            parts.push((isRun ? 'changed ' : 'change ') + countOf(settings, 'setting', 'settings'));
            sentences.push(start + parts[parts.length - 1] + '.');
        }
        var hasProblem = countProblems(report) > 0;
        var hasRows = report.startingRows.added > 0;
        if (parts.length === 0 && !hasProblem && !report.stopped) {
            sentences.push(isRun ? 'Every list, library, and column was on this site already.' + (hasRows ? '' : ' List setup changed nothing.') :
                'Every list, library, and column is on this site. There is nothing to do.');
        }
        if (parts.length === 0 && !hasRows && (hasProblem || report.stopped)) { sentences.push(isRun ? 'List setup changed nothing.' : 'There is nothing that List setup can do until you correct the problems.'); }
        if (hasRows) { sentences.push('List setup added ' + countOf(report.startingRows.added, 'starting row', 'starting rows') + '.'); }
        var waiting = report.lists.filter(function (row) { return row.isWaiting; }).length;
        if (waiting > 0) { sentences.push(waiting === 1 ? '1 list is waiting for the cutover.' : waiting + ' lists are waiting for the cutover.'); }
        return sentences;
    }

    /**
     * Counts the problems in a report, those of the starting rows too.
     * @param {Object} report The report that check or run gave.
     * @returns {number} How many lines are about a problem.
     */
    function countProblems(report) {
        return report.lists.reduce(function (sum, row) {
            return sum + row.lines.filter(function (line) { return line.kind === 'problem'; }).length;
        }, report.startingRows.lines.length);
    }

    /**
     * Says whether a run would change anything after a check.
     * @param {Object} report The report that check gave.
     * @param {boolean} [withRows] True to count the starting rows too.
     * @returns {boolean} True when the run has something to do. False while the person has to correct
     *     a list first, because a run then changes nothing.
     */
    function hasWork(report, withRows) {
        if (report.blocked > 0) { return false; }
        var hasLists = report.lists.some(function (row) { return row.lines.some(function (line) { return line.kind === 'change'; }); });
        return hasLists || (withRows === true && report.startingRows.there < report.startingRows.wanted);
    }

    /**
     * Gives the status of a list as a person reads it.
     * @param {Object} row A row of a report.
     * @returns {string} Such as "To create", "Up to date", or "Waiting for the cutover".
     */
    function statusWords(row) {
        if (!row.isWaiting) { return STATUS_WORDS[row.status]; }
        return row.status === 'same' ? WAITING_WORDS : STATUS_WORDS[row.status] + ', ' + WAITING_WORDS.charAt(0).toLowerCase() + WAITING_WORDS.slice(1);
    }

    /**
     * Gives a report as the rows of a table for a downloaded file. It has the app's own messages
     * and the HTTP status, and never SharePoint's own text.
     * @param {Object} report The report that check or run gave.
     * @returns {{name: string, columns: Array<string>, rows: Array<Array<string>>}} The name of the
     *     sheet, its headings, and its rows, with every value as text.
     */
    function sheet(report) {
        var rows = [];
        function add(display, address, status, line) {
            rows.push([display, address, status, line ? line.column : '', line ? line.text : '', line && line.status ? String(line.status) : '']);
        }
        report.lists.forEach(function (row) {
            if (row.lines.length === 0) { add(row.display, row.address, statusWords(row), null); }
            row.lines.forEach(function (line) { add(row.display, row.address, statusWords(row), line); });
        });
        report.startingRows.lines.forEach(function (line) { add('Starting rows', '', STATUS_WORDS.problem, line); });
        report.notes.forEach(function (text) { add('All lists', '', 'Note', lineOf('note', 'site', '', text)); });
        if (report.stopped) { add('All lists', '', STATUS_WORDS.unfinished, lineOf('problem', 'site', '', report.stopped)); }
        return { name: 'List setup', columns: ['List', 'Address', 'Status', 'Column', 'Details', 'HTTP status'], rows: rows };
    }

    // ### Remove Empty Lists ###

    // Returns the TrackMaster lists that can go and the ones that stay, with the reason. mayGo
    // says whether the person allows one of them to go. Every other list of the site stays, so a
    // TrackMaster list that one of those points to stays too, and so on.
    async function planRemoval(site, mayGo) {
        var lists = await core.lists.read({ site: site });
        var ours = [];
        table.all.forEach(function (definition) {
            var list = listAt(lists, table.address(definition.name));
            if (list) { ours.push({ name: definition.name, display: definition.display, address: list.address, list: list, reason: '' }); }
        });
        ours.forEach(function (one) {
            if (one.list.rowCount > 0) {
                one.reason = one.list.isLibrary ? 'It has ' + countOf(one.list.rowCount, 'file or folder', 'files and folders') + '.' : 'It has ' + countOf(one.list.rowCount, 'row', 'rows') + '.';
            } else if (!mayGo(one.name)) {
                one.reason = 'It was not in the list of lists to move.';
            }
        });
        // ours gets shorter as lists move. everyone keeps all of them.
        // toCheck has the sentences about a delete rule that could not be put back before the work stopped.
        var plan = { site: site, ours: ours, everyone: ours.slice(), columns: {}, toCheck: '' };
        var staying = lists.filter(function (list) {
            var own = ours.filter(function (one) { return one.list === list; })[0];
            return !own || own.reason !== '';
        });
        await keepTargets(plan, staying);
        return plan;
    }

    // Reads the columns of a list once. A list that refuses the read can point to a list of
    // TrackMaster, a hidden one too, so the removal then stops and names that list.
    async function columnsOf(plan, list) {
        if (!plan.columns[list.id]) {
            try {
                plan.columns[list.id] = await core.lists.columns({ site: plan.site, id: list.id });
            } catch (error) {
                if (!stopsTheRun(error)) {
                    error.userMessage = 'TrackMaster could not read the columns of the ' + (list.isHidden ? 'hidden list ' : 'list ') + inQuotes(list.display) +
                        ', so it does not know which lists that list needs. It moves no list until it can read them. ' + messageOf(error);
                }
                throw error;
            }
        }
        return plan.columns[list.id];
    }

    function pointsTo(columns, listId) { return columns.some(function (column) { return column.lookupId === listId; }); }

    // Puts lists into groups, in the order to move them: a list goes before the lists that it points
    // to. Lists that point to each other, such as Teams and People, are in one group.
    async function groupsOf(plan, lists) {
        var reach = {};
        for (var i = 0; i < lists.length; i++) { await columnsOf(plan, lists[i].list); }
        // Every list that a list points to, also through other lists, and the list itself.
        lists.forEach(function (from) {
            var seen = [from];
            for (var at = 0; at < seen.length; at++) {
                var columns = plan.columns[seen[at].list.id];
                lists.forEach(function (to) { if (seen.indexOf(to) === -1 && pointsTo(columns, to.list.id)) { seen.push(to); } });
            }
            reach[from.name] = seen;
        });
        var groups = [];
        lists.forEach(function (one) {
            var isGrouped = groups.some(function (group) { return group.indexOf(one) !== -1; });
            if (!isGrouped) { groups.push(reach[one.name].filter(function (other) { return reach[other.name].indexOf(one) !== -1; })); }
        });
        // A list reaches more lists than any list that it points to, so the longest reach goes first.
        return groups.sort(function (one, other) { return reach[other[0].name].length - reach[one[0].name].length; });
    }

    // Keeps a whole group when one of its lists has rows by now, because the lists point to each other.
    async function keepGroupWithRows(plan, group) {
        if (group.length < 2) { return; }
        var lists = await core.lists.read({ site: plan.site });
        for (var i = 0; i < group.length; i++) {
            var now = lists.filter(function (list) { return list.id === group[i].list.id; })[0];
            if (group[i].reason || !now || now.rowCount === 0) { continue; }
            group[i].reason = 'Somebody added a row to it.';
            await keepTargets(plan, [group[i].list]);
        }
    }

    // Returns the moved lists that a list that stayed needs, each with the reason to restore it: the
    // ones that it points to, and the ones that those point to.
    function listsToRestore(plan, moved) {
        var isMoved = function (one) { return moved.some(function (other) { return other.name === one.name; }); };
        var needed = plan.everyone.filter(function (one) { return !isMoved(one); });
        var restore = [];
        for (var at = 0; at < needed.length; at++) {
            var from = needed[at];
            plan.everyone.forEach(function (one) {
                if (needed.indexOf(one) !== -1 || !pointsTo(plan.columns[from.list.id] || [], one.list.id)) { return; }
                needed.push(one);
                restore.push({ name: one.name, display: one.display, address: one.address, reason: from.display + ' has a column that points to it.' });
            });
        }
        return restore;
    }

    // Keeps every TrackMaster list that one of the staying lists points to, and then the lists
    // that those point to.
    async function keepTargets(plan, staying) {
        var queue = staying.slice();
        var passed = [];
        while (queue.length > 0) {
            var from = queue.shift();
            var columns = await columnsOf(plan, from);
            plan.everyone.forEach(function (one) {
                if (!pointsTo(columns, one.list.id) || one.reason || one.list.id === from.id) { return; }
                if (plan.ours.indexOf(one) === -1) {
                    // It moved already, and somebody has to restore it. So the lists that it points to stay too.
                    if (passed.indexOf(one) === -1) { passed.push(one); queue.push(one.list); }
                    return;
                }
                one.reason = from.display + ' has a column that points to it.';
                queue.push(one.list);
            });
        }
    }

    function shortForm(one) { return { name: one.name, display: one.display, address: one.address, reason: one.reason }; }

    /**
     * Says which empty TrackMaster lists could go to the recycle bin, and which ones stay. It
     * changes nothing. It is for starting over on a test site.
     * @param {Object} [options] site, another site on the same host. The default is the site the
     *     app is open on.
     * @returns {Promise<{site: string, remove: Array<Object>, keep: Array<Object>}>} The address of
     *     the site, the lists with no rows, and the lists that stay because they have rows or
     *     because a list that stays points to them. Each one has name, display, address, and
     *     reason, which is '' for a list that can go.
     * @throws {Error} As TrackMaster.core.request does. When SharePoint refuses to show the columns
     *     of a list, userMessage names that list.
     */
    async function emptyLists(options) {
        var site = await siteOf(options);
        var plan = await planRemoval(site, function () { return true; });
        return {
            site: site,
            remove: plan.ours.filter(function (one) { return one.reason === ''; }).map(shortForm),
            keep: plan.ours.filter(function (one) { return one.reason !== ''; }).map(shortForm)
        };
    }

    /**
     * Moves empty TrackMaster lists to the site's recycle bin. It reads the site again first, and
     * asks for the number of rows of each list right before it moves it. It never moves a list
     * that is not in names, that has rows, or that a list that stays points to. It takes the
     * delete rule away from the columns of a list before the move, because SharePoint refuses the
     * move otherwise, and puts the rule back when the list stays. When the answer to a move gets
     * lost, it asks SharePoint whether the list is still there. When SharePoint refuses to move a
     * list after one that it points to, the result says which list to restore. The person needs
     * permission to manage lists (the ManageLists permission).
     * @param {Object} options
     * @param {Array<string>} options.names The internal names of the lists that the person
     *     confirmed, as emptyLists gave them.
     * @param {string} [options.site] Another site on the same host. The default is the site the
     *     app is open on.
     * @param {Function} [options.onStep] As for check.
     * @returns {Promise<{site: string, moved: Array<Object>, kept: Array<Object>, failed: Array<Object>, restore: Array<Object>, stopped: string}>}
     *     The lists that went to the recycle bin; the confirmed lists that stayed, with the
     *     reason; the ones that SharePoint refused to move, or whose delete rule could not be put
     *     back, with the reason and SharePoint's own text in detail; the ones of moved that a list that stayed needs, with the reason to
     *     restore them; and why the work ended early, or ''.
     * @throws {Error} As run does, and before anything is moved only.
     */
    function removeEmptyLists(options) {
        return alone(async function () {
            var names = options && Array.isArray(options.names) ? options.names : [];
            var site = await siteOf(options);
            var steps = stepsOf('remove', options && options.onStep);
            steps.next();
            var plan;
            var groups;
            try {
                await checkMayManage(site);
                plan = await planRemoval(site, function (name) { return names.indexOf(name) !== -1; });
                groups = await groupsOf(plan, plan.ours.filter(function (one) { return one.reason === ''; }));
            } catch (error) {
                steps.fail();
                throw error;
            }
            var confirmed = plan.ours.filter(function (one) { return names.indexOf(one.name) !== -1; });
            var result = { site: site, moved: [], kept: [], failed: [], restore: [], stopped: '' };
            steps.next();
            try {
                for (var i = 0; i < groups.length; i++) {
                    await keepGroupWithRows(plan, groups[i]);
                    for (var j = 0; j < groups[i].length; j++) {
                        if (groups[i][j].reason) { continue; }
                        steps.detail(groups[i][j].display);
                        await removeOne(plan, groups[i][j], result);
                    }
                }
                steps.finish();
            } catch (error) {
                steps.fail();
                result.stopped = messageOf(error) + plan.toCheck + ' You can start again. The lists that are already in the recycle bin stay there.';
            }
            result.kept = confirmed.filter(function (one) { return one.reason !== '' && !one.isFailed; }).map(shortForm);
            result.restore = listsToRestore(plan, result.moved);
            return result;
        });
    }

    // Takes the delete rule away from each column of a list that has one. While a lookup has a
    // delete rule, SharePoint moves neither its own list nor the list that it points to. Each
    // column whose rule is gone, or may be gone, is added to changed.
    async function takeRulesAway(plan, one, columns, changed) {
        for (var i = 0; i < columns.length; i++) {
            changed.push(columns[i]);
            try {
                await core.lists.changeColumn({ site: plan.site, id: one.list.id, column: columns[i], changes: { onDelete: 'None' } });
            } catch (error) {
                // After any other error nobody knows whether SharePoint made the change.
                if (error && (error.kind === 'refused' || error.kind === 'not-sent')) { changed.pop(); }
                throw error;
            }
        }
    }

    // Gives the columns of a list that stays their delete rule again. Returns the sentences about
    // the columns that did not get it, or ''.
    async function putRulesBack(plan, one, changed) {
        var sentences = '';
        for (var i = 0; i < changed.length; i++) {
            try {
                await core.lists.changeColumn({ site: plan.site, id: one.list.id, column: changed[i], changes: { onDelete: changed[i].onDelete } });
            } catch (error) {
                // The list is gone, so it moved although no answer said so.
                if (error && error.kind === 'not-found') { return ''; }
                sentences += ' List setup turns off the delete rule of the column ' + changed[i].display + ' in ' + one.display + ' before it moves the list, and it could not make ' +
                    'sure that the rule is on again. In SharePoint, open the settings of ' + one.display + ', then the column ' + changed[i].display +
                    '. Turn on "Enforce relationship behavior" with "' + changed[i].onDelete + ' delete" if it is off.';
            }
        }
        return sentences;
    }

    // Moves one list when it has no rows. Returns false when it has rows.
    async function moveIfEmpty(plan, one, changed) {
        var columns = (await columnsOf(plan, one.list)).filter(function (column) { return column.onDelete === 'Restrict' || column.onDelete === 'Cascade'; });
        if (columns.length > 0) {
            if (await rowsNow(plan.site, one) > 0) { return false; }
            await takeRulesAway(plan, one, columns, changed);
        }
        return core.lists.recycleEmpty({ site: plan.site, id: one.list.id });
    }

    // Says whether a list left the site, after an error on its move. The answer can get lost after
    // SharePoint moved the list. Returns true, false, or null when SharePoint does not say.
    async function isGone(plan, one, error) {
        if (error && (error.kind === 'refused' || error.kind === 'not-sent' || error.kind === 'signed-out')) { return false; }
        try {
            var lists = await core.lists.read({ site: plan.site });
            return !lists.some(function (list) { return list.id === one.list.id; });
        } catch (noAnswer) {
            return null;
        }
    }

    function addMoved(plan, one, result) {
        result.moved.push(shortForm(one));
        plan.ours = plan.ours.filter(function (other) { return other !== one; });
    }

    // Adds a list that stays to the ones that need somebody. detail is SharePoint's own text, or ''.
    function addFailed(one, result, detail) {
        one.isFailed = true;
        var failed = shortForm(one);
        failed.detail = detail;
        result.failed.push(failed);
    }

    async function removeOne(plan, one, result) {
        var changed = [];
        try {
            if (await moveIfEmpty(plan, one, changed)) {
                addMoved(plan, one, result);
                return;
            }
            var left = await putRulesBack(plan, one, changed);
            one.reason = 'Somebody added a row to it.' + left;
            // A rule that is still off needs somebody, so the list then counts as a problem.
            if (left) { addFailed(one, result, ''); }
        } catch (error) {
            var gone = await isGone(plan, one, error);
            if (gone) {
                addMoved(plan, one, result);
                return;
            }
            var toCheck = await putRulesBack(plan, one, changed);
            if (gone === null) {
                toCheck = ' SharePoint did not say whether it moved ' + one.display + '. Look for it in the recycle bin of this site. ' +
                    'If it is there, restore it before you start again.' + toCheck;
            }
            if (stopsTheRun(error)) {
                plan.toCheck = toCheck;
                throw error;
            }
            one.reason = messageOf(error) + toCheck;
            addFailed(one, result, error.detail || '');
        }
        // The list stays, so the lists that it points to stay too.
        await keepTargets(plan, [one.list]);
    }

    // ### What a Site Is Missing ###

    /**
     * Counts the TrackMaster lists that the site is missing. It asks SharePoint once for each
     * time the page is loaded, and again after a run or a removal.
     * @param {Object} [options]
     * @param {boolean} [options.again] True to ask SharePoint now, whatever an earlier call found.
     * @returns {Promise<{lists: number, libraries: number, hasNone: boolean}>} How many lists and
     *     libraries are missing, and whether the site has none of them.
     * @throws {Error} As TrackMaster.core.request does. A call after a failure asks again.
     */
    function missing(options) {
        if (!missingLoad || (options && options.again === true)) {
            var load = core.lists.read().then(function (lists) {
                var gone = table.all.filter(function (definition) { return !listAt(lists, table.address(definition.name)); });
                var libraries = gone.filter(function (definition) { return definition.library === true; }).length;
                return { lists: gone.length - libraries, libraries: libraries, hasNone: gone.length === table.all.length };
            });
            missingLoad = load;
            load.then(null, function () { if (missingLoad === load) { missingLoad = null; } });
        }
        return missingLoad;
    }

    TrackMaster.setup = {
        check: check,
        run: run,
        addStartingRows: addStartingRows,
        emptyLists: emptyLists,
        removeEmptyLists: removeEmptyLists,
        missing: missing,
        summary: summary,
        countProblems: countProblems,
        hasWork: hasWork,
        statusWords: statusWords,
        listsAndLibraries: listsAndLibraries,
        sheet: sheet
    };
})();
