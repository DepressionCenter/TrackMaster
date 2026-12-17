/*
This file is part of TrackMaster
src/app/trackmaster.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-17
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
var TM_BUILD = '6ad2b16e2ca7';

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
Last Modified: 2026-12-17
Summary: The parts of the app that every screen uses and that draw nothing. This file has
         TrackMaster.core.text, which turns any value into text before a screen shows it. It finds
         the site the app is open on, its title, and the signed-in person, sends the app's
         requests to SharePoint and to Microsoft Graph, reads and changes the lists of a site, and
         keeps a person's own choices in the browser.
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
        'not-found', 'changed', 'not-data', 'not-available', 'wrong-name', 'failed'];
    // The services that the library names in an error. The console line names one of these.
    var SERVICES = ['SharePoint', 'Microsoft Graph'];
    // The group ID that SharePoint gives for a site with no Microsoft 365 group, and the form of one.
    var NO_GROUP = /^0{8}-0{4}-0{4}-0{4}-0{12}$/;
    var GROUP_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    // The start of a name in the browser's storage for the tab. Under it the app counts the visits to
    // the page that ended while the page was waiting for a token for Microsoft Graph.
    var UNFINISHED_NAME = 'trackmaster:graph-unfinished:';
    // After this many of those visits in a row, the app no longer asks for a token in this tab,
    // because SharePoint reloads the page each time.
    var UNFINISHED_LIMIT = 2;
    // The same for the picture, which the app asks for by itself while it starts.
    var PICTURE_LIMIT = 1;
    // What a person reads then.
    var RELOADS_MESSAGE = 'This page was reloaded each time TrackMaster waited for Microsoft Graph, Microsoft\'s service for calendars and pictures, so TrackMaster stopped asking. ' +
        'SharePoint can do that while a request for a permission waits for an administrator. Ask a Microsoft 365 administrator to ' +
        'approve or reject the waiting requests on the API access page of the SharePoint admin center. Then open TrackMaster in a new tab.';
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
    // How many visits to this page in a row ended while the page waited for a token, before this
    // visit. It is 0 again after such a wait ends in this visit, and null before the app has looked.
    var unfinishedVisits = null;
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
        var service = isKnown && SERVICES.indexOf(error.service) !== -1 ? error.service : SERVICES[0];
        console.error('TrackMaster: a request to ' + service + ' failed (' + (isKnown ? error.kind : 'unknown') +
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

    // ### Lists, Columns, and Permissions ###

    // Calls one function of a part of the shared SharePoint library. It starts the app first,
    // so that a call with no site finds the site the app is open on.
    function callPart(part, name, options) {
        return start().then(function () { return withExplanation(SPDev[part][name](optionsWithSite(options))); });
    }

    /**
     * Says whether the signed-in person has one permission on a site or on a list. It only tells
     * a screen what to offer. SharePoint decides what is allowed.
     * @param {Object} options kind, the name of the permission, such as ManageLists; list, the
     *     list's address after the site address, or none for the site itself; and site. With no
     *     site, the question is about the site the app is open on.
     * @returns {Promise<boolean>} True when the person has the permission.
     * @throws {Error} As request does.
     */
    function hasPermission(options) {
        return callPart('permissions', 'read', options).then(function (mask) {
            return SPDev.permissions.has(mask, options.kind);
        });
    }

    /**
     * The lists and columns of a site: read, columns, create, change, createColumn, changeColumn,
     * access, setMemberLevel, recycle, and recycleEmpty. Each one is the function of the same
     * name in the shared SharePoint library, with its options and its results. With no site, it
     * works on the site the app is open on. A failure has userMessage, as request gives it.
     */
    var lists = {};
    ['read', 'columns', 'create', 'change', 'createColumn', 'changeColumn', 'access', 'setMemberLevel', 'recycle', 'recycleEmpty'].forEach(function (name) {
        lists[name] = function (options) { return callPart('lists', name, options); };
    });

    // ### The Directory ###

    /**
     * Says whether a text has the form of one person's account, such as pat@example.org. It is
     * the shared SharePoint library's function.
     * @param {*} value The text that a person typed, with no space around it.
     * @returns {boolean} True for one address in the form of an email address.
     */
    function isAccount(value) {
        return SPDev.people.isSignInName(value);
    }

    /**
     * Reads one person's details from the organization's directory, through SharePoint. It
     * changes nothing, and the app keeps nothing of it.
     * @param {Object} options account, the person's account, such as pat@example.org.
     * @returns {Promise<({account: string, name: string, email: string, jobTitle: string, department: string, phone: string, picture: string}|null)>}
     *     The details, with '' for each one that the directory does not have, or null when it has
     *     no such person. picture is the address of their picture on SharePoint's own picture
     *     page, or '' for a person with none. Use it only as the address of an image.
     * @throws {Error} As request does. Of the kind not-sent, when the account is not in that form.
     */
    function directoryPerson(options) {
        return callPart('people', 'profile', options).then(function (found) {
            if (!found) { return null; }
            return {
                account: found.signInName, name: found.name, email: found.email, jobTitle: found.jobTitle,
                department: found.department, phone: found.phone,
                picture: found.hasPicture ? SPDev.people.pictureAddress({ site: appSite, account: found.email || found.signInName }) : ''
            };
        });
    }

    // ### Microsoft Graph ###

    /**
     * Gives the ID of the Microsoft 365 group that the site is connected to. Its calendar is the
     * group calendar.
     * @returns {Promise<string>} The ID, or '' for a site with no group.
     * @throws {Error} As request does.
     */
    function groupId() {
        return start().then(function () {
            return request({ path: '/_api/site?$select=GroupId' });
        }).then(function (data) {
            var id = text(data && data.GroupId);
            return GROUP_ID.test(id) && !NO_GROUP.test(id) ? id.toLowerCase() : '';
        });
    }

    // Reads or writes the count of unfinished visits in the browser's storage for the tab. Gives
    // null when the browser refuses the storage.
    function unfinished(count) {
        var name = UNFINISHED_NAME + appSite;
        try {
            if (count === undefined) { return Number(window.sessionStorage.getItem(name)) || 0; }
            if (count > 0) { window.sessionStorage.setItem(name, String(count)); } else { window.sessionStorage.removeItem(name); }
            return count;
        } catch (refused) {
            return null;
        }
    }

    // Gives the count of unfinished visits before this one.
    function earlierUnfinished() {
        if (unfinishedVisits === null) { unfinishedVisits = unfinished() || 0; }
        return unfinishedVisits;
    }

    // Calls one function of the library's Microsoft Graph part. It first waits for the token, because
    // only that wait can make SharePoint reload the page. During the wait, the tab's storage has a
    // count, which stays there when the page is reloaded, so the next visit knows about it. limit is
    // the count at which this call is no longer made.
    function callGraph(name, options, limit) {
        var given = options || {};
        return start().then(function () {
            if (earlierUnfinished() >= limit) {
                var stopped = problem('not-available', RELOADS_MESSAGE);
                stopped.service = SERVICES[1];
                throw stopped;
            }
            // Without the count, no visit would know that the one before it was reloaded. The page could
            // then reload again and again, so the app asks for no picture by itself.
            if (unfinished(earlierUnfinished() + 1) === null && limit === PICTURE_LIMIT) { return ''; }
            function end() { unfinishedVisits = 0; unfinished(0); }
            // The library keeps the token for a minute, so the call after this wait uses the same one.
            return withExplanation(SPDev.graph.permissions({ timeoutSeconds: given.timeoutSeconds }).then(function (names) {
                end();
                return name === 'permissions' ? names : SPDev.graph[name](given);
            }, function (error) { end(); throw error; }));
        });
    }

    /**
     * Microsoft Graph, Microsoft's service for what is outside SharePoint, such as Outlook
     * calendars: read, permissions, and picture. Each one is the function of the same name in the
     * shared SharePoint library, with its options and its results, and each one only reads. A
     * failure has userMessage, as request gives it. The kind not-available means that the page cannot
     * get a token, and a screen then works without Microsoft Graph. A call can make SharePoint
     * reload the page, so a screen calls it only when the person needs what it gives. After two
     * visits in a row that ended that way, every call gives an error of the kind not-available until
     * the tab closes.
     */
    var graph = {};
    ['read', 'permissions', 'picture'].forEach(function (name) {
        graph[name] = function (options) { return callGraph(name, options, UNFINISHED_LIMIT); };
    });

    /**
     * Gives the signed-in person's picture from Microsoft Graph, for when the one from SharePoint
     * does not load. The app calls it while it starts, so it asks for nothing when the visit
     * before this one in the tab ended while the page waited for a token, or when the browser does
     * not let the app keep the count that would show that.
     * @returns {Promise<string>} The picture as the address of an image, or '' when there is none.
     * @throws {Error} As graph.picture does.
     */
    function otherPicture() {
        return callGraph('picture', {}, PICTURE_LIMIT);
    }

    /**
     * Says whether the visit before this one in the tab ended while the page waited for a token
     * for Microsoft Graph. A screen that the person used then is empty again, and can say why. Use
     * it after the app has started.
     * @returns {boolean} True when that visit ended that way, and no wait has ended well since.
     */
    function leftWhileWaiting() {
        return earlierUnfinished() > 0;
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
    // undefined. set gives false, because the value is gone when the page closes.
    function inMemory(action, key, value) {
        var keyText = JSON.stringify(key);
        if (action === 'set') {
            var copy;
            try { copy = copyOfValue(value); } catch (failure) { throw valueIsNotData(); }
            keptUntilPageCloses[keyText] = copy;
            return false;
        }
        if (action === 'remove') { delete keptUntilPageCloses[keyText]; return undefined; }
        if (action === 'mark-removed') { keptUntilPageCloses[keyText] = REMOVED; return undefined; }
        var kept = Object.prototype.hasOwnProperty.call(keptUntilPageCloses, keyText);
        if (action === 'has') { return kept; }
        return kept && keptUntilPageCloses[keyText] !== REMOVED ? copyOfValue(keptUntilPageCloses[keyText]) : undefined;
    }

    // Does one thing with one choice in the database: get, set, or remove. Resolves with the
    // value for get, with true for set, and with undefined for remove.
    function inDatabase(database, action, key, value) {
        return new Promise(function (resolve, reject) {
            var transaction = database.transaction(PROFILE_STORE, action === 'get' ? 'readonly' : 'readwrite');
            var store = transaction.objectStore(PROFILE_STORE);
            var asked = action === 'get' ? store.get(key) : (action === 'set' ? store.put(value, key) : store.delete(key));
            transaction.addEventListener('complete', function () {
                if (action === 'get') { resolve(asked.result); } else { resolve(action === 'set' ? true : undefined); }
            });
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
         * @returns {Promise<boolean>} True when the browser has the choice for the next visit.
         *     False when it is kept only until the page closes.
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
    TrackMaster.core.hasPermission = hasPermission;
    TrackMaster.core.lists = lists;
    TrackMaster.core.isAccount = isAccount;
    TrackMaster.core.directoryPerson = directoryPerson;
    TrackMaster.core.groupId = groupId;
    TrackMaster.core.graph = graph;
    TrackMaster.core.otherPicture = otherPicture;
    TrackMaster.core.leftWhileWaiting = leftWhileWaiting;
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
Last Modified: 2026-12-16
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
    'download': [
        { d: 'M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5' },
        { d: 'M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708z' }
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
    ],
    'fullscreen': [
        { d: 'M1.5 1a.5.5 0 0 0-.5.5v4a.5.5 0 0 1-1 0v-4A1.5 1.5 0 0 1 1.5 0h4a.5.5 0 0 1 0 1zM10 .5a.5.5 0 0 1 .5-.5h4A1.5 1.5 0 0 1 16 1.5v4a.5.5 0 0 1-1 0v-4a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 1-.5-.5M.5 10a.5.5 0 0 1 .5.5v4a.5.5 0 0 0 .5.5h4a.5.5 0 0 1 0 1h-4A1.5 1.5 0 0 1 0 14.5v-4a.5.5 0 0 1 .5-.5m15 0a.5.5 0 0 1 .5.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a.5.5 0 0 1 0-1h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 1 .5-.5' }
    ],
    'fullscreen-exit': [
        { d: 'M5.5 0a.5.5 0 0 1 .5.5v4A1.5 1.5 0 0 1 4.5 6h-4a.5.5 0 0 1 0-1h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 1 .5-.5m5 0a.5.5 0 0 1 .5.5v4a.5.5 0 0 0 .5.5h4a.5.5 0 0 1 0 1h-4A1.5 1.5 0 0 1 10 4.5v-4a.5.5 0 0 1 .5-.5M0 10.5a.5.5 0 0 1 .5-.5h4A1.5 1.5 0 0 1 6 11.5v4a.5.5 0 0 1-1 0v-4a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 1-.5-.5m10 1a1.5 1.5 0 0 1 1.5-1.5h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 0-.5.5v4a.5.5 0 0 1-1 0z' }
    ],
    'pencil-square': [
        { d: 'M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z' },
        { fillRule: 'evenodd', d: 'M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z' }
    ],
    'person-gear': [
        { d: 'M11 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4m.256 7a4.5 4.5 0 0 1-.229-1.004H3c.001-.246.154-.986.832-1.664C4.484 10.68 5.711 10 8 10q.39 0 .74.025c.226-.341.496-.65.804-.918Q8.844 9.002 8 9c-5 0-6 3-6 4s1 1 1 1zm3.63-4.54c.18-.613 1.048-.613 1.229 0l.043.148a.64.64 0 0 0 .921.382l.136-.074c.561-.306 1.175.308.87.869l-.075.136a.64.64 0 0 0 .382.92l.149.045c.612.18.612 1.048 0 1.229l-.15.043a.64.64 0 0 0-.38.921l.074.136c.305.561-.309 1.175-.87.87l-.136-.075a.64.64 0 0 0-.92.382l-.045.149c-.18.612-1.048.612-1.229 0l-.043-.15a.64.64 0 0 0-.921-.38l-.136.074c-.561.305-1.175-.309-.87-.87l.075-.136a.64.64 0 0 0-.382-.92l-.148-.045c-.613-.18-.613-1.048 0-1.229l.148-.043a.64.64 0 0 0 .382-.921l-.074-.136c-.306-.561.308-1.175.869-.87l.136.075a.64.64 0 0 0 .92-.382zM14 12.5a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0' }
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
Last Modified: 2026-12-17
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
    // The places whose screen lists its entries as links. Only these can link to a page of SharePoint.
    var LINK_PLACES = ['more', 'settings'];
    // The address of a page of SharePoint itself, after the site address, such as
    // /_layouts/15/RecycleBin.aspx?view=5. It names no other site and leaves no folder.
    var SITE_PAGE = /^\/_layouts\/15\/[A-Za-z]+\.aspx(?:\?[A-Za-z0-9=&]+)?$/;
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
        ['about', 'group'].forEach(function (name) {
            if (screen[name] !== undefined && (typeof screen[name] !== 'string' || !screen[name].trim())) {
                throw wrongEntry('its ' + name + ' must be text.');
            }
        });
        var order = screen.order === undefined ? 0 : screen.order;
        if (typeof order !== 'number' || !isFinite(order)) { throw wrongEntry('the order must be a number.'); }
        if (screen.file !== undefined && (typeof screen.file !== 'string' || !FILE_NAME.test(screen.file))) {
            throw wrongEntry('the file must be the name of a file in the scripts folder, such as trackmaster-migration.js.');
        }
        if (screen.sitePage !== undefined) {
            if (typeof screen.sitePage !== 'string' || !SITE_PAGE.test(screen.sitePage)) {
                throw wrongEntry('the site page must be the address of a page of SharePoint after the site address, ' +
                    'such as /_layouts/15/RecycleBin.aspx?view=5.');
            }
            if (LINK_PLACES.indexOf(place) === -1) { throw wrongEntry('only a screen in more or settings can have a site page.'); }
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
            about: screen.about,
            group: screen.group,
            icon: screen.icon,
            place: place,
            order: order,
            siteOwnersOnly: screen.siteOwnersOnly === true,
            file: screen.file,
            // Once the screen is built, its link opens the screen.
            sitePage: hasView ? undefined : screen.sitePage,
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
     * @param {string} [screen.about] A few words on what the screen is for, which More and
     *     Settings show under its title, such as "Schools, departments, and partners".
     * @param {string} [screen.group] The heading that More or Settings shows the screen under,
     *     such as Records.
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
     * @param {string} [screen.sitePage] A page of SharePoint itself that does the work of the
     *     screen, as its address after the site address, such as /_layouts/15/RecycleBin.aspx?view=5.
     *     More or Settings then links to that page, in a new tab, until the screen has a view.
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
        { address: 'organizations', title: 'Organizations', about: 'Schools, departments, and partners', group: 'Records', icon: 'building', place: 'more', order: 10, phase: 3 },
        { address: 'referrals', title: 'Referrals', about: 'People sent from one team to another', group: 'Records', icon: 'signpost-2', place: 'more', order: 20, phase: 4 },
        { address: 'publications', title: 'Publications', about: 'Papers and talks, with their authors', group: 'Records', icon: 'book', place: 'more', order: 30, phase: 7 },
        { address: 'email-tracker', title: 'Email tracker', about: 'Emails you record for people and groups', group: 'Records', icon: 'envelope', place: 'more', order: 40, phase: 11 },
        { address: 'form-review', title: 'Form review', about: 'New form answers to check', group: 'Records', icon: 'clipboard-check', place: 'more', order: 50, phase: 8 },
        { address: 'groups', title: 'Groups and communities', about: 'Groups, and who belongs to each one', group: 'Records', icon: 'diagram-3', place: 'more', order: 60, phase: 7 },
        { address: 'add-people', title: 'Add people in bulk', about: 'Paste a list of names or email addresses', group: 'Bulk entry', icon: 'person-plus', place: 'more', order: 70, phase: 6 },
        { address: 'import', title: 'Import', about: 'Add rows from a spreadsheet', group: 'Bulk entry', icon: 'box-arrow-in-down', place: 'more', order: 80, phase: 6 },
        { address: 'grid-entry', title: 'Grid entry', about: 'Type several rows at once', group: 'Bulk entry', icon: 'grid-3x3', place: 'more', order: 90, phase: 6 },
        { address: 'recycle-bin', title: 'Recycle bin', about: 'Restore something that was deleted', group: 'This site', icon: 'trash', place: 'more', order: 100, sitePage: '/_layouts/15/RecycleBin.aspx?view=5', phase: 3 },
        { address: 'settings/list-setup', title: 'List setup', about: 'Create the lists on this site, or add what is missing', icon: 'list-check', place: 'settings', order: 10, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/site-check', title: 'Site check', about: 'See what works on this site', icon: 'check2-square', place: 'settings', order: 20, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/migration', title: 'Migration from TrackMaster 1.0', about: 'Copy the rows of the old lists to the new lists', icon: 'box-arrow-in-right', place: 'settings', order: 30, siteOwnersOnly: true, phase: 2 },
        { address: 'settings/teams', title: 'Teams', about: 'Change the leader and the members of a team', icon: 'person-badge', place: 'settings', order: 40, siteOwnersOnly: true, phase: 11 },
        { address: 'settings/field-settings', title: 'Field settings', about: 'Choose what each team sees on a form', icon: 'ui-radios', place: 'settings', order: 50, siteOwnersOnly: true, phase: 11 },
        { address: 'settings/reminder-rules', title: 'Reminder rules', about: 'Choose when TrackMaster adds a to-do', icon: 'bell', place: 'settings', order: 60, siteOwnersOnly: true, phase: 8 },
        { address: 'settings/cleanup', title: 'Cleanup', about: 'Remove old rows', icon: 'trash', place: 'settings', order: 70, siteOwnersOnly: true, phase: 8 },
        { address: 'settings/research-terms-and-tags', title: 'Research terms and tags', about: 'Change the terms and tags people choose from', icon: 'tags', place: 'settings', order: 80, siteOwnersOnly: true, phase: 7 },
        { address: 'settings/email-address-endings', title: 'Email address endings', about: 'Match email addresses to organizations', icon: 'at', place: 'settings', order: 90, siteOwnersOnly: true, phase: 6 },
        { address: 'settings/automation-requests', title: 'Automation requests', about: 'See what TrackMaster asked Power Automate to do', icon: 'lightning', place: 'settings', order: 100, siteOwnersOnly: true, phase: 11 }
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
src/app/parts/look.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-15
Last Modified: 2026-12-17
Summary: The look of the app that each person chooses: the theme, the color palette, the text size,
         and whether the app uses dark colors while the person's computer does. This file has the
         names and the choices. The style sheet, trackmaster.css, has the colors, the shapes, and
         the sizes.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       This file draws nothing. The shell in ui.js puts the names on its own element as
       data-theme, data-palette, and data-text-size, and the style sheet does the rest.
       The choices are kept with TrackMaster.core.profile, for each person and each site.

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

    // The themes. A theme decides the shapes: the heading area, the cards, and the sidebar.
    //   palette: the palette that the theme starts with, until the person chooses one.
    // The first theme is the one that a person sees before they choose.
    var THEMES = [
        { id: 'calm', name: 'Calm', about: 'A plain page with thin lines.', palette: 'navy' },
        { id: 'layered', name: 'Layered', about: 'A tinted heading with an icon, and cards on a tinted page.', palette: 'sky' }
    ];
    // The color palettes. A palette decides the colors, and works with every theme. The style
    // sheet has the colors of each one under its id.
    //   dark:     true for light text on a dark background.
    //   whenDark: the palette that takes its place while the computer is in dark mode.
    var PALETTES = [
        { id: 'navy', name: 'Navy', about: 'Dark blue and gold', dark: false, whenDark: 'night' },
        { id: 'sky', name: 'Sky', about: 'Bright blue and gold', dark: false, whenDark: 'night' },
        { id: 'forest', name: 'Forest', about: 'Green and gold', dark: false, whenDark: 'night' },
        { id: 'plum', name: 'Plum', about: 'Purple and gold', dark: false, whenDark: 'night' },
        { id: 'slate', name: 'Slate', about: 'Gray and gold', dark: false, whenDark: 'night' },
        { id: 'night', name: 'Night', about: 'Light text on dark blue', dark: true },
        { id: 'high-contrast-light', name: 'High contrast light', about: 'Black on white with strong lines', dark: false, whenDark: 'high-contrast-dark' },
        { id: 'high-contrast-dark', name: 'High contrast dark', about: 'White and yellow on black', dark: true }
    ];
    // The text sizes, from the smallest to the largest. The style sheet has the size of each one
    // under its id.
    var TEXT_SIZES = [
        { id: 'smallest', name: 'Smallest' },
        { id: 'very-small', name: 'Very small' },
        { id: 'small', name: 'Small' },
        { id: 'medium', name: 'Medium' },
        { id: 'large', name: 'Large' },
        { id: 'very-large', name: 'Very large' },
        { id: 'largest', name: 'Largest' }
    ];
    // The text size that a person sees before they choose.
    var FIRST_TEXT_SIZE = 'medium';
    // The names of the four choices in TrackMaster.core.profile.
    var THEME_CHOICE = 'theme';
    var PALETTE_CHOICE = 'palette';
    var FOLLOW_CHOICE = 'dark-with-computer';
    var TEXT_SIZE_CHOICE = 'text-size';
    // What the browser says about the computer's light or dark mode.
    var DARK_COMPUTER = '(prefers-color-scheme: dark)';

    // ### The Choices ###

    // What the person chose, or null where they have not chosen. A value that was kept is used
    // only when it is in the tables above.
    var chosen = { theme: null, palette: null, followsComputer: null, textSize: null };
    // The functions to call when the look changes.
    var listeners = [];
    // The browser's answer about the computer, which also says when it changes.
    var computer = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_COMPUTER) : null;
    // The promise of the read of the kept choices, or null before the first read.
    var choicesLoad = null;

    // Returns the entry of a table with an id, or null.
    function entryOf(table, id) {
        return table.filter(function (entry) { return entry.id === id; })[0] || null;
    }

    // Calls every listener. A listener that throws stops nothing else.
    function tellListeners() {
        listeners.slice().forEach(function (listener) {
            try { listener(); } catch (failure) { console.error('TrackMaster: a listener of the look failed. ' + failure); }
        });
    }

    if (computer && typeof computer.addEventListener === 'function') { computer.addEventListener('change', tellListeners); }

    /**
     * Gives the look that the app shows now.
     * @returns {{theme: string, palette: string, chosenPalette: string, followsComputer: boolean, isDarkForComputer: boolean, textSize: string}}
     *     theme is the id of the theme, such as calm. palette is the id of the palette that
     *     shows, such as night. chosenPalette is the palette the person chose, or the one their
     *     theme starts with, such as navy. followsComputer says whether the app uses dark colors
     *     while the computer does. isDarkForComputer is true when palette is not chosenPalette,
     *     because the computer is in dark mode. textSize is the id of the text size, such as medium.
     */
    function current() {
        var theme = entryOf(THEMES, chosen.theme) || THEMES[0];
        var palette = entryOf(PALETTES, chosen.palette) || entryOf(PALETTES, theme.palette);
        var followsComputer = chosen.followsComputer !== false;
        var usesDark = followsComputer && !palette.dark && !!computer && computer.matches === true;
        return {
            theme: theme.id,
            palette: usesDark ? palette.whenDark : palette.id,
            chosenPalette: palette.id,
            followsComputer: followsComputer,
            isDarkForComputer: usesDark,
            textSize: (entryOf(TEXT_SIZES, chosen.textSize) || entryOf(TEXT_SIZES, FIRST_TEXT_SIZE)).id
        };
    }

    // Returns the part of an object that names a known theme, a known palette, a known text size, or
    // true or false for followsComputer. Anything else is left out.
    function knownChoices(given) {
        var known = {};
        if (entryOf(THEMES, given.theme)) { known.theme = given.theme; }
        if (entryOf(PALETTES, given.palette)) { known.palette = given.palette; }
        if (entryOf(TEXT_SIZES, given.textSize)) { known.textSize = given.textSize; }
        if (typeof given.followsComputer === 'boolean') { known.followsComputer = given.followsComputer; }
        return known;
    }

    /**
     * Reads the person's kept choices, once, and calls the listeners when it has them. A choice
     * the person made while the read was running stays. It starts the app first when that has
     * not happened yet.
     * @returns {Promise<undefined>} Resolves when the choices are read. It never rejects: when
     *     they cannot be read, the app keeps the look that everyone starts with, and the failure
     *     has its line in the browser console.
     */
    function load() {
        if (!choicesLoad) {
            var profile = TrackMaster.core.profile;
            choicesLoad = Promise.all([profile.get(THEME_CHOICE), profile.get(PALETTE_CHOICE), profile.get(FOLLOW_CHOICE), profile.get(TEXT_SIZE_CHOICE)])
                .then(function (kept) {
                    var known = knownChoices({ theme: kept[0], palette: kept[1], followsComputer: kept[2], textSize: kept[3] });
                    Object.keys(known).forEach(function (name) {
                        if (chosen[name] === null) { chosen[name] = known[name]; }
                    });
                    tellListeners();
                }, function () {
                    // A later call reads the choices again.
                    choicesLoad = null;
                });
        }
        return choicesLoad;
    }

    /**
     * Changes the look at once, and keeps the choice for the person on this site in this browser.
     * @param {Object} choice One or more of these.
     * @param {string} [choice.theme] The id of a theme: calm or layered.
     * @param {string} [choice.palette] The id of a palette, such as forest.
     * @param {boolean} [choice.followsComputer] True to use dark colors while the computer does.
     * @param {string} [choice.textSize] The id of a text size, such as large.
     * @returns {Promise<boolean>} True when the browser has the choice for the next visit. False
     *     when it is kept only until the page closes.
     * @throws {Error} The promise is rejected with an Error that has userMessage, when nothing
     *     in choice is known or when the app cannot start.
     */
    function choose(choice) {
        var known = knownChoices(choice || {});
        var names = Object.keys(known);
        if (names.length === 0) {
            return Promise.reject(TrackMaster.core.problem('not-sent', 'TrackMaster does not have that theme, color palette, or text size. ' +
                'Choose one of the others.'));
        }
        names.forEach(function (name) { chosen[name] = known[name]; });
        tellListeners();
        var keptUnder = { theme: THEME_CHOICE, palette: PALETTE_CHOICE, followsComputer: FOLLOW_CHOICE, textSize: TEXT_SIZE_CHOICE };
        return Promise.all(names.map(function (name) {
            return TrackMaster.core.profile.set(keptUnder[name], known[name]);
        })).then(function (kept) { return kept.every(function (isKept) { return isKept === true; }); });
    }

    /**
     * Calls a function whenever the look changes: when the person chooses, when the kept choices
     * are read, and when the computer changes between light and dark mode. The function gets no
     * value; it calls current for the look.
     * @param {Function} listener The function to call.
     * @returns {Function} A function that stops the calls.
     */
    function onChange(listener) {
        if (typeof listener !== 'function') { throw new Error('TrackMaster.look.onChange needs a function.'); }
        listeners.push(listener);
        return function () {
            var index = listeners.indexOf(listener);
            if (index !== -1) { listeners.splice(index, 1); }
        };
    }

    // Returns a frozen copy of a table, so that a screen cannot change it.
    function frozen(table) {
        return Object.freeze(table.map(function (entry) { return Object.freeze(Object.assign({}, entry)); }));
    }

    TrackMaster.look = {
        themes: frozen(THEMES),
        palettes: frozen(PALETTES),
        textSizes: frozen(TEXT_SIZES),
        firstTextSize: FIRST_TEXT_SIZE,
        current: current,
        load: load,
        choose: choose,
        onChange: onChange
    };
})();

/*
This file is part of TrackMaster
src/app/parts/full-screen.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin.
Created: 2026-12-15
Last Modified: 2026-12-15
Summary: Full screen. The app covers the whole browser window, with SharePoint's own bars behind
         it, until the person chooses "Exit full screen" or a site owner edits the page. This
         file keeps that choice, finds SharePoint's bars and its Edit button, and keeps the
         keyboard and screen readers out of the page that the app covers.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       The shell in ui.js draws the app and adds the class tm-full, and the style sheet makes an
       element with that class cover the window.
       SharePoint does not document the names of its own elements, and they can change. When this
       file does not find one, the app still works: it changes nothing, or the shell tells the
       person what to select.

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

    // The name under which the browser tab remembers that full screen is off, followed by the
    // address of the page. SharePoint draws the web part again when a person edits the page, so
    // the choice must outlive this copy of the app. It ends when the person closes the tab.
    var OFF_NAME = 'trackmaster:full-screen-off:';
    // How high the app is drawn in full screen, as the style sheet has it. It is above the
    // Microsoft 365 bar. It is just below SharePoint's Copilot button, which is at 999999, and
    // below SharePoint's own panels and notices, which are at 1000000.
    var LAYER_HEIGHT = 999998;
    // The web part's <div>, the app's own element in it, and the class of that element while it
    // covers the window.
    var MOUNT_ID = 'trackmaster-app';
    var APP = '#' + MOUNT_ID + ' .tm-app';
    var COVERING_CLASS = 'tm-full';
    var COVERING_APP = '#' + MOUNT_ID + ' .' + COVERING_CLASS;
    // How far a box may be from the top left corner of the window, and how much smaller than the
    // window it may be, in pixels, and still count as covering it. A scroll bar of the page can
    // take the second one.
    var EDGE_TOLERANCE = 2;
    var SCROLL_BAR = 24;
    // A bar at the top of the window is lower than this, in pixels. Anything higher is not a bar.
    var BAR_LIMIT = 120;
    // SharePoint opens some panes next to the page, such as Copilot's chat, and makes the page
    // narrower. Such a pane is at least this wide, in pixels. The app needs at least the second
    // width next to it, which is what a person has at 400% zoom.
    var LEAST_PANE = 180;
    var LEAST_APP = 320;
    // The attributes with which SharePoint shows, hides, or moves a part that is already on the page.
    var SHOWING_ATTRIBUTES = ['style', 'class', 'hidden'];
    // SharePoint's own elements. The first is the part of a page that scrolls, under the bars.
    // The others are the Microsoft 365 bar, the site header, and the page's toolbar.
    var SCROLLING_PART = '[data-automation-id="contentScrollRegion"]';
    var BARS = ['#SuiteNavWrapper', '#spSiteHeader', '[data-automation-id="SiteHeader"]', '#spCommandBar'];
    var TOOLBAR_ID = 'spCommandBar';
    var EDIT_BUTTON = '[data-automation-id="pageCommandBarEditButton"]';
    // An element that SharePoint has on a page only while the page is open for editing.
    var EDITED_PART = '[data-automation-id="CanvasZoneEdit"]';
    // How many elements deep the app looks for something that takes room on the page, inside an
    // element that SharePoint adds to the body for its panels.
    var PANEL_DEPTH = 3;
    // Elements that show nothing, so they need no change when the app covers the page.
    var SHOWS_NOTHING = ['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT', 'BASE', 'TITLE'];

    // True when the person turned full screen off. It is kept for the tab too, when the browser allows that.
    var isOff = readIsOff();
    // The functions to call when full screen is turned on or off.
    var listeners = [];
    // Puts the covered page back as it was, or null while the app covers nothing.
    var uncoverPage = null;
    // The bars that are still drawn over the top of the app. People can see them, so they stay in reach.
    var barsOnTop = [];
    // Stops the watch on the page, or null while nothing watches it.
    var stopWatch = null;
    // How much of the app was above the visible part of the window when the person turned full
    // screen on or off, in pixels, or null when the app has no place to put back.
    var placeToKeep = null;

    // ### The Choice ###

    // The name for this page in the browser's storage for the tab.
    function offName() {
        return OFF_NAME + window.location.pathname.toLowerCase();
    }

    // True when this tab remembers that full screen is off. A browser can refuse the storage.
    function readIsOff() {
        try { return window.sessionStorage.getItem(offName()) === '1'; } catch (refused) { return false; }
    }

    // True while the page is open for editing. The app must not cover the page then, because the
    // person needs SharePoint's buttons to save it. SharePoint adds Mode=Edit to the address.
    function pageIsBeingEdited() {
        return /[?&]mode=edit(?:&|$)/i.test(window.location.search) || document.querySelector(EDITED_PART) !== null;
    }

    // Calls every listener. A listener that throws stops nothing else.
    function tellListeners() {
        listeners.slice().forEach(function (listener) {
            try { listener(); } catch (failure) { console.error('TrackMaster: a listener of full screen failed. ' + failure); }
        });
    }

    // True when an element in the web part can cover the window. An element around the web part can
    // prevent it, such as one with a CSS transform. An empty element shows whether it works, so the
    // answer is known also while the app is in its place on the page.
    function windowIsFree() {
        var mount = document.getElementById(MOUNT_ID);
        if (!mount) { return false; }
        var sample = document.createElement('div');
        sample.className = COVERING_CLASS;
        mount.appendChild(sample);
        var box = sample.getBoundingClientRect();
        sample.remove();
        return Math.abs(box.left) <= EDGE_TOLERANCE && Math.abs(box.top) <= EDGE_TOLERANCE &&
            Math.abs(box.width - window.innerWidth) <= SCROLL_BAR && Math.abs(box.height - window.innerHeight) <= SCROLL_BAR;
    }

    /**
     * Gives the width that a pane of SharePoint takes at the right of the page, such as Copilot's
     * chat. The app leaves that part of the window free, also when it does not cover the window.
     * @returns {number} The width in pixels, which is 0 when no pane is open.
     */
    function paneWidth() {
        var region = document.querySelector(SCROLLING_PART);
        var box = region ? region.getBoundingClientRect() : null;
        var free = box && box.width > 0 ? Math.round(window.innerWidth - box.right) : 0;
        return free >= LEAST_PANE ? free : 0;
    }

    // False when a pane of SharePoint leaves too little room for the app. SharePoint's own page then
    // shows, so the person can use the pane.
    function hasRoomForApp() {
        var pane = paneWidth();
        return pane === 0 || window.innerWidth - pane >= LEAST_APP;
    }

    /**
     * Says whether the app can cover the window on this page now. It may not while the page is
     * open for editing, and it cannot when something around the web part keeps it in its place or
     * when a pane of SharePoint needs most of the window.
     * @returns {boolean} True when the person can turn full screen on.
     */
    function canCover() {
        return !pageIsBeingEdited() && hasRoomForApp() && windowIsFree();
    }

    /**
     * Says whether the app should cover the window. It should from the start, until the person
     * turns full screen off in this browser tab. It never should while the page is being edited.
     * @returns {boolean} True when the app should cover the window.
     */
    function isOn() {
        return !isOff && canCover();
    }

    /**
     * Turns full screen on or off for this page, until the person closes the browser tab.
     * @param {boolean} on True to cover the window.
     * @returns {undefined} Nothing.
     */
    function set(on) {
        notePlace();
        isOff = on !== true;
        try {
            if (isOff) { window.sessionStorage.setItem(offName(), '1'); } else { window.sessionStorage.removeItem(offName()); }
        } catch (refused) { /* The choice is then kept until the page is loaded again. */ }
        tellListeners();
    }

    /**
     * Calls a function whenever full screen is turned on or off, when the app can no longer cover
     * the window or can again, such as after the page was edited, when SharePoint's bars change
     * where the app or the content of the page starts, and when a pane next to the page opens or
     * closes. The function gets no value; it calls isOn, canCover, topOfPage, or paneWidth.
     * @param {Function} listener The function to call.
     * @returns {Function} A function that stops the calls.
     */
    function onChange(listener) {
        if (typeof listener !== 'function') { throw new Error('TrackMaster.fullScreen.onChange needs a function.'); }
        listeners.push(listener);
        if (!stopWatch) { stopWatch = watchPage(); }
        return function () {
            var index = listeners.indexOf(listener);
            if (index !== -1) { listeners.splice(index, 1); }
            if (listeners.length === 0 && stopWatch) {
                stopWatch();
                stopWatch = null;
            }
        };
    }

    // Returns a function that runs another one before the browser draws the page again. Many calls
    // before that moment run it once.
    function oncePerFrame(action) {
        var isWaiting = false;
        return function () {
            if (isWaiting) { return; }
            isWaiting = true;
            window.requestAnimationFrame(function () {
                isWaiting = false;
                action();
            });
        };
    }

    // True for an element of the app itself, or inside it.
    function isInApp(element) {
        return element.nodeType === Node.ELEMENT_NODE && element.closest('#' + MOUNT_ID) !== null;
    }

    // Calls a function when a part of the page around the app arrives, leaves, shows, hides, or has
    // moved, and when the window changes size. It returns the function that stops the calls. What
    // happens inside the app changes nothing for the page, and leaving it out keeps the app from
    // answering its own changes without end.
    function onPageChange(action) {
        function onMoved(event) { if (!isInApp(event.target)) { action(); } }
        // The page also gets narrower without any of these events, when a script moves a pane.
        var sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(action) : null;
        var watchedPart = null;
        function watchSize() {
            var region = document.querySelector(SCROLLING_PART);
            if (!sizes || region === watchedPart) { return; }
            sizes.disconnect();
            if (region) { sizes.observe(region); }
            watchedPart = region;
        }
        var watcher = new MutationObserver(function (records) {
            watchSize();
            if (records.some(function (record) { return record.target.isConnected && !isInApp(record.target); })) { action(); }
        });
        watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: SHOWING_ATTRIBUTES });
        window.addEventListener('resize', action);
        document.addEventListener('transitionend', onMoved);
        document.addEventListener('animationend', onMoved);
        watchSize();
        return function () {
            watcher.disconnect();
            if (sizes) { sizes.disconnect(); }
            window.removeEventListener('resize', action);
            document.removeEventListener('transitionend', onMoved);
            document.removeEventListener('animationend', onMoved);
        };
    }

    // Watches the page for as long as someone listens, and returns the function that stops it.
    // SharePoint opens a page for editing without loading it again and without an event that says
    // so, and it draws some of its bars seconds after the app starts.
    function watchPage() {
        var couldCover = canCover();
        var lastTop = topOfPage();
        var lastPane = paneWidth();
        var isStopped = false;
        var stop = onPageChange(oncePerFrame(function () {
            if (isStopped) { return; }
            var canCoverNow = canCover();
            var top = topOfPage();
            var pane = paneWidth();
            if (canCoverNow === couldCover && top === lastTop && pane === lastPane) { return; }
            // A pane can push the app back into the page, and the person was reading something in it.
            if (canCoverNow !== couldCover && !pageIsBeingEdited()) { notePlace(); }
            couldCover = canCoverNow;
            lastTop = top;
            lastPane = pane;
            // SharePoint needs its page back at once when a person edits it.
            if (!canCoverNow && uncoverPage) { uncoverPage(); }
            tellListeners();
        }));
        return function () {
            isStopped = true;
            stop();
        };
    }

    // ### The Place of the App in the Window ###

    // Returns the bars in a list of elements that are drawn at one point of the window, from the
    // highest one down to the app. A bar is as wide as the window. A notice is not, and the first
    // row of a panel is not a bar either, because the panel around it is high. A bar can draw
    // something below its own box, such as a shadow or a second line of text, and that does not count.
    // A bar can get narrower with the page. right is the width of a pane next to the page.
    function barsAbove(layer, drawn, y, right) {
        var bars = [];
        for (var i = 0; i < drawn.length && !layer.contains(drawn[i]); i++) {
            var box = drawn[i].getBoundingClientRect();
            var isBar = box.top <= y && box.bottom > y && box.width >= window.innerWidth - right - SCROLL_BAR;
            for (var node = drawn[i]; isBar && node && !node.contains(layer); node = node.parentElement) {
                isBar = node.getBoundingClientRect().height < BAR_LIMIT;
            }
            if (isBar && !drawn[i].contains(layer)) { bars.push(drawn[i]); }
        }
        return bars;
    }

    // Finds how much of the top of the window something else still covers while the app is in full
    // screen, such as a bar of the organization's own. The app then starts below it. Returns null
    // when the browser cannot say, because a dialog is open that keeps everything else out of reach.
    // right is the width of a pane next to the app.
    function coveredTop(layer, right) {
        var below = 0;
        var bars = [];
        var isKnown = true;
        var ownTop = layer.style.top;
        var scrolled = layer.scrollTop;
        // With the app at the top of the window, what is behind it is never drawn above it.
        if (ownTop) { layer.style.top = '0px'; }
        while (isKnown && below < BAR_LIMIT) {
            var y = below + EDGE_TOLERANCE;
            var drawn = document.elementsFromPoint(Math.round((window.innerWidth - right) / 2), y);
            isKnown = drawn.indexOf(layer) !== -1;
            var found = isKnown ? barsAbove(layer, drawn, y, right) : [];
            if (found.length === 0) { break; }
            // A second bar can be right under the first one, so the next search is below them. Each bar
            // reaches below the point of this search, so the search always moves down and ends.
            below = Math.max.apply(null, found.map(function (bar) { return Math.ceil(bar.getBoundingClientRect().bottom); }));
            bars = bars.concat(found);
        }
        if (ownTop) {
            layer.style.top = ownTop;
            // The browser changes how far the app is scrolled when the app gets taller for a moment.
            if (layer.scrollTop !== scrolled) { layer.scrollTop = scrolled; }
        }
        if (!isKnown) { return null; }
        barsOnTop = bars;
        return below;
    }

    /**
     * Finds where a part of the app that stays in one place of the window, such as the side
     * panel, can start. While the app does not cover the window, that is where the content of
     * the page starts, because SharePoint draws its bars over such a part. In full screen it is
     * the top of the app.
     * @returns {number} The distance from the top of the window in pixels, which is 0 when
     *     nothing is in the way.
     */
    function topOfPage() {
        var layer = document.querySelector(COVERING_APP);
        if (layer) { return Math.max(0, Math.round(layer.getBoundingClientRect().top)); }
        var region = document.querySelector(SCROLLING_PART);
        if (region) { return Math.max(0, Math.round(region.getBoundingClientRect().top)); }
        return BARS.reduce(function (top, selector) {
            var bar = document.querySelector(selector);
            return bar ? Math.max(top, Math.round(bar.getBoundingClientRect().bottom)) : top;
        }, 0);
    }

    // ### The Person's Place in a Long Screen ###

    // In full screen the app's own element scrolls, and otherwise a part of the page does. Notes how
    // much of the app is above what the person sees, before full screen changes.
    function notePlace() {
        var app = document.querySelector(APP);
        if (!app) { return; }
        var isCovering = app.classList.contains(COVERING_CLASS);
        placeToKeep = isCovering ? app.scrollTop : Math.max(0, topOfPage() - app.getBoundingClientRect().top);
    }

    /**
     * Scrolls the app to the place that the person saw before they turned full screen on or off.
     * The shell calls it after the app has its new place. It does nothing when the person did not
     * turn full screen on or off.
     * @param {Element} app The app's own element.
     * @returns {undefined} Nothing.
     */
    function keepPlace(app) {
        var place = placeToKeep;
        placeToKeep = null;
        if (place === null || !document.contains(app)) { return; }
        if (app.classList.contains(COVERING_CLASS)) {
            app.scrollTop = place;
        } else if (place > 0 || app.getBoundingClientRect().top < topOfPage()) {
            var scroller = document.querySelector(SCROLLING_PART) || document.scrollingElement;
            scroller.scrollTop += app.getBoundingClientRect().top - topOfPage() + place;
        }
    }

    // ### The Page That the App Covers ###

    // True when something around an element keeps it from being drawn above the app, whatever its
    // own z-index says. The parts of such an element are stacked among themselves only.
    function isHeldDown(element, layer) {
        for (var node = element.parentElement; node && !node.contains(layer); node = node.parentElement) {
            var style = window.getComputedStyle(node);
            if (style.position === 'fixed' || style.position === 'sticky' || (style.position !== 'static' && style.zIndex !== 'auto') ||
                style.transform !== 'none' || style.filter !== 'none' || style.opacity !== '1' || style.isolation === 'isolate') { return true; }
        }
        return false;
    }

    // Returns the elements of the page that people can see while the app covers it, at any depth. They
    // are drawn above the app: SharePoint's own panels and notices, the see-through layer with its
    // Copilot button, and an open dialog or popover, which the browser itself draws above the whole
    // page. Or they are next to the app, where right is the width of a pane at the right.
    function inView(layer, right) {
        var found = [];
        // A pane that still slides in from outside the window counts too.
        function isNextToApp(element) {
            var box = element.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= window.innerWidth - right - EDGE_TOLERANCE;
        }
        function search(element) {
            if (element === layer) { return; }
            if (right > 0 && isNextToApp(element)) {
                found.push(element);
                return;
            }
            if (parseInt(window.getComputedStyle(element).zIndex, 10) > LAYER_HEIGHT && !isHeldDown(element, layer)) {
                found.push(element);
                return;
            }
            Array.prototype.forEach.call(element.children, search);
        }
        Array.prototype.forEach.call(document.body.children, search);
        [':modal', ':popover-open'].forEach(function (state) {
            // A browser that does not know one of the two names refuses it.
            try { found = found.concat(Array.prototype.slice.call(document.querySelectorAll(state))); } catch (unknown) { return; }
        });
        return found;
    }

    // True when an element, or one inside it down to a depth, takes room on the page. An element
    // with nothing in it can still have a place on the page, with a width and no height.
    function takesRoom(element, depth) {
        var box = element.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) { return true; }
        return depth > 0 && Array.prototype.some.call(element.children, function (child) { return takesRoom(child, depth - 1); });
    }

    /**
     * Keeps the keyboard and screen readers out of everything that the app covers. Without it,
     * the Tab key would move through SharePoint's bars behind the app, where nobody sees the
     * focus. It gives each covered element the browser's inert attribute, and removes the
     * attribute when the app no longer covers the page or is no longer on it. SharePoint's own
     * panels and notices and its Copilot button show above the app, so they are left alone, also
     * when one opens in an element that was covered. So is an element right inside the body with text alone in it,
     * because a screen reader reads SharePoint's announcements from there. An element that
     * SharePoint adds later gets the attribute when it arrives.
     *
     * It also finds where the app must start, because a bar of the organization's own can be
     * drawn above the app. Such a bar can arrive late, and it can go away.
     * @param {Element} layer The app's own element, with the class tm-full.
     * @param {Function} onTop Called with the height in pixels that such a bar covers, at the
     *     start and each time it changes. It is 0 when nothing is over the app.
     * @returns {Function} A function that puts the page back as it was. It can be called twice.
     */
    function cover(layer, onTop) {
        var changed = [];
        // What people see above the app and next to it: the bars at its top, and SharePoint's
        // panels, panes, and buttons.
        var seen = [];
        var top = null;
        // A control that had the keyboard focus when its part got covered. A pane can take the focus
        // a moment before the page makes room for it.
        var lostFocus = null;
        var isDone = false;

        // Gives inert to every element next to the app and next to each element around it.
        function coverAll() {
            for (var inside = layer; inside && inside !== document.body; inside = inside.parentElement) {
                var siblings = inside.parentElement ? inside.parentElement.children : [];
                for (var i = 0; i < siblings.length; i++) {
                    if (siblings[i] !== inside) { coverOne(siblings[i]); }
                }
            }
        }

        // Takes inert away from an element that got it here.
        function release(element) {
            var index = changed.indexOf(element);
            if (index === -1) { return; }
            element.inert = false;
            changed.splice(index, 1);
            if (!lostFocus || !element.contains(lostFocus)) { return; }
            if (document.activeElement === document.body) { lostFocus.focus({ preventScroll: true }); }
            lostFocus = null;
        }

        // Gives inert to one element, or takes it away again when a panel opened in the element.
        function coverOne(element) {
            if (SHOWS_NOTHING.indexOf(element.tagName) !== -1) { return; }
            if (seen.indexOf(element) !== -1) {
                release(element);
                return;
            }
            // What people see can be a small part of something that is covered, such as the site
            // header. Only that part stays in reach then.
            if (seen.some(function (part) { return element.contains(part); })) {
                release(element);
                Array.prototype.forEach.call(element.children, coverOne);
                return;
            }
            // SharePoint puts its panels and its announcements into elements right inside the body.
            var isHolder = element.parentElement === document.body && ((element.childElementCount === 0 && element.tabIndex < 0) || !takesRoom(element, PANEL_DEPTH));
            if (isHolder || element.inert === true) { return; }
            // At the start, the shell moves the focus into the app.
            if (top !== null && element.contains(document.activeElement)) { lostFocus = document.activeElement; }
            element.inert = true;
            changed.push(element);
        }

        // What people can see is found first, because it stays in reach. A bar can arrive inside a
        // part that is covered, and the browser does not find what is inert, so such a part is not
        // inert while the app looks for the bars.
        function update() {
            if (isDone) { return; }
            var right = hasRoomForApp() ? paneWidth() : 0;
            var parts = inView(layer, right);
            changed.filter(function (element) {
                return parts.some(function (part) { return element.contains(part); });
            }).forEach(release);
            var newTop = coveredTop(layer, right);
            seen = barsOnTop.concat(parts);
            coverAll();
            if (newTop === null) { newTop = top === null ? 0 : top; }
            if (newTop === top) { return; }
            top = newTop;
            onTop(top);
            tellListeners();
        }

        function undo() {
            if (isDone) { return; }
            isDone = true;
            watcher.disconnect();
            stopUpdates();
            changed.forEach(function (element) { element.inert = false; });
            changed = [];
            if (uncoverPage === undo) { uncoverPage = null; }
        }

        // The web part removes the app's element when the page is opened for editing, and SharePoint
        // needs its page back then, without a wait for the next frame.
        var watcher = new MutationObserver(function () {
            if (!document.contains(layer)) { undo(); }
        });

        if (uncoverPage) { uncoverPage(); }
        uncoverPage = undo;
        var stopUpdates = onPageChange(oncePerFrame(update));
        watcher.observe(document.body, { childList: true, subtree: true });
        update();
        return undo;
    }

    // ### SharePoint's Edit Button ###

    // True for a button whose name is Edit and nothing more. The site header can have a button
    // named "Edit navigation", which is not the one for the page. An icon next to the name can be a
    // letter of an icon font, from the range that Unicode keeps for private use.
    function isNamedEdit(element) {
        var name = String(element.getAttribute('aria-label') || element.textContent || '').replace(/[\uE000-\uF8FF]/g, '');
        return /^edit$/i.test(name.trim());
    }

    // Returns the first button in a part of the page that passes a test, is in view, and is not
    // the app's own.
    function findButton(part, test) {
        var buttons = part.querySelectorAll('button, [role="button"], [role="menuitem"], a');
        for (var i = 0; i < buttons.length; i++) {
            if (buttons[i].getClientRects().length > 0 && !buttons[i].closest('#trackmaster-app') && test(buttons[i])) { return buttons[i]; }
        }
        return null;
    }

    // Returns SharePoint's Edit button for the page, or null. A button named Edit in another place
    // is not it, because the site's own navigation has one too, and so can another web part.
    function editButton() {
        var toolbar = document.getElementById(TOOLBAR_ID);
        return (toolbar && findButton(toolbar, isNamedEdit)) ||
            findButton(document, function (button) { return button.matches(EDIT_BUTTON); });
    }

    /**
     * Opens the page for editing. It turns full screen off first and then selects SharePoint's
     * own Edit button. SharePoint decides whether the person may edit the page.
     * @returns {boolean} True when the Edit button was found and selected. Otherwise the app
     *     tells the person where the button is.
     */
    function editPage() {
        set(false);
        if (uncoverPage) { uncoverPage(); }
        var button = editButton();
        if (!button) { return false; }
        button.click();
        return true;
    }

    TrackMaster.fullScreen = {
        canCover: canCover,
        isOn: isOn,
        set: set,
        onChange: onChange,
        keepPlace: keepPlace,
        topOfPage: topOfPage,
        paneWidth: paneWidth,
        cover: cover,
        editPage: editPage
    };
})();

