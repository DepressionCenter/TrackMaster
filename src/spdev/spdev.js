// spdev.js: the build puts the version of the library on this line.
/*
This file is part of TrackMaster
src/spdev/spdev.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: spdev.js, Automators Anonymous' SharePoint Dev Library: one file with the functions that
         an app on a SharePoint Online page needs to call SharePoint as the person who is signed in.
         This file is the frame of the library. The build puts the files from src/spdev/parts/
         inside it and writes the result to dist/SiteAssets/scripts/spdev.js.
Notes: See README file for documentation and full license information.
       The library adds one name to the page, SPDev. It needs no other library. It names no
       tenant, site, list, or app. Load the built file with a script tag, then call SPDev.start()
       and wait for it before any other function.
       src/spdev/README.md says what the library has. Its rules are in
       skills/sharepoint-development/SKILL.md.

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

// A page can load this file more than once. The first copy stays, with what it has found.
if (window.SPDev && typeof window.SPDev.request === 'function') { return; }

// ### Load Configuration ###

// The version of the library. The build replaces the next line with the version in
// src/spdev/version.txt, so keep it exactly as written.
var SPDEV_VERSION = '';

// The address of this file. The browser gives it only while the file first runs. The site part
// uses it to find the site when the page gives nothing else to start from.
var scriptAddress = document.currentScript && document.currentScript.src ? document.currentScript.src : '';

// ### The SPDev Object ###

// Every part of the library adds its functions to this one object.
var SPDev = { version: SPDEV_VERSION };

// The build puts the files that src/spdev/build-files.txt lists in place of the next line, in the
// order of that list, so keep it exactly as written.
// The build puts the parts of the library here.

window.SPDev = SPDev;

})();
