/*
This file is part of TrackMaster
src/app/parts/ui.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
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
        'tell the person who looks after TrackMaster.';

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
