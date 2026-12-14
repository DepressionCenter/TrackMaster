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
var TM_BUILD = 'e4404099fe8f';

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
         the site the app is open on and the signed-in person, sends the app's requests to
         SharePoint, and keeps a person's own choices in the browser.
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
src/app/parts/ui.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: The shared parts of the app's screens, as Preact components. This file has
         TrackMaster.ui.App, the component that the entry point shows when the app starts.
         It shows the app's name and version, and who is signed in.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       A component describes what to show with preact.h. It never builds, changes, or
       removes elements itself.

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
    var useState = preactHooks.useState;
    var useEffect = preactHooks.useEffect;
    var text = TrackMaster.core.text;

    // What a person reads when the app cannot start and the failure has no message of its own.
    var START_FAILED_MESSAGE = 'TrackMaster could not start. Reload this page. If this message shows again, ' +
        'contact your administrator.';

    // Returns the line that says which copy of TrackMaster this is, such as
    // "Version 2.0-beta1, build 1a2b3c4d5e6f". A copy that the build did not write has no build code.
    function versionLine() {
        var line = 'Version ' + text(TrackMaster.version);
        if (TrackMaster.build) { line += ', build ' + text(TrackMaster.build); }
        return line;
    }

    /**
     * Shows who is signed in: the person's picture, their name, and whether they are a site
     * owner of this site. Every value from SharePoint is shown as text.
     * @param {Object} props
     * @param {{name: string, account: string, picture: string, isSiteOwner: boolean}} props.person
     *     The signed-in person, as TrackMaster.core.me gives them.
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
        // A name such as "Pat Example Jr." already ends the sentence.
        var line = name ? 'Signed in as ' + name + (/[.!?]$/.test(name) ? '' : '.') : 'You are signed in.';
        var picture = text(person.picture);

        return h('div', { class: 'tm-person' },
            // The alt text is empty, because the person's name is in the text next to the picture.
            showsPicture && picture ? h('img', {
                class: 'tm-person-picture', src: picture, alt: '', width: 48, height: 48,
                onError: function () { setShowsPicture(false); }
            }) : null,
            h('div', { class: 'tm-person-text' },
                h('p', null, line),
                h('p', { class: 'tm-hint' }, person.isSiteOwner === true ?
                    'You are a site owner of this site.' : 'You are not a site owner of this site.')
            )
        );
    }

    /**
     * The whole app, as one Preact component. The entry point shows it in the web part's <div>.
     * It is a region with a name, not a main landmark, because the SharePoint page around the
     * web part already has one. It starts the app, which asks SharePoint who is signed in, and
     * shows one of three things below the name and the version: a line that says it is asking,
     * the signed-in person, or a message that says what went wrong and what to do next.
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
            TrackMaster.core.start().then(function () {
                return TrackMaster.core.me();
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

        var below;
        if (view.status === 'known') {
            below = [
                h(SignedInPerson, { key: 'person', person: view.person }),
                h('p', { key: 'screens' }, 'TrackMaster started. Its screens are not built yet.')
            ];
        } else if (view.status === 'failed') {
            below = h('div', { class: 'tm-callout tm-callout-red', role: 'alert' },
                h('p', { class: 'tm-callout-text' }, text(view.message)));
        } else {
            below = h('p', { role: 'status' }, 'TrackMaster is finding out who is signed in.');
        }

        return h('section', { class: 'tm-main', 'aria-labelledby': 'tm-screen-title' },
            h('h1', { id: 'tm-screen-title' }, 'TrackMaster'),
            h('p', { class: 'tm-lead' }, versionLine()),
            below
        );
    }

    TrackMaster.ui.App = App;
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
