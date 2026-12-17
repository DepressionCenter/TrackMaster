<!--
This file is part of TrackMaster
skills/sharepoint-development/references/internal-app-patterns.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-15
Last Modified: 2026-12-17
Summary: The look of an internal app that people work in every day: two themes, eight color palettes with measured contrast, dark mode, each person's own choice, and the parts of a screen.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: internal app patterns

This page is part of the [SharePoint development skill](../SKILL.md). Read it
before you write the styles, colors, and screens of an internal app: a tool that an
organization's own people work in every day, with lists, records, and forms. The
main page explains the labels (Constraint, Default, Observation, Not tested). WCAG
means the Web Content Accessibility Guidelines.

These patterns are optional, and the person who uses this skill can change them. The
accessibility rules in [AGENTS.md](../../../AGENTS.md) and the
[accessibility skill](../../accessibility/SKILL.md) apply in every case.

### Purpose and scope

The skill has three kinds of patterns. Pick one by what you build.

| What you build | Patterns | Top of the page |
|---|---|---|
| A home page or an overview page of an internal site, which people open now and then | [U-M Automators Anonymous UI patterns](internal-site-patterns.md) | A dark blue band |
| A tool that the organization's own people work in every day | This page | A plain or lightly tinted header |
| A public website | [Depression Center external website UI patterns](external-site-patterns.md) | A large dark first section |

- **Default.** An internal app has no dark band. The band is the first thing a person
  sees on every screen, and people come for the list or the record below it.
- **Default.** The code on this page adds to the code of the
  [internal site patterns](internal-site-patterns.md). Copy that code first, then
  this code. The rules of that page for one element, building elements, dialogs,
  loading, and words apply here too. Its band and its `data-look` attribute do not.
- **Default.** An app that fills the window also follows
  [Full-screen apps](full-screen-apps.md).
- **Not tested.** The code samples on a SharePoint page, and in Firefox and Safari.

### Themes and palettes

A theme decides the shapes, and a palette decides the colors. Any palette works
with any theme.

| Theme | Page | Header of a screen | Corners | First palette |
|---|---|---|---|---|
| Calm | Plain | Plain, with a thin line under it | 4 pixels on everything | Navy |
| Layered | Tinted, with cards on it | A tinted strip with an icon tile | 8 pixels on cards, and rounded filter buttons | Sky |

- **Default.** Ask the person who uses this skill which theme and which palette the
  app gets, and whether each person who opens the app can change them. Without an
  answer, use Calm with the Navy palette.
- **Default.** Write text sizes in `rem`, so the app follows the text size that a
  person set in the browser.
- **Default.** When each person can choose a text size, multiply every text size in
  the style sheet by one CSS variable, such as
  `font-size: calc(0.875rem * var(--app-type))`. Leave space, pictures, and widths as
  they are, and give boxes a minimum height, so they grow with their text. Multiply
  only the maximum width of a line of text, so a line keeps about 80 letters.
- **Default.** Start with body text of 18 pixels. Offer at most three smaller and
  three larger sizes. Keep the smallest text at 12 pixels or more.
- **Default.** Use an `<input type="range">` with `aria-valuetext` for the name of the
  size, and show that name as text. Put a button at each end, because some people
  cannot drag. At an end, give its button `aria-disabled="true"` and not `disabled`,
  so it keeps the keyboard focus. Give the slider a width that does not depend on the
  text size, and scroll by the height that the text above it gained or lost, so that
  the controls stay under the pointer.

