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
