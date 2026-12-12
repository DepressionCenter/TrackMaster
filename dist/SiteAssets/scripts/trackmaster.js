/*
This file is part of TrackMaster
src/app/trackmaster.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The entry point of the TrackMaster app. The Modern Script Editor web part loads this one file.
         It finds its own folder in the site's Site Assets library, adds the style sheet, loads Preact,
         and then starts the app. It loads each other library the first time a screen needs it.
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
var TM_BUILD = '2d603d3e1d01';

// Id of the <div> in dist/SitePages/trackmaster.html.txt that holds the app.
var TM_MOUNT_ID = 'trackmaster-app';

// SharePoint can add the web part's <div> to the page after this file runs, so the app looks for it
// every TM_MOUNT_CHECK_MS milliseconds and stops looking after TM_MOUNT_WAIT_MS milliseconds.
var TM_MOUNT_WAIT_MS = 10000;
var TM_MOUNT_CHECK_MS = 100;

// The app's own style sheet, in the styles folder next to the scripts folder.
var TM_STYLE_FILE = 'trackmaster.css';

// The files the app loads before it starts, in this order.
var TM_START_FILES = ['preact.min.js'];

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
        'Ask a site owner to check both, then refresh this page.';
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
                'Ask a site owner to remove any other code from this page\'s web parts, then refresh the page.'));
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
 *     app's own table of files are allowed: preact.min.js, xlsx.full.min.js, and tabulator.min.js.
 * @returns {Promise<Object|Function>} The library the file adds to the page, such as XLSX.
 * @throws {Error} The promise is rejected with an Error when the name is not in the table, or
 *     when the file does not load. Its userMessage says which file and folder, and what to do
 *     next. Show userMessage to the person. A later call tries the file again.
 */
function loadFile(fileName) {
    var name = String(fileName);
    if (!Object.prototype.hasOwnProperty.call(TM_FILES, name)) {
        return Promise.reject(startupError('TrackMaster.loadFile was asked for a file that is not in its table of files',
            'TrackMaster does not have the file this screen asked for. Refresh this page. ' +
            'If this message shows again, tell the person who looks after TrackMaster.'));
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
// have loaded, so a part can use preact, preactHooks, and TrackMaster as soon as it runs.
// The build puts the files that src/app/build-files.txt lists for trackmaster.js in place of the
// next line, in the order of that list, so keep it exactly as written.
function runParts() {
/*
This file is part of TrackMaster
src/app/parts/core.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The parts of the app that every screen uses and that draw nothing. This file has
         TrackMaster.core.text, which turns any value into text before a screen shows it.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.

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
     *     Any other object gives '', and so does a list that is inside more than five other lists.
     *     The browser console then gets one line that names no value. The function never throws.
     */
    function text(value) {
        return textAt(value, 0);
    }

    TrackMaster.core.text = text;
})();

/*
This file is part of TrackMaster
src/app/parts/ui.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The shared parts of the app's screens, as Preact components. This file has
         TrackMaster.ui.App, the component that the entry point shows when the app starts.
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
    var text = TrackMaster.core.text;

    // Returns the line that says which copy of TrackMaster this is, such as
    // "Version 2.0-beta1, build 1a2b3c4d5e6f". A copy that the build did not write has no build code.
    function versionLine() {
        var line = 'Version ' + text(TrackMaster.version);
        if (TrackMaster.build) { line += ', build ' + text(TrackMaster.build); }
        return line;
    }

    /**
     * The whole app, as one Preact component. The entry point shows it in the web part's <div>.
     * It is a region with a name, not a main landmark, because the SharePoint page around the
     * web part already has one.
     * @returns {Object} The description of the app that Preact draws.
     */
    function App() {
        return h('section', { class: 'tm-main', 'aria-labelledby': 'tm-screen-title' },
            h('h1', { id: 'tm-screen-title' }, 'TrackMaster'),
            h('p', { class: 'tm-lead' }, versionLine()),
            h('p', null, 'TrackMaster started. Its screens are not built yet.')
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
                'then refresh this page.');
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
            'TrackMaster could not start. Refresh this page. If this message shows again, ' +
            'tell the person who looks after TrackMaster, and mention the errors in the browser console.');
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