```js
// The first theme is the default. palette is the one that a theme starts with.
var THEMES = [
    { id: 'calm', name: 'Calm', about: 'A plain page with thin lines', palette: 'navy' },
    { id: 'layered', name: 'Layered', about: 'A tinted heading with an icon, and cards on a tinted page', palette: 'sky' }
];
// The colors of an error, of something done, and of a warning, each with its own background.
var LIGHT_MESSAGES = { red: '#a4262c', 'red-bg': '#fdf3f3', green: '#1b6e3c', 'green-bg': '#f1f8f3',
    warn: '#7a4b00', 'warn-bg': '#fff8e0' };
// whenDark is the palette that takes its place in dark mode. A dark palette has none.
//   ink    headings, icons, buttons     text         body text              muted     secondary text
//   link   links, the focus outline     solid        a filled button        on-solid  text on solid
//   mark   the bright color, not text   solid-hover  under the pointer      on-mark   text on mark
//   paper  boxes to read or type in     tint         the page behind paper  side      a menu at the side
//   soft   Layered's header, badges     rule         lines between parts    field     the edge of a control
//   shade  the layer behind a dialog    shadow       around a dialog
var PALETTES = [
    { id: 'navy', name: 'Navy', about: 'Dark blue and gold', whenDark: 'night', messages: LIGHT_MESSAGES, colors: {
        ink: '#00274c', text: '#173149', muted: '#526476', link: '#174992', solid: '#00274c', 'on-solid': '#ffffff',
        'solid-hover': '#0d3d6e', mark: '#ffcb05', 'on-mark': '#00274c', paper: '#ffffff', tint: '#f7f9fb', side: '#f3f6fa',
        soft: '#e9eff6', rule: '#c9d3dc', field: '#6b7c8c', shade: 'rgba(0,24,48,.5)', shadow: 'rgba(0,24,48,.22)' } },
    { id: 'sky', name: 'Sky', about: 'Bright blue and gold', whenDark: 'night', messages: LIGHT_MESSAGES, colors: {
        ink: '#00274c', text: '#1b3348', muted: '#4b6075', link: '#0b57a4', solid: '#0b4f8f', 'on-solid': '#ffffff',
        'solid-hover': '#083b6b', mark: '#ffcb05', 'on-mark': '#00274c', paper: '#ffffff', tint: '#f6f8fa', side: '#ffffff',
        soft: '#e3ecf6', rule: '#c8d5e2', field: '#64788c', shade: 'rgba(0,24,48,.5)', shadow: 'rgba(0,24,48,.22)' } },
    { id: 'forest', name: 'Forest', about: 'Green and gold', whenDark: 'night', messages: LIGHT_MESSAGES, colors: {
        ink: '#12382b', text: '#1f3a30', muted: '#4c6358', link: '#14614a', solid: '#1d5a43', 'on-solid': '#ffffff',
        'solid-hover': '#143f2f', mark: '#f2c14e', 'on-mark': '#12382b', paper: '#ffffff', tint: '#f6f9f7', side: '#f1f6f3',
        soft: '#e2eee7', rule: '#c6d5cc', field: '#647a6e', shade: 'rgba(9,28,21,.5)', shadow: 'rgba(9,28,21,.22)' } },
    { id: 'plum', name: 'Plum', about: 'Purple and gold', whenDark: 'night', messages: LIGHT_MESSAGES, colors: {
        ink: '#3d1a47', text: '#3a2942', muted: '#675570', link: '#6b2c83', solid: '#5b2a6e', 'on-solid': '#ffffff',
        'solid-hover': '#431d52', mark: '#f0c24b', 'on-mark': '#3d1a47', paper: '#ffffff', tint: '#faf7fb', side: '#f7f2f8',
        soft: '#efe5f2', rule: '#d7c9dc', field: '#7a6883', shade: 'rgba(30,13,35,.5)', shadow: 'rgba(30,13,35,.22)' } },
    { id: 'slate', name: 'Slate', about: 'Gray and gold', whenDark: 'night', messages: LIGHT_MESSAGES, colors: {
        ink: '#1f2933', text: '#2b3640', muted: '#54606b', link: '#2c5278', solid: '#36454f', 'on-solid': '#ffffff',
        'solid-hover': '#232e36', mark: '#ffcf5c', 'on-mark': '#1f2933', paper: '#ffffff', tint: '#f7f8f9', side: '#f1f3f5',
        soft: '#e6e9ed', rule: '#cbd1d7', field: '#6a7580', shade: 'rgba(15,20,25,.5)', shadow: 'rgba(15,20,25,.22)' } },
    { id: 'night', name: 'Night', about: 'Light text on dark blue', whenDark: null, messages: {
        red: '#ffa3a3', 'red-bg': '#3a1a1e', green: '#92dcaa', 'green-bg': '#14301f', warn: '#ffd27a', 'warn-bg': '#3a2c0c'
    }, colors: {
        ink: '#f3f7fb', text: '#dde6ee', muted: '#a9b9c9', link: '#9cc7ff', solid: '#9cc7ff', 'on-solid': '#0a1522',
        'solid-hover': '#c4deff', mark: '#ffcb05', 'on-mark': '#0a1522', paper: '#112033', tint: '#0a1522', side: '#0d1a2a',
        soft: '#1d3450', rule: '#34495f', field: '#8296aa', shade: 'rgba(0,0,0,.65)', shadow: 'rgba(0,0,0,.5)' } },
    { id: 'high-contrast-light', name: 'High contrast light', about: 'Black on white with strong lines',
        whenDark: 'high-contrast-dark', messages: {
        red: '#8a0000', 'red-bg': '#ffffff', green: '#004d1a', 'green-bg': '#ffffff', warn: '#5c3a00', 'warn-bg': '#ffffff'
    }, colors: {
        ink: '#000000', text: '#000000', muted: '#262626', link: '#0000b8', solid: '#000000', 'on-solid': '#ffffff',
        'solid-hover': '#3b3b3b', mark: '#ffdd00', 'on-mark': '#000000', paper: '#ffffff', tint: '#ffffff', side: '#ffffff',
        soft: '#ededed', rule: '#000000', field: '#000000', shade: 'rgba(0,0,0,.65)', shadow: 'rgba(0,0,0,.5)' } },
    { id: 'high-contrast-dark', name: 'High contrast dark', about: 'White and yellow on black', whenDark: null, messages: {
        red: '#ffb0b0', 'red-bg': '#000000', green: '#8dff9f', 'green-bg': '#000000', warn: '#ffe066', 'warn-bg': '#000000'
    }, colors: {
        ink: '#ffffff', text: '#ffffff', muted: '#e6e6e6', link: '#8fd3ff', solid: '#ffff00', 'on-solid': '#000000',
        'solid-hover': '#ffffff', mark: '#ffff00', 'on-mark': '#000000', paper: '#000000', tint: '#000000', side: '#000000',
        soft: '#262626', rule: '#ffffff', field: '#ffffff', shade: 'rgba(0,0,0,.75)', shadow: 'rgba(255,255,255,.35)' } }
];
```

