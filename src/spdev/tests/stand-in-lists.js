/*
This file is part of TrackMaster
src/spdev/tests/stand-in-lists.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: The part of the stand-in for SharePoint that creates and changes lists and columns,
         sets the permissions of a list, and moves a list to the recycle bin. It answers the way
         the SharePoint development skill says SharePoint does, for made-up lists in memory.
Notes: See README file for documentation and full license information.
       sharepoint-stand-in.js uses this file. A check uses sharepoint-stand-in.js, and never
       this file alone. The file holds no check, so its name does not end in .test.js.
       Where SharePoint's real answer has not been seen yet, a comment says so, and an option of
       the stand-in gives the other answer.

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

// ### Load Configuration ###

const LIST_TEMPLATE = 100;
const LIBRARY_TEMPLATE = 101;
// The two parts of Options that the stand-in knows: use the name in the XML, and add the column
// to the default view.
const OPTION_KEEP_NAME = 8;
const OPTION_ADD_TO_VIEW = 16;
// SharePoint's number for each type of column, its type name in REST, and the types it can make.
const FIELD_KINDS = {
    Text: 2, Note: 3, DateTime: 4, Choice: 6, Lookup: 7, LookupMulti: 7, Boolean: 8, Number: 9,
    Currency: 10, URL: 11, MultiChoice: 15, Calculated: 17, User: 20
};
const FIELD_TYPE_NAMES = {
    Text: 'SP.FieldText', Note: 'SP.FieldMultiLineText', DateTime: 'SP.FieldDateTime', Choice: 'SP.FieldChoice',
    Lookup: 'SP.FieldLookup', LookupMulti: 'SP.FieldLookup', Boolean: 'SP.Field', Number: 'SP.FieldNumber',
    Currency: 'SP.FieldCurrency', URL: 'SP.FieldUrl', MultiChoice: 'SP.FieldMultiChoice', Calculated: 'SP.FieldCalculated',
    User: 'SP.FieldUser'
};
// The attributes that the XML of every column can have, and the ones that each type can have too.
const COMMON_ATTRIBUTES = ['Type', 'Name', 'StaticName', 'DisplayName', 'Required', 'Description', 'Indexed', 'EnforceUniqueValues'];
const TYPE_ATTRIBUTES = {
    Text: ['MaxLength'], Note: ['NumLines', 'RichText', 'RichTextMode', 'IsolateStyles'], Choice: ['Format', 'FillInChoice'],
    MultiChoice: ['FillInChoice'], Number: ['Decimals', 'Min', 'Max'], Currency: ['LCID', 'Decimals', 'Min', 'Max'],
    DateTime: ['Format', 'FriendlyDisplayFormat'], Boolean: [], URL: ['Format'], User: ['List', 'ShowField', 'UserSelectionMode', 'UserSelectionScope'],
    Lookup: ['List', 'ShowField', 'RelationshipDeleteBehavior'], LookupMulti: ['List', 'ShowField', 'Mult'],
    Calculated: ['ResultType', 'ReadOnly', 'Format', 'LCID', 'Decimals']
};
// The properties that a new calculated column can have, besides its type, its name, and its formula.
const CALCULATED_PROPERTIES = ['OutputType', 'DateFormat'];
// The limits that a number column has when nobody gave it one.
const NO_MINIMUM = -1.7976931348623157e+308;
const NO_MAXIMUM = 1.7976931348623157e+308;
// SharePoint writes this as the source of its own columns, and the ID of the list for a column
// that was added to the list.
const OWN_SOURCE = 'http://schemas.microsoft.com/sharepoint/v3';
// Columns that every list has, besides Title: internal name, display name, type, and hidden.
const OWN_COLUMNS = [
    ['ID', 'ID', 'Counter', false], ['ContentType', 'Content Type', 'Computed', false], ['Modified', 'Modified', 'DateTime', false],
    ['Created', 'Created', 'DateTime', false], ['Author', 'Created By', 'User', false], ['Editor', 'Modified By', 'User', false],
    ['_UIVersionString', 'Version', 'Text', false], ['Attachments', 'Attachments', 'Attachments', false], ['Edit', 'Edit', 'Computed', false],
    ['LinkTitleNoMenu', 'Title', 'Computed', false], ['LinkTitle', 'Title', 'Computed', false], ['DocIcon', 'Type', 'Computed', false],
    ['ItemChildCount', 'Item Child Count', 'Lookup', false], ['FolderChildCount', 'Folder Child Count', 'Lookup', false],
    ['AppAuthor', 'App Created By', 'Lookup', false], ['AppEditor', 'App Modified By', 'Lookup', false],
    ['Last_x0020_Modified', 'Modified', 'Lookup', true], ['Created_x0020_Date', 'Created', 'Lookup', true],
    ['File_x0020_Type', 'File Type', 'Text', true], ['owshiddenversion', 'owshiddenversion', 'Integer', true]
];
// Columns that SharePoint's media service adds to a library after the library exists.
const MEDIA_COLUMNS = [['MediaServiceMetadata', 'MediaServiceMetadata', 'Note', true], ['MediaServiceAutoTags', 'Tags', 'Text', false]];
// The permission levels of the site: their IDs, names, and SharePoint's numbers for their kind.
const LEVELS = [
    { Id: 1073741829, Name: 'Full Control', RoleTypeKind: 5 }, { Id: 1073741830, Name: 'Edit', RoleTypeKind: 6 },
    { Id: 1073741827, Name: 'Contribute', RoleTypeKind: 3 }, { Id: 1073741826, Name: 'Read', RoleTypeKind: 2 },
    { Id: 1073741825, Name: 'Limited Access', RoleTypeKind: 1 }
];
// The IDs of the three groups of a site, and the kind of level each one has on it.
const OWNERS_GROUP = 3;
const MEMBERS_GROUP = 5;
const VISITORS_GROUP = 4;
const ACCESS_DENIED = 'Access denied. You do not have permission to perform this action or access this resource.';

// ### Small Functions ###

// Returns a display name as SharePoint writes it into an internal name, such as
// Follow_x0020_Up for "Follow Up", at most 32 characters long. A digit at the start becomes a code too.
function encodedName(text) {
    return text.replace(/^[0-9]|[^A-Za-z0-9_]/g, function (character) {
        return '_x' + character.charCodeAt(0).toString(16).padStart(4, '0') + '_';
    }).slice(0, 32);
}

// Writes a value for an attribute of the XML of a column.
function attributeText(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Reads the five codes that XML has for a character. Returns null for an & that starts no code.
function plainText(text) {
    if (/&(?!(?:amp|lt|gt|quot|apos);)/.test(text) || text.indexOf('<') !== -1) { return null; }
    return text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&amp;/g, '&');
}

// Reads XML with elements, attributes between double quotes, and text. Returns the first
// element as { name, attributes, children, text }, or null when the XML is not well formed.
function readXml(xml) {
    let at = 0;
    function element() {
        const open = /^<([A-Za-z]+)((?:\s+[A-Za-z]+="[^"<]*")*)\s*(\/?)>/.exec(xml.slice(at));
        if (!open) { return null; }
        at += open[0].length;
        const made = { name: open[1], attributes: {}, children: [], text: '' };
        const pattern = /([A-Za-z]+)="([^"]*)"/g;
        let pair = pattern.exec(open[2]);
        while (pair) {
            const value = plainText(pair[2]);
            if (value === null || Object.prototype.hasOwnProperty.call(made.attributes, pair[1])) { return null; }
            made.attributes[pair[1]] = value;
            pair = pattern.exec(open[2]);
        }
        if (open[3]) { return made; }
        while (at < xml.length) {
            if (xml.slice(at, at + 2) === '</') {
                const close = '</' + made.name + '>';
                if (xml.slice(at, at + close.length) !== close) { return null; }
                at += close.length;
                return made;
            }
            if (xml.charAt(at) === '<') {
                const child = element();
                if (!child) { return null; }
                made.children.push(child);
            } else {
                const end = xml.indexOf('<', at);
                const text = end === -1 ? null : plainText(xml.slice(at, end));
                if (text === null) { return null; }
                made.text += text;
                at = end;
            }
        }
        return null;
    }
    const first = element();
    return first && at === xml.length ? first : null;
}

// Returns the first child element with a name, or null.
function childOf(element, name) {
    return element.children.filter(function (child) { return child.name === name; })[0] || null;
}

// SharePoint's numbers for what happens to a row when the row that it points to is deleted, as
// RelationshipDeleteBehaviorType has them on Microsoft Learn.
const DELETE_RULES = { None: 0, Cascade: 1, Restrict: 2 };
const DELETE_RULE_REFUSED = 'The column needs an index, and one value only, before it can have a delete rule.';

// Returns the names in square brackets in a formula, such as ['Start Date'].
function namesIn(formula) {
    return (String(formula).match(/\[[^\]]*\]/g) || []).map(function (name) { return name.slice(1, -1); });
}

// The value that a new row gets from the default of a column.
function defaultValueOf(field) {
    if (field.DefaultValue === null || field.DefaultValue === undefined || field.DefaultValue === '') { return undefined; }
    if (field.TypeAsString === 'Boolean') { return field.DefaultValue === '1'; }
    if (field.TypeAsString === 'DateTime' && field.DefaultValue.toLowerCase() === '[today]') { return new Date().toISOString(); }
    if (field.TypeAsString === 'Number' || field.TypeAsString === 'Currency') { return Number(field.DefaultValue); }
    return field.DefaultValue;
}

/**
 * Creates the part of the stand-in that answers for lists, columns, and the permissions of a list.
 * @param {Object} tools What sharepoint-stand-in.js gives: jsonAnswer, collectionAnswer,
 *     errorAnswer, headerOf, unquoted, hasPermission, settings, and state.
 * @returns {{answer: Function, nextListNumber: Function, prepareList: Function, addField: Function, defaultsFor: Function, shownList: Function}}
 *     answer, which answers one request or gives null for an address it does not know;
 *     nextListNumber, which numbers the lists of a site; prepareList, which gives a made-up list
 *     its settings and SharePoint's own columns; addField, which adds a column as a person does in
 *     SharePoint; defaultsFor, which gives the values that a new row gets from the defaults of the
 *     columns; and shownList, which writes a list with the properties that a query names.
 */
