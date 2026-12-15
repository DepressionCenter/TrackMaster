/*
This file is part of TrackMaster
src/app/trackmaster.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The entry point of the TrackMaster app. The Modern Script Editor web part loads this one file.
         It finds its own folder in the site's Site Assets library, adds the style sheet, loads Preact
         and spdev.js, the shared SharePoint library, and then starts the app. It loads each other
         library the first time a screen needs it.
         The build puts the files from src/app/parts/ inside this file and writes the result to
         dist/SiteAssets/scripts/trackmaster.js.
Notes: See README file for documentation and full license information.
       The build writes dist/SiteAssets/scripts/trackmaster.js from src/app/trackmaster.js.
       Upload the copy in dist/.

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

// The web part can run this file more than once on the same page, and it can write its <div>
// again before it does. The first copy keeps running. A later copy asks the first one to start
// the app in a <div> that has not been started yet, and stops here.
if (window.TrackMaster && typeof window.TrackMaster.loadFile === 'function') {
    if (typeof window.TrackMaster.start === 'function') { window.TrackMaster.start(); }
    return;
}

// ### Load Configuration ###

// TrackMaster's version. The build replaces the next line with the version in src/app/version.txt,
// so keep it exactly as written.
var TM_VERSION = '2.0-beta1';

// The build code: a short checksum of every file the build read. The build replaces the next line,
// so keep it exactly as written. The app adds the code to the address of each file it loads, as ?v=,
// so a browser never pairs this file with an older copy of a style sheet or a library that it kept.
var TM_BUILD = '89c14dd1ff4b';

// Id of the <div> in dist/SitePages/trackmaster.html.txt that holds the app.
var TM_MOUNT_ID = 'trackmaster-app';

// SharePoint can add the web part's <div> to the page after this file runs, so the app looks for it
// every TM_MOUNT_CHECK_MS milliseconds and stops looking after TM_MOUNT_WAIT_MS milliseconds.
var TM_MOUNT_WAIT_MS = 10000;
var TM_MOUNT_CHECK_MS = 100;

// The app's own style sheet, in the styles folder next to the scripts folder.
var TM_STYLE_FILE = 'trackmaster.css';

// The files the app loads before it starts, in this order: Preact, which draws the screens, and
// spdev.js, the shared SharePoint library, which sends every request to SharePoint.
var TM_START_FILES = ['preact.min.js', 'spdev.js'];

// Every file that TrackMaster.loadFile may load. A name that is not in this table is refused,
// so no screen can load a script from another address.
//   name:        the name the file adds to the page.
//   alsoAdds:    other names the file adds, which must be there too.
//   moduleForm:  true for a library that registers with a module loader when the page has one.
//                The app hides the page's module loaders while such a file loads.
//   styles:      style sheets that the file needs, in the styles folder.
//   isUsable:    checks that the name holds the working library, not an empty object.
var TM_FILES = {
    'preact.min.js': {
        name: 'preact',
        alsoAdds: ['preactHooks'],
        isUsable: function (lib) { return !!lib && typeof lib.h === 'function' && typeof lib.render === 'function'; }
    },
    'spdev.js': {
        name: 'SPDev',
        isUsable: function (lib) { return !!lib && typeof lib.start === 'function' && typeof lib.request === 'function'; }
    },
    'xlsx.full.min.js': {
        name: 'XLSX',
        moduleForm: true,
        isUsable: function (lib) {
            return !!(lib && lib.utils && typeof lib.read === 'function' && typeof lib.write === 'function');
        }
    },
    'tabulator.min.js': {
        name: 'Tabulator',
        moduleForm: true,
        styles: ['tabulator_simple.min.css'],
        isUsable: function (lib) { return typeof lib === 'function'; }
    }
};

// Folder that holds this file, such as https://contoso.sharepoint.com/sites/example-site/SiteAssets/scripts/.
// Found now, because the browser gives the script's own address only while the file first runs.
var TM_SCRIPTS_FOLDER = findScriptsFolder();
var TM_STYLES_FOLDER = new URL('../styles/', TM_SCRIPTS_FOLDER).href;

// One promise for each file that is loading or has loaded, by file name.
var fileLoads = {};
// One promise for each style sheet that is loading or has loaded, by address.
var styleLoads = {};
// Libraries in module form load one at a time, because each one needs the page's module loaders hidden.
var moduleFormQueue = Promise.resolve();
// True once the parts of the app have run. They run once, however often the app starts.
var partsHaveRun = false;
// The <div> the app is shown in, or null before the app starts.
var shownIn = null;

// ### The TrackMaster Object ###

// Every part of the app is inside this one object, so the app adds one name to the page
// besides the names of its libraries.
var TrackMaster = {
    version: TM_VERSION,
    build: TM_BUILD,
    loadFile: loadFile,
    start: start,
    core: {},
    data: {},
    ui: {}
};
window.TrackMaster = TrackMaster;

// ### Find This File's Folder ###

// Returns the address of the folder that holds trackmaster.js, ending in a slash.
// The web part adds ?pnp= and a number to the script's address. new URL('.') leaves that out.
function findScriptsFolder() {
    var address = '';
    if (document.currentScript && document.currentScript.src) {
        address = document.currentScript.src;
    } else {
        var tags = document.querySelectorAll('script[src*="trackmaster.js"]');
        if (tags.length > 0) { address = tags[tags.length - 1].src; }
    }
    if (address) { return new URL('.', address).href; }
    // The browser gave no script address, so use the place the web part's markup names:
    // the Site Assets library of the site this page is on.
    return new URL('../SiteAssets/scripts/', window.location.href).href;
}

// ### Load Files ###

// Builds an Error whose userMessage is the text shown to the person. The Error's own message
// is for the browser console. It has a file address in it and nothing about a person.
function startupError(consoleMessage, userMessage) {
    var error = new Error(consoleMessage);
    error.userMessage = userMessage;
    return error;
}

// The message for a file that did not load. folderName is "scripts" or "styles".
// SharePoint answers with a sign-in page or an "access denied" page when a person cannot
// read a file, so the message names that cause as well as a missing file.
function missingFileMessage(fileName, folderName) {
    return 'TrackMaster could not load ' + fileName + ' from the ' + folderName + ' folder of this site\'s ' +
        'Site Assets library. The file may be missing, or you may not have permission to read it. ' +
        'Ask a site owner to check both, then reload this page.';
}

// Returns the address of a file in a folder, with ?v= and the build code when this file has one.
function fileAddress(fileName, folderAddress) {
    var address = new URL(fileName, folderAddress);
    if (TM_BUILD) { address.searchParams.set('v', TM_BUILD); }
    return address.href;
}

// Adds a style sheet to the page, once. Resolves when the style sheet has loaded, and rejects
// when it cannot be loaded. A second call while the style sheet is still loading waits for the
// same load, so nothing shows before its styles are there.
function loadStyle(fileName) {
    var address = fileAddress(fileName, TM_STYLES_FOLDER);
    if (styleLoads[address]) { return styleLoads[address]; }
    styleLoads[address] = new Promise(function (resolve, reject) {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = address;
        link.addEventListener('load', function () { resolve(); });
        link.addEventListener('error', function () {
            // The element and the promise are removed, so that a later call asks for the style sheet again.
            if (link.parentNode) { link.parentNode.removeChild(link); }
            delete styleLoads[address];
            reject(startupError('Could not load ' + address, missingFileMessage(fileName, 'styles')));
        });
        document.head.appendChild(link);
    });
    return styleLoads[address];
}

// Keeps define.amd hidden until the returned function is called, and returns that function.
// The web part hides define.amd while it loads this file and shows it again as soon as this file
// has run, which is before a library arrives. Setting define.amd to undefined once would be undone,
// so define.amd is replaced with a getter that returns undefined. A value that another script
// assigns in the meantime is kept, and the most recent one is put back afterward.
function hideAmdLoader() {
    var loader = window.define;
    if (typeof loader !== 'function') { return function () {}; }
    var hadOwnAmd = Object.prototype.hasOwnProperty.call(loader, 'amd');
    var latestAmd = loader.amd;
    try {
        Object.defineProperty(loader, 'amd', {
            configurable: true,
            enumerable: true,
            get: function () { return undefined; },
            set: function (value) { latestAmd = value; }
        });
    } catch (cannotReplace) {
        // define.amd cannot be replaced, so hide it the simple way. findLoadedLibrary reports
        // the problem when another script puts it back too soon.
        try { loader.amd = undefined; } catch (cannotSet) { /* findLoadedLibrary reports the problem. */ }
        return function () { try { loader.amd = latestAmd; } catch (cannotRestore) { /* Nothing more can be done. */ } };
    }
    return function restoreAmd() {
        delete loader.amd;
        if (hadOwnAmd || latestAmd !== undefined) { loader.amd = latestAmd; }
    };
}

// Hides the page's module loaders while a library in module form loads, and returns a function
// that puts them back. Such a library fills in window.exports or window.module.exports when the
// page has them, or registers with a loader when define.amd is set. In both cases it never sets
// its own name on the page. Other scripts on a SharePoint page can create these names.
function hideModuleLoaders() {
    var saved = [];
    function hide(owner, name) {
        if (owner[name] === undefined || owner[name] === null) { return; }
        try {
            saved.push({ owner: owner, name: name, value: owner[name] });
            owner[name] = undefined;
        } catch (readOnly) { /* A read-only name stays. findLoadedLibrary then finds the library where it loaded. */ }
    }
    var restoreAmd = hideAmdLoader();
    hide(window, 'exports');
    hide(window, 'module');
    return function restoreModuleLoaders() {
        restoreAmd();
        saved.forEach(function (item) {
            try { item.owner[item.name] = item.value; } catch (readOnly) { /* Nothing more can be done. */ }
        });
    };
}

// Returns the working copy of a library that just loaded, or null. It is usually under the
// library's own name. When the page's exports or module.exports could not be hidden, the
// library loaded there.
function findLoadedLibrary(file) {
    var candidates = [window[file.name]];
    [window.exports, window.module && window.module.exports].forEach(function (target) {
        if (target) { candidates.push(target[file.name], target); }
    });
    // Another script can also declare these two names with let or const. They are then not
    // on window, so they could not be hidden, and the library may have loaded there.
    if (typeof exports !== 'undefined' && exports) { candidates.push(exports[file.name], exports); }
    if (typeof module !== 'undefined' && module && module.exports) {
        candidates.push(module.exports[file.name], module.exports);
    }
    for (var i = 0; i < candidates.length; i++) {
        if (file.isUsable(candidates[i])) { return candidates[i]; }
    }
    return null;
}

// Adds one <script src> element for a file in the scripts folder.
// Resolves with the library when it works, and rejects otherwise.
function loadScript(fileName, file) {
    var address = fileAddress(fileName, TM_SCRIPTS_FOLDER);
    return new Promise(function (resolve, reject) {
        var restore = file.moduleForm ? hideModuleLoaders() : function () {};
        var script = document.createElement('script');
        script.src = address;
        script.addEventListener('load', function () {
            restore();
            var loaded = findLoadedLibrary(file);
            var missingName = (file.alsoAdds || []).filter(function (name) { return !window[name]; })[0];
            if (loaded && !missingName) {
                resolve(loaded);
                return;
            }
            reject(startupError(address + ' loaded, but ' + (missingName || file.name) + ' is missing or incomplete',
                'TrackMaster loaded ' + fileName + ', but another script on this page kept it from starting. ' +
                'Ask a site owner to remove any other code from this page\'s web parts, then reload the page.'));
        });
        script.addEventListener('error', function () {
            restore();
            reject(startupError('Could not load ' + address, missingFileMessage(fileName, 'scripts')));
        });
        document.head.appendChild(script);
    });
}

/**
 * Loads one of the app's files from the site's Site Assets library, once. A screen calls this
 * the first time it needs a library, such as TrackMaster.loadFile('xlsx.full.min.js').
 * A style sheet that the library needs is loaded with it.
 * @param {string} fileName The name of a file in the scripts folder. Only the files in the
 *     app's own table of files are allowed: preact.min.js, spdev.js, xlsx.full.min.js, and
 *     tabulator.min.js. The app has already loaded the first two when a screen runs.
 * @returns {Promise<Object|Function>} The library the file adds to the page, such as XLSX.
 * @throws {Error} The promise is rejected with an Error when the name is not in the table, or
 *     when the file does not load. Its userMessage says which file and folder, and what to do
 *     next. Show userMessage to the person. A later call tries the file again.
 */
function loadFile(fileName) {
    var name = String(fileName);
    if (!Object.prototype.hasOwnProperty.call(TM_FILES, name)) {
        return Promise.reject(startupError('TrackMaster.loadFile was asked for a file that is not in its table of files',
            'TrackMaster does not have the file this screen asked for. Reload this page. ' +
            'If this message shows again, contact your administrator.'));
    }
    if (fileLoads[name]) { return fileLoads[name]; }

    var file = TM_FILES[name];
    // Settles when this file's own script has loaded or has failed, whatever its style sheets did.
    var scriptSettled = Promise.resolve();
    function load() {
        var scriptLoad = loadScript(name, file);
        scriptSettled = scriptLoad.then(function () {}, function () {});
        var styles = (file.styles || []).map(loadStyle);
        return Promise.all(styles.concat([scriptLoad])).then(function (results) {
            return results[results.length - 1];
        });
    }

    var loading;
    if (file.moduleForm) {
        // Wait for the library before this one, whether it loaded or not.
        loading = moduleFormQueue.then(load, load);
        // The next library waits until this one's script has run. The page's module loaders stay
        // hidden until then, even when one of this library's style sheets has already failed.
        moduleFormQueue = loading.then(function () {}, function () {}).then(function () { return scriptSettled; });
    } else {
        loading = load();
    }
    // A file that did not load is forgotten, so that a later call tries it again.
    fileLoads[name] = loading.then(null, function (error) {
        delete fileLoads[name];
        throw error;
    });
    return fileLoads[name];
}

// ### The Parts of the App ###

