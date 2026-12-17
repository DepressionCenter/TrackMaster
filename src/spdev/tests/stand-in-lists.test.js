/*
This file is part of TrackMaster
src/spdev/tests/stand-in-lists.test.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: Checks of the part of the stand-in for SharePoint that creates and changes lists and
         columns, sets the permissions of a list, and moves a list to the recycle bin. The
         checks of the library and of the app depend on these answers, so each answer that the
         SharePoint development skill describes has a check of its own.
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
const { createStandIn, MASKS, SITE_PATH, SITE_URL } = require('./sharepoint-stand-in');

// ### Load Configuration ###

const JSON_PLAIN = 'application/json;odata=nometadata';
const JSON_VERBOSE = 'application/json;odata=verbose';
const LIST_FIELDS = '$select=Id,Title,Description,ItemCount,BaseTemplate,Hidden,EnableAttachments,EnableVersioning,' +
    'RootFolder/ServerRelativeUrl&$expand=RootFolder';
// SharePoint's sum for "use the name in the XML" and "add the column to the default view".
const KEEP_NAME = 8;
const ADD_TO_VIEW = 16;

// ### Small Functions ###

// A stand-in whose signed-in person has Full Control.
function ownerStandIn(options) {
    return createStandIn(Object.assign({ siteMask: MASKS.fullControl }, options || {}));
}

function dataOf(answer) { return JSON.parse(answer.body); }

function errorTextOf(answer) { return dataOf(answer)['odata.error'].message.value; }

function get(standIn, path) {
    return standIn.answer({ method: 'GET', url: SITE_URL + '/_api/' + path, headers: { Accept: JSON_PLAIN } });
}

// Sends a change the way the library does. A body that names a type is sent in the verbose form.
function change(standIn, method, path, body) {
    const digest = dataOf(standIn.answer({ method: 'POST', url: SITE_URL + '/_api/contextinfo', headers: { Accept: JSON_PLAIN } })).FormDigestValue;
    const headers = { Accept: JSON_PLAIN, 'X-RequestDigest': digest };
    if (method !== 'POST') { headers['X-HTTP-Method'] = method; headers['If-Match'] = '*'; }
    if (body !== undefined) { headers['Content-Type'] = body.__metadata ? JSON_VERBOSE : JSON_PLAIN; }
    return standIn.answer({ method: 'POST', url: SITE_URL + '/_api/' + path, headers: headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

function listPath(id) { return 'web/lists(guid\'' + id + '\')'; }

// Creates a list or a library, and gives back its ID.
function createList(standIn, title, template) {
    const answer = change(standIn, 'POST', 'web/lists', { __metadata: { type: 'SP.List' }, BaseTemplate: template || 100, Title: title, Description: 'Made up' });
    assert.strictEqual(answer.status, 201, answer.body);
    return dataOf(answer).Id;
}

// Creates a column from XML, and gives back the answer.
function createColumn(standIn, listId, xml, options) {
    return change(standIn, 'POST', listPath(listId) + '/fields/createfieldasxml',
        { parameters: { SchemaXml: xml, Options: options === undefined ? KEEP_NAME : options } });
}

function columnsOf(standIn, listId) { return dataOf(get(standIn, listPath(listId) + '/fields')).value; }

function columnOf(standIn, listId, internalName) {
    return columnsOf(standIn, listId).filter(function (field) { return field.InternalName === internalName; })[0];
}

function addressOf(standIn, listId) {
    return dataOf(get(standIn, listPath(listId) + '/RootFolder?$select=ServerRelativeUrl')).ServerRelativeUrl;
}

// ### Lists ###

describe('The stand-in: lists', function () {
    test('gives the lists of the site with the address of each one', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { rows: [{ Title: 'One' }, { Title: 'Two' }] });
        const lists = dataOf(get(standIn, 'web/lists?' + LIST_FIELDS + '&$top=5000')).value;
        assert.strictEqual(lists.length, 1);
        assert.deepStrictEqual(lists[0].RootFolder, { ServerRelativeUrl: SITE_PATH + '/Lists/Members' });
        assert.strictEqual(lists[0].Title, 'Members');
        assert.strictEqual(lists[0].ItemCount, 2);
        assert.strictEqual(lists[0].BaseTemplate, 100);
        assert.strictEqual(lists[0].EnableAttachments, true);
        assert.strictEqual(lists[0].Hidden, false);
    });

    test('gives a list by its address with the properties that the request names', function () {
        const standIn = createStandIn();
        standIn.addList('/Lists/Members', { rows: [{ Title: 'One' }] });
        const path = 'web/GetList(@a)?@a=' + encodeURIComponent('\'' + SITE_PATH + '/Lists/Members\'') + '&$select=';
        assert.deepStrictEqual(dataOf(get(standIn, path + 'ItemCount')), { ItemCount: 1 });
        assert.strictEqual(get(standIn, path + 'RowCount').status, 400);
    });

    test('creates a list at an address built from its first title, and a library with no /Lists/', function () {
        const standIn = ownerStandIn();
        assert.strictEqual(addressOf(standIn, createList(standIn, 'MemberEvents')), SITE_PATH + '/Lists/MemberEvents');
        assert.strictEqual(addressOf(standIn, createList(standIn, 'MemberFiles', 101)), SITE_PATH + '/MemberFiles');
    });

    test('keeps the address when the title changes, and refuses a title that another list has', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        createList(standIn, 'Visits');
        assert.strictEqual(change(standIn, 'MERGE', listPath(id), { __metadata: { type: 'SP.List' }, Title: 'Member Events' }).status, 204);
        assert.strictEqual(addressOf(standIn, id), SITE_PATH + '/Lists/MemberEvents');
        const taken = change(standIn, 'MERGE', listPath(id), { __metadata: { type: 'SP.List' }, Title: 'visits' });
        assert.strictEqual(taken.status, 500);
        assert.match(errorTextOf(taken), /already exists/);
        const second = change(standIn, 'POST', 'web/lists', { __metadata: { type: 'SP.List' }, BaseTemplate: 100, Title: 'Member Events' });
        assert.strictEqual(second.status, 500);
    });

    test('adds a number to the address when a deleted list of that address is in the recycle bin', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        assert.strictEqual(change(standIn, 'POST', listPath(id) + '/recycle()').status, 200);
        assert.strictEqual(get(standIn, listPath(id)).status, 404);
        assert.deepStrictEqual(standIn.recycledLists, ['/Lists/MemberEvents']);
        assert.strictEqual(addressOf(standIn, createList(standIn, 'MemberEvents')), SITE_PATH + '/Lists/MemberEvents1');
        // After a person deleted the list from both recycle bins, the address is free again.
        standIn.emptyRecycleBinOfLists();
        change(standIn, 'POST', 'web/lists(guid\'' + standIn.listAt('/Lists/MemberEvents1').id + '\')/recycle()');
        assert.strictEqual(addressOf(standIn, createList(standIn, 'MemberEvents')), SITE_PATH + '/Lists/MemberEvents');
    });

    test('turning attached files off, versions, comments, and the own rows setting are kept', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        const settings = { __metadata: { type: 'SP.List' }, EnableAttachments: false, EnableVersioning: true, MajorVersionLimit: 50, DisableCommenting: true, WriteSecurity: 2 };
        assert.strictEqual(change(standIn, 'MERGE', listPath(id), settings).status, 204);
        const list = dataOf(get(standIn, listPath(id) + '?$select=EnableAttachments,EnableVersioning,MajorVersionLimit,DisableCommenting,WriteSecurity'));
        assert.deepStrictEqual(list, { EnableAttachments: false, EnableVersioning: true, MajorVersionLimit: 50, DisableCommenting: true, WriteSecurity: 2 });
    });

    test('a stand-in can be told that SharePoint does not know the setting for comments, or ignores it', function () {
        const unknown = ownerStandIn({ comments: 'unknown' });
        const id = createList(unknown, 'MemberEvents');
        assert.strictEqual(get(unknown, listPath(id) + '?$select=DisableCommenting').status, 400);
        assert.strictEqual(change(unknown, 'MERGE', listPath(id), { __metadata: { type: 'SP.List' }, DisableCommenting: true }).status, 400);
        const ignored = ownerStandIn({ comments: 'ignored' });
        const other = createList(ignored, 'MemberEvents');
        assert.strictEqual(change(ignored, 'MERGE', listPath(other), { __metadata: { type: 'SP.List' }, DisableCommenting: true }).status, 204);
        assert.strictEqual(dataOf(get(ignored, listPath(other) + '?$select=DisableCommenting')).DisableCommenting, false);
    });

    test('refuses an unknown property, an unknown list, and a person who may not manage lists', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        assert.strictEqual(get(standIn, listPath(id) + '?$select=Colour').status, 400);
        assert.strictEqual(change(standIn, 'MERGE', listPath(id), { __metadata: { type: 'SP.List' }, Colour: 'blue' }).status, 400);
        assert.strictEqual(get(standIn, listPath('99999999-0000-4000-8000-000000000000')).status, 404);
        const member = createStandIn();
        assert.strictEqual(change(member, 'POST', 'web/lists', { __metadata: { type: 'SP.List' }, BaseTemplate: 100, Title: 'MemberEvents' }).status, 403);
        member.addList('/Lists/Members');
        assert.strictEqual(change(member, 'POST', listPath(member.listAt('/Lists/Members').id) + '/recycle()').status, 403);
    });
});

// ### Columns ###

describe('The stand-in: columns', function () {
    test('every list has SharePoint\'s own columns, also ones with encoded characters in their names', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        const own = columnOf(standIn, id, 'Created_x0020_Date');
        assert.strictEqual(own.FromBaseType, true);
        assert.match(own.SchemaXml, /SourceID="http:\/\/schemas\.microsoft\.com\/sharepoint\/v3"/);
        assert.strictEqual(columnOf(standIn, id, 'Title').Required, true);
        ['ID', 'Created', 'Modified', 'Author', 'Editor', 'Attachments'].forEach(function (name) {
            assert.ok(columnOf(standIn, id, name), name);
        });
        // A library gets columns that SharePoint's media service adds, and they name the list as their source.
        const library = createList(standIn, 'MemberFiles', 101);
        assert.doesNotMatch(columnOf(standIn, library, 'MediaServiceMetadata').SchemaXml, /schemas\.microsoft\.com/);
    });

    test('takes the internal name from the XML with option 8, and from the display name without it', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        const xml = '<Field Type="Text" Name="FollowUpNote" StaticName="FollowUpNote" DisplayName="Follow Up Note" />';
        assert.strictEqual(dataOf(createColumn(standIn, id, xml, KEEP_NAME)).InternalName, 'FollowUpNote');
        const other = createList(standIn, 'Visits');
        assert.strictEqual(dataOf(createColumn(standIn, other, xml, 0)).InternalName, 'Follow_x0020_Up_x0020_Note');
    });

    test('keeps the settings in the XML of each kind of column', function () {
        const standIn = ownerStandIn();
        const target = createList(standIn, 'People');
        const id = createList(standIn, 'MemberEvents');
        function made(xml) {
            const answer = createColumn(standIn, id, xml);
            assert.strictEqual(answer.status, 200, answer.body);
            return columnOf(standIn, id, dataOf(answer).InternalName);
        }
        const text = made('<Field Type="Text" Name="Code" DisplayName="Code" Required="TRUE" Indexed="TRUE" EnforceUniqueValues="TRUE" MaxLength="12" Description="A &amp; B"><Default>NA</Default></Field>');
        assert.deepStrictEqual([text.TypeAsString, text.Required, text.Indexed, text.EnforceUniqueValues, text.MaxLength, text.Description, text.DefaultValue],
            ['Text', true, true, true, 12, 'A & B', 'NA']);
        const choice = made('<Field Type="Choice" Name="Status" DisplayName="Status"><CHOICES><CHOICE>New</CHOICE><CHOICE>Q&amp;A</CHOICE></CHOICES><Default>New</Default></Field>');
        assert.deepStrictEqual(choice.Choices, ['New', 'Q&A']);
        const number = made('<Field Type="Number" Name="Count" DisplayName="Count" Min="1" />');
        assert.deepStrictEqual([number.MinimumValue, number.MaximumValue > 1e300], [1, true]);
        const lookup = made('<Field Type="Lookup" Name="Person" DisplayName="Person" List="{' + target + '}" ShowField="Title" />');
        assert.strictEqual(lookup.LookupList, '{' + target + '}');
        assert.strictEqual(made('<Field Type="LookupMulti" Name="People" DisplayName="People" List="{' + target + '}" Mult="TRUE" />').TypeAsString, 'LookupMulti');
        assert.strictEqual(made('<Field Type="DateTime" Name="Start" DisplayName="Start"><DefaultFormula>=NOW()</DefaultFormula></Field>').DefaultFormula, '=NOW()');
        assert.strictEqual(made('<Field Type="URL" Name="Page" DisplayName="Page" Format="Hyperlink"/>').TypeAsString, 'URL');
    });

    test('refuses XML that is not well formed, a lookup of a list that is not there, and a display name that is taken', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        ['<Field Type="Text" Name="A" DisplayName="A">', '<Field Type="Text" Name="A" DisplayName="A & B" />', '<Field Type="Text" Name=A />',
            '<Field Type="Text" Name="A" DisplayName="A"><Default>1</Field></Default>', 'Field'].forEach(function (xml) {
            assert.strictEqual(createColumn(standIn, id, xml).status, 500, xml);
        });
        assert.strictEqual(createColumn(standIn, id, '<Field Type="Lookup" Name="P" DisplayName="P" List="{99999999-0000-4000-8000-000000000000}" />').status, 500);
        assert.strictEqual(createColumn(standIn, id, '<Field Type="Text" Name="A" DisplayName="Note" />').status, 200);
        const taken = createColumn(standIn, id, '<Field Type="Text" Name="B" DisplayName="Note" />');
        assert.match(errorTextOf(taken), /duplicate field name/);
    });

    test('creates a calculated column from a formula with display names, and refuses a name that is not there', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        createColumn(standIn, id, '<Field Type="DateTime" Name="StartDate" DisplayName="Start Date" />');
        function calculated(name, formula) {
            return change(standIn, 'POST', listPath(id) + '/fields',
                { __metadata: { type: 'SP.FieldCalculated' }, FieldTypeKind: 17, Title: name, Formula: formula, OutputType: 2 });
        }
        const made = calculated('YearText', '=TEXT([Start Date],"0000")');
        assert.strictEqual(made.status, 201, made.body);
        assert.deepStrictEqual([dataOf(made).InternalName, dataOf(made).TypeAsString], ['YearText', 'Calculated']);
        assert.strictEqual(calculated('Wrong', '=TEXT([StartDate],"0000")').status, 500);
    });

    test('a stand-in can be told to refuse a calculated column that is not written as XML', function () {
        const standIn = ownerStandIn({ calculatedFromXmlOnly: true });
        const id = createList(standIn, 'MemberEvents');
        assert.strictEqual(change(standIn, 'POST', listPath(id) + '/fields',
            { __metadata: { type: 'SP.FieldCalculated' }, FieldTypeKind: 17, Title: 'A', Formula: '=[Title]', OutputType: 2 }).status, 500);
        const xml = '<Field Type="Calculated" Name="A" DisplayName="A" ResultType="Text"><Formula>=Title</Formula><FieldRefs><FieldRef Name="Title"/></FieldRefs></Field>';
        assert.strictEqual(createColumn(standIn, id, xml).status, 200);
        assert.strictEqual(createColumn(standIn, id, xml.replace('Name="A"', 'Name="B"').replace('DisplayName="A"', 'DisplayName="B"').replace('FieldRef Name="Title"', 'FieldRef Name="Nope"')).status, 500);
    });

    test('changes a column, and keeps its internal name', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        const made = dataOf(createColumn(standIn, id, '<Field Type="Choice" Name="Status" DisplayName="Status"><CHOICES><CHOICE>New</CHOICE></CHOICES></Field>'));
        const path = listPath(id) + '/fields(guid\'' + made.Id + '\')';
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, Title: 'State', Required: true, Description: 'Why' }).status, 204);
        const options = { __metadata: { type: 'Collection(Edm.String)' }, results: ['New', 'Done'] };
        // The options belong to the column's own type, and SP.Field does not have them.
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, Choices: options }).status, 400);
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.FieldChoice' }, Choices: options }).status, 204);
        const field = columnOf(standIn, id, 'Status');
        assert.deepStrictEqual([field.Title, field.Required, field.Description, field.Choices], ['State', true, 'Why', ['New', 'Done']]);
    });

    test('refuses unique values without an index or on rows that repeat, and a validation rule with an unknown name', function () {
        const standIn = ownerStandIn();
        const list = standIn.addList('/Lists/Members', { columns: ['Title', 'Code'], rows: [{ Title: 'a', Code: '1' }, { Title: 'b', Code: '1' }] });
        const code = columnOf(standIn, list.id, 'Code');
        const path = listPath(list.id) + '/fields(guid\'' + code.Id + '\')';
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, EnforceUniqueValues: true }).status, 500);
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, Indexed: true, EnforceUniqueValues: true }).status, 500);
        list.rows[1].values.Code = '2';
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, Indexed: true, EnforceUniqueValues: true }).status, 204);
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, ValidationFormula: '=[Kode]<>""' }).status, 500);
        assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.Field' }, ValidationFormula: '=[Code]<>""', ValidationMessage: 'Type a code.' }).status, 204);
    });

    test('a column that was created can be read and saved on a row, and an empty one gets its default', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        createColumn(standIn, id, '<Field Type="Boolean" Name="Active" DisplayName="Active"><Default>1</Default></Field>');
        createColumn(standIn, id, '<Field Type="MultiChoice" Name="Days" DisplayName="Days"><CHOICES><CHOICE>3</CHOICE><CHOICE>1</CHOICE></CHOICES></Field>');
        const added = change(standIn, 'POST', 'web/GetList(@a)/items?@a=' + encodeURIComponent('\'' + SITE_PATH + '/Lists/MemberEvents\''), { Title: 'A', Days: ['3', '1'] });
        assert.strictEqual(added.status, 201, added.body);
        assert.deepStrictEqual([dataOf(added).Active, dataOf(added).Days], [true, ['3', '1']]);
    });

    test('gives a new row the current date and time when the default value of a date column is [today]', function () {
        const standIn = ownerStandIn();
        createColumn(standIn, createList(standIn, 'MemberEvents'), '<Field Type="DateTime" Name="Visited" DisplayName="Visited"><Default>[today]</Default></Field>');
        const added = change(standIn, 'POST', 'web/GetList(@a)/items?@a=' + encodeURIComponent('\'' + SITE_PATH + '/Lists/MemberEvents\''), { Title: 'A' });
        assert.ok(Math.abs(Date.now() - new Date(dataOf(added).Visited).getTime()) < 60000);
    });

    test('writes a digit at the start of a display name as a code in the internal name', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        const made = dataOf(createColumn(standIn, id, '<Field Type="Text" DisplayName="2026 Goal" />', 0));
        assert.strictEqual(made.InternalName, '_x0032_026_x0020_Goal');
    });

    test('refuses a setting that the kind of column does not have, so that a misspelled one is seen', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        assert.strictEqual(createColumn(standIn, id, '<Field Type="Text" Name="A" DisplayName="A" RichText="TRUE" />').status, 500);
        assert.strictEqual(createColumn(standIn, id, '<Field Type="Note" Name="A" DisplayName="A" RichTextt="TRUE" />').status, 500);
        assert.strictEqual(createColumn(standIn, id, '<Field Type="Note" Name="A" DisplayName="A" RichText="TRUE" />').status, 200);
    });

    test('adds a new column to the default view with option 16 only', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'MemberEvents');
        createColumn(standIn, id, '<Field Type="Text" Name="A" DisplayName="A" />', KEEP_NAME + ADD_TO_VIEW);
        createColumn(standIn, id, '<Field Type="Text" Name="B" DisplayName="B" />', KEEP_NAME);
        assert.deepStrictEqual(standIn.listAt('/Lists/MemberEvents').view, ['LinkTitle', 'A']);
    });

    test('a delete rule needs an index and a lookup with one value, and has SharePoint\'s own numbers', function () {
        const standIn = ownerStandIn();
        const target = createList(standIn, 'Tags');
        const id = createList(standIn, 'TagLinks');
        const lookupXml = function (type, name, more) { return '<Field Type="' + type + '" Name="' + name + '" DisplayName="' + name + '" List="{' + target + '}" ' + more + ' />'; };
        assert.strictEqual(createColumn(standIn, id, lookupXml('Lookup', 'A', 'RelationshipDeleteBehavior="Restrict"')).status, 500);
        assert.strictEqual(createColumn(standIn, id, lookupXml('LookupMulti', 'B', 'Mult="TRUE" RelationshipDeleteBehavior="Restrict"')).status, 500);
        const made = ['None', 'Cascade', 'Restrict'].map(function (rule) {
            return dataOf(createColumn(standIn, id, lookupXml('Lookup', rule, 'Indexed="TRUE" RelationshipDeleteBehavior="' + rule + '"')));
        });
        assert.deepStrictEqual(made.map(function (field) { return field.RelationshipDeleteBehavior; }), [0, 1, 2]);
        const changeRule = function (field, type, values) {
            return change(standIn, 'MERGE', listPath(id) + '/fields(guid\'' + field.Id + '\')', Object.assign({ __metadata: { type: type } }, values)).status;
        };
        assert.strictEqual(changeRule(made[0], 'SP.Field', { RelationshipDeleteBehavior: 2 }), 400);
        assert.strictEqual(changeRule(made[0], 'SP.FieldLookup', { RelationshipDeleteBehavior: 2 }), 204);
        assert.strictEqual(changeRule(made[0], 'SP.FieldLookup', { Indexed: false }), 500);
    });

    test('neither of two lists can go to the recycle bin while a lookup between them has a delete rule', function () {
        ['Restrict', 'Cascade'].forEach(function (rule) {
            const standIn = ownerStandIn();
            const target = createList(standIn, 'Tags');
            const id = createList(standIn, 'TagLinks');
            const column = dataOf(createColumn(standIn, id, '<Field Type="Lookup" Name="Tag" DisplayName="Tag" List="{' + target + '}" Indexed="TRUE" RelationshipDeleteBehavior="' + rule + '" />'));
            [target, id].forEach(function (list) {
                const answer = change(standIn, 'POST', listPath(list) + '/recycle()');
                assert.strictEqual(answer.status, 500);
                assert.match(JSON.stringify(answer), /This list cannot be deleted because one or more lists are related to it\./);
            });
            const path = listPath(id) + '/fields(guid\'' + column.Id + '\')';
            assert.strictEqual(change(standIn, 'MERGE', path, { __metadata: { type: 'SP.FieldLookup' }, RelationshipDeleteBehavior: 0 }).status, 204);
            assert.strictEqual(change(standIn, 'POST', listPath(id) + '/recycle()').status, 200);
            assert.strictEqual(change(standIn, 'POST', listPath(target) + '/recycle()').status, 200);
        });
    });
});

// ### Permissions ###

describe('The stand-in: the permissions of a list', function () {
    // The permission levels that the members group has on a list, by name.
    function memberLevels(standIn, path) {
        const members = dataOf(get(standIn, 'web/AssociatedMemberGroup?$select=Id')).Id;
        const rows = dataOf(get(standIn, path + '/roleassignments?$expand=RoleDefinitionBindings&$top=5000')).value;
        const own = rows.filter(function (row) { return row.PrincipalId === members; })[0];
        return own ? own.RoleDefinitionBindings.map(function (level) { return level.Name; }) : [];
    }

    test('a list has the site\'s permissions until it gets its own, and then keeps a copy of them', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'Rules');
        assert.deepStrictEqual(memberLevels(standIn, 'web'), ['Edit']);
        assert.strictEqual(dataOf(get(standIn, listPath(id) + '?$select=HasUniqueRoleAssignments')).HasUniqueRoleAssignments, false);
        assert.strictEqual(change(standIn, 'POST', listPath(id) + '/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=true)').status, 200);
        assert.strictEqual(dataOf(get(standIn, listPath(id) + '?$select=HasUniqueRoleAssignments')).HasUniqueRoleAssignments, true);
        assert.deepStrictEqual(memberLevels(standIn, listPath(id)), ['Edit']);
    });

    test('takes a level away and gives another one', function () {
        const standIn = ownerStandIn();
        const id = createList(standIn, 'Rules');
        const members = dataOf(get(standIn, 'web/AssociatedMemberGroup?$select=Id')).Id;
        const read = dataOf(get(standIn, 'web/roledefinitions/getbytype(2)?$select=Id')).Id;
        change(standIn, 'POST', listPath(id) + '/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=true)');
        assert.strictEqual(change(standIn, 'DELETE', listPath(id) + '/roleassignments/getbyprincipalid(' + members + ')').status, 200);
        assert.deepStrictEqual(memberLevels(standIn, listPath(id)), []);
        assert.strictEqual(change(standIn, 'DELETE', listPath(id) + '/roleassignments/getbyprincipalid(' + members + ')').status, 404);
        assert.strictEqual(change(standIn, 'POST', listPath(id) + '/roleassignments/addroleassignment(principalid=' + members + ',roledefid=' + read + ')').status, 200);
        assert.deepStrictEqual(memberLevels(standIn, listPath(id)), ['Read']);
        // The site's own levels stay as they were.
        assert.deepStrictEqual(memberLevels(standIn, 'web'), ['Edit']);
    });

    test('a person who may manage lists and not permissions is refused', function () {
        const standIn = createStandIn({ siteMask: MASKS.listManager });
        const id = createList(standIn, 'Rules');
        assert.strictEqual(change(standIn, 'POST', listPath(id) + '/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=true)').status, 403);
    });

    test('a site can have no members group', function () {
        assert.strictEqual(get(ownerStandIn({ hasMembersGroup: false }), 'web/AssociatedMemberGroup?$select=Id').status, 404);
    });
});

// ### Failures on Purpose ###

describe('The stand-in: one request that fails on purpose', function () {
    test('failWhen refuses the requests that a check names, and the others are answered', function () {
        const standIn = ownerStandIn();
        standIn.failWhen(function (request) {
            return request.method === 'POST' && /\/fields\/createfieldasxml$/i.test(request.path) && JSON.parse(request.body).parameters.SchemaXml.indexOf('Name="Bad"') !== -1 ?
                { status: 500, text: 'Made-up refusal for pat@example.org.' } : null;
        });
        const id = createList(standIn, 'MemberEvents');
        assert.strictEqual(createColumn(standIn, id, '<Field Type="Text" Name="Good" DisplayName="Good" />').status, 200);
        const refused = createColumn(standIn, id, '<Field Type="Text" Name="Bad" DisplayName="Bad" />');
        assert.strictEqual(refused.status, 500);
        assert.match(errorTextOf(refused), /Made-up refusal/);
    });
});
