/*
This file is part of TrackMaster
tests/parts-page.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-14
Last Modified: 2026-12-15
Summary: The parts page of the local test page. It adds one screen, "Parts", to the app that the local
         server serves, and that screen shows each shared part of src/app/parts/ui.js with made-up
         data: the dialog, the side panel, the messages, the table next to a Tabulator grid with the
         same rows, the boxes of a form, the menu button, the tabs, the progress list, and every
         icon with its name. A person opens it to try each part with the keyboard and a screen reader.
Notes: See README file for documentation and full license information.
       The local server serves this file at the parts page only. It is never in dist/, so no site
       owner uploads it. Every name here is made up.
       Usage: run the build, then "node tests/local-site.js" from the top folder of the repository,
       and open the parts page address it prints.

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

    // The address of the screen this file adds.
    var PARTS_ADDRESS = 'parts';
    // How long this file waits for the app's parts to be on the page, and how often it looks.
    var WAIT_MS = 15000;
    var CHECK_MS = 50;
    // Made-up people and schools for the table, the grid, and the panel. Nobody here is real.
    var PEOPLE = [
        { Id: 1, Name: 'Alex Example', School: 'Example High School', Role: 'Counselor', Students: 240 },
        { Id: 2, Name: 'Sam Sample', School: 'Sample Middle School', Role: 'Teacher', Students: 31 },
        { Id: 3, Name: 'Jordan Placeholder', School: 'Placeholder Academy', Role: 'Principal', Students: 812 },
        { Id: 4, Name: 'Casey Fictional', School: 'Example High School', Role: 'Social worker', Students: 55 },
        { Id: 5, Name: 'Riley Madeup', School: 'Madeup Charter School', Role: 'Teacher', Students: 28 },
        { Id: 6, Name: 'Morgan Pretend', School: 'Sample Middle School', Role: 'Nurse', Students: 0 }
    ];
    // The steps of the made-up long job.
    var STEP_LABELS = ['Check the site', 'Create the list tmExample', 'Add the column Status', 'Add the starting rows', 'Check the counts'];
    // How long each step of the made-up job runs.
    var STEP_MS = 700;

    // ### Wait for the App ###

    // Calls ready once the app's shared parts are on the page, or writes one line to the console
    // when they never arrive.
    function whenAppIsReady(ready) {
        var deadline = Date.now() + WAIT_MS;
        function look() {
            var tm = window.TrackMaster;
            if (tm && tm.screens && tm.ui && typeof tm.ui.Dialog === 'function' && typeof tm.ui.Progress === 'function') {
                ready();
            } else if (Date.now() >= deadline) {
                console.error('The parts page could not find the shared parts of the app. Run the build, then reload this page.');
            } else {
                setTimeout(look, CHECK_MS);
            }
        }
        look();
    }

    whenAppIsReady(function () {
        var h = preact.h;
        var Fragment = preact.Fragment;
        var useState = preactHooks.useState;
        var useEffect = preactHooks.useEffect;
        var useRef = preactHooks.useRef;
        var ui = TrackMaster.ui;
        var screens = TrackMaster.screens;

        // ### Each Part With Made-Up Data ###

        function Section(props) {
            return h('section', { class: 'tm-parts-section', 'aria-labelledby': props.id + '-title' },
                h('h2', { id: props.id + '-title' }, props.title),
                props.children);
        }

        function HeaderPart() {
            return h(Section, { id: 'header', title: 'Header of a screen' },
                h('p', null, 'The header at the top of this page is the same part. It can have key numbers, and a number that has not arrived shows as a dash.'));
        }

        function CardsPart() {
            return h(Section, { id: 'cards', title: 'Cards and badges' },
                h('div', { class: 'tm-cards' },
                    h(ui.Card, { title: 'Your to-dos', action: h('a', { href: screens.href('home') }, 'All 12 to-dos') },
                        h('ul', { class: 'tm-card-list' },
                            h('li', null, h('span', null, 'Send the study design notes'), h(ui.Badge, { label: 'Due today', strong: true })),
                            h('li', null, h('span', null, 'Confirm the training date'), h(ui.Badge, { label: 'Thursday' })))),
                    h(ui.Card, { title: 'People you worked with recently' },
                        h('ul', { class: 'tm-card-list' },
                            h('li', null, h('a', { href: screens.href('people') }, 'Alex Example'), h('span', null, 'Yesterday')),
                            h('li', null, h('a', { href: screens.href('people') }, 'Sam Sample'), h('span', null, 'December 11'))))));
        }

        function FiltersPart() {
            var chosenState = useState(['Teacher']);
            var chosen = chosenState[0];
            var setChosen = chosenState[1];
            var roles = PEOPLE.map(function (row) { return row.Role; }).filter(function (role, index, all) { return all.indexOf(role) === index; });
            function countOf(role) { return PEOPLE.filter(function (row) { return row.Role === role; }).length; }
            var shown = chosen.length === 0 ? PEOPLE.length : PEOPLE.filter(function (row) { return chosen.indexOf(row.Role) !== -1; }).length;
            return h(Section, { id: 'filters', title: 'Filter buttons' },
                h(ui.FilterButtons, {
                    label: 'Role', chosen: chosen, choices: roles.map(function (role) { return { value: role, label: role, count: countOf(role) }; }),
                    onToggle: function (value, isOn) {
                        setChosen(isOn ? chosen.concat([value]) : chosen.filter(function (one) { return one !== value; }));
                    }
                }),
                h('p', { class: 'tm-hint', role: 'status' }, ui.countText(shown, PEOPLE.length, 'person', 'people')));
        }

        function Messages() {
            return h(Section, { id: 'messages', title: 'Messages' },
                h(ui.Message, { kind: 'info' }, 'This is a note. The made-up data on this page is not saved anywhere.'),
                h(ui.Message, { kind: 'done', title: 'Saved' }, 'The row was saved.'),
                h(ui.Message, { kind: 'warning' }, 'This person has no email address. Add one before you send the mailing.'),
                h(ui.Message, { kind: 'error', actions: h('button', { type: 'button', class: 'tm-btn tm-btn-small' }, 'Try again') },
                    'TrackMaster could not save the row, because someone else saved it first. Open the row again, then make your change again.'));
        }

        function DialogPart() {
            var openState = useState(false);
            var open = openState[0];
            var setOpen = openState[1];
            var nameState = useState('');
            var name = nameState[0];
            var setName = nameState[1];
            var savedState = useState('');
            var saved = savedState[0];
            var setSaved = savedState[1];
            function close() { setOpen(false); }
            function save() { setSaved(name.trim() ? 'The dialog would have added ' + name.trim() + '.' : 'The dialog closed with no name.'); setOpen(false); }
            return h(Section, { id: 'dialog', title: 'Dialog' },
                h('p', null, 'The dialog keeps the keyboard inside it, closes with the Escape key, and puts the focus back on this button.'),
                h('p', null, h('button', { type: 'button', class: 'tm-btn tm-btn-primary', onClick: function () { setName(''); setOpen(true); } }, 'Open the dialog')),
                saved ? h('p', { role: 'status' }, saved) : null,
                h(ui.Dialog, {
                    open: open, title: 'Add a person', onClose: close,
                    actions: [
                        h('button', { key: 'save', type: 'button', class: 'tm-btn tm-btn-primary', onClick: save }, 'Add'),
                        h('button', { key: 'cancel', type: 'button', class: 'tm-btn', onClick: close }, 'Cancel')
                    ]
                },
                    h(ui.Field, { label: 'Full name', required: true, value: name, onInput: function (event) { setName(event.target.value); }, hint: 'Such as Alex Example.' }),
                    h(ui.Field, { label: 'Contact type', type: 'select', value: 'Faculty', options: [{ value: 'Faculty', label: 'Faculty' }, { value: 'Staff', label: 'Staff' }, { value: 'Student', label: 'Student' }] })));
        }

        function SidePanelPart() {
            var openState = useState(false);
            var open = openState[0];
            var setOpen = openState[1];
            return h(Section, { id: 'side-panel', title: 'Side panel' },
                h('p', null, 'The side panel shows something related to the record on the screen, which stays behind it. It takes the focus when it opens and closes with the Escape key.'),
                h('p', null, h('button', { type: 'button', class: 'tm-btn', onClick: function () { setOpen(true); } }, 'Open the side panel')),
                h(ui.SidePanel, { open: open, title: 'Meeting with Alex Example', onClose: function () { setOpen(false); }, fullPageHref: screens.href('people') },
                    h('p', null, 'Met at Example High School to plan the fall program. Everyone here is made up.'),
                    h('p', null, h('a', { href: screens.href('people') }, 'Alex Example'))));
        }

        function compareRows(key, direction) {
            return function (one, other) {
                var a = one[key];
                var b = other[key];
                var result = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
                return direction === 'descending' ? -result : result;
            };
        }

        function TablePart() {
            var sortState = useState({ key: 'Name', direction: 'ascending' });
            var sort = sortState[0];
            var setSort = sortState[1];
            var rows = PEOPLE.slice().sort(compareRows(sort.key, sort.direction));
            var columns = [
                { key: 'Name', label: 'Name', heading: true, render: function (row) { return h('a', { href: screens.href('people') }, TrackMaster.core.text(row.Name)); } },
                { key: 'School', label: 'School' },
                { key: 'Role', label: 'Role' },
                { key: 'Students', label: 'Students', numeric: true }
            ];
            return h(Section, { id: 'table', title: 'Table' },
                h('p', null, 'The app\'s own table, with a sort button in each column heading. Below it, a Tabulator grid shows the same rows, so both can be tried with the keyboard and a screen reader.'),
                h(ui.Table, {
                    caption: 'People at made-up schools', captionShown: true, columns: columns, rows: rows, rowKey: 'Id',
                    sort: sort, onSort: function (key, direction) { setSort({ key: key, direction: direction }); }
                }),
                h(ui.Table, { caption: 'A table with no rows', captionShown: true, columns: columns, rows: [], fit: true, empty: 'No one has been added yet.' }),
                h(TabulatorGrid));
        }

        // The Tabulator grid is drawn inside an element that Preact leaves alone.
        function TabulatorGrid() {
            var holderRef = useRef(null);
            var stateState = useState('loading');
            var state = stateState[0];
            var setState = stateState[1];
            useEffect(function () {
                var grid = null;
                var isShown = true;
                TrackMaster.loadFile('tabulator.min.js').then(function (Tabulator) {
                    if (!isShown || !holderRef.current) { return; }
                    grid = new Tabulator(holderRef.current, {
                        data: PEOPLE.map(function (row) { return Object.assign({}, row); }),
                        layout: 'fitColumns',
                        columns: [
                            { title: 'Name', field: 'Name', headerSort: true },
                            { title: 'School', field: 'School' },
                            { title: 'Role', field: 'Role' },
                            { title: 'Students', field: 'Students', hozAlign: 'right' }
                        ]
                    });
                    setState('shown');
                }, function (error) {
                    if (isShown) { setState(error && error.userMessage ? error.userMessage : 'Tabulator did not load.'); }
                });
                return function () {
                    isShown = false;
                    if (grid) { grid.destroy(); }
                };
            }, []);
            return h('div', { class: 'tm-parts-grid' },
                h('h3', { id: 'tabulator-title' }, 'The same rows in Tabulator'),
                state === 'loading' ? h('p', { role: 'status' }, 'Tabulator is loading.') : null,
                state !== 'loading' && state !== 'shown' ? h(ui.Message, { kind: 'error' }, state) : null,
                h('div', { ref: holderRef, 'aria-labelledby': 'tabulator-title' }));
        }

        function FieldsPart() {
            var valuesState = useState({ name: '', email: 'alex@example.org', date: '2026-12-14', count: '3', type: 'Faculty', notes: '', active: true });
            var values = valuesState[0];
            var setValues = valuesState[1];
            function set(key) {
                return function (event) {
                    var value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
                    setValues(Object.assign({}, values, (function () { var change = {}; change[key] = value; return change; })()));
                };
            }
            return h(Section, { id: 'fields', title: 'Boxes of a form' },
                h('p', null, 'Each box has a label, and a hint or an error when it needs one. The first box shows an error until it has a value.'),
                h('form', { onSubmit: function (event) { event.preventDefault(); } },
                    h('div', { class: 'tm-field-row' },
                        h(ui.Field, { label: 'Full name', required: true, value: values.name, onInput: set('name'), error: values.name.trim() ? '' : 'Enter the person\'s full name.' }),
                        h(ui.Field, { label: 'Email address', type: 'email', value: values.email, onInput: set('email'), hint: 'The address the person uses most.' })),
                    h('div', { class: 'tm-field-row' },
                        h(ui.Field, { label: 'Join date', type: 'date', value: values.date, onInput: set('date') }),
                        h(ui.Field, { label: 'Number of students', type: 'number', value: values.count, onInput: set('count') })),
                    h(ui.Field, { label: 'Contact type', type: 'select', value: values.type, onChange: set('type'), options: [{ value: 'Faculty', label: 'Faculty' }, { value: 'Staff', label: 'Staff' }, { value: 'Student', label: 'Student' }] }),
                    h(ui.Field, { label: 'Notes', type: 'textarea', value: values.notes, onInput: set('notes'), rows: 3 }),
                    h(ui.Field, { label: 'Active', type: 'checkbox', value: values.active, onChange: set('active'), markOptional: false }),
                    h(ui.Field, { label: 'Row number', value: '214', readOnly: true, markOptional: false, hint: 'SharePoint gives this number.' }),
                    h(ui.Field, { label: 'Team', value: 'Outreach', disabled: true, markOptional: false })));
        }

        function MenuPart() {
            var chosenState = useState('');
            var chosen = chosenState[0];
            var setChosen = chosenState[1];
            return h(Section, { id: 'menu', title: 'Menu button' },
                h('p', null, 'The arrow keys move through the choices and skip the one that cannot be used, Escape closes the menu, and a click outside closes it.'),
                h(ui.Menu, {
                    label: 'Current team', icon: 'people', items: [
                        { label: 'Outreach', onSelect: function () { setChosen('Outreach'); } },
                        { label: 'Past team', disabled: true },
                        { label: 'Peer-to-Peer', onSelect: function () { setChosen('Peer-to-Peer'); } },
                        { label: 'Profile settings', icon: 'gear', href: screens.href('settings') }
                    ]
                }),
                chosen ? h('p', { role: 'status' }, 'You chose ' + chosen + '.') : null);
        }

        function TabsPart() {
            return h(Section, { id: 'tabs', title: 'Tabs' },
                h('p', null, 'The Left and Right arrow keys move between the tabs.'),
                h(ui.Tabs, {
                    label: 'Parts of Alex Example', tabs: [
                        { id: 'overview', label: 'Overview', content: h('p', null, 'Alex Example is a counselor at Example High School.') },
                        { id: 'history', label: 'History', count: 3, content: h('p', null, 'Three made-up interactions.') },
                        { id: 'files', label: 'Files', count: 0, content: h('p', null, 'No files yet.') }
                    ]
                }));
        }

        function ProgressPart() {
            var stepsState = useState(STEP_LABELS.map(function (label) { return { label: label, state: 'waiting' }; }));
            var steps = stepsState[0];
            var setSteps = stepsState[1];
            var runningState = useState(false);
            var running = runningState[0];
            var setRunning = runningState[1];
            var timerRef = useRef(null);
            useEffect(function () { return function () { clearTimeout(timerRef.current); }; }, []);

            // Runs the made-up job one step at a time. With failAt, that step fails and the rest wait.
            function run(failAt) {
                var fresh = STEP_LABELS.map(function (label) { return { label: label, state: 'waiting' }; });
                setSteps(fresh);
                setRunning(true);
                function advance(index) {
                    if (index >= fresh.length) { setRunning(false); return; }
                    fresh = fresh.map(function (step, i) {
                        if (i !== index) { return step; }
                        return { label: step.label, state: 'running' };
                    });
                    setSteps(fresh);
                    timerRef.current = setTimeout(function () {
                        var failed = index === failAt;
                        var skipped = index === 2 && failAt === -1;
                        fresh = fresh.map(function (step, i) {
                            if (i !== index) { return step; }
                            if (failed) { return { label: step.label, state: 'failed', detail: 'SharePoint did not accept the column (HTTP 400).' }; }
                            if (skipped) { return { label: step.label, state: 'skipped', detail: 'The column was already there.' }; }
                            return { label: step.label, state: 'done', detail: index === 3 ? '12 rows added' : '' };
                        });
                        setSteps(fresh);
                        if (failed) { setRunning(false); return; }
                        advance(index + 1);
                    }, STEP_MS);
                }
                advance(0);
            }

            return h(Section, { id: 'progress', title: 'Progress list' },
                h('p', null, 'The progress list of a long job. The line above the steps says where the job is, and a screen reader reads it when it changes.'),
                h('div', { class: 'tm-actions' },
                    h('button', { type: 'button', class: 'tm-btn tm-btn-primary', disabled: running, onClick: function () { run(-1); } }, 'Run the steps'),
                    h('button', { type: 'button', class: 'tm-btn', disabled: running, onClick: function () { run(3); } }, 'Run the steps with a failure')),
                h(ui.Progress, { label: 'List setup', steps: steps }));
        }

        function IconsPart() {
            return h(Section, { id: 'icons', title: 'Icons' },
                h('p', null, 'Every icon in the table of icons, with its name in Bootstrap Icons.'),
                h('ul', { class: 'tm-parts-icons' }, ui.iconNames().map(function (name) {
                    return h('li', { key: name }, ui.icon(name), h('span', null, name));
                })));
        }

        function PartsPage() {
            return h(Fragment, null,
                h(ui.Header, {
                    title: 'Parts', icon: 'grid-3x3', about: 'Each shared part of the app, with made-up data. This page is on the local test page only.',
                    numbers: [{ label: 'people', value: 1240 }, { label: 'added this month', value: 18 }, { label: 'with open to-dos', value: null }],
                    actions: h('button', { type: 'button', class: 'tm-btn tm-btn-primary' }, ui.icon('person-plus'), 'Add a person')
                }),
                h(HeaderPart), h(CardsPart), h(FiltersPart), h(Messages), h(DialogPart), h(SidePanelPart), h(TablePart), h(FieldsPart), h(MenuPart), h(TabsPart), h(ProgressPart), h(IconsPart));
        }

        screens.add({ address: PARTS_ADDRESS, title: 'Parts', place: 'none', view: PartsPage });
        if (window.location.hash.indexOf(screens.prefix) !== 0) { screens.open(PARTS_ADDRESS); }
    });
})();