// Runs the parts of the app. The entry point calls this once, after the files in TM_START_FILES
// have loaded, so a part can use preact, preactHooks, SPDev, and TrackMaster as soon as it runs.
// The build puts the files that src/app/build-files.txt lists for trackmaster.js in place of the
// next line, in the order of that list, so keep it exactly as written.
function runParts() {
/*
This file is part of TrackMaster
src/app/parts/core.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The parts of the app that every screen uses and that draw nothing. This file has
         TrackMaster.core.text, which turns any value into text before a screen shows it. It finds
         the site the app is open on, its title, and the signed-in person, sends the app's
         requests to SharePoint, and keeps a person's own choices in the browser.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       This is the one part of the app that calls SPDev, the shared SharePoint library in
       spdev.js. Every screen and every other part calls the functions of TrackMaster.core, so
       that each failed request gets a message for the person and one line in the browser console.
       The browser console gets the kind of a failure and its HTTP status. It never gets a name,
       an account, an address, or SharePoint's own text.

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

    // The kinds of failure that the shared SharePoint library names. The console line of a failed
    // request has one of these words, and never a word that came from anywhere else.
    var FAILURE_KINDS = ['not-sent', 'no-answer', 'time-limit', 'busy', 'signed-out', 'refused',
        'not-found', 'changed', 'not-data', 'failed'];
    // What a person reads when a failure has no message of its own.
    var GENERAL_MESSAGE = 'TrackMaster could not finish a request to SharePoint. Reload this page. ' +
        'If this message shows again, contact your administrator.';
    // What a person reads when the app itself asked for something that cannot be done, such as
    // a read of a list whose name is not a list name. The person cannot correct it, so the text
    // says who can. The error's own message has the reason, for the developer.
    var MISTAKE_MESSAGE = 'TrackMaster could not do this, because of a mistake in the app. ' +
        'Contact your administrator.';
    // The name of the database for a person's own choices. Other apps on the same SharePoint
    // address share the browser's storage, so every name the app keeps there starts with trackmaster:.
    var PROFILE_DATABASE = 'trackmaster:profile';
    // The one object store of that database.
    var PROFILE_STORE = 'choices';
    // The name of a choice: letters, digits, hyphens, and periods, such as current-team.
    var PROFILE_NAME = /^[A-Za-z0-9.-]+$/;

    // The address of the site the app is open on, as text, or '' before the app has started.
    var appSite = '';
    // The signed-in person, or null before the app has started.
    var signedIn = null;
    // The promise of the start, or null when the app has not started or the last start failed.
    var startLoad = null;
    // The promise of the site's title, or null before it is read or after a failed read.
    var titleLoad = null;
    // The errors that already have their line in the browser console. The same error can pass
    // through more than one function of this file, and it gets one line.
    var toldConsole = typeof WeakSet === 'function' ? new WeakSet() : null;
    // The promise of the open database, or of null when the browser gives none.
    var databaseLoad = null;
    // True once every choice is kept in keptUntilPageCloses, because the browser's database
    // cannot be opened.
    var usesMemory = false;
    // True once the console has been told that choices are kept until the page closes.
    var saidMemory = false;
    // The choices that are kept until the page closes, by the text of their key. A choice whose
    // value is REMOVED was removed in this page while the database still holds it.
    var keptUntilPageCloses = {};
    var REMOVED = {};

    // ### Values as Text ###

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
     *     Any other object gives '', and so does a list that is inside five or more other lists.
     *     The browser console then gets one line that names no value. The function never throws.
     */
    function text(value) {
        return textAt(value, 0);
    }

    TrackMaster.core.text = text;

    // ### Failures ###

    /**
     * Builds the Error for something the app refused to do before it sent a request, such as a
     * read of a list whose name is not a list name. It has the same properties as an error of
     * the shared SharePoint library, so a screen reads both the same way.
     * @param {string} reason The end of the sentence "TrackMaster did not send a request,
     *     because ...", with its period, such as 'a save needs the version of the row.'
     *     It must not hold a value that a person typed or that came from SharePoint.
     * @returns {Error} The error, with name TrackMasterError, kind not-sent, status 0, and empty
     *     code and detail. Its message has the reason, for the developer. Its userMessage, the
     *     text to show to the person, says that the app has a mistake and who to tell, because
     *     the person cannot correct the reason. It gets no line in the browser console.
     */
    function notSent(reason) {
        return mistake(problem('not-sent', 'TrackMaster did not send a request, because ' + reason));
    }

    // Gives an error of the app's own the text for a mistake in the app as its userMessage, and
    // returns it. The error's message keeps the reason.
    function mistake(error) {
        error.userMessage = MISTAKE_MESSAGE;
        return error;
    }

    /**
     * Builds an Error of the app's own, for a failure that the shared SharePoint library did
     * not report, such as a call with a wrong value. It has the same properties as an error
     * of the library, so a screen reads both the same way. It gets no line in the browser console.
     * @param {string} kind One of the library's words for what happened, such as not-sent or not-data.
     * @param {string} message What happened and what to do next, for the person. It must not
     *     hold a value that a person typed or that came from SharePoint.
     * @returns {Error} The error, with name TrackMasterError, the kind, status 0, empty code
     *     and detail, and the message as message and as userMessage.
     */
    function problem(kind, message) {
        var error = new Error(message);
        error.name = 'TrackMasterError';
        error.kind = kind;
        error.status = 0;
        error.code = '';
        error.detail = '';
        error.userMessage = message;
        return error;
    }

    // The error for a call that needs the site before the app has found it.
    function notStarted() {
        var error = notSent('it has not found this site yet.');
        error.userMessage = 'TrackMaster has not found this site yet. Reload this page. ' +
            'If this message shows again, contact your administrator.';
        return error;
    }

    // Writes one line about a failed request to the browser console: the kind of failure and the
    // HTTP status. Both are checked first, so the line can hold nothing else.
    function tellConsole(error) {
        if (toldConsole) {
            if (toldConsole.has(error)) { return; }
            toldConsole.add(error);
        }
        var isKnown = error.name === 'SPDevError' && FAILURE_KINDS.indexOf(error.kind) !== -1;
        var hasStatus = isKnown && Number.isInteger(error.status) && error.status > 0;
        console.error('TrackMaster: a request to SharePoint failed (' + (isKnown ? error.kind : 'unknown') +
            (hasStatus ? ', HTTP ' + error.status : ', no HTTP status') + ').');
    }

    // Gives a failure its userMessage and its line in the browser console, and returns it.
    // The message of an error from the shared SharePoint library says what happened and what
    // to do next, and names no account, so it is the text for the person. An error that this
    // file built already has its text, and gets no line.
    function explained(failure) {
        var error = failure instanceof Error ? failure : new Error(GENERAL_MESSAGE);
        if (error.name === 'TrackMasterError') { return error; }
        if (typeof error.userMessage !== 'string' || !error.userMessage) {
            error.userMessage = error.name === 'SPDevError' && error.message ? error.message : GENERAL_MESSAGE;
        }
        tellConsole(error);
        return error;
    }

    // Returns a promise that rejects with the explained failure when load rejects.
    function withExplanation(load) {
        return load.then(null, function (failure) { throw explained(failure); });
    }

    // ### The Site and the Signed-In Person ###

    // Returns a copy of the signed-in person, so that a screen cannot change the one kept here.
    function copyOfPerson(person) {
        return {
            id: person.id, name: person.name, account: person.account,
            picture: person.picture, isSiteOwner: person.isSiteOwner
        };
    }

    // Asks the shared SharePoint library who is signed in and whether they are a site owner.
    function readPerson() {
        return SPDev.people.me({ site: appSite }).then(function (person) {
            return SPDev.permissions.isSiteOwner({ site: appSite }).then(function (isSiteOwner) {
                return {
                    id: person.id,
                    name: person.name,
                    account: person.signInName,
                    // SharePoint's picture page takes an email address. A person with none is
                    // asked for by sign-in name.
                    picture: SPDev.people.pictureAddress({ site: appSite, account: person.email || person.signInName }),
                    isSiteOwner: isSiteOwner === true
                };
            });
        });
    }

    /**
     * Finds the site the app is open on and the signed-in person, once. The app calls it
     * before it shows a screen. It asks SharePoint to confirm the site address, who is signed
     * in, and whether they are a site owner.
     * @returns {Promise<undefined>} Resolves when site and me have their answers. A second call
     *     gives the same promise, and asks SharePoint nothing more.
     * @throws {Error} The promise is rejected with the Error of the shared SharePoint library,
     *     with userMessage added. A call after a failure asks SharePoint again.
     */
    function start() {
        if (!startLoad) {
            startLoad = withExplanation(SPDev.start().then(function (found) {
                appSite = found.address;
                return readPerson();
            }).then(function (person) {
                signedIn = person;
            })).then(null, function (error) {
                startLoad = null;
                throw error;
            });
        }
        return startLoad;
    }

    /**
     * Gives the address of the site the app is open on, which SharePoint confirmed.
     * @returns {string} The address with no slash at the end, such as
     *     https://contoso.sharepoint.com/sites/example-site.
     * @throws {Error} With userMessage, when start has not finished yet.
     */
    function site() {
        if (!appSite) { throw notStarted(); }
        return appSite;
    }

    /**
     * Gives the signed-in person. It starts the app when that has not happened yet, and it asks
     * SharePoint once for each time the page is loaded.
     * @returns {Promise<{id: number, name: string, account: string, picture: string, isSiteOwner: boolean}>}
     *     The person's ID on this site, their display name, their sign-in name, such as
     *     pat@example.org, the address of their picture on SharePoint's own picture page, and
     *     whether they are a site owner of this site. Use picture only as the address of an
     *     image. It holds the account, so never write it to the browser console. When the
     *     picture does not load, the browser writes its own line to the console of the
     *     person's own browser, and that line has the address. The app cannot stop that line.
     * @throws {Error} As start does.
     */
    function me() {
        return start().then(function () { return copyOfPerson(signedIn); });
    }

    /**
     * Gives the title of the site the app is open on, such as "Example Site", which the sidebar
     * shows under the name TrackMaster. It starts the app first when that has not happened yet,
     * and asks SharePoint once for each time the page is loaded.
     * @returns {Promise<string>} The title as text. A site with no title gives ''.
     * @throws {Error} As request does. A call after a failure asks SharePoint again.
     */
    function siteTitle() {
        if (!titleLoad) {
            titleLoad = start().then(function () {
                return request({ path: '/_api/web?$select=Title' });
            }).then(function (data) {
                return text(data && data.Title);
            }).then(null, function (error) {
                titleLoad = null;
                throw error;
            });
        }
        return titleLoad;
    }

    // ### Requests ###

    // Returns a copy of the options of a call with the app's own site in it, unless the caller
    // named another site.
    function optionsWithSite(options) {
        var given = options || {};
        var copy = {};
        Object.keys(given).forEach(function (key) { copy[key] = given[key]; });
        if (copy.site === undefined || copy.site === null || copy.site === '') { copy.site = site(); }
        return copy;
    }

    // Calls one of the three request functions of the shared SharePoint library.
    function callLibrary(name, options) {
        var load;
        try {
            load = SPDev[name](optionsWithSite(options));
        } catch (failure) {
            load = Promise.reject(failure);
        }
        return withExplanation(load);
    }

    /**
     * Sends one request to SharePoint as the signed-in person, and gives back the data only.
     * @param {Object} options The options of SPDev.send: path (the address after the site
     *     address, which starts with /_api/, with every value already put in with quoted and
     *     idOf), method, body, version, overwrite, accept, timeoutSeconds, and site. With no
     *     site, the request goes to the site the app is open on.
     * @returns {Promise<(Object|null)>} The data of the answer, or null for an answer with no body.
     * @throws {Error} The promise is rejected with the library's Error, which has kind, status,
     *     code, and detail, with userMessage added: what happened and what to do next, with no
     *     account in it. Show userMessage to the person. The browser console gets one line with
     *     the kind and the HTTP status.
     */
    function request(options) {
        return callLibrary('request', options);
    }

    /**
     * Sends one request to SharePoint the same way as request, and gives back the status and
     * the row version with the data.
     * @param {Object} options The options of request.
     * @returns {Promise<{status: number, version: (string|null), data: (Object|null)}>} The HTTP
     *     status, the row version when the answer has one, and the data.
     * @throws {Error} As request does.
     */
    function send(options) {
        return callLibrary('send', options);
    }

    /**
     * Reads every page of a long answer, such as the rows of a list.
     * @param {Object} options path, which must have $top in it, timeoutSeconds, and site. With
     *     no site, the read is of the site the app is open on.
     * @returns {Promise<Array<Object>>} The rows of every page, in the order SharePoint gave them.
     * @throws {Error} As request does.
     */
    function readAll(options) {
        return callLibrary('readAll', options);
    }

    /**
     * Returns a value as quoted and encoded text for an address, such as 'O''Brien%20%26%20Sons'.
     * Use it for every text value in a filter. It is the shared SharePoint library's function.
     * @param {*} value The value. An empty value gives ''.
     * @returns {string} The quoted and encoded text. Do not encode it again.
     * @throws {Error} With kind not-sent and userMessage, when the text has a character that
     *     cannot be put into an address, such as half of an emoji.
     */
    function quoted(value) {
        try { return SPDev.quoted(value); } catch (failure) { throw explained(failure); }
    }

    /**
     * Returns the ID of a row or a person as a whole number above 0, so that it cannot change
     * the meaning of an address. It is the shared SharePoint library's function.
     * @param {*} value The ID, as a number or as text that holds one.
     * @returns {number} The ID.
     * @throws {Error} With kind not-sent and userMessage, when the value is not a whole number above 0.
     */
    function idOf(value) {
        try { return SPDev.idOf(value); } catch (failure) { throw explained(failure); }
    }

    /**
     * Builds the part of an address that finds a list by its own address and not by its title.
     * It is the shared SharePoint library's function.
     * @param {Object} options list (the list's address after the site address, such as
     *     /Lists/tmPeople), rest (what follows the list, such as /items), query (query options,
     *     already encoded), and site. With no site, the list is on the site the app is open on.
     * @returns {string} The path for request, send, or readAll, which starts with /_api/.
     * @throws {Error} With kind not-sent and userMessage, when the list address is not in that
     *     form, or when the app has not started.
     */
    function listPath(options) {
        try { return SPDev.listPath(optionsWithSite(options)); } catch (failure) { throw explained(failure); }
    }

    // ### A Person's Own Choices ###

    // Tells the console once that choices are kept only until this page closes. The line names
    // no person, no site, and no choice.
    function sayMemoryOnce() {
        if (saidMemory) { return; }
        saidMemory = true;
        console.warn('TrackMaster cannot use this browser\'s own database (IndexedDB), ' +
            'so it keeps a person\'s choices only until this page closes.');
    }

    // Keeps every choice in this page only from now on, because the browser has no database
    // or refuses to open it.
    function useMemory() {
        usesMemory = true;
        sayMemoryOnce();
    }

    // Opens the database, once, and creates its object store the first time. Resolves with the
    // database, or with null when the browser has no database or refuses to open it.
    function openDatabase() {
        if (usesMemory) { return Promise.resolve(null); }
        if (!databaseLoad) {
            databaseLoad = new Promise(function (resolve) {
                var opening;
                try {
                    opening = window.indexedDB.open(PROFILE_DATABASE, 1);
                } catch (refused) {
                    resolve(null);
                    return;
                }
                opening.addEventListener('upgradeneeded', function () {
                    if (!opening.result.objectStoreNames.contains(PROFILE_STORE)) {
                        opening.result.createObjectStore(PROFILE_STORE);
                    }
                });
                opening.addEventListener('success', function () {
                    var database = opening.result;
                    // The browser closes the database when a person clears the site's data. The next
                    // call opens it again.
                    var forget = function () { databaseLoad = null; };
                    database.addEventListener('versionchange', function () { database.close(); forget(); });
                    database.addEventListener('close', forget);
                    resolve(database);
                });
                opening.addEventListener('error', function () { resolve(null); });
                opening.addEventListener('blocked', function () { resolve(null); });
            }).then(function (database) {
                if (!database) { useMemory(); }
                return database;
            });
        }
        return databaseLoad;
    }

    // Returns a copy of a value, as the database keeps one. The browser throws DataCloneError
    // for a value that is not data, such as a function.
    function copyOfValue(value) {
        if (typeof structuredClone === 'function') { return structuredClone(value); }
        if (typeof value === 'function' || typeof value === 'symbol') {
            var notData = new Error('The value is not data.');
            notData.name = 'DataCloneError';
            throw notData;
        }
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    // The error for a choice whose value the browser cannot copy.
    function valueIsNotData() {
        return mistake(problem('not-sent', 'TrackMaster did not keep a choice, because its value must be ' +
            'data, such as text, a number, or a list.'));
    }

    // Does one thing with one choice in the page's own memory: get, set, remove, has, or
    // mark-removed. It keeps and gives a copy, as the database does, so a screen works the same
    // either way. mark-removed keeps the REMOVED marker, which stands for a choice that was
    // removed in this page while the database still holds it: has says yes, and get gives
    // undefined.
    function inMemory(action, key, value) {
        var keyText = JSON.stringify(key);
        if (action === 'set') {
            var copy;
            try { copy = copyOfValue(value); } catch (failure) { throw valueIsNotData(); }
            keptUntilPageCloses[keyText] = copy;
            return undefined;
        }
        if (action === 'remove') { delete keptUntilPageCloses[keyText]; return undefined; }
        if (action === 'mark-removed') { keptUntilPageCloses[keyText] = REMOVED; return undefined; }
        var kept = Object.prototype.hasOwnProperty.call(keptUntilPageCloses, keyText);
        if (action === 'has') { return kept; }
        return kept && keptUntilPageCloses[keyText] !== REMOVED ? copyOfValue(keptUntilPageCloses[keyText]) : undefined;
    }

    // Does one thing with one choice in the database: get, set, or remove. Resolves with the
    // value for get, and with undefined otherwise.
    function inDatabase(database, action, key, value) {
        return new Promise(function (resolve, reject) {
            var transaction = database.transaction(PROFILE_STORE, action === 'get' ? 'readonly' : 'readwrite');
            var store = transaction.objectStore(PROFILE_STORE);
            var asked = action === 'get' ? store.get(key) : (action === 'set' ? store.put(value, key) : store.delete(key));
            transaction.addEventListener('complete', function () { resolve(action === 'get' ? asked.result : undefined); });
            transaction.addEventListener('abort', function () { reject(transaction.error || new Error('The browser stopped the change.')); });
        });
    }

    // Does one thing with one choice of the signed-in person on this site. A choice that the
    // database refuses to keep, for a reason such as a full disk, is kept in the page's own
    // memory until the page closes. A choice that the database refuses to remove is marked as
    // removed in memory until the page closes, so a read of it gives nothing. The database
    // stays open, so the other choices are still read from it.
    function withChoice(action, name, value) {
        if (typeof name !== 'string' || !PROFILE_NAME.test(name)) {
            return Promise.reject(mistake(problem('not-sent', 'TrackMaster did not read or keep a choice, because its ' +
                'name must have letters, digits, hyphens, and periods only, such as current-team.')));
        }
        return start().then(function () {
            // The key has the site and the person, so that two sites, or two people who use one
            // browser, do not share choices.
            var key = [appSite, signedIn.id, name];
            return openDatabase().then(function (database) {
                if (!database) { return inMemory(action, key, value); }
                if (action === 'get' && inMemory('has', key)) { return inMemory('get', key); }
                if (action === 'remove') { inMemory('remove', key); }
                return inDatabase(database, action, key, value).then(function (result) {
                    // The database has the value now, so the copy in memory is no longer needed.
                    if (action === 'set') { inMemory('remove', key); }
                    return result;
                }, function (failure) {
                    // A value that the browser cannot copy, such as a function, is the caller's mistake.
                    if (failure && failure.name === 'DataCloneError') { throw valueIsNotData(); }
                    // The browser refused for another reason, such as a full disk.
                    sayMemoryOnce();
                    if (action === 'remove') { inMemory('mark-removed', key); return undefined; }
                    return inMemory(action, key, value);
                });
            });
        });
    }

    /**
     * A person's own choices, such as the current team, kept in the browser's own database
     * (IndexedDB) under the name trackmaster:profile. Each choice is kept for one site and one
     * person. When the browser has no database or refuses to open it, the choices are kept until
     * the page closes, and the browser console gets one line that says so. When the database
     * refuses to keep or to remove one choice, that choice is kept, or stays removed, until the
     * page closes, and the others stay in the database. Never keep a password,
     * a key, or any other secret here, and keep nothing about another person.
     * Each function starts the app first when that has not happened yet.
     */
    var profile = {
        /**
         * Reads one choice.
         * @param {string} name The name of the choice: letters, digits, hyphens, and periods,
         *     such as current-team.
         * @returns {Promise<*>} The value, or undefined when the person has not made the choice
         *     on this site in this browser.
         * @throws {Error} The promise is rejected with an Error that has userMessage, when the
         *     name is not in that form, or when the app cannot start.
         */
        get: function (name) { return withChoice('get', name); },
        /**
         * Keeps one choice.
         * @param {string} name The name of the choice, as for get.
         * @param {*} value The value: text, a number, true or false, a date, or a list or an
         *     object of those.
         * @returns {Promise<undefined>} Resolves when the choice is kept.
         * @throws {Error} As get does. Also when the value is not data, such as a function.
         */
        set: function (name, value) { return withChoice('set', name, value); },
        /**
         * Removes one choice.
         * @param {string} name The name of the choice, as for get.
         * @returns {Promise<undefined>} Resolves when the choice is gone. A choice that was
         *     never kept is not an error.
         * @throws {Error} As get does.
         */
        remove: function (name) { return withChoice('remove', name); }
    };

    TrackMaster.core.start = start;
    TrackMaster.core.site = site;
    TrackMaster.core.me = me;
    TrackMaster.core.siteTitle = siteTitle;
    TrackMaster.core.request = request;
    TrackMaster.core.send = send;
    TrackMaster.core.readAll = readAll;
    TrackMaster.core.quoted = quoted;
    TrackMaster.core.idOf = idOf;
    TrackMaster.core.listPath = listPath;
    TrackMaster.core.notSent = notSent;
    TrackMaster.core.problem = problem;
    TrackMaster.core.profile = profile;
})();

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