### Contrast of each palette

Each number is the lowest contrast ratio of that color over every background it can
be on: `paper`, `tint`, `side`, and `soft`. Text on a filled button is measured on
`solid` and `solid-hover`. The numbers are rounded down to two decimals.

| Palette | Text | Secondary text | Links and focus outline | Text on a filled button | Text on the mark color | Edge of a control |
|---|---|---|---|---|---|---|
| Navy | 11.54 | 5.26 | 7.54 | 10.99 | 9.89 | 3.71 |
| Sky | 10.90 | 5.44 | 6.03 | 8.30 | 9.89 | 3.81 |
| Forest | 10.32 | 5.44 | 6.20 | 8.09 | 7.69 | 3.87 |
| Plum | 10.89 | 5.51 | 7.41 | 10.49 | 8.71 | 4.14 |
| Slate | 10.11 | 5.28 | 6.66 | 9.90 | 10.06 | 3.85 |
| Night | 10.02 | 6.30 | 7.24 | 10.51 | 12.06 | 4.15 |
| High contrast light | 17.93 | 12.92 | 10.60 | 11.20 | 15.59 | 17.93 |
| High contrast dark | 15.13 | 12.12 | 9.31 | 19.55 | 19.55 | 15.13 |

- **Constraint (WCAG 2.2, level AA).** In a new or changed palette, text needs 4.5
  to 1. The edge of a control and the focus outline need 3 to 1. Measure each one
  on every background, not only on white.
- **Default.** Text in a high contrast palette has 7 to 1 or more.
- **Default.** On a site outside U-M, make a palette from the organization's own
  colors, start the first theme with it, and measure again.
- **Default.** Never use `mark` for text, because it has less than 2 to 1 on white.

