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