/*
This file is part of TrackMaster
src/app/parts/icons.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-14
Last Modified: 2026-12-14
Summary: The table of icons: the SVG code of each Bootstrap Icons icon the app uses, under the
         icon's own name, and TrackMaster.ui.icon, the one function that draws an icon by its name.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       The icons are copied from Bootstrap Icons (https://icons.getbootstrap.com/), which has the
       MIT license. Its license text is in src/lib/bootstrap-icons.license.txt, and
       THIRD-PARTY-NOTICES.md names the version the icons were copied from. To add an icon, copy
       the <path> elements of its SVG file as Bootstrap Icons publishes them, drawn in a box of
       16 by 16, into the table below under the icon's own name. The app has no .svg files and no
       icon font, so a site owner has no icon files to upload.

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

    var h = preact.h;

    // ### The Table of Icons ###

    // Each icon is the list of its <path> elements, as Bootstrap Icons publishes them: the d
    // attribute of each one, and its fill-rule when it has one. Every icon is drawn in a box
    // of 16 by 16 and filled with currentColor, which is the color of the text next to it.
    var ICONS = {
    'house-door': [
        { d: 'M8.354 1.146a.5.5 0 0 0-.708 0l-6 6A.5.5 0 0 0 1.5 7.5v7a.5.5 0 0 0 .5.5h4.5a.5.5 0 0 0 .5-.5v-4h2v4a.5.5 0 0 0 .5.5H14a.5.5 0 0 0 .5-.5v-7a.5.5 0 0 0-.146-.354L13 5.793V2.5a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v1.293zM2.5 14V7.707l5.5-5.5 5.5 5.5V14H10v-4a.5.5 0 0 0-.5-.5h-3a.5.5 0 0 0-.5.5v4z' }
    ],
    'people': [
        { d: 'M15 14s1 0 1-1-1-4-5-4-5 3-5 4 1 1 1 1zm-7.978-1L7 12.996c.001-.264.167-1.03.76-1.72C8.312 10.629 9.282 10 11 10c1.717 0 2.687.63 3.24 1.276.593.69.758 1.457.76 1.72l-.008.002-.014.002zM11 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4m3-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6.936 9.28a6 6 0 0 0-1.23-.247A7 7 0 0 0 5 9c-4 0-5 3-5 4q0 1 1 1h4.216A2.24 2.24 0 0 1 5 13c0-1.01.377-2.042 1.09-2.904.243-.294.526-.569.846-.816M4.92 10A5.5 5.5 0 0 0 4 13H1c0-.26.164-1.03.76-1.724.545-.636 1.492-1.256 3.16-1.275ZM1.5 5.5a3 3 0 1 1 6 0 3 3 0 0 1-6 0m3-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4' }
    ],
    'mortarboard': [
        { d: 'M8.211 2.047a.5.5 0 0 0-.422 0l-7.5 3.5a.5.5 0 0 0 .025.917l7.5 3a.5.5 0 0 0 .372 0L14 7.14V13a1 1 0 0 0-1 1v2h3v-2a1 1 0 0 0-1-1V6.739l.686-.275a.5.5 0 0 0 .025-.917zM8 8.46 1.758 5.965 8 3.052l6.242 2.913z' },
        { d: 'M4.176 9.032a.5.5 0 0 0-.656.327l-.5 1.7a.5.5 0 0 0 .294.605l4.5 1.8a.5.5 0 0 0 .372 0l4.5-1.8a.5.5 0 0 0 .294-.605l-.5-1.7a.5.5 0 0 0-.656-.327L8 10.466zm-.068 1.873.22-.748 3.496 1.311a.5.5 0 0 0 .352 0l3.496-1.311.22.748L8 12.46z' }
    ],
    'chat-left-text': [
        { d: 'M14 1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4.414A2 2 0 0 0 3 11.586l-2 2V2a1 1 0 0 1 1-1zM2 0a2 2 0 0 0-2 2v12.793a.5.5 0 0 0 .854.353l2.853-2.853A1 1 0 0 1 4.414 12H14a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2z' },
        { d: 'M3 3.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5M3 6a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9A.5.5 0 0 1 3 6m0 2.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5' }
    ],
    'calendar-event': [
        { d: 'M11 6.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5z' },
        { d: 'M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5M1 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4z' }
    ],
    'briefcase': [
        { d: 'M6.5 1A1.5 1.5 0 0 0 5 2.5V3H1.5A1.5 1.5 0 0 0 0 4.5v8A1.5 1.5 0 0 0 1.5 14h13a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 14.5 3H11v-.5A1.5 1.5 0 0 0 9.5 1zm0 1h3a.5.5 0 0 1 .5.5V3H6v-.5a.5.5 0 0 1 .5-.5m1.886 6.914L15 7.151V12.5a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5V7.15l6.614 1.764a1.5 1.5 0 0 0 .772 0M1.5 4h13a.5.5 0 0 1 .5.5v1.616L8.129 7.948a.5.5 0 0 1-.258 0L1 6.116V4.5a.5.5 0 0 1 .5-.5' }
    ],
    'calendar3': [
        { d: 'M14 0H2a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2M1 3.857C1 3.384 1.448 3 2 3h12c.552 0 1 .384 1 .857v10.286c0 .473-.448.857-1 .857H2c-.552 0-1-.384-1-.857z' },
        { d: 'M6.5 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m-9 3a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m-9 3a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2m3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2' }
    ],
    'folder2-open': [
        { d: 'M1 3.5A1.5 1.5 0 0 1 2.5 2h2.764c.958 0 1.76.56 2.311 1.184C7.985 3.648 8.48 4 9 4h4.5A1.5 1.5 0 0 1 15 5.5v.64c.57.265.94.876.856 1.546l-.64 5.124A2.5 2.5 0 0 1 12.733 15H3.266a2.5 2.5 0 0 1-2.481-2.19l-.64-5.124A1.5 1.5 0 0 1 1 6.14zM2 6h12v-.5a.5.5 0 0 0-.5-.5H9c-.964 0-1.71-.629-2.174-1.154C6.374 3.334 5.82 3 5.264 3H2.5a.5.5 0 0 0-.5.5zm-.367 1a.5.5 0 0 0-.496.562l.64 5.124A1.5 1.5 0 0 0 3.266 14h9.468a1.5 1.5 0 0 0 1.489-1.314l.64-5.124A.5.5 0 0 0 14.367 7z' }
    ],
    'bar-chart': [
        { d: 'M4 11H2v3h2zm5-4H7v7h2zm5-5v12h-2V2zm-2-1a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zM6 7a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zm-5 4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z' }
    ],
    'three-dots': [
        { d: 'M3 9.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3' }
    ],
    'gear': [
        { d: 'M8 4.754a3.246 3.246 0 1 0 0 6.492 3.246 3.246 0 0 0 0-6.492M5.754 8a2.246 2.246 0 1 1 4.492 0 2.246 2.246 0 0 1-4.492 0' },
        { d: 'M9.796 1.343c-.527-1.79-3.065-1.79-3.592 0l-.094.319a.873.873 0 0 1-1.255.52l-.292-.16c-1.64-.892-3.433.902-2.54 2.541l.159.292a.873.873 0 0 1-.52 1.255l-.319.094c-1.79.527-1.79 3.065 0 3.592l.319.094a.873.873 0 0 1 .52 1.255l-.16.292c-.892 1.64.901 3.434 2.541 2.54l.292-.159a.873.873 0 0 1 1.255.52l.094.319c.527 1.79 3.065 1.79 3.592 0l.094-.319a.873.873 0 0 1 1.255-.52l.292.16c1.64.893 3.434-.902 2.54-2.541l-.159-.292a.873.873 0 0 1 .52-1.255l.319-.094c1.79-.527 1.79-3.065 0-3.592l-.319-.094a.873.873 0 0 1-.52-1.255l.16-.292c.893-1.64-.902-3.433-2.541-2.54l-.292.159a.873.873 0 0 1-1.255-.52zm-2.633.283c.246-.835 1.428-.835 1.674 0l.094.319a1.873 1.873 0 0 0 2.693 1.115l.291-.16c.764-.415 1.6.42 1.184 1.185l-.159.292a1.873 1.873 0 0 0 1.116 2.692l.318.094c.835.246.835 1.428 0 1.674l-.319.094a1.873 1.873 0 0 0-1.115 2.693l.16.291c.415.764-.42 1.6-1.185 1.184l-.291-.159a1.873 1.873 0 0 0-2.693 1.116l-.094.318c-.246.835-1.428.835-1.674 0l-.094-.319a1.873 1.873 0 0 0-2.692-1.115l-.292.16c-.764.415-1.6-.42-1.184-1.185l.159-.291A1.873 1.873 0 0 0 1.945 8.93l-.319-.094c-.835-.246-.835-1.428 0-1.674l.319-.094A1.873 1.873 0 0 0 3.06 4.377l-.16-.292c-.415-.764.42-1.6 1.185-1.184l.292.159a1.873 1.873 0 0 0 2.692-1.115z' }
    ],
    'building': [
        { d: 'M4 2.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm3 0a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm3.5-.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zM4 5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zM7.5 5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zm2.5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zM4.5 8a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zm2.5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm3.5-.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5z' },
        { d: 'M2 1a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1zm11 0H3v14h3v-2.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 .5.5V15h3z' }
    ],
    'signpost-2': [
        { d: 'M7 1.414V2H2a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h5v1H2.5a1 1 0 0 0-.8.4L.725 8.7a.5.5 0 0 0 0 .6l.975 1.3a1 1 0 0 0 .8.4H7v5h2v-5h5a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1H9V6h4.5a1 1 0 0 0 .8-.4l.975-1.3a.5.5 0 0 0 0-.6L14.3 2.4a1 1 0 0 0-.8-.4H9v-.586a1 1 0 0 0-2 0M13.5 3l.75 1-.75 1H2V3zm.5 5v2H2.5l-.75-1 .75-1z' }
    ],
    'book': [
        { d: 'M1 2.828c.885-.37 2.154-.769 3.388-.893 1.33-.134 2.458.063 3.112.752v9.746c-.935-.53-2.12-.603-3.213-.493-1.18.12-2.37.461-3.287.811zm7.5-.141c.654-.689 1.782-.886 3.112-.752 1.234.124 2.503.523 3.388.893v9.923c-.918-.35-2.107-.692-3.287-.81-1.094-.111-2.278-.039-3.213.492zM8 1.783C7.015.936 5.587.81 4.287.94c-1.514.153-3.042.672-3.994 1.105A.5.5 0 0 0 0 2.5v11a.5.5 0 0 0 .707.455c.882-.4 2.303-.881 3.68-1.02 1.409-.142 2.59.087 3.223.877a.5.5 0 0 0 .78 0c.633-.79 1.814-1.019 3.222-.877 1.378.139 2.8.62 3.681 1.02A.5.5 0 0 0 16 13.5v-11a.5.5 0 0 0-.293-.455c-.952-.433-2.48-.952-3.994-1.105C10.413.809 8.985.936 8 1.783' }
    ],
    'envelope': [
        { d: 'M0 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v.217l7 4.2 7-4.2V4a1 1 0 0 0-1-1zm13 2.383-4.708 2.825L15 11.105zm-.034 6.876-5.64-3.471L8 9.583l-1.326-.795-5.64 3.47A1 1 0 0 0 2 13h12a1 1 0 0 0 .966-.741M1 11.105l4.708-2.897L1 5.383z' }
    ],
    'clipboard-check': [
        { fillRule: 'evenodd', d: 'M10.854 7.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 9.793l2.646-2.647a.5.5 0 0 1 .708 0' },
        { d: 'M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z' },
        { d: 'M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z' }
    ],
    'diagram-3': [
        { fillRule: 'evenodd', d: 'M6 3.5A1.5 1.5 0 0 1 7.5 2h1A1.5 1.5 0 0 1 10 3.5v1A1.5 1.5 0 0 1 8.5 6v1H14a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-1 0V8h-5v.5a.5.5 0 0 1-1 0V8h-5v.5a.5.5 0 0 1-1 0v-1A.5.5 0 0 1 2 7h5.5V6A1.5 1.5 0 0 1 6 4.5zM8.5 5a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5zM0 11.5A1.5 1.5 0 0 1 1.5 10h1A1.5 1.5 0 0 1 4 11.5v1A1.5 1.5 0 0 1 2.5 14h-1A1.5 1.5 0 0 1 0 12.5zm1.5-.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zm4.5.5A1.5 1.5 0 0 1 7.5 10h1a1.5 1.5 0 0 1 1.5 1.5v1A1.5 1.5 0 0 1 8.5 14h-1A1.5 1.5 0 0 1 6 12.5zm1.5-.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zm4.5.5a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5zm1.5-.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5z' }
    ],
    'person-plus': [
        { d: 'M6 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 8c0 1-1 1-1 1H1s-1 0-1-1 1-4 6-4 6 3 6 4m-1-.004c-.001-.246-.154-.986-.832-1.664C9.516 10.68 8.289 10 6 10s-3.516.68-4.168 1.332c-.678.678-.83 1.418-.832 1.664z' },
        { fillRule: 'evenodd', d: 'M13.5 5a.5.5 0 0 1 .5.5V7h1.5a.5.5 0 0 1 0 1H14v1.5a.5.5 0 0 1-1 0V8h-1.5a.5.5 0 0 1 0-1H13V5.5a.5.5 0 0 1 .5-.5' }
    ],
    'box-arrow-in-down': [
        { fillRule: 'evenodd', d: 'M3.5 6a.5.5 0 0 0-.5.5v8a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5v-8a.5.5 0 0 0-.5-.5h-2a.5.5 0 0 1 0-1h2A1.5 1.5 0 0 1 14 6.5v8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 14.5v-8A1.5 1.5 0 0 1 3.5 5h2a.5.5 0 0 1 0 1z' },
        { fillRule: 'evenodd', d: 'M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708z' }
    ],
    'grid-3x3': [
        { d: 'M0 1.5A1.5 1.5 0 0 1 1.5 0h13A1.5 1.5 0 0 1 16 1.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 0 14.5zM1.5 1a.5.5 0 0 0-.5.5V5h4V1zM5 6H1v4h4zm1 4h4V6H6zm-1 1H1v3.5a.5.5 0 0 0 .5.5H5zm1 0v4h4v-4zm5 0v4h3.5a.5.5 0 0 0 .5-.5V11zm0-1h4V6h-4zm0-5h4V1.5a.5.5 0 0 0-.5-.5H11zm-1 0V1H6v4z' }
    ],
    'list-check': [
        { fillRule: 'evenodd', d: 'M5 11.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5M3.854 2.146a.5.5 0 0 1 0 .708l-1.5 1.5a.5.5 0 0 1-.708 0l-.5-.5a.5.5 0 1 1 .708-.708L2 3.293l1.146-1.147a.5.5 0 0 1 .708 0m0 4a.5.5 0 0 1 0 .708l-1.5 1.5a.5.5 0 0 1-.708 0l-.5-.5a.5.5 0 1 1 .708-.708L2 7.293l1.146-1.147a.5.5 0 0 1 .708 0m0 4a.5.5 0 0 1 0 .708l-1.5 1.5a.5.5 0 0 1-.708 0l-.5-.5a.5.5 0 0 1 .708-.708l.146.147 1.146-1.147a.5.5 0 0 1 .708 0' }
    ],
    'check2-square': [
        { d: 'M3 14.5A1.5 1.5 0 0 1 1.5 13V3A1.5 1.5 0 0 1 3 1.5h8a.5.5 0 0 1 0 1H3a.5.5 0 0 0-.5.5v10a.5.5 0 0 0 .5.5h10a.5.5 0 0 0 .5-.5V8a.5.5 0 0 1 1 0v5a1.5 1.5 0 0 1-1.5 1.5z' },
        { d: 'm8.354 10.354 7-7a.5.5 0 0 0-.708-.708L8 9.293 5.354 6.646a.5.5 0 1 0-.708.708l3 3a.5.5 0 0 0 .708 0' }
    ],
    'box-arrow-in-right': [
        { fillRule: 'evenodd', d: 'M6 3.5a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v9a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-2a.5.5 0 0 0-1 0v2A1.5 1.5 0 0 0 6.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 14.5 2h-8A1.5 1.5 0 0 0 5 3.5v2a.5.5 0 0 0 1 0z' },
        { fillRule: 'evenodd', d: 'M11.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 1 0-.708.708L10.293 7.5H1.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708z' }
    ],
    'person-badge': [
        { d: 'M6.5 2a.5.5 0 0 0 0 1h3a.5.5 0 0 0 0-1zM11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0' },
        { d: 'M4.5 0A2.5 2.5 0 0 0 2 2.5V14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V2.5A2.5 2.5 0 0 0 11.5 0zM3 2.5A1.5 1.5 0 0 1 4.5 1h7A1.5 1.5 0 0 1 13 2.5v10.795a4.2 4.2 0 0 0-.776-.492C11.392 12.387 10.063 12 8 12s-3.392.387-4.224.803a4.2 4.2 0 0 0-.776.492z' }
    ],
    'ui-radios': [
        { d: 'M7 2.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5zM0 12a3 3 0 1 1 6 0 3 3 0 0 1-6 0m7-1.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5zm0-5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m0 8a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5M3 1a3 3 0 1 0 0 6 3 3 0 0 0 0-6m0 4.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3' }
    ],
    'bell': [
        { d: 'M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2M8 1.918l-.797.161A4 4 0 0 0 4 6c0 .628-.134 2.197-.459 3.742-.16.767-.376 1.566-.663 2.258h10.244c-.287-.692-.502-1.49-.663-2.258C12.134 8.197 12 6.628 12 6a4 4 0 0 0-3.203-3.92zM14.22 12c.223.447.481.801.78 1H1c.299-.199.557-.553.78-1C2.68 10.2 3 6.88 3 6c0-2.42 1.72-4.44 4.005-4.901a1 1 0 1 1 1.99 0A5 5 0 0 1 13 6c0 .88.32 4.2 1.22 6' }
    ],
    'trash': [
        { d: 'M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z' },
        { d: 'M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z' }
    ],
    'tags': [
        { d: 'M3 2v4.586l7 7L14.586 9l-7-7zM2 2a1 1 0 0 1 1-1h4.586a1 1 0 0 1 .707.293l7 7a1 1 0 0 1 0 1.414l-4.586 4.586a1 1 0 0 1-1.414 0l-7-7A1 1 0 0 1 2 6.586z' },
        { d: 'M5.5 5a.5.5 0 1 1 0-1 .5.5 0 0 1 0 1m0 1a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M1 7.086a1 1 0 0 0 .293.707L8.75 15.25l-.043.043a1 1 0 0 1-1.414 0l-7-7A1 1 0 0 1 0 7.586V3a1 1 0 0 1 1-1z' }
    ],
    'at': [
        { d: 'M13.106 7.222c0-2.967-2.249-5.032-5.482-5.032-3.35 0-5.646 2.318-5.646 5.702 0 3.493 2.235 5.708 5.762 5.708.862 0 1.689-.123 2.304-.335v-.862c-.43.199-1.354.328-2.29.328-2.926 0-4.813-1.88-4.813-4.798 0-2.844 1.921-4.881 4.594-4.881 2.735 0 4.608 1.688 4.608 4.156 0 1.682-.554 2.769-1.416 2.769-.492 0-.772-.28-.772-.76V5.206H8.923v.834h-.11c-.266-.595-.881-.964-1.6-.964-1.4 0-2.378 1.162-2.378 2.823 0 1.737.957 2.906 2.379 2.906.8 0 1.415-.39 1.709-1.087h.11c.081.67.703 1.148 1.503 1.148 1.572 0 2.57-1.415 2.57-3.643zm-7.177.704c0-1.197.54-1.907 1.456-1.907.93 0 1.524.738 1.524 1.907S8.308 9.84 7.371 9.84c-.895 0-1.442-.725-1.442-1.914' }
    ],
    'lightning': [
        { d: 'M5.52.359A.5.5 0 0 1 6 0h4a.5.5 0 0 1 .474.658L8.694 6H12.5a.5.5 0 0 1 .395.807l-7 9a.5.5 0 0 1-.873-.454L6.823 9.5H3.5a.5.5 0 0 1-.48-.641zM6.374 1 4.168 8.5H7.5a.5.5 0 0 1 .478.647L6.78 13.04 11.478 7H8a.5.5 0 0 1-.474-.658L9.306 1z' }
    ],
    'arrow-bar-left': [
        { fillRule: 'evenodd', d: 'M12.5 15a.5.5 0 0 1-.5-.5v-13a.5.5 0 0 1 1 0v13a.5.5 0 0 1-.5.5M10 8a.5.5 0 0 1-.5.5H3.707l2.147 2.146a.5.5 0 0 1-.708.708l-3-3a.5.5 0 0 1 0-.708l3-3a.5.5 0 1 1 .708.708L3.707 7.5H9.5a.5.5 0 0 1 .5.5' }
    ],
    'arrow-bar-right': [
        { fillRule: 'evenodd', d: 'M6 8a.5.5 0 0 0 .5.5h5.793l-2.147 2.146a.5.5 0 0 0 .708.708l3-3a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L12.293 7.5H6.5A.5.5 0 0 0 6 8m-2.5 7a.5.5 0 0 1-.5-.5v-13a.5.5 0 0 1 1 0v13a.5.5 0 0 1-.5.5' }
    ],
    'list': [
        { fillRule: 'evenodd', d: 'M2.5 12a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5m0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5' }
    ],
    'x-lg': [
        { d: 'M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8z' }
    ],
    'chevron-down': [
        { fillRule: 'evenodd', d: 'M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708' }
    ],
    'box-arrow-up-right': [
        { fillRule: 'evenodd', d: 'M8.636 3.5a.5.5 0 0 0-.5-.5H1.5A1.5 1.5 0 0 0 0 4.5v10A1.5 1.5 0 0 0 1.5 16h10a1.5 1.5 0 0 0 1.5-1.5V7.864a.5.5 0 0 0-1 0V14.5a.5.5 0 0 1-.5.5h-10a.5.5 0 0 1-.5-.5v-10a.5.5 0 0 1 .5-.5h6.636a.5.5 0 0 0 .5-.5' },
        { fillRule: 'evenodd', d: 'M16 .5a.5.5 0 0 0-.5-.5h-5a.5.5 0 0 0 0 1h3.793L6.146 9.146a.5.5 0 1 0 .708.708L15 1.707V5.5a.5.5 0 0 0 1 0z' }
    ],
    'info-circle': [
        { d: 'M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16' },
        { d: 'm8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0' }
    ],
    'check-circle': [
        { d: 'M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16' },
        { d: 'm10.97 4.97-.02.022-3.473 4.425-2.093-2.094a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-1.071-1.05' }
    ],
    'exclamation-triangle': [
        { d: 'M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z' },
        { d: 'M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z' }
    ],
    'x-circle': [
        { d: 'M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16' },
        { d: 'M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708' }
    ],
    'arrow-down-up': [
        { fillRule: 'evenodd', d: 'M11.5 15a.5.5 0 0 0 .5-.5V2.707l3.146 3.147a.5.5 0 0 0 .708-.708l-4-4a.5.5 0 0 0-.708 0l-4 4a.5.5 0 1 0 .708.708L11 2.707V14.5a.5.5 0 0 0 .5.5m-7-14a.5.5 0 0 1 .5.5v11.793l3.146-3.147a.5.5 0 0 1 .708.708l-4 4a.5.5 0 0 1-.708 0l-4-4a.5.5 0 0 1 .708-.708L4 13.293V1.5a.5.5 0 0 1 .5-.5' }
    ],
    'arrow-up': [
        { fillRule: 'evenodd', d: 'M8 15a.5.5 0 0 0 .5-.5V2.707l3.146 3.147a.5.5 0 0 0 .708-.708l-4-4a.5.5 0 0 0-.708 0l-4 4a.5.5 0 1 0 .708.708L7.5 2.707V14.5a.5.5 0 0 0 .5.5' }
    ],
    'arrow-down': [
        { fillRule: 'evenodd', d: 'M8 1a.5.5 0 0 1 .5.5v11.793l3.146-3.147a.5.5 0 0 1 .708.708l-4 4a.5.5 0 0 1-.708 0l-4-4a.5.5 0 0 1 .708-.708L7.5 13.293V1.5A.5.5 0 0 1 8 1' }
    ],
    'circle': [
        { d: 'M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16' }
    ],
    'arrow-repeat': [
        { d: 'M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41m-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9' },
        { fillRule: 'evenodd', d: 'M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5 5 0 0 0 8 3M3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9z' }
    ],
    'dash-circle': [
        { d: 'M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16' },
        { d: 'M4 8a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7A.5.5 0 0 1 4 8' }
    ]
    };

    // ### Draw an Icon ###

    // The names that already have their line in the browser console, so a screen that draws
    // the same missing icon for every row gets one line.
    var warnedNames = {};

    // Tells the console once about an icon name that is not in the table. The line has the name
    // only when it has the form of an icon name, because the name comes from the app's own code.
    function warnOnce(name) {
        var shown = typeof name === 'string' && /^[a-z0-9-]{1,64}$/.test(name) ? name : '(not a name)';
        if (warnedNames[shown]) { return; }
        warnedNames[shown] = true;
        console.error('TrackMaster.ui.icon was asked for an icon that is not in its table: ' + shown + '.');
    }

    /**
     * Gives the element for one icon from the table of icons, for a screen to put next to a
     * label or inside a button. The icon is hidden from screen readers, because the label next
     * to it says the same thing. A button that shows only an icon must have its name as text for
     * screen readers, such as in a span with the class tm-vh.
     * @param {string} name The icon's name in Bootstrap Icons, such as person-plus.
     * @param {Object} [options]
     * @param {string} [options.class] More class names for the svg element, after tm-icon.
     * @returns {(Object|null)} The description of the svg element that Preact draws, or null
     *     when the name is not in the table. The browser console then gets one line with the
     *     name, because an icon name comes from the app's own code and never from a person.
     */
    function icon(name, options) {
        if (!Object.prototype.hasOwnProperty.call(ICONS, name)) {
            warnOnce(name);
            return null;
        }
        var opts = options || {};
        return h('svg', {
            class: 'tm-icon' + (opts.class ? ' ' + opts.class : ''),
            xmlns: 'http://www.w3.org/2000/svg',
            width: 16,
            height: 16,
            fill: 'currentColor',
            viewBox: '0 0 16 16',
            'aria-hidden': 'true',
            focusable: 'false'
        }, ICONS[name].map(function (path, index) {
            return h('path', { key: index, 'fill-rule': path.fillRule, d: path.d });
        }));
    }

    /**
     * Says whether the table of icons has an icon with a name.
     * @param {string} name The icon's name.
     * @returns {boolean} True when the table has it.
     */
    function hasIcon(name) {
        return Object.prototype.hasOwnProperty.call(ICONS, name);
    }

    /**
     * Gives the names of every icon in the table, in the order of the table.
     * @returns {Array<string>} The names, such as house-door.
     */
    function iconNames() {
        return Object.keys(ICONS);
    }

    TrackMaster.ui.icon = icon;
    TrackMaster.ui.hasIcon = hasIcon;
    TrackMaster.ui.iconNames = iconNames;
})();

