/*
This file is part of TrackMaster
tests/list-setup.spec.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: Checks of the table of lists and of the work of List setup: what Check reports, what a run
         creates and corrects, the starting rows, and removing empty lists. They run in Node.js
         against the stand-in for SharePoint. tests/list-setup-screen.spec.js checks the screen.
Notes: See README file for documentation and full license information.
       Every name and address here is made up.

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

const { test, expect } = require('@playwright/test');
const { MASKS, SITE_URL, SUBSITE_URL, SUBSITE_PATH } = require('../src/spdev/tests/sharepoint-stand-in.js');
const { withFetch } = require('../src/spdev/tests/check-tools.js');
const { loadApp, ownerStandIn, finishedSite, earlierSite, fieldOf, removeColumn, changesSent, plain } = require('./setup-tools');

// ### Load Configuration ###

const LISTS = 42;
const COLUMNS = 504;
const STARTING_ROWS = 12;

// ### Small Functions ###

// The row of a report for one list.
function rowOf(report, name) { return report.lists.filter(function (row) { return row.name === name; })[0]; }

// The lines of one list, such as "change FollowUpDate: Change the display name ...".
function linesOf(report, name, kind) {
    return rowOf(report, name).lines.filter(function (line) { return !kind || line.kind === kind; }).map(function (line) { return line.text; });
}

// How many lists of a report have each status.
function statuses(report) {
    const counts = {};
    report.lists.forEach(function (row) { counts[row.status] = (counts[row.status] || 0) + 1; });
    return counts;
}

// Every problem line of a report.
function problemsOf(report) {
    return [].concat.apply([], report.lists.map(function (row) {
        return row.lines.filter(function (line) { return line.kind === 'problem'; }).map(function (line) { return row.name + ': ' + line.text; });
    }));
}

// The columns of a made-up site that point to a list that is not there, as "tmTeams.Leader".
function brokenColumns(standIn) {
    const ids = standIn.allLists().map(function (list) { return '{' + list.id + '}'; });
    return [].concat.apply([], standIn.allLists().map(function (list) {
        return list.fields.filter(function (field) { return field.LookupList && ids.indexOf(field.LookupList) === -1; }).map(function (field) { return list.address + '.' + field.InternalName; });
    }));
}

async function check(standIn, changes) { return plain(await loadApp(standIn, changes).TrackMaster.setup.check()); }
async function run(standIn, options, changes) { return plain(await loadApp(standIn, changes).TrackMaster.setup.run(options)); }

// The error of a call that must fail.
async function failureOf(promise) {
    return promise.then(function () { throw new Error('The call did not fail.'); }, function (error) { return error; });
}

// ### The Table of Lists ###

test.describe('The table of lists', function () {
    test('has 42 lists, 1 document library, 504 columns, and 12 starting rows, with no mistakes', function () {
        const lists = loadApp().TrackMaster.lists;
        expect(lists.all.filter(function (list) { return !list.library; })).toHaveLength(LISTS);
        expect(lists.all.filter(function (list) { return list.library; }).map(function (list) { return list.name; })).toEqual(['tmRecordFiles']);
        expect(lists.all.reduce(function (sum, list) { return sum + lists.columns(list.name).length; }, 0)).toBe(COLUMNS);
        expect(lists.startingRows).toHaveLength(STARTING_ROWS);
        expect(plain(lists.mistakes())).toEqual([]);
    });

    test('gives a list, its columns, and its address by its internal name', function () {
        const lists = loadApp().TrackMaster.lists;
        expect(lists.find('tmPeople').display).toBe('People');
        expect(lists.find('People')).toBe(null);
        expect([lists.address('tmPeople'), lists.address('tmRecordFiles'), lists.address('nope')]).toEqual(['/Lists/tmPeople', '/tmRecordFiles', '']);
        const columns = lists.columns('tmPeople');
        expect(columns[columns.length - 1].name).toBe('LegacyKey');
        expect(plain(lists.columns('nope'))).toEqual([]);
    });

    test('cannot be changed by a screen', function () {
        const lists = loadApp().TrackMaster.lists;
        expect(Object.isFrozen(lists.all)).toBe(true);
        expect(Object.isFrozen(lists.find('tmPeople').columns[0])).toBe(true);
        expect(Object.isFrozen(lists.startingRows[0].values)).toBe(true);
    });

    test('the starting rows have the keys that the migration uses', function () {
        const keys = loadApp().TrackMaster.lists.startingRows.map(function (row) { return row.key; });
        expect(plain(keys)).toEqual(['Default:Inquired', 'Default:Consultation follow-up', 'Default:Interaction follow-up', 'Default:Application follow-up',
            'Default:Application closing', 'Default:ProjectName:Project', 'Default:ApplicationDate:All', 'Default:ApplicationDate:Project',
            'Default:ClosedDate:All', 'Default:ClosedDate:Project', 'Default:Interactions older than 2 years', 'Default:Finished to-dos older than 2 years']);
    });

    // One mistake at a time, made in the source text, and a part of the sentence that names it.
    const MISTAKES = [
        { title: 'an internal name with a space', from: 'date(\'FollowUpDate\',', to: 'date(\'Follow Up Date\',', says: /Follow Up Date is not an internal name/ },
        { title: 'a lookup of a list that is not there', from: 'lookup(\'Owner\', \'Owner\', \'tmPeople\'', to: 'lookup(\'Owner\', \'Owner\', \'tmPersons\'', says: /tmSavedViews\.Owner points to a list that is not in the table/ },
        { title: 'a default that is not an option', from: 'def: \'Only me\'', to: 'def: \'Nobody\'', says: /tmSavedViews\.SharedWith has a default value/ },
        { title: 'a display name that is another column\'s internal name', from: 'text(\'City\', \'City\'),\n                text(\'StateProvince\', \'State/Province\', { desc: \'As in', to: 'text(\'City\', \'StateProvince\'),\n                text(\'StateProvince\', \'State/Province\', { desc: \'As in', says: /tmEmailDomains has a column whose display name is the internal name of StateProvince/ },
        { title: 'a starting row with an unknown option', from: 'SendTo: \'Team on the item\'', to: 'SendTo: \'Nobody\'', says: /Application closing has a value for SendTo/ },
        { title: 'a starting row for a column that is not on its list', from: 'DateColumn: \'ApplicationClosingDate\'', to: 'DateColumn: \'ClosingDate\'', says: /names the column ClosingDate, which is not on tmProgramCycles/ }
    ];
    MISTAKES.forEach(function (item) {
        test('a mistake is named, and List setup then sends nothing: ' + item.title, async function () {
            const app = loadApp(ownerStandIn(), { 'lists.js': function (text) { return text.replace(/\r\n/g, '\n').replace(item.from, item.to); } });
            expect(app.TrackMaster.lists.mistakes().join(' ')).toMatch(item.says);
            for (const name of ['check', 'run']) {
                const error = await failureOf(app.TrackMaster.setup[name]());
                expect(error.kind).toBe('not-sent');
                expect(error.userMessage).toMatch(/Contact your administrator/);
            }
            expect(app.standIn.requests).toEqual([]);
        });
    });
});

// ### An Empty Site ###

test.describe('List setup on a site with none of the lists', function () {
    test('Check changes nothing and reports 42 lists, 1 document library, and 504 columns to create', async function () {
        const standIn = ownerStandIn();
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.check());
        expect(changesSent(standIn)).toEqual([]);
        expect(report.kind).toBe('check');
        expect(report.site).toBe(SITE_URL);
        expect(statuses(report)).toEqual({ create: LISTS + 1 });
        expect(plain(app.TrackMaster.setup.summary(report))).toEqual(['List setup would create 42 lists and 1 document library and add 504 columns.']);
        expect(app.TrackMaster.setup.hasWork(report)).toBe(true);
        expect(report.startingRows).toEqual({ wanted: STARTING_ROWS, there: 0, added: 0, lines: [] });
        expect(linesOf(report, 'tmTags')).toContain('Let each person change only the rows they added.');
        expect(linesOf(report, 'tmTaxonomy')).toContain('Give site members the level Read on this list.');
    });

    test('a run creates everything as the table says, and a second Check and a second run find nothing to do', async function () {
        const standIn = ownerStandIn();
        const app = loadApp(standIn);
        const setup = app.TrackMaster.setup;
        const report = plain(await setup.run());
        expect(problemsOf(report)).toEqual([]);
        expect(report.stopped).toBe('');
        expect(statuses(report)).toEqual({ created: LISTS + 1 });
        expect(plain(setup.summary(report))).toEqual(['List setup created 42 lists and 1 document library and added 504 columns.']);

        app.TrackMaster.lists.all.forEach(function (definition) {
            const list = standIn.listAt(app.TrackMaster.lists.address(definition.name));
            expect(list, definition.name).toBeTruthy();
            expect([list.title, list.description]).toEqual([definition.display, definition.desc]);
            if (!definition.library) { expect([list.attachments, list.versions, list.versionLimit, list.commentsOff]).toEqual([false, true, 50, true]); }
            app.TrackMaster.lists.columns(definition.name).forEach(function (column) {
                const field = fieldOf(standIn, list.address, column.name);
                const where = definition.name + '.' + column.name;
                expect(field, where).toBeTruthy();
                expect([field.Title, field.TypeAsString, field.Required, field.Description], where).toEqual([column.display, column.type, column.required === true, column.desc || '']);
                expect(field.Indexed, where).toBe(column.indexed === true || column.unique === true || !!column.onDelete);
                expect(field.EnforceUniqueValues, where).toBe(column.unique === true);
                if (column.choices) { expect(field.Choices, where).toEqual(plain(column.choices)); }
                if (column.to) { expect(field.LookupList, where).toBe('{' + standIn.listAt('/Lists/' + column.to).id + '}'); }
                expect(!!field.ValidationFormula, where).toBe(!!column.validation);
                expect(!!field.Formula, where).toBe(!!column.formula);
                if (column.to) { expect([field.AllowMultipleValues, field.RelationshipDeleteBehavior, field.given.ShowField], where).toEqual([column.type === 'LookupMulti', column.onDelete === 'Restrict' ? 2 : 0, 'Title']); }
                if (column.type === 'DateTime') { expect(field.given.Format, where).toBe(column.dateTime ? 'DateTime' : 'DateOnly'); }
                if (column.type === 'Note') { expect(field.given.RichText, where).toBe(column.rich ? 'TRUE' : 'FALSE'); }
                if (column.type === 'Choice') { expect([field.given.FillInChoice, field.given.Format], where).toEqual([column.fillIn ? 'TRUE' : 'FALSE', column.radio ? 'RadioButtons' : 'Dropdown']); }
                if (column.type === 'Number' && column.decimals !== undefined) { expect(field.given.Decimals, where).toBe(String(column.decimals)); }
                if (column.type === 'User') { expect(field.given.UserSelectionMode, where).toBe('PeopleOnly'); }
                if (column.type === 'Calculated') { expect(field.given.OutputType, where).toBe({ Text: 2, DateTime: 4, Boolean: 8, Number: 9, Currency: 10 }[column.result]); }
            });
            if (definition.title) {
                const title = fieldOf(standIn, list.address, 'Title');
                expect([title.Title, title.Required, title.EnforceUniqueValues], definition.name).toEqual([definition.title.display, definition.title.required === true, definition.title.unique === true]);
            }
        });
        // A tag or a research term that a record uses cannot be deleted.
        expect([fieldOf(standIn, '/Lists/tmTagLinks', 'Tag').RelationshipDeleteBehavior, fieldOf(standIn, '/Lists/tmTaxonomyLinks', 'Term').RelationshipDeleteBehavior]).toEqual([2, 2]);
        expect(fieldOf(standIn, '/Lists/tmReferrals', 'Title').DefaultValue).toBe('Referral for...');
        expect(fieldOf(standIn, '/Lists/tmAutomationRequests', 'Title').DefaultFormula).toMatch(/^=TEXT\(NOW/);
        // Members get Read on two lists and Contribute on one, where they change only their own rows.
        expect([standIn.listAt('/Lists/tmTaxonomy').levels[5], standIn.listAt('/Lists/tmCleanupRules').levels[5], standIn.listAt('/Lists/tmTags').levels[5]]).toEqual([[2], [2], [3]]);
        expect([standIn.listAt('/Lists/tmTags').writeSecurity, standIn.listAt('/Lists/tmTaxonomy').writeSecurity]).toEqual([2, 1]);
        expect(standIn.listAt('/Lists/tmPeople').levels).toBe(null);
        // With no starting rows asked for, no list has a row.
        expect(standIn.allLists().filter(function (list) { return list.rows.length > 0; })).toEqual([]);

        standIn.requests.length = 0;
        const second = plain(await setup.check());
        expect(statuses(second)).toEqual({ same: LISTS + 1 });
        expect(setup.hasWork(second)).toBe(false);
        expect(plain(setup.summary(second))).toEqual(['Every list, library, and column is on this site. There is nothing to do.']);
        const again = plain(await setup.run());
        expect(changesSent(standIn)).toEqual([]);
        expect(plain(setup.summary(again))).toEqual(['Every list, library, and column was on this site already. List setup changed nothing.']);
        expect(app.consoleLines).toEqual([]);
    });

    test('the first 12 columns of a list are in its default view, and long text and calculated columns are not', async function () {
        const standIn = await finishedSite();
        const view = standIn.listAt('/Lists/tmPeople').view;
        expect(view).toHaveLength(13);
        view.slice(1).forEach(function (name) { expect(['Note', 'Calculated']).not.toContain(fieldOf(standIn, '/Lists/tmPeople', name).TypeAsString); });
    });

    test('tells the caller about each step as it runs', async function () {
        const seen = [];
        await loadApp().TrackMaster.setup.run({ onStep: function (steps) { seen.push(plain(steps)); } });
        const last = seen[seen.length - 1];
        expect(last.map(function (step) { return step.label; })).toEqual(['Read this site', 'Create the lists', 'Add the columns', 'Add the columns that point to another list',
            'Add the calculated columns', 'Correct the settings', 'Set who can change three of the lists', 'Add the starting rows', 'Check the result']);
        expect(last.map(function (step) { return step.state; })).toEqual(['done', 'done', 'done', 'done', 'done', 'done', 'done', 'skipped', 'done']);
        expect(seen.some(function (steps) { return steps[2].state === 'running' && /^List 2 of 43: /.test(steps[2].detail); })).toBe(true);
    });

    test('works on another site of the same host when the caller names one', async function () {
        const standIn = ownerStandIn();
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.run({ site: SUBSITE_URL, addStartingRows: true }));
        expect(report.site).toBe(SUBSITE_URL);
        expect(problemsOf(report)).toEqual([]);
        expect(standIn.listAt('/Lists/tmPeople')).toBe(null);
        expect(standIn.listAt('/Lists/tmProgramSteps', SUBSITE_PATH).rows).toHaveLength(1);
    });
});

// ### A Site with the Earlier Lists ###

test.describe('List setup on a site with the 37 earlier lists', function () {
    test('Check reports 5 lists, 1 document library, and 53 columns to add', async function () {
        const standIn = await earlierSite();
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.check());
        expect(plain(app.TrackMaster.setup.summary(report))).toEqual(['List setup would create 5 lists and 1 document library and add 53 columns.', 'It would change 41 settings.']);
        expect(linesOf(report, 'tmAutomationRequests')).toEqual(expect.arrayContaining([
            'Add 2 options to Automation Type: "Update one person" and "Refresh publications for a contact type".', 'Add the option "Failed" to Status.',
            'Add 2 columns: Person and Result.', 'Turn off attached files.'
        ]));
        expect(linesOf(report, 'tmConsultations')).toContain('Add an index to Consultation Date.');
        expect(changesSent(standIn)).toEqual([]);
    });

    test('a run adds what is missing, and leaves attached files on where a list has rows', async function () {
        const standIn = await earlierSite();
        standIn.addRow('/Lists/tmConsultations', { Title: 'Made-up consultation' });
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([]);
        expect(statuses(report).created).toBe(6);
        expect(fieldOf(standIn, '/Lists/tmEvents', 'EventDate').Indexed).toBe(true);
        expect(fieldOf(standIn, '/Lists/tmAutomationRequests', 'Status').Choices).toContain('Failed');
        expect([standIn.listAt('/Lists/tmEvents').attachments, standIn.listAt('/Lists/tmConsultations').attachments]).toEqual([false, true]);
        expect(linesOf(report, 'tmConsultations', 'note')[0]).toMatch(/^Rows on this list can have attached files\. The list has rows, so List setup leaves this setting as it is/);
        const second = await check(standIn);
        expect(loadApp().TrackMaster.setup.hasWork(second)).toBe(false);
    });

    test('leaves attached files on where the first row came while the run was working', async function () {
        const standIn = await earlierSite();
        standIn.failWhen(function (request) {
            if (/createfieldasxml$/.test(request.path) && standIn.listAt('/Lists/tmConsultations').rows.length === 0) { standIn.addRow('/Lists/tmConsultations', { Title: 'Made up' }); }
            return null;
        });
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([]);
        expect([standIn.listAt('/Lists/tmConsultations').attachments, standIn.listAt('/Lists/tmEvents').attachments]).toEqual([true, false]);
        expect(linesOf(report, 'tmConsultations', 'note')[0]).toMatch(/^Rows on this list can have attached files\./);
        expect(linesOf(report, 'tmConsultations').join(' ')).not.toMatch(/Turned off attached files/);
    });
});

// ### Settings That Differ ###

test.describe('List setup on a list or a column that differs', function () {
    test('names each setting with both values, and corrects it', async function () {
        const standIn = await finishedSite();
        const people = '/Lists/tmPeople';
        removeColumn(standIn, people, 'Notes');
        standIn.listAt(people).title = 'Persons';
        standIn.listAt(people).description = 'Old words';
        fieldOf(standIn, people, 'UniqName').Title = 'Uniq';
        fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Required = false;
        fieldOf(standIn, '/Lists/tmTodos', 'Status').Indexed = false;
        fieldOf(standIn, '/Lists/tmTodos', 'MatchKey').Description = 'Old words';
        fieldOf(standIn, '/Lists/tmTeams', 'Title').Title = 'Title';
        fieldOf(standIn, '/Lists/tmTeams', 'Title').EnforceUniqueValues = false;
        fieldOf(standIn, people, 'UniqName').ValidationFormula = null;
        standIn.listAt('/Lists/tmTodos').commentsOff = false;

        const before = await check(standIn);
        expect(linesOf(before, 'tmPeople')).toEqual(expect.arrayContaining(['Change the display name of the list from "Persons" to "People".', 'Change the description of the list.',
            'Add the column Notes.', 'Change the display name of UniqName from "Uniq" to "' + fieldDisplay('tmPeople', 'UniqName') + '".', 'Add the rule for the values of ' + fieldDisplay('tmPeople', 'UniqName') + '.']));
        expect(linesOf(before, 'tmTodos')).toEqual(expect.arrayContaining(['Make Due Date required.', 'Add an index to Status.', 'Change the description of Match Key.', 'Turn off comments.']));
        expect(linesOf(before, 'tmTeams')).toEqual(expect.arrayContaining(['Change the display name of Title from "Title" to "' + titleDisplay('tmTeams') + '".', 'Make SharePoint refuse two rows with the same ' + titleDisplay('tmTeams') + '.']));
        expect(rowOf(before, 'tmPeople').status).toBe('change');

        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([]);
        expect(rowOf(report, 'tmPeople').status).toBe('changed');
        expect(linesOf(report, 'tmPeople')).toContain('Changed the display name of the list from "Persons" to "People".');
        expect(linesOf(report, 'tmTodos')).toContain('Made Due Date required.');
        expect(standIn.listAt(people).title).toBe('People');
        expect(fieldOf(standIn, people, 'UniqName').ValidationFormula).toMatch(/^=IF\(ISNUMBER/);
        expect(statuses(await check(standIn))).toEqual({ same: LISTS + 1 });
    });

    // The display name that the table gives a column, or the Title column of a list.
    function fieldDisplay(listName, name) {
        return loadApp().TrackMaster.lists.columns(listName).filter(function (column) { return column.name === name; })[0].display;
    }
    function titleDisplay(listName) { return loadApp().TrackMaster.lists.find(listName).title.display; }

    test('names each option that it would remove, with how many rows have it', async function () {
        const standIn = await finishedSite();
        const status = fieldOf(standIn, '/Lists/tmTodos', 'Status');
        status.Choices = ['Waiting', 'Later'].concat(status.Choices);
        ['Waiting', 'Waiting', 'Open'].forEach(function (value) { standIn.addRow('/Lists/tmTodos', { Title: 'Made up', Status: value }); });
        const days = fieldOf(standIn, '/Lists/tmReminderRules', 'DaysBefore');
        days.Choices = days.Choices.concat(['60']);
        standIn.addRow('/Lists/tmReminderRules', { Title: 'Made up', DaysBefore: ['60', '3'] });
        const before = await check(standIn);
        expect(linesOf(before, 'tmTodos', 'change')).toEqual(['Remove the option "Waiting" from Status. 2 rows have it, and they keep it.', 'Remove the option "Later" from Status. No row has it.']);
        expect(linesOf(before, 'tmReminderRules', 'change')).toEqual(['Remove the option "60" from Days Before. 1 row has it, and it keeps it.']);
        await run(standIn);
        expect(fieldOf(standIn, '/Lists/tmTodos', 'Status').Choices).toEqual(['Open', 'Done', 'Dismissed']);
        expect(standIn.listAt('/Lists/tmTodos').rows[0].values.Status).toBe('Waiting');
    });

    test('puts options in the order of the table when only their order differs', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'Status').Choices.reverse();
        expect(linesOf(await check(standIn), 'tmTodos')).toEqual(['Put the options of Status in TrackMaster\'s order.']);
    });

    test('never removes an index, unique values, or a rule that somebody added', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'Notes').ValidationFormula = '=[Notes]<>""';
        fieldOf(standIn, '/Lists/tmTodos', 'ListName').Indexed = true;
        fieldOf(standIn, '/Lists/tmTodos', 'Title').Indexed = true;
        fieldOf(standIn, '/Lists/tmTodos', 'Title').EnforceUniqueValues = true;
        expect(rowOf(await check(standIn), 'tmTodos').status).toBe('same');
    });

    test('reports a limit or a default value that differs, and leaves it', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'Status').DefaultValue = 'Done';
        fieldOf(standIn, '/Lists/tmPeople', 'Credentials').MaxLength = 10;
        fieldOf(standIn, '/Lists/tmCleanupRules', 'KeepForMonths').MinimumValue = 5;
        fieldOf(standIn, '/Lists/tmConsultations', 'FundingTermMonths').MaximumValue = 12;
        standIn.requests.length = 0;
        const report = await run(standIn);
        expect(changesSent(standIn)).toEqual([]);
        expect(rowOf(report, 'tmTodos').status).toBe('same');
        expect(linesOf(report, 'tmTodos', 'note')).toContain('The default value of Status is "Done" on this site, and TrackMaster uses "Open". List setup does not change it.');
        expect(linesOf(report, 'tmCleanupRules', 'note')).toEqual(['The smallest number in Keep For (Months) is 5 on this site, and TrackMaster uses 1. List setup does not change it.']);
        expect(linesOf(report, 'tmPeople', 'note')).toEqual(['The text limit of Credentials is 10 on this site, and TrackMaster uses 60. List setup does not change it.']);
        expect(linesOf(report, 'tmConsultations', 'note')).toEqual(['The largest number in Term of Funding (Months) is 12 on this site, and TrackMaster uses 120. List setup does not change it.']);
    });

    test('reports a limit or a default value that TrackMaster does not have', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmPeople', 'FirstName').MaxLength = 5;
        fieldOf(standIn, '/Lists/tmPeople', 'JobTitle').DefaultValue = 'Somebody';
        fieldOf(standIn, '/Lists/tmTodos', 'ItemId').MaximumValue = 3;
        const report = await check(standIn);
        expect(linesOf(report, 'tmPeople').sort()).toEqual(['The default value of Job Title is "Somebody" on this site, and TrackMaster sets none. List setup does not change it.',
            'The text limit of First Name is 5 on this site, and TrackMaster uses 255. List setup does not change it.']);
        expect(linesOf(report, 'tmTodos')).toEqual(['The largest number in Item ID is 3 on this site, and TrackMaster sets none. List setup does not change it.']);
    });

    test('leaves a default value that somebody chose for a Title column, and adds TrackMaster\'s own only when it has none', async function () {
        const standIn = await finishedSite();
        const submission = fieldOf(standIn, '/Lists/tmAutomationRequests', 'Title');
        const referral = fieldOf(standIn, '/Lists/tmReferrals', 'Title');
        const formula = submission.DefaultFormula;
        Object.assign(submission, { DefaultValue: 'Our request', DefaultFormula: null });
        Object.assign(referral, { DefaultValue: null, DefaultFormula: '=TEXT(TODAY(),"yyyy")' });
        standIn.requests.length = 0;
        const report = await run(standIn);
        expect(changesSent(standIn)).toEqual([]);
        expect(linesOf(report, 'tmAutomationRequests')).toEqual(['The default value of Submission is "Our request" on this site, and TrackMaster uses a formula. List setup does not change it.']);
        expect(linesOf(report, 'tmReferrals')).toEqual(['The default value of Referral Purpose is a formula on this site, and TrackMaster uses "Referral for...". List setup does not change it.']);
        // With no default value of either kind, TrackMaster's own is added.
        Object.assign(submission, { DefaultValue: null, DefaultFormula: null });
        Object.assign(referral, { DefaultValue: null, DefaultFormula: null });
        expect(problemsOf(await run(standIn))).toEqual([]);
        expect(fieldOf(standIn, '/Lists/tmAutomationRequests', 'Title').DefaultFormula).toBe(formula);
        expect(fieldOf(standIn, '/Lists/tmReferrals', 'Title').DefaultValue).toBe('Referral for...');
    });

    test('reports a formula in place of a plain default value, and the other way around', async function () {
        const standIn = await finishedSite();
        Object.assign(fieldOf(standIn, '/Lists/tmTodos', 'Status'), { DefaultValue: null, DefaultFormula: '="Open"' });
        Object.assign(fieldOf(standIn, '/Lists/tmPeople', 'JobTitle'), { DefaultValue: null, DefaultFormula: '="Somebody"' });
        Object.assign(fieldOf(standIn, '/Lists/tmInteractions', 'InteractionDate'), { DefaultValue: '[today]', DefaultFormula: null });
        const report = await check(standIn);
        expect(linesOf(report, 'tmTodos')).toEqual(['The default value of Status is a formula on this site, and TrackMaster uses "Open". List setup does not change it.']);
        expect(linesOf(report, 'tmPeople')).toEqual(['The default value of Job Title is a formula on this site, and TrackMaster sets none. List setup does not change it.']);
        expect(linesOf(report, 'tmInteractions')).toEqual(['The default value of Interaction Date is "[today]" on this site, and TrackMaster uses a formula. List setup does not change it.']);
    });

    test('puts back the rule that SharePoint refuses to delete a tag or a term in use, and the index that it needs', async function () {
        const standIn = await finishedSite();
        const tag = fieldOf(standIn, '/Lists/tmTagLinks', 'Tag');
        const term = fieldOf(standIn, '/Lists/tmTaxonomyLinks', 'Term');
        Object.assign(tag, { RelationshipDeleteBehavior: 0, Indexed: false });
        term.RelationshipDeleteBehavior = 1;
        const before = await check(standIn);
        expect(linesOf(before, 'tmTagLinks')).toEqual(['Add an index to Tag.', 'Make SharePoint refuse to delete a row of Tags while Tag points to it.']);
        expect(linesOf(before, 'tmTaxonomyLinks')).toEqual(['Make SharePoint refuse to delete a row of Taxonomy while Term points to it.']);
        const report = await run(standIn);
        expect(linesOf(report, 'tmTagLinks')).toEqual(['Added an index to Tag.', 'Made SharePoint refuse to delete a row of Tags while Tag points to it.']);
        expect([tag.RelationshipDeleteBehavior, tag.Indexed, term.RelationshipDeleteBehavior]).toEqual([2, true, 2]);
        expect((await check(standIn)).lists.every(function (row) { return row.status === 'same'; })).toBe(true);
    });

    test('reports a delete rule that somebody added to another lookup, and leaves it', async function () {
        const standIn = await finishedSite();
        Object.assign(fieldOf(standIn, '/Lists/tmTodos', 'AssignedTo'), { RelationshipDeleteBehavior: 1, Indexed: true });
        Object.assign(fieldOf(standIn, '/Lists/tmPersonEmails', 'Person'), { RelationshipDeleteBehavior: 2, Indexed: true });
        standIn.requests.length = 0;
        const report = await run(standIn);
        expect(changesSent(standIn)).toEqual([]);
        expect(linesOf(report, 'tmTodos')).toEqual(['When somebody deletes a row of People, SharePoint also deletes the rows of this list whose Assigned To points to it. TrackMaster does not set that. List setup does not change it.']);
        expect(linesOf(report, 'tmPersonEmails')).toEqual(['SharePoint refuses to delete a row of People while Person points to it. TrackMaster does not set that. List setup does not change it.']);
    });

    test('reports another form of a value, another result of a formula, and another number of versions, and leaves them', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'Status').FillInChoice = true;
        fieldOf(standIn, '/Lists/tmTodos', 'DueDate').DisplayFormat = 1;
        fieldOf(standIn, '/Lists/tmOrganizations', 'StateProvince').FillInChoice = false;
        fieldOf(standIn, '/Lists/tmInteractions', 'EndDate').DisplayFormat = 0;
        fieldOf(standIn, '/Lists/tmPeople', 'Biography').RichText = false;
        fieldOf(standIn, '/Lists/tmUmSchools', 'Aliases').RichText = true;
        fieldOf(standIn, '/Lists/tmUmSchools', 'DisplayName').OutputType = 9;
        standIn.listAt('/Lists/tmTags').versionLimit = 10;
        standIn.listAt('/Lists/tmTaxonomy').versionLimit = 1;
        standIn.listAt('/Lists/tmTeams').versionLimit = 0;
        standIn.requests.length = 0;
        const report = await run(standIn);
        expect(changesSent(standIn)).toEqual([]);
        expect(report.lists.every(function (row) { return row.status === 'same'; })).toBe(true);
        const end = ' List setup does not change it.';
        expect(linesOf(report, 'tmTodos').sort()).toEqual(['Due Date has a date and a time on this site, and TrackMaster uses a date only.' + end,
            'People can type an option of their own in Status on this site, and TrackMaster does not allow that.' + end]);
        expect(linesOf(report, 'tmOrganizations')).toEqual(['People cannot type an option of their own in State/Province on this site, and TrackMaster allows that.' + end]);
        expect(linesOf(report, 'tmInteractions')).toEqual(['End Date has a date only on this site, and TrackMaster uses a date and a time.' + end]);
        expect(linesOf(report, 'tmPeople')).toEqual(['Biography has plain text on this site, and TrackMaster uses formatted text.' + end]);
        expect(linesOf(report, 'tmUmSchools').sort()).toEqual(['Aliases has formatted text on this site, and TrackMaster uses plain text.' + end,
            'The formula of Display Name gives a number on this site, and TrackMaster uses text.' + end]);
        expect(linesOf(report, 'tmTags')).toEqual(['SharePoint keeps the last 10 versions of each row on this site, and TrackMaster uses 50.' + end]);
        expect(linesOf(report, 'tmTaxonomy')).toEqual(['SharePoint keeps the last version of each row on this site, and TrackMaster uses 50.' + end]);
        expect(linesOf(report, 'tmTeams')).toEqual(['SharePoint keeps every version of each row on this site, and TrackMaster uses 50.' + end]);
    });

    test('gives two columns with each other\'s display names their own', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Title = 'Completed Date';
        fieldOf(standIn, '/Lists/tmTodos', 'CompletedDate').Title = 'Due Date';
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([]);
        expect([fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Title, fieldOf(standIn, '/Lists/tmTodos', 'CompletedDate').Title]).toEqual(['Due Date', 'Completed Date']);
    });

    test('names a column that somebody added with a display name that TrackMaster needs, and says to rename it', async function () {
        for (const isThere of [true, false]) {
            const standIn = await finishedSite();
            if (isThere) { fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Title = 'Due'; } else { removeColumn(standIn, '/Lists/tmTodos', 'DueDate'); }
            standIn.addField('/Lists/tmTodos', { InternalName: 'Due_x0020_Date', Title: 'Due Date', TypeAsString: 'DateTime' });
            const problem = 'Somebody added a column with the display name Due Date, and its internal name is Due_x0020_Date. TrackMaster needs that display name for its own column DueDate. Rename the added column in the list settings, then run List setup again.';
            expect(linesOf(await check(standIn), 'tmTodos', 'problem')).toEqual([problem]);
            const report = await run(standIn);
            expect(linesOf(report, 'tmTodos', 'problem')).toEqual([problem]);
            expect(fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Title).toBe(isThere ? 'Due' : 'DueDate');
            fieldOf(standIn, '/Lists/tmTodos', 'Due_x0020_Date').Title = 'Other Date';
            expect(problemsOf(await run(standIn))).toEqual([]);
            expect(fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Title).toBe('Due Date');
        }
    });

    test('reports a wrong type, a wrong lookup, and a library in place of a list, and leaves them alone', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'ItemId').TypeAsString = 'Text';
        fieldOf(standIn, '/Lists/tmTodos', 'Team').LookupList = '{' + standIn.listAt('/Lists/tmPeople').id + '}';
        standIn.requests.length = 0;
        const report = await run(standIn);
        expect(changesSent(standIn)).toEqual([]);
        expect(rowOf(report, 'tmTodos').status).toBe('problem');
        const problems = linesOf(report, 'tmTodos', 'problem');
        expect(problems).toHaveLength(2);
        expect(problems.join(' ')).toMatch(/Item ID is a column of the type Text on this site, and TrackMaster needs the type Number\. .*Delete the column in the list settings/);
        expect(problems.join(' ')).toMatch(/Team points to another list than Teams/);
        standIn.listAt('/Lists/tmTags').template = 101;
        expect(linesOf(await check(standIn), 'tmTags', 'problem')[0]).toMatch(/^This site has a document library at \/Lists\/tmTags, and TrackMaster needs a list/);
    });

    test('reports a column with codes in its internal name, lists any other added column, and leaves out SharePoint\'s own', async function () {
        const standIn = await finishedSite();
        standIn.addField('/Lists/tmPeople', { InternalName: 'Favorite_x0020_Color', Title: 'Favorite Color', TypeAsString: 'Text' });
        standIn.addField('/Lists/tmPeople', { InternalName: 'ShoeSize', Title: 'Shoe Size', TypeAsString: 'Number' });
        const report = await check(standIn);
        expect(rowOf(report, 'tmPeople').status).toBe('same');
        const notes = linesOf(report, 'tmPeople', 'note');
        expect(notes).toHaveLength(2);
        expect(notes[0]).toMatch(/^Somebody added the column Favorite Color, and its internal name is Favorite_x0020_Color\. .*FavoriteColor/);
        expect(notes[1]).toBe('Somebody added the column Shoe Size. List setup leaves it as it is.');
        expect(report.lists.filter(function (row) { return row.lines.length > 0; }).map(function (row) { return row.name; })).toEqual(['tmPeople']);
    });
});

// ### A List That Is Gone While Others Point to It ###

test.describe('A list that somebody deleted while other lists point to it', function () {
    test('is a problem that says to restore it, and a run changes nothing', async function () {
        const standIn = await finishedSite();
        const links = standIn.listAt('/Lists/tmTagLinks');
        standIn.removeList('/Lists/tmTags');
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.check());
        expect(linesOf(report, 'tmTags', 'problem')).toEqual(['List setup does not create this list, because 1 list has a column that points to an earlier copy of it. Restore that copy from the recycle bin of this site, then run List setup again.']);
        expect(linesOf(report, 'tmTagLinks', 'problem')).toEqual(['Tag points to a copy of Tags that is no longer on this site. Restore that copy from the recycle bin of this site, then run List setup again. ' +
            'If it is not there, delete this column in the list settings first. Deleting a column also deletes its values.']);
        expect(app.TrackMaster.setup.hasWork(report, true)).toBe(false);
        expect(plain(app.TrackMaster.setup.summary(report))).toEqual(['List setup cannot change anything on this site until you correct 1 list.']);
        const after = plain(await app.TrackMaster.setup.run({ addStartingRows: true }));
        expect(changesSent(standIn)).toEqual([]);
        expect(after.stopped).toBe('List setup changed nothing, because 1 list is not on this site as TrackMaster needs it. Correct that first, then run List setup again.');
        expect(standIn.listAt('/Lists/tmTagLinks')).toBe(links);
    });

    test('can be created again after the columns that pointed to it are deleted', async function () {
        const standIn = await finishedSite();
        standIn.removeList('/Lists/tmTags');
        removeColumn(standIn, '/Lists/tmTagLinks', 'Tag');
        expect(problemsOf(await run(standIn))).toEqual([]);
        expect(statuses(await check(standIn))).toEqual({ same: LISTS + 1 });
    });
});

// ### Display Names That Are Taken ###

test.describe('A display name that another list has', function () {
    test('the new list waits for the cutover, and a later run gives it the name', async function () {
        const standIn = ownerStandIn();
        standIn.addList('/Lists/OldPeople', { title: 'People' });
        const before = await check(standIn);
        expect([rowOf(before, 'tmPeople').status, rowOf(before, 'tmPeople').isWaiting]).toEqual(['create', true]);
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([]);
        expect(standIn.listAt('/Lists/tmPeople').title).toBe('tmPeople');
        expect([rowOf(report, 'tmPeople').status, rowOf(report, 'tmPeople').isWaiting]).toEqual(['created', true]);
        expect(linesOf(report, 'tmPeople', 'waiting')).toEqual(['The list at /Lists/OldPeople has the display name "People". This list keeps the name "tmPeople" until the cutover. Run List setup again after the other list has a new name.']);

        const setup = loadApp(standIn).TrackMaster.setup;
        const second = plain(await setup.check());
        expect([rowOf(second, 'tmPeople').status, rowOf(second, 'tmPeople').isWaiting]).toEqual(['same', true]);
        expect(setup.hasWork(second)).toBe(false);
        expect(plain(setup.summary(second))).toEqual(['Every list, library, and column is on this site. There is nothing to do.', '1 list is waiting for the cutover.']);

        standIn.listAt('/Lists/OldPeople').title = 'People (old)';
        const later = await run(standIn);
        expect(linesOf(later, 'tmPeople')).toEqual(['Changed the display name of the list from "tmPeople" to "People".']);
        expect(standIn.listAt('/Lists/tmPeople').title).toBe('People');
    });

    test('two TrackMaster lists with each other\'s names both get their own', async function () {
        const standIn = await finishedSite();
        standIn.listAt('/Lists/tmPeople').title = 'Teams';
        standIn.listAt('/Lists/tmTeams').title = 'People';
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([]);
        expect([standIn.listAt('/Lists/tmPeople').title, standIn.listAt('/Lists/tmTeams').title]).toEqual(['People', 'Teams']);
    });
});

// ### Names That SharePoint Changed ###

test.describe('A name that SharePoint changed', function () {
    test('a list at another address is a problem, and the run stops before it adds columns', async function () {
        const standIn = ownerStandIn();
        standIn.recycledLists.push('/Lists/tmPeople');
        const report = await run(standIn);
        expect(linesOf(report, 'tmPeople', 'problem')[0]).toMatch(/at \/Lists\/tmPeople1 instead of \/Lists\/tmPeople/);
        expect(report.stopped).toBe('List setup stopped before it added columns, because 1 list is not on this site as TrackMaster needs it. Correct that first, then run List setup again.');
        expect(rowOf(report, 'tmTeams').status).toBe('unfinished');
        expect(standIn.listAt('/Lists/tmTeams').fields.some(function (field) { return field.InternalName === 'LegacyKey'; })).toBe(false);

        // The next Check finds the list at the wrong address, and a run does not try to create it.
        const setup = loadApp(standIn).TrackMaster.setup;
        const second = plain(await setup.check());
        expect([setup.hasWork(second, true), plain(setup.summary(second))]).toEqual([false, ['List setup cannot change anything on this site until you correct 1 list.']]);
        expect(linesOf(second, 'tmPeople', 'problem')[0]).toMatch(/^SharePoint created this list at \/Lists\/tmPeople1 instead of \/Lists\/tmPeople\. Delete it/);

        // After the person deleted both lists, a run finishes.
        standIn.removeList('/Lists/tmPeople1');
        standIn.emptyRecycleBinOfLists();
        const last = await run(standIn);
        expect(problemsOf(last)).toEqual([]);
        expect(last.stopped).toBe('');
        expect(statuses(await check(standIn))).toEqual({ same: LISTS + 1 });
    });

    test('a column with another internal name is a problem, and the other columns are added', async function () {
        const standIn = ownerStandIn({ renamesColumns: 'AssignedTo' });
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([expect.stringMatching(/^tmTodos: .*AssignedTo0 instead of AssignedTo/)]);
        expect(rowOf(report, 'tmTodos').status).toBe('problem');
        expect(fieldOf(standIn, '/Lists/tmTodos', 'DueDate')).toBeTruthy();
    });
});

// ### Permissions ###

test.describe('The permissions of three lists', function () {
    test('a change that stopped partway is reported by the next Check and finished by the next run', async function () {
        for (const levels of [{ 3: [5], 4: [2], 5: [6] }, { 3: [5], 4: [2] }]) {
            const standIn = await finishedSite();
            standIn.listAt('/Lists/tmTaxonomy').levels = levels;
            standIn.listAt('/Lists/tmTags').writeSecurity = 1;
            const before = await check(standIn);
            expect(linesOf(before, 'tmTaxonomy')).toEqual(['Give site members the level Read on this list.']);
            expect(linesOf(before, 'tmTags')).toEqual(['Let each person change only the rows they added.']);
            const report = await run(standIn);
            expect(linesOf(report, 'tmTaxonomy')).toEqual(['Gave site members the level Read on this list.']);
            expect(standIn.listAt('/Lists/tmTaxonomy').levels[5]).toEqual([2]);
            expect(standIn.listAt('/Lists/tmTags').writeSecurity).toBe(2);
        }
    });

    test('a level that somebody chose is reported and left as it is', async function () {
        const standIn = await finishedSite();
        standIn.listAt('/Lists/tmTaxonomy').levels[5] = [3];
        standIn.requests.length = 0;
        const report = await run(standIn);
        expect(changesSent(standIn)).toEqual([]);
        expect(rowOf(report, 'tmTaxonomy').status).toBe('same');
        expect(linesOf(report, 'tmTaxonomy')).toEqual(['Site members have the level Contribute on this list, and TrackMaster uses Read. Somebody may have chosen that, so List setup leaves it. To change it, open the permissions of the list in its settings.']);
    });

    test('a site with no members group gets a problem that says what to do by hand', async function () {
        const report = await run(ownerStandIn({ hasMembersGroup: false }));
        expect(linesOf(report, 'tmTags', 'problem')).toEqual(['This site has no members group, so List setup cannot give site members the level Contribute. Set the permissions of the list by hand.']);
    });

    test('a person who may manage lists and not permissions gets everything else done', async function () {
        const standIn = ownerStandIn({ siteMask: MASKS.listManager });
        const report = await run(standIn);
        expect(problemsOf(report).map(function (text) { return text.split(':')[0]; })).toEqual(['tmTaxonomy', 'tmTags', 'tmCleanupRules']);
        expect(rowOf(report, 'tmPeople').status).toBe('created');
    });
});

// ### Comments ###

test.describe('Turning comments off', function () {
    test('when SharePoint does not know the setting, the report says so once, and nothing is left to do', async function () {
        const standIn = ownerStandIn({ comments: 'unknown' });
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.run());
        expect(problemsOf(report)).toEqual([]);
        expect(report.notes).toEqual(['SharePoint does not say whether comments are on for these lists, so List setup cannot turn them off. Turn them off by hand in the advanced settings of each list.']);
        expect(app.TrackMaster.setup.hasWork(plain(await app.TrackMaster.setup.check()))).toBe(false);
    });

    test('when SharePoint accepts the change and does not keep it, each list says so', async function () {
        const report = await run(ownerStandIn({ comments: 'ignored' }));
        expect(problemsOf(report)).toHaveLength(LISTS);
        expect(linesOf(report, 'tmPeople', 'problem')).toEqual(['SharePoint did not keep this change: Turn off comments. Make it by hand in the settings of the list, or run List setup again.']);
    });

    test('when SharePoint refuses the change, it is tried once, and each list says what to do', async function () {
        const standIn = ownerStandIn();
        let tries = 0;
        standIn.failWhen(function (request) {
            if (!/DisableCommenting/.test(request.body)) { return null; }
            tries += 1;
            return { status: 400, text: 'Made-up refusal.' };
        });
        const report = await run(standIn);
        expect(tries).toBe(1);
        expect(problemsOf(report)).toHaveLength(LISTS);
        expect(linesOf(report, 'tmPeople', 'problem')).toEqual(['Comments are still on, because SharePoint did not let List setup turn them off. Turn them off by hand in the advanced settings of the list.']);
    });
});

// ### Failures ###

test.describe('A run that meets a failure', function () {
    test('a refused column is a problem with the status, and the rest is done', async function () {
        const standIn = ownerStandIn();
        standIn.failWhen(function (request) { return /Name=\\"DueDate\\"/.test(request.body) ? { status: 500, text: 'Refused for pat@example.org.' } : null; });
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.run());
        const problem = rowOf(report, 'tmTodos').lines.filter(function (line) { return line.kind === 'problem' && line.column === 'DueDate'; })[0];
        expect(problem.text).toMatch(/^List setup could not add the column Due Date\. SharePoint could not do what was asked \(HTTP 500\)/);
        expect([problem.status, problem.detail]).toEqual([500, 'Refused for the account']);
        expect(statuses(report)).toEqual({ created: LISTS + 1 - problemLists(report), problem: problemLists(report) });
        // SharePoint's own text is for the screen, and never for the file.
        const sheet = app.TrackMaster.setup.sheet(report);
        expect(JSON.stringify(sheet)).not.toMatch(/Refused for/);
        expect(JSON.stringify(sheet)).toMatch(/could not add the column Due Date/);
    });
    function problemLists(report) { return statuses(report).problem; }

    test('a column that was created and did not get its display name is there for the formulas that name it', async function () {
        const standIn = ownerStandIn();
        standIn.failWhen(function (request) { return /"Title":"Job Title"/.test(request.body) ? { status: 409, text: 'Made up.' } : null; });
        const report = await run(standIn);
        expect(problemsOf(report)).toEqual([expect.stringMatching(/^tmPeople: List setup added the column Job Title, but could not finish its display name or its rule\. /)]);
        expect(fieldOf(standIn, '/Lists/tmPeople', 'ContactName')).toBeTruthy();
        expect(linesOf(report, 'tmPeople', 'change')).toContain('Created the list with 56 columns.');
        standIn.failWhen(null);
        expect(problemsOf(await run(standIn))).toEqual([]);
        expect(statuses(await check(standIn))).toEqual({ same: LISTS + 1 });
    });

    test('a run that stopped keeps the problems that were there before it', async function () {
        const standIn = await finishedSite();
        fieldOf(standIn, '/Lists/tmTodos', 'ItemId').TypeAsString = 'Text';
        fieldOf(standIn, '/Lists/tmTodos', 'Status').DefaultValue = 'Done';
        fieldOf(standIn, '/Lists/tmPeople', 'UniqName').Description = 'Old words';
        standIn.failWhen(function (request) { return request.method === 'MERGE' ? { status: 401, text: 'Made up.' } : null; });
        const report = await run(standIn);
        expect(report.stopped).not.toBe('');
        expect(rowOf(report, 'tmTodos').status).toBe('problem');
        expect(linesOf(report, 'tmTodos', 'problem')[0]).toMatch(/^Item ID is a column of the type Text/);
        expect(linesOf(report, 'tmTodos', 'note')).toHaveLength(1);
        expect(rowOf(report, 'tmPeople').status).toBe('unfinished');
    });

    test('a new list whose Title column was not set up is not finished', async function () {
        const standIn = ownerStandIn();
        standIn.failWhen(function (request) { return request.method === 'MERGE' && /"Title":"Team Name"/.test(request.body) ? { status: 401, text: 'Made up.' } : null; });
        const report = await run(standIn);
        expect(rowOf(report, 'tmTeams').status).toBe('unfinished');
    });

    test('a sign-in that ends stops the run, and the next run finishes the work', async function () {
        const standIn = ownerStandIn();
        let left = 400;
        standIn.failWhen(function () { left -= 1; return left < 0 ? { status: 401, text: 'Made up.' } : null; });
        const app = loadApp(standIn);
        const report = plain(await app.TrackMaster.setup.run());
        expect(report.stopped).toMatch(/Sign in to SharePoint again, then reload this page\. .*List setup is safe to run again\./);
        expect(statuses(report).unfinished).toBeGreaterThan(10);
        expect(left).toBe(-1);
        standIn.failWhen(null);
        const last = await run(standIn);
        expect(problemsOf(last)).toEqual([]);
        expect(last.stopped).toBe('');
        expect(statuses(await check(standIn))).toEqual({ same: LISTS + 1 });
    });

    test('a person who may not manage lists is told so, and nothing is changed', async function () {
        const standIn = ownerStandIn({ siteMask: MASKS.member });
        const error = await failureOf(loadApp(standIn).TrackMaster.setup.run());
        expect(error.userMessage).toBe('You do not have permission to manage lists on this site, so List setup changed nothing. Ask a site owner to run it.');
        expect(changesSent(standIn)).toEqual([]);
    });

    test('a second run cannot start while one is running', async function () {
        const setup = loadApp().TrackMaster.setup;
        const first = setup.run();
        expect((await failureOf(setup.run())).userMessage).toBe('List setup is already running in this page. Wait until it finishes.');
        await first;
        expect((await setup.run()).stopped).toBe('');
    });

    test('a calculated column that needed the second way gets a note', async function () {
        const report = await run(ownerStandIn({ calculatedFromXmlOnly: true }));
        expect(problemsOf(report)).toEqual([]);
        const notes = [].concat.apply([], report.lists.map(function (row) { return row.lines.filter(function (line) { return /second way/.test(line.text); }); }));
        expect(notes).toHaveLength(18);
    });
});

// ### Starting Rows ###

test.describe('The starting rows', function () {
    function rowsOf(standIn) { return standIn.allLists().reduce(function (sum, list) { return sum + list.rows.length; }, 0); }

    test('are added once when they are asked for, also by a second run and by the migration', async function () {
        const standIn = ownerStandIn();
        const report = await run(standIn, { addStartingRows: true });
        expect(report.startingRows).toEqual({ wanted: STARTING_ROWS, there: 0, added: STARTING_ROWS, lines: [] });
        expect(rowsOf(standIn)).toBe(STARTING_ROWS);
        const step = standIn.listAt('/Lists/tmProgramSteps').rows[0].values;
        expect([step.Title, step.StepOrder, step.Active, step.LegacyKey]).toEqual(['Inquired', 0, true, 'Default:Inquired']);
        expect(standIn.listAt('/Lists/tmReminderRules').rows[0].values.DaysBefore).toEqual(['3', '1', '0']);
        const second = await run(standIn, { addStartingRows: true });
        expect(second.startingRows).toEqual({ wanted: STARTING_ROWS, there: STARTING_ROWS, added: 0, lines: [] });
        const app = loadApp(standIn);
        expect(plain(await app.TrackMaster.setup.addStartingRows())).toEqual({ wanted: STARTING_ROWS, there: STARTING_ROWS, added: 0, lines: [] });
        expect(rowsOf(standIn)).toBe(STARTING_ROWS);
    });

    test('a row that is there stays as it is, and only the missing ones are added', async function () {
        const standIn = await finishedSite();
        standIn.addRow('/Lists/tmProgramSteps', { Title: 'Asked', LegacyKey: 'default:inquired', StepOrder: 4 });
        const setup = loadApp(standIn).TrackMaster.setup;
        const before = plain(await setup.check());
        expect(before.startingRows.there).toBe(1);
        expect([setup.hasWork(before), setup.hasWork(before, true)]).toEqual([false, true]);
        const report = plain(await setup.run({ addStartingRows: true }));
        expect(report.startingRows.added).toBe(STARTING_ROWS - 1);
        expect(plain(setup.summary(report))).toEqual(['Every list, library, and column was on this site already.', 'List setup added 11 starting rows.']);
        expect(standIn.listAt('/Lists/tmProgramSteps').rows.map(function (row) { return row.values.Title; })).toEqual(['Asked']);
    });

    test('a run that stops between two rows says how many it had added', async function () {
        const standIn = await finishedSite();
        let left = 5;
        standIn.failWhen(function (request) {
            if (request.method !== 'POST' || !/\/items$/.test(request.path.split('?')[0])) { return null; }
            left -= 1;
            return left < 0 ? { status: 401, text: 'Made up.' } : null;
        });
        const setup = loadApp(standIn).TrackMaster.setup;
        const report = plain(await setup.run({ addStartingRows: true }));
        expect([report.startingRows.added, rowsOf(standIn)]).toEqual([5, 5]);
        expect(plain(setup.summary(report))).toEqual(['List setup added 5 starting rows.']);
    });

    test('a row that SharePoint refuses is a line of its own, and the others are added', async function () {
        const standIn = await finishedSite();
        standIn.failWhen(function (request) { return request.method === 'POST' && /"Application closing"/.test(request.body) ? { status: 500, text: 'Made up.' } : null; });
        const report = await run(standIn, { addStartingRows: true });
        expect(report.startingRows.added).toBe(STARTING_ROWS - 1);
        expect(report.startingRows.lines.map(function (line) { return line.text; })).toEqual([expect.stringMatching(/^List setup could not add the starting row "Application closing"\. /)]);
    });
});

// ### Removing Empty Lists ###

test.describe('Remove empty lists', function () {
    test('first says which lists would go and which stay, with the reason, and changes nothing', async function () {
        const standIn = await finishedSite();
        standIn.addRow('/Lists/tmTagLinks', { Title: 'Made up' });
        standIn.addList('/Lists/Visits', { title: 'Visits' });
        standIn.addField('/Lists/Visits', { InternalName: 'Event', Title: 'Event', TypeAsString: 'Lookup', LookupList: '{' + standIn.listAt('/Lists/tmEventParticipants').id + '}' });
        const plan = plain(await loadApp(standIn).TrackMaster.setup.emptyLists());
        expect(changesSent(standIn)).toEqual([]);
        expect(plan.site).toBe(SITE_URL);
        const kept = {};
        plan.keep.forEach(function (list) { kept[list.name] = list.reason; });
        expect(kept.tmTagLinks).toBe('It has 1 row.');
        expect(kept.tmTags).toBe('Tag Links has a column that points to it.');
        expect(kept.tmEventParticipants).toBe('Visits has a column that points to it.');
        // A list that a kept list points to stays, and so does every list that this one points to.
        expect(kept.tmPeople).toMatch(/has a column that points to it\.$/);
        expect(plan.remove.length + plan.keep.length).toBe(LISTS + 1);
        expect(plan.remove.map(function (list) { return list.name; })).toContain('tmTodos');
        expect(plan.remove.map(function (list) { return list.name; })).toContain('tmRecordFiles');
    });

    test('moves the lists that the person confirmed, and Create gives them the same addresses after both recycle bins', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const plan = plain(await app.TrackMaster.setup.emptyLists());
        expect(plan.remove).toHaveLength(LISTS + 1);
        const names = plan.remove.map(function (list) { return list.name; });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(result.moved).toHaveLength(LISTS + 1);
        expect([result.kept, result.failed, result.stopped]).toEqual([[], [], '']);
        expect(standIn.allLists()).toEqual([]);
        standIn.emptyRecycleBinOfLists();
        await run(standIn);
        expect(statuses(await check(standIn))).toEqual({ same: LISTS + 1 });
    });

    test('never moves a list that the person did not confirm, or that got a row in the meantime, or a list that it points to', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; }).filter(function (name) { return name !== 'tmTodos'; });
        standIn.addRow('/Lists/tmTaxonomyLinks', { Title: 'Made up' });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(standIn.listAt('/Lists/tmTodos')).toBeTruthy();
        expect(standIn.listAt('/Lists/tmTaxonomyLinks')).toBeTruthy();
        expect(standIn.listAt('/Lists/tmTaxonomy')).toBeTruthy();
        expect(result.moved.map(function (list) { return list.name; })).not.toContain('tmTaxonomy');
        expect(result.kept.map(function (list) { return list.name; })).toEqual(expect.arrayContaining(['tmTaxonomyLinks', 'tmTaxonomy']));
    });

    test('a list that gets its first row during the removal stays, and so does a list that it points to', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        const links = standIn.listAt('/Lists/tmTaxonomyLinks');
        standIn.failWhen(function (request) {
            if (request.method === 'POST' && links.rows.length === 0 && /recycle\(\)$/.test(request.path)) { standIn.addRow('/Lists/tmTaxonomyLinks', { Title: 'Made up' }); }
            return null;
        });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(standIn.listAt('/Lists/tmTaxonomyLinks')).toBeTruthy();
        expect(standIn.listAt('/Lists/tmTaxonomy')).toBeTruthy();
        expect(result.kept.map(function (list) { return list.name; })).toEqual(expect.arrayContaining(['tmTaxonomyLinks', 'tmTaxonomy']));
    });

    test('a list that gets its first row while other lists move stays, with every list it points to, also when they point to each other', async function () {
        // Teams points to People, and People points to Teams.
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        standIn.failWhen(function (request) {
            if (/recycle\(\)$/.test(request.path) && standIn.listAt('/Lists/tmTeams').rows.length === 0) { standIn.addRow('/Lists/tmTeams', { Title: 'Made up' }); }
            return null;
        });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(standIn.listAt('/Lists/tmTeams')).toBeTruthy();
        expect(standIn.listAt('/Lists/tmPeople')).toBeTruthy();
        expect(brokenColumns(standIn)).toEqual([]);
        expect(result.restore).toEqual([]);
        expect(result.moved.length).toBeGreaterThan(20);
    });

    // The delete rules of the columns Term and Tag: 2 refuses the delete of a row that is in use, 0
    // is no rule, and 'moved' says that the list of the column is in the recycle bin.
    function rulesOf(standIn) {
        return ['/Lists/tmTaxonomyLinks.Term', '/Lists/tmTagLinks.Tag'].map(function (name) {
            const parts = name.split('.');
            return standIn.listAt(parts[0]) ? fieldOf(standIn, parts[0], parts[1]).RelationshipDeleteBehavior : 'moved';
        });
    }

    function isRuleChange(request, value) { return request.method !== 'GET' && request.body.indexOf('"RelationshipDeleteBehavior":' + value) !== -1; }

    test('puts the delete rule back when a list stays after all', async function () {
        const cases = {
            'a row came after the rule was gone': function (standIn) {
                return function (request) {
                    if (isRuleChange(request, 0) && standIn.listAt('/Lists/tmTaxonomyLinks').rows.length === 0) { standIn.addRow('/Lists/tmTaxonomyLinks', { Title: 'Made up' }); }
                    return null;
                };
            },
            'SharePoint refused the move': function (standIn) {
                const id = standIn.listAt('/Lists/tmTaxonomyLinks').id;
                return function (request) { return request.path.indexOf(id) !== -1 && /recycle\(\)$/.test(request.path) ? { status: 500, text: 'Made up.' } : null; };
            }
        };
        for (const name of Object.keys(cases)) {
            const standIn = await finishedSite();
            const app = loadApp(standIn);
            const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
            standIn.failWhen(cases[name](standIn));
            const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
            expect(rulesOf(standIn), name).toEqual([2, 'moved']);
            expect(standIn.listAt('/Lists/tmTaxonomy'), name).toBeTruthy();
            expect(result.moved, name).toHaveLength(LISTS - 1);
            const stayed = result.kept.concat(result.failed).filter(function (list) { return list.name === 'tmTaxonomyLinks'; });
            expect(stayed, name).toHaveLength(1);
            expect(stayed[0].reason, name).not.toContain('Enforce relationship behavior');
            standIn.failWhen(null);
            expect(linesOf(await check(standIn), 'tmTaxonomyLinks', 'change'), name).toEqual([]);
        }
    });

    test('does not touch the delete rule of a list that has rows by now', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        const id = standIn.listAt('/Lists/tmTaxonomyLinks').id;
        let changes = 0;
        standIn.failWhen(function (request) {
            if (/recycle\(\)$/.test(request.path) && standIn.listAt('/Lists/tmTaxonomyLinks').rows.length === 0) { standIn.addRow('/Lists/tmTaxonomyLinks', { Title: 'Made up' }); }
            if (request.path.indexOf(id) !== -1 && request.method !== 'GET') { changes += 1; }
            return null;
        });
        await app.TrackMaster.setup.removeEmptyLists({ names: names });
        expect(changes).toBe(0);
        expect(rulesOf(standIn)).toEqual([2, 'moved']);
    });

    test('says which column to check when it cannot put the delete rule back', async function () {
        const says = ' List setup turns off the delete rule of the column Term in Taxonomy Links before it moves the list, and it could not make sure that the rule is on again. ' +
            'In SharePoint, open the settings of Taxonomy Links, then the column Term. Turn on "Enforce relationship behavior" with "Restrict delete" if it is off.';
        for (const status of [500, 401]) {
            const standIn = await finishedSite();
            const app = loadApp(standIn);
            const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
            const id = standIn.listAt('/Lists/tmTaxonomyLinks').id;
            standIn.failWhen(function (request) {
                const isMove = request.path.indexOf(id) !== -1 && /recycle\(\)$/.test(request.path);
                return isMove || isRuleChange(request, 2) ? { status: status, text: 'Made up.' } : null;
            });
            const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
            expect(rulesOf(standIn)[0]).toBe(0);
            // A sign-in that ended stops the work, and the message about that has the sentence then.
            if (status === 401) {
                expect(result.stopped).toContain(says + ' You can start again.');
            } else {
                expect(result.failed[0].reason.endsWith(says)).toBe(true);
                expect(result.stopped).toBe('');
            }
        }
    });

    test('counts a list as a problem when a row came and the delete rule could not be put back', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        standIn.failWhen(function (request) {
            if (isRuleChange(request, 0) && standIn.listAt('/Lists/tmTaxonomyLinks').rows.length === 0) { standIn.addRow('/Lists/tmTaxonomyLinks', { Title: 'Made up' }); }
            return isRuleChange(request, 2) ? { status: 500, text: 'Made up.' } : null;
        });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(result.failed.map(function (list) { return list.name; })).toEqual(['tmTaxonomyLinks']);
        expect(result.failed[0].reason).toMatch(/^Somebody added a row to it\. List setup turns off the delete rule of the column Term in Taxonomy Links /);
        expect(result.kept.map(function (list) { return list.name; })).toEqual(['tmTaxonomy']);
    });

    test('puts every delete rule of a list back when SharePoint took one away and the answer got lost', async function () {
        // A second lookup of the same list, with the rule that deletes the rows that point to a deleted row.
        for (const status of [null, 504, 401, 403]) {
            const standIn = await finishedSite();
            standIn.addField('/Lists/tmTaxonomyLinks', {
                InternalName: 'Second', Title: 'Second', TypeAsString: 'Lookup', LookupList: '{' + standIn.listAt('/Lists/tmTags').id + '}', Indexed: true, RelationshipDeleteBehavior: 1
            });
            const second = fieldOf(standIn, '/Lists/tmTaxonomyLinks', 'Second');
            const app = loadApp(standIn);
            const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
            standIn.failWhen(function (request) {
                if (status === null || !isRuleChange(request, 0) || request.path.indexOf(second.Id) === -1) { return null; }
                if (status !== 403) { second.RelationshipDeleteBehavior = 0; }
                return { status: status, text: 'Made up.' };
            });
            const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
            if (status === null) {
                expect(result.moved).toHaveLength(LISTS + 1);
                continue;
            }
            expect([fieldOf(standIn, '/Lists/tmTaxonomyLinks', 'Term').RelationshipDeleteBehavior, second.RelationshipDeleteBehavior], String(status)).toEqual([2, 1]);
            expect(JSON.stringify(result), String(status)).not.toContain('Enforce relationship behavior');
        }
    });

    test('says nothing about the delete rule when SharePoint does not allow the change', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        standIn.failWhen(function (request) { return isRuleChange(request, '') ? { status: 403, text: 'Made up.' } : null; });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(rulesOf(standIn)).toEqual([2, 2]);
        expect(result.failed.map(function (list) { return list.name; })).toEqual(['tmTaxonomyLinks', 'tmTagLinks']);
        expect(JSON.stringify(result)).not.toContain('Enforce relationship behavior');
    });

    test('says nothing about the delete rule when the list moved and the answer got lost', async function () {
        const standIn = await finishedSite();
        const app = loadApp(standIn);
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        const id = standIn.listAt('/Lists/tmTaxonomyLinks').id;
        let isGone = false;
        standIn.failWhen(function (request) {
            if (request.path.indexOf(id) === -1) { return null; }
            if (isGone) { return { status: 404, text: 'Made up.' }; }
            isGone = /recycle\(\)$/.test(request.path);
            return isGone ? { status: 401, text: 'Made up.' } : null;
        });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(isGone).toBe(true);
        expect(result.stopped).toMatch(/^SharePoint did not accept your sign-in/);
        expect(result.stopped).not.toContain('Enforce relationship behavior');
    });

    // Saved Views and Email Address Endings point to each other on a finished site. The first of them that List setup
    // moves goes to the recycle bin, and its answer gets lost. after is 'works' when the connection is back at once,
    // and 'nothing' when no later request gets an answer.
    async function removeWithLostAnswer(after) {
        const standIn = await finishedSite();
        const pair = ['/Lists/tmSavedViews', '/Lists/tmEmailDomains'];
        pair.forEach(function (address, index) {
            standIn.addField(address, { InternalName: 'Next', Title: 'Next', TypeAsString: 'Lookup', LookupList: '{' + standIn.listAt(pair[1 - index]).id + '}' });
        });
        const ids = pair.map(function (address) { return standIn.listAt(address).id; });
        let lost = '';
        const app = loadApp(withFetch(standIn, async function (url, init, sendOn) {
            if (lost && after === 'nothing') { throw new TypeError('Failed to fetch'); }
            const answer = await sendOn();
            const isMove = /recycle\(\)$/.test(url) && ids.some(function (id) { return url.indexOf(id) !== -1; });
            if (lost || !isMove) { return answer; }
            lost = pair.filter(function (address) { return !standIn.listAt(address); })[0];
            throw new TypeError('Failed to fetch');
        }));
        const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
        expect(pair).toContain(lost);
        return { standIn: standIn, result: result, lost: lost };
    }

    test('counts a list as moved when it is gone and only the answer got lost', async function () {
        const run = await removeWithLostAnswer('works');
        expect(run.result.moved.map(function (list) { return list.address; })).toContain(run.lost);
        expect(run.result.failed).toEqual([]);
        expect(run.result.stopped).toBe('');
        // The work went on, so no list stays with a column that points to a list that is gone.
        expect(run.result.moved).toHaveLength(LISTS + 1);
        expect(run.standIn.allLists()).toEqual([]);
    });

    test('says which list may be in the recycle bin when SharePoint does not say whether it moved', async function () {
        const run = await removeWithLostAnswer('nothing');
        const name = run.lost === '/Lists/tmSavedViews' ? 'Saved Views' : 'Email Address Endings';
        const sentence = 'SharePoint did not say whether it moved ' + name + '. Look for it in the recycle bin of this site. If it is there, restore it before you start again.';
        expect(run.result.moved.map(function (list) { return list.address; })).not.toContain(run.lost);
        expect(run.result.stopped).toContain(sentence);
        // Saved Views and Email Address Endings have no delete rule, so nothing is said about one.
        expect(run.result.stopped).not.toContain('Enforce relationship behavior');
    });

    test('names the lists to restore when SharePoint refuses to move a list after one that it points to', async function () {
        let withRestore = 0;
        for (const refused of ['/Lists/tmTeams', '/Lists/tmPeople', '/Lists/tmProgramCycles']) {
            const standIn = await finishedSite();
            const app = loadApp(standIn);
            const id = standIn.listAt(refused).id;
            const addresses = {};
            standIn.allLists().forEach(function (list) { addresses['{' + list.id + '}'] = list.address; });
            const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
            standIn.failWhen(function (request) { return request.path.indexOf(id) !== -1 && /recycle\(\)$/.test(request.path) ? { status: 500, text: 'Made up.' } : null; });
            const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
            expect(result.failed.map(function (list) { return list.address; })).toEqual([refused]);
            // Each list that a column of a list that stayed points to is among the lists to restore.
            const missing = new Set(brokenColumns(standIn).map(function (name) {
                const parts = name.split('.');
                return addresses[fieldOf(standIn, parts[0], parts[1]).LookupList];
            }));
            expect(result.restore.map(function (list) { return list.address; })).toEqual(expect.arrayContaining(Array.from(missing)));
            result.restore.forEach(function (list) { expect(list.reason).toMatch(/ has a column that points to it\.$/); });
            withRestore += result.restore.length;
        }
        expect(withRestore).toBeGreaterThan(0);
    });

    test('names every list to restore when three lists point to each other in a ring', async function () {
        // Saved Views points to Email Address Endings, which points to Cleanup Rules, which points back.
        const ring = ['/Lists/tmSavedViews', '/Lists/tmEmailDomains', '/Lists/tmCleanupRules'];
        let most = 0;
        for (const refused of ring) {
            const standIn = await finishedSite();
            ring.forEach(function (address, index) {
                standIn.addField(address, { InternalName: 'Next', Title: 'Next', TypeAsString: 'Lookup', LookupList: '{' + standIn.listAt(ring[(index + 1) % ring.length]).id + '}' });
            });
            const id = standIn.listAt(refused).id;
            const app = loadApp(standIn);
            const names = plain(await app.TrackMaster.setup.emptyLists()).remove.map(function (list) { return list.name; });
            standIn.failWhen(function (request) { return request.path.indexOf(id) !== -1 && /recycle\(\)$/.test(request.path) ? { status: 500, text: 'Made up.' } : null; });
            const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: names }));
            const moved = result.moved.map(function (list) { return list.address; });
            // Every list of the ring that moved has to come back, also one that only a moved list points to.
            const toRestore = ring.filter(function (address) { return moved.indexOf(address) !== -1; });
            expect(result.restore.map(function (list) { return list.address; }).sort()).toEqual(toRestore.sort());
            most = Math.max(most, toRestore.length);
        }
        expect(most).toBe(2);
    });

    test('keeps a list that a hidden list points to', async function () {
        const standIn = await finishedSite();
        standIn.addList('/Lists/Workflow', { title: 'Workflow', hidden: true });
        standIn.addField('/Lists/Workflow', { InternalName: 'Todo', Title: 'Todo', TypeAsString: 'Lookup', LookupList: '{' + standIn.listAt('/Lists/tmTodos').id + '}' });
        const plan = plain(await loadApp(standIn).TrackMaster.setup.emptyLists());
        expect(plan.keep.filter(function (list) { return list.name === 'tmTodos'; })[0].reason).toBe('Workflow has a column that points to it.');
    });

    test('moves nothing when SharePoint refuses to show the columns of a list, a hidden one too', async function () {
        for (const hidden of [true, false]) {
            const standIn = await finishedSite();
            standIn.addList('/Lists/Workflow', { title: 'Workflow', hidden: hidden });
            standIn.addField('/Lists/Workflow', { InternalName: 'Todo', Title: 'Todo', TypeAsString: 'Lookup', LookupList: '{' + standIn.listAt('/Lists/tmTodos').id + '}' });
            const setup = loadApp(standIn).TrackMaster.setup;
            const names = plain(await setup.emptyLists()).remove.map(function (list) { return list.name; }).concat('tmTodos');
            const before = standIn.allLists().length;
            const id = standIn.listAt('/Lists/Workflow').id;
            standIn.failWhen(function (request) { return request.path.indexOf(id) !== -1 ? { status: 403, text: 'Made up.' } : null; });
            const expected = 'TrackMaster could not read the columns of the ' + (hidden ? 'hidden list' : 'list') + ' "Workflow", so it does not know which lists that list needs. ' +
                'It moves no list until it can read them. SharePoint did not allow the request (HTTP 403). You may not have permission for it. Ask a site owner to check.';
            expect((await failureOf(setup.emptyLists())).userMessage).toBe(expected);
            expect((await failureOf(setup.removeEmptyLists({ names: names }))).userMessage).toBe(expected);
            expect(standIn.allLists()).toHaveLength(before);
        }
    });

    test('never touches a list that is not in the table', async function () {
        const standIn = await finishedSite();
        standIn.addList('/Lists/Visits');
        const app = loadApp(standIn);
        const result = plain(await app.TrackMaster.setup.removeEmptyLists({ names: ['Visits', 'tmTodos'] }));
        expect(result.moved.map(function (list) { return list.name; })).toEqual(['tmTodos']);
        expect(standIn.listAt('/Lists/Visits')).toBeTruthy();
    });
});

// ### A Site That Is Missing Lists ###

test.describe('The lists that a site is missing', function () {
    test('are counted once for each time the page is loaded, and again after a run', async function () {
        const standIn = ownerStandIn();
        const app = loadApp(standIn);
        expect(plain(await app.TrackMaster.setup.missing())).toEqual({ lists: LISTS, libraries: 1, hasNone: true });
        const before = standIn.requests.length;
        await app.TrackMaster.setup.missing();
        expect(standIn.requests.length).toBe(before);
        await app.TrackMaster.setup.run();
        expect(plain(await app.TrackMaster.setup.missing())).toEqual({ lists: 0, libraries: 0, hasNone: false });
        ['/Lists/tmTags', '/Lists/tmTodos', '/tmRecordFiles'].forEach(function (address) { standIn.removeList(address); });
        expect(plain(await loadApp(standIn).TrackMaster.setup.missing())).toEqual({ lists: 2, libraries: 1, hasNone: false });
    });
});

// ### The Report as a File ###

test('the file has one row for each line of the report, and one for a list with no line', async function () {
    const standIn = await finishedSite();
    fieldOf(standIn, '/Lists/tmTodos', 'DueDate').Required = false;
    const setup = loadApp(standIn).TrackMaster.setup;
    const sheet = plain(setup.sheet(plain(await setup.check())));
    expect(sheet.columns).toEqual(['List', 'Address', 'Status', 'Column', 'Details', 'HTTP status']);
    expect(sheet.rows).toHaveLength(LISTS + 1);
    expect(sheet.rows.filter(function (row) { return row[0] === 'To-dos'; })).toEqual([['To-dos', '/Lists/tmTodos', 'To change', 'DueDate', 'Make Due Date required.', '']]);
    expect(sheet.rows.filter(function (row) { return row[0] === 'People'; })).toEqual([['People', '/Lists/tmPeople', 'Up to date', '', '', '']]);
});