### The style sheet

This code adds the app's rules to the `CSS` of the internal site patterns, and
`addStyles` puts both on the page. The first lines give the color names of that page,
such as `--brand`, the colors of the palette, so its dialog, filter bar, and box for
a failed read work in every palette. The rules are nested, which means that they are
inside the rule for the app's element and apply only there. Every current browser
supports this.

```js
// Returns the row of a table with an id, or null.
function rowOf(table, id) {
    return table.filter(function (row) { return row.id === id; })[0] || null;
}

// Returns the CSS variables of a palette. color-scheme gives the browser's own controls matching colors.
function paletteCss(palette) {
    var colors = Object.assign({}, palette.colors, palette.messages);
    return 'color-scheme:' + (palette.whenDark ? 'light' : 'dark') + ';' +
        Object.keys(colors).map(function (name) { return '--app-' + name + ':' + colors[name] + ';'; }).join('');
}

// Returns the app's rules, nested inside the rule for the app's element. & is that element.
function appCss() {
    var darkPalettes = PALETTES.filter(function (palette) { return !palette.whenDark; });
    return R + '{' + [
        '--brand:var(--app-ink);--brand-hover:var(--app-solid-hover);--accent:var(--app-mark);--surface:var(--app-paper);',
        '--panel:var(--app-soft);--tile:var(--app-paper);--line:var(--app-rule);--edge:var(--app-field);',
        '--ink:var(--app-text);--ink-soft:var(--app-muted);--app-card-radius:4px;--app-filter-radius:4px;',
        // Body text of 18 pixels. A choice of text size gives --app-type another number.
        '--app-type:1.125;position:relative;font-size:1rem;'
    ].concat(PALETTES.map(function (palette) {
        // The app's element has the palette that shows, and each sample in the settings has its own.
        var name = '[data-palette="' + palette.id + '"]';
        return '&' + name + ',' + name + '{' + paletteCss(palette) + '}';
    }), [
        '&[data-palette][data-theme="layered"]{--app-card-radius:8px;--app-filter-radius:999px;background:var(--app-tint);' +
            '.app-head{background:var(--app-soft);} .app-head-icon{display:inline-flex;}}',
        'h1,h2,p{margin:0;overflow-wrap:anywhere;} h1,h2{line-height:1.3;font-weight:600;color:var(--app-ink);}',
        'h1{font-size:1.75rem;} h2{font-size:1.0625rem;} a{color:var(--app-link);}',
        // The internal site patterns give these three sizes in pixels.
        '.app-dialog-head h2{font-size:1.375rem;} .app-count{font-size:.8125rem;} .app-tile h2{font-size:1rem;}',
        '&[data-palette] :focus-visible{outline:3px solid var(--app-link);outline-offset:2px;}',
        // The skip button moves the focus to the screen, which is not a control, so it has no outline.
        '&[data-palette] .app-screen:focus-visible{outline:none;}',
        '.app-body{padding:1.25rem 1.5rem 3rem;} .app-body > * + *{margin-top:1.25rem;}',
        '.app-hint{display:block;font-size:.875rem;color:var(--app-muted);}',
        '.app-icon{flex:none;width:1em;height:1em;fill:currentColor;}',
        // The header of a screen. A number is above its words for the eye, and a screen reader reads the words first.
        '.app-head{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1rem;padding:1.25rem 1.5rem;' +
            'background:var(--app-paper);border-bottom:1px solid var(--app-rule);}',
        '.app-head-icon{display:none;flex:none;align-items:center;justify-content:center;width:3rem;height:3rem;' +
            'background:var(--app-solid);color:var(--app-on-solid);border-radius:var(--app-card-radius);font-size:1.5rem;}',
        '.app-head-text,.app-choice-text{flex:1 1 12rem;min-width:0;} .app-head-text p{color:var(--app-muted);}',
        '.app-numbers{display:flex;flex-wrap:wrap;gap:.5rem 1.75rem;margin:0;}',
        '.app-numbers > div{display:flex;flex-direction:column-reverse;}',
        '.app-numbers dd{margin:0;font-size:1.5rem;line-height:1.2;font-weight:600;color:var(--app-ink);}',
        // The tiles of a menu of screens, the cards, and the choices in the settings.
        '.app-menu{margin:0;padding:0;list-style:none;} .app-menu .app-icon{font-size:1.25rem;color:var(--app-ink);}',
        '.app-menu a,.app-choice,.app-card{min-width:0;padding:.75rem 1rem;background:var(--app-paper);' +
            'border:1px solid var(--app-rule);border-radius:var(--app-card-radius);}',
        '.app-menu a,.app-choice{display:flex;align-items:center;gap:.75rem;height:100%;min-height:4.25rem;' +
            'text-decoration:none;}',
        '.app-menu a:hover{background:var(--app-soft);border-color:var(--app-field);}',
        '.app-menu strong,.app-choice strong{display:block;font-weight:600;color:var(--app-ink);}',
        '.app-choices{min-width:0;margin-inline:0;padding:0;border:0;} .app-choices legend{padding:0 0 .5rem;}',
        '.app-choice:has(input:checked){border-color:var(--app-solid);box-shadow:inset 0 0 0 1px var(--app-solid);}',
        '.app-choice input,.app-check input{flex:none;width:1.5rem;height:1.5rem;margin:0;accent-color:var(--app-solid);}',
        '.app-check{display:flex;align-items:center;gap:.5rem;min-height:2.5rem;font-weight:600;color:var(--app-ink);}',
        '.app-swatch{flex:none;width:4.5rem;height:2rem;border:1px solid var(--app-field);border-radius:4px;' +
            'background:linear-gradient(to right,var(--app-solid) 33%,var(--app-soft) 33% 67%,var(--app-mark) 67%);}',
        '.app-badge{display:inline-block;padding:.0625rem .5rem;border-radius:4px;font-size:.8125rem;font-weight:600;' +
            'background:var(--app-soft);color:var(--app-ink);}',
        '.app-badge.is-strong{background:var(--app-mark);color:var(--app-on-mark);}',
        // A button with aria-pressed is a filter button.
        '.app-button{min-height:2.5rem;font-weight:600;}',
        '.app-button[aria-pressed]{border-color:var(--app-field);border-radius:var(--app-filter-radius);}',
        '.app-button:is(.is-primary,[aria-pressed="true"]){background:var(--app-solid);border-color:var(--app-solid);' +
            'color:var(--app-on-solid);}',
        '.app-button:is(.is-primary,[aria-pressed="true"]):hover{background:var(--app-solid-hover);' +
            'border-color:var(--app-solid-hover);}',
        // A message about something done, a warning, or a read that failed.
        '.app-state:is(.is-done,.is-warning,.is-error){padding:12px 16px;border-left:3px solid;}',
        '.app-state.is-done{background:var(--app-green-bg);color:var(--app-green);}',
        '.app-state.is-warning{background:var(--app-warn-bg);color:var(--app-warn);}',
        '.app-state.is-error{background:var(--app-red-bg);color:var(--app-red);}',
        '.app-backdrop{background:var(--app-shade);}',
        '.app-dialog{border:1px solid var(--app-field);border-radius:var(--app-card-radius);' +
            'box-shadow:0 16px 48px var(--app-shadow);}',
        // The skip button stays in its place, cut down to nothing until the keyboard reaches it.
        '.app-skip{position:absolute;left:.5rem;top:.5rem;z-index:60;padding:.5rem .875rem;font:inherit;border:0;' +
            'border-radius:4px;background:var(--app-solid);color:var(--app-on-solid);cursor:pointer;}',
        '.app-skip:not(:focus){width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);}',
        '@media (max-width:640px){.app-head,.app-body{padding-left:1rem;padding-right:1rem;}}',
        // Forced colors remove backgrounds and shadows, so a chosen state gets the system's own colors.
        '@media (forced-colors:active){.app-button[aria-pressed="true"],.app-button[aria-pressed="true"]:hover{' +
            'forced-color-adjust:none;background:Highlight;color:HighlightText;border-color:Highlight;}' +
            '&[data-palette] .app-button[aria-pressed="true"]:focus-visible{outline-color:CanvasText;}' +
            '.app-choice:has(input:checked){border:3px solid Highlight;}.app-badge,.app-skip{border:1px solid CanvasText;}' +
            '.app-swatch{forced-color-adjust:none;}}',
        // A browser prints no backgrounds unless a person asks for them, so light text would be on white paper.
        '@media print{.app-button,.app-badge,.app-head-icon,.app-swatch{print-color-adjust:exact;}' +
            darkPalettes.map(function (palette) { return '&[data-palette="' + palette.id + '"]'; }).join(',') +
            '{' + paletteCss(rowOf(PALETTES, 'high-contrast-light')) + '}}'
    // Every text size is multiplied by --app-type.
    ]).join('\n').replace(/font-size:([\d.]+rem)/g, 'font-size:calc($1*var(--app-type))') + '}';
}

CSS = CSS + '\n' + appCss();
```