/*
This file is part of TrackMaster
src/app/parts/screens.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-14
Last Modified: 2026-12-14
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
        var order = screen.order === undefined ? 0 : screen.order;
        if (typeof order !== 'number' || !isFinite(order)) { throw wrongEntry('the order must be a number.'); }
        if (screen.file !== undefined && (typeof screen.file !== 'string' || !FILE_NAME.test(screen.file))) {
            throw wrongEntry('the file must be the name of a file in the scripts folder, such as trackmaster-migration.js.');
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
            icon: screen.icon,
            place: place,
            order: order,
            siteOwnersOnly: screen.siteOwnersOnly === true,
            file: screen.file,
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
        { address: 'organizations', title: 'Organizations', icon: 'building', place: 'more', order: 10, phase: 3 },
        { address: 'referrals', title: 'Referrals', icon: 'signpost-2', place: 'more', order: 20, phase: 4 },
        { address: 'publications', title: 'Publications', icon: 'book', place: 'more', order: 30, phase: 7 },
        { address: 'email-tracker', title: 'Email tracker', icon: 'envelope', place: 'more', order: 40, phase: 11 },
        { address: 'form-review', title: 'Form review', icon: 'clipboard-check', place: 'more', order: 50, phase: 8 },
        { address: 'groups', title: 'Groups and communities', icon: 'diagram-3', place: 'more', order: 60, phase: 7 },
        { address: 'add-people', title: 'Add people in bulk', icon: 'person-plus', place: 'more', order: 70, phase: 6 },
        { address: 'import', title: 'Import', icon: 'box-arrow-in-down', place: 'more', order: 80, phase: 6 },
        { address: 'grid-entry', title: 'Grid entry', icon: 'grid-3x3', place: 'more', order: 90, phase: 6 },
        { address: 'settings/list-setup', title: 'List setup', icon: 'list-check', place: 'settings', order: 10, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/site-check', title: 'Site check', icon: 'check2-square', place: 'settings', order: 20, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/migration', title: 'Migration from TrackMaster 1.0', icon: 'box-arrow-in-right', place: 'settings', order: 30, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/teams', title: 'Teams', icon: 'person-badge', place: 'settings', order: 40, siteOwnersOnly: true, phase: 11 },
        { address: 'settings/field-settings', title: 'Field settings', icon: 'ui-radios', place: 'settings', order: 50, siteOwnersOnly: true, phase: 11 },
        { address: 'settings/reminder-rules', title: 'Reminder rules', icon: 'bell', place: 'settings', order: 60, siteOwnersOnly: true, phase: 8 },
        { address: 'settings/cleanup', title: 'Cleanup', icon: 'trash', place: 'settings', order: 70, siteOwnersOnly: true, phase: 8 },
        { address: 'settings/research-terms-and-tags', title: 'Research terms and tags', icon: 'tags', place: 'settings', order: 80, siteOwnersOnly: true, phase: 7 },
        { address: 'settings/email-address-endings', title: 'Email address endings', icon: 'at', place: 'settings', order: 90, siteOwnersOnly: true, phase: 6 },
        { address: 'settings/automation-requests', title: 'Automation requests', icon: 'lightning', place: 'settings', order: 100, siteOwnersOnly: true, phase: 11 }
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

/*
This file is part of TrackMaster
src/app/parts/ui.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The shell of the app and its shared parts, as Preact components. The shell is
         TrackMaster.ui.App, which the entry point shows: the sidebar with a button for each main
         screen, the top bar with the signed-in person, and the screen that the browser's address
         names. The shared parts are the dialog, the side panel, the message, the table, the
         boxes of a form, the menu button, the tabs, and the progress list for a long job.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       A component describes what to show with preact.h. It never builds, changes, or removes
       elements itself. The one thing a component does to an element is to move the keyboard
       focus to it, which is how a screen reader learns that a screen or a panel opened.
       Every value from SharePoint goes through TrackMaster.core.text before it is shown.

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

    var h = preact.h;
    var Fragment = preact.Fragment;
    var useState = preactHooks.useState;
    var useEffect = preactHooks.useEffect;
    var useRef = preactHooks.useRef;
    var useId = preactHooks.useId;
    var core = TrackMaster.core;
    var screens = TrackMaster.screens;
    var icon = TrackMaster.ui.icon;
    var text = core.text;

    // ### Load Configuration ###

    // What a person reads when the app cannot start and the failure has no message of its own.
    var START_FAILED_MESSAGE = 'TrackMaster could not start. Reload this page. If this message shows again, ' +
        'contact your administrator.';
    // The name of the choice that keeps the width of the sidebar, in TrackMaster.core.profile,
    // and its two values.
    var SIDEBAR_CHOICE = 'sidebar';
    var SIDEBAR_NARROW = 'narrow';
    var SIDEBAR_WIDE = 'wide';
    // The window width under which the sidebar becomes a Menu button, as the style sheet has it.
    // 48rem is 768 pixels at the usual text size, and 384 pixels when the text size is 200%.
    var NARROW_WINDOW = '(max-width: 47.99rem)';
    // The id of the element that holds the screen. The skip button moves the focus to it.
    var MAIN_ID = 'tm-main';
    // The id of the sidebar, which the Menu button names in aria-controls.
    var SIDEBAR_ID = 'tm-side';
    // The kinds of message, with the icon and the word a screen reader gets before the text.
    var MESSAGE_KINDS = {
        info: { icon: 'info-circle', word: 'Note', className: '' },
        done: { icon: 'check-circle', word: 'Done', className: 'tm-callout-green' },
        warning: { icon: 'exclamation-triangle', word: 'Warning', className: 'tm-callout-warn' },
        error: { icon: 'x-circle', word: 'Error', className: 'tm-callout-red' }
    };
    // The states of a step in the progress list, with the icon and the word a screen reader gets.
    var STEP_STATES = {
        waiting: { icon: 'circle', word: 'Waiting' },
        running: { icon: 'arrow-repeat', word: 'Running' },
        done: { icon: 'check-circle', word: 'Done' },
        failed: { icon: 'x-circle', word: 'Failed' },
        skipped: { icon: 'dash-circle', word: 'Skipped' }
    };
    // The kinds of box that Field draws. Any other kind is drawn as a text box.
    var FIELD_TYPES = ['text', 'email', 'url', 'tel', 'number', 'date', 'search', 'password', 'select', 'textarea', 'checkbox'];

    // ### Small Helpers ###

    // Returns the line that says which copy of TrackMaster this is, such as
    // "Version 2.0-beta1, build 1a2b3c4d5e6f". A copy that the build did not write has no build code.
    function versionLine() {
        var line = 'Version ' + text(TrackMaster.version);
        if (TrackMaster.build) { line += ', build ' + text(TrackMaster.build); }
        return line;
    }

    // Moves the keyboard focus to an element, when there is one and it is still on the page.
    function focusElement(element) {
        if (element && typeof element.focus === 'function' && document.contains(element)) { element.focus(); }
    }

    // Joins class names, leaving out the empty ones.
    function classes() {
        return Array.prototype.filter.call(arguments, function (name) { return !!name; }).join(' ');
    }

    // The link that the two fixed messages end with.
    function goToHome() {
        return h('p', null, h('a', { href: screens.href(screens.home) }, 'Go to Home'));
    }

    // ### The Fixed Screens ###

    /**
     * The screen for an entry that is not built yet. It shows the entry's title and the phase
     * the screen is planned for.
     * @param {Object} props
     * @param {Object} props.entry The entry of the table of screens, with its phase.
     * @returns {Object} The description that Preact draws.
     */
    function NotBuilt(props) {
        return h(Fragment, null,
            h('h1', null, text(props.entry.title)),
            h('p', null, 'This screen is not built yet. It is planned for phase ' + text(props.entry.phase) + '.')
        );
    }

    // The screen for an address that names no screen. It never shows the address.
    function NoScreen() {
        return h(Fragment, null,
            h('h1', null, 'Screen not found'),
            h('p', null, 'TrackMaster has no screen at this address.'),
            goToHome()
        );
    }

    // The screen for a site owners' address that someone else opened.
    function OwnersOnly() {
        return h(Fragment, null,
            h('h1', null, 'Site owners only'),
            h('p', null, 'Only site owners can open this screen.'),
            goToHome()
        );
    }

    /**
     * A screen that lists the entries of one place as links, such as More and Settings in
     * phase 1. An entry for site owners only is left out for everyone else.
     * @param {Object} props
     * @param {string} props.title The screen's title.
     * @param {string} props.place The place whose entries are listed: more or settings.
     * @param {{isSiteOwner: boolean}} props.person The signed-in person.
     * @returns {Object} The description that Preact draws.
     */
    function LinkList(props) {
        var items = screens.entries(props.place).filter(function (entry) {
            return !entry.siteOwnersOnly || props.person.isSiteOwner === true;
        });
        return h(Fragment, null,
            h('h1', null, text(props.title)),
            items.length === 0 ? h('p', null, 'There is nothing here yet.') :
                h('ul', { class: 'tm-links' }, items.map(function (entry) {
                    return h('li', { key: entry.address },
                        h('a', { href: screens.href(entry.address) }, entry.icon ? icon(entry.icon) : null, text(entry.title)));
                }))
        );
    }

    function MoreScreen(props) {
        return h(LinkList, { title: 'More', place: 'more', person: props.person });
    }

    function SettingsScreen(props) {
        return h(LinkList, { title: 'Settings', place: 'settings', person: props.person });
    }

    // ### The Screen That the Address Names ###

    /**
     * Shows the screen that the browser's address names: the fixed message for an address
     * that names no screen, the fixed message for a site owners' screen that someone else
     * opened, the "not built yet" screen, or the entry's own view. A view that needs a file
     * shows while the file loads.
     * @param {Object} props
     * @param {{address: string, entry: (Object|null), parts: Array<string>}} props.current
     *     What TrackMaster.screens.current gave.
     * @param {Object} props.person The signed-in person, as TrackMaster.core.me gives them.
     * @returns {Object} The description that Preact draws.
     */
    function ScreenView(props) {
        var current = props.current;
        var entry = current.entry;
        var person = props.person;
        var mayOpen = entry && (!entry.siteOwnersOnly || person.isSiteOwner === true);
        var neededFile = mayOpen && entry.view && entry.file ? entry.file : null;
        // The file the view needs, and whether it is loading, loaded, or failed to load.
        var fileState = useState({ file: null, status: 'none', message: '' });
        var file = fileState[0];
        var setFile = fileState[1];

        useEffect(function () {
            if (!neededFile) { return undefined; }
            var isShown = true;
            setFile({ file: neededFile, status: 'loading', message: '' });
            TrackMaster.loadFile(neededFile).then(function () {
                if (isShown) { setFile({ file: neededFile, status: 'loaded', message: '' }); }
            }, function (error) {
                if (!isShown) { return; }
                var message = error && typeof error.userMessage === 'string' && error.userMessage ? error.userMessage : START_FAILED_MESSAGE;
                setFile({ file: neededFile, status: 'failed', message: message });
            });
            return function () { isShown = false; };
        }, [neededFile]);

        if (!entry) { return h(NoScreen); }
        if (!mayOpen) { return h(OwnersOnly); }
        if (!entry.view) { return h(NotBuilt, { entry: entry }); }
        if (neededFile && (file.file !== neededFile || file.status === 'loading')) {
            return h('p', { role: 'status' }, 'TrackMaster is loading ' + text(entry.title) + '.');
        }
        if (neededFile && file.status === 'failed') {
            return h(Fragment, null,
                h('h1', null, text(entry.title)),
                h(Message, { kind: 'error' }, text(file.message)));
        }
        return h(entry.view, { address: current.address, parts: current.parts, person: person, entry: entry });
    }

    // ### The Sidebar and the Top Bar ###

    // One link of the sidebar: the icon and the title, with the title shown as a tooltip when
    // the sidebar is narrow.
    function SidebarLink(props) {
        var entry = props.entry;
        return h('li', null,
            h('a', {
                href: screens.href(entry.address),
                'aria-current': screens.isOpen(entry, props.address) ? 'page' : null
            }, entry.icon ? icon(entry.icon) : null, h('span', { class: 'tm-nav-label' }, text(entry.title))));
    }

    /**
     * The sidebar: the name TrackMaster and the site's title at its top, a link for each main
     * screen, and Settings at its bottom for site owners. In a narrow window it opens as a
     * drawer from the Menu button, with a Close button.
     * @param {Object} props
     * @param {Object} props.person The signed-in person.
     * @param {string} props.siteTitle The site's title, or '' before it is read.
     * @param {string} props.address The address that is open.
     * @param {boolean} props.narrow True when the sidebar shows icons only.
     * @param {Function} props.onWidth Called with true to make the sidebar narrow and false to make it wide.
     * @param {Function} props.onClose Called when the person closes the drawer.
     * @param {Object} props.closeRef The ref that gets the Close button, so the shell can focus it.
     * @returns {Object} The description that Preact draws.
     */
    function Sidebar(props) {
        var person = props.person;
        var mainEntries = screens.entries('sidebar').filter(function (entry) {
            return entry.address !== 'settings' && (!entry.siteOwnersOnly || person.isSiteOwner === true);
        });
        var settingsEntry = screens.find('settings');
        var showsSettings = settingsEntry && (!settingsEntry.siteOwnersOnly || person.isSiteOwner === true);
        var widthLabel = props.narrow ? 'Expand sidebar' : 'Collapse sidebar';

        return h('nav', { class: 'tm-side', id: SIDEBAR_ID, 'aria-label': 'TrackMaster screens' },
            h('div', { class: 'tm-side-inner' },
                h('div', { class: 'tm-brand' },
                    h('span', { class: 'tm-brand-mark', 'aria-hidden': 'true' }, 'TM'),
                    h('span', { class: 'tm-brand-text' },
                        h('span', { class: 'tm-brand-name' }, 'TrackMaster'),
                        props.siteTitle ? h('span', { class: 'tm-brand-sub' }, props.siteTitle) : null),
                    h('button', {
                        type: 'button', class: 'tm-btn tm-btn-small tm-side-close', ref: props.closeRef, onClick: props.onClose
                    }, icon('x-lg'), 'Close', h('span', { class: 'tm-vh' }, ' menu'))),
                h('ul', { class: 'tm-nav' }, mainEntries.map(function (entry) {
                    return h(SidebarLink, { key: entry.address, entry: entry, address: props.address });
                })),
                h('ul', { class: 'tm-nav tm-nav-bottom' },
                    showsSettings ? h(SidebarLink, { entry: settingsEntry, address: props.address }) : null,
                    h('li', null,
                        h('button', {
                            type: 'button', class: 'tm-side-width', onClick: function () { props.onWidth(!props.narrow); }
                        }, props.narrow ? icon('arrow-bar-right') : icon('arrow-bar-left'), h('span', { class: 'tm-nav-label' }, widthLabel))))));
    }

    /**
     * Shows who is signed in: the person's picture and their name. Every value from SharePoint
     * is shown as text.
     * @param {Object} props
     * @param {{name: string, account: string, picture: string}} props.person The signed-in
     *     person, as TrackMaster.core.me gives them.
     * @returns {Object} The description that Preact draws.
     */
    function SignedInPerson(props) {
        var person = props.person;
        // False once the picture did not load. The picture is then left out, so the page shows
        // no broken image. A person with no picture in SharePoint still has a name.
        var pictureState = useState(true);
        var showsPicture = pictureState[0];
        var setShowsPicture = pictureState[1];
        // A person whose display name is empty, or only spaces, is shown by their sign-in name.
        var name = text(person.name).trim() || text(person.account).trim();
        var picture = text(person.picture);

        return h('div', { class: 'tm-person' },
            // The alt text is empty, because the person's name is in the text next to the picture.
            showsPicture && picture ? h('img', {
                class: 'tm-person-picture', src: picture, alt: '', width: 32, height: 32,
                onError: function () { setShowsPicture(false); }
            }) : null,
            h('span', { class: 'tm-person-text' },
                h('span', { class: 'tm-vh' }, 'Signed in as '),
                h('span', { class: 'tm-person-name' }, name))
        );
    }

    // The top bar: the Menu button and the name TrackMaster, which show in a narrow window
    // only, and the signed-in person.
    function TopBar(props) {
        return h('div', { class: 'tm-top' },
            h('div', { class: 'tm-top-row' },
                h('button', {
                    type: 'button', class: 'tm-btn tm-menu-btn', ref: props.menuRef,
                    'aria-expanded': props.menuOpen ? 'true' : 'false', 'aria-controls': SIDEBAR_ID, onClick: props.onMenuOpen
                }, icon('list'), 'Menu'),
                h('span', { class: 'tm-top-brand' }, 'TrackMaster'),
                h('div', { class: 'tm-top-right' }, h(SignedInPerson, { person: props.person }))));
    }

    // ### The Shell ###

    /**
     * The shell around every screen: the sidebar, the top bar, the screen that the browser's
     * address names, and the version line. It keeps the width of the sidebar as a choice of
     * the person, opens the sidebar as a drawer in a narrow window, and moves the keyboard
     * focus to the screen when the address changes, so a screen reader reads the new screen.
     * @param {Object} props
     * @param {Object} props.person The signed-in person, as TrackMaster.core.me gives them.
     * @returns {Object} The description that Preact draws.
     */
    function Shell(props) {
        var person = props.person;
        var currentState = useState(screens.current());
        var current = currentState[0];
        var setCurrent = currentState[1];
        var narrowState = useState(false);
        var narrow = narrowState[0];
        var setNarrow = narrowState[1];
        var menuState = useState(false);
        var menuOpen = menuState[0];
        var setMenuOpen = menuState[1];
        var titleState = useState('');
        var siteTitle = titleState[0];
        var setSiteTitle = titleState[1];
        var mainRef = useRef(null);
        var menuRef = useRef(null);
        var closeRef = useRef(null);
        var sidebarRef = useRef(null);
        // The address that was open before, so the focus moves only when it changes.
        var openedRef = useRef(null);

        // The screen follows the browser's address and the table of screens.
        useEffect(function () {
            return screens.onChange(function () {
                setCurrent(screens.current());
                setMenuOpen(false);
            });
        }, []);

        // The person's choice of width, and the site's title, from SharePoint and the browser.
        useEffect(function () {
            var isShown = true;
            core.profile.get(SIDEBAR_CHOICE).then(function (value) {
                if (isShown && value === SIDEBAR_NARROW) { setNarrow(true); }
            }, function () { /* The sidebar stays wide. The failure has its line in the console. */ });
            core.siteTitle().then(function (title) {
                if (isShown) { setSiteTitle(title); }
            }, function () { /* The sidebar shows the name TrackMaster alone. The failure has its line in the console. */ });
            return function () { isShown = false; };
        }, []);

        // When the address changes, the focus moves to the screen. Not when the page opens,
        // because the person may be reading the SharePoint page around the app.
        useEffect(function () {
            if (openedRef.current === null) {
                openedRef.current = current.address;
                return;
            }
            if (openedRef.current === current.address) { return; }
            openedRef.current = current.address;
            focusElement(mainRef.current);
        }, [current.address]);

        // The drawer takes the focus when it opens. When the window becomes wide, the drawer closes.
        useEffect(function () {
            if (!menuOpen) { return undefined; }
            focusElement(closeRef.current);
            var query = window.matchMedia(NARROW_WINDOW);
            function onWindowChange() { if (!query.matches) { setMenuOpen(false); } }
            query.addEventListener('change', onWindowChange);
            return function () { query.removeEventListener('change', onWindowChange); };
        }, [menuOpen]);

        // Closes the drawer. The focus goes back to the Menu button first, because the drawer is
        // about to be hidden, and the browser would otherwise drop the focus.
        function closeDrawer() {
            if (sidebarRef.current && sidebarRef.current.contains(document.activeElement)) { focusElement(menuRef.current); }
            setMenuOpen(false);
        }

        function onWidth(makeNarrow) {
            setNarrow(makeNarrow);
            core.profile.set(SIDEBAR_CHOICE, makeNarrow ? SIDEBAR_NARROW : SIDEBAR_WIDE)
                .then(null, function () { /* The choice is kept for this page only. The failure has its line in the console. */ });
        }

        function onSidebarKeyDown(event) {
            if (event.key === 'Escape' && menuOpen) {
                event.preventDefault();
                closeDrawer();
            }
        }

        return h('div', { class: classes('tm-shell', narrow && 'tm-shell-narrow', menuOpen && 'tm-menu-open') },
            h('button', { type: 'button', class: 'tm-skip', onClick: function () { focusElement(mainRef.current); } }, 'Skip to the screen'),
            h('div', { class: 'tm-side-holder', ref: sidebarRef, onKeyDown: onSidebarKeyDown },
                h(Sidebar, {
                    person: person, siteTitle: siteTitle, address: current.address, narrow: narrow,
                    onWidth: onWidth, onClose: closeDrawer, closeRef: closeRef
                })),
            menuOpen ? h('button', {
                type: 'button', class: 'tm-backdrop', tabindex: -1, 'aria-label': 'Close menu', onClick: closeDrawer
            }) : null,
            h(TopBar, { person: person, menuOpen: menuOpen, menuRef: menuRef, onMenuOpen: function () { setMenuOpen(true); } }),
            h('div', { class: 'tm-main', id: MAIN_ID, tabindex: -1, ref: mainRef },
                h(ScreenView, { current: current, person: person }),
                h('p', { class: 'tm-foot' }, versionLine())));
    }

    /**
     * The whole app, as one Preact component. The entry point shows it in the web part's <div>.
     * It is a region with a name, not a main landmark, because the SharePoint page around the
     * web part already has one. It starts the app, which asks SharePoint who is signed in, and
     * then shows the shell. While SharePoint has not answered, it shows a line that says so,
     * and when the start fails, a message that says what went wrong and what to do next.
     * @returns {Object} The description of the app that Preact draws.
     */
    function App() {
        // status is asking, known, or failed. person is set when it is known, and message when it failed.
        var viewState = useState({ status: 'asking', person: null, message: '' });
        var view = viewState[0];
        var setView = viewState[1];

        useEffect(function () {
            // The web part can write a new <div> while SharePoint still answers. This component
            // is then gone, and an answer that arrives later must not change it.
            var isShown = true;
            core.start().then(function () {
                return core.me();
            }).then(function (person) {
                if (isShown) { setView({ status: 'known', person: person, message: '' }); }
            }, function (error) {
                if (!isShown) { return; }
                var message = error && typeof error.userMessage === 'string' && error.userMessage ?
                    'TrackMaster could not find out who is signed in. ' + error.userMessage : START_FAILED_MESSAGE;
                setView({ status: 'failed', person: null, message: message });
            });
            return function () { isShown = false; };
        }, []);

        if (view.status === 'known') {
            return h('section', { class: 'tm-app', 'aria-label': 'TrackMaster' }, h(Shell, { person: view.person }));
        }
        return h('section', { class: 'tm-main tm-start', 'aria-labelledby': 'tm-start-title' },
            h('h1', { id: 'tm-start-title' }, 'TrackMaster'),
            h('p', { class: 'tm-lead' }, versionLine()),
            view.status === 'failed' ?
                h(Message, { kind: 'error' }, text(view.message)) :
                h('p', { role: 'status' }, 'TrackMaster is finding out who is signed in.')
        );
    }

    // ### The Dialog ###

    /**
     * A dialog in the middle of the page, for adding something or for a question. It uses the
     * browser's own dialog element, so the keyboard stays inside it, the Escape key closes it,
     * and the page behind it is dimmed. When it closes, the keyboard focus goes back to the
     * button that opened it. Its body shows only while it is open, so a form in it starts
     * empty each time.
     * @param {Object} props
     * @param {boolean} props.open True to show the dialog.
     * @param {string} props.title The dialog's title.
     * @param {Function} props.onClose Called when the person closes the dialog, with the Close
     *     button or the Escape key. The owner then sets open to false.
     * @param {*} [props.children] The body of the dialog.
     * @param {*} [props.actions] The buttons at the bottom, such as Save and Cancel.
     * @param {boolean} [props.wide] True for a wide dialog, such as one with a table in it.
     * @returns {Object} The description that Preact draws.
     */
    function Dialog(props) {
        var ref = useRef(null);
        var openerRef = useRef(null);
        var titleId = useId();

        useEffect(function () {
            var dialog = ref.current;
            if (!dialog || typeof dialog.showModal !== 'function') { return; }
            if (props.open && !dialog.open) {
                openerRef.current = document.activeElement;
                dialog.showModal();
            } else if (!props.open && dialog.open) {
                dialog.close();
            }
        }, [props.open]);

        // The dialog element closed, by the Close button, the Escape key, or the owner.
        function onClosed() {
            var opener = openerRef.current;
            openerRef.current = null;
            focusElement(opener);
            if (props.open && typeof props.onClose === 'function') { props.onClose(); }
        }

        function close() {
            if (ref.current && ref.current.open) { ref.current.close(); }
        }

        return h('dialog', { class: classes('tm-dialog', props.wide && 'tm-dialog-wide'), ref: ref, 'aria-labelledby': titleId, onClose: onClosed },
            props.open ? h(Fragment, null,
                h('div', { class: 'tm-dialog-head' },
                    h('h2', { id: titleId }, text(props.title)),
                    h('button', { type: 'button', class: 'tm-btn tm-btn-small', onClick: close }, icon('x-lg'), 'Close')),
                h('div', { class: 'tm-dialog-body' }, props.children),
                props.actions ? h('div', { class: 'tm-dialog-foot' }, props.actions) : null
            ) : null);
    }

    // ### The Side Panel ###

    /**
     * A panel on the right that shows something related to the record on the screen, which
     * stays behind it. It takes the keyboard focus when it opens, closes with the Escape key,
     * and puts the focus back on the button or link that opened it. In a narrow window it
     * covers the whole screen. A screen that puts the panel in the address opens and closes
     * it from the address, so the Back button closes it too.
     * @param {Object} props
     * @param {boolean} props.open True to show the panel.
     * @param {string} props.title The panel's title.
     * @param {Function} props.onClose Called when the person closes the panel.
     * @param {string} [props.fullPageHref] The address of the full page of the record, such as
     *     TrackMaster.screens.href('person/214'). The panel then has an "Open full page" link.
     * @param {*} [props.children] The body of the panel.
     * @returns {(Object|null)} The description that Preact draws, or null when the panel is closed.
     */
    function SidePanel(props) {
        var titleRef = useRef(null);
        var openerRef = useRef(null);
        var titleId = useId();

        useEffect(function () {
            if (!props.open) { return undefined; }
            openerRef.current = document.activeElement;
            focusElement(titleRef.current);
            return function () {
                var opener = openerRef.current;
                openerRef.current = null;
                focusElement(opener);
            };
        }, [props.open]);

        if (!props.open) { return null; }

        function onKeyDown(event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                props.onClose();
            }
        }

        return h('div', { class: 'tm-side-panel', role: 'dialog', 'aria-labelledby': titleId, onKeyDown: onKeyDown },
            h('div', { class: 'tm-side-panel-head' },
                h('h2', { id: titleId, tabindex: -1, ref: titleRef }, text(props.title)),
                h('div', { class: 'tm-side-panel-actions' },
                    props.fullPageHref ? h('a', { class: 'tm-btn tm-btn-small', href: props.fullPageHref }, icon('box-arrow-up-right'), 'Open full page') : null,
                    h('button', { type: 'button', class: 'tm-btn tm-btn-small', onClick: props.onClose }, icon('x-lg'), 'Close'))),
            h('div', { class: 'tm-side-panel-body' }, props.children));
    }

    // ### Messages ###

    /**
     * A message inside a screen: a note, something done, a warning, or an error. Each kind has
     * its own icon and border, and a screen reader gets the kind as a word before the text, so
     * the color is never the only sign. An error is announced at once, and something done is
     * announced when the screen reader is idle.
     * @param {Object} props
     * @param {string} props.kind info, done, warning, or error.
     * @param {string} [props.title] A short first line in bold.
     * @param {*} props.children The text of the message, which says what happened and what to do next.
     * @param {*} [props.actions] Buttons or links under the text.
     * @returns {Object} The description that Preact draws.
     */
    function Message(props) {
        var kind = Object.prototype.hasOwnProperty.call(MESSAGE_KINDS, props.kind) ? props.kind : 'info';
        var shape = MESSAGE_KINDS[kind];
        var role = kind === 'error' ? 'alert' : (kind === 'done' ? 'status' : null);
        return h('div', { class: classes('tm-callout', shape.className), role: role },
            icon(shape.icon, { class: 'tm-callout-icon' }),
            h('div', { class: 'tm-callout-text' },
                h('span', { class: 'tm-vh' }, shape.word + ': '),
                props.title ? h('p', { class: 'tm-callout-title' }, text(props.title)) : null,
                h('div', null, props.children),
                props.actions ? h('div', { class: 'tm-callout-actions' }, props.actions) : null));
    }

    // ### The Table ###

    /**
     * The app's own table, for rows that a screen reads from a list. It has a caption, a heading
     * cell for each row, and a sort button in each column heading when the screen sorts the
     * rows. On a narrow window it scrolls sideways inside its own box, which the keyboard can
     * reach. Every value is shown as text, unless the column draws its own cell.
     * @param {Object} props
     * @param {string} props.caption What the table holds, such as "People on this team". A
     *     screen reader reads it, and it shows when captionShown is true.
     * @param {boolean} [props.captionShown] True to show the caption above the table.
     * @param {Array<{key: string, label: string, numeric: boolean, heading: boolean, sortable: boolean, render: Function}>} props.columns
     *     The columns: the name of the value in each row, the heading, whether the values are
     *     numbers, whether the column names the row (the first column does by default),
     *     whether the column can be sorted (yes by default, when onSort is given), and a
     *     function that draws the cell from the row instead of showing the value as text.
     * @param {Array<Object>} props.rows The rows. Each one has a value under each column's key.
     * @param {string} [props.rowKey] The name of the value that tells the rows apart, such as Id.
     * @param {{key: string, direction: string}} [props.sort] The column the rows are sorted by,
     *     and ascending or descending.
     * @param {Function} [props.onSort] Called with the key of a column and the direction when
     *     the person chooses a column heading. The screen sorts the rows and draws the table again.
     * @param {string} [props.empty] What shows when there are no rows.
     * @param {boolean} [props.fit] True for a table that may become as narrow as its box.
     * @param {boolean} [props.wide] True for a table with many columns.
     * @returns {Object} The description that Preact draws.
     */
    function Table(props) {
        var columns = Array.isArray(props.columns) ? props.columns : [];
        var rows = Array.isArray(props.rows) ? props.rows : [];
        var headingColumn = columns.filter(function (column) { return column.heading === true; })[0] || columns[0] || null;
        var sortedKey = props.sort && props.sort.key;
        var direction = props.sort && props.sort.direction === 'descending' ? 'descending' : 'ascending';
        var caption = text(props.caption);

        // The icon of a sort button: the direction of the sorted column, and both arrows for the others.
        function sortIcon(isSorted) {
            if (!isSorted) { return icon('arrow-down-up'); }
            return direction === 'ascending' ? icon('arrow-up') : icon('arrow-down');
        }

        function headingCell(column) {
            var sortable = typeof props.onSort === 'function' && column.sortable !== false;
            var isSorted = sortable && sortedKey === column.key;
            var content = sortable ? h('button', {
                type: 'button', class: 'tm-sort',
                onClick: function () { props.onSort(column.key, isSorted && direction === 'ascending' ? 'descending' : 'ascending'); }
            }, text(column.label), sortIcon(isSorted)) : text(column.label);
            return h('th', { key: column.key, scope: 'col', class: column.numeric ? 'tm-num' : null, 'aria-sort': isSorted ? direction : null }, content);
        }

        function cell(column, row) {
            var content = typeof column.render === 'function' ? column.render(row) : text(row[column.key]);
            var isHeading = column === headingColumn;
            return h(isHeading ? 'th' : 'td', { key: column.key, scope: isHeading ? 'row' : null, class: column.numeric ? 'tm-num' : null }, content);
        }

        return h('div', { class: 'tm-tablewrap', role: 'region', tabindex: 0, 'aria-label': caption },
            h('table', { class: classes('tm-table', props.fit && 'tm-table-fit', props.wide && 'tm-table-wide') },
                h('caption', { class: props.captionShown ? null : 'tm-vh' }, caption),
                h('thead', null, h('tr', null, columns.map(headingCell))),
                h('tbody', null, rows.map(function (row, index) {
                    var key = props.rowKey && row[props.rowKey] !== undefined ? text(row[props.rowKey]) : index;
                    return h('tr', { key: key }, columns.map(function (column) { return cell(column, row); }));
                }))),
            rows.length === 0 ? h('p', { class: 'tm-empty' }, text(props.empty) || 'There are no rows to show.') : null);
    }

    // ### The Boxes of a Form ###

    /**
     * One box of a form with its label, and its hint and error when it has them. A screen
     * reader reads the hint and the error with the box. A box that is not required says
     * "(optional)" after its label.
     * @param {Object} props
     * @param {string} props.label The label.
     * @param {string} [props.type] text, email, url, tel, number, date, search, password,
     *     select, textarea, or checkbox. The default is text.
     * @param {*} [props.value] The value in the box. For a checkbox, true or false.
     * @param {Function} [props.onInput] Called with the browser's event as the person types.
     * @param {Function} [props.onChange] Called with the browser's event when the value changes.
     * @param {Array<{value: string, label: string}>} [props.options] The choices of a select box.
     * @param {string} [props.hint] One sentence under the box.
     * @param {string} [props.error] What is wrong with the value, under the box. The box is then
     *     marked as invalid.
     * @param {boolean} [props.required] True when the box must have a value.
     * @param {boolean} [props.markOptional] False to leave out "(optional)" after the label of a
     *     box that is not required.
     * @param {string} [props.id] The id of the box. The default is one the browser makes up.
     * @param {string} [props.name] The name of the box in its form.
     * @param {boolean} [props.disabled] True for a box the person cannot use.
     * @param {boolean} [props.readOnly] True for a value the person can read and not change.
     * @param {number} [props.rows] The rows of a textarea. The default is 3.
     * @param {string} [props.autocomplete] The browser's autocomplete word, such as name.
     * @param {string} [props.placeholder] An example in the empty box. It never replaces the label.
     * @returns {Object} The description that Preact draws.
     */
    function Field(props) {
        var madeUpId = useId();
        var id = props.id || madeUpId;
        var hintId = id + '-hint';
        var errorId = id + '-error';
        var type = FIELD_TYPES.indexOf(props.type) === -1 ? 'text' : props.type;
        var describedBy = [props.hint ? hintId : '', props.error ? errorId : ''].filter(function (part) { return !!part; }).join(' ');
        var common = {
            id: id,
            name: props.name,
            'aria-describedby': describedBy || null,
            'aria-invalid': props.error ? 'true' : null,
            'aria-required': props.required ? 'true' : null,
            disabled: props.disabled === true,
            readOnly: props.readOnly === true,
            onInput: props.onInput,
            onChange: props.onChange,
            autocomplete: props.autocomplete
        };
        var hint = props.hint ? h('p', { class: 'tm-hint', id: hintId }, text(props.hint)) : null;
        var error = props.error ? h('p', { class: 'tm-error', id: errorId }, text(props.error)) : null;
        var label = text(props.label);
        var optional = !props.required && props.markOptional !== false ? h('span', { class: 'tm-optional' }, ' (optional)') : null;

        if (type === 'checkbox') {
            return h('div', { class: 'tm-field' },
                h('div', { class: 'tm-checkfield' },
                    h('input', Object.assign({ type: 'checkbox', checked: props.value === true }, common)),
                    h('label', { for: id }, label, optional)),
                hint, error);
        }

        var box;
        if (type === 'select') {
            box = h('select', Object.assign({ class: 'tm-input', value: props.value === undefined || props.value === null ? '' : text(props.value) }, common),
                (Array.isArray(props.options) ? props.options : []).map(function (option) {
                    return h('option', { key: text(option.value), value: text(option.value) }, text(option.label));
                }));
        } else if (type === 'textarea') {
            box = h('textarea', Object.assign({ class: 'tm-input', rows: props.rows || 3, value: text(props.value), placeholder: props.placeholder }, common));
        } else {
            box = h('input', Object.assign({ type: type, class: 'tm-input', value: text(props.value), placeholder: props.placeholder }, common));
        }
        return h('div', { class: 'tm-field' },
            h('label', { class: 'tm-label', for: id }, label, optional),
            box, hint, error);
    }

    // ### The Menu Button ###

    /**
     * A button that opens a menu of choices, such as the menu under a person's name. The arrow
     * keys move through the choices and skip one that cannot be used, Home and End go to the
     * first and the last, Escape closes the menu and puts the focus back on the button, and a
     * click outside closes it.
     * @param {Object} props
     * @param {string} props.label The button's text, which also names the menu.
     * @param {string} [props.icon] The name of an icon for the button.
     * @param {Array<{label: string, icon: string, href: string, onSelect: Function, disabled: boolean}>} props.items
     *     The choices. A choice with href is a link, and one with onSelect is a button.
     * @param {boolean} [props.end] True to line the menu up with the right edge of the button.
     * @param {boolean} [props.small] True for the small button.
     * @returns {Object} The description that Preact draws.
     */
    function Menu(props) {
        var openState = useState(false);
        var open = openState[0];
        var setOpen = openState[1];
        var buttonRef = useRef(null);
        var listRef = useRef(null);
        // Which choice gets the focus when the menu opens: the first, or the last for the Up arrow.
        var startRef = useRef(0);
        var listId = useId();
        var items = Array.isArray(props.items) ? props.items : [];

        function choiceButtons() {
            return listRef.current ? Array.prototype.slice.call(listRef.current.querySelectorAll('[role="menuitem"]')) : [];
        }

        // Moves the focus to the choice at an index, or past it in a direction when that choice
        // cannot be used, because the browser gives a disabled button no focus. step is 1 for
        // down the list and -1 for up it, and the list goes around at either end.
        function focusChoice(index, step) {
            var buttons = choiceButtons();
            if (buttons.length === 0) { return; }
            var move = step === -1 ? -1 : 1;
            var at = ((index % buttons.length) + buttons.length) % buttons.length;
            for (var tried = 0; tried < buttons.length; tried++) {
                if (!buttons[at].disabled) {
                    focusElement(buttons[at]);
                    return;
                }
                at = (at + move + buttons.length) % buttons.length;
            }
        }

        function close(focusButton) {
            setOpen(false);
            if (focusButton) { focusElement(buttonRef.current); }
        }

        useEffect(function () {
            if (!open) { return undefined; }
            focusChoice(startRef.current, startRef.current === -1 ? -1 : 1);
            function onPointerDown(event) {
                var inside = (listRef.current && listRef.current.contains(event.target)) ||
                    (buttonRef.current && buttonRef.current.contains(event.target));
                if (!inside) { setOpen(false); }
            }
            document.addEventListener('pointerdown', onPointerDown);
            return function () { document.removeEventListener('pointerdown', onPointerDown); };
        }, [open]);

        function onButtonKeyDown(event) {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                startRef.current = event.key === 'ArrowUp' ? -1 : 0;
                setOpen(true);
            }
        }

        function onListKeyDown(event) {
            var buttons = choiceButtons();
            var index = buttons.indexOf(document.activeElement);
            if (event.key === 'ArrowDown') { focusChoice(index + 1, 1); }
            else if (event.key === 'ArrowUp') { focusChoice(index - 1, -1); }
            else if (event.key === 'Home') { focusChoice(0, 1); }
            else if (event.key === 'End') { focusChoice(buttons.length - 1, -1); }
            else if (event.key === 'Escape') { close(true); }
            else if (event.key === 'Tab') { setOpen(false); return; }
            else { return; }
            event.preventDefault();
        }

        function choice(item, index) {
            var content = [item.icon ? icon(item.icon) : null, text(item.label)];
            if (item.href) {
                return h('li', { key: index, role: 'none' },
                    h('a', { role: 'menuitem', class: 'tm-menu-item', href: item.href, tabindex: -1, onClick: function () { setOpen(false); } }, content));
            }
            return h('li', { key: index, role: 'none' },
                h('button', {
                    type: 'button', role: 'menuitem', class: 'tm-menu-item', tabindex: -1, disabled: item.disabled === true,
                    onClick: function () { close(true); if (typeof item.onSelect === 'function') { item.onSelect(); } }
                }, content));
        }

        return h('div', { class: classes('tm-menu', props.end && 'tm-menu-end') },
            h('button', {
                type: 'button', class: classes('tm-btn', props.small && 'tm-btn-small'), ref: buttonRef,
                'aria-haspopup': 'menu', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': listId,
                onClick: function () { startRef.current = 0; setOpen(!open); }, onKeyDown: onButtonKeyDown
            }, props.icon ? icon(props.icon) : null, text(props.label), icon('chevron-down')),
            open ? h('ul', { class: 'tm-menu-list', id: listId, role: 'menu', 'aria-label': text(props.label), ref: listRef, onKeyDown: onListKeyDown },
                items.map(choice)) : null);
    }

    // ### Tabs ###

    /**
     * Tabs, such as the tabs of a person's screen. The Left and Right arrow keys move between
     * them and open the tab they land on, and Home and End go to the first and the last. Only
     * the open tab's content is on the page.
     * @param {Object} props
     * @param {string} props.label What the tabs are about, for a screen reader, such as "Parts of this person".
     * @param {Array<{id: string, label: string, count: number, content: *}>} props.tabs The tabs:
     *     a name that tells them apart, the text of the tab, an optional count shown after the
     *     text, and what the tab shows.
     * @param {string} [props.selected] The id of the open tab. The default is the first tab.
     * @param {Function} [props.onSelect] Called with the id of the tab the person opens.
     * @returns {Object} The description that Preact draws.
     */
    function Tabs(props) {
        var tabs = Array.isArray(props.tabs) ? props.tabs : [];
        var baseId = useId();
        var chosenState = useState(props.selected);
        var chosen = chosenState[0];
        var setChosen = chosenState[1];
        var listRef = useRef(null);

        // The owner can change the open tab, such as from the address.
        useEffect(function () {
            if (props.selected !== undefined) { setChosen(props.selected); }
        }, [props.selected]);

        var openIndex = 0;
        tabs.forEach(function (tab, index) { if (tab.id === chosen) { openIndex = index; } });

        function tabId(index) { return baseId + '-tab-' + index; }
        function panelId(index) { return baseId + '-panel-' + index; }

        function choose(index, moveFocus) {
            if (!tabs[index]) { return; }
            setChosen(tabs[index].id);
            if (moveFocus && listRef.current) { focusElement(listRef.current.children[index]); }
            if (typeof props.onSelect === 'function') { props.onSelect(tabs[index].id); }
        }

        function onKeyDown(event) {
            var last = tabs.length - 1;
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { choose(openIndex === last ? 0 : openIndex + 1, true); }
            else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { choose(openIndex === 0 ? last : openIndex - 1, true); }
            else if (event.key === 'Home') { choose(0, true); }
            else if (event.key === 'End') { choose(last, true); }
            else { return; }
            event.preventDefault();
        }

        return h('div', { class: 'tm-tabset' },
            h('div', { class: 'tm-tabs', role: 'tablist', 'aria-label': text(props.label), ref: listRef, onKeyDown: onKeyDown },
                tabs.map(function (tab, index) {
                    var isOpen = index === openIndex;
                    return h('button', {
                        key: tab.id, type: 'button', role: 'tab', id: tabId(index), class: 'tm-tab',
                        'aria-selected': isOpen ? 'true' : 'false', 'aria-controls': panelId(index), tabindex: isOpen ? 0 : -1,
                        onClick: function () { choose(index, false); }
                    }, text(tab.label), tab.count !== undefined ? h('span', { class: 'tm-count' }, text(tab.count)) : null);
                })),
            tabs.map(function (tab, index) {
                if (index !== openIndex) { return null; }
                return h('div', { key: tab.id, class: 'tm-tabpanel', role: 'tabpanel', id: panelId(index), 'aria-labelledby': tabId(index), tabindex: 0 }, tab.content);
            }));
    }

    // ### The Progress List ###

    // Returns a step with a known state.
    function checkedStep(step) {
        var given = step && typeof step === 'object' ? step : {};
        return {
            label: text(given.label),
            detail: text(given.detail),
            state: Object.prototype.hasOwnProperty.call(STEP_STATES, given.state) ? given.state : 'waiting'
        };
    }

    // The one line that says where a long job is, for a screen reader and for the eye.
    function progressLine(steps) {
        var total = steps.length;
        var stepsWord = total === 1 ? '1 step' : total + ' steps';
        var running = -1;
        var failed = -1;
        var finished = 0;
        steps.forEach(function (step, index) {
            if (step.state === 'running' && running === -1) { running = index; }
            if (step.state === 'failed' && failed === -1) { failed = index; }
            if (step.state === 'done' || step.state === 'skipped') { finished++; }
        });
        if (running !== -1) { return 'Step ' + (running + 1) + ' of ' + total + ': ' + steps[running].label; }
        if (failed !== -1) { return 'Step ' + (failed + 1) + ' of ' + total + ' failed: ' + steps[failed].label; }
        if (total > 0 && finished === total) { return 'Finished ' + stepsWord + '.'; }
        if (finished === 0) { return 'Waiting to start. ' + stepsWord + '.'; }
        return 'Finished ' + finished + ' of ' + stepsWord + '.';
    }

    /**
     * The progress list for a long job, such as creating the lists. Each step shows its state
     * with an icon and a word, and one line above the list says where the job is. A screen
     * reader reads that line when it changes.
     * @param {Object} props
     * @param {string} props.label What the job is, for a screen reader, such as "List setup".
     * @param {Array<{label: string, state: string, detail: string}>} props.steps The steps: the
     *     text of each one, its state (waiting, running, done, failed, or skipped), and an
     *     optional detail, such as a count or what went wrong.
     * @returns {Object} The description that Preact draws.
     */
    function Progress(props) {
        var steps = (Array.isArray(props.steps) ? props.steps : []).map(checkedStep);
        return h('div', { class: 'tm-progress', role: 'group', 'aria-label': text(props.label) },
            h('p', { class: 'tm-progress-line', role: 'status' }, progressLine(steps)),
            h('ol', { class: 'tm-progress-steps' }, steps.map(function (step, index) {
                var shape = STEP_STATES[step.state];
                return h('li', { key: index, class: 'tm-progress-step tm-progress-' + step.state },
                    icon(shape.icon),
                    h('span', { class: 'tm-progress-text' },
                        h('span', { class: 'tm-vh' }, shape.word + ': '),
                        step.label,
                        step.detail ? h('span', { class: 'tm-progress-detail' }, step.detail) : null));
            })));
    }

    // ### The Screens of the Shell ###

    screens.add({ address: 'more', title: 'More', icon: 'three-dots', place: 'sidebar', order: 100, view: MoreScreen });
    screens.add({ address: 'settings', title: 'Settings', icon: 'gear', place: 'sidebar', order: 110, siteOwnersOnly: true, view: SettingsScreen });

    TrackMaster.ui.App = App;
    TrackMaster.ui.NotBuilt = NotBuilt;
    TrackMaster.ui.Dialog = Dialog;
    TrackMaster.ui.SidePanel = SidePanel;
    TrackMaster.ui.Message = Message;
    TrackMaster.ui.Table = Table;
    TrackMaster.ui.Field = Field;
    TrackMaster.ui.Menu = Menu;
    TrackMaster.ui.Tabs = Tabs;
    TrackMaster.ui.Progress = Progress;
})();
}