/*
This file is part of TrackMaster
src/app/parts/ui.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The shell of the app and its shared parts, as Preact components. The shell is
         TrackMaster.ui.App, which the entry point shows: the sidebar with a button for each main
         screen, the top bar with the signed-in person and their menu, and the screen that the
         browser's address names. Profile settings, where a person chooses the text size, the
         theme, and the colors, is here too. The shared parts are the header of a screen, the card, the badge,
         the filter buttons, the dialog, the side panel, the message, the table, the boxes of a
         form, the menu button, the tabs, and the progress list for a long job.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       A component describes what to show with preact.h. It never builds, changes, or removes
       elements itself. The things a component does to an element are to move the keyboard focus
       to it, which is how a screen reader learns that a screen or a panel opened, to scroll it
       into view or to its top, and to open and close the browser's own dialog.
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
    var useLayoutEffect = preactHooks.useLayoutEffect;
    var useRef = preactHooks.useRef;
    var useId = preactHooks.useId;
    var core = TrackMaster.core;
    var screens = TrackMaster.screens;
    var look = TrackMaster.look;
    var fullScreen = TrackMaster.fullScreen;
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
    // How much of the app may show next to a side panel, in pixels, while the panel still counts as
    // covering the app. A scroll bar can take that much.
    var PANEL_TOLERANCE = 24;
    // A side panel that is open.
    var OPEN_PANEL = '#trackmaster-app .tm-side-panel';
    // The id of the sidebar, which the Menu button names in aria-controls.
    var SIDEBAR_ID = 'tm-side';
    // The address of the screen with the person's own choices.
    var PROFILE_SETTINGS = 'profile-settings';
    // What a person reads when the browser does not keep a choice, such as when it refuses to store data.
    var KEPT_UNTIL_CLOSE_MESSAGE = 'Your browser did not keep this choice, so TrackMaster uses it only until you close ' +
        'this page. To keep it, allow this site to store data in your browser, reload this page, and choose again.';
    // What a person reads when a choice in Profile settings could not be kept for another reason.
    var NOT_KEPT_MESSAGE = 'TrackMaster could not keep this choice. Reload this page, then choose again. ' +
        'If this message shows again, contact your administrator.';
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
    // What a link needs to open a page in a new tab. SharePoint handles a click on a link itself and
    // opens the page in the same tab, whatever the target says, unless data-interception is off.
    var NEW_TAB = { target: '_blank', rel: 'noopener', 'data-interception': 'off' };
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

    // The window width under which a pane of the given width, in pixels, leaves the app as little room
    // as a narrow window has.
    function narrowNextTo(pane) {
        return '(max-width: calc(47.99rem + ' + pane + 'px))';
    }

    // Joins class names, leaving out the empty ones.
    function classes() {
        return Array.prototype.filter.call(arguments, function (name) { return !!name; }).join(' ');
    }

    // The link that the two fixed messages end with.
    function goToHome() {
        return h('p', null, h('a', { href: screens.href(screens.home) }, 'Go to Home'));
    }

    // ### The Header of a Screen, the Card, the Badge, and the Filter Buttons ###

    // Returns a whole number with commas, such as 1,240, and any other value as text.
    function withCommas(value) {
        return typeof value === 'number' && isFinite(value) ? value.toLocaleString('en-US') : text(value);
    }

    /**
     * The header at the top of a screen: its title as the one heading of level 1, with an
     * optional sentence, key numbers, and buttons. Every screen starts with it. The theme
     * decides how it looks, and whether the icon shows.
     * @param {Object} props
     * @param {string} props.title The screen's title.
     * @param {string} [props.icon] The name of an icon, such as people. Only some themes show it.
     * @param {string} [props.about] One sentence about the screen.
     * @param {Array<{label: string, value: (string|number|null)}>} [props.numbers] A few numbers
     *     that answer "how many". A value that is null or left out shows as a dash, so the
     *     header does not move when the number arrives.
     * @param {*} [props.actions] The screen's main buttons.
     * @param {*} [props.children] More of the header, such as a large search box.
     * @returns {Object} The description that Preact draws.
     */
    function Header(props) {
        var numbers = Array.isArray(props.numbers) ? props.numbers : [];
        return h('div', { class: 'tm-head' },
            h('div', { class: 'tm-head-row' },
                props.icon ? h('span', { class: 'tm-head-icon' }, icon(props.icon)) : null,
                h('div', { class: 'tm-head-text' },
                    h('h1', null, text(props.title)),
                    props.about ? h('p', { class: 'tm-lead' }, text(props.about)) : null),
                numbers.length > 0 ? h('dl', { class: 'tm-numbers' }, numbers.map(function (number, index) {
                    var isKnown = number.value !== undefined && number.value !== null;
                    return h('div', { key: index },
                        h('dt', null, text(number.label)),
                        h('dd', null, isKnown ? withCommas(number.value) : h(Fragment, null,
                            h('span', { 'aria-hidden': 'true' }, '\u2013'), h('span', { class: 'tm-vh' }, 'Not known yet'))));
                })) : null,
                props.actions ? h('div', { class: 'tm-actions' }, props.actions) : null),
            props.children);
    }

    /**
     * A card: a box with a heading of level 2 that holds one group of things, such as a short list.
     * @param {Object} props
     * @param {string} props.title The card's heading.
     * @param {*} [props.action] A link or a button next to the heading, such as "All to-dos".
     * @param {*} [props.children] What the card holds.
     * @returns {Object} The description that Preact draws.
     */
    function Card(props) {
        var titleId = useId();
        return h('section', { class: 'tm-card', 'aria-labelledby': titleId },
            h('div', { class: 'tm-card-head' }, h('h2', { id: titleId }, text(props.title)), props.action || null),
            props.children);
    }

    /**
     * A badge: one or two words about a row, such as "Due today". Its color never says anything
     * that its text does not say.
     * @param {Object} props
     * @param {string} props.label The text.
     * @param {boolean} [props.strong] True for the one badge that a person should see first.
     * @returns {Object} The description that Preact draws.
     */
    function Badge(props) {
        return h('span', { class: classes('tm-badge', props.strong && 'tm-badge-strong') }, text(props.label));
    }

    /**
     * Filter buttons for a filter with few values. Each button is on or off, and a screen reader
     * says which.
     * @param {Object} props
     * @param {string} props.label What the buttons filter by, for a screen reader, such as "Contact type".
     * @param {Array<{value: string, label: string, count: number}>} props.choices The buttons:
     *     the value that tells them apart, the text, and how many rows it has, when that is known.
     * @param {Array<string>} [props.chosen] The values that are on.
     * @param {Function} props.onToggle Called with the value and true or false when the person
     *     selects a button.
     * @returns {Object} The description that Preact draws.
     */
    function FilterButtons(props) {
        var chosen = Array.isArray(props.chosen) ? props.chosen : [];
        return h('div', { class: 'tm-filters', role: 'group', 'aria-label': text(props.label) },
            (Array.isArray(props.choices) ? props.choices : []).map(function (choice) {
                var isOn = chosen.indexOf(choice.value) !== -1;
                return h('button', {
                    key: text(choice.value), type: 'button', class: 'tm-filter', 'aria-pressed': isOn ? 'true' : 'false',
                    onClick: function () { props.onToggle(choice.value, !isOn); }
                }, text(choice.label) + (choice.count === undefined ? '' : ' ' + withCommas(choice.count)));
            }));
    }

    /**
     * The words that say how many rows show, such as "1 person", "3 people", or
     * "6 of 1,240 people". A list screen puts them in one line with role="status" that stays on
     * the page, and changes only its text, so a screen reader says the new count.
     * @param {number} shown How many rows show.
     * @param {number} all How many rows there are.
     * @param {string} one The word for one row, such as person.
     * @param {string} many The word for more than one, such as people.
     * @returns {string} The words.
     */
    function countText(shown, all, one, many) {
        var words = withCommas(all) + ' ' + (all === 1 ? one : many);
        return shown === all ? words : withCommas(shown) + ' of ' + words;
    }

    // ### The Fixed Screens ###

    /**
     * The screen for an entry that is not built yet. It shows the entry's title and the phase
     * the screen is planned for.
     * @param {Object} props
     * @param {Object} props.entry The entry of the table of screens, with its phase.
     * @param {*} [props.children] What shows above the sentence, such as a message about this site.
     * @returns {Object} The description that Preact draws.
     */
    function NotBuilt(props) {
        return h(Fragment, null,
            h(Header, { title: props.entry.title, icon: props.entry.icon }),
            props.children,
            h('p', null, 'This screen is not built yet. It is planned for phase ' + text(props.entry.phase) + '.')
        );
    }

    // The screen for an address that names no screen. It never shows the address.
    function NoScreen() {
        return h(Fragment, null,
            h(Header, { title: 'Screen not found', icon: 'info-circle' }),
            h('p', null, 'TrackMaster has no screen at this address.'),
            goToHome()
        );
    }

    // The screen for a site owners' address that someone else opened.
    function OwnersOnly() {
        return h(Fragment, null,
            h(Header, { title: 'Site owners only', icon: 'info-circle' }),
            h('p', null, 'Only site owners can open this screen.'),
            goToHome()
        );
    }

    // Returns the entries in their groups, in the order in which each group first appears.
    function inGroups(items) {
        var groups = [];
        items.forEach(function (entry) {
            var group = groups.filter(function (one) { return one.title === entry.group; })[0];
            if (!group) {
                group = { title: entry.group, entries: [] };
                groups.push(group);
            }
            group.entries.push(entry);
        });
        return groups;
    }

    /**
     * A screen that lists the entries of one place as links, such as More and Settings. Each
     * link has the entry's icon, its title, and what it is for. Entries with a group are under
     * the group's heading. An entry for site owners only is left out for everyone else. An entry
     * with a page of SharePoint links to that page in a new tab, and its text says so.
     * @param {Object} props
     * @param {Object} props.entry The entry of this screen, which has its title and its icon.
     * @param {string} props.about One sentence about the screen.
     * @param {string} props.place The place whose entries are listed: more or settings.
     * @param {{isSiteOwner: boolean}} props.person The signed-in person.
     * @returns {Object} The description that Preact draws.
     */
    function LinkList(props) {
        var items = screens.entries(props.place).filter(function (entry) {
            return !entry.siteOwnersOnly || props.person.isSiteOwner === true;
        });
        function links(entries) {
            return h('ul', { class: 'tm-links' }, entries.map(function (entry) {
                var link = entry.sitePage ? Object.assign({ href: core.site() + entry.sitePage }, NEW_TAB) : { href: screens.href(entry.address) };
                var about = [text(entry.about), entry.sitePage ? '(opens in a new tab)' : ''].filter(function (part) { return !!part; }).join(' ');
                return h('li', { key: entry.address },
                    h('a', link,
                        entry.icon ? h('span', { class: 'tm-link-icon' }, icon(entry.icon)) : null,
                        h('span', { class: 'tm-link-text' },
                            h('span', { class: 'tm-link-title' }, text(entry.title)),
                            about ? h('span', { class: 'tm-link-about' }, about) : null)));
            }));
        }
        return h(Fragment, null,
            h(Header, { title: props.entry.title, icon: props.entry.icon, about: props.about }),
            items.length === 0 ? h('p', null, 'There is nothing here yet.') : null,
            inGroups(items).map(function (group) {
                return h('div', { key: group.title || '', class: 'tm-link-group' },
                    group.title ? h('h2', null, text(group.title)) : null,
                    links(group.entries));
            }));
    }

    function MoreScreen(props) {
        return h(LinkList, { entry: props.entry, about: 'Records you open less often, ways to add many at once, and the recycle bin.', place: 'more', person: props.person });
    }

    function SettingsScreen(props) {
        return h(LinkList, { entry: props.entry, about: 'Tools for site owners.', place: 'settings', person: props.person });
    }

    // ### Profile Settings ###

    // The look that the app shows now. The component draws again when the person chooses another
    // one, and when the computer changes between light and dark mode. It listens before the browser
    // can do anything else, because the kept choices can arrive right after the first drawing.
    function useLook() {
        var lookState = useState(look.current());
        var setLook = lookState[1];
        useLayoutEffect(function () {
            return look.onChange(function () { setLook(look.current()); });
        }, []);
        return lookState[0];
    }

    // One choice of a theme or a palette: a radio button with a name, a few words, and a sample.
    function LookChoice(props) {
        return h('label', { class: 'tm-choice' },
            h('input', { type: 'radio', name: props.name, value: props.entry.id, checked: props.checked, onChange: function () { props.onChoose(props.entry.id); } }),
            h('span', { class: 'tm-choice-text' },
                h('span', { class: 'tm-choice-name' }, text(props.entry.name)),
                h('span', { class: 'tm-choice-about' }, text(props.entry.about))),
            props.children);
    }

    // A small picture of a theme, drawn by the style sheet in the colors that show now.
    function ThemeSample(props) {
        return h('span', { class: 'tm-sample', 'data-theme': props.theme, 'aria-hidden': 'true' },
            h('span', { class: 'tm-sample-side' }), h('span', { class: 'tm-sample-head' }),
            h('span', { class: 'tm-sample-card' }), h('span', { class: 'tm-sample-card' }));
    }

    // A few colors of a palette. data-palette gives this element that palette's colors.
    function PaletteSample(props) {
        return h('span', { class: 'tm-swatch', 'data-palette': props.palette, 'aria-hidden': 'true' },
            h('span', { class: 'tm-swatch-solid' }), h('span', { class: 'tm-swatch-soft' }), h('span', { class: 'tm-swatch-mark' }));
    }

    // Returns the name of a palette, such as Night.
    function paletteName(id) {
        var found = look.palettes.filter(function (palette) { return palette.id === id; })[0];
        return found ? found.name : '';
    }

    // Scrolls so that an element moves by a distance in the window, in pixels. Returns the distance
    // that is left, such as when the screen is already at its top.
    function scrollAway(element, moved) {
        for (var box = element.parentElement; box && Math.abs(moved) >= 1; box = box.parentElement) {
            if (box !== document.documentElement && !/auto|scroll/.test(getComputedStyle(box).overflowY)) { continue; }
            var before = box.scrollTop;
            box.scrollTop = before + moved;
            moved -= box.scrollTop - before;
        }
        return moved;
    }

    // The text size: a slider with a notch for each size, and a button at each end that moves it by
    // one notch, for a person who cannot drag. Both change the app at once. The text above them gets
    // another height then, so the part scrolls, or gets space above it, to stay under the pointer.
    function TextSize(props) {
        var sizes = look.textSizes;
        var baseId = useId();
        var index = 0;
        sizes.forEach(function (size, at) { if (size.id === props.value) { index = at; } });
        // What a screen reader says after a button. It reads the slider's own value by itself.
        var saidState = useState('');
        var setSaid = saidState[1];
        var rowRef = useRef(null);
        // Where the slider was in the window when the person chose, or null.
        var placeRef = useRef(null);
        // The space above this part, in pixels, for what scrolling cannot do at the top of the screen.
        // It stays until the screen closes, because taking it away would move the part again.
        var spaceState = useState(0);
        var space = spaceState[0];
        var setSpace = spaceState[1];

        useLayoutEffect(function () {
            if (placeRef.current === null) { return; }
            var moved = rowRef.current.getBoundingClientRect().top - placeRef.current;
            placeRef.current = null;
            // The space goes first when the part moved down, and scrolling does the rest.
            var taken = Math.min(space, Math.max(0, moved));
            var left = scrollAway(rowRef.current, moved - taken);
            setSpace(space - taken + Math.max(0, -left));
        }, [props.value]);

        function choose(at) {
            if (!sizes[at] || at === index) { return; }
            placeRef.current = rowRef.current.getBoundingClientRect().top;
            props.onChoose(sizes[at].id);
        }

        // A button that cannot go on stays a button that the keyboard can reach, so it keeps the focus.
        function stepButton(step, name, className) {
            return h('button', {
                type: 'button', class: classes('tm-btn tm-size-btn', className), title: name, 'aria-disabled': sizes[index + step] ? 'false' : 'true',
                onClick: function () {
                    if (!sizes[index + step]) { return; }
                    setSaid('Text size: ' + sizes[index + step].name);
                    choose(index + step);
                }
            }, h('span', { class: 'tm-size-letter', 'aria-hidden': 'true' }, 'A'), h('span', { class: 'tm-vh' }, name));
        }

        return h('div', { class: 'tm-choices', style: { paddingTop: space + 'px' } },
            h('h2', { id: baseId + '-title' }, 'Text size'),
            h('div', { class: 'tm-size' },
                h('div', { class: 'tm-size-row', ref: rowRef },
                    stepButton(-1, 'Smaller text', null),
                    h('div', { class: 'tm-size-track' },
                        h('input', {
                            type: 'range', class: 'tm-size-slider', min: 1, max: sizes.length, step: 1, value: index + 1,
                            'aria-labelledby': baseId + '-title', 'aria-describedby': baseId + '-hint', 'aria-valuetext': text(sizes[index].name),
                            onInput: function (event) { setSaid(''); choose(Number(event.target.value) - 1); }
                        }),
                        h('div', { class: 'tm-size-marks', 'aria-hidden': 'true' }, sizes.map(function (size) {
                            return h('span', { key: size.id, class: size.id === look.firstTextSize ? 'tm-size-start' : null });
                        }))),
                    stepButton(1, 'Larger text', 'tm-size-btn-large')),
                h('p', { class: 'tm-size-now' }, 'Your text size: ' + text(sizes[index].name)),
                h('p', { class: 'tm-hint', id: baseId + '-hint' }, 'This changes the text only. To make everything larger, use the zoom of your browser.'),
                h('p', { class: 'tm-vh', role: 'status' }, saidState[0])),
            props.children);
    }

    /**
     * Profile settings: the choices that each person makes for themself. It has the text size, the
     * theme, the colors, and whether the app uses dark colors while the computer does. A choice
     * changes the app at once, and is kept for the person on this site in this browser.
     * @param {Object} props
     * @param {Object} props.entry The entry of this screen, which has its title and its icon.
     * @returns {Object} The description that Preact draws.
     */
    function ProfileSettings(props) {
        var shown = useLook();
        var groupName = useId();
        // The message about the last choice, or null: which choice it is about, such as theme and
        // calm, its kind, and its text.
        var problemState = useState(null);
        var problem = problemState[0];
        var setProblem = problemState[1];
        var problemRef = useRef(null);

        // A message under a choice at the bottom of the window would be out of view. The one about the
        // text size does not scroll, because the slider would move away from the pointer.
        useLayoutEffect(function () {
            if (problem && problem.name !== 'textSize' && problemRef.current) { problemRef.current.scrollIntoView({ block: 'nearest' }); }
        }, [problem]);

        function choose(name, value) {
            var choice = {};
            choice[name] = value;
            look.choose(choice).then(function (isKept) {
                setProblem(isKept ? null : { name: name, value: value, kind: 'warning', text: KEPT_UNTIL_CLOSE_MESSAGE });
            }, function (error) {
                setProblem({
                    name: name, value: value, kind: 'error',
                    text: error && typeof error.userMessage === 'string' && error.userMessage ? error.userMessage : NOT_KEPT_MESSAGE
                });
            });
        }

        // The message about one choice, right after it, or null. A screen reader says it at once.
        function problemAt(name, value) {
            if (!problem || problem.name !== name || problem.value !== value) { return null; }
            return h('div', { class: 'tm-choices-problem', ref: problemRef, role: problem.kind === 'warning' ? 'alert' : null },
                h(Message, { kind: problem.kind }, problem.text));
        }

        return h(Fragment, null,
            h(Header, {
                title: props.entry.title, icon: props.entry.icon,
                about: 'Your choices change TrackMaster at once. They are kept for you in this browser, for this site.'
            }),
            h(TextSize, { value: shown.textSize, onChoose: function (id) { choose('textSize', id); } },
                // The message is about every size, so it stays while the person goes on choosing.
                problemAt('textSize', problem && problem.value)),
            h('fieldset', { class: 'tm-choices' },
                h('legend', null, h('h2', null, 'Theme')),
                h('div', { class: 'tm-choices-list' }, look.themes.map(function (theme) {
                    return h(Fragment, { key: theme.id },
                        h(LookChoice, {
                            entry: theme, name: groupName + '-theme', checked: shown.theme === theme.id,
                            onChoose: function (id) { choose('theme', id); }
                        }, h(ThemeSample, { theme: theme.id })),
                        problemAt('theme', theme.id));
                }))),
            h('fieldset', { class: 'tm-choices' },
                h('legend', null, h('h2', null, 'Colors')),
                h('div', { class: 'tm-choices-list' }, look.palettes.map(function (palette) {
                    return h(Fragment, { key: palette.id },
                        h(LookChoice, {
                            entry: palette, name: groupName + '-palette', checked: shown.chosenPalette === palette.id,
                            onChoose: function (id) { choose('palette', id); }
                        }, h(PaletteSample, { palette: palette.id })),
                        problemAt('palette', palette.id));
                })),
                h(Field, {
                    label: 'Use dark colors when this computer does', type: 'checkbox', markOptional: false, value: shown.followsComputer,
                    onChange: function (event) { choose('followsComputer', event.target.checked); },
                    hint: 'While your computer is in dark mode, TrackMaster shows Night, or High contrast dark if you chose High contrast light.'
                }),
                problemAt('followsComputer', shown.followsComputer),
                // The line stays on the page, so a screen reader says the text when it changes.
                h('p', { class: 'tm-choices-now', role: 'status' }, shown.isDarkForComputer ?
                    'Your computer is in dark mode now, so TrackMaster shows ' + paletteName(shown.palette) + ' instead of ' +
                    paletteName(shown.chosenPalette) + '.' : '')));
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
            return h(Fragment, null,
                h(Header, { title: entry.title, icon: entry.icon }),
                h('p', { role: 'status' }, 'TrackMaster is loading ' + text(entry.title) + '.'));
        }
        if (neededFile && file.status === 'failed') {
            return h(Fragment, null,
                h(Header, { title: entry.title, icon: entry.icon }),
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
                href: screens.href(entry.address), onClick: props.onFollow,
                'aria-current': screens.isOpen(entry, props.address) ? 'page' : null
            }, entry.icon ? icon(entry.icon) : null, h('span', { class: 'tm-nav-label' }, text(entry.title))));
    }

    /**
     * The sidebar: the name TrackMaster and the site's title at its top, a link for each main
     * screen, and at its bottom Settings for site owners, the button for full screen, and the
     * button for the width of the sidebar. In a narrow window it opens as a drawer from the Menu
     * button, with a Close button.
     * @param {Object} props
     * @param {Object} props.person The signed-in person.
     * @param {string} props.siteTitle The site's title, or '' before it is read.
     * @param {string} props.address The address that is open.
     * @param {boolean} props.narrow True when the sidebar shows icons only.
     * @param {boolean} props.canWiden False when there is room for the icons only. The button for the
     *     width of the sidebar is then left out.
     * @param {Function} props.onWidth Called with true to make the sidebar narrow and false to make it wide.
     * @param {Function} props.onFullScreen Called with true to cover the window and false to stop.
     * @param {boolean} props.covers True while the app covers the window.
     * @param {boolean} props.canCover False when the app cannot cover the window on this page.
     * @param {Function} props.onClose Called when the person closes the drawer.
     * @param {Function} [props.onFollow] Called when the person selects the link of a screen.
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
                    return h(SidebarLink, { key: entry.address, entry: entry, address: props.address, onFollow: props.onFollow });
                })),
                h('ul', { class: 'tm-nav tm-nav-bottom' },
                    showsSettings ? h(SidebarLink, { entry: settingsEntry, address: props.address, onFollow: props.onFollow }) : null,
                    props.canCover ? h('li', null,
                        h('button', {
                            type: 'button', class: 'tm-side-btn', onClick: function () { props.onFullScreen(!props.covers); }
                        }, props.covers ? icon('fullscreen-exit') : icon('fullscreen'),
                        h('span', { class: 'tm-nav-label' }, props.covers ? 'Exit full screen' : 'Full screen'))) : null,
                    props.canWiden ? h('li', null,
                        h('button', {
                            type: 'button', class: 'tm-side-btn tm-side-width', onClick: function () { props.onWidth(!props.narrow); }
                        }, props.narrow ? icon('arrow-bar-right') : icon('arrow-bar-left'), h('span', { class: 'tm-nav-label' }, widthLabel))) : null)));
    }

    /**
     * Shows who is signed in: the person's picture and their name, on the button that opens
     * their menu. Every value from SharePoint is shown as text.
     * @param {Object} props
     * @param {{name: string, account: string, picture: string}} props.person The signed-in
     *     person, as TrackMaster.core.me gives them.
     * @returns {Object} The description that Preact draws.
     */
    function SignedInPerson(props) {
        var person = props.person;
        // The address of the picture, or '' for none. A picture that does not load is left out, so the
        // page shows no broken image, and the one from Microsoft Graph takes its place when there is one.
        var pictureState = useState(text(person.picture));
        var picture = pictureState[0];
        var setPicture = pictureState[1];
        var hasAskedRef = useRef(false);
        // A person whose display name is empty, or only spaces, is shown by their sign-in name.
        var name = text(person.name).trim() || text(person.account).trim();

        function pictureFailed() {
            setPicture('');
            if (hasAskedRef.current) { return; }
            hasAskedRef.current = true;
            core.otherPicture().then(setPicture, function () { /* The name shows without a picture. The failure has its line in the console. */ });
        }

        return h('span', { class: 'tm-person' },
            // The alt text is empty, because the person's name is in the text next to the picture.
            picture ? h('img', {
                class: 'tm-person-picture', src: picture, alt: '', width: 32, height: 32, onError: pictureFailed
            }) : null,
            h('span', { class: 'tm-person-text' },
                h('span', { class: 'tm-vh' }, 'Signed in as '),
                h('span', { class: 'tm-person-name' }, name))
        );
    }

    // The menu under the person's name: their own choices, and for a site owner the way to edit
    // the SharePoint page, whose own Edit button is behind the app in full screen.
    function PersonMenu(props) {
        var items = [{ label: 'Profile settings', icon: 'person-gear', href: screens.href(PROFILE_SETTINGS) }];
        if (props.person.isSiteOwner === true) {
            items.push({ label: 'Edit this page', icon: 'pencil-square', onSelect: props.onEditPage });
        }
        return h(Menu, { label: 'Your menu', face: h(SignedInPerson, { person: props.person }), items: items, end: true });
    }

    // The top bar: the Menu button and the name TrackMaster, which show in a narrow window
    // only, and the signed-in person with their menu.
    function TopBar(props) {
        return h('div', { class: 'tm-top' },
            h('div', { class: 'tm-top-row' },
                h('button', {
                    type: 'button', class: 'tm-btn tm-menu-btn', ref: props.menuRef,
                    'aria-expanded': props.menuOpen ? 'true' : 'false', 'aria-controls': SIDEBAR_ID, onClick: props.onMenuOpen
                }, icon('list'), 'Menu'),
                h('span', { class: 'tm-top-brand' }, 'TrackMaster'),
                h('div', { class: 'tm-top-right' }, h(PersonMenu, { person: props.person, onEditPage: props.onEditPage }))));
    }

    // The distance from the top of the window at which a part of the app that stays in one place
    // starts, such as an open side panel. In full screen it is the top of the app. Otherwise it is
    // under SharePoint's bars, which would cover the part's first controls. isUsed says whether the
    // part shows now. covers is whether the app covers the window, when the caller knows it.
    function useTopOfPage(isUsed, covers) {
        var topState = useState(0);
        var setTop = topState[1];
        useLayoutEffect(function () {
            if (!isUsed) { return undefined; }
            function measure() { setTop(fullScreen.topOfPage()); }
            measure();
            // The shell has drawn the app in its new place by the next frame.
            return fullScreen.onChange(function () { window.requestAnimationFrame(measure); });
        }, [isUsed, covers]);
        return topState[0];
    }

    // ### The Shell ###

    /**
     * The shell around every screen: the sidebar, the top bar, the screen that the browser's
     * address names, and the version line. It keeps the width of the sidebar as a choice of
     * the person, opens the sidebar as a drawer in a narrow window, and moves the keyboard
     * focus to the screen when the address changes, so a screen reader reads the new screen.
     * @param {Object} props
     * @param {Object} props.person The signed-in person, as TrackMaster.core.me gives them.
     * @param {{covers: boolean, canCover: boolean, top: number, pane: number}} props.full Whether
     *     the app covers the window now, whether it can on this page, how far from the top of the
     *     window it then starts, and the width of a pane of SharePoint at the right.
     * @param {Object} props.layerRef The ref of the app's own element, which scrolls in full screen.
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
        // True while the app says where SharePoint's Edit button is, because it could not find it.
        var editHelpState = useState(false);
        var showsEditHelp = editHelpState[0];
        var setShowsEditHelp = editHelpState[1];
        // True after the Escape key hid the name that shows next to an icon of the narrow sidebar.
        var hiddenNamesState = useState(false);
        var hidesNames = hiddenNamesState[0];
        var setHidesNames = hiddenNamesState[1];
        // A pane next to the app can leave so little width that the sidebar shows its icons only, as if
        // the person had chosen that.
        var isTight = props.full.pane > 0 && window.matchMedia(narrowNextTo(props.full.pane)).matches;
        // Draws the shell again when the window changes and the pane keeps its width.
        var redraw = useState(0)[1];
        var showsIconsOnly = narrow || isTight;
        var pageTop = useTopOfPage(true, props.full.covers);
        // Where the sidebar starts. It is as tall as the rest of the window.
        var top = props.full.covers ? props.full.top : pageTop;
        var mainRef = useRef(null);
        var menuRef = useRef(null);
        var closeRef = useRef(null);
        var sidebarRef = useRef(null);
        // The address that was open before, so the focus moves only when it changes.
        var openedRef = useRef(null);

        // The screen follows the browser's address and the table of screens.
        useLayoutEffect(function () {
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
        // because the person may be reading the SharePoint page around the app. When the app covers
        // the control that has the focus, useFullScreen moves it.
        useLayoutEffect(function () {
            if (openedRef.current === null) {
                openedRef.current = current.address;
                return;
            }
            if (openedRef.current === current.address) { return; }
            openedRef.current = current.address;
            focusElement(mainRef.current);
            // In full screen the app scrolls and not the page, so the new screen starts at its top.
            if (props.full.covers && props.layerRef.current) { props.layerRef.current.scrollTop = 0; }
        }, [current.address]);

        // The drawer takes the focus when it opens.
        useLayoutEffect(function () {
            if (menuOpen) { focusElement(closeRef.current); }
        }, [menuOpen]);

        // The sidebar is a drawer in a narrow window only. When the window changes to wide or to
        // narrow, the control that has the focus in the sidebar can go away, and so can the Menu
        // button. The focus then moves to the Menu button, or to the link of the open screen.
        useLayoutEffect(function () {
            var query = window.matchMedia(NARROW_WINDOW);
            var sidebar = sidebarRef.current;
            // True while the focus is in the sidebar or on the Menu button. The browser takes the focus
            // from a control that is no longer shown before it says that the window changed, and that
            // does not count.
            var hasFocus = false;
            function onFocusIn(event) { hasFocus = sidebar.contains(event.target) || event.target === menuRef.current; }
            function onFocusOut(event) { if (event.target.getClientRects().length > 0) { hasFocus = false; } }
            function onWindowChange() {
                setMenuOpen(false);
                // An open side panel covers a narrow window, and takes the focus itself.
                if (!hasFocus || (query.matches && document.querySelector(OPEN_PANEL))) { return; }
                focusElement(query.matches ? menuRef.current : sidebar.querySelector('a[aria-current="page"]') || sidebar.querySelector('a'));
            }
            document.addEventListener('focusin', onFocusIn);
            document.addEventListener('focusout', onFocusOut);
            query.addEventListener('change', onWindowChange);
            return function () {
                document.removeEventListener('focusin', onFocusIn);
                document.removeEventListener('focusout', onFocusOut);
                query.removeEventListener('change', onWindowChange);
            };
        }, []);

        // Next to a pane, the width that is left can change while the pane keeps its own width. The
        // button for the width of the sidebar then goes away, so the focus moves from it to the link
        // of the open screen.
        useLayoutEffect(function () {
            if (props.full.pane === 0) { return undefined; }
            var query = window.matchMedia(narrowNextTo(props.full.pane));
            function onRoomChange() {
                var sidebar = sidebarRef.current;
                if (query.matches && document.activeElement === sidebar.querySelector('.tm-side-width')) {
                    focusElement(sidebar.querySelector('a[aria-current="page"]') || sidebar.querySelector('a'));
                }
                redraw(function (count) { return count + 1; });
            }
            query.addEventListener('change', onRoomChange);
            return function () { query.removeEventListener('change', onRoomChange); };
        }, [props.full.pane]);

        // The buttons at the bottom of the sidebar keep the focus when the person selects them. The
        // sidebar then has another height, so the button can be out of view until something scrolls
        // to it. Before the new height is known, the wrong part would scroll.
        useLayoutEffect(function () {
            var focused = document.activeElement;
            if (top !== fullScreen.topOfPage()) { return; }
            if (sidebarRef.current && sidebarRef.current.contains(focused)) { focused.scrollIntoView({ block: 'nearest' }); }
        }, [props.full.covers, top, showsIconsOnly]);

        // The name next to an icon can cover a part of the screen, so the Escape key hides it, also
        // when only the pointer is on the icon. It does that before anything else that Escape does.
        useEffect(function () {
            if (!showsIconsOnly || hidesNames) { return undefined; }
            function onKeyDown(event) {
                if (event.key !== 'Escape' || window.matchMedia(NARROW_WINDOW).matches) { return; }
                if (!sidebarRef.current.querySelector('a:hover, button:hover, a:focus-visible, button:focus-visible')) { return; }
                event.preventDefault();
                setHidesNames(true);
            }
            document.addEventListener('keydown', onKeyDown, true);
            return function () { document.removeEventListener('keydown', onKeyDown, true); };
        }, [showsIconsOnly, hidesNames]);

        // Closes the drawer. The focus goes back to the Menu button first, because the drawer and
        // the shaded part are about to go away, and the browser would otherwise drop the focus.
        function closeDrawer() {
            var focused = document.activeElement;
            if (!focused || focused === document.body || focused.closest('.tm-side-holder, .tm-backdrop')) { focusElement(menuRef.current); }
            setMenuOpen(false);
        }

        function onWidth(makeNarrow) {
            setNarrow(makeNarrow);
            core.profile.set(SIDEBAR_CHOICE, makeNarrow ? SIDEBAR_NARROW : SIDEBAR_WIDE)
                .then(null, function () { /* The choice is kept for this page only. The failure has its line in the console. */ });
        }

        // The drawer closes, as it does when the person opens a screen from it.
        function onFullScreen(on) {
            if (menuOpen) { closeDrawer(); }
            fullScreen.set(on);
        }

        function onEditPage() {
            if (!fullScreen.editPage()) { setShowsEditHelp(true); }
        }

        function onSidebarKeyDown(event) {
            if (event.key === 'Escape' && menuOpen && !event.defaultPrevented) {
                event.preventDefault();
                closeDrawer();
            }
        }

        // The drawer covers a part of the screen, so it closes when the keyboard focus leaves it.
        // The shaded part next to it closes it by itself.
        function onSidebarFocusOut(event) {
            var next = event.relatedTarget;
            if (!menuOpen || !next || sidebarRef.current.contains(next) || next.closest('.tm-backdrop')) { return; }
            setMenuOpen(false);
        }

        // The names show again when the focus or the pointer gets to another control of the sidebar.
        function onSidebarEnter(event) {
            var control = event.target.closest('a, button');
            if (hidesNames && control && !control.contains(event.relatedTarget)) { setHidesNames(false); }
        }

        return h('div', {
            class: classes('tm-shell', showsIconsOnly && 'tm-shell-narrow', hidesNames && 'tm-names-hidden', menuOpen && 'tm-menu-open'),
            style: { '--tm-top': top + 'px' }
        },
            h('button', { type: 'button', class: 'tm-skip', onClick: function () { focusElement(mainRef.current); } }, 'Skip to the screen'),
            // The open drawer can have the focus itself, so a click on a part of it that is not a
            // control keeps the focus in it, and Escape still works.
            h('div', {
                class: 'tm-side-holder', ref: sidebarRef, tabindex: menuOpen ? -1 : null, onKeyDown: onSidebarKeyDown, onFocusOut: onSidebarFocusOut,
                onFocusIn: onSidebarEnter, onPointerOver: onSidebarEnter
            },
                h(Sidebar, {
                    person: person, siteTitle: siteTitle, address: current.address, narrow: narrow, canWiden: !isTight,
                    covers: props.full.covers, canCover: props.full.canCover, onFullScreen: onFullScreen,
                    onWidth: onWidth, onClose: closeDrawer, onFollow: menuOpen ? closeDrawer : null, closeRef: closeRef
                })),
            menuOpen ? h('button', {
                type: 'button', class: 'tm-backdrop', tabindex: -1, 'aria-label': 'Close menu', onClick: closeDrawer
            }) : null,
            h(TopBar, {
                person: person, menuOpen: menuOpen, menuRef: menuRef, onEditPage: onEditPage,
                onMenuOpen: function () { setMenuOpen(true); }
            }),
            h('div', { class: 'tm-main', id: MAIN_ID, tabindex: -1, ref: mainRef },
                h(ScreenView, { current: current, person: person }),
                h('p', { class: 'tm-foot' }, versionLine())),
            h(Dialog, { open: showsEditHelp, title: 'Edit this page', onClose: function () { setShowsEditHelp(false); } },
                h('p', null, 'TrackMaster could not find SharePoint\'s Edit button. Close this message, then select Edit ' +
                    'in the bar at the top of this page.')));
    }

    // Covers the window with the app while full screen is on. layerRef is the ref of the app's own
    // element, and isReady is true once the shell shows, so a person always has a way out of full
    // screen. Returns whether the app covers the window, whether it can on this page, how far from
    // the top of the window it starts, and the width of a pane of SharePoint at the right.
    function useFullScreen(layerRef, isReady) {
        var onState = useState(fullScreen.isOn);
        var isOn = onState[0];
        var setIsOn = onState[1];
        var canCoverState = useState(fullScreen.canCover);
        var setCanCover = canCoverState[1];
        var topState = useState(0);
        var setTop = topState[1];
        var paneState = useState(fullScreen.paneWidth);
        var setPane = paneState[1];
        var covers = isReady && isOn;

        useLayoutEffect(function () {
            return fullScreen.onChange(function () {
                setIsOn(fullScreen.isOn());
                setCanCover(fullScreen.canCover());
                setPane(fullScreen.paneWidth());
            });
        }, []);

        // The style sheet has made the element cover the window by now, so the app can measure it.
        useLayoutEffect(function () {
            var app = layerRef.current;
            if (!covers || !app) { return undefined; }
            var focused = document.activeElement;
            var uncover = fullScreen.cover(app, setTop);
            fullScreen.keepPlace(app);
            // The browser takes the focus away from a part that is covered, so it moves into the app.
            if (focused && focused.closest('[inert]')) { focusElement(document.getElementById(MAIN_ID)); }
            // By the time this runs, the app is back in its place on the page.
            return function () {
                uncover();
                fullScreen.keepPlace(app);
                setTop(0);
            };
        }, [covers]);

        return { covers: covers, canCover: canCoverState[0], top: covers ? topState[0] : 0, pane: paneState[0] };
    }

    /**
     * The whole app, as one Preact component. The entry point shows it in the web part's <div>.
     * It is a region with a name, not a main landmark, because the SharePoint page around the
     * web part already has one. It starts the app, which asks SharePoint who is signed in, and
     * then shows the shell. While SharePoint has not answered, it shows a line that says so,
     * and when the start fails, a message that says what went wrong and what to do next. It
     * gives the region the theme, the color palette, and the text size that the person chose, and
     * covers the window with it once the shell shows.
     * @returns {Object} The description of the app that Preact draws.
     */
    function App() {
        // status is asking, known, or failed. person is set when it is known, and message when it failed.
        var viewState = useState({ status: 'asking', person: null, message: '' });
        var view = viewState[0];
        var setView = viewState[1];
        var layerRef = useRef(null);
        var shownLook = useLook();
        var full = useFullScreen(layerRef, view.status === 'known');

        useEffect(function () {
            // The kept choices need the signed-in person, so they arrive just after the shell does.
            look.load();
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

        // The parts of the app that stay in one place of the window leave the pane free in either case.
        var style = { '--tm-right': full.pane + 'px' };
        if (full.covers) {
            style.top = full.top + 'px';
            style.right = full.pane + 'px';
        }
        return h('section', {
            class: classes('tm-app', full.covers && 'tm-full'), 'aria-label': 'TrackMaster', ref: layerRef,
            'data-theme': shownLook.theme, 'data-palette': shownLook.palette, 'data-text-size': shownLook.textSize, style: style
        }, view.status === 'known' ? h(Shell, { person: view.person, full: full, layerRef: layerRef }) :
            h('div', { class: 'tm-start' },
                h('h1', null, 'TrackMaster'),
                h('p', { class: 'tm-lead' }, versionLine()),
                view.status === 'failed' ?
                    h(Message, { kind: 'error' }, text(view.message)) :
                    h('p', { role: 'status' }, 'TrackMaster is finding out who is signed in.')));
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
     * stays behind it. It takes the keyboard focus when it opens, closes with the Escape key
     * wherever the focus is in the app, and puts the focus back on the button or link that opened
     * it, unless the person moved on to something else. In a narrow window, and next to a pane of
     * SharePoint that leaves little room, it covers the whole app, so it also closes when the focus
     * leaves it. A screen that puts the panel in the address opens and closes it from the address,
     * so the Back button closes it too.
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
        var panelRef = useRef(null);
        var titleRef = useRef(null);
        var openerRef = useRef(null);
        // The latest onClose, because the listener for the Escape key stays while the panel is open.
        var onCloseRef = useRef(null);
        var titleId = useId();
        var top = useTopOfPage(props.open === true);
        onCloseRef.current = props.onClose;

        useLayoutEffect(function () {
            if (!props.open) { return undefined; }
            openerRef.current = document.activeElement;
            focusElement(titleRef.current);

            // True while nothing of the app shows next to the panel. The width of the window does not
            // say that, because a pane of SharePoint can take a part of it.
            function coversApp() {
                var panel = panelRef.current;
                var app = panel ? panel.closest('.tm-app') : null;
                if (!app) { return false; }
                var box = app.getBoundingClientRect();
                var own = panel.getBoundingClientRect();
                return own.left <= box.left + PANEL_TOLERANCE && own.right >= box.right - PANEL_TOLERANCE;
            }
            // True for an element outside the panel and outside a dialog that is open over it.
            function isElsewhere(element) {
                var panel = panelRef.current;
                return !!panel && !panel.contains(element) && !element.contains(panel) && !element.closest('dialog');
            }
            // True for a part of the SharePoint page that the panel does not cover, such as its bars or
            // a pane next to the app. In full screen, every part that can get the focus is in view.
            function isNextToPanel(element) {
                if (element.closest('#trackmaster-app')) { return false; }
                if (document.querySelector('#trackmaster-app .tm-full')) { return true; }
                var box = element.getBoundingClientRect();
                var panel = panelRef.current.getBoundingClientRect();
                return box.right <= panel.left || box.left >= panel.right || box.bottom <= panel.top || box.top >= panel.bottom;
            }
            // The panel closes when the focus is behind it, where nobody can see it.
            function onFocusIn(event) {
                if (isElsewhere(event.target) && !isNextToPanel(event.target) && coversApp()) { onCloseRef.current(); }
            }
            // The app can get narrower while the focus is in the part that the panel then covers. The
            // app has its new width by the next frame.
            function onRoomChange() {
                window.requestAnimationFrame(function () {
                    var focused = document.activeElement || document.body;
                    if (!coversApp() || panelRef.current.contains(focused) || focused.closest('dialog')) { return; }
                    if (focused !== document.body && isElsewhere(focused) && isNextToPanel(focused)) { return; }
                    focusElement(titleRef.current);
                });
            }
            // Escape belongs first to a menu or a dialog that is open, and to the SharePoint page when
            // the focus is there.
            function onKeyDown(event) {
                var from = event.target;
                if (event.key !== 'Escape' || event.defaultPrevented || from.closest('dialog')) { return; }
                if (from !== document.body && !from.closest('.tm-app')) { return; }
                event.preventDefault();
                onCloseRef.current();
            }
            document.addEventListener('focusin', onFocusIn);
            document.addEventListener('keydown', onKeyDown);
            window.addEventListener('resize', onRoomChange);
            var stopListening = fullScreen.onChange(onRoomChange);
            return function () {
                document.removeEventListener('focusin', onFocusIn);
                document.removeEventListener('keydown', onKeyDown);
                window.removeEventListener('resize', onRoomChange);
                stopListening();
                var opener = openerRef.current;
                var focused = document.activeElement;
                openerRef.current = null;
                if (!focused || focused === document.body || (panelRef.current && panelRef.current.contains(focused))) { focusElement(opener); }
            };
        }, [props.open]);

        if (!props.open) { return null; }

        // The panel can have the focus itself, so a click on its text does not count as leaving it.
        return h('div', {
            class: 'tm-side-panel', role: 'dialog', 'aria-labelledby': titleId, tabindex: -1, ref: panelRef, style: { top: top + 'px' }
        },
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
     * first and the last, and Escape closes the menu and puts the focus back on the button. The
     * menu also closes with a click outside it and when the focus leaves it.
     * @param {Object} props
     * @param {string} props.label The button's text, which also names the menu.
     * @param {*} [props.face] What the button shows in place of its text and icon, such as a
     *     person's picture and name. It must have text in it, which names the button.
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

        useLayoutEffect(function () {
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
                if (open) { focusChoice(startRef.current, startRef.current === -1 ? -1 : 1); }
                setOpen(true);
            }
        }

        // Escape closes the menu also while the focus is on its button.
        function onMenuKeyDown(event) {
            if (event.key !== 'Escape' || !open || event.defaultPrevented) { return; }
            event.preventDefault();
            close(true);
        }

        function onListKeyDown(event) {
            var buttons = choiceButtons();
            var index = buttons.indexOf(document.activeElement);
            if (event.key === 'ArrowDown') { focusChoice(index + 1, 1); }
            // The list itself has the focus after a click between its choices.
            else if (event.key === 'ArrowUp') { focusChoice(index === -1 ? -1 : index - 1, -1); }
            else if (event.key === 'Home') { focusChoice(0, 1); }
            else if (event.key === 'End') { focusChoice(buttons.length - 1, -1); }
            else if (event.key === 'Tab') { setOpen(false); return; }
            else { return; }
            event.preventDefault();
        }

        // The browser names no next control when its window loses the focus. The menu stays open then.
        function onFocusOut(event) {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) { setOpen(false); }
        }

        function choice(item, index) {
            var content = [item.icon ? icon(item.icon) : null, text(item.label)];
            if (item.href) {
                return h('li', { key: index, role: 'none' },
                    h('a', { role: 'menuitem', class: 'tm-menu-item', href: item.href, tabindex: -1, onClick: function () { close(true); } }, content));
            }
            return h('li', { key: index, role: 'none' },
                h('button', {
                    type: 'button', role: 'menuitem', class: 'tm-menu-item', tabindex: -1, disabled: item.disabled === true,
                    onClick: function () { close(true); if (typeof item.onSelect === 'function') { item.onSelect(); } }
                }, content));
        }

        return h('div', { class: classes('tm-menu', props.end && 'tm-menu-end'), onFocusOut: onFocusOut, onKeyDown: onMenuKeyDown },
            h('button', {
                type: 'button', class: classes('tm-btn', props.small && 'tm-btn-small', props.face && 'tm-btn-face'), ref: buttonRef,
                'aria-haspopup': 'menu', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': listId,
                onClick: function () { startRef.current = 0; setOpen(!open); }, onKeyDown: onButtonKeyDown
            }, props.face || [props.icon ? icon(props.icon) : null, text(props.label)], icon('chevron-down')),
            // The list can have the focus itself, so a click on a choice that cannot be used keeps it open.
            open ? h('ul', {
                class: 'tm-menu-list', id: listId, role: 'menu', 'aria-label': text(props.label), tabindex: -1, ref: listRef, onKeyDown: onListKeyDown
            }, items.map(choice)) : null);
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
    screens.add({ address: PROFILE_SETTINGS, title: 'Profile settings', icon: 'person-gear', view: ProfileSettings });

    TrackMaster.ui.App = App;
    TrackMaster.ui.NotBuilt = NotBuilt;
    TrackMaster.ui.Header = Header;
    TrackMaster.ui.Card = Card;
    TrackMaster.ui.Badge = Badge;
    TrackMaster.ui.FilterButtons = FilterButtons;
    TrackMaster.ui.countText = countText;
    TrackMaster.ui.Dialog = Dialog;
    TrackMaster.ui.SidePanel = SidePanel;
    TrackMaster.ui.Message = Message;
    TrackMaster.ui.Table = Table;
    TrackMaster.ui.Field = Field;
    TrackMaster.ui.Menu = Menu;
    TrackMaster.ui.Tabs = Tabs;
    TrackMaster.ui.Progress = Progress;
})();

/*
This file is part of TrackMaster
src/app/parts/lists.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: The table of lists. It has the definition of every TrackMaster list and of the Record
         Files library: the internal name, the display name, the description, and every column
         with its settings. It also has the 12 starting rows. List setup, the forms, and the
         migration all read the lists from here.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       docs/data-model.md describes the same lists for people. Change both together.
       A new option of a choice column is added here first. List setup then adds it to the site.
       An internal name never changes after a site has the list or the column.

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

    // ### The Options of Choice Columns ###

    // State and province options, as on the current People list.
    var STATES = ['Alabama', 'Alaska', 'Alberta', 'American Samoa', 'Arizona', 'Arkansas', 'British Columbia',
        'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
        'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Manitoba', 'Maryland', 'Massachusetts',
        'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'Newfoundland and Labrador',
        'New Brunswick', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
        'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ohio', 'Oklahoma', 'Ontario', 'Oregon', 'Pennsylvania',
        'Puerto Rico', 'Prince Edward Island', 'Rhode Island', 'Quebec', 'Saskatchewan', 'South Carolina', 'South Dakota',
        'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
        'Yukon'];

    // Country and region options, as on the current People list.
    var COUNTRIES = ['Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Antigua and Barbuda', 'Argentina',
        'Armenia', 'Austria', 'Azerbaijan', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin',
        'Bhutan', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso',
        'Burundi', 'Cabo Verde', 'Cambodia', 'Cameroon', 'Canada', 'Central African Republic', 'Chad', 'Channel Islands',
        'Chile', 'China', 'Colombia', 'Comoros', 'Congo', 'Costa Rica', 'Côte d\'Ivoire', 'Croatia', 'Cuba', 'Cyprus',
        'Czech Republic', 'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic', 'DR Congo', 'Ecuador', 'Egypt',
        'El Salvador', 'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia', 'Faeroe Islands', 'Finland',
        'France', 'French Guiana', 'Gabon', 'Gambia', 'Georgia', 'Germany', 'Ghana', 'Gibraltar', 'Greece', 'Grenada',
        'Guatemala', 'Guinea', 'Guinea-Bissau', 'Guyana', 'Haiti', 'Holy See', 'Honduras', 'Hong Kong', 'Hungary',
        'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Isle of Man', 'Israel', 'Italy', 'Jamaica', 'Japan',
        'Jordan', 'Kazakhstan', 'Kenya', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Latvia', 'Lebanon', 'Lesotho', 'Liberia',
        'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Macao', 'Madagascar', 'Malawi', 'Malaysia', 'Maldives',
        'Mali', 'Malta', 'Mauritania', 'Mauritius', 'Mayotte', 'Mexico', 'Moldova', 'Monaco', 'Mongolia', 'Montenegro',
        'Morocco', 'Mozambique', 'Myanmar', 'Namibia', 'Nepal', 'Netherlands', 'Nicaragua', 'Niger', 'Nigeria',
        'North Korea', 'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Panama', 'Paraguay', 'Peru', 'Philippines',
        'Poland', 'Portugal', 'Qatar', 'Réunion', 'Romania', 'Russia', 'Rwanda', 'Saint Helena', 'Saint Kitts and Nevis',
        'Saint Lucia', 'Saint Vincent and the Grenadines', 'San Marino', 'Sao Tome & Principe', 'Saudi Arabia', 'Senegal',
        'Serbia', 'Seychelles', 'Sierra Leone', 'Singapore', 'Slovakia', 'Slovenia', 'Somalia', 'South Africa',
        'South Korea', 'South Sudan', 'Spain', 'Sri Lanka', 'State of Palestine', 'Sudan', 'Suriname', 'Sweden',
        'Switzerland', 'Syria', 'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'The Bahamas', 'Timor-Leste', 'Togo',
        'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Uganda', 'Ukraine', 'United Arab Emirates',
        'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan', 'Venezuela', 'Vietnam', 'Western Sahara', 'Yemen',
        'Zambia', 'Zimbabwe'];

    // Honorific options, as on the current People list.
    var HONORIFICS = ['Mr.', 'Ms.', 'Mrs.', 'Mx.', 'Dr.', 'Sir', 'Rev. Dr.', 'Ing.', 'Eur. Ing.', 'Professor', 'Father',
        'Mother', 'Sis.', 'Fr.', 'Pr.', 'Br.', 'Sr.', 'Elder', 'Rabbi', 'Shaykh', 'Emi.', 'Roshi', 'Sensei', 'Ven.'];

    // Job rank options, as on the current People list.
    var JOB_RANKS = ['Learner', 'Research Fellow', 'Assistant Professor', 'Assistant Research Investigator',
        'Assistant Research Scientist', 'Clinical Assistant Professor', 'Collegiate Assistant Professor',
        'Research Assistant Professor', 'Associate Professor', 'Associate Research Investigator',
        'Associate Research Scientist', 'Clinical Associate Professor', 'Collegiate Associate Professor',
        'Research Associate Professor', 'Clinical Professor', 'Collegiate Professor', 'Research Investigator',
        'Research Professor', 'Research Scientist', 'Emerita', 'Emeritus', 'Professor'];

    // Program cycle options, as on the current Program Cycle Summary list.
    var CYCLES = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032',
        'FY2019-2020', 'FY2020-2021', 'FY2021-2022', 'FY2022-2023', 'FY2023-2024', 'FY2024-2025', 'FY2025-2026',
        'FY2026-2027', 'FY2027-2028', 'FY2028-2029', 'FY2029-2030', 'FY2030-2031', 'FY2031-2032', 'FY2032-2033',
        '2019-2020', '2020-2021', '2021-2022', '2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027',
        '2027-2028', '2028-2029', '2029-2030', '2030-2031', '2031-2032', '2032-2033', '2019-Fall', '2020-Fall',
        '2021-Fall', '2022-Fall', '2023-Fall', '2024-Fall', '2025-Fall', '2026-Fall', '2027-Fall', '2028-Fall',
        '2029-Fall', '2030-Fall', '2031-Fall', '2032-Fall', '2019-Winter', '2020-Winter', '2021-Winter', '2022-Winter',
        '2023-Winter', '2024-Winter', '2025-Winter', '2026-Winter', '2027-Winter', '2028-Winter', '2029-Winter',
        '2030-Winter', '2031-Winter', '2032-Winter', '2019-Summer', '2020-Summer', '2021-Summer', '2022-Summer',
        '2023-Summer', '2024-Summer', '2025-Summer', '2026-Summer', '2027-Summer', '2028-Summer', '2029-Summer',
        '2030-Summer', '2031-Summer', '2032-Summer'];

    // Publisher options, as on the current Citations list.
    var PUBLISHERS = ['ABC News', 'American Journal of Psychiatry', 'AP News', 'BBC News',
        'Canadian Primary Care Sentinel Surveillance Network (CPCSSN)', 'CNN', 'Fox', 'Fox News',
        'Harvard Health Publishing', 'IntuitionLabs', 'JAMA Psychiatry', 'Johns Hopkins Medicine',
        'Journal of Medical Internet Research', 'Mayo Clinic', 'Mental Health America',
        'National Alliance on Mental Illness (NAMI)', 'Nature Medicine', 'Newsbreak', 'NPR', 'Other', 'Oxford Academic',
        'PBS', 'Psychiatric Times', 'Psychology Today', 'PubMed', 'Queen\'s University', 'Royal College of Nursing',
        'SLEEP', 'Skywork.ai', 'South Dakota Pharmacists Association (SDPHA)', 'The Lancet Psychiatry',
        'The New York Times', 'Touched by Type 1', 'U.S. News & World Report', 'University of California',
        'University of California, Irvine', 'University of Michigan', 'University of Michigan - Dearborn',
        'University of Michigan - Flint', 'University of Michigan Press', 'University of Oregon', 'WebMD',
        'World Health Organization (WHO)', 'World Sleep Society'];

    // Journal options, as on the current Publications list.
    var JOURNALS = ['ABC News', 'Acta Psychiatrica Scandinavica', 'Acta Psychologica', 'Addiction', 'Advanced Materials',
        'Alzheimer Disease and Associated Disorders', 'Alzheimer’s and Dementia', 'Amazon', 'Amazon Publishing',
        'American Journal of Epidemiology', 'American Journal of Political Science', 'American Journal of Psychiatry',
        'American Journal of Public Health', 'American Psychologist', 'Annals of Clinical Psychiatry',
        'Annual Review of Anthropology', 'Annual Review of Clinical Psychology', 'Annual Review of Public Health',
        'arXiv', 'Assessment', 'Audible', 'Autism', 'Behaviour Research and Therapy', 'Bioinformatics',
        'Biological Psychiatry', 'Biological Psychiatry Global Open Science', 'Bipolar Disorders', 'BJPsych Open',
        'Brain: A Journal of Neurology', 'Ca-A Cancer Journal for Clinicians', 'Cell',
        'Child and Adolescent Psychiatry and Mental Health', 'Child Development',
        'Chinese Journal of Clinical Psychology', 'Chinese Journal of Psychology', 'Circulation', 'Circulation Research',
        'Clinical Diabetes', 'Clinical Psychology Review', 'CNN', 'Comprehensive R Archive Network (CRAN)',
        'Depression and Anxiety', 'Diabetes', 'Diabetes Care', 'Diabetes Care On Air',
        'Diabetes Research and Clinical Practice', 'Diabetes Spectrum', 'Diabetes, Obesity, and Cardiometabolic CARE',
        'Diabetologia', 'Environmental Health Perspectives', 'Environmental Science & Technology', 'Ethics',
        'European Child & Adolescent Psychiatry', 'European Heart Journal', 'Evidence-Based Mental Health', 'Fox',
        'Fox News', 'Frontiers in Psychiatry', 'Frontiers in Psychology', 'General Psychiatry', 'GitHub',
        'Harvard Review of Psychiatry', 'Health Affairs', 'Health Psychology Review',
        'IEEE Transactions on Biomedical Engineering', 'Indian Journal of Psychiatry', 'Infant and Child Development',
        'International Journal of Bipolar Disorders', 'JAMA Cardiology', 'JAMA Psychiatry',
        'JAMA: The Journal of the American Medical Association', 'Journal of Affective Disorders',
        'Journal of Behavioral Addictions', 'Journal of Biomedical Informatics',
        'Journal of Child Psychology and Psychiatry', 'Journal of Child Psychology and Psychiatry and Allied Disciplines',
        'Journal of Clinical Sleep Medicine', 'Journal of Consulting and Clinical Psychology',
        'Journal of Epidemiology and Community Health', 'Journal of Health Economics', 'Journal of Law Reform',
        'Journal of Medical Internet Research', 'Journal of Neurology, Neurosurgery and Psychiatry',
        'Journal of Neuroscience', 'Journal of Psychiatric Research', 'Journal of Psychopathology and Clinical Science',
        'Journal of Sleep Research', 'Journal of the American Academy of Child & Adolescent Psychiatry',
        'Journal of the American Academy of Child and Adolescent Psychiatry', 'Journal of the American Chemical Society',
        'Journal of the American College of Cardiology', 'Journal of the American Medical Informatics Association',
        'Journal of the American Statistical Association', 'Lancet Diabetes & Endocrinology', 'LGBT Health', 'LIFE',
        'Michigan Journal of Community Service Learning', 'Michigan Journal of Economics', 'Michigan Journal of Medicine',
        'Michigan Public', 'Michigan Quarterly Review', 'Michigan Technology Community News',
        'MMWR Recommendations and Reports', 'Molecular Autism', 'Molecular Cancer', 'Molecular Psychiatry', 'MSNBC',
        'Nature', 'Nature Biotechnology', 'Nature Climate Change', 'Nature Communications', 'Nature Genetics',
        'Nature Human Behaviour', 'Nature Medicine', 'Nature Nanotechnology', 'Nature Neuroscience',
        'Nature Reviews Endocrinology', 'Nature Reviews Microbiology', 'NBC', 'Neuron',
        'Neuroscience and Biobehavioral Reviews', 'New England Journal of Medicine', 'New York Times', 'NPR', 'NPR News',
        'Open Journal of Psychiatry', 'Other', 'PBS', 'PLOS Medicine', 'PNAS Nexus', 'Premier Journal of Psychology',
        'Proceedings of the National Academy of Sciences of the United States of America (PNAS)', 'Psychiatry Research',
        'Psychological Assessment', 'Psychological Bulletin', 'Psychological Medicine', 'Psychological Science',
        'Psychotherapy and Psychosomatics', 'PubMed Central', 'Schizophrenia', 'Schizophrenia Bulletin', 'Science',
        'Science Advances', 'Sketchfab', 'Sleep', 'Sleep Medicine', 'Sleep Medicine Reviews', 'Social Science & Medicine',
        'Taiwanese Society of Psychiatry', 'Telangana Journal of Psychiatry', 'The American Economic Review',
        'The American Journal of Geriatric Psychiatry', 'The American Journal of Psychiatry',
        'The American Journal of Sociology', 'The BMJ (British Medical Journal)', 'The Economist',
        'The Journal of Clinical Endocrinology & Metabolism', 'The Lancet', 'The Lancet Diabetes & Endocrinology',
        'The Lancet Psychiatry', 'The Lancet Public Health', 'TIME', 'Translational Psychiatry',
        'Trends in Cognitive Sciences', 'U-M Health Research Resource Library (KB)', 'University of Michigan Press',
        'Wall Street Journal', 'WEMU', 'World Psychiatry'];

    var CONTACT_TYPES = ['Member', 'Prospective Member', 'Alumni', 'Community Partner', 'EFDC Leadership', 'EFDC Staff',
        'Peer-to-Peer Partner', 'U-M Communication Contact', 'U-M External Partner', 'U-M Partner', 'U-M Staff',
        'Undergraduate Student', 'Vendor', 'Other'];
    var PROGRAM_TYPES = ['Grant', 'Research incubator', 'Peer to Peer', 'Presentation series', 'Ongoing program',
        'Project', 'Other program'];
    var APPLICATION_STATUSES = ['Inquiry', 'Applied', 'Under review', 'Accepted', 'Completed', 'Declined', 'Withdrawn'];
    var BUDGET_CATEGORIES = ['General', 'Campaign', 'Conference', 'Education Activities', 'Food and Snacks',
        'Promotion Activities', 'Recognition Activities'];
    var ORGANIZATION_TYPES = ['School', 'School district', 'Intermediate school district', 'University', 'Health system',
        'Foundation', 'Community partner', 'Vendor', 'Government agency', 'Other'];

    // How a reminder rule or a cleanup rule compares a column with a value.
    var CONDITIONS = ['equals', 'does not equal', 'is one of', 'is not one of', 'is empty', 'is not empty'];

    // The internal names of the lists, without the document library. Three columns offer them as choices.
    var TM_LIST_NAMES = ['tmUmSchools', 'tmUmDepartments', 'tmOrganizations', 'tmTeams', 'tmGroups', 'tmPrograms',
        'tmConsultationTypes', 'tmPeople', 'tmPersonEmails', 'tmOrganizationContacts', 'tmGroupMemberships',
        'tmCommunityRules', 'tmProgramCycles', 'tmProgramApplications', 'tmProgramSteps', 'tmApplicationSteps',
        'tmProgramApplicationContacts', 'tmProgramBudgetEntries', 'tmConsultations', 'tmEvents', 'tmEventParticipants',
        'tmPublications', 'tmCitations', 'tmReferrals', 'tmEmailTracker', 'tmEmailRecipients', 'tmFormSubmissions',
        'tmInteractions', 'tmInteractionPeople', 'tmAutomations', 'tmAutomationRequests', 'tmDigitalAssets',
        'tmTaxonomy', 'tmTags', 'tmTaxonomyLinks', 'tmTagLinks', 'tmFieldSettings', 'tmSavedViews', 'tmEmailDomains',
        'tmReminderRules', 'tmTodos', 'tmCleanupRules'];

    // ### Functions That Describe a Column ###

    // Each helper returns the definition of one column. The options are:
    //   required, unique, indexed   true or false. A unique column is always indexed.
    //   def, defFormula             the default value, or a formula that gives it
    //   desc                        the description shown in the list settings
    //   choices, fillIn, radio      for choice columns
    //   decimals, min, max          for number and currency columns
    //   rich, lines                 for multi-line text columns
    //   dateTime                    true for a date with a time. Dates have no time otherwise.
    //   maxLength                   for single-line text columns
    //   validation                  { formula, message }
    //   onDelete                    'Restrict' or 'Cascade', for a lookup column
    //   formula, result             for calculated columns. result is Text, Number, Currency, DateTime, or Boolean.
    //   view                        false keeps the column out of the All Items view
    // A formula names another column by its internal name in braces, such as {EndDate}. {Title} is the title column.

    function column(type, name, display, options) {
        var definition = { type: type, name: name, display: display };
        var given = options || {};
        Object.keys(given).forEach(function (key) { definition[key] = given[key]; });
        return definition;
    }
    function text(name, display, options) { return column('Text', name, display, options); }
    function note(name, display, options) { return column('Note', name, display, options); }
    function choice(name, display, choices, options) {
        var definition = column('Choice', name, display, options);
        definition.choices = choices;
        return definition;
    }
    function multiChoice(name, display, choices, options) {
        var definition = column('MultiChoice', name, display, options);
        definition.choices = choices;
        return definition;
    }
    function number(name, display, options) { return column('Number', name, display, options); }
    function currency(name, display, options) { return column('Currency', name, display, options); }
    function date(name, display, options) { return column('DateTime', name, display, options); }
    function yesNo(name, display, options) {
        var definition = column('Boolean', name, display, options);
        if (definition.def === undefined) { definition.def = '0'; }
        return definition;
    }
    function url(name, display, options) { return column('URL', name, display, options); }
    function person(name, display, options) { return column('User', name, display, options); }
    function lookup(name, display, targetList, options) {
        var definition = column('Lookup', name, display, options);
        definition.to = targetList;
        return definition;
    }
    function multiLookup(name, display, targetList, options) {
        var definition = column('LookupMulti', name, display, options);
        definition.to = targetList;
        return definition;
    }
    function calculated(name, display, result, formula, options) {
        var definition = column('Calculated', name, display, options);
        definition.result = result;
        definition.formula = formula;
        return definition;
    }

    // Columns that many lists have.
    function active() {
        return yesNo('Active', 'Active', { def: '1', desc: 'No hides this row from the pickers in the app.' });
    }
    function notes(options) {
        var given = options || {};
        return note('Notes', 'Notes', { rich: given.rich === true, lines: given.lines || 6 });
    }
    function systemColumns() {
        return [
            number('SysVersion', 'System Version', { decimals: 0, min: 1, def: '1', view: false,
                desc: 'Used by flows to tell their own changes from a person\'s changes. Do not edit.' }),
            text('SysFlow', 'System Flow', { maxLength: 128, def: 'NA', view: false,
                desc: 'The last flow that changed this row. Do not edit.' })
        ];
    }
    function legacyKey() {
        return text('LegacyKey', 'Legacy Key', { indexed: true, view: false,
            desc: 'The old list and row this row was copied from, such as Engagement History:124. Empty for rows added after the migration.' });
    }

    // Formulas that more than one list uses. dateColumn is the internal name of a date column.
    function fiscalYearFormula(dateColumn) {
        var d = '{' + dateColumn + '}';
        return '=TEXT(IF(AND(MONTH(' + d + ')>=1,MONTH(' + d + ')<=6),YEAR(' + d + ')-1,YEAR(' + d + ')),"0000")&"-"&' +
            'TEXT(IF(AND(MONTH(' + d + ')>=7,MONTH(' + d + ')<=12),YEAR(' + d + ')+1,YEAR(' + d + ')),"0000")';
    }
    function calendarYearFormula(dateColumn) {
        return '=TEXT(YEAR({' + dateColumn + '}),"0000")';
    }

    // The People list uses these columns in two formulas. Naming a column in a calculated column lets column
    // formatting read that column even when it is not in the view.
    var PEOPLE_FORMATTING_COLUMNS = 'CONCATENATE({ID},{UniqName},{Title},{ContactType},{PreferredEmail})&' +
        'CONCATENATE({JobTitle},{JobRank},{Department})&' +
        'CONCATENATE({HasReceivedServices},{HasAttendedEvents},{LastServiceDate},{LastEventAttendanceDate},{Active},{ProfilePictureURL})';

    // An email address has no spaces, one @ that is not the first character, and a period after the @ that is not
    // the last character. An empty value passes.
    function emailAddressFormula(columnName) {
        var c = '{' + columnName + '}';
        return '=IF(LEN(' + c + ')<=0,TRUE,AND(ISERROR(FIND(" ",' + c + ',1)),IF(ISERROR(FIND("@",' + c + ',2)),FALSE,' +
            'AND(ISERROR(FIND("@",' + c + ',FIND("@",' + c + ',2)+1)),IF(ISERROR(FIND(".",' + c + ',FIND("@",' + c + ',2)+2)),FALSE,' +
            'FIND(".",' + c + ',FIND("@",' + c + ',2)+2)<LEN(' + c + '))))))';
    }

    // ### The Lists ###

    // Each list has:
    //   name       the internal name, which becomes the last part of the list's address
    //   display    the name people see
    //   desc       the list description
    //   title      settings for the built-in Title column: display, required, unique, indexed, def, defFormula, desc
    //   columns    the other columns, in the order of docs/data-model.md
    //   membersRole, onlyOwnRows   permissions that differ from the site's. See the Taxonomy and Tags lists.
    //   library    true for a document library. Its address has no /Lists/ part, and it has no title settings.
    // Every list and the library also have the Legacy Key column, which TrackMaster.lists.columns adds.

    var LISTS = [

        // --- Reference lists ---

        {
            name: 'tmUmSchools', display: 'U-M Schools and Colleges',
            desc: 'One row per University of Michigan school, college, or institute that appoints faculty.',
            title: { display: 'Name', required: true, unique: true },
            columns: [
                choice('Campus', 'Campus', ['UM Ann Arbor', 'UM Flint', 'UM Dearborn'], { required: true }),
                url('Website', 'Website'),
                note('Aliases', 'Aliases', { desc: 'Other spellings of the name, one per line.' }),
                calculated('DisplayName', 'Display Name', 'Text', '={Title}&IF({Campus}="",""," - "&{Campus})'),
                active(),
                notes()
            ]
        },
        {
            name: 'tmUmDepartments', display: 'U-M Departments',
            desc: 'One row per standardized appointing department.',
            title: { display: 'Department', required: true },
            columns: [
                lookup('UmSchool', 'School', 'tmUmSchools', { required: true, indexed: true }),
                note('McommunityPrefixes', 'MCommunity Prefixes',
                    { desc: 'Department prefixes from MCommunity, separated by commas.' }),
                active()
            ]
        },
        {
            name: 'tmOrganizations', display: 'Organizations',
            desc: 'One row per organization, such as a school, a district, a university, a foundation, or a vendor.',
            title: { display: 'Name', required: true, unique: true },
            columns: [
                choice('OrganizationType', 'Organization Type', ORGANIZATION_TYPES, { required: true }),
                lookup('ParentOrganization', 'Parent Organization', 'tmOrganizations', { indexed: true,
                    desc: 'A school points to its district, and a district to its intermediate school district.' }),
                choice('SchoolLevel', 'School Level', ['Elementary', 'Middle', 'High', 'K-12', 'Other'], { desc: 'Schools only.' }),
                note('Aliases', 'Aliases', { desc: 'Other names, one per line.' }),
                url('Website', 'Website'),
                text('Email', 'Email', { desc: 'The organization\'s main contact address, not a person\'s.' }),
                text('Phone', 'Phone'),
                text('Fax', 'Fax'),
                note('MailingAddress', 'Mailing Address'),
                text('City', 'City'),
                choice('StateProvince', 'State/Province', STATES, { fillIn: true }),
                choice('CountryRegion', 'Country/Region', COUNTRIES, { fillIn: true }),
                text('County', 'County'),
                text('NcesId', 'NCES ID', { desc: 'The national school ID, when known.' }),
                calculated('DisplayName', 'Display Name', 'Text', '={Title}&IF(ISBLANK({City}),""," ("&{City}&")")'),
                active(),
                notes()
            ]
        },
        {
            name: 'tmTeams', display: 'Teams',
            desc: 'One row per internal team or core.',
            title: { display: 'Team Name', required: true, unique: true },
            columns: [
                text('Description', 'Description'),
                url('SharedDrive', 'Shared Drive'),
                url('WebPage', 'Web Page'),
                url('Slack', 'Slack'),
                text('TeamsAccount', 'Teams Account', { desc: 'The email address of the team\'s Microsoft Teams group.' }),
                url('GitHub', 'GitHub'),
                url('Calendar', 'Team Calendar'),
                text('McommunityGroup', 'MCommunity Group', { desc: 'The email address of the team\'s MCommunity group.' }),
                lookup('Leader', 'Team Leader', 'tmPeople', { required: true }),
                multiLookup('FacultyLeads', 'Faculty Leads', 'tmPeople'),
                multiLookup('TeamMembers', 'Team Members', 'tmPeople'),
                active()
            ]
        },
        {
            name: 'tmGroups', display: 'Groups',
            desc: 'One row per group of people: an MCommunity group, a community, or a group edited by hand.',
            title: { display: 'Group Name', required: true, unique: true },
            columns: [
                choice('GroupType', 'Group Type', ['MCommunity', 'Community', 'Manual'], { required: true }),
                note('Description', 'Description'),
                lookup('Leader', 'Group Leader', 'tmPeople'),
                text('McommunityGroup', 'MCommunity Group', { unique: true,
                    desc: 'The email address of the MCommunity group whose members this group copies.',
                    validation: { formula: emailAddressFormula('McommunityGroup'),
                        message: 'Enter the group\'s email address, such as example-group@umich.edu.' } }),
                text('TeamsAccount', 'Teams Account', { desc: 'The email address of the group\'s Microsoft Teams group.' }),
                url('SharedDrive', 'Group Drive'),
                url('WebPage', 'Group Web Page'),
                url('Slack', 'Slack'),
                url('GitHub', 'GitHub'),
                url('Calendar', 'Calendar'),
                text('MeetingSchedule', 'Meeting Schedule'),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'The program this group belongs to.' }),
                yesNo('IsCenterMembershipGroup', 'Is Center Membership Group',
                    { desc: 'Yes on the one group whose members are the center\'s members.' }),
                calculated('DisplayName', 'Display Name', 'Text',
                    '=IF({Active},{Title}&IF({McommunityGroup}<>""," ("&{McommunityGroup}&")",""))'),
                active(),
                notes({ rich: true })
            ]
        },
        {
            name: 'tmPrograms', display: 'Programs',
            desc: 'One row per program or offering.',
            title: { display: 'Program', required: true, unique: true },
            columns: [
                text('ShortName', 'Short Name', { required: true, desc: 'Used in cycle and application titles, such as P2P.' }),
                note('Description', 'Description'),
                lookup('ProgramManager', 'Program Manager', 'tmPeople'),
                lookup('Team', 'Primary Team', 'tmTeams'),
                choice('ProgramType', 'Program Type', PROGRAM_TYPES, { required: true }),
                choice('TrackingMode', 'Tracking Mode', ['People', 'Organizations'], { required: true, def: 'People',
                    desc: 'Whether each application is for a person or for an organization.' }),
                url('Documents', 'Documents'),
                url('Webpage', 'Webpage'),
                active()
            ]
        },
        {
            name: 'tmConsultationTypes', display: 'Consultation Types',
            desc: 'One row per type of consultation a team provides.',
            title: { display: 'Consultation Type', required: true, unique: true },
            columns: [
                lookup('Program', 'Program', 'tmPrograms'),
                lookup('Team', 'Provided By', 'tmTeams', { required: true }),
                note('Description', 'Description', { rich: true }),
                active()
            ]
        },

        // --- People and their links ---

        {
            name: 'tmPeople', display: 'People',
            desc: 'One row per person.',
            title: { display: 'Full Name', required: false },
            columns: [
                text('UniqName', 'UniqName', { required: true, unique: true,
                    desc: 'The U-M UniqName, or the email address of a person outside U-M.',
                    validation: { formula: '=IF(ISNUMBER(SEARCH("umich.edu",{UniqName})),FALSE,TRUE)',
                        message: 'Enter the UniqName only, without @umich.edu or @med.umich.edu.' } }),
                choice('ContactType', 'Contact Type', CONTACT_TYPES, { required: true, def: 'Other' }),
                choice('Honorific', 'Honorific', HONORIFICS),
                text('FirstName', 'First Name'),
                text('LastName', 'Last Name'),
                text('Credentials', 'Credentials', { maxLength: 60, desc: 'Such as M.D., Ph.D., separated by commas.' }),
                text('PreferredEmail', 'Preferred Email', { indexed: true,
                    desc: 'The address to use for this person. It is one of the person\'s rows in Person Emails.',
                    validation: { formula: '=IF(OR({PreferredEmail}="",ISNUMBER(SEARCH("@",{PreferredEmail}))),TRUE,FALSE)',
                        message: 'Enter an email address, such as name@example.org.' } }),
                person('TeamsAccount', 'Teams Account', { desc: 'The person\'s Michigan Medicine account, when they have one.' }),
                yesNo('DoNotContact', 'Do Not Contact', { desc: 'Yes means send this person nothing.' }),
                lookup('Organization', 'Organization', 'tmOrganizations', { indexed: true, desc: 'The person\'s main employer or school.' }),
                lookup('UmSchool', 'U-M School', 'tmUmSchools', { indexed: true }),
                lookup('AppointingDepartment', 'Appointing Department', 'tmUmDepartments',
                    { desc: 'U-M people only. The department to use in reports.' }),
                text('Department', 'Department', { desc: 'Filled from MCommunity for U-M people, and by hand for others.' }),
                text('JobTitle', 'Job Title'),
                choice('JobRank', 'Job Rank', JOB_RANKS),
                text('BusinessPhone', 'Business Phone'),
                text('MobilePhone', 'Mobile Phone'),
                text('City', 'City'),
                choice('StateProvince', 'State/Province', STATES, { fillIn: true }),
                choice('CountryRegion', 'Country/Region', COUNTRIES, { fillIn: true }),
                lookup('Assistant', 'Assistant', 'tmPeople', { desc: 'The person to contact when scheduling with this person.' }),
                lookup('Manager', 'Manager', 'tmPeople', { desc: 'Staff only. The person this staff member reports to.' }),
                lookup('PrimaryTeam', 'Primary Team', 'tmTeams',
                    { desc: 'Only for a person who is on a team. The team that gets this person\'s notifications and assignments.' }),
                multiChoice('LockedFields', 'Locked Fields', ['Name', 'Contact Type', 'Job Title', 'Job Rank', 'Department',
                    'Organization', 'U-M School', 'Phone Numbers', 'Website and Profiles'],
                    { desc: 'The MCommunity and Office 365 sync flows do not change these.' }),
                choice('StaffNotificationPreference', 'Notification Preference (Staff Only)', ['Email', 'Microsoft Teams', 'Off'],
                    { def: 'Email', desc: 'How this staff member gets the daily message that lists their to-dos.' }),
                yesNo('IsCenterMember', 'Center Member', { desc: 'Set by the group sync from the center membership group.' }),
                date('CenterMembershipJoinDate', 'Center Membership Join Date', { dateTime: true }),
                text('ReferralSource', 'Referral Source'),
                yesNo('HasReceivedServices', 'Has Received Services'),
                date('LastServiceDate', 'Last Service Date'),
                yesNo('HasAttendedEvents', 'Has Attended Events'),
                date('LastEventAttendanceDate', 'Last Event Attendance Date'),
                yesNo('InternalSpeaker', 'Internal Speaker'),
                yesNo('ExternalSpeaker', 'External Speaker'),
                yesNo('EarnedMedia', 'Earned Media'),
                choice('MCommunityRole', 'MCommunity Role', ['Alumni', 'Faculty and Staff', 'Retiree', 'Sponsored Affiliate',
                    'Student', 'Graduate Student', 'None'], { def: 'None' }),
                text('ProfilePictureURL', 'Profile Picture', { desc: 'The address of a saved picture of this person.' }),
                url('Website', 'Website', { desc: 'The person\'s professional or lab website.' }),
                url('DepressionCenterProfile', 'Depression Center Profile'),
                url('ExternalProfile', 'External Profile', { desc: 'Their profile page at their department or organization.' }),
                text('MichiganExperts', 'Michigan Experts', { desc: 'Profile link on experts.umich.edu.' }),
                text('OrcidId', 'ORCID iD', { desc: 'The iD only, such as 0000-0002-1825-0097.' }),
                text('ScopusAuthorId', 'Scopus Author ID', { desc: 'The number only.' }),
                text('LinkedIn', 'LinkedIn'),
                text('Bluesky', 'Bluesky'),
                text('XTwitter', 'X (Twitter)'),
                text('GitHub', 'GitHub'),
                text('Facebook', 'Facebook'),
                note('Biography', 'Biography', { rich: true, lines: 8 }),
                notes(),
                calculated('DisplayName', 'Display Name', 'Text',
                    '={Title}&" ("&{UniqName}&")"&IF(TRUE,"",' + PEOPLE_FORMATTING_COLUMNS + ')'),
                calculated('ContactName', 'Contact Name', 'Text', '={Title}&IF(TRUE,"",' + PEOPLE_FORMATTING_COLUMNS + ')'),
                active()
            ].concat(systemColumns())
        },
        {
            name: 'tmPersonEmails', display: 'Person Emails',
            desc: 'One row per email address of a person. An address can belong to only one person.',
            title: { display: 'Email Address', required: true, unique: true, desc: 'Saved in lowercase with no spaces around it.' },
            columns: [
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('EmailType', 'Email Type', ['U-M', 'Michigan Medicine', 'Work', 'Personal', 'Other'], { required: true })
            ]
        },
        {
            name: 'tmOrganizationContacts', display: 'Organization Contacts',
            desc: 'One row per person, organization, role, and period.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Organization', 'Organization', 'tmOrganizations', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Role', 'Role', ['Primary contact', 'Executive contact', 'Principal', 'Counselor', 'Sales contact',
                    'Technical contact', 'Billing contact', 'Sponsor contact', 'Staff', 'Other'], { required: true }),
                date('StartDate', 'Start Date'),
                date('EndDate', 'End Date', { desc: 'Empty means current.' }),
                calculated('IsCurrent', 'Is Current', 'Boolean', '=ISBLANK({EndDate})'),
                notes()
            ]
        },
        {
            name: 'tmGroupMemberships', display: 'Group Memberships',
            desc: 'One row per person per group per membership period.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Group', 'Group', 'tmGroups', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Source', 'Source', ['MCommunity sync', 'Manual', 'Community rule', 'Migration'], { required: true }),
                date('JoinedDate', 'Joined Date'),
                date('LeftDate', 'Left Date', { desc: 'Empty means current.' }),
                calculated('IsCurrent', 'Is Current', 'Boolean', '=ISBLANK({LeftDate})'),
                notes()
            ]
        },
        {
            name: 'tmCommunityRules', display: 'Community Rules',
            desc: 'One row per rule that adds people to a community group.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Community', 'Community', 'tmGroups', { required: true, indexed: true, desc: 'A group whose type is Community.' }),
                choice('RuleType', 'Rule Type', ['Consultations', 'Events', 'Program applications', 'Group members'], { required: true }),
                lookup('Team', 'Team', 'tmTeams'),
                lookup('Program', 'Program', 'tmPrograms'),
                lookup('SourceGroup', 'Source Group', 'tmGroups', { desc: 'Group members rules only: the group whose current members are added.' }),
                yesNo('AttendedOnly', 'Attended Only', { desc: 'Events rules only. No adds everyone who registered or attended.' }),
                yesNo('AcceptedOnly', 'Accepted Only', { desc: 'Program applications rules only. No adds everyone who applied.' }),
                number('MonthsToLookBack', 'Months to Look Back', { decimals: 0, min: 0, desc: 'Empty means any time.' }),
                active(),
                notes()
            ]
        },

        // --- Program tracking ---

        {
            name: 'tmProgramCycles', display: 'Program Cycles',
            desc: 'One row per program per cycle.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true }),
                choice('Cycle', 'Cycle', CYCLES, { required: true, defFormula: '=TEXT(YEAR(Today),"0000")' }),
                choice('Status', 'Status', ['Not Started', 'Preparing Cycle', 'Accepting Applications', 'Reviewing Applications',
                    'In Progress', 'Cycle Ended', 'Closed'], { required: true, def: 'Not Started' }),
                calculated('StartDate', 'Cycle Start Date', 'DateTime',
                    '=IF(LEFT({Cycle},2)="FY","7/1/"&MID({Cycle},3,4),IF(ISNUMBER(FIND("Fall",{Cycle})),"9/1/"&LEFT({Cycle},4),' +
                    'IF(ISNUMBER(FIND("Winter",{Cycle})),"1/1/"&LEFT({Cycle},4),IF(ISNUMBER(FIND("Summer",{Cycle})),"6/1/"&LEFT({Cycle},4),' +
                    'IF(AND(ISNUMBER(FIND("-",{Cycle})),LEN({Cycle})=9),"9/1/"&LEFT({Cycle},4),IF(LEN({Cycle})=4,"1/1/"&{Cycle},""))))))'),
                calculated('EndDate', 'Cycle End Date', 'DateTime',
                    '=IF(LEFT({Cycle},2)="FY","6/30/"&RIGHT({Cycle},4),IF(ISNUMBER(FIND("Fall",{Cycle})),"12/31/"&LEFT({Cycle},4),' +
                    'IF(ISNUMBER(FIND("Winter",{Cycle})),"5/31/"&LEFT({Cycle},4),IF(ISNUMBER(FIND("Summer",{Cycle})),"8/31/"&LEFT({Cycle},4),' +
                    'IF(AND(ISNUMBER(FIND("-",{Cycle})),LEN({Cycle})=9),"8/31/"&RIGHT({Cycle},4),IF(LEN({Cycle})=4,"12/31/"&{Cycle},""))))))'),
                date('PreLaunchDate', 'Pre-Launch Date'),
                date('ApplicationOpeningDate', 'Application Opening Date'),
                date('ApplicationClosingDate', 'Application Closing Date'),
                date('FinalDecisionDate', 'Final Decision Date'),
                date('PresentationDate', 'Award or Presentation Date'),
                date('FeedbackSurveyDate', 'Feedback Survey Date'),
                url('ApplicationLink', 'Application Link'),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                notes({ rich: true })
            ].concat(systemColumns())
        },
        {
            name: 'tmProgramApplications', display: 'Program Applications',
            desc: 'One row each time a person or an organization takes part in a program: an application, a school year, or a project.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true }),
                lookup('ProgramCycle', 'Program Cycle', 'tmProgramCycles', { indexed: true, desc: 'Empty for a program that has no cycles.' }),
                text('ProjectName', 'Project Name', { desc: 'The name of a project. Used by programs of the Project type.' }),
                lookup('Applicant', 'Applicant', 'tmPeople', { indexed: true, desc: 'Filled in when the program tracks people.' }),
                lookup('Organization', 'Organization', 'tmOrganizations', { indexed: true, desc: 'Filled in when the program tracks organizations.' }),
                lookup('SponsorOrganization', 'Sponsor Organization', 'tmOrganizations'),
                lookup('PrimaryContact', 'Primary Contact', 'tmPeople'),
                choice('Status', 'Status', APPLICATION_STATUSES, { required: true, def: 'Inquiry' }),
                text('LegacyStatus', 'Legacy Status', { view: false, desc: 'The status and approval status from before the migration.' }),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The staff member handling this application.' }),
                date('ApplicationDate', 'Application Date'),
                date('FollowUpDate', 'Next Follow Up Date'),
                date('ClosedDate', 'Closed Date'),
                note('Publications', 'Publications', { rich: true }),
                note('ExternalGrants', 'External Grants', { rich: true }),
                lookup('ReferredBy', 'Referred By', 'tmPeople'),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                notes({ rich: true })
            ].concat(systemColumns())
        },
        {
            name: 'tmProgramSteps', display: 'Program Steps',
            desc: 'One row per step on a program\'s checklist.',
            title: { display: 'Step', required: true },
            columns: [
                lookup('Program', 'Program', 'tmPrograms', { indexed: true, desc: 'Empty means every program shares the step.' }),
                number('StepOrder', 'Step Order', { required: true, decimals: 0, desc: 'The position on the checklist.' }),
                yesNo('IsOptional', 'Is Optional'),
                text('NumberLabel', 'Number Label', { desc: 'What number the step asks for, such as Mentors. Empty means no number.' }),
                yesNo('HasExpense', 'Has Expense', { desc: 'Yes when the team reports an amount spent with this step.' }),
                choice('ExpenseCategory', 'Expense Category', BUDGET_CATEGORIES),
                choice('SetsStatus', 'Sets Status', APPLICATION_STATUSES, { desc: 'Completing the step sets the application to this status.' }),
                active(),
                notes()
            ]
        },
        {
            name: 'tmApplicationSteps', display: 'Application Steps',
            desc: 'One row per step on one application.',
            title: { display: 'Step', required: true },
            columns: [
                lookup('Application', 'Application', 'tmProgramApplications', { required: true, indexed: true }),
                lookup('ProgramStep', 'Program Step', 'tmProgramSteps', { required: true }),
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true, desc: 'Copied from the application.' }),
                lookup('ProgramCycle', 'Program Cycle', 'tmProgramCycles', { indexed: true, desc: 'Copied from the application.' }),
                number('StepOrder', 'Step Order', { required: true, decimals: 0 }),
                date('DueDate', 'Due Date', { indexed: true }),
                date('CompletedDate', 'Completed Date'),
                number('ReportedNumber', 'Reported Number', { desc: 'The number the step asks for, such as 12 mentors.' }),
                notes()
            ]
        },
        {
            name: 'tmProgramApplicationContacts', display: 'Program Application Contacts',
            desc: 'One row per person attached to an application with a role.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Application', 'Application', 'tmProgramApplications', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Role', 'Role', ['Applicant', 'Principal investigator', 'Co-investigator', 'Mentor', 'Student leader',
                    'Primary contact', 'Sponsor contact', 'Principal', 'Counselor', 'Other'], { required: true }),
                notes()
            ]
        },
        {
            name: 'tmProgramBudgetEntries', display: 'Program Budget Entries',
            desc: 'One row per budget or expense line on an application.',
            title: { display: 'Item', required: true },
            columns: [
                lookup('Application', 'Application', 'tmProgramApplications', { required: true, indexed: true }),
                choice('EntryType', 'Entry Type', ['Budget', 'Expense'], { required: true,
                    desc: 'Budget is money awarded or allocated. Expense is money spent.' }),
                lookup('Step', 'Step', 'tmApplicationSteps', { desc: 'The step this amount was spent on, if any.' }),
                choice('Category', 'Category', BUDGET_CATEGORIES, { required: true }),
                date('EntryDate', 'Entry Date'),
                currency('Amount', 'Amount', { required: true, min: 0, desc: 'Always a positive number.' }),
                calculated('SignedAmount', 'Signed Amount', 'Currency', '=IF({EntryType}="Expense",-{Amount},{Amount})'),
                notes()
            ]
        },

        // --- Activity lists ---

        {
            name: 'tmConsultations', display: 'Consultations',
            desc: 'One row per consultation: one meeting on one date.',
            title: { display: 'Title (Optional)', required: false },
            columns: [
                multiLookup('Attendees', 'Attendees', 'tmPeople', { required: true, desc: 'The people who received the consultation.' }),
                lookup('PI', 'Project PI or Main Contact', 'tmPeople', { required: true, indexed: true }),
                date('ConsultationDate', 'Consultation Date', { required: true, indexed: true, def: '[today]' }),
                lookup('ConsultationType', 'Consultation Type', 'tmConsultationTypes', { required: true, indexed: true }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Copied from the consultation type.' }),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'Copied from the consultation type.' }),
                lookup('Application', 'Project or Application', 'tmProgramApplications', { indexed: true }),
                date('FollowUpDate', 'Follow Up Deadline'),
                note('NotebookLink', 'Notebook Link', { lines: 1 }),
                calculated('FiscalYear', 'Fiscal Year', 'Text', fiscalYearFormula('ConsultationDate')),
                calculated('CalendarYear', 'Calendar Year', 'Text', calendarYearFormula('ConsultationDate')),
                note('Publications', 'Publications', { rich: true }),
                note('Funding', 'Funding', { rich: true }),
                choice('Status', 'Status', ['Not Started', 'Not Submitted', 'In Progress', 'Submitted', 'Awarded', 'Accepted',
                    'Declined', 'Resubmitted', 'Awarded on Resubmission', 'Accepted on Resubmission', 'Declined on Resubmission',
                    'Withdrawn', 'Completed'], { def: 'Completed' }),
                calculated('Active', 'Active', 'Boolean',
                    '=AND({Status}<>"Withdrawn",{Status}<>"Completed",{Status}<>"Canceled",{Status}<>"Closed")'),
                date('SubmissionDate', 'Submission Date'),
                date('ResubmissionDate', 'Resubmission Date'),
                multiChoice('GrantFeatures', 'Grant Features', ['Multi-Site', 'Large', 'LOI', 'Federal Funding', 'Foundation Funding',
                    'Corporate Funding', 'Internal Funding', 'Internal Funding - Incubator', 'Internal Funding - Impact Grant',
                    'Internal Funding - Psych Tank']),
                currency('AmountRequested', 'Amount Requested', { def: '0' }),
                currency('AmountAwarded', 'Amount Awarded', { def: '0' }),
                number('FundingTermMonths', 'Term of Funding (Months)', { decimals: 0, max: 120, def: '0' }),
                date('GrantStartDate', 'Grant Start Date'),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The staff member leading the consultation.' }),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                text('ReferralSource', 'Referral Source'),
                text('MatchKey', 'Match Key', { indexed: true, view: false,
                    desc: 'Meeting: and the meeting\'s iCalUId, which is the same on every attendee\'s calendar. ' +
                        'Used to find a meeting that was already logged.' }),
                notes({ rich: true, lines: 10 })
            ].concat(systemColumns())
        },
        {
            // The Events calendar already has the name "Events", so this list keeps the name it has today.
            name: 'tmEvents', display: 'Event Summary',
            desc: 'One row per hosted event, with its registrants, attendees, and reporting numbers.',
            title: { display: 'Event Title', required: true, unique: true },
            columns: [
                date('EventDate', 'Event Date', { required: true, indexed: true, def: '[today]' }),
                lookup('Program', 'Program', 'tmPrograms', { indexed: true }),
                number('OverallRating', 'Overall Rating', { min: 0, max: 5 }),
                yesNo('AutoCalculateCounts', 'Calculate Totals Automatically',
                    { desc: 'Yes: the app sets the two counts from the event\'s participants. No: a person types them.' }),
                number('RegistrantsCount', '# Registrants', { decimals: 0, min: 0, max: 1000000 }),
                number('AttendeesCount', '# Attendees', { decimals: 0, min: 0, max: 1000000 }),
                note('EventLocation', 'Event Location', { lines: 4 }),
                url('Webpage', 'Event Webpage'),
                url('SharedFolder', 'Shared Folder'),
                url('EventRecording', 'Event Recording'),
                currency('CenterExpenses', 'Center Expenses', { min: 0, max: 1000000 }),
                currency('TotalCost', 'Total Cost', { min: 0, max: 1000000 }),
                note('EventDescription', 'Event Description', { lines: 10 }),
                calculated('EventYearMonth', 'Event Year-Month', 'Text', '=TEXT({EventDate},"yyyy-mm mmmm")'),
                calculated('FiscalYear', 'Fiscal Year', 'Text', fiscalYearFormula('EventDate')),
                calculated('CalendarYear', 'Calendar Year', 'Text', calendarYearFormula('EventDate')),
                notes({ rich: true })
            ]
        },
        {
            name: 'tmEventParticipants', display: 'Event Participants',
            desc: 'One row per person per event.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Event', 'Event', 'tmEvents', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Role', 'Role', ['Participant', 'Speaker', 'Vendor'], { required: true }),
                yesNo('Registered', 'Registered'),
                yesNo('Attended', 'Attended'),
                notes()
            ]
        },
        {
            name: 'tmPublications', display: 'Publications',
            desc: 'One row per publication, code repository, or other published result.',
            title: { display: 'Title', required: true },
            columns: [
                text('AuthorNames', 'Authors (Free-Text)', { desc: 'The authors\' names as the publication shows them.' }),
                date('PublicationDate', 'Publication Date', { required: true, def: '[today]' }),
                text('DOI', 'DOI', { required: true, unique: true, desc: 'The link form, such as https://doi.org/10.1000/example.' }),
                choice('JournalName', 'Journal Name', JOURNALS, { def: 'Other' }),
                text('PublicationLink', 'Publication Link'),
                lookup('PI', 'PI or First Author', 'tmPeople'),
                multiLookup('Authors', 'Authors', 'tmPeople'),
                text('DimensionsID', 'Dimensions ID', { unique: true, maxLength: 48 }),
                text('PubMedID', 'PubMed ID'),
                text('ArxivID', 'Arxiv ID'),
                multiLookup('Consultations', 'Consultations', 'tmConsultations'),
                multiLookup('Programs', 'Programs', 'tmPrograms'),
                multiLookup('Applications', 'Projects and Applications', 'tmProgramApplications',
                    { desc: 'The projects or applications this publication came from.' }),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                notes({ rich: true, lines: 8 })
            ]
        },
        {
            name: 'tmCitations', display: 'Citations',
            desc: 'One row per article or other work that cites the center\'s work.',
            title: { display: 'Title', required: true },
            columns: [
                choice('Publisher', 'Publisher or Journal', PUBLISHERS, { fillIn: true }),
                text('Link', 'Link', { required: true }),
                text('DOI', 'DOI'),
                lookup('Publication', 'Publication Cited', 'tmPublications'),
                notes({ rich: true, lines: 10 })
            ]
        },
        {
            name: 'tmReferrals', display: 'Referrals',
            desc: 'One row per referral of a person from one team to another.',
            title: { display: 'Referral Purpose', required: true, def: 'Referral for...' },
            columns: [
                lookup('Client', 'Client', 'tmPeople', { required: true }),
                lookup('ReferredByTeam', 'Referred By', 'tmTeams'),
                lookup('ReferredToTeam', 'Referred To', 'tmTeams', { required: true }),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The person on the receiving team who follows up.' }),
                choice('ReferralStatus', 'Referral Status', ['Open', 'In Progress', 'Completed', 'Cancelled'],
                    { required: true, def: 'Open', radio: true }),
                date('FollowUpDate', 'Follow Up Date'),
                notes({ rich: true, lines: 20 })
            ].concat(systemColumns())
        },
        {
            name: 'tmEmailTracker', display: 'Email Tracker',
            desc: 'One row per email that a team wants on record.',
            title: { display: 'Email Subject', required: true },
            columns: [
                choice('EmailStatus', 'Status', ['Draft', 'Sent outside TrackMaster'], { required: true }),
                date('DateSent', 'Date Sent', { desc: 'Empty on a draft.' }),
                lookup('Sender', 'From', 'tmPeople'),
                lookup('Team', 'Team', 'tmTeams'),
                lookup('Program', 'Program', 'tmPrograms'),
                note('ToRecipients', 'To', { desc: 'The To line as typed.' }),
                note('CcRecipients', 'CC', { desc: 'The CC line as typed.' }),
                note('BccRecipients', 'BCC', { desc: 'The BCC line as typed.' }),
                note('Message', 'Message', { rich: true, lines: 20 }),
                note('Outcomes', 'Results and Outcomes', { rich: true }),
                number('TotalRecipients', '# Recipients', { decimals: 0, min: 0, max: 1000000, def: '0',
                    desc: 'Typed by the sender. It can be higher than the number of recipient rows.' }),
                yesNo('CopyTagsToRecipients', 'Copy Tags to Recipients'),
                calculated('DisplayName', 'Display Name', 'Text',
                    '={Title}&IF(ISBLANK({DateSent}),""," ("&TEXT({DateSent},"MM/DD/YYYY")&")")')
            ].concat(systemColumns())
        },
        {
            name: 'tmEmailRecipients', display: 'Email Recipients',
            desc: 'One row per recipient of a tracked email.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('SentEmail', 'Sent Email', 'tmEmailTracker', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { indexed: true, desc: 'Empty when the address matches nobody.' }),
                choice('RecipientLine', 'Line', ['To', 'CC', 'BCC']),
                text('Address', 'Address', { indexed: true, desc: 'What the sender typed for this recipient.' }),
                lookup('Group', 'Group', 'tmGroups', { desc: 'The group the person was reached through.' })
            ]
        },
        {
            name: 'tmFormSubmissions', display: 'Forms and Surveys',
            desc: 'One row per form or survey submission.',
            title: { display: 'Title', required: true },
            columns: [
                choice('FormType', 'Form Type', ['Contact Form', 'Consultation Request', 'Feedback Survey', 'General Survey',
                    'Join Group Request', 'Membership Inquiry', 'Program Application', 'Program Interest Form',
                    'Resource Request Form', 'Event Registration Form', 'Other'], { required: true, def: 'Other', fillIn: true }),
                lookup('Submitter', 'Submitter', 'tmPeople', { indexed: true }),
                text('SubmitterName', 'Submitter Name', { desc: 'As typed on the form.' }),
                text('SubmitterEmail', 'Submitter Email', { indexed: true, desc: 'As typed on the form.' }),
                text('SubmitterOrganization', 'Submitter Organization', { desc: 'As typed on the form.' }),
                choice('ReviewStatus', 'Review Status', ['New', 'Linked', 'Added', 'Dismissed'], { def: 'New',
                    desc: 'Whether the sender is in People.' }),
                lookup('Organization', 'Organization', 'tmOrganizations', { desc: 'The school or district the form is about.' }),
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Copied from the program.' }),
                text('Source', 'Source', { def: 'Website' }),
                note('Details', 'Details', { rich: true }),
                yesNo('MembershipRequested', 'Membership Requested')
            ]
        },
        {
            name: 'tmInteractions', display: 'Interactions',
            desc: 'One row per meeting, phone call, email, chat, note, or system note that is not a consultation.',
            title: { display: 'Subject', required: true },
            columns: [
                choice('InteractionType', 'Interaction Type', ['Chat', 'Email', 'Meeting', 'Note', 'Phone call', 'System note', 'Other'],
                    { required: true, indexed: true, desc: 'Only flows add a system note.' }),
                date('InteractionDate', 'Interaction Date', { required: true, indexed: true, dateTime: true, defFormula: '=NOW()',
                    desc: 'When it happened, or when the note was written.' }),
                date('EndDate', 'End Date', { dateTime: true, desc: 'When a meeting or a call ended.' }),
                note('Details', 'Details', { lines: 12,
                    desc: 'The notes, the current message of an email, or the text of a file. Everyone with access to the site can read this.' }),
                // Not required, because no person logs a system note. The app requires it for every other type.
                lookup('LoggedBy', 'Logged By', 'tmPeople', { indexed: true, desc: 'Empty for a system note.' }),
                lookup('Team', 'Team', 'tmTeams'),
                text('ListName', 'List', { desc: 'The list of the record this interaction is about, such as tmOrganizations. Empty when it is about people only.' }),
                number('ItemId', 'Item ID', { indexed: true, decimals: 0, desc: 'The record\'s item ID in that list.' }),
                yesNo('IsPinned', 'Pinned', { desc: 'Only a note can be pinned.' }),
                date('FollowUpDate', 'Follow Up Date'),
                choice('Source', 'Source', ['TrackMaster app', 'Shared mailbox', 'Migration', 'Flow'],
                    { required: true, def: 'TrackMaster app', desc: 'How the row was added.' }),
                text('MatchKey', 'Match Key', { indexed: true, view: false,
                    desc: 'Email: and the email\'s message ID, Meeting: and the meeting\'s iCalUId, or Merge: and the item IDs of ' +
                        'the two people merged. Used to find an email, a meeting, or a merge that was already logged.' })
            ]
        },
        {
            name: 'tmInteractionPeople', display: 'Interaction People',
            desc: 'One row per person on an interaction.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Interaction', 'Interaction', 'tmInteractions', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { indexed: true, desc: 'Empty when the address matches nobody.' }),
                text('Address', 'Address', { indexed: true, desc: 'The email address found for this person in an email or a meeting.' }),
                date('ContactDate', 'Contact Date', { indexed: true, desc: 'The date of the interaction. Empty for a note or a system note.' })
            ]
        },

        // --- Administration lists ---

        {
            name: 'tmAutomations', display: 'Automations',
            desc: 'One row per automation flow.',
            title: { display: 'Title', required: false },
            columns: [
                text('FlowID', 'Flow ID', { required: true, unique: true }),
                choice('AutomationSystem', 'Automation System', ['PowerAutomate', 'TDX iPaaS', 'PHP', 'Other'], { required: true, def: 'Other' }),
                choice('FlowType', 'Flow Type', ['Event-based', 'Manual', 'Scheduled', 'Subroutine', 'Webhook', 'Other'],
                    { required: true, def: 'Other' }),
                text('FlowEnvironment', 'Flow Environment'),
                note('FlowDescription', 'Flow Description'),
                url('FlowURL', 'Flow URL'),
                notes(),
                text('SharePointLists', 'SharePoint Lists Used'),
                note('SubFlows', 'Sub Flows Used'),
                note('Code', 'Code'),
                active()
            ]
        },
        {
            name: 'tmAutomationRequests', display: 'Automation Requests',
            desc: 'One row per request to run an automation.',
            title: { display: 'Submission', required: true,
                defFormula: '=TEXT(NOW()+IF(OR(AND(MONTH(NOW())=3,DAY(NOW())-WEEKDAY(NOW(),2)>=7),MONTH(NOW())>3,MONTH(NOW())<11,' +
                    'AND(MONTH(NOW())=11,DAY(NOW())-WEEKDAY(NOW(),2)<0)),3/24,4/24),"yyyy-MM-dd hh:mm:ss AM/PM")' },
            columns: [
                choice('AutomationType', 'Automation Type', ['Add People in bulk by copying and pasting UniqNames',
                    'Add or update People in bulk using a spreadsheet', 'Assign a Primary Investigator to multiple people',
                    'Update multiple People using MCommunity and Office 365', 'Add event registrants to existing event',
                    'Add event attendees to existing event', 'Add event speakers to existing event',
                    'Add event summaries in bulk using a spreadsheet', 'Sync Group members for a specific group',
                    'Sync Programs to Events Calendar', 'Update one person', 'Refresh publications for a contact type']),
                choice('Status', 'Status', ['Submitted', 'Running', 'Finished', 'Failed', 'Canceled'],
                    { required: true, def: 'Submitted', desc: 'Set by the flow that works on the request.' }),
                lookup('Person', 'Person', 'tmPeople', { indexed: true,
                    desc: 'The person to update, for a request about one person.' }),
                note('Result', 'Result', { lines: 4,
                    desc: 'What the flow reports when it stops, such as how many people it updated or why it failed.' }),
                lookup('PI', 'PI', 'tmPeople'),
                lookup('Event', 'Event', 'tmEvents'),
                lookup('Group', 'Group', 'tmGroups'),
                yesNo('OverrideParticipants', 'Override Participants', { def: '1' }),
                note('UserList', 'List of Users'),
                choice('ContactType', 'Default Contact Type', CONTACT_TYPES),
                note('Template', 'Template', { rich: true }),
                calculated('SubmissionForm', 'Submission Form', 'Text',
                    '=IF({ConfirmPIAssignment},"PIAssignment",IF({ConfirmPeopleUpload},"PeopleUpload",' +
                    'IF({ConfirmEventRegistrationUpload},"EventRegistrationUpload",' +
                    'IF({ConfirmEventAttendanceUpload},"EventAttendanceUpload","Error"))))'),
                yesNo('ConfirmPeopleUpload', 'ConfirmPeopleUpload', { view: false }),
                yesNo('ConfirmPIAssignment', 'ConfirmPIAssignment', { view: false }),
                yesNo('ConfirmEventAttendanceUpload', 'ConfirmEventAttendanceUpload', { view: false }),
                yesNo('ConfirmEventRegistrationUpload', 'ConfirmEventRegistrationUpload', { view: false }),
                lookup('Flow', 'Flow Name', 'tmAutomations'),
                url('FlowInstanceLink', 'Flow Instance Link')
            ]
        },
        {
            name: 'tmDigitalAssets', display: 'Digital Assets',
            desc: 'One row per shared digital asset, such as a shared drive, a group, or a subscription.',
            title: { display: 'Title', required: true },
            columns: [
                choice('AssetType', 'Asset Type', ['MCommunity Group', 'Michigan Medicine Group', 'Shared Network Drive',
                    'Shared Google Drive', 'Shared Dropbox Drive', 'System Account', 'Online Service', 'Software Subscription',
                    'Other'], { required: true, def: 'Other' }),
                text('AssetId', 'Asset ID'),
                url('Location', 'Location'),
                lookup('Team', 'Owner', 'tmTeams', { required: true }),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The person who maintains or renews this asset.' }),
                date('NextRenewalDate', 'Next Renewal Date', { defFormula: '=Today+364' }),
                url('RenewalLink', 'Renewal Link'),
                notes()
            ]
        },

        // --- Research terms and tags ---

        {
            name: 'tmTaxonomy', display: 'Taxonomy',
            desc: 'One row per research term. Only administrators change this list.',
            title: { display: 'Term', required: true },
            membersRole: 'Read',
            columns: [
                choice('TermSet', 'Term Set', ['Research Areas', 'Research Methodologies and Applications', 'Population Focus'],
                    { required: true, indexed: true }),
                lookup('ParentTerm', 'Parent Term', 'tmTaxonomy', { indexed: true,
                    desc: 'The term one level up in the same term set. Empty for a term at the top of its set.' }),
                active(),
                notes()
            ]
        },
        {
            name: 'tmTags', display: 'Tags',
            desc: 'One row per tag. Anyone can add a tag.',
            title: { display: 'Tag', required: true, unique: true },
            membersRole: 'Contribute',
            onlyOwnRows: true,
            columns: [
                active(),
                notes()
            ]
        },
        {
            name: 'tmTaxonomyLinks', display: 'Taxonomy Links',
            desc: 'One row per research term on a record.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Term', 'Term', 'tmTaxonomy', { required: true, indexed: true, onDelete: 'Restrict' }),
                text('ListName', 'List Name', { required: true, desc: 'The internal name of the record\'s list, such as tmPeople.' }),
                number('ItemId', 'Item ID', { required: true, indexed: true, decimals: 0, desc: 'The record\'s item ID in that list.' })
            ]
        },
        {
            name: 'tmTagLinks', display: 'Tag Links',
            desc: 'One row per tag on a record.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Tag', 'Tag', 'tmTags', { required: true, indexed: true, onDelete: 'Restrict' }),
                text('ListName', 'List Name', { required: true, desc: 'The internal name of the record\'s list, such as tmPeople.' }),
                number('ItemId', 'Item ID', { required: true, indexed: true, decimals: 0, desc: 'The record\'s item ID in that list.' })
            ]
        },

        // --- App settings, reminders, and to-dos ---

        {
            name: 'tmFieldSettings', display: 'Field Settings',
            desc: 'Controls which columns each team, program type, or program sees on the app\'s forms.',
            title: { display: 'Label', required: true, desc: 'The text shown on the form.' },
            columns: [
                choice('ListName', 'List', TM_LIST_NAMES, { required: true }),
                text('ColumnName', 'Column', { required: true, desc: 'The column\'s internal name, such as IrbNumber.' }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Empty means every team.' }),
                choice('ProgramType', 'Program Type', PROGRAM_TYPES, { desc: 'Empty means every program type.' }),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'Empty means every program.' }),
                text('Section', 'Section', { desc: 'The heading the column appears under on the form.' }),
                number('SortOrder', 'Sort Order', { decimals: 0 }),
                choice('Visibility', 'Visibility', ['Show', 'Hide', 'Read only'], { required: true, def: 'Show' }),
                yesNo('IsRequired', 'Is Required', { desc: 'The app warns when this column is empty, and saves anyway.' }),
                text('HelpText', 'Help Text', { desc: 'One short sentence shown under the box.' }),
                active()
            ]
        },
        {
            name: 'tmSavedViews', display: 'Saved Views',
            desc: 'One row per saved view: the columns, filters, and sort order a person saved for a list screen in the app.',
            title: { display: 'View Name', required: true },
            columns: [
                text('ListName', 'List', { required: true, desc: 'The internal name of the list the view shows, such as tmPeople.' }),
                lookup('Owner', 'Owner', 'tmPeople', { required: true, desc: 'The person who saved the view.' }),
                choice('SharedWith', 'Shared With', ['Only me', 'A team', 'Everyone'], { required: true, def: 'Only me',
                    desc: 'The app hides an Only me view from other people. It is not a secret in SharePoint.' }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'For a view that is shared with a team.' }),
                note('ViewSettings', 'View Settings', { view: false, desc: 'Written by the app. Do not edit.' }),
                notes()
            ]
        },
        {
            name: 'tmEmailDomains', display: 'Email Address Endings',
            desc: 'One row per email address ending and the organization that uses it. The app uses it to suggest an organization.',
            title: { display: 'Domain', required: true, unique: true,
                desc: 'Lower case, with no @ and no www., such as larkmoor.example.org.' },
            columns: [
                text('OrganizationName', 'Organization Name', { required: true, desc: 'The official name.' }),
                choice('OrganizationType', 'Organization Type', ORGANIZATION_TYPES),
                text('ParentOrganizationName', 'Parent Organization Name'),
                text('City', 'City'),
                text('StateProvince', 'State/Province', { desc: 'As in the imported file, such as MI.' }),
                text('CountryRegion', 'Country/Region'),
                url('Website', 'Website'),
                text('NcesId', 'NCES ID', { desc: 'The national school or district number, when known.' }),
                choice('Confidence', 'Confidence', ['High', 'Medium'],
                    { desc: 'High when the source shows an email address with this ending. Medium when only the website has it.' }),
                note('Source', 'Source', { lines: 1, desc: 'The page where the ending was found.' }),
                lookup('Organization', 'Organization', 'tmOrganizations',
                    { desc: 'Empty until a person accepts a suggestion that adds the organization.' })
            ]
        },
        {
            name: 'tmReminderRules', display: 'Reminder Rules',
            desc: 'One row per rule that creates to-dos from a date on a list.',
            title: { display: 'Rule Name', required: true },
            columns: [
                choice('ListName', 'List', TM_LIST_NAMES, { required: true }),
                text('DateColumn', 'Date Column', { required: true, desc: 'The internal name of a date column, such as FollowUpDate.' }),
                multiChoice('DaysBefore', 'Days Before', ['30', '14', '7', '3', '1', '0'], { desc: '0 means on the date.' }),
                number('DaysAfter', 'Days After', { decimals: 0, min: 0, desc: 'Remind this many days after the date instead.' }),
                yesNo('RemindWhenOverdue', 'Remind When Overdue', { def: '1' }),
                number('TellManagerAfter', 'Tell Manager After', { decimals: 0, min: 0,
                    desc: 'Days after the due date. Empty means never.' }),
                text('ConditionColumn', 'Condition Column', { desc: 'An internal name, such as Status.' }),
                choice('Condition', 'Condition', CONDITIONS),
                text('ConditionValue', 'Condition Value', { desc: 'Separate several values with semicolons.' }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Only items for this team.' }),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'Only items for this program.' }),
                choice('SendTo', 'Send To', ['Person on the item', 'Team on the item', 'Specific people', 'Me'], { required: true }),
                text('RecipientColumn', 'Recipient Column', { desc: 'A column that points to a person or a team, such as Assignee.' }),
                yesNo('TeamWhenEmpty', 'Team When Empty', { desc: 'When the person column is empty, remind the item\'s team instead.' }),
                multiLookup('Recipients', 'Recipients', 'tmPeople'),
                text('Message', 'Message', { desc: 'One sentence added to each to-do.' }),
                active(),
                notes()
            ]
        },
        {
            name: 'tmTodos', display: 'To-dos',
            desc: 'One row per follow-up that a person or a team needs to do.',
            title: { display: 'To-do', required: true },
            columns: [
                lookup('AssignedTo', 'Assigned To', 'tmPeople', { indexed: true, desc: 'Empty for a team to-do.' }),
                lookup('Team', 'Team', 'tmTeams', { indexed: true, desc: 'Empty when Assigned To is filled.' }),
                text('ListName', 'List', { desc: 'The list of the item, such as tmConsultations.' }),
                number('ItemId', 'Item ID', { decimals: 0 }),
                url('ItemLink', 'Item Link'),
                lookup('ReminderRule', 'Reminder Rule', 'tmReminderRules', { desc: 'Empty for a one-time to-do.' }),
                date('DueDate', 'Due Date', { required: true }),
                date('NextReminderDate', 'Next Reminder Date', { indexed: true }),
                choice('Status', 'Status', ['Open', 'Done', 'Dismissed'], { required: true, def: 'Open', indexed: true }),
                date('CompletedDate', 'Completed Date'),
                date('LastSentDate', 'Last Sent Date'),
                text('MatchKey', 'Match Key', { indexed: true, view: false,
                    desc: 'Used by the app and the flows to find this to-do again.' }),
                notes()
            ]
        },
        {
            name: 'tmCleanupRules', display: 'Cleanup Rules',
            desc: 'One row per rule that removes old rows from a list. Only site owners change this list.',
            title: { display: 'Rule Name', required: true },
            membersRole: 'Read',
            columns: [
                choice('ListName', 'List', TM_LIST_NAMES, { required: true }),
                text('DateColumn', 'Date Column', { required: true, desc: 'The internal name of a date column, such as InteractionDate.' }),
                number('KeepForMonths', 'Keep For (Months)', { required: true, decimals: 0, min: 1, def: '24',
                    desc: 'Rows whose date is older than this are removed.' }),
                text('ConditionColumn', 'Condition Column', { desc: 'An internal name, such as IsPinned.' }),
                choice('Condition', 'Condition', CONDITIONS, { desc: 'Only rows that meet the condition are removed.' }),
                text('ConditionValue', 'Condition Value', { desc: 'Separate several values with semicolons.' }),
                active(),
                date('LastRunDate', 'Last Run Date', { dateTime: true, desc: 'Set by the app or the flow.' }),
                number('RowsRemoved', 'Rows Removed', { decimals: 0, min: 0, desc: 'How many rows the last run removed.' }),
                notes()
            ]
        },

        // --- Files of records ---

        {
            // Each record has its own folder, named <list>/<item ID>, such as tmConsultations/412. The app finds
            // a record's files by that folder, so the library needs no column that points to the record.
            name: 'tmRecordFiles', display: 'Record Files', library: true,
            desc: 'The files of TrackMaster records. Each record that has files has its own folder.',
            columns: []
        }
    ];

    // ### The Starting Rows ###

    // Rows that a new site starts with. List setup adds them when a site owner asks for them, and
    // the migration adds them by itself. Both find a row by its Legacy Key, so a site never gets
    // one twice. Values that are left out stay empty.
    //   list     the internal name of the list
    //   key      the Legacy Key, which starts with "Default:"
    //   values   the values of the row, by internal column name
    function startingRow(list, key, values) {
        values.LegacyKey = 'Default:' + key;
        return { list: list, key: values.LegacyKey, values: values };
    }
    function reminderRule(title, values) {
        values.Title = title;
        values.RemindWhenOverdue = true;
        values.Active = true;
        return startingRow('tmReminderRules', title, values);
    }
    // A label for a column on the application form. A row with no program type is for every type.
    function applicationLabel(label, columnName, programType) {
        var values = { Title: label, ListName: 'tmProgramApplications', ColumnName: columnName, Visibility: 'Show', IsRequired: false, Active: true };
        if (programType) { values.ProgramType = programType; }
        return startingRow('tmFieldSettings', columnName + ':' + (programType || 'All'), values);
    }
    function cleanupRule(title, values) {
        values.Title = title;
        values.KeepForMonths = 24;
        values.Active = true;
        return startingRow('tmCleanupRules', title, values);
    }

    var STARTING_ROWS = [
        startingRow('tmProgramSteps', 'Inquired', { Title: 'Inquired', StepOrder: 0, IsOptional: false, HasExpense: false, Active: true }),
        reminderRule('Consultation follow-up', {
            ListName: 'tmConsultations', DateColumn: 'FollowUpDate', DaysBefore: ['3', '1', '0'], ConditionColumn: 'Status', Condition: 'is not one of',
            ConditionValue: 'Completed; Declined; Declined on Resubmission; Withdrawn', SendTo: 'Person on the item', RecipientColumn: 'Assignee', TeamWhenEmpty: true
        }),
        reminderRule('Interaction follow-up', {
            ListName: 'tmInteractions', DateColumn: 'FollowUpDate', DaysBefore: ['0'], SendTo: 'Person on the item', RecipientColumn: 'LoggedBy', TeamWhenEmpty: false
        }),
        reminderRule('Application follow-up', {
            ListName: 'tmProgramApplications', DateColumn: 'FollowUpDate', DaysBefore: ['0'], ConditionColumn: 'Status', Condition: 'is not one of',
            ConditionValue: 'Completed; Declined; Withdrawn', SendTo: 'Person on the item', RecipientColumn: 'Assignee', TeamWhenEmpty: true
        }),
        // A program cycle has no team of its own, so the to-do goes to the team of its program.
        reminderRule('Application closing', {
            ListName: 'tmProgramCycles', DateColumn: 'ApplicationClosingDate', DaysBefore: ['7', '1'], ConditionColumn: 'Status', Condition: 'is not one of',
            ConditionValue: 'Cycle Ended; Closed', SendTo: 'Team on the item', TeamWhenEmpty: false
        }),
        applicationLabel('Project Name', 'ProjectName', 'Project'),
        applicationLabel('Application Date', 'ApplicationDate', ''),
        applicationLabel('Start Date', 'ApplicationDate', 'Project'),
        applicationLabel('Closed Date', 'ClosedDate', ''),
        applicationLabel('End Date', 'ClosedDate', 'Project'),
        cleanupRule('Interactions older than 2 years', {
            ListName: 'tmInteractions', DateColumn: 'InteractionDate', ConditionColumn: 'IsPinned', Condition: 'does not equal', ConditionValue: 'Yes'
        }),
        cleanupRule('Finished to-dos older than 2 years', {
            ListName: 'tmTodos', DateColumn: 'DueDate', ConditionColumn: 'Status', Condition: 'is one of', ConditionValue: 'Done; Dismissed'
        })
    ];

    // ### Read the Table ###

    /**
     * Gives the definition of one list.
     * @param {string} name The internal name, such as tmPeople.
     * @returns {(Object|null)} The definition, or null when TrackMaster has no such list.
     */
    function find(name) {
        for (var i = 0; i < LISTS.length; i++) { if (LISTS[i].name === name) { return LISTS[i]; } }
        return null;
    }

    /**
     * Gives every column of a list except Title, in the order of the data model. The last one is
     * the Legacy Key column, which every list has.
     * @param {string} name The internal name of the list, such as tmPeople.
     * @returns {Array<Object>} The definitions of the columns. It is empty for an unknown list.
     */
    function columns(name) {
        var list = find(name);
        return list ? list.columns.concat([LEGACY_KEY]) : [];
    }

    /**
     * Gives the address of a list after the site address.
     * @param {string} name The internal name of the list, such as tmPeople.
     * @returns {string} Such as /Lists/tmPeople, or /tmRecordFiles for the library. An unknown
     *     list gives ''.
     */
    function address(name) {
        var list = find(name);
        if (!list) { return ''; }
        return (list.library === true ? '/' : '/Lists/') + list.name;
    }

    // ### Check the Table ###

    // SharePoint's limits for one list. A list has two person columns of its own.
    var MAX_INDEXED_COLUMNS = 20;
    var MAX_LOOKUP_COLUMNS = 12;
    var OWN_PERSON_COLUMNS = 2;
    // The levels that a list can give the members of the site.
    var MEMBER_LEVELS = ['Read', 'Contribute'];
    var CALCULATED_RESULTS = ['Text', 'DateTime', 'Boolean', 'Number', 'Currency'];

    // True for a column that gets an index.
    function hasIndex(definition) {
        return definition.indexed === true || definition.unique === true || !!definition.onDelete;
    }

    function isLookup(definition) { return definition.type === 'Lookup' || definition.type === 'LookupMulti'; }

    // Returns the internal names that a formula has in braces.
    function namesInFormula(formula) {
        return (String(formula).match(/\{[A-Za-z_][A-Za-z0-9_]*\}/g) || []).map(function (name) { return name.slice(1, -1); });
    }

    function isSame(one, other) { return one.slice().sort().join('|') === other.slice().sort().join('|'); }

    // Adds the mistakes in one column to the list of mistakes.
    function checkColumn(list, definition, names, mistakes) {
        var where = list.name + '.' + definition.name;
        function wrong(text) { mistakes.push(where + ' ' + text); }
        if (!/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(definition.name)) { wrong('is not an internal name with letters and digits only, and at most 32 characters.'); }
        if (isLookup(definition)) {
            var target = find(definition.to);
            if (!target) { wrong('points to a list that is not in the table.'); }
            else if (target.library === true) { wrong('points to a library, and a lookup can point only to a list.'); }
        }
        if (definition.type === 'LookupMulti' && hasIndex(definition)) { wrong('has several values, so it cannot have an index.'); }
        if (definition.type === 'Choice' || definition.type === 'MultiChoice') {
            var choices = definition.choices || [];
            if (choices.length === 0 || choices.some(function (choice, index) { return choices.indexOf(choice) !== index; })) { wrong('has no options, or has one twice.'); }
            if (definition.def && choices.indexOf(definition.def) === -1) { wrong('has a default value that is not one of its options.'); }
        }
        if (definition.type === 'Calculated' && CALCULATED_RESULTS.indexOf(definition.result) === -1) { wrong('does not say what its formula gives.'); }
        var used = definition.formula ? namesInFormula(definition.formula) : [];
        if (definition.validation) {
            var tested = namesInFormula(definition.validation.formula);
            if (tested.length === 0 || tested.some(function (name) { return name !== definition.name; })) {
                wrong('has a rule that names another column, and SharePoint allows only the column itself.');
            }
        }
        used.forEach(function (name) { if (names.indexOf(name) === -1) { wrong('has a formula that names ' + name + ', which is not on the list.'); } });
    }

    // Adds the mistakes in one list to the list of mistakes.
    function checkList(list, mistakes) {
        function wrong(text) { mistakes.push(list.name + ' ' + text); }
        if (!/^tm[A-Z][A-Za-z0-9]{0,61}$/.test(list.name)) { wrong('is not an internal name that starts with tm and has letters and digits only.'); }
        if (LISTS.filter(function (other) { return other.name === list.name || other.display === list.display; }).length > 1) { wrong('has the internal name or the display name of another list.'); }
        if (list.membersRole && MEMBER_LEVELS.indexOf(list.membersRole) === -1) { wrong('names a level that List setup cannot give.'); }
        if (list.library === true && list.title) { wrong('is a library, so it cannot have settings for the Title column.'); }
        var all = columns(list.name);
        var title = list.title || {};
        var names = ['ID', 'Title'].concat(all.map(function (definition) { return definition.name; }));
        var displays = [title.display || 'Title'].concat(all.map(function (definition) { return definition.display; }));
        names.slice(1).forEach(function (name, index) {
            if (names.indexOf(name) !== index + 1) { wrong('has the column ' + name + ' twice.'); }
            // A new column has its internal name as its display name for a moment, and SharePoint
            // refuses a display name that another column of the list has.
            displays.forEach(function (display, place) {
                if (place !== index && display.toLowerCase() === name.toLowerCase()) { wrong('has a column whose display name is the internal name of ' + name + '.'); }
            });
        });
        if (displays.some(function (display, index) { return displays.indexOf(display) !== index; })) { wrong('has two columns with one display name.'); }
        all.forEach(function (definition) { checkColumn(list, definition, names, mistakes); });
        var indexes = all.filter(hasIndex).length + (hasIndex(title) ? 1 : 0);
        if (indexes > MAX_INDEXED_COLUMNS) { wrong('has more than ' + MAX_INDEXED_COLUMNS + ' columns with an index.'); }
        var lookups = all.filter(function (definition) { return isLookup(definition) || definition.type === 'User'; }).length + OWN_PERSON_COLUMNS;
        if (lookups > MAX_LOOKUP_COLUMNS) { wrong('has more than ' + MAX_LOOKUP_COLUMNS + ' lookup and person columns.'); }
    }

    // Adds the mistakes in one starting row to the list of mistakes.
    function checkStartingRow(row, mistakes) {
        function wrong(text) { mistakes.push('The starting row ' + row.key + ' ' + text); }
        var definitions = columns(row.list);
        function has(listName, columnName) { return columns(listName).some(function (definition) { return definition.name === columnName; }); }
        if (definitions.length === 0) { wrong('is for a list that is not in the table.'); return; }
        if (STARTING_ROWS.filter(function (other) { return other.key === row.key; }).length > 1) { wrong('has the key of another row.'); }
        Object.keys(row.values).forEach(function (name) {
            if (name === 'Title') { return; }
            var definition = definitions.filter(function (one) { return one.name === name; })[0];
            if (!definition) { wrong('has a value for ' + name + ', which is not on the list.'); return; }
            if (definition.choices && [].concat(row.values[name]).some(function (value) { return definition.choices.indexOf(value) === -1; })) {
                wrong('has a value for ' + name + ' that is not one of its options.');
            }
        });
        ['DateColumn', 'ConditionColumn', 'RecipientColumn', 'ColumnName'].forEach(function (name) {
            if (row.values[name] && !has(row.values.ListName, row.values[name])) { wrong('names the column ' + row.values[name] + ', which is not on ' + row.values.ListName + '.'); }
        });
    }

    /**
     * Checks the lists, their columns, and the starting rows against each other and against
     * SharePoint's limits. List setup calls it before it changes anything on a site.
     * @returns {Array<string>} One sentence for each mistake, for the developer. It is empty when
     *     the table has none.
     */
    function mistakes() {
        var found = [];
        var plainLists = LISTS.filter(function (list) { return list.library !== true; }).map(function (list) { return list.name; });
        if (!isSame(plainLists, TM_LIST_NAMES)) { found.push('The options that name the lists are not the names of the lists.'); }
        LISTS.forEach(function (list) { checkList(list, found); });
        STARTING_ROWS.forEach(function (row) { checkStartingRow(row, found); });
        return found;
    }

    // Freezes a value and everything in it, so that no screen can change the table.
    function frozen(value) {
        if (value && typeof value === 'object' && !Object.isFrozen(value)) {
            Object.freeze(value);
            Object.keys(value).forEach(function (key) { frozen(value[key]); });
        }
        return value;
    }

    // Every list has this column, so it is made once.
    var LEGACY_KEY = legacyKey();

    TrackMaster.lists = {
        all: frozen(LISTS),
        startingRows: frozen(STARTING_ROWS),
        find: find,
        columns: columns,
        address: address,
        mistakes: mistakes
    };
    frozen(LEGACY_KEY);
})();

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

