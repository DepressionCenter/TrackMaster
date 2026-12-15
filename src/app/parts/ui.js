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