// ### Start TrackMaster ###

// Removes everything inside an element.
function emptyElement(element) {
    while (element.firstChild) { element.removeChild(element.firstChild); }
}

// Shows one line of text in the app's <div> while the files load.
function showLoading(mount) {
    var line = document.createElement('p');
    line.setAttribute('role', 'status');
    line.textContent = 'TrackMaster is loading.';
    emptyElement(mount);
    mount.appendChild(line);
}

// Replaces what is in the app's <div> with a message that says what went wrong and what to do.
// The colors are set here, because the style sheet may be the file that did not load.
function showStartupError(mount, message) {
    var box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'font-family: "Segoe UI", Tahoma, Arial, sans-serif; font-size: 1rem; line-height: 1.5; ' +
        'color: #a4262c; background: #ffffff; padding: 1rem; border: 1px solid #a4262c; border-radius: 4px;';
    box.textContent = message;
    emptyElement(mount);
    mount.appendChild(box);
}

// Loads the files in TM_START_FILES one after the other.
function loadStartFiles() {
    return TM_START_FILES.reduce(function (previous, fileName) {
        return previous.then(function () { return loadFile(fileName); });
    }, Promise.resolve());
}

// True while mount is the <div> for the app on the page. The web part can write a new <div>
// while the files for an earlier one still load. That earlier <div> is then no longer on the page.
function isCurrentMount(mount) {
    return document.getElementById(TM_MOUNT_ID) === mount;
}