/*
This file is part of TrackMaster
src/app/parts/site-check.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-17
Last Modified: 2026-12-17
Summary: The work of Site check, with no screen. It tries each thing that TrackMaster needs from the
         site and from Microsoft 365, and says whether it works, what to do when it does not, and
         what TrackMaster does without it.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js, after setup.js.
       It only reads. It gives counts of events, and never a subject or a name in one. The details
       of the one person that a site owner asks for are the only personal details in a report. They
       are for the screen alone.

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
    var setup = TrackMaster.setup;
    var table = TrackMaster.lists;
    var text = core.text;

    // ### Load Configuration ###

    var MILLISECONDS_IN_DAY = 86400000;
    // The days that the two calendar reads cover, and the most events that each one counts.
    var GROUP_DAYS_AHEAD = 30;
    var OWN_DAYS_BACK = 14;
    var EVENTS_COUNTED = 500;
    // The permissions that TrackMaster uses, and what for. Any name in others does the same.
    // Microsoft documents them on the page of each read.
    var PERMISSIONS = [
        { name: 'Group.Read.All', use: 'the group calendar', others: ['Group.ReadWrite.All'] },
        { name: 'Calendars.Read', use: 'your own calendar', others: ['Calendars.ReadBasic', 'Calendars.ReadWrite'] },
        { name: 'User.Read', use: 'your picture', others: ['ProfilePhoto.Read.All', 'ProfilePhoto.ReadWrite.All', 'User.ReadBasic.All',
            'User.Read.All', 'User.ReadWrite', 'User.ReadWrite.All'] }
    ];
    var GROUP_CALENDAR = PERMISSIONS[0];
    var OWN_CALENDAR = PERMISSIONS[1];
    var OWN_PICTURE = PERMISSIONS[2];
    // The rows of a report, in their order, with what TrackMaster does when one does not work. The
    // row of the lists says that only when one is missing, so it is not here.
    var ROWS = [
        { id: 'lists', name: 'TrackMaster\'s lists and document library' },
        { id: 'directory', name: 'A person\'s details from the directory', without: 'Without it, you type the details of a new person yourself.' },
        { id: 'token', name: 'A token for Microsoft Graph', without: 'Without it, TrackMaster shows no Outlook calendar and no group calendar. TrackMaster\'s own lists do not need it.' },
        { id: 'permissions', name: 'The permissions on the token', without: 'The rest of this list shows what works now.' },
        { id: 'group', name: 'The Microsoft 365 group of this site', without: 'Without it, the calendar shows only the events of this site\'s own list.' },
        { id: 'group-calendar', name: 'The group calendar', without: 'Without it, the calendar shows only the events of this site\'s own list.' },
        { id: 'own-calendar', name: 'Your own Outlook calendar', without: 'Without it, you type the details of a meeting yourself.' },
        { id: 'picture', name: 'Your picture from Microsoft Graph', without: 'Without it, TrackMaster shows only your name when your picture in SharePoint does not load.' }
    ];
    // What a person reads for each status of a row.
    var STATUS_WORDS = { works: 'Works', problem: 'Does not work', none: 'None', skipped: 'Not checked' };
    var NO_TOKEN = 'TrackMaster did not check this, because this page has no token for Microsoft Graph.';
    // The row of the token starts with this, whatever the result is.
    var ABOUT_TOKEN = 'A token is a short-lived key that lets this page read from Microsoft Graph as you. ';

    // ### Words ###

    function number(count) { return count.toLocaleString('en-US'); }

    // Says how many events an answer has. An answer with a link to more has only the first ones.
    function eventWords(answer, one, many) {
        var count = answer.value.length;
        if (count === 0) { return 'no ' + many; }
        if (answer['@odata.nextLink']) { return 'more than ' + number(count) + ' ' + many; }
        return number(count) + ' ' + (count === 1 ? one : many);
    }

    // ### The Result of One Row ###

    function works(says, more) { return Object.assign({ status: 'works', says: says }, more || {}); }
    function none(says, word) { return Object.assign({ status: 'none', says: says }, word ? { word: word } : {}); }
    function skipped(says) { return { status: 'skipped', says: says }; }
    function doesNotWork(says, more) { return Object.assign({ status: 'problem', says: says }, more || {}); }

    // The result for a request that failed. says replaces the message of the failure when a row
    // knows more about it. A mistake in the app has no message for the person, and gets its line in
    // the console.
    function failed(error, says) {
        if (!error || typeof error.userMessage !== 'string' || error.userMessage === '') {
            console.error('TrackMaster: one row of Site check stopped because of a mistake in the app.');
            return doesNotWork('TrackMaster could not check this, because of a mistake in the app. Contact your administrator.');
        }
        return doesNotWork(says || error.userMessage, { ownText: text(error.detail), service: text(error.service) || 'SharePoint' });
    }

    // Tries one thing, and gives what a row makes of the answer or of the failure. whenItFails
    // gives the words for a failure that the row knows more about, or '' for the usual ones.
    function tried(load, whenItWorks, whenItFails) {
        return load.then(whenItWorks).then(null, function (error) { return failed(error, whenItFails && error ? whenItFails(error) : ''); });
    }

    // ### The Site ###

    function checkLists() {
        return tried(setup.missing({ again: true }), function (missing) {
            if (missing.lists + missing.libraries > 0) {
                return doesNotWork('This site is missing ' + setup.listsAndLibraries(missing.lists, missing.libraries) + '. Open List setup to create what is missing.',
                    { opensListSetup: true, without: 'A screen that uses a missing list or library cannot show or save anything in it.' });
            }
            var libraries = table.all.filter(function (definition) { return definition.library === true; }).length;
            return works('This site has all of them: ' + setup.listsAndLibraries(table.all.length - libraries, libraries) + '.');
        });
    }

    function checkDirectory(account) {
        if (!account) { return Promise.resolve(skipped('To check this, type a colleague\'s email address above, then select Check.')); }
        return tried(core.directoryPerson({ account: account }), function (person) {
            return person ? works('SharePoint gave these details. TrackMaster does not keep them.', { person: person }) :
                none('The directory has no profile for this address. Check the spelling. A person can also be without a profile until they first open SharePoint, so try another colleague.', 'Not found');
        }, function (error) {
            // Microsoft does not document how SharePoint answers for an address that it does not know.
            return error.status >= 500 ? error.userMessage + ' SharePoint can also answer this way for an address that it does not know, so try another address first.' : '';
        });
    }

    function checkGroup(group) {
        return tried(group, function (id) {
            return id ? works('This site is connected to a Microsoft 365 group, so it has a group calendar.') :
                none('This site is not connected to a Microsoft 365 group, so it has no group calendar. TrackMaster works without one.');
        });
    }

    // ### Microsoft Graph ###

    // The name on the token that gives one of the permissions, or '' when none does.
    function permissionOn(names, permission) {
        return [permission.name].concat(permission.others).filter(function (name) { return names.indexOf(name) !== -1; })[0] || '';
    }

    // The words for a read that Microsoft Graph refused because the token does not have the
    // permission for it, or '' for any other failure.
    function lackingWords(error, names, permission) {
        return error.kind === 'refused' && names !== null && !permissionOn(names, permission) ? 'Microsoft Graph did not allow this (HTTP ' + error.status +
            '), because the token does not have the permission ' + permission.name + '. The permissions on the token, above, say what to do.' : '';
    }

    // names is null for a token that cannot be read. hasNoGroup is true for a site with no group,
    // which does not need the permission for the group calendar.
    function checkPermissions(names, hasNoGroup) {
        if (names === null) { return skipped('TrackMaster could not read the permissions on this token. The rest of this list still shows what works.'); }
        var lacking = 0;
        var answers = PERMISSIONS.map(function (permission) {
            var found = permissionOn(names, permission);
            var isNeeded = !(hasNoGroup && permission === GROUP_CALENDAR);
            if (!found && isNeeded) { lacking += 1; }
            return {
                label: permission.name + ', for ' + permission.use,
                value: found ? (found === permission.name ? 'Yes' : 'Yes, with ' + found) : (isNeeded ? 'No' : 'No, and this site does not need it')
            };
        });
        if (lacking === 0) { return works('The token has every permission that TrackMaster needs on this site.', { answers: answers }); }
        return doesNotWork('The token does not have ' + (lacking === 1 ? '1 permission' : lacking + ' permissions') + ' that TrackMaster uses. ' +
            'Ask a Microsoft 365 administrator whether SharePoint pages can have ' + (lacking === 1 ? 'it.' : 'them.'), { answers: answers });
    }

    // Reads the events of one calendar that start in a number of days, with the named values only.
    function readEvents(calendar, from, days, values) {
        var to = new Date(from.getTime() + days * MILLISECONDS_IN_DAY);
        return core.graph.read({
            path: calendar + '/calendarView?startDateTime=' + encodeURIComponent(from.toISOString()) + '&endDateTime=' + encodeURIComponent(to.toISOString()) +
                '&$select=' + values + '&$top=' + EVENTS_COUNTED
        }).then(function (answer) {
            if (!Array.isArray(answer.value)) { throw core.problem('not-data', 'Microsoft Graph answered without a list of events. Reload this page, then check again.'); }
            return answer;
        });
    }

    function checkGroupCalendar(id, names) {
        return tried(readEvents('/groups/' + encodeURIComponent(id), new Date(), GROUP_DAYS_AHEAD, 'id'), function (answer) {
            return works('TrackMaster can read it. It has ' + eventWords(answer, 'event', 'events') + ' in the next ' + GROUP_DAYS_AHEAD + ' days.');
        }, function (error) {
            if (error.kind !== 'refused' || names === null) { return ''; }
            // With the permission on the token, the other reason for a refusal is left.
            return lackingWords(error, names, GROUP_CALENDAR) || 'Microsoft Graph did not allow this (HTTP ' + error.status + '). The token has the permission, ' +
                'so you are probably not a member of the group. Ask an owner of the group to add you, then check again.';
        });
    }

    // Says how many meetings have attendees whom TrackMaster could match to people, and how many
    // are in Teams. Of a longer list, it counts the meetings of the first page.
    function meetingWords(answer) {
        var all = answer.value;
        if (all.length === 0) { return ''; }
        var withAddress = all.filter(function (meeting) {
            return Array.isArray(meeting.attendees) && meeting.attendees.some(function (one) { return !!one && !!one.emailAddress && !!one.emailAddress.address; });
        }).length;
        var online = all.filter(function (meeting) { return meeting.isOnlineMeeting === true; }).length;
        return (answer['@odata.nextLink'] ? ' Of the first ' + number(all.length) + ', ' : ' ') + number(withAddress) +
            (withAddress === 1 ? ' has' : ' have') + ' attendee addresses, and ' + number(online) + (online === 1 ? ' is a Teams meeting.' : ' are Teams meetings.');
    }

    function checkOwnCalendar(names) {
        var from = new Date(Date.now() - OWN_DAYS_BACK * MILLISECONDS_IN_DAY);
        return tried(readEvents('/me', from, OWN_DAYS_BACK, 'id,attendees,isOnlineMeeting'), function (answer) {
            return works('TrackMaster can read it. It has ' + eventWords(answer, 'meeting', 'meetings') + ' in the last ' + OWN_DAYS_BACK + ' days.' + meetingWords(answer));
        }, function (error) { return lackingWords(error, names, OWN_CALENDAR); });
    }

    function checkPicture(names) {
        return tried(core.graph.picture(), function (picture) {
            return picture ? works('Microsoft Graph gives your picture. TrackMaster uses it only when your picture in SharePoint does not load.') :
                none('Microsoft Graph has no picture of you. TrackMaster does not need one.');
        }, function (error) { return lackingWords(error, names, OWN_PICTURE); });
    }

    // Checks everything that needs a token. group is the promise of the group's ID.
    async function checkGraph(group) {
        var names;
        var noToken = null;
        try {
            names = await core.graph.permissions();
        } catch (error) {
            noToken = failed(error);
            noToken.says = ABOUT_TOKEN + noToken.says;
        }
        // null when the group could not be read. The row of the group says why.
        var id = await group.then(null, function () { return null; });
        var groupCalendar;
        if (id === '') {
            groupCalendar = none('This site has no Microsoft 365 group, so it has no group calendar.');
        } else if (noToken) {
            groupCalendar = skipped(NO_TOKEN);
        } else {
            groupCalendar = id ? checkGroupCalendar(id, names) : skipped('TrackMaster did not check this, because it could not read the group of this site.');
        }
        if (noToken) {
            return { token: noToken, permissions: skipped(NO_TOKEN), groupCalendar: groupCalendar, ownCalendar: skipped(NO_TOKEN), picture: skipped(NO_TOKEN) };
        }
        var results = await Promise.all([groupCalendar, checkOwnCalendar(names), checkPicture(names)]);
        return {
            token: works(ABOUT_TOKEN + 'This page can get one. Microsoft Graph is the Microsoft service that has Outlook calendars and pictures.'),
            permissions: checkPermissions(names, id === ''), groupCalendar: results[0], ownCalendar: results[1], picture: results[2]
        };
    }

    // ### The Report ###

    /**
     * Tries each thing that TrackMaster needs from the site and from Microsoft 365. It changes
     * nothing. A failure of one thing is a row of the report, and does not stop the others.
     * @param {Object} [options]
     * @param {string} [options.account] The account of a colleague, such as pat@example.org, whose
     *     details the directory is asked for. With none, that row says that it was not checked.
     * @returns {Promise<{site: string, rows: Array<Object>}>} The address of the site, and one row
     *     for each thing. A row has id, name, status (works, problem, none, or skipped), and says,
     *     which is what was found and what to do. A row with a problem, and the row of the directory
     *     when it has no such person, has without: what TrackMaster does without it. The row of the
     *     lists has it only when one is missing. A row can also have answers, a list of label and
     *     value; person, the details of the colleague; opensListSetup, when List setup corrects it;
     *     word, another word for its status; and ownText and service, for a failure: the text of the
     *     service's own, and the service's name.
     * @throws {Error} Of the kind not-sent, when the account is not in the form of an email
     *     address. Otherwise as TrackMaster.core.start does.
     */
    async function run(options) {
        var account = options && options.account ? options.account : '';
        if (account && !core.isAccount(account)) { throw core.notSent('an account must be in the form of an email address.'); }
        await core.start();
        var group = core.groupId();
        var results = await Promise.all([checkLists(), checkDirectory(account), checkGroup(group), checkGraph(group)]);
        var graph = results[3];
        var byId = {
            lists: results[0], directory: results[1], token: graph.token, permissions: graph.permissions, group: results[2],
            'group-calendar': graph.groupCalendar, 'own-calendar': graph.ownCalendar, picture: graph.picture
        };
        return {
            site: core.site(),
            rows: ROWS.map(function (row) {
                var result = Object.assign({ id: row.id, name: row.name }, byId[row.id]);
                if (row.without && (result.status === 'problem' || (row.id === 'directory' && result.status === 'none'))) { result.without = row.without; }
                return result;
            })
        };
    }

    /**
     * Counts the things in a report that do not work.
     * @param {Object} report The report that run gave.
     * @returns {number} How many rows have a problem.
     */
    function countProblems(report) {
        return report.rows.filter(function (row) { return row.status === 'problem'; }).length;
    }

    /**
     * Gives the status of a row as a person reads it.
     * @param {Object} row A row of a report.
     * @returns {string} Works, Does not work, None, Not checked, or the row's own word.
     */
    function statusWords(row) { return row.word || STATUS_WORDS[row.status]; }

    TrackMaster.siteCheck = { run: run, countProblems: countProblems, statusWords: statusWords };
})();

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