### Dark mode

- **Default.** The app follows the light or dark mode of the person's computer, which
  the browser reports as `prefers-color-scheme`. It also changes while it is open.
- **Default.** Each light palette names its dark one in `whenDark`. A person who
  chose a dark palette keeps it in both modes, and anyone can turn this off.

```js
// Returns the look for a choice. palette is the chosen one, and shown is the one that shows now.
function lookOf(choice, computerIsDark) {
    var theme = rowOf(THEMES, choice.theme) || THEMES[0];
    var palette = rowOf(PALETTES, choice.palette) || rowOf(PALETTES, theme.palette);
    var usesDark = choice.followsComputer && computerIsDark && palette.whenDark;
    return { theme: theme.id, palette: palette.id, shown: usesDark ? palette.whenDark : palette.id,
        followsComputer: choice.followsComputer };
}

// Gives the app's element its look now and after each change. choice has theme and palette, each an id or null, and
// followsComputer. The object it returns has the look that shows, in now, and choose, which changes one part of the
// choice. A screen can put a function in changed, and it runs after each change.
function startLook(root, choice) {
    var computer = window.matchMedia('(prefers-color-scheme: dark)');
    var look = { now: null, changed: null, choose: choose };
    function show() {
        look.now = lookOf(choice, computer.matches);
        root.setAttribute('data-theme', look.now.theme);
        root.setAttribute('data-palette', look.now.shown);
        if (look.changed) { look.changed(look.now); }
    }
    // Returns false when the browser did not keep the choice.
    function choose(name, value) {
        choice[name] = value;
        show();
        return keepChoice(choice);
    }
    computer.addEventListener('change', show);
    show();
    return look;
}
```

