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