/*
This file is part of TrackMaster
src/app/parts/setup-screens.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: The List setup screen and the Site check screen, as Preact components, and
         TrackMaster.ui.SiteNotice, the line that Home shows when the site is missing some of
         TrackMaster's lists.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js, after ui.js, setup.js,
       site-check.js, and excel.js. setup.js does the work of List setup, and site-check.js the work of
       Site check. This file shows it and asks the questions.
       What List setup is doing is kept outside the components, so a run goes on when the person opens
       another screen, and its result is there when they come back. Site check is inside its
       component, so the details of a colleague are gone when the person opens another screen.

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
    var useLayoutEffect = preactHooks.useLayoutEffect;
    var useRef = preactHooks.useRef;
    var core = TrackMaster.core;
    var screens = TrackMaster.screens;
    var setup = TrackMaster.setup;
    var siteCheck = TrackMaster.siteCheck;
    var ui = TrackMaster.ui;
    var icon = ui.icon;
    var text = core.text;

    // ### Load Configuration ###

    var ADDRESS = 'settings/list-setup';
    var SITE_CHECK_ADDRESS = 'settings/site-check';
    // The id of the box for a colleague's address, so that the focus can move to it.
    var ACCOUNT_BOX_ID = 'tm-site-check-account';
    var WRONG_ACCOUNT = 'This is not an email address. Type one address, such as pat@example.org, or leave the box empty.';
    var CREATE_LABEL = 'Create or update lists';
    // The heading while each kind of work runs, and the one when it could not start or finish.
    var WORKING_TITLES = {
        check: 'Checking this site', run: 'Creating and updating lists', find: 'Finding the empty lists', remove: 'Moving the empty lists to the recycle bin'
    };
    var FAILED_TITLES = {
        check: 'The check did not finish', run: 'List setup changed nothing', find: 'TrackMaster could not read the lists', remove: 'List setup moved nothing'
    };
    // The kinds of work that change the site. The browser asks before it leaves the page during one.
    var CHANGES_SITE = ['run', 'remove'];
    // The order of the lists in the report: what needs the person first, then what changes.
    var STATUS_ORDER = ['problem', 'unfinished', 'create', 'created', 'change', 'changed', 'same'];
    // The icon of a line in the report and the word that a screen reader gets before it. A line
    // about a change has neither.
    var LINE_KINDS = {
        problem: { icon: 'x-circle', word: 'Problem' },
        waiting: { icon: 'info-circle', word: 'Note' },
        note: { icon: 'info-circle', word: 'Note' }
    };
    var GENERAL_MESSAGE = 'TrackMaster could not finish this, because of a mistake in the app. Contact your administrator.';

    // ### What List Setup Is Doing ###

    // working is check, run, find, or remove while one of them runs, and '' otherwise. last is the
    // kind that ran last. turn counts each start and each end, so the screen knows when to move the
    // keyboard focus. problem is the failure of the last one, or null. withRows is the choice "Add the
    // starting rows". isUnseen is true when work that changed the site ended and nobody has opened
    // List setup since.
    var job = { working: '', last: '', turn: 0, steps: [], report: null, plan: null, removal: null, problem: null, withRows: false, isUnseen: false };
    var listeners = [];

    function changeJob(changes) {
        job = Object.assign({}, job, changes);
        listeners.slice().forEach(function (listener) { listener(job); });
    }

    // The browser asks the person before it leaves the page. It writes the question itself.
    function keepPage(event) {
        event.preventDefault();
        event.returnValue = '';
    }

    function problemOf(error) {
        var isKnown = !!error && typeof error.userMessage === 'string' && error.userMessage !== '';
        if (!isKnown) { console.error('TrackMaster: a tool for site owners stopped because of a mistake in the app.'); }
        return { text: isKnown ? error.userMessage : GENERAL_MESSAGE, detail: isKnown ? text(error.detail) : '' };
    }

    // Starts one kind of work. action gets the function that takes the steps, and resolves with what
    // the job keeps afterward. Results that the work makes out of date go away first.
    function startJob(kind, action) {
        if (job.working) { return; }
        var fresh = { working: kind, last: kind, turn: job.turn + 1, steps: [], problem: null, isUnseen: false };
        if (kind !== 'find') { fresh.report = null; }
        if (kind !== 'check') { fresh.plan = null; fresh.removal = null; }
        changeJob(fresh);
        if (CHANGES_SITE.indexOf(kind) !== -1) { window.addEventListener('beforeunload', keepPage); }
        function end(changes) {
            window.removeEventListener('beforeunload', keepPage);
            changeJob(Object.assign({ working: '', turn: job.turn + 1, isUnseen: CHANGES_SITE.indexOf(kind) !== -1 }, changes));
        }
        action(function (steps) { changeJob({ steps: steps }); }).then(end, function (error) { end({ problem: problemOf(error) }); });
    }

    function startCheck() {
        startJob('check', function (onStep) { return setup.check({ onStep: onStep }).then(function (report) { return { report: report }; }); });
    }

    function startRun() {
        var withRows = job.withRows;
        startJob('run', function (onStep) {
            return setup.run({ addStartingRows: withRows, onStep: onStep }).then(function (report) { return { report: report }; });
        });
    }

    function startFind() {
        startJob('find', function () { return setup.emptyLists().then(function (plan) { return { plan: plan }; }); });
    }

    function startRemoval(plan) {
        var names = plan.remove.map(function (list) { return list.name; });
        startJob('remove', function (onStep) {
            return setup.removeEmptyLists({ names: names, onStep: onStep }).then(function (removal) { return { removal: removal }; });
        });
    }

    // What List setup is doing now. The component draws again each time that changes.
    function useJob() {
        var state = useState(job);
        var setShown = state[1];
        useLayoutEffect(function () {
            listeners.push(setShown);
            // It can have changed between the first drawing and now.
            setShown(job);
            return function () { listeners.splice(listeners.indexOf(setShown), 1); };
        }, []);
        return state[0];
    }

    // ### Words ###

    function countOf(count, one, many) { return count + ' ' + (count === 1 ? one : many); }

    // Says how many lists and libraries are in a list of lists, such as "42 lists and 1 document library".
    function numberOf(lists) {
        var libraries = lists.filter(function (list) { return TrackMaster.lists.find(list.name).library === true; }).length;
        return setup.listsAndLibraries(lists.length - libraries, libraries);
    }

    function problemWords(count) {
        return count === 1 ? '1 problem needs your attention. It is at the top of the table.' : count + ' problems need your attention. They are at the top of the table.';
    }

    // How the work that changed the site ended, for a person who was on another screen: the kind of
    // message, and its text.
    function endingOf(ended) {
        var result = ended.last === 'run' ? ended.report : ended.removal;
        if (ended.problem || !result || result.stopped) { return { kind: 'error', text: 'List setup stopped before it finished. Open List setup to see what to do next.' }; }
        var problems = ended.last === 'run' ? setup.countProblems(result) : result.failed.length + result.restore.length;
        if (problems === 0) { return { kind: 'done', text: 'List setup finished.' }; }
        return { kind: 'error', text: 'List setup finished, and ' + (problems === 1 ? '1 problem needs your attention. Open List setup to see it.' : problems + ' problems need your attention. Open List setup to see them.') };
    }

    function missingRowsOf(report) { return report.startingRows.wanted - report.startingRows.there; }

    // Says how many of the starting rows a check found.
    function rowWords(report) {
        var there = report.startingRows.there;
        var wanted = report.startingRows.wanted;
        if (there === wanted) { return 'All ' + wanted + ' starting rows are on this site.'; }
        return (there === 0 ? 'None' : there) + ' of the ' + wanted + ' starting rows ' + (there < 2 ? 'is' : 'are') + ' on this site.';
    }

    // What a run would do, for the question before it.
    function questionWords(report, withRows) {
        var sentences = setup.hasWork(report) ? setup.summary(report) : [];
        var rows = missingRowsOf(report);
        if (withRows && rows > 0) {
            sentences = sentences.concat([(sentences.length > 0 ? 'It would also add ' : 'List setup would add ') + countOf(rows, 'starting row', 'starting rows') + '.']);
        }
        return sentences;
    }

    // Today, as the person's computer has it, such as 2026-12-16.
    function today() {
        var now = new Date();
        function two(number) { return (number < 10 ? '0' : '') + number; }
        return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
    }

    // ### The Keyboard Focus ###

    // Moves the focus to the heading of what just started or ended, unless the person has moved it
    // out of this screen in the meantime. Says whether the focus was still in this screen.
    function focusIfHere(areaRef, focusRef) {
        var focused = document.activeElement;
        // The shell puts the focus on the box around this screen when the person comes back to it.
        var isHere = !focused || areaRef.current.contains(focused) || focused.contains(areaRef.current);
        if (isHere && focusRef.current) { focusRef.current.focus(); }
        return isHere;
    }

    // ### The Report ###

    // The space keeps it apart from the sentence before it for a screen reader, and when a person copies it.
    // service is the service that sent it, when that is not SharePoint.
    function ownText(detail, service) {
        return detail ? h(Fragment, null, ' ', h('span', { class: 'tm-line-detail' }, (service || 'SharePoint') + '\'s own text: ' + text(detail))) : null;
    }

    function Line(props) {
        var line = props.line;
        var kind = LINE_KINDS[line.kind];
        return h('li', { class: 'tm-line tm-line-' + line.kind },
            kind ? icon(kind.icon) : null,
            h('span', { class: 'tm-line-text' }, kind ? h('span', { class: 'tm-vh' }, kind.word + ': ') : null, text(line.text), ownText(line.detail)));
    }

    // The address of a list, such as /Lists/tmPersonEmails. A long one can wrap before each word in it.
    function addressCell(row) {
        return h('span', { class: 'tm-list-address' }, text(row.address).split(/(?=[A-Z][a-z])/).map(function (word, index) {
            return h(Fragment, { key: index }, index > 0 ? h('wbr') : null, word);
        }));
    }

    function statusCell(row) {
        var words = setup.statusWords(row);
        return row.status === 'problem' || row.status === 'unfinished' ? h(ui.Badge, { label: words, strong: true }) : words;
    }

    function detailsCell(row) {
        if (row.lines.length === 0) { return h('span', { class: 'tm-none' }, 'Nothing to change.'); }
        return h('ul', { class: 'tm-lines' }, row.lines.map(function (line, index) { return h(Line, { key: index, line: line }); }));
    }

    // The rows of the report, with the starting rows that SharePoint refused as a row of their own.
    function rowsOf(report) {
        var rows = report.lists.slice();
        if (report.startingRows.lines.length > 0) { rows.push({ name: 'starting-rows', display: 'Starting rows', address: '', status: 'problem', lines: report.startingRows.lines }); }
        return rows.sort(function (one, other) { return STATUS_ORDER.indexOf(one.status) - STATUS_ORDER.indexOf(other.status); });
    }

    function Report(props) {
        var report = props.report;
        var isRun = report.kind === 'run';
        var problems = setup.countProblems(report);
        // What to do when the report could not be downloaded, or ''.
        var downloadState = useState('');
        var setDownload = downloadState[1];

        function download() {
            setDownload('');
            TrackMaster.excel.download({ fileName: 'TrackMaster list setup ' + today(), sheets: [setup.sheet(report)] })
                .then(null, function (error) { setDownload(problemOf(error).text); });
        }

        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, isRun ? 'Result of the run' : 'Result of the check'),
            report.stopped ? h(ui.Message, { kind: 'error' }, text(report.stopped)) : null,
            h('div', null, setup.summary(report).map(function (sentence) { return h('p', { key: sentence }, sentence); }),
                isRun ? null : h('p', null, rowWords(report))),
            problems > 0 ? h(ui.Message, { kind: 'warning' }, problemWords(problems)) : null,
            report.notes.map(function (note) { return h(ui.Message, { key: note, kind: 'info' }, text(note)); }),
            h('div', { class: 'tm-actions' }, h('button', { type: 'button', class: 'tm-btn', onClick: download }, icon('download'), 'Download the report')),
            downloadState[0] ? h(ui.Message, { kind: 'error' }, downloadState[0]) : null,
            h(ui.Table, {
                caption: 'Changes to each list', rows: rowsOf(report), rowKey: 'name',
                columns: [{ key: 'display', label: 'List' }, { key: 'address', label: 'Address', render: addressCell }, { key: 'status', label: 'Status', render: statusCell },
                    { key: 'lines', label: 'Details', render: detailsCell }]
            }));
    }

    // ### Work That Runs, and Work That Failed ###

    function Working(props) {
        var kind = props.job.working;
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, WORKING_TITLES[kind]),
            CHANGES_SITE.indexOf(kind) !== -1 ?
                h('p', null, (kind === 'run' ? 'This can take several minutes. ' : '') + 'Keep this page open until it finishes. You can open other screens of TrackMaster in the meantime.') : null,
            props.job.steps.length > 0 ? h(ui.Progress, { label: 'List setup', steps: props.job.steps }) :
                h('p', { role: 'status' }, 'TrackMaster is reading the lists of this site.'));
    }

    function Failed(props) {
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, FAILED_TITLES[props.job.last]),
            h(ui.Message, { kind: 'error' }, props.job.problem.text, ownText(props.job.problem.detail)));
    }

    // ### Remove Empty Lists ###

    function NameList(props) {
        return h('ul', { class: 'tm-name-list' }, props.lists.map(function (list) {
            return h('li', { key: list.name }, text(list.display) + (props.withReason ? ': ' + text(list.reason) : ''), ownText(list.detail));
        }));
    }

    // The lists that stay, with the reason for each one.
    function Staying(props) {
        if (props.lists.length === 0) { return null; }
        return h(Fragment, null,
            h('p', null, numberOf(props.lists) + (props.lists.length === 1 ? ' stays:' : ' stay:')),
            h(NameList, { lists: props.lists, withReason: true }));
    }

    function Plan(props) {
        var plan = props.plan;
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, 'Lists with no rows'),
            plan.remove.length === 0 ? h('p', null, 'This site has no empty TrackMaster list that can be moved.') : h(Fragment, null,
                h('p', null, 'List setup can move ' + numberOf(plan.remove) + ' to the recycle bin of this site:'),
                h(NameList, { lists: plan.remove })),
            h(Staying, { lists: plan.keep }),
            plan.remove.length === 0 ? null : h('div', { class: 'tm-actions' },
                h('button', { type: 'button', class: 'tm-btn', disabled: props.isWorking, onClick: props.onMove }, icon('trash'), 'Move ' + numberOf(plan.remove) + ' to the recycle bin')));
    }

    function Removal(props) {
        var removal = props.removal;
        var moved = removal.moved;
        var restore = removal.restore;
        // A list to restore must not be deleted from the recycle bin.
        var toDelete = moved.filter(function (list) { return !restore.some(function (other) { return other.name === list.name; }); });
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, 'Lists moved to the recycle bin'),
            removal.stopped ? h(ui.Message, { kind: 'error' }, text(removal.stopped)) : null,
            h('p', null, moved.length === 0 ? 'List setup moved nothing.' : 'List setup moved ' + numberOf(moved) + ' to the recycle bin of this site.'),
            removal.failed.length === 0 ? null : h(ui.Message, { kind: 'warning' },
                h('p', null, 'SharePoint did not move ' + numberOf(removal.failed) + '.'), h(NameList, { lists: removal.failed, withReason: true })),
            restore.length === 0 ? null : h('div', { class: 'tm-restore' }, h(ui.Message, { kind: 'error' },
                h('p', null, restore.length === 1 ? 'Restore it from the recycle bin of this site, because a list that stayed needs it:' :
                    'Restore them from the recycle bin of this site, because a list that stayed needs them:'),
                h(NameList, { lists: restore, withReason: true }))),
            h(Staying, { lists: removal.kept }),
            toDelete.length === 0 ? null : h(Fragment, null,
                h('p', null, toDelete.length === 1 ? 'Before you create it again, delete it from the recycle bin of this site and then from the second-stage recycle bin. ' +
                    'Otherwise SharePoint gives the new list another address. Leave everything else in both recycle bins.' :
                    'Before you create them again, delete them from the recycle bin of this site and then from the second-stage recycle bin. ' +
                    'Otherwise SharePoint gives the new lists other addresses. Leave everything else in both recycle bins.'),
                h(NameList, { lists: toDelete })));
    }

    // ### The Screen ###

    /**
     * The List setup screen. It checks the site, creates and corrects the lists after a question,
     * shows and downloads the report, and moves empty lists to the recycle bin after another
     * question. The shell shows it to site owners only, and SharePoint decides what they can change.
     * @param {Object} props
     * @param {Object} props.entry The entry of this screen, which has its title and its icon.
     * @returns {Object} The description that Preact draws.
     */
    function ListSetup(props) {
        var shown = useJob();
        var withRows = shown.withRows;
        // The question that is open: run, remove, or ''.
        var questionState = useState('');
        var question = questionState[0];
        var setQuestion = questionState[1];
        // A sentence for a screen reader when work ended and the focus could not move to its result.
        var endingState = useState('');
        var setEnding = endingState[1];
        // What the person said yes to. The work starts after the dialog is closed, because nothing
        // behind an open dialog can get the keyboard focus.
        var confirmedRef = useRef(null);
        var areaRef = useRef(null);
        var focusRef = useRef(null);
        var turnRef = useRef(shown.turn);

        var report = shown.report;
        var isWorking = shown.working !== '';
        var canCreate = !isWorking && !!report && report.kind === 'check' && setup.hasWork(report, withRows);
        // Finding and moving empty lists shows in the lower part of the screen.
        var isLower = shown.last === 'find' || shown.last === 'remove';
        var site = core.site();

        useEffect(function () {
            if (question || !confirmedRef.current) { return; }
            var start = confirmedRef.current;
            confirmedRef.current = null;
            start();
        }, [question]);

        useLayoutEffect(function () {
            if (turnRef.current === shown.turn) { return; }
            turnRef.current = shown.turn;
            var isHere = focusIfHere(areaRef, focusRef);
            setEnding(isHere || shown.working ? '' : 'List setup finished. The result is on this screen.');
        }, [shown.turn]);

        useEffect(function () { if (shown.isUnseen) { changeJob({ isUnseen: false }); } }, [shown.isUnseen]);

        function confirm(start) {
            confirmedRef.current = start;
            setQuestion('');
        }

        // What shows in one part of the screen. The other part keeps its earlier result.
        function result(isForLower) {
            var isLatest = isForLower === isLower;
            var ref = isLatest ? focusRef : null;
            if (isLatest && isWorking) { return h(Working, { job: shown, focusRef: ref }); }
            if (isLatest && shown.problem) { return h(Failed, { job: shown, focusRef: ref }); }
            if (!isForLower) { return report ? h(Report, { report: report, focusRef: ref }) : null; }
            if (shown.removal) { return h(Removal, { removal: shown.removal, focusRef: ref }); }
            return shown.plan ? h(Plan, { plan: shown.plan, focusRef: ref, isWorking: isWorking, onMove: function () { setQuestion('remove'); } }) : null;
        }

        function buttonsOf(label, start) {
            return [h('button', { key: 'yes', type: 'button', class: 'tm-btn tm-btn-primary', onClick: function () { confirm(start); } }, label),
                h('button', { key: 'no', type: 'button', class: 'tm-btn', onClick: function () { setQuestion(''); } }, 'Cancel')];
        }

        return h(Fragment, null,
            h(ui.Header, { title: props.entry.title, icon: props.entry.icon, about: 'Create TrackMaster\'s lists on this site, or add what is missing.' }),
            h('p', { class: 'tm-vh', role: 'status' }, endingState[0]),
            h('div', { class: 'tm-setup', ref: areaRef },
                h('p', null, 'This site: ', h('strong', null, site)),
                h(ui.Field, {
                    label: 'Add the starting rows', type: 'checkbox', markOptional: false, value: withRows, disabled: isWorking,
                    onChange: function (event) { changeJob({ withRows: event.target.checked }); },
                    hint: 'Leave this off if you will copy the data of TrackMaster 1.0, because the migration adds these rows.'
                }),
                h('div', { class: 'tm-actions' },
                    h('button', { type: 'button', class: canCreate ? 'tm-btn' : 'tm-btn tm-btn-primary', disabled: isWorking, onClick: startCheck }, icon('list-check'), 'Check'),
                    h('button', { type: 'button', class: canCreate ? 'tm-btn tm-btn-primary' : 'tm-btn', disabled: !canCreate, onClick: function () { setQuestion('run'); } }, CREATE_LABEL)),
                !isWorking && (!report || report.kind === 'run') ? h('p', { class: 'tm-hint' }, 'Select Check first. TrackMaster then shows what it would create or change.') : null,
                result(false),
                h('div', { class: 'tm-setup-part' },
                    h('h2', null, 'Remove empty lists'),
                    h('p', null, 'This is for starting over on a test site. TrackMaster first shows which of its lists have no rows. It moves them to the recycle bin only after you confirm.'),
                    h('div', { class: 'tm-actions' }, h('button', { type: 'button', class: 'tm-btn', disabled: isWorking, onClick: startFind }, 'Find empty lists')),
                    result(true))),
            h(ui.Dialog, {
                open: question === 'run', title: 'Create or update the lists on this site?', onClose: function () { setQuestion(''); },
                actions: buttonsOf(CREATE_LABEL, startRun)
            }, question !== 'run' || !report ? null : h(Fragment, null,
                h('p', null, 'List setup will change this site: ', h('strong', null, site)),
                h('p', null, questionWords(report, withRows).join(' ')),
                h('p', null, 'This can take several minutes. Keep this page open until it finishes.'))),
            h(ui.Dialog, {
                open: question === 'remove', title: 'Move the empty lists to the recycle bin?', onClose: function () { setQuestion(''); },
                actions: buttonsOf('Move to the recycle bin', function () { startRemoval(shown.plan); })
            }, question !== 'remove' || !shown.plan ? null : h(Fragment, null,
                h('p', null, 'List setup will move ' + numberOf(shown.plan.remove) + ' from this site to its recycle bin: ', h('strong', null, site)),
                h('p', null, 'Do this on a test site only. On a site that people use, a list can be empty on purpose.'))));
    }

    // ### Site Check ###

    // A list of names and values, such as the details of a person.
    function Pairs(props) {
        return h('dl', { class: 'tm-pairs' }, props.items.map(function (item) {
            return h('div', { key: item.label }, h('dt', null, text(item.label)), h('dd', null, item.value));
        }));
    }

    // The picture of the colleague, or words when there is none or it does not load.
    function ColleaguePicture(props) {
        var loadsState = useState(true);
        if (!props.person.picture) { return 'None'; }
        if (!loadsState[0]) { return 'The directory has one, and SharePoint did not show it.'; }
        return h('img', {
            class: 'tm-check-picture', src: text(props.person.picture), width: 48, height: 48, alt: 'Picture of ' + (text(props.person.name) || 'this person'),
            onError: function () { loadsState[1](false); }
        });
    }

    function detailsOf(person) {
        return [['Name', 'name'], ['Job title', 'jobTitle'], ['Department', 'department'], ['Phone', 'phone'], ['Email', 'email']].map(function (one) {
            return { label: one[0], value: text(person[one[1]]) || h('span', { class: 'tm-none' }, 'Not in the directory') };
        }).concat([{ label: 'Picture', value: h(ColleaguePicture, { person: person }) }]);
    }

    // One thing that was checked: its name and the result, and next to them, or under them in a
    // narrow window, what was found. The details are sentences, which a table would make too narrow.
    function CheckedThing(props) {
        var row = props.row;
        var words = siteCheck.statusWords(row);
        return h('li', { class: 'tm-check-item' },
            h('div', { class: 'tm-check-name' }, h('h3', null, row.name),
                h('p', null, h('span', { class: 'tm-vh' }, 'Result: '), row.status === 'problem' ? h(ui.Badge, { label: words, strong: true }) : words)),
            h('div', { class: 'tm-check-details' },
                h('p', null, text(row.says), ownText(row.ownText, row.service)),
                row.answers ? h(Pairs, { items: row.answers }) : null,
                row.person ? h(Pairs, { items: detailsOf(row.person) }) : null,
                row.without ? h('p', null, row.without) : null,
                row.opensListSetup ? h('p', null, h('a', { href: screens.href(ADDRESS) }, 'Open List setup')) : null));
    }

    // What the check found, as one sentence over the list.
    function CheckSummary(props) {
        var count = siteCheck.countProblems(props.report);
        if (count === 0) { return h('p', null, 'TrackMaster found no problem.'); }
        return h(ui.Message, { kind: 'warning' }, count === 1 ? '1 thing does not work. The list says what to do.' : count + ' things do not work. The list says what to do.');
    }

    /**
     * The Site check screen. It tries what TrackMaster needs from the site and from Microsoft 365,
     * and shows what works, what to do about the rest, and what TrackMaster does without it. It
     * changes nothing. The shell shows it to site owners only.
     * @param {Object} props
     * @param {Object} props.entry The entry of this screen, which has its title and its icon.
     * @returns {Object} The description that Preact draws.
     */
    function SiteCheck(props) {
        var accountState = useState('');
        var account = accountState[0];
        var errorState = useState('');
        var accountError = errorState[0];
        // What the check is doing: working, its report, the failure that stopped it, and turn, which
        // counts each start and each end.
        var checkState = useState({ working: false, report: null, problem: null, turn: 0 });
        var shown = checkState[0];
        var setShown = checkState[1];
        // True when the visit before this one ended while the app waited for a token, such as during a check.
        var wasReloaded = useState(function () { return core.leftWhileWaiting(); })[0];
        // A sentence for a screen reader, for when the keyboard focus cannot move to what it says.
        // count makes the same sentence a new one, so that it is read again.
        var spokenState = useState({ text: '', count: 0 });
        var spoken = spokenState[0];
        var isOpenRef = useRef(true);
        var areaRef = useRef(null);
        var focusRef = useRef(null);

        useEffect(function () { return function () { isOpenRef.current = false; }; }, []);
        useLayoutEffect(function () {
            if (shown.turn === 0) { return; }
            var isHere = focusIfHere(areaRef, focusRef);
            say(isHere || shown.working ? '' : 'Site check finished. The result is on this screen.');
        }, [shown.turn]);

        function say(sentence) { spokenState[1](function (before) { return { text: sentence, count: before.count + 1 }; }); }

        function end(changes) {
            if (!isOpenRef.current) { return; }
            setShown(function (before) { return Object.assign({ working: false, report: null, problem: null, turn: before.turn + 1 }, changes); });
        }

        function start(event) {
            // The browser would otherwise send the form and leave the page.
            event.preventDefault();
            if (shown.working) { return; }
            var typed = account.trim();
            if (typed && !core.isAccount(typed)) {
                var box = document.getElementById(ACCOUNT_BOX_ID);
                errorState[1](WRONG_ACCOUNT);
                // A screen reader reads the error with the box when the focus moves there. After Enter in
                // the box the focus is there already, so the sentence is read on its own.
                say(document.activeElement === box ? WRONG_ACCOUNT : '');
                box.focus();
                return;
            }
            errorState[1]('');
            setShown({ working: true, report: null, problem: null, turn: shown.turn + 1 });
            siteCheck.run({ account: typed }).then(function (report) { end({ report: report }); }, function (error) { end({ problem: problemOf(error) }); });
        }

        // Each state has its own key, so its heading is a new element. The focus can then move to it,
        // and a screen reader reads it.
        function result() {
            if (shown.working) {
                return h(Fragment, { key: 'working' }, h('h2', { tabindex: -1, ref: focusRef }, WORKING_TITLES.check),
                    h('p', { role: 'status' }, 'This can take half a minute.'));
            }
            if (shown.problem) {
                return h(Fragment, { key: 'failed' }, h('h2', { tabindex: -1, ref: focusRef }, FAILED_TITLES.check),
                    h(ui.Message, { kind: 'error' }, shown.problem.text, ownText(shown.problem.detail)));
            }
            if (!shown.report) {
                return wasReloaded ? h(ui.Message, { kind: 'info' }, 'This page was reloaded, or you left it, while TrackMaster waited for Microsoft Graph, ' +
                    'Microsoft\'s service for calendars and pictures. Select Check to try again. If the page is reloaded each time, TrackMaster stops asking and says what to do.') : null;
            }
            return h(Fragment, { key: 'report' }, h('h2', { tabindex: -1, ref: focusRef }, 'Result of the check'),
                h(CheckSummary, { report: shown.report }),
                h('ul', { class: 'tm-check-list' }, shown.report.rows.map(function (row) { return h(CheckedThing, { key: row.id, row: row }); })));
        }

        return h(Fragment, null,
            h(ui.Header, { title: props.entry.title, icon: props.entry.icon, about: 'See what works on this site, and what TrackMaster does without the rest.' }),
            h('p', { class: 'tm-vh', role: 'status' }, spoken.text ? h('span', { key: spoken.count }, spoken.text) : null),
            h('div', { class: 'tm-setup', ref: areaRef },
                h('p', null, 'This site: ', h('strong', null, core.site())),
                h('form', { class: 'tm-check-form', noValidate: true, onSubmit: start },
                    h(ui.Field, {
                        id: ACCOUNT_BOX_ID, label: 'Email address of a colleague', type: 'email', value: account, error: accountError, autocomplete: 'off', disabled: shown.working,
                        hint: 'TrackMaster looks this person up in the directory and shows you their details. It does not keep them.',
                        onInput: function (event) { accountState[1](event.target.value); }
                    }),
                    h('div', { class: 'tm-actions' }, h('button', { type: 'submit', class: 'tm-btn tm-btn-primary', disabled: shown.working }, icon('check2-square'), 'Check')),
                    h('p', { class: 'tm-hint' }, 'Site check only reads. It changes nothing.')),
                result()));
    }

    // ### Home on a Site That Is Missing Lists ###

    /**
     * The message for a site that is missing some of TrackMaster's lists, or nothing. With none of
     * the lists there, a site owner gets a link to List setup, and everyone else is told to ask
     * a site owner. With some of them missing, only a site owner gets a message. While List setup
     * runs, and after it ended, it says so until the person opens List setup. It asks SharePoint
     * once for each time the page is loaded, and again after List setup ran.
     * @param {Object} props
     * @param {{isSiteOwner: boolean}} props.person The signed-in person.
     * @returns {(Object|null)} The description that Preact draws.
     */
    function SiteNotice(props) {
        var shown = useJob();
        var isChanging = CHANGES_SITE.indexOf(shown.working) !== -1;
        var missingState = useState(null);
        var missing = missingState[0];
        var setMissing = missingState[1];

        useEffect(function () {
            if (isChanging) { return undefined; }
            var isShown = true;
            setup.missing().then(function (found) { if (isShown) { setMissing(found); } },
                function () { /* Home shows without the message. The failure has its line in the console. */ });
            return function () { isShown = false; };
        }, [isChanging]);

        var isOwner = props.person.isSiteOwner === true;
        var open = isOwner ? h('a', { class: 'tm-btn', href: screens.href(ADDRESS) }, 'Open List setup') : null;
        if (isChanging) { return h(ui.Message, { kind: 'info', actions: open }, 'List setup is running. Keep this page open until it finishes.'); }
        var isMissing = !!missing && missing.lists + missing.libraries > 0;
        if (!isOwner) {
            return isMissing && missing.hasNone ? h(ui.Message, { kind: 'info' }, 'TrackMaster is not set up on this site yet. Ask a site owner to finish the setup.') : null;
        }
        var ending = shown.isUnseen ? endingOf(shown) : null;
        // One button is enough when both messages show.
        return h(Fragment, null,
            ending ? h(ui.Message, { kind: ending.kind, actions: open }, ending.text) : null,
            isMissing ? h(ui.Message, { kind: 'warning', actions: ending ? null : open }, missing.hasNone ? 'TrackMaster\'s lists are not on this site yet.' :
                'This site is missing ' + setup.listsAndLibraries(missing.lists, missing.libraries) + '.') : null);
    }

    // Home has only this message so far, above the sentence that says Home is not built yet.
    function Home(props) {
        return h(ui.NotBuilt, { entry: props.entry }, h(SiteNotice, { person: props.person }));
    }

    // ### Add the Screens ###

    screens.add(Object.assign({}, screens.find(ADDRESS), { view: ListSetup, phase: undefined }));
    screens.add(Object.assign({}, screens.find(SITE_CHECK_ADDRESS), { view: SiteCheck, phase: undefined }));
    screens.add(Object.assign({}, screens.find(screens.home), { view: Home }));

    TrackMaster.ui.SiteNotice = SiteNotice;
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
    box.style.cssText = 'font-family: "Segoe UI", Tahoma, Arial, sans-serif; font-size: 1.125rem; line-height: 1.5; ' +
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