### Each person's own choice

- **Default.** A settings screen has the themes and the palettes as radio buttons,
  each group in a `<fieldset>` with a `<legend>`. A choice changes the app at once.
- **Default.** Keep the choice in `localStorage`, inside `try` and `catch`, under a
  name that starts with the app's name. Use a kept value only when it is in the
  tables, because every app on the same SharePoint host can write there.
- **Default.** Call `startLook(root, readChoice())` before the first screen shows, so
  the colors do not change in front of the person.
- **Default.** An app for one team can have one look, without the settings. Start it
  with `startLook(root, { theme: 'calm', palette: 'navy', followsComputer: true })`.

```js
var LOOK_NAME = 'example-app:look';

// Returns the kept choice. A part that is missing or is not in the tables is null.
function readChoice() {
    var kept = null;
    try { kept = JSON.parse(window.localStorage.getItem(LOOK_NAME)); } catch (notReadable) { kept = null; }
    kept = kept && typeof kept === 'object' ? kept : {};
    return {
        theme: rowOf(THEMES, kept.theme) ? kept.theme : null,
        palette: rowOf(PALETTES, kept.palette) ? kept.palette : null,
        followsComputer: kept.followsComputer !== false
    };
}

// Keeps the choice in this browser. Returns false when the browser refuses, as a private window can.
function keepChoice(choice) {
    try { window.localStorage.setItem(LOOK_NAME, JSON.stringify(choice)); return true; } catch (refused) { return false; }
}

// Builds the choices of the settings screen. look is what startLook returned.
function lookSettings(look) {
    var radios = [];
    var hintId = ROOT_ID + '-dark-hint';
    var follows = el('input', { type: 'checkbox', 'aria-describedby': hintId });
    var note = el('p', { 'class': 'app-hint', role: 'status' });

    function choose(name, value) {
        if (look.choose(name, value)) { return; }
        note.textContent = 'This browser did not keep your choice, so it lasts until you reload this page. ' +
            'To keep it, open this page in a window that is not private, then choose again.';
    }
    function group(title, name, table) {
        return el('fieldset', { 'class': 'app-choices' }, [
            el('legend', {}, [el('h2', { text: title })]),
            el('div', { 'class': 'app-grid' }, table.map(function (row) {
                var radio = el('input', { type: 'radio', name: ROOT_ID + '-' + name, value: row.id });
                radio.addEventListener('change', function () { choose(name, row.id); });
                radios.push({ part: name, input: radio });
                return el('label', { 'class': 'app-choice' }, [
                    radio,
                    el('span', { 'class': 'app-choice-text' }, [
                        el('strong', { text: row.name }), el('span', { 'class': 'app-hint', text: row.about })
                    ]),
                    name === 'palette' && el('span', { 'class': 'app-swatch', 'aria-hidden': 'true', 'data-palette': row.id })
                ]);
            }))
        ]);
    }

    // Until a person chooses a palette, a new theme brings its own, so each change sets every radio button again.
    look.changed = function (now) {
        radios.forEach(function (radio) { radio.input.checked = radio.input.value === now[radio.part]; });
        follows.checked = now.followsComputer;
        note.textContent = now.shown === now.palette ? '' : 'Your computer is in dark mode now, so the app shows ' +
            rowOf(PALETTES, now.shown).name + ' instead of ' + rowOf(PALETTES, now.palette).name + '.';
    };
    follows.addEventListener('change', function () { choose('followsComputer', follows.checked); });
    var settings = el('div', { 'class': 'app-body' }, [
        group('Theme', 'theme', THEMES), group('Colors', 'palette', PALETTES),
        el('label', { 'class': 'app-check' }, [follows, 'Use dark colors when this computer does']),
        el('p', { 'class': 'app-hint', id: hintId, text: 'In dark mode, the app shows Night or High contrast dark.' }),
        note
    ]);
    look.changed(look.now);
    return settings;
}
```

