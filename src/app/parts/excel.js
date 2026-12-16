/*
This file is part of TrackMaster
src/app/parts/excel.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: Excel files. TrackMaster.excel.download writes rows into an Excel file, with every value
         as text, and gives it to the browser to download.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       It loads SheetJS, the library that writes the file, the first time somebody needs a file.
       Every cell is text, so a value that starts with an equal sign never becomes a formula, and
       007 keeps its zeros.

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

    var LIBRARY_FILE = 'xlsx.full.min.js';
    var FILE_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    // Excel's own name for its Text format. A person who edits a cell that has it gets text again.
    var TEXT_FORMAT = '@';
    // The longest text of a cell and the longest name of a sheet that Excel accepts.
    var CELL_MAX = 32767;
    var SHEET_NAME_MAX = 31;
    // The width of a column, in characters, follows its longest value, up to this many.
    var COLUMN_WIDTH_MAX = 60;
    // How long the browser gets to start the download before the app lets go of the file.
    var RELEASE_AFTER_MS = 60000;
    // Characters that an Excel file cannot have: control characters, and half of a pair of codes
    // that together are one character.
    var NOT_IN_FILE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]|\p{Surrogate}/gu;
    // The start of a code such as _x0020_. Excel reads the code as one character, so Favorite_x0020_Color
    // would show as Favorite Color. Writing the underscore itself as a code keeps the text as it is.
    var START_OF_CODE = /_(?=x[0-9a-f]{4}_)/gi;
    var UNDERSCORE_AS_CODE = '_x005F_';

    // ### Values and Names ###

    function withCodes(value) { return value.replace(START_OF_CODE, UNDERSCORE_AS_CODE); }

    // Returns a value as the text that goes into a cell. A text that is too long ends with three dots.
    function cellText(value) {
        var kept = core.text(value).replace(/\r\n?/g, '\n').replace(NOT_IN_FILE, '');
        var stored = withCodes(kept);
        while (stored.length > CELL_MAX) {
            kept = kept.slice(0, kept.length - (stored.length - CELL_MAX) - 1);
            stored = withCodes(kept.replace(NOT_IN_FILE, '') + '…');
        }
        return stored;
    }

    // Returns a name without the characters that forbidden finds, with one space in the place of each group.
    function cleanName(name, forbidden) {
        return core.text(name).replace(NOT_IN_FILE, '').replace(forbidden, ' ').replace(/\s+/g, ' ').trim();
    }

    function fileNameOf(name) {
        return (cleanName(name, /[\\/:*?"<>|]/g) || 'TrackMaster') + '.xlsx';
    }

    function sheetNameOf(name, index) {
        return cleanName(name, /[\\/:*?[\]']/g).slice(0, SHEET_NAME_MAX).trim() || 'Sheet ' + (index + 1);
    }

    // ### Write a File ###

    // Builds one sheet from its headings and its rows.
    function sheetOf(library, sheet) {
        var rows = [sheet.columns].concat(sheet.rows);
        var cells = {};
        var widths = [];
        rows.forEach(function (row, rowIndex) {
            row.forEach(function (value, columnIndex) {
                var stored = cellText(value);
                cells[library.utils.encode_cell({ r: rowIndex, c: columnIndex })] = { t: 's', v: stored, z: TEXT_FORMAT };
                widths[columnIndex] = Math.min(COLUMN_WIDTH_MAX, Math.max(widths[columnIndex] || 0, stored.length + 2));
            });
        });
        cells['!ref'] = library.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: sheet.columns.length - 1 } });
        cells['!cols'] = widths.map(function (width) { return { wch: width }; });
        return cells;
    }

    function isSheet(sheet) {
        return !!sheet && Array.isArray(sheet.columns) && sheet.columns.length > 0 && Array.isArray(sheet.rows) && sheet.rows.every(Array.isArray);
    }

    // Gives a file to the browser to download. The link is never put on the page, so the scripts of
    // the SharePoint page, which watch the links that a person selects, do not see it.
    function give(bytes, fileName) {
        var address = URL.createObjectURL(new Blob([bytes], { type: FILE_TYPE }));
        var link = document.createElement('a');
        link.href = address;
        link.download = fileName;
        link.click();
        window.setTimeout(function () { URL.revokeObjectURL(address); }, RELEASE_AFTER_MS);
    }

    /**
     * Writes an Excel file and gives it to the browser to download. Every value is stored as
     * text. A screen decides what may be in the file: this function leaves out nothing but
     * the characters that Excel cannot store.
     * @param {Object} options
     * @param {string} options.fileName The name of the file without .xlsx, such as "TrackMaster
     *     list setup 2026-12-16". A character that Windows does not allow becomes a space.
     * @param {Array<{name: string, columns: Array<string>, rows: Array<Array>}>} options.sheets
     *     The sheets: the name of each one, its headings, and its rows with one value for each heading.
     * @returns {Promise<undefined>} Resolves when the browser has the file.
     * @throws {Error} With userMessage. Of the kind not-sent, when a sheet has no headings or no
     *     list of rows. As TrackMaster.loadFile does, when SheetJS does not load.
     */
    async function download(options) {
        var sheets = options && Array.isArray(options.sheets) ? options.sheets : [];
        if (sheets.length === 0 || !sheets.every(isSheet)) { throw core.notSent('an Excel file needs at least one sheet with headings and rows.'); }
        var library = await TrackMaster.loadFile(LIBRARY_FILE);
        var book = library.utils.book_new();
        sheets.forEach(function (sheet, index) { library.utils.book_append_sheet(book, sheetOf(library, sheet), sheetNameOf(sheet.name, index)); });
        // bookSST keeps the texts in one table inside the file, which is how Excel itself stores them.
        give(library.write(book, { bookType: 'xlsx', type: 'array', bookSST: true }), fileNameOf(options.fileName));
    }

    TrackMaster.excel = { download: download };
})();