function createListAnswers(tools) {
    const { jsonAnswer, collectionAnswer, errorAnswer, headerOf, settings, state } = tools;

    // ### Answers ###

    function refused() { return errorAnswer(403, '-2147024891, System.UnauthorizedAccessException', ACCESS_DENIED); }
    function failed(text) { return errorAnswer(500, '-2130575342, Microsoft.SharePoint.SPException', text); }
    function notFound(text) { return errorAnswer(404, '-2147024893, Microsoft.SharePoint.SPException', text); }
    function notAllowed() { return errorAnswer(405, '-1, System.NotSupportedException', 'The method is not allowed.'); }
    function unknownProperty(name, type) {
        return errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException',
            'The property \'' + name + '\' does not exist on type \'' + type + '\'. Make sure to only use property names that are defined by the type.');
    }

    // Reads the body of a change. Returns the values without the type, and the type, or an
    // answer that refuses the body.
    function bodyOf(request, needsType) {
        let body = null;
        try { body = JSON.parse(request.body || ''); } catch (notJson) { body = null; }
        const isVerbose = /^application\/json;\s*odata=verbose/i.test(headerOf(request.headers, 'Content-Type'));
        if (!body || typeof body !== 'object') {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'The body is not valid JSON.') };
        }
        const type = body.__metadata ? body.__metadata.type : '';
        if (needsType && (!isVerbose || !type)) {
            return { refused: errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'An entry without a type name was found.') };
        }
        const values = {};
        Object.keys(body).forEach(function (name) { if (name !== '__metadata') { values[name] = body[name]; } });
        return { values: values, type: type };
    }

    // ### Lists ###

    // For each made-up site, the levels of its groups and how many lists it has had.
    const siteFacts = new Map();

    // Gives what the stand-in knows about a site. A new site gets its three groups.
    function factsOf(site) {
        if (!siteFacts.has(site)) {
            const levels = {};
            levels[OWNERS_GROUP] = [5];
            levels[MEMBERS_GROUP] = [6];
            levels[VISITORS_GROUP] = [2];
            siteFacts.set(site, { levels: levels, listCount: 0 });
        }
        return siteFacts.get(site);
    }

    // Gives the number of the next list of a site. A deleted list keeps its number, so a new
    // list never gets the ID of an earlier one.
    function nextListNumber(site) {
        factsOf(site).listCount += 1;
        return factsOf(site).listCount;
    }

    function ownColumn(list, values, source) {
        const isOwn = source === OWN_SOURCE;
        return newField(list, {
            InternalName: values[0], Title: values[1], TypeAsString: values[2], Hidden: values[3], FromBaseType: isOwn, CanBeDeleted: false,
            SchemaXml: '<Field ID="{made-up}" Name="' + values[0] + '" SourceID="' + source + '" />'
        });
    }

    // Builds a column with every property that a check can read. given has the ones that differ.
    function newField(list, given) {
        list.fieldCount += 1;
        const field = Object.assign({
            Id: '10000000-0000-4000-8000-' + String(list.fieldCount).padStart(12, '0'),
            CanBeDeleted: true, DefaultFormula: null, DefaultValue: null, Description: '', EnforceUniqueValues: false, FieldTypeKind: 0,
            FromBaseType: false, Hidden: false, Indexed: false, ReadOnlyField: false, Required: false, ValidationFormula: null, ValidationMessage: null
        }, given);
        field.StaticName = field.InternalName;
        field.FieldTypeKind = FIELD_KINDS[field.TypeAsString] || 12;
        if (field.TypeAsString === 'Text' && field.MaxLength === undefined) { field.MaxLength = 255; }
        if (!field.SchemaXml) {
            field.SchemaXml = '<Field ID="{made-up}" Name="' + attributeText(field.InternalName) + '" SourceID="{' + list.id + '}" />';
        }
        list.fields.push(field);
        return field;
    }

    // Gives a made-up list its settings, SharePoint's own columns, and its first columns, which
    // are lines of text unless given as { name, type } and more properties.
    function prepareList(list, given) {
        list.description = given.description || '';
        list.template = given.template || LIST_TEMPLATE;
        list.hidden = given.hidden === true;
        list.attachments = list.template === LIST_TEMPLATE && given.attachments !== false;
        list.versions = given.versions !== false;
        list.versionLimit = 50;
        list.commentsOff = false;
        list.writeSecurity = 1;
        list.levels = null;
        list.fields = [];
        list.fieldCount = 0;
        list.view = list.template === LIBRARY_TEMPLATE ? ['LinkFilename'] : ['LinkTitle'];
        newField(list, {
            InternalName: 'Title', Title: 'Title', TypeAsString: 'Text', FromBaseType: true, CanBeDeleted: false,
            Required: list.template === LIST_TEMPLATE, SchemaXml: '<Field ID="{made-up}" Name="Title" SourceID="' + OWN_SOURCE + '" />'
        });
        OWN_COLUMNS.forEach(function (values) { ownColumn(list, values, OWN_SOURCE); });
        if (list.template === LIBRARY_TEMPLATE) {
            MEDIA_COLUMNS.forEach(function (values) { ownColumn(list, values, '{' + list.id + '}'); });
        }
        list.columns.forEach(function (name) {
            if (!list.fields.some(function (field) { return field.InternalName === name; })) {
                newField(list, { InternalName: name, Title: name, TypeAsString: 'Text' });
            }
        });
        return list;
    }

    function rootAddress(site, list) { return site.path + list.address; }

    // The value of one property of a list, or undefined for a property that a list does not have.
    function listProperty(site, list, name) {
        const values = {
            Id: list.id, Title: list.title, Description: list.description, ItemCount: list.rows.length, BaseTemplate: list.template,
            Hidden: list.hidden, EnableAttachments: list.attachments, EnableVersioning: list.versions, MajorVersionLimit: list.versionLimit,
            WriteSecurity: list.writeSecurity, HasUniqueRoleAssignments: list.levels !== null, ListItemEntityTypeFullName: list.rowType,
            'RootFolder/ServerRelativeUrl': rootAddress(site, list)
        };
        // Whether SharePoint's REST service has this property has not been seen on a real site.
        if (settings.comments !== 'unknown') { values.DisableCommenting = list.commentsOff; }
        return values[name];
    }

    // Writes a list with the properties that $select names. Returns an answer that refuses the
    // request when one of them is not a property of a list.
    function shownList(site, list, query) {
        const names = query.$select ? query.$select.split(',') :
            ['Id', 'Title', 'Description', 'ItemCount', 'BaseTemplate', 'Hidden', 'EnableAttachments', 'EnableVersioning', 'MajorVersionLimit', 'ListItemEntityTypeFullName'];
        const shown = {};
        for (let i = 0; i < names.length; i++) {
            const value = listProperty(site, list, names[i]);
            if (value === undefined) { return { refused: unknownProperty(names[i], 'SP.List') }; }
            const slash = names[i].indexOf('/');
            if (slash === -1) { shown[names[i]] = value; continue; }
            // SharePoint gives a property of the folder only when $expand names the folder too.
            if ((query.$expand || '').split(',').indexOf(names[i].slice(0, slash)) === -1) { return { refused: unknownProperty(names[i], 'SP.List') }; }
            shown[names[i].slice(0, slash)] = {};
            shown[names[i].slice(0, slash)][names[i].slice(slash + 1)] = value;
        }
        return { shown: shown };
    }

    function listsOf(site) { return Object.keys(site.lists).map(function (address) { return site.lists[address]; }); }

    function listWithTitle(site, title) {
        return listsOf(site).filter(function (list) { return list.title.toLowerCase() === String(title).toLowerCase(); })[0] || null;
    }

    // True when a list, or a deleted list that is still in a recycle bin, has the address.
    function addressIsTaken(site, address) {
        const lower = address.toLowerCase();
        return Object.keys(site.lists).concat(state.recycledLists).some(function (taken) { return taken.toLowerCase() === lower; });
    }

    function createList(site, request) {
        if (!tools.hasPermission(site, null, 'ManageLists')) { return refused(); }
        const body = bodyOf(request, true);
        if (body.refused) { return body.refused; }
        if (body.type !== 'SP.List') { return unknownProperty('__metadata', body.type); }
        const wrong = Object.keys(body.values).filter(function (name) { return ['Title', 'Description', 'BaseTemplate'].indexOf(name) === -1; })[0];
        if (wrong) { return unknownProperty(wrong, 'SP.List'); }
        const title = String(body.values.Title || '');
        if (!title) { return failed('The list has no title.'); }
        if (listWithTitle(site, title)) {
            return failed('A list, survey, discussion board, or document library with the specified title already exists in this Web site. Please choose another title.');
        }
        const isLibrary = body.values.BaseTemplate === LIBRARY_TEMPLATE;
        const start = (isLibrary ? '/' : '/Lists/') + title.replace(/["#%*:<>?\/\\|]/g, '');
        let address = start;
        for (let number = 1; addressIsTaken(site, address); number += 1) { address = start + number; }
        const list = tools.addList(address, { sitePath: site.path, template: body.values.BaseTemplate, description: body.values.Description || '' });
        list.title = title;
        return jsonAnswer(201, shownList(site, list, {}).shown);
    }

    function changeList(site, list, request) {
        if (!tools.hasPermission(site, list, 'ManageLists')) { return refused(); }
        const body = bodyOf(request, true);
        if (body.refused) { return body.refused; }
        const names = Object.keys(body.values);
        for (let i = 0; i < names.length; i++) {
            if (names[i] === 'Id' || names[i].indexOf('/') !== -1 || listProperty(site, list, names[i]) === undefined) { return unknownProperty(names[i], 'SP.List'); }
        }
        if (body.values.Title !== undefined) {
            const holder = listWithTitle(site, body.values.Title);
            if (holder && holder !== list) {
                return failed('The specified name is already in use. A list, survey, discussion board, or document library with that title already exists.');
            }
        }
        const places = {
            Title: 'title', Description: 'description', EnableAttachments: 'attachments', EnableVersioning: 'versions',
            MajorVersionLimit: 'versionLimit', WriteSecurity: 'writeSecurity'
        };
        names.forEach(function (name) {
            if (places[name]) { list[places[name]] = body.values[name]; }
            // Whether SharePoint keeps the setting for comments has not been seen on a real site.
            if (name === 'DisableCommenting' && settings.comments !== 'ignored') { list.commentsOff = body.values[name] === true; }
        });
        return jsonAnswer(204, null);
    }

    // Moves a list to the recycle bin. While a lookup between two lists has a delete rule,
    // SharePoint refuses both: the list that has the lookup, and the list that it points to.
    function recycleList(site, list) {
        if (!tools.hasPermission(site, list, 'ManageLists')) { return refused(); }
        const isRelated = listsOf(site).some(function (other) {
            return other.fields.some(function (field) {
                return field.RelationshipDeleteBehavior > DELETE_RULES.None && (other === list || field.LookupList === '{' + list.id + '}');
            });
        });
        if (isRelated) {
            return failed('This list cannot be deleted because one or more lists are related to it. A relationship between two lists occurs when one of the ' +
                'lists contains a lookup column enforcing a relationship behavior on the other list.');
        }
        delete site.lists[list.address];
        state.recycledLists.push(list.address);
        return jsonAnswer(200, { value: 'f1000000-0000-4000-8000-' + String(state.recycledLists.length).padStart(12, '0') });
    }

    // ### Columns ###

    function hasTitle(list, title, except) {
        return list.fields.some(function (field) {
            return field !== except && !field.Hidden && field.TypeAsString !== 'Computed' && field.Title.toLowerCase() === title.toLowerCase();
        });
    }

    // A lookup with a delete rule needs an index, and can hold one value only.
    function canHaveDeleteRule(field) {
        return !field.RelationshipDeleteBehavior || (field.Indexed && field.TypeAsString === 'Lookup');
    }

    function hasField(list, name) { return list.fields.some(function (field) { return field.InternalName === name; }); }

    // Puts a new column on a list, so that a row can have a value in it. A lookup or a person is
    // saved under its name with Id after it.
    function keepField(list, field) {
        const isPointer = ['Lookup', 'LookupMulti', 'User'].indexOf(field.TypeAsString) !== -1;
        list.columns.push(isPointer ? field.InternalName + 'Id' : field.InternalName);
        return field;
    }

    // Adds a column that a person made in SharePoint.
    function addField(list, given) { return keepField(list, newField(list, Object.assign({}, given))); }

    function shownField(field) {
        const shown = Object.assign({}, field);
        delete shown.given;
        return shown;
    }

    function duplicate(name) { return failed('A duplicate field name "' + name + '" was found.'); }

    // Creates a column from its XML, with Options as SharePoint reads them.
    function createFromXml(site, list, request) {
        const body = bodyOf(request, false);
        if (body.refused) { return body.refused; }
        const given = body.values.parameters || {};
        const xml = readXml(String(given.SchemaXml || ''));
        if (!xml || xml.name !== 'Field' || !FIELD_KINDS[xml.attributes.Type]) { return failed('The XML of the column is not valid.'); }
        const attributes = xml.attributes;
        const allowed = COMMON_ATTRIBUTES.concat(TYPE_ATTRIBUTES[attributes.Type]);
        const unknown = Object.keys(attributes).filter(function (name) { return allowed.indexOf(name) === -1; })[0];
        if (unknown) { return failed('The stand-in does not know the attribute ' + unknown + ' for this type of column.'); }
        const options = Number(given.Options) || 0;
        const display = attributes.DisplayName || attributes.Name || '';
        if (!display) { return failed('The column has no name.'); }
        // Without option 8, SharePoint makes the internal name from the display name.
        let internalName = (options & OPTION_KEEP_NAME) && attributes.Name ? attributes.Name : encodedName(display);
        if (settings.renamesColumns && settings.renamesColumns === internalName) { internalName += '0'; }
        if (hasField(list, internalName)) { return duplicate(internalName); }
        if (hasTitle(list, display)) { return duplicate(display); }
        const isYes = function (name) { return attributes[name] === 'TRUE'; };
        const type = attributes.Type;
        const made = {
            InternalName: internalName, Title: display, TypeAsString: type, Description: attributes.Description || '',
            Required: isYes('Required'), Indexed: isYes('Indexed'), EnforceUniqueValues: isYes('EnforceUniqueValues'),
            // Every attribute as it was sent, so that a check can compare a setting that has no property here.
            given: attributes
        };
        if (made.EnforceUniqueValues && !made.Indexed) { return failed('The column needs an index before it can have unique values.'); }
        if (type === 'LookupMulti' && made.Indexed) { return failed('This column cannot have an index.'); }
        const defaultValue = childOf(xml, 'Default');
        const defaultFormula = childOf(xml, 'DefaultFormula');
        if (defaultValue) { made.DefaultValue = defaultValue.text; }
        if (defaultFormula) { made.DefaultFormula = defaultFormula.text; }
        if (type === 'Text' && attributes.MaxLength) { made.MaxLength = Number(attributes.MaxLength); }
        if (type === 'Number' || type === 'Currency') {
            made.MinimumValue = attributes.Min === undefined ? NO_MINIMUM : Number(attributes.Min);
            made.MaximumValue = attributes.Max === undefined ? NO_MAXIMUM : Number(attributes.Max);
        }
        if (type === 'Choice' || type === 'MultiChoice') {
            const choices = childOf(xml, 'CHOICES');
            made.Choices = choices ? choices.children.map(function (choice) { return choice.text; }) : [];
        }
        if (type === 'Lookup' || type === 'LookupMulti') {
            const isThere = listsOf(site).some(function (other) { return '{' + other.id + '}' === String(attributes.List).toLowerCase(); });
            if (!isThere) { return failed('The list that the lookup column points to does not exist.'); }
            made.LookupList = String(attributes.List).toLowerCase();
            made.AllowMultipleValues = type === 'LookupMulti';
            made.RelationshipDeleteBehavior = DELETE_RULES[attributes.RelationshipDeleteBehavior || 'None'];
            if (!canHaveDeleteRule(made)) { return failed(DELETE_RULE_REFUSED); }
        }
        if (type === 'Choice' || type === 'MultiChoice') { made.FillInChoice = isYes('FillInChoice'); }
        if (type === 'Note') { made.RichText = isYes('RichText'); }
        if (type === 'DateTime') { made.DisplayFormat = attributes.Format === 'DateTime' ? 1 : 0; }
        if (type === 'Calculated') {
            const formula = childOf(xml, 'Formula');
            const references = childOf(xml, 'FieldRefs');
            const names = references ? references.children.map(function (reference) { return reference.attributes.Name; }) : [];
            if (!formula || !names.every(function (name) { return hasField(list, name); })) { return failed('The formula refers to a column that does not exist.'); }
            made.Formula = formula.text;
            made.ReadOnlyField = true;
            made.OutputType = FIELD_KINDS[attributes.ResultType];
        }
        const field = keepField(list, newField(list, made));
        if (options & OPTION_ADD_TO_VIEW) { list.view.push(internalName); }
        return jsonAnswer(200, shownField(field));
    }

    // Creates a calculated column from its properties. Its formula has display names.
    function createCalculated(list, request) {
        const body = bodyOf(request, true);
        if (body.refused) { return body.refused; }
        if (body.type !== 'SP.FieldCalculated' || body.values.FieldTypeKind !== FIELD_KINDS.Calculated) { return unknownProperty('FieldTypeKind', body.type); }
        if (settings.calculatedFromXmlOnly) { return failed('The formula contains a syntax error or is not supported.'); }
        const unknown = Object.keys(body.values).filter(function (name) { return ['FieldTypeKind', 'Title', 'Formula'].concat(CALCULATED_PROPERTIES).indexOf(name) === -1; })[0];
        if (unknown) { return unknownProperty(unknown, body.type); }
        const properties = {};
        CALCULATED_PROPERTIES.forEach(function (name) { if (body.values[name] !== undefined) { properties[name] = body.values[name]; } });
        const title = String(body.values.Title || '');
        const names = namesIn(body.values.Formula);
        if (!names.every(function (name) { return name === 'ID' || hasTitle(list, name); })) { return failed('The formula refers to a column that does not exist.'); }
        const internalName = encodedName(title);
        if (hasField(list, internalName) || hasTitle(list, title)) { return duplicate(title); }
        const field = keepField(list, newField(list, {
            InternalName: internalName, Title: title, TypeAsString: 'Calculated', Formula: body.values.Formula, ReadOnlyField: true, OutputType: properties.OutputType, given: properties
        }));
        return jsonAnswer(201, shownField(field));
    }

    // Which columns of SharePoint's type a change may name, besides the ones that every type has.
    const COMMON_CHANGES = ['Title', 'Description', 'Required', 'Indexed', 'EnforceUniqueValues', 'ValidationFormula', 'ValidationMessage', 'DefaultValue', 'DefaultFormula'];
    const TYPE_CHANGES = { 'SP.FieldChoice': ['Choices'], 'SP.FieldMultiChoice': ['Choices'], 'SP.FieldCalculated': ['CurrencyLocaleId', 'Formula'], 'SP.FieldLookup': ['RelationshipDeleteBehavior'] };

    function changeField(list, field, request) {
        const body = bodyOf(request, true);
        if (body.refused) { return body.refused; }
        if (body.type !== 'SP.Field' && body.type !== FIELD_TYPE_NAMES[field.TypeAsString]) {
            return errorAnswer(400, '-1, Microsoft.SharePoint.Client.InvalidClientQueryException', 'A type named \'' + body.type + '\' is not the type of this column.');
        }
        const known = COMMON_CHANGES.concat(TYPE_CHANGES[body.type] || []);
        const values = body.values;
        const wrong = Object.keys(values).filter(function (name) { return known.indexOf(name) === -1; })[0];
        if (wrong) { return unknownProperty(wrong, body.type); }
        const after = Object.assign({}, field, values);
        if (values.Choices) { after.Choices = values.Choices.results; }
        if (values.Title !== undefined && hasTitle(list, values.Title, field)) { return duplicate(values.Title); }
        if (after.EnforceUniqueValues && !after.Indexed) { return failed('The column needs an index before it can have unique values.'); }
        if (!canHaveDeleteRule(after)) { return failed(DELETE_RULE_REFUSED); }
        if (after.EnforceUniqueValues && !field.EnforceUniqueValues) {
            const seen = list.rows.map(function (row) { return row.values[field.InternalName]; }).filter(function (value) { return value !== null && value !== undefined && value !== ''; });
            if (new Set(seen).size !== seen.length) { return failed('This column cannot have unique values, because some rows have the same value.'); }
        }
        if (values.ValidationFormula && !namesIn(values.ValidationFormula).every(function (name) { return name === field.Title; })) {
            return failed('The validation formula refers to a column that does not exist.');
        }
        Object.assign(field, after);
        return jsonAnswer(204, null);
    }

    function answerFields(site, list, rest, method, request) {
        if (method !== 'GET' && !tools.hasPermission(site, list, 'ManageLists')) { return refused(); }
        if (rest === '/fields') {
            if (method === 'GET') { return collectionAnswer(list.fields.map(shownField)); }
            return method === 'POST' ? createCalculated(list, request) : notAllowed();
        }
        if (rest === '/fields/createfieldasxml') { return method === 'POST' ? createFromXml(site, list, request) : notAllowed(); }
        const one = /^\/fields\(guid'([0-9a-f-]{36})'\)$/.exec(rest);
        if (!one) { return null; }
        const field = list.fields.filter(function (candidate) { return candidate.Id === one[1]; })[0];
        if (!field) { return notFound('Column does not exist. It may have been deleted by another user.'); }
        if (method === 'GET') { return jsonAnswer(200, shownField(field)); }
        return method === 'MERGE' ? changeField(list, field, request) : notAllowed();
    }

    // ### Permissions of a List ###

    function levelsAnswer(levels) {
        return collectionAnswer(Object.keys(levels).map(function (group) {
            return {
                PrincipalId: Number(group),
                RoleDefinitionBindings: levels[group].map(function (kind) {
                    return Object.assign({}, LEVELS.filter(function (level) { return level.RoleTypeKind === kind; })[0]);
                })
            };
        }));
    }

    function answerListPermissions(site, list, rest, method) {
        if (rest === '/roleassignments' && method === 'GET') { return levelsAnswer(list.levels || factsOf(site).levels); }
        const isChange = /^\/(breakroleinheritance|roleassignments\/)/.test(rest);
        if (!isChange) { return null; }
        if (!tools.hasPermission(site, list, 'ManagePermissions')) { return refused(); }
        const own = /^\/breakroleinheritance\(copyroleassignments=(true|false),clearsubscopes=(true|false)\)$/.exec(rest);
        if (own) {
            if (method !== 'POST') { return notAllowed(); }
            list.levels = own[1] === 'true' ? JSON.parse(JSON.stringify(list.levels || factsOf(site).levels)) : {};
            // A row with permissions of its own loses them with clearSubscopes.
            if (own[2] === 'true') { list.rows.forEach(function (row) { delete row.levels; }); }
            return jsonAnswer(200, null);
        }
        // SharePoint refuses a change of the levels while the list still has the site's.
        if (list.levels === null) { return failed('This operation is not allowed on an object that inherits permissions.'); }
        const taken = /^\/roleassignments\/getbyprincipalid\((\d+)\)$/.exec(rest);
        if (taken) {
            if (method !== 'DELETE') { return notAllowed(); }
            if (!list.levels[taken[1]]) { return notFound('Can not find the principal with id: ' + taken[1] + '.'); }
            delete list.levels[taken[1]];
            return jsonAnswer(200, null);
        }
        const added = /^\/roleassignments\/addroleassignment\(principalid=(\d+),roledefid=(\d+)\)$/.exec(rest);
        if (!added || method !== 'POST') { return null; }
        const level = LEVELS.filter(function (candidate) { return candidate.Id === Number(added[2]); })[0];
        if (!level) { return notFound('The permission level does not exist.'); }
        list.levels[added[1]] = (list.levels[added[1]] || []).concat([level.RoleTypeKind]);
        return jsonAnswer(200, null);
    }

    // ### One Request ###

    /**
     * Answers a request about the lists of a site, the columns of a list, or its permissions.
     * @param {Object} site The made-up site.
     * @param {string} apiPath The address after /_api/.
     * @param {string} method The method, with X-HTTP-Method in place of POST when it was sent.
     * @param {Object} request The request, with its headers and its body.
     * @param {Object} query The query options, already decoded.
     * @returns {(Object|null)} The answer, or null for an address that this part does not know.
     */
    function answer(site, apiPath, method, request, query) {
        const lower = apiPath.toLowerCase();
        if (lower === 'web/lists') {
            if (method === 'POST') { return createList(site, request); }
            if (method !== 'GET') { return notAllowed(); }
            const shown = [];
            const lists = listsOf(site);
            for (let i = 0; i < lists.length; i++) {
                const result = shownList(site, lists[i], query);
                if (result.refused) { return result.refused; }
                shown.push(result.shown);
            }
            // A site with no list still refuses a property that a list does not have.
            if (lists.length === 0 && /DisableCommenting/.test(query.$select || '') && settings.comments === 'unknown') { return unknownProperty('DisableCommenting', 'SP.List'); }
            return collectionAnswer(shown);
        }
        if (lower === 'web/associatedmembergroup') {
            return settings.hasMembersGroup ? jsonAnswer(200, { Id: MEMBERS_GROUP, Title: 'Example Site Members' }) : notFound('Group cannot be found.');
        }
        if (lower === 'web/roleassignments') { return levelsAnswer(factsOf(site).levels); }
        const byKind = /^web\/roledefinitions\/getbytype\((\d+)\)$/.exec(lower);
        if (byKind) {
            const level = LEVELS.filter(function (candidate) { return candidate.RoleTypeKind === Number(byKind[1]); })[0];
            return level ? jsonAnswer(200, { Id: level.Id }) : notFound('The permission level does not exist.');
        }
        const call = /^web\/lists\(guid'([0-9a-f-]{36})'\)(\/.*)?$/.exec(lower);
        if (!call) { return null; }
        const list = listsOf(site).filter(function (candidate) { return candidate.id === call[1]; })[0];
        if (!list) { return notFound('List does not exist. The page you selected contains a list that does not exist. It may have been deleted by another user.'); }
        const rest = call[2] || '';
        if (rest === '') {
            if (method === 'MERGE') { return changeList(site, list, request); }
            if (method !== 'GET') { return notAllowed(); }
            const result = shownList(site, list, query);
            return result.refused || jsonAnswer(200, result.shown);
        }
        if (rest === '/recycle()') { return method === 'POST' ? recycleList(site, list) : notAllowed(); }
        if (rest === '/rootfolder') { return jsonAnswer(200, { ServerRelativeUrl: rootAddress(site, list) }); }
        return answerFields(site, list, rest, method, request) || answerListPermissions(site, list, rest, method);
    }

    // The values that a new row gets from the defaults of the columns it leaves out.
    function defaultsFor(list, values) {
        const filled = {};
        list.fields.forEach(function (field) {
            const value = defaultValueOf(field);
            if (value !== undefined && values[field.InternalName] === undefined && list.columns.indexOf(field.InternalName) !== -1) { filled[field.InternalName] = value; }
        });
        return filled;
    }

    return { answer: answer, nextListNumber: nextListNumber, prepareList: prepareList, addField: addField, defaultsFor: defaultsFor, shownList: shownList };
}

module.exports = { createListAnswers: createListAnswers };