### The parts of a screen

- **Default.** Every screen starts with the same header: the name of the screen as
  its only `<h1>`, one sentence about it, and its main button. An overview screen or
  a list screen can also have at most four key numbers. A record or a form has none.
- **Default.** A menu of screens is a list of tiles. Each tile is one link with an
  icon, the name of the screen, and a few words. For an item with its own buttons,
  use the [tiles of the internal site patterns](internal-site-patterns.md#tiles).
- **Default.** A card is a `<section class="app-card">` with an `<h2>` that names it
  through `aria-labelledby`. It holds one group of things, such as a short list. Put
  several cards in an `app-grid`, and never a card inside a card.
- **Default.** A badge is a `<span class="app-badge">` with one or two words, such as
  "Due today". At most one badge on a row also has `is-strong`, the mark color.
- **Default.** A filter with few values is a row of `toggle` buttons. The element
  around them has the class `app-filters`, `role="group"`, and an `aria-label`.
- **Default.** The count line under the filters uses `countText`, as under
  [Filters, search, and the count](internal-site-patterns.md#filters-search-and-the-count).
- **Default.** A message about something done or a warning has the class `app-state`
  with `is-done` or `is-warning`. Its text says what happened.

```js
// Makes an icon from the path of a drawing that is 16 by 16. Screen readers skip it, so text next to it says the same.
function icon(path) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'app-icon');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.appendChild(document.createElementNS(svg.namespaceURI, 'path')).setAttribute('d', path);
    return svg;
}

// Makes the header of a screen. parts has title, and it can have about, iconPath, numbers, and action, which is a
// button. Each number has a label and a value. A value that is not known yet is null, and shows as a dash.
function screenHeader(parts) {
    var numbers = (parts.numbers || []).map(function (number) {
        var isKnown = number.value !== null && number.value !== undefined;
        return el('div', {}, [
            el('dt', { 'class': 'app-hint', text: number.label }),
            el('dd', {}, isKnown ? [number.value.toLocaleString('en-US')] : [
                el('span', { 'aria-hidden': 'true', text: '\u2013' }),
                el('span', { 'class': 'app-sr-only', text: 'Not known yet' })
            ])
        ]);
    });
    return el('div', { 'class': 'app-head' }, [
        parts.iconPath ? el('span', { 'class': 'app-head-icon' }, [icon(parts.iconPath)]) : null,
        el('div', { 'class': 'app-head-text' }, [
            el('h1', { text: parts.title }), parts.about ? el('p', { text: parts.about }) : null
        ]),
        numbers.length > 0 ? el('dl', { 'class': 'app-numbers' }, numbers) : null,
        parts.action
    ]);
}

// Makes the tiles of a menu. Each screen has title, about, iconPath, and address, such as '#studies', which is
// written in the app's own code. An address from a list goes through httpsAddress first.
function menuTiles(screens) {
    return el('ul', { 'class': 'app-grid app-menu' }, screens.map(function (screen) {
        return el('li', {}, [el('a', { href: screen.address }, [icon(screen.iconPath), el('span', {}, [
            el('strong', { text: screen.title }), el('span', { 'class': 'app-hint', text: screen.about })
        ])])]);
    }));
}

// Makes the skip button, the first thing in an app with a menu. screen has the class app-screen and tabindex="-1".
function skipButton(screen) {
    return button('Skip to the screen', 'app-skip', function () { screen.focus(); });
}
```

### Focus, chosen states, and special modes

- **Constraint (WCAG 2.2, level AA).** The focus outline needs 3 to 1 against what is
  behind it. A blue outline on a dark blue band can have 1.7 to 1, and no automated
  scan reports it. Measure a new background before you put a control on it.
- **Default.** Hide a skip button in its own place, as `app-skip` does. Never move it
  outside the app's element, such as with `top:-60px`, because it then covers what
  SharePoint shows there.
- **Default.** Never show a chosen state by color alone. A chosen theme has a mark in
  its radio button and a thicker edge. A chosen filter button is filled. The open
  screen in a menu has bold text, a bar, and `aria-current="page"`.
- **Default.** In forced colors, the browser replaces the app's colors with the ones
  a person set on the computer, and removes shadows. A state that only a background
  shows needs its own rule there, also for `:hover`.
- **Default.** For a person who asked for less motion, transitions are off, as in
  [Keyboard, focus, and motion](internal-site-patterns.md#keyboard-focus-and-motion).
- **Constraint (WCAG 2.2, level AA).** The app works in a window 320 CSS pixels wide
  with no sideways scrolling. A wide table scrolls inside its own box.
- **Default.** A browser leaves backgrounds out when it prints. A dark palette prints
  as High contrast light, and filled buttons and badges keep their color.

### Testing the themes and palettes

- **Default.** Run an accessibility scan, and measure the contrast from the styles
  that the browser computed, in all 16 combinations of a theme and a palette.
  Include a chosen filter button, a control under the pointer, and an open dialog.
- **Default.** Repeat with the computer in light and in dark mode, in forced colors,
  in print view, and in a window 320 CSS pixels wide.
- **Default.** Then use each screen with the keyboard only, at 200% zoom, and with a
  screen reader. A scan does not find every problem.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [U-M Automators Anonymous UI patterns](internal-site-patterns.md)
- [Full-screen apps](full-screen-apps.md)
- [Depression Center external website UI patterns](external-site-patterns.md)
- [Accessibility skill](../../accessibility/SKILL.md)
- [Relative luminance, the formula behind every contrast ratio](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance)
- [prefers-color-scheme](https://developer.mozilla.org/docs/Web/CSS/@media/prefers-color-scheme)
- [CSS nesting](https://developer.mozilla.org/docs/Web/CSS/CSS_nesting)
- [forced-colors](https://developer.mozilla.org/docs/Web/CSS/@media/forced-colors)
