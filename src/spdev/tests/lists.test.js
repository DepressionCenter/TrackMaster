/*
This file is part of TrackMaster
src/spdev/tests/lists.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: Checks of the lists and columns part of spdev.js, the shared SharePoint library: reading
         lists and columns, creating them under their internal names, changing their settings,
         the level that the members of a site have on a list, and moving a list to the recycle bin.
Notes: See README file for documentation and full license information.
       Run it from the top folder of the repository with: node --test "src/spdev/tests/*.test.js"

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

const { test, describe } = require('node:test');
const assert = require('node:assert');
const { createStandIn, MASKS, SITE_PATH, SUBSITE_PATH, SUBSITE_URL } = require('./sharepoint-stand-in');
const { PAGES, startedPage, failureOf, plain, withFetch, answerOf } = require('./check-tools');

// ### Load Configuration ###

// Text that could change the meaning of XML or of an address when it is not written safely.
const HOSTILE = 'O\'Brien & <img src=x onerror=alert(1)> "quoted"';

// ### Small Functions ###

// A started library whose signed-in person has Full Control, and its stand-in.
async function ownerPage(options) {
    return startedPage(PAGES[1], { standIn: createStandIn(Object.assign({ siteMask: MASKS.fullControl }, options || {})) });
}

// The methods and the paths of the requests after the first ones, without the digest.
function requestsAfter(standIn, count) {
    return standIn.requests.slice(count).filter(function (request) { return !/contextinfo$/.test(request.path); })
        .map(function (request) { return request.method + ' ' + request.path.replace(/^.*\/_api\//, '').replace(/guid'[^']*'/g, 'guid'); });
}

// The column that a list of the stand-in has under an internal name.
function fieldOf(standIn, address, name) {
    return standIn.listAt(address).fields.filter(function (field) { return field.InternalName === name; })[0];
}

// Creates a made-up list with the library and gives back what it answered.
function makeList(page, name) { return page.SPDev.lists.create({ name: name }); }

// ### Reading ###

describe('SPDev.lists.read', function () {
    test('gives each list with its address after the site address, its display name, and its settings', async function () {
        const page = await ownerPage();
        page.standIn.addList('/Lists/MemberEvents', { title: 'Member Events', description: 'Made up', rows: [{ Title: 'a' }, { Title: 'b' }] });
        page.standIn.addList('/MemberFiles', { template: 101, hidden: true });
        const lists = plain(await page.SPDev.lists.read());
        assert.strictEqual(lists.length, 2);
        assert.deepStrictEqual(lists[0], {
            id: page.standIn.listAt('/Lists/MemberEvents').id, address: '/Lists/MemberEvents', display: 'Member Events', description: 'Made up',
            rowCount: 2, template: 100, isLibrary: false, isHidden: false, attachments: true, versions: true, versionLimit: 50, commentsOff: null
        });
        assert.deepStrictEqual([lists[1].address, lists[1].isLibrary, lists[1].isHidden], ['/MemberFiles', true, true]);
        assert.deepStrictEqual(requestsAfter(page.standIn, 0), ['GET web/lists']);
    });

    test('says whether comments are off when the caller asks, and null when SharePoint does not know the setting', async function () {
        const page = await ownerPage();
        page.standIn.addList('/Lists/A').commentsOff = true;
        page.standIn.addList('/Lists/B');
        const lists = await page.SPDev.lists.read({ withComments: true });
        assert.deepStrictEqual(plain(lists.map(function (list) { return list.commentsOff; })), [true, false]);
        const other = await ownerPage({ comments: 'unknown' });
        other.standIn.addList('/Lists/A');
        const unknown = await other.SPDev.lists.read({ withComments: true });
        assert.strictEqual(unknown[0].commentsOff, null);
    });

    test('a failure other than "unknown setting" while it reads the comments is an error', async function () {
        const page = await ownerPage();
        page.standIn.addList('/Lists/A');
        const error = await failureOf(async function () {
            const load = page.SPDev.lists.read({ withComments: true });
            page.standIn.signOut('401');
            return load;
        });
        assert.strictEqual(error.kind, 'signed-out');
    });

    test('reads another site, and a list in a subsite keeps the address after its own site', async function () {
        const page = await ownerPage();
        page.standIn.addList('/Lists/A');
        page.standIn.addList('/Lists/B', { sitePath: SUBSITE_PATH });
        const lists = await page.SPDev.lists.read({ site: SUBSITE_URL });
        assert.deepStrictEqual(plain(lists.map(function (list) { return list.address; })), ['/Lists/B']);
    });

    test('an answer with a list that has no ID or no address is an error, and never a shorter list', async function () {
        const standIn = createStandIn({ siteMask: MASKS.fullControl });
        for (const list of [{ Title: 'A', RootFolder: { ServerRelativeUrl: SITE_PATH + '/Lists/A' } }, { Id: '00000000-0000-4000-8000-000000000001', Title: 'A' }]) {
            const page = await startedPage(PAGES[1], { standIn: withFetch(standIn, function (url, init, sendOn) {
                return /web\/lists/.test(url) ? answerOf(200, { value: [list] }) : sendOn();
            }) });
            assert.strictEqual((await failureOf(page.SPDev.lists.read())).kind, 'not-data');
        }
    });
});

test('SPDev.lists.read gives how many earlier versions of a row a list keeps', async function () {
    const page = await ownerPage();
    const list = await makeList(page, 'MemberEvents');
    await page.SPDev.lists.change({ id: list.id, changes: { versionLimit: 20 } });
    assert.strictEqual((await page.SPDev.lists.read())[0].versionLimit, 20);
});

describe('SPDev.lists.columns', function () {
    test('gives each column with the settings that a definition names', async function () {
        const page = await ownerPage();
        const people = await makeList(page, 'People');
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Choice', name: 'Status', display: 'State', choices: ['New', 'Done'], def: 'New', required: true, desc: 'Why' } });
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Lookup', name: 'Person', display: 'Person', indexed: true }, lookupId: people.id });
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Number', name: 'Amount', display: 'Amount', min: 0 } });
        const columns = plain(await page.SPDev.lists.columns({ id: list.id }));
        const byName = {};
        columns.forEach(function (column) { byName[column.name] = column; });
        assert.deepStrictEqual([byName.Status.display, byName.Status.type, byName.Status.required, byName.Status.description, byName.Status.choices, byName.Status.def],
            ['State', 'Choice', true, 'Why', ['New', 'Done'], 'New']);
        assert.deepStrictEqual([byName.Person.lookupId, byName.Person.indexed, byName.Person.unique], [people.id, true, false]);
        // SharePoint writes "no limit" as the largest number there is, which is not a limit.
        assert.deepStrictEqual([byName.Amount.min, byName.Amount.max], [0, null]);
        assert.strictEqual(byName.Title.maxLength, 255);
    });

    test('gives the delete rule, the form of a value, and the result of a formula, or null when a column has none', async function () {
        const page = await ownerPage();
        const people = await makeList(page, 'People');
        const list = await makeList(page, 'MemberEvents');
        const add = async function (column) {
            await page.SPDev.lists.createColumn({ id: list.id, column: Object.assign({ display: column.name }, column), lookupId: people.id, columns: await page.SPDev.lists.columns({ id: list.id }) });
        };
        for (const onDelete of ['Cascade', 'Restrict']) { await add({ type: 'Lookup', name: onDelete, onDelete: onDelete }); }
        await add({ type: 'Lookup', name: 'Plain' });
        await add({ type: 'Choice', name: 'Typed', choices: ['A'], fillIn: true });
        await add({ type: 'Choice', name: 'Fixed', choices: ['A'] });
        await add({ type: 'Note', name: 'Formatted', rich: true });
        await add({ type: 'Note', name: 'PlainNote' });
        await add({ type: 'DateTime', name: 'WithTime', dateTime: true });
        await add({ type: 'DateTime', name: 'DateOnly' });
        await add({ type: 'Calculated', name: 'YearText', result: 'Text', formula: '={Title}' });
        const byName = {};
        plain(await page.SPDev.lists.columns({ id: list.id })).forEach(function (column) { byName[column.name] = column; });
        assert.deepStrictEqual(['Cascade', 'Restrict', 'Plain', 'Title'].map(function (name) { return byName[name].onDelete; }), ['Cascade', 'Restrict', 'None', null]);
        assert.deepStrictEqual(['Typed', 'Fixed', 'Title'].map(function (name) { return byName[name].fillIn; }), [true, false, null]);
        assert.deepStrictEqual(['Formatted', 'PlainNote', 'Title'].map(function (name) { return byName[name].rich; }), [true, false, null]);
        assert.deepStrictEqual(['WithTime', 'DateOnly', 'Title'].map(function (name) { return byName[name].dateTime; }), [true, false, null]);
        assert.deepStrictEqual(['YearText', 'Title'].map(function (name) { return byName[name].result; }), ['Text', null]);
    });

    test('tells SharePoint\'s own columns from the ones that a person added', async function () {
        const page = await ownerPage();
        const list = await page.SPDev.lists.create({ name: 'MemberFiles', isLibrary: true });
        page.standIn.listAt('/MemberFiles').fields.push(Object.assign({}, fieldOf(page.standIn, '/MemberFiles', 'Title'), {
            InternalName: 'Favorite_x0020_Color', Title: 'Favorite Color', FromBaseType: false, SchemaXml: '<Field SourceID="{' + list.id + '}" />'
        }));
        page.standIn.addField('/MemberFiles', { InternalName: '_x0032_026_x0020_Goal', Title: '2026 Goal', TypeAsString: 'Text' });
        const columns = await page.SPDev.lists.columns({ id: list.id });
        const added = columns.filter(function (column) { return !column.isSharePointOwn; }).map(function (column) { return column.name; });
        assert.deepStrictEqual(plain(added), ['Favorite_x0020_Color', '_x0032_026_x0020_Goal']);
    });

    test('an answer with no columns in it is an error', async function () {
        const standIn = createStandIn({ siteMask: MASKS.fullControl });
        const list = standIn.addList('/Lists/A');
        for (const data of [{}, { value: [{ Title: 'No name' }] }, { value: [], 'odata.nextLink': 'more' }]) {
            const page = await startedPage(PAGES[1], { standIn: withFetch(standIn, function (url, init, sendOn) {
                return /\/fields$/.test(url) ? answerOf(200, data) : sendOn();
            }) });
            assert.strictEqual((await failureOf(page.SPDev.lists.columns({ id: list.id }))).kind, 'not-data');
        }
    });

    test('refuses an ID that is not the ID of a list, before anything is sent', async function () {
        const page = await ownerPage();
        const before = page.standIn.requests.length;
        for (const id of [undefined, '', 'Members', '00000000-0000-4000-8000-00000000000\')/recycle()', 5]) {
            assert.strictEqual((await failureOf(page.SPDev.lists.columns({ id: id }))).kind, 'not-sent');
        }
        assert.strictEqual(page.standIn.requests.length, before);
    });
});

// ### Creating a List ###

describe('SPDev.lists.create', function () {
    test('creates the list under its internal name, checks the address, and then gives it its display name', async function () {
        const page = await ownerPage();
        const before = page.standIn.requests.length;
        const list = plain(await page.SPDev.lists.create({ name: 'MemberEvents', display: 'Member Events', description: HOSTILE }));
        assert.deepStrictEqual([list.address, list.display, list.description], ['/Lists/MemberEvents', 'Member Events', HOSTILE]);
        assert.deepStrictEqual(requestsAfter(page.standIn, before), ['GET web/lists', 'POST web/lists', 'GET web/lists(guid)', 'MERGE web/lists(guid)']);
        assert.strictEqual(page.standIn.listAt('/Lists/MemberEvents').title, 'Member Events');
    });

    test('creates a library at an address with no /Lists/, and keeps the internal name when no display name is given', async function () {
        const page = await ownerPage();
        const list = await page.SPDev.lists.create({ name: 'MemberFiles', isLibrary: true });
        assert.deepStrictEqual([list.address, list.display, list.isLibrary], ['/MemberFiles', 'MemberFiles', true]);
    });

    test('creates nothing when the address is taken, also in another letter case', async function () {
        const page = await ownerPage();
        page.standIn.addList('/Lists/memberevents', { title: 'Something else' });
        const error = await failureOf(page.SPDev.lists.create({ name: 'MemberEvents' }));
        assert.strictEqual(error.kind, 'not-sent');
        assert.match(error.message, /already has a list at \/Lists\/memberevents/i);
        assert.strictEqual(page.standIn.requests.filter(function (request) { return request.method === 'POST' && /web\/lists$/.test(request.path); }).length, 0);
    });

    test('asks for the lists of the site only when the caller did not just read them', async function () {
        const page = await ownerPage();
        const lists = await page.SPDev.lists.read();
        const before = page.standIn.requests.length;
        await page.SPDev.lists.create({ name: 'MemberEvents', lists: lists });
        assert.deepStrictEqual(requestsAfter(page.standIn, before), ['POST web/lists', 'GET web/lists(guid)']);
    });

    test('stops when SharePoint gave the list another address, says what to delete, and gives it no display name', async function () {
        const page = await ownerPage();
        page.standIn.recycledLists.push('/Lists/MemberEvents');
        const error = await failureOf(page.SPDev.lists.create({ name: 'MemberEvents', display: 'Member Events' }));
        assert.strictEqual(error.kind, 'wrong-name');
        assert.match(error.message, /at \/Lists\/MemberEvents1 instead of \/Lists\/MemberEvents\./);
        assert.match(error.message, /Leave everything else in both recycle bins\./);
        assert.strictEqual(page.standIn.listAt('/Lists/MemberEvents1').title, 'MemberEvents');
    });

    test('refuses an internal name with a space, a symbol, or too many characters, before anything is sent', async function () {
        const page = await ownerPage();
        const before = page.standIn.requests.length;
        for (const name of ['Member Events', 'Member-Events', '1stList', '', undefined, 'A'.repeat(65), '../Lists']) {
            assert.strictEqual((await failureOf(page.SPDev.lists.create({ name: name }))).kind, 'not-sent', String(name));
        }
        assert.strictEqual(page.standIn.requests.length, before);
    });

    test('a person who may not manage lists gets the refusal of SharePoint', async function () {
        const page = await startedPage(PAGES[1], { standIn: createStandIn() });
        assert.strictEqual((await failureOf(page.SPDev.lists.create({ name: 'MemberEvents' }))).kind, 'refused');
    });
});

// ### Changing and Recycling a List ###

describe('SPDev.lists.change and recycle', function () {
    test('changes only the settings that are named', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.change({ id: list.id, changes: { display: 'Member Events', description: 'New', attachments: false, versions: true, versionLimit: 20, commentsOff: true, onlyOwnRows: true } });
        const kept = page.standIn.listAt('/Lists/MemberEvents');
        assert.deepStrictEqual([kept.title, kept.description, kept.attachments, kept.versions, kept.versionLimit, kept.commentsOff, kept.writeSecurity],
            ['Member Events', 'New', false, true, 20, true, 2]);
        await page.SPDev.lists.change({ id: list.id, changes: { onlyOwnRows: false } });
        assert.deepStrictEqual([kept.title, kept.writeSecurity], ['Member Events', 1]);
    });

    test('refuses a setting it does not know, and a change of nothing', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        for (const changes of [{}, undefined, { title: 'x' }, { display: 'x', colour: 'blue' }]) {
            assert.strictEqual((await failureOf(page.SPDev.lists.change({ id: list.id, changes: changes }))).kind, 'not-sent');
        }
    });

    test('moves a list to the recycle bin', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.recycle({ id: list.id });
        assert.deepStrictEqual(page.standIn.recycledLists, ['/Lists/MemberEvents']);
    });

    test('recycleEmpty moves nothing when the list got a row after it was read', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        page.standIn.listAt('/Lists/MemberEvents').rows.push({ Id: 1, version: 1, values: { Title: 'New' } });
        assert.strictEqual(await page.SPDev.lists.recycleEmpty({ id: list.id }), false);
        assert.deepStrictEqual(page.standIn.recycledLists, []);
        page.standIn.listAt('/Lists/MemberEvents').rows.length = 0;
        assert.strictEqual(await page.SPDev.lists.recycleEmpty({ id: list.id }), true);
        assert.deepStrictEqual(page.standIn.recycledLists, ['/Lists/MemberEvents']);
    });

    test('recycleEmpty moves nothing when SharePoint does not say how many rows the list has', async function () {
        const standIn = createStandIn({ siteMask: MASKS.fullControl });
        const list = standIn.addList('/Lists/A');
        const page = await startedPage(PAGES[1], { standIn: withFetch(standIn, function (url, init, sendOn) {
            return /ItemCount/.test(url) ? answerOf(200, {}) : sendOn();
        }) });
        assert.strictEqual((await failureOf(page.SPDev.lists.recycleEmpty({ id: list.id }))).kind, 'not-data');
        assert.deepStrictEqual(standIn.recycledLists, []);
    });
});

// ### Creating a Column ###

describe('SPDev.lists.createColumn', function () {
    // One definition of each kind of column, with the settings that the kind can have, and what
    // SharePoint gets for the settings that it gives back in no property of its own.
    const KINDS = [
        { type: 'Text', name: 'ShortCode', display: 'Short Code', required: true, indexed: true, unique: true, maxLength: 12, def: 'NA', desc: HOSTILE },
        { type: 'Note', name: 'LongNote', display: 'Long Note', rich: true, lines: 8, sent: { NumLines: '8', RichText: 'TRUE', RichTextMode: 'FullHtml', IsolateStyles: 'TRUE' } },
        { type: 'Note', name: 'PlainNote', display: 'Plain Note', sent: { NumLines: '6', RichText: 'FALSE' } },
        { type: 'Choice', name: 'VisitState', display: 'Visit State', choices: ['New', 'Q & A', 'O\'Brien'], def: 'New', fillIn: true, sent: { Format: 'Dropdown', FillInChoice: 'TRUE' } },
        { type: 'Choice', name: 'VisitKind', display: 'Visit Kind', choices: ['A', 'B'], radio: true, sent: { Format: 'RadioButtons', FillInChoice: 'FALSE' } },
        { type: 'MultiChoice', name: 'DaysBefore', display: 'Days Before', choices: ['3', '1'], sent: { FillInChoice: 'FALSE' } },
        { type: 'Number', name: 'HowMany', display: 'How Many', decimals: 0, min: 1, max: 9, sent: { Decimals: '0', Min: '1', Max: '9' } },
        { type: 'Currency', name: 'AmountSpent', display: 'Amount Spent', min: 0, sent: { LCID: '1033', Decimals: '2', Min: '0' } },
        { type: 'DateTime', name: 'StartDate', display: 'Start Date', dateTime: true, defFormula: '=NOW()', sent: { Format: 'DateTime', FriendlyDisplayFormat: 'Disabled' } },
        { type: 'DateTime', name: 'EndDate', display: 'End Date', sent: { Format: 'DateOnly', FriendlyDisplayFormat: 'Disabled' } },
        { type: 'Boolean', name: 'IsActive', display: 'Is Active', def: '1' },
        { type: 'URL', name: 'HomePage', display: 'Home Page', sent: { Format: 'Hyperlink' } },
        { type: 'User', name: 'TeamLead', display: 'Team Lead', sent: { List: 'UserInfo', ShowField: 'NameWithPictureAndDetails', UserSelectionMode: 'PeopleOnly', UserSelectionScope: '0' } },
        { type: 'Lookup', name: 'OnePerson', display: 'One Person', indexed: true, onDelete: 'Restrict', to: 'People', sent: { ShowField: 'Title', RelationshipDeleteBehavior: 'Restrict' } },
        { type: 'LookupMulti', name: 'ManyPeople', display: 'Many People', to: 'People', sent: { ShowField: 'Title', Mult: 'TRUE' } },
        { type: 'Calculated', name: 'YearText', display: 'Year Text', result: 'Text', formula: '=TEXT({StartDate},"0000")&{Title}&{ID}', desc: 'Made up', sent: { OutputType: 2 } },
        { type: 'Calculated', name: 'NextYear', display: 'Next Year', result: 'DateTime', formula: '={StartDate}+365', sent: { OutputType: 4, DateFormat: 0 } },
        { type: 'Calculated', name: 'TotalCost', display: 'Total Cost', result: 'Currency', formula: '={AmountSpent}*2', sent: { OutputType: 10 } }
    ];
    // What the checks above this table compare in another way.
    const COMPARED = ['Type', 'Name', 'StaticName', 'DisplayName', 'Required', 'Description', 'Indexed', 'EnforceUniqueValues', 'MaxLength'];

    test('creates each kind of column in two steps: the internal name first, then the display name', async function () {
        const page = await ownerPage();
        const people = await makeList(page, 'People');
        const list = await makeList(page, 'MemberEvents');
        for (const column of KINDS) {
            const before = page.standIn.requests.length;
            const columns = await page.SPDev.lists.columns({ id: list.id });
            const made = await page.SPDev.lists.createColumn({ id: list.id, column: column, lookupId: people.id, columns: columns });
            assert.strictEqual(made.secondWay, false);
            assert.deepStrictEqual([made.column.name, made.column.display, made.column.type], [column.name, column.display, column.type]);
            const steps = requestsAfter(page.standIn, before).slice(1);
            assert.deepStrictEqual(steps, ['POST web/lists(guid)/fields' + (column.type === 'Calculated' ? '' : '/createfieldasxml'), 'MERGE web/lists(guid)/fields(guid)'], column.type);
            const field = fieldOf(page.standIn, '/Lists/MemberEvents', column.name);
            assert.deepStrictEqual([field.Title, field.TypeAsString, field.Required, field.Indexed, field.EnforceUniqueValues, field.Description],
                [column.display, column.type, column.required === true, column.indexed === true, column.unique === true, column.desc || '']);
            const sent = {};
            Object.keys(field.given).forEach(function (name) { if (COMPARED.indexOf(name) === -1 && !/^\{/.test(field.given[name])) { sent[name] = field.given[name]; } });
            assert.deepStrictEqual(sent, column.sent || {}, column.name);
            if (column.to) { assert.deepStrictEqual([field.AllowMultipleValues, field.RelationshipDeleteBehavior], [column.type === 'LookupMulti', column.onDelete === 'Restrict' ? 2 : 0]); }
        }
        const standIn = page.standIn;
        assert.deepStrictEqual(fieldOf(standIn, '/Lists/MemberEvents', 'VisitState').Choices, ['New', 'Q & A', 'O\'Brien']);
        assert.deepStrictEqual([fieldOf(standIn, '/Lists/MemberEvents', 'HowMany').MinimumValue, fieldOf(standIn, '/Lists/MemberEvents', 'HowMany').MaximumValue], [1, 9]);
        assert.strictEqual(fieldOf(standIn, '/Lists/MemberEvents', 'StartDate').DefaultFormula, '=NOW()');
        assert.strictEqual(fieldOf(standIn, '/Lists/MemberEvents', 'ShortCode').MaxLength, 12);
        // The formula reaches SharePoint with the display names that the columns have at that moment.
        assert.strictEqual(fieldOf(standIn, '/Lists/MemberEvents', 'YearText').Formula, '=TEXT([Start Date],"0000")&[Title]&[ID]');
    });

    test('sends all three names as the internal name in the first step', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        const bodies = [];
        page.standIn.failWhen(function (request) { if (/createfieldasxml$/.test(request.path)) { bodies.push(JSON.parse(request.body).parameters); } return null; });
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'FollowUpNote', display: 'Follow Up Note' }, inDefaultView: true });
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'Other', display: 'Other' } });
        assert.match(bodies[0].SchemaXml, /Name="FollowUpNote" StaticName="FollowUpNote" DisplayName="FollowUpNote"/);
        assert.doesNotMatch(bodies[0].SchemaXml, /Follow Up Note/);
        assert.deepStrictEqual(bodies.map(function (body) { return body.Options; }), [24, 8]);
    });

    test('sends no second request when the display name is the internal name', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        const before = page.standIn.requests.length;
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'Status', display: 'Status' } });
        assert.deepStrictEqual(requestsAfter(page.standIn, before), ['POST web/lists(guid)/fields/createfieldasxml']);
    });

    test('adds a validation rule after the column has its display name', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'GroupEmail', display: 'Group Email',
            validation: { formula: '=IF({GroupEmail}="",TRUE,ISNUMBER(FIND("@",{GroupEmail})))', message: 'Type an email address.' } } });
        const field = fieldOf(page.standIn, '/Lists/MemberEvents', 'GroupEmail');
        assert.deepStrictEqual([field.ValidationFormula, field.ValidationMessage], ['=IF([Group Email]="",TRUE,ISNUMBER(FIND("@",[Group Email])))', 'Type an email address.']);
    });

    test('creates a calculated column from XML when SharePoint refuses the first way, and says so', async function () {
        const page = await ownerPage({ calculatedFromXmlOnly: true });
        const list = await makeList(page, 'MemberEvents');
        const made = await page.SPDev.lists.createColumn({
            id: list.id, column: { type: 'Calculated', name: 'NameText', display: 'Name Text', result: 'Text', formula: '={Title}&{ID}' }, columns: await page.SPDev.lists.columns({ id: list.id })
        });
        assert.strictEqual(made.secondWay, true);
        const field = fieldOf(page.standIn, '/Lists/MemberEvents', 'NameText');
        assert.deepStrictEqual([field.Title, field.Formula], ['Name Text', '=Title&ID']);
    });

    test('tries no second way when the first one got no answer, because SharePoint may have created the column', async function () {
        const standIn = createStandIn({ siteMask: MASKS.fullControl });
        const list = standIn.addList('/Lists/A');
        const page = await startedPage(PAGES[1], { standIn: withFetch(standIn, function (url, init, sendOn) {
            if (init.method === 'POST' && /\/fields$/.test(url)) { throw new TypeError('Failed to fetch'); }
            return sendOn();
        }) });
        const columns = await page.SPDev.lists.columns({ id: list.id });
        const error = await failureOf(page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Calculated', name: 'A', display: 'A', result: 'Text', formula: '={Title}' }, columns: columns }));
        assert.strictEqual(error.kind, 'no-answer');
        assert.strictEqual(standIn.requests.some(function (request) { return /createfieldasxml$/.test(request.path); }), false);
    });

    test('stops when SharePoint gave the column another internal name, and does not rename it', async function () {
        const page = await ownerPage({ renamesColumns: 'FollowUpNote' });
        const list = await makeList(page, 'MemberEvents');
        const error = await failureOf(page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'FollowUpNote', display: 'Follow Up Note' } }));
        assert.strictEqual(error.kind, 'wrong-name');
        assert.match(error.message, /FollowUpNote0 instead of FollowUpNote\. Delete that column/);
        assert.strictEqual(fieldOf(page.standIn, '/Lists/MemberEvents', 'FollowUpNote0').Title, 'FollowUpNote');
    });

    test('a refusal of the display name or the rule still says which column was created, with the name it has', async function () {
        const column = { type: 'Text', name: 'GroupEmail', display: 'Group Email', validation: { formula: '=LEN({GroupEmail})>0', message: 'Type an address.' } };
        for (const refused of [{ part: /"Title":"Group Email"/, display: 'GroupEmail' }, { part: /ValidationFormula/, display: 'Group Email' }]) {
            const page = await ownerPage();
            const list = await makeList(page, 'MemberEvents');
            page.standIn.failWhen(function (request) { return refused.part.test(request.body) ? { status: 409, text: 'Made up.' } : null; });
            const error = await failureOf(page.SPDev.lists.createColumn({ id: list.id, column: column }));
            assert.strictEqual(error.kind, 'failed');
            assert.deepStrictEqual([error.createdColumn.name, error.createdColumn.display, error.createdColumn.type], ['GroupEmail', refused.display, 'Text']);
            assert.ok(fieldOf(page.standIn, '/Lists/MemberEvents', 'GroupEmail'));
        }
    });

    test('a refusal of the column itself names no created column', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        page.standIn.failWhen(function (request) { return /createfieldasxml$/.test(request.path) ? { status: 500, text: 'Made up.' } : null; });
        assert.strictEqual((await failureOf(page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'A', display: 'B' } }))).createdColumn, undefined);
    });

    test('refuses a definition that cannot become a column, before anything is sent', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        const before = page.standIn.requests.length;
        const wrong = [
            undefined, {}, { type: 'Text', name: 'Follow Up', display: 'x' }, { type: 'Text', name: 'A'.repeat(33), display: 'x' }, { type: 'Text', name: 'A', display: '' },
            { type: 'Colour', name: 'A', display: 'A' }, { type: 'Choice', name: 'A', display: 'A' }, { type: 'Choice', name: 'A', display: 'A', choices: [] },
            { type: 'Lookup', name: 'A', display: 'A' }, { type: 'Calculated', name: 'A', display: 'A', result: 'Text', formula: '={Nope}' },
            { type: 'Calculated', name: 'A', display: 'A', result: 'Colour', formula: '={Title}' }, { type: 'Text', name: 'A', display: 'A', desc: 'bell \u0007' }
        ];
        for (const column of wrong) {
            const error = await failureOf(page.SPDev.lists.createColumn({ id: list.id, column: column, columns: [{ name: 'Title', display: 'Title' }] }));
            assert.strictEqual(error.kind, 'not-sent', JSON.stringify(column));
        }
        assert.strictEqual(page.standIn.requests.length, before);
    });
});

// ### Changing a Column ###

describe('SPDev.lists.changeColumn', function () {
    // A list with one choice column, and the column as the library reads it.
    async function withColumn(column) {
        const page = await ownerPage();
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.createColumn({ id: list.id, column: column });
        const columns = await page.SPDev.lists.columns({ id: list.id });
        return { page: page, id: list.id, column: columns.filter(function (one) { return one.name === column.name; })[0],
            field: function () { return fieldOf(page.standIn, '/Lists/MemberEvents', column.name); } };
    }

    test('changes the options and the other settings of a choice column in one request', async function () {
        const made = await withColumn({ type: 'Choice', name: 'Status', display: 'Status', choices: ['New'] });
        const before = made.page.standIn.requests.length;
        await made.page.SPDev.lists.changeColumn({ id: made.id, column: made.column, changes: { choices: ['New', 'Q & A'], display: 'State', required: true, description: 'Why', indexed: true } });
        assert.deepStrictEqual(requestsAfter(made.page.standIn, before), ['MERGE web/lists(guid)/fields(guid)']);
        assert.deepStrictEqual([made.field().Choices, made.field().Title, made.field().Required, made.field().Description, made.field().Indexed], [['New', 'Q & A'], 'State', true, 'Why', true]);
    });

    test('sends the index with unique values, because SharePoint asks for both', async function () {
        const made = await withColumn({ type: 'Text', name: 'Code', display: 'Code' });
        await made.page.SPDev.lists.changeColumn({ id: made.id, column: made.column, changes: { unique: true } });
        assert.deepStrictEqual([made.field().Indexed, made.field().EnforceUniqueValues], [true, true]);
    });

    test('changes the delete rule of a lookup after the index that it needs, and leaves the index when the rule goes', async function () {
        const page = await ownerPage();
        const people = await makeList(page, 'People');
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Lookup', name: 'Person', display: 'Person' }, lookupId: people.id });
        const field = function () { return fieldOf(page.standIn, '/Lists/MemberEvents', 'Person'); };
        for (const step of [['Restrict', 2], ['Cascade', 1], ['None', 0]]) {
            const before = page.standIn.requests.length;
            const column = (await page.SPDev.lists.columns({ id: list.id })).filter(function (one) { return one.name === 'Person'; })[0];
            await page.SPDev.lists.changeColumn({ id: list.id, column: column, changes: { onDelete: step[0] } });
            assert.deepStrictEqual([field().RelationshipDeleteBehavior, field().Indexed], [step[1], true]);
            assert.strictEqual(requestsAfter(page.standIn, before).filter(function (line) { return /^MERGE/.test(line); }).length, step[0] === 'Restrict' ? 2 : 1);
        }
    });

    test('refuses a delete rule that it does not know, and one for a column that is not a lookup with one value', async function () {
        const page = await ownerPage();
        const people = await makeList(page, 'People');
        const list = await makeList(page, 'MemberEvents');
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Lookup', name: 'Person', display: 'Person' }, lookupId: people.id });
        await page.SPDev.lists.createColumn({ id: list.id, column: { type: 'LookupMulti', name: 'Others', display: 'Others' }, lookupId: people.id });
        const columns = await page.SPDev.lists.columns({ id: list.id });
        const before = page.standIn.requests.length;
        for (const wrong of [['Person', 'Keep'], ['Others', 'Restrict'], ['Title', 'Restrict']]) {
            const column = columns.filter(function (one) { return one.name === wrong[0]; })[0];
            assert.strictEqual((await failureOf(page.SPDev.lists.changeColumn({ id: list.id, column: column, changes: { onDelete: wrong[1] } }))).kind, 'not-sent');
        }
        assert.strictEqual(page.standIn.requests.length, before);
    });

    test('adds a validation rule with the new display name, after the change of the name', async function () {
        const made = await withColumn({ type: 'Text', name: 'GroupEmail', display: 'Email' });
        await made.page.SPDev.lists.changeColumn({ id: made.id, column: made.column,
            changes: { display: 'Group Email', validation: { formula: '=LEN({GroupEmail})>0', message: 'Type an address.' } } });
        assert.deepStrictEqual([made.field().Title, made.field().ValidationFormula], ['Group Email', '=LEN([Group Email])>0']);
    });

    test('refuses a setting it does not know, a change of nothing, and options for another kind of column', async function () {
        const made = await withColumn({ type: 'Text', name: 'Code', display: 'Code' });
        for (const changes of [{}, undefined, { colour: 'blue' }, { choices: ['A'] }]) {
            assert.strictEqual((await failureOf(made.page.SPDev.lists.changeColumn({ id: made.id, column: made.column, changes: changes }))).kind, 'not-sent');
        }
    });
});

// ### Who Can Change a List ###

describe('SPDev.lists.access and setMemberLevel', function () {
    test('says that a list has the site\'s permissions, and the level that the members of the site have', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'Rules');
        assert.deepStrictEqual(plain(await page.SPDev.lists.access({ id: list.id })), {
            hasOwnPermissions: false, onlyOwnRows: false, hasMembersGroup: true, memberLevels: ['Edit'], siteMemberLevels: ['Edit']
        });
    });

    test('gives the members of the site another level on one list only', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'Rules');
        await page.SPDev.lists.setMemberLevel({ id: list.id, level: 'Read' });
        assert.deepStrictEqual(plain(await page.SPDev.lists.access({ id: list.id })), {
            hasOwnPermissions: true, onlyOwnRows: false, hasMembersGroup: true, memberLevels: ['Read'], siteMemberLevels: ['Edit']
        });
        // The owners and the visitors keep what they have on the site.
        assert.deepStrictEqual(page.standIn.listAt('/Lists/Rules').levels, { 3: [5], 4: [2], 5: [2] });
    });

    test('keeps the permissions that somebody gave a single row', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'Rules');
        page.standIn.addRow('/Lists/Rules', { Title: 'Open to everyone' });
        page.standIn.addRow('/Lists/Rules', { Title: 'For owners only' });
        page.standIn.listAt('/Lists/Rules').rows[1].levels = { 3: [5] };
        await page.SPDev.lists.setMemberLevel({ id: list.id, level: 'Read' });
        assert.deepStrictEqual(page.standIn.listAt('/Lists/Rules').rows[1].levels, { 3: [5] });
    });

    test('finishes a change that stopped after the list got its own permissions, or after the old level was taken away', async function () {
        for (const stopAt of [/roleassignments\/getbyprincipalid/, /addroleassignment/]) {
            const page = await ownerPage();
            const list = await makeList(page, 'Rules');
            page.standIn.failWhen(function (request) { return request.method !== 'GET' && stopAt.test(request.path) ? { status: 500, text: 'Made up' } : null; });
            assert.strictEqual((await failureOf(page.SPDev.lists.setMemberLevel({ id: list.id, level: 'Contribute' }))).kind, 'failed');
            page.standIn.failWhen(null);
            await page.SPDev.lists.setMemberLevel({ id: list.id, level: 'Contribute' });
            assert.deepStrictEqual(plain((await page.SPDev.lists.access({ id: list.id })).memberLevels), ['Contribute']);
        }
    });

    test('leaves out the level that SharePoint gives by itself to a group that can open one row', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'Rules');
        page.standIn.listAt('/Lists/Rules').levels = { 5: [1, 2] };
        assert.deepStrictEqual(plain((await page.SPDev.lists.access({ id: list.id })).memberLevels), ['Read']);
    });

    test('says when the site has no members group, and then changes nothing', async function () {
        const page = await ownerPage({ hasMembersGroup: false });
        const list = await makeList(page, 'Rules');
        const access = await page.SPDev.lists.access({ id: list.id });
        assert.deepStrictEqual(plain([access.hasMembersGroup, access.memberLevels]), [false, []]);
        const error = await failureOf(page.SPDev.lists.setMemberLevel({ id: list.id, level: 'Read' }));
        assert.strictEqual(error.kind, 'not-found');
        assert.strictEqual(page.standIn.listAt('/Lists/Rules').levels, null);
    });

    test('refuses a level it does not know, before anything is sent', async function () {
        const page = await ownerPage();
        const list = await makeList(page, 'Rules');
        const before = page.standIn.requests.length;
        assert.strictEqual((await failureOf(page.SPDev.lists.setMemberLevel({ id: list.id, level: 'Full Control' }))).kind, 'not-sent');
        assert.strictEqual(page.standIn.requests.length, before);
    });
});

// ### Messages ###

test('no message of the lists part has SharePoint\'s own text or an account', async function () {
    const page = await ownerPage();
    const list = await makeList(page, 'MemberEvents');
    page.standIn.failWhen(function (request) { return request.method !== 'GET' ? { status: 500, text: 'Refused for pat@example.org.' } : null; });
    const error = await failureOf(page.SPDev.lists.createColumn({ id: list.id, column: { type: 'Text', name: 'A', display: 'A' } }));
    assert.doesNotMatch(error.message, /pat@|Refused for/);
    assert.match(error.detail, /Refused for the account/);
});