// Loads the style sheet and the start files, runs the parts, and shows the app in mount.
function startInMount(mount) {
    // The web part can run a copy of this file again for the same <div>. Start the app only once.
    if (mount.getAttribute('data-trackmaster-started') === 'true') { return; }
    mount.setAttribute('data-trackmaster-started', 'true');
    showLoading(mount);

    Promise.all([loadStyle(TM_STYLE_FILE), loadStartFiles()]).then(function () {
        // The web part replaced this <div> while the files loaded. The start for the new <div>
        // shows the app, and this one does nothing.
        if (!isCurrentMount(mount)) { return; }
        if (!partsHaveRun) {
            runParts();
            partsHaveRun = true;
        }
        if (typeof TrackMaster.ui.App !== 'function') {
            throw startupError('This copy of trackmaster.js has no parts in it',
                'This copy of trackmaster.js does not include the app. Ask a site owner to copy trackmaster.js ' +
                'from dist/SiteAssets/scripts into the scripts folder of this site\'s Site Assets library, ' +
                'then reload this page.');
        }
        // The web part wrote a new <div>, so the app leaves the earlier one before it shows in this one.
        if (shownIn && shownIn !== mount) { window.preact.render(null, shownIn); }
        shownIn = mount;
        emptyElement(mount);
        window.preact.render(window.preact.h(TrackMaster.ui.App, null), mount);
    }).catch(function (error) {
        // The console gets the file address or the error text, and nothing about a person.
        console.error('TrackMaster could not start. ' + (error && error.message ? error.message : ''));
        // The start for the <div> that is on the page now shows the same problem there.
        if (!isCurrentMount(mount)) { return; }
        showStartupError(mount, (error && error.userMessage) ||
            'TrackMaster could not start. Reload this page. If this message shows again, ' +
            'contact your administrator, and mention the errors in the browser console.');
    });
}

/**
 * Waits for the web part's <div>, then starts the app in it. The entry point calls this when
 * the file first runs. A later copy of the file calls it again, because the web part can write
 * a new <div> and then run the file again. A <div> that already has the app is left as it is.
 * A screen has no reason to call it.
 * @returns {undefined} Nothing. A problem is shown in the <div>, or in the browser console
 *     when the page has no <div> for the app.
 */
function start() {
    var deadline = Date.now() + TM_MOUNT_WAIT_MS;
    function lookForMount() {
        var mount = document.getElementById(TM_MOUNT_ID);
        if (mount) {
            startInMount(mount);
        } else if (Date.now() >= deadline) {
            console.error('TrackMaster could not find <div id="' + TM_MOUNT_ID + '"></div> on this page. ' +
                'Paste the full contents of trackmaster.html.txt into the Modern Script Editor web part.');
        } else {
            setTimeout(lookForMount, TM_MOUNT_CHECK_MS);
        }
    }
    lookForMount();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
} else {
    start();
}

})();
