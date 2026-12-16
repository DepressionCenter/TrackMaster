/*
This file is part of TrackMaster
tests/sharepoint-bars.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-15
Last Modified: 2026-12-15
Summary: The behavior of the pretend SharePoint bars on the local test page. It adds the page's
         toolbar with an Edit button a moment after the page opens, and it opens the page for
         editing the way SharePoint does: the address gets Mode=Edit with no event, and the web part
         replaces what it shows. Publish puts the app back.
Notes: See README file for documentation and full license information.
       This file is never in dist/ and is never uploaded to a SharePoint site.
       It imitates only what the app's full screen depends on. It shows nothing about how
       SharePoint looks or works otherwise.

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

    // SharePoint draws the toolbar after the app has started, so this page does too.
    var TOOLBAR_DELAY_MS = 400;

    var toolbar = document.getElementById('spCommandBar');
    var webPart = document.querySelector('[data-pretend="modern-script-editor"]');
    var scriptAddress = webPart.querySelector('script').src;
    // How many times the Edit button was selected, for the automated checks.
    window.pretendEdits = 0;

    // ### The Toolbar ###

    function showButton(name, onSelect) {
        while (toolbar.firstChild) { toolbar.removeChild(toolbar.firstChild); }
        var button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('role', 'menuitem');
        button.textContent = name;
        button.addEventListener('click', onSelect);
        toolbar.appendChild(button);
    }

    // Returns the page's address with Mode=Edit, or without it.
    function addressWithMode(isEdited) {
        var address = new URL(window.location.href);
        if (isEdited) { address.searchParams.set('Mode', 'Edit'); } else { address.searchParams.delete('Mode'); }
        return address.href;
    }

    // Empties the web part and puts an empty <div> for the app in it. The web part shows the pasted
    // markup while the page is edited, and runs no script in it.
    function emptyWebPart() {
        while (webPart.firstChild) { webPart.removeChild(webPart.firstChild); }
        var mount = document.createElement('div');
        mount.id = 'trackmaster-app';
        webPart.appendChild(mount);
    }

    function openForEditing() {
        window.pretendEdits++;
        window.history.pushState(null, '', addressWithMode(true));
        emptyWebPart();
        var note = document.createElement('p');
        note.textContent = 'The page is open for editing.';
        webPart.appendChild(note);
        showButton('Publish', publish);
    }

    function publish() {
        window.history.pushState(null, '', addressWithMode(false));
        emptyWebPart();
        var script = document.createElement('script');
        script.src = scriptAddress.replace(/pnp=\d+/, 'pnp=' + Date.now());
        webPart.appendChild(script);
        showButton('Edit', openForEditing);
    }

    setTimeout(function () { showButton('Edit', openForEditing); }, TOOLBAR_DELAY_MS);
})();
