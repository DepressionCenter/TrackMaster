<!--
This file is part of TrackMaster
skills/sharepoint-development/references/internal-site-patterns.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-12
Last Modified: 2026-12-17
Summary: The U-M Automators Anonymous UI patterns for home pages and overview pages of internal SharePoint Online sites: styles, colors, elements, filters, tiles, dialogs, states, and words.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: U-M Automators Anonymous UI patterns

This page is part of the [SharePoint development skill](../SKILL.md). It has the
U-M Automators Anonymous UI patterns for internal sites. U-M is the University of
Michigan, and UI means user interface: the part of a page that a person sees and
uses. Read this page before you write the styles, colors, and words of a home page
or an overview page of an internal SharePoint site. The labels (Constraint, Default,
Observation, Not tested) are explained on the main page.

These patterns are optional. The person who uses this skill decides whether to
follow them, change them, or ignore them. The project's accessibility rules, in
[AGENTS.md](../../../AGENTS.md) and the
[accessibility skill](../../accessibility/SKILL.md), apply in every case.

### Purpose and scope

An internal site is one that only the organization's own people use. These patterns
are for its home page and its overview pages, which people open now and then, such as
a page where members open their forms, or an overview of a group's work. On this page,
"the app" is the script in the Modern Script Editor web part that draws such a page.
The patterns come from apps of that kind on internal U-M sites, and "Automators
Anonymous" in a label means those apps.

For a tool that people work in every day, with lists, records, and forms, use the
[internal app patterns](internal-app-patterns.md), which have no dark band. For an app
that fills the window, also read [Full-screen apps](full-screen-apps.md). For a site
that the public reads, use the
[Depression Center external website UI patterns](external-site-patterns.md).

The code samples build on each other, so copy them together. They use the names
`example-app` and `app-`. Replace both with the app's own name.

- **Not tested.** Whether the code samples on this page work on a SharePoint page.
  Try them on a test site with `?csp=enforce` before you depend on them.

### One element and one style sheet

- **Default (Automators Anonymous).** The app shows everything inside one element
  that has an ID. Every CSS rule starts with that ID. SharePoint's styles then do
  not change the app, and the app does not change SharePoint.
- **Default (Automators Anonymous).** Every class name starts with a short name of
  the app, such as `app-`.
- **Default (Automators Anonymous).** The styles are text in the script file. The
  script adds them once, as one `<style>` element with its own ID. No second file
  has to load, and nothing is typed into the web part.
- **Observation (Automators Anonymous).** A `<style>` element that the script adds
  works on a modern page. So does a style that code sets with `element.style`.
- **Default (Automators Anonymous).** Use the fonts that are already on the
  person's computer: Segoe UI for text, Georgia for a large headline, and Consolas
  for numbers. Load no font file.
- **Default (Automators Anonymous).** Add `[hidden]{display:none !important;}` for
  the app. Without it, a rule such as `display:flex` shows an element that has the
  `hidden` attribute.

```js
// ### Configuration ###
var ROOT_ID = 'example-app';
var STYLE_ID = 'example-app-styles';
var R = '#' + ROOT_ID;

// The colors of the light look, the main look for internal sites.
var LIGHT_COLORS = '--brand:#00274C;--brand-hover:#2D5C87;--accent:#FFCB05;--surface:#FFFFFF;--panel:#F3F2F1;' +
    '--tile:#FFFFFF;--line:#E1DFDD;--edge:#8A8886;--ink:#323130;--ink-soft:#605E5C;';
// The colors of the optional dark look.
var DARK_COLORS = '--brand:#FFCB05;--brand-hover:#FFE07A;--accent:#FFCB05;--surface:#001830;--panel:#0A1E35;' +
    '--tile:#0A1E35;--line:#2A4462;--edge:#8BA3BC;--ink:#F0F4F8;--ink-soft:#8BA3BC;';

var CSS = [
    // The colors and fonts, one time, on the app's own element.
    R + '{' + LIGHT_COLORS +
        '--sans:"Segoe UI",Arial,sans-serif;--serif:Georgia,serif;--mono:Consolas,monospace;' +
        'font-family:var(--sans);font-size:15px;line-height:1.5;color:var(--ink);background:var(--surface);}',
    R + '[data-look="dark"]{' + DARK_COLORS + '}',
    R + ' *{box-sizing:border-box;}',
    R + ' [hidden]{display:none !important;}',
    R + ' a{color:var(--brand);}',
    R + ' a:focus-visible,' + R + ' button:focus-visible,' + R + ' input:focus-visible,' +
        R + ' select:focus-visible,' + R + ' textarea:focus-visible{outline:2px solid var(--brand);outline-offset:2px;}',
    // Text for a screen reader only.
    R + ' .app-sr-only{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;' +
        'clip:rect(0 0 0 0);white-space:nowrap;border:0;}',
    // Buttons. A filter button is filled while it is on.
    R + ' .app-button{font:inherit;min-height:32px;padding:6px 14px;border:1px solid var(--brand);border-radius:4px;' +
        'background:var(--surface);color:var(--brand);cursor:pointer;transition:background .15s ease;}',
    R + ' .app-button:hover{background:var(--panel);}',
    R + ' .app-button.is-primary,' + R + ' .app-button[aria-pressed="true"]{background:var(--brand);color:var(--surface);}',
    R + ' .app-button.is-primary:hover{background:var(--brand-hover);border-color:var(--brand-hover);}',
    // The filter bar and the count under it.
    R + ' .app-filters{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;padding:16px 0 6px;}',
    R + ' .app-filters input,' + R + ' .app-filters select{font:inherit;min-height:32px;padding:6px 10px;' +
        'border:1px solid var(--edge);border-radius:4px;background:var(--surface);color:var(--ink);}',
    R + ' .app-count{font-size:13px;color:var(--ink-soft);margin:0 0 10px;}',
    // Tiles. The grid decides how many fit in a row. min() keeps one column inside a narrow screen.
    R + ' .app-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(290px,100%),1fr));gap:14px;}',
    R + ' .app-tile{display:flex;flex-direction:column;gap:6px;min-width:0;padding:14px 16px;' +
        'background:var(--tile);border:1px solid var(--line);border-radius:4px;}',
    R + ' .app-tile h2{font-size:15.5px;font-weight:600;color:var(--brand);margin:0;overflow-wrap:anywhere;}',
    R + ' .app-tile p{margin:0;color:var(--ink-soft);overflow-wrap:anywhere;}',
    R + ' .app-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:8px;}',
    // Loading, nothing found, and failed.
    R + ' .app-state{padding:22px 0;color:var(--ink-soft);}',
    R + ' .app-state.is-error{padding:12px 16px;background:var(--panel);border-left:3px solid var(--accent);}',
    // The dialog and the shaded layer behind it. A dialog keeps the light look inside the dark look.
    R + ' .app-backdrop{position:fixed;left:0;right:0;bottom:0;z-index:1000;background:rgba(0,24,48,.55);}',
    R + ' .app-dialog{position:fixed;left:50%;transform:translateX(-50%);z-index:1001;width:min(720px,calc(100% - 32px));' +
        'overflow:auto;padding:20px 24px;background:var(--surface);color:var(--ink);' +
        'border-top:4px solid var(--accent);border-radius:4px;}',
    R + '[data-look="dark"] .app-dialog{' + LIGHT_COLORS + '}',
    R + ' .app-dialog-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;}',
    R + ' .app-dialog-head h2{margin:0;font-size:22px;color:var(--brand);}',
    '@media (max-width:640px){' + R + ' .app-filters input,' + R + ' .app-filters select{width:100%;}' +
        R + ' .app-dialog{padding:16px;}}',
    '@media (prefers-reduced-motion:reduce){' + R + ' *{transition:none !important;}}'
].join('\n');

// Adds the app's styles to the page once.
function addStyles() {
    if (document.getElementById(STYLE_ID)) { return; }
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
}
```

The web part can run the script file more than once. The check for `STYLE_ID`
keeps one style sheet on the page.

### Colors

- **Default (Automators Anonymous).** Name each color one time, as a CSS variable on
  the app's own element. Every other rule uses the variable.
- **Default (Automators Anonymous).** The examples use navy `#00274C` and maize
  `#FFCB05`, the two main colors of the U-M brand. U-M calls the first one blue,
  and this page calls it navy. On a site outside U-M, use your own organization's
  colors, and work out every ratio again.
- **Constraint (WCAG 2.2, level AA).** Text needs a contrast ratio of at least 4.5
  to 1 against its background. Large text needs 3 to 1. Large text is at least 24
  CSS pixels, or about 18.7 CSS pixels in bold. The edge of an input or a button
  needs 3 to 1 when that edge is the only thing that shows where the control is.
- **Default (Automators Anonymous).** Use the accent color, maize, for a line, a
  band, a number on navy, or a badge with navy text. Never use it for text on
  white.
- **Default (Automators Anonymous).** When an app offers the light look and the
  dark look, the second look is one more rule that gives the variables other
  values, under an attribute on the app's element, such as `data-look="dark"`. No
  other rule changes. The app keeps the person's choice in `localStorage`, under a
  name that starts with the app's name, inside `try` and `catch`, because a
  private window can refuse storage.

The ratios in the two tables below follow the WCAG formula for relative luminance,
rounded down to two decimals. A pair passes for the use in its row unless the row
says it fails.

#### Colors of the light look

| Text or edge | Background | Ratio | Use |
|---|---|---|---|
| Navy `#00274C` | White `#FFFFFF` | 15.05 | Headings, links, the text and edge of a button, and the focus outline |
| Navy `#00274C` | Light gray `#F3F2F1` | 13.46 | A button under the pointer |
| White `#FFFFFF` | Navy `#00274C` | 15.05 | Text on a navy band and on a filled button |
| White `#FFFFFF` | Hover blue `#2D5C87` | 7.01 | A filled button under the pointer |
| Maize `#FFCB05` | Navy `#00274C` | 9.89 | Numbers and short labels on a navy band |
| Navy `#00274C` | Maize `#FFCB05` | 9.89 | Text on a maize badge |
| Dark gray `#323130` | White `#FFFFFF` | 12.98 | Body text and the text in an input |
| Mid gray `#605E5C` | White `#FFFFFF` | 6.45 | Secondary text and the count line |
| Mid gray `#605E5C` | Light gray `#F3F2F1` | 5.77 | Text in the box for a read that failed |
| Gray `#8A8886` | White `#FFFFFF` | 3.53 | The edge of an input. Too low for normal text. |
| Maize `#FFCB05` | White `#FFFFFF` | 1.52 | Fails. Never use it for text or as the only edge of a control. Use it as a band next to navy text, or use navy on white (15.05). |
| Pale gray `#E1DFDD` | White `#FFFFFF` | 1.32 | The edge of a tile only, because a tile is not a control. Never text. |

#### Colors of the dark look

| Text or edge | Background | Ratio | Use |
|---|---|---|---|
| Off-white `#F0F4F8` | Deep navy `#001830` | 16.19 | Body text and the text in an input |
| Off-white `#F0F4F8` | Tile navy `#0A1E35` | 15.20 | Text on a tile |
| Slate `#8BA3BC` | Deep navy `#001830` | 6.87 | Secondary text and the edge of an input |
| Slate `#8BA3BC` | Tile navy `#0A1E35` | 6.45 | Secondary text on a tile |
| Maize `#FFCB05` | Deep navy `#001830` | 11.75 | Headings, links, large numbers, the text and edge of a button, and the focus outline |
| Maize `#FFCB05` | Tile navy `#0A1E35` | 11.03 | Headings on a tile, and a button under the pointer |
| Deep navy `#001830` | Maize `#FFCB05` | 11.75 | Text on a filled button |
| Deep navy `#001830` | Light maize `#FFE07A` | 13.80 | A filled button under the pointer |
| Edge blue `#2A4462` | Deep navy `#001830` | 1.79 | The edge of a tile only. Never text. |
| Navy `#00274C` | Deep navy `#001830` | 1.18 | Fails. In the dark look, use maize for headings, links, buttons, and the focus outline (11.75). |

### The light look and the dark look

- **Default (Automators Anonymous).** The light look has a white background, Segoe
  UI, navy blocks with white text, navy buttons with corners rounded by 4 pixels,
  headings at weight 600, and the accent color as a thin band. It matches a
  SharePoint site that uses the U-M colors.
- **Default (Automators Anonymous).** Use the light look on internal sites. It
  suits a home page, and an app that sits on a page among other content, because
  the app then looks like part of the site.
- **Default.** The dark look is an optional variant. Use it only for an overview
  page with no other content on it, and do not mix the two looks on one page. It
  has a deep navy background, tiles that are a little lighter, off-white text, and
  maize for headings, links, large numbers, buttons, and the focus outline.
  `DARK_COLORS` above has its values. For a full dark look, see the
  [Depression Center external website UI patterns](external-site-patterns.md).
- **Default (Automators Anonymous).** In the dark look, a form and a long text
  still open on a light surface with dark text. The rule for
  `[data-look="dark"] .app-dialog` above does this for a dialog.

### Building elements

- **Default (Automators Anonymous).** Build every element in code with one small
  function, such as `el` below. A value becomes text through `textContent`, so a
  value from a list can never become markup.
- **Default.** When the app builds its screens with a library that makes the
  elements, use the library's way instead of `el`, and keep the same rules.
- **Constraint (Microsoft Learn).** Add each handler with `addEventListener`. The
  page's Content Security Policy (CSP), which decides which scripts a page may
  run, blocks a handler attribute such as `onclick="..."`. `el` refuses such an
  attribute. See the main page.
- **Default.** Use a `<button type="button">` for an action and an `<a>` for an
  address. A `<div>` with a click handler cannot be reached with the keyboard.
- **Default.** A link that opens another tab has `target="_blank"` and
  `rel="noopener"`, and its text says that it opens a new tab.
- **Constraint (Microsoft Learn).** A modern page handles a click on a link to
  another SharePoint page itself. It ignores `target` and opens the page in the same
  tab, which closes the app. Add `data-interception="off"` to a link that opens a new
  tab.
- **Default.** An address from a list or from a person becomes an `href` only after
  `httpsAddress` says that it is an `https` address.

```js
// Makes an element. attrs.text becomes text, never markup. An attribute that is null or undefined is
// left out, and so is false, except that an aria- attribute gets the text 'false'. A name that starts
// with on, such as onclick, stops with an error. A child that is null, undefined, or false is left
// out, and a child that is not an element becomes text.
function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (name) {
        var value = attrs[name];
        if (value === null || value === undefined) { return; }
        if (value === false && name.indexOf('aria-') !== 0) { return; }
        if (/^on/i.test(name)) {
            // The page's Content Security Policy blocks handler attributes. Use addEventListener.
            throw new Error('el does not set the handler attribute ' + name + '.');
        }
        if (name === 'text') { node.textContent = String(value); } else { node.setAttribute(name, String(value)); }
    });
    (children || []).forEach(function (child) {
        if (child === null || child === undefined || child === false) { return; }
        node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
}

// Makes a button that runs onClick.
function button(text, className, onClick) {
    var node = el('button', { type: 'button', 'class': className, text: text });
    node.addEventListener('click', onClick);
    return node;
}

// Returns the address when it is an https address, and null for anything else, such as a
// javascript: address, an empty value, or text such as 'TBD'. A path that starts with /, such as
// /sites/example-site/Lists/Studies, is read on the page's own host, and it must stay there:
// //example.net/x also starts with /, but it names another host.
function httpsAddress(value) {
    var text = value === null || value === undefined ? '' : String(value).trim();
    if (!text) { return null; }
    try {
        var isPath = text.charAt(0) === '/';
        var url = isPath ? new URL(text, window.location.origin) : new URL(text);
        if (isPath && url.origin !== window.location.origin) { return null; }
        return url.protocol === 'https:' ? url.href : null;
    } catch (notAnAddress) {
        return null;
    }
}

// Makes a link that opens in a new tab. Without an https address, the text shows with no link.
function newTabLink(text, address) {
    var href = httpsAddress(address);
    if (!href) { return el('span', { text: text }); }
    return el('a', { href: href, target: '_blank', rel: 'noopener', 'data-interception': 'off', text: text + ' (opens in a new tab)' });
}
```

### The top of the page

- **Default (Automators Anonymous).** The page starts with a band that has the
  title, one or two sentences, and a few numbers that answer "how many".
- **Default (Automators Anonymous).** While the data loads, each number shows a
  dash, so the band does not move when the numbers arrive.
- **Default (Automators Anonymous).** The numbers count what the page read, not
  what the filters show. The count under the filter bar is the one that changes.

### Filters, search, and the count

- **Default (Automators Anonymous).** A filter with few values is a row of buttons,
  and each button has `aria-pressed`.
- **Default (Automators Anonymous).** The style for "on" reads that attribute, not
  a class. The screen and a screen reader then cannot disagree.
- **Default (Automators Anonymous).** A filter with many values is a `<select>`
  with a `<label>`. The search box is `<input type="search">` with a `<label>` or
  an `aria-label`.
- **Default (Automators Anonymous).** Under the filters, one line says how many
  items show, such as "12 of 40 studies". It has `role="status"`, so a screen
  reader says the new count after each change.
- **Default.** Make the count line once, outside the part of the page that is
  built again, and change only its text. A screen reader says a change inside a
  status line that is already on the page. It can miss a new line that arrives
  with its text already in it.
- **Default (Automators Anonymous).** A "Clear filters" button shows only while a
  filter is set. When nothing matches, the page says so and offers the same
  button.
- **Default (Automators Anonymous).** While a person types in the search box, the
  page builds again only the part below the filter bar, so the box keeps the
  focus and the place of the cursor.
- **Default (Automators Anonymous).** A button for a group shows how many items
  the group has, such as "Workshops 14".

```js
// Makes a filter button that is on or off. onChange gets the new state.
function toggle(text, isOn, onChange) {
    var node = button(text, 'app-button', function () {
        var now = node.getAttribute('aria-pressed') !== 'true';
        node.setAttribute('aria-pressed', now ? 'true' : 'false');
        onChange(now);
    });
    node.setAttribute('aria-pressed', isOn ? 'true' : 'false');
    return node;
}

// Returns the words of the count line, such as '1 study', '3 studies', or '1 of 3 studies'.
// noun is such as 'study', and plural such as 'studies'.
function countText(shown, all, noun, plural) {
    var words = all === 1 ? '1 ' + noun : all + ' ' + plural;
    return shown === all ? words : shown + ' of ' + words;
}

// The count line is made once, outside the part of the page that is built again.
var countLine = el('p', { 'class': 'app-count', role: 'status' });
// After each change of a filter, only its text changes.
countLine.textContent = countText(12, 40, 'study', 'studies');   // 12 of 40 studies
```

### Tiles

- **Default (Automators Anonymous).** A set of similar items is a grid of tiles.
- **Default (Automators Anonymous).** The grid rule
  `repeat(auto-fill,minmax(290px,1fr))` gives several columns on a wide screen and
  one on a phone, with no rule for each width.
- **Default.** Write the smallest width as `min(290px,100%)`, as the code above
  does. A column of 290 pixels can be wider than the space the app has on a screen
  that is 320 CSS pixels wide, and the page then scrolls sideways.
- **Default (Automators Anonymous).** A tile has, from the top: one or two small
  badges, the title, one or two facts, and its buttons. The buttons stay at the
  bottom of the tile with `margin-top:auto`, so they line up across a row.
- **Default (Automators Anonymous).** One button on a tile is the main one, and
  only that one is filled.
- **Default (Automators Anonymous).** A long text shows four lines, then a "More"
  button with `aria-expanded`. After a click, the button says "Less".
- **Default (Automators Anonymous).** A name on a tile is a button that filters
  the page to that name. It is underlined, so a person can see that it does
  something.
- **Default (Automators Anonymous).** After a click on "Copy link", the button
  says "Copied" for about 2 seconds, then shows its first text again.
- **Default.** Give every title and every long value `overflow-wrap:anywhere`, and
  every tile `min-width:0`. One long word then cannot make a tile wider than its
  column.

### Browsing by date

- **Default (Automators Anonymous).** A dialog for a long list of dated items,
  such as past events, shows tiles with the newest first, under a small heading for
  each month. A row of filter buttons has one button for each group, with its
  count, and a search box is next to them.
- **Default (Automators Anonymous).** The dialog opens from a link that the page
  already has. It adds no section to the page.
- **Default (Automators Anonymous).** The dialog shows the first items and a button
  such as "Show 48 more". It does not add several hundred tiles at once.

### Dialogs and side panels

A dialog shows the detail of one thing and keeps the person on the page.

- **Default (Automators Anonymous).** The box has `role="dialog"`,
  `aria-modal="true"`, and a name, from `aria-label` or from its heading.
- **Default (Automators Anonymous).** It closes three ways: the Escape key, a click
  on the shaded layer behind it, and its own Close button.
- **Default (Automators Anonymous).** When it opens, the focus goes to its Close
  button or its heading. When it closes, the focus goes back to the button that
  opened it.
- **Default (Automators Anonymous).** One dialog is open at a time. Opening a
  second one closes the first.
- **Default.** The Tab key stays inside an open dialog and skips hidden elements.
- **Observation (Automators Anonymous, one tenant).** An element with
  `position:fixed` and a low `z-index`, such as the 1000 of the dialog here, goes
  under SharePoint's own bars unless it starts below them. Microsoft does not
  document this. The app measures where the content of the page
  starts and places the dialog there. It measures again when the window changes
  size. The names in `topOfPage` below are SharePoint's own and can change.
- **Default (Automators Anonymous).** A side panel that slides in from the
  right is the same dialog in another place. The slide is a CSS `transition` on
  `transform`, and it is off for a person who asked for less motion.

```js
// Returns the number of pixels that SharePoint's own bars take at the top of the window. An app in full
// screen covers them. Its element then has the class app-full, and a dialog starts at the top of the app.
function topOfPage() {
    var full = document.querySelector(R + '.app-full');
    if (full) { return Math.max(0, Math.round(full.getBoundingClientRect().top)); }
    var region = document.querySelector('[data-automation-id="contentScrollRegion"]');
    if (region) { return Math.max(0, Math.round(region.getBoundingClientRect().top)); }
    var top = 0;
    ['#SuiteNavWrapper', '#spSiteHeader', '[data-automation-id="SiteHeader"]'].forEach(function (selector) {
        var bar = document.querySelector(selector);
        if (bar) { top = Math.max(top, Math.round(bar.getBoundingClientRect().bottom)); }
    });
    return Math.max(0, top);
}

// Returns the elements in box that the Tab key reaches, in order. Hidden and disabled ones are left out.
function tabStops(box) {
    var found = box.querySelectorAll('a[href], button, input, select, textarea, [tabindex]');
    return Array.prototype.filter.call(found, function (node) {
        return !node.disabled && node.tabIndex >= 0 && node.getClientRects().length > 0;
    });
}

var closeOpenDialog = null;   // One dialog at a time

// Opens a dialog over the page and returns the function that closes it.
// root is the app's own element. body is the element with the content.
function openDialog(root, title, body) {
    if (closeOpenDialog) { closeOpenDialog(); }
    var opener = document.activeElement;
    var titleId = ROOT_ID + '-dialog-title';
    var backdrop = el('div', { 'class': 'app-backdrop' });
    var closeButton = button('Close', 'app-button', close);
    var box = el('div', { 'class': 'app-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [
        el('div', { 'class': 'app-dialog-head' }, [el('h2', { id: titleId, text: title }), closeButton]),
        body
    ]);

    function place() {
        var top = topOfPage();
        backdrop.style.top = top + 'px';
        box.style.top = (top + 16) + 'px';
        box.style.maxHeight = 'calc(100% - ' + (top + 32) + 'px)';
    }
    function onKey(event) {
        if (event.key === 'Escape') { close(); return; }
        if (event.key !== 'Tab') { return; }
        // Keep the Tab key inside the dialog. The Close button is always one of the stops.
        var stops = tabStops(box);
        var first = stops[0];
        var last = stops[stops.length - 1];
        var inside = box.contains(document.activeElement);
        if (event.shiftKey && (!inside || document.activeElement === first)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
            event.preventDefault();
            first.focus();
        }
    }
    function close() {
        if (closeOpenDialog !== close) { return; }
        closeOpenDialog = null;
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', place);
        [backdrop, box].forEach(function (node) {
            if (node.parentNode) { node.parentNode.removeChild(node); }
        });
        if (opener && opener.focus && document.contains(opener)) { opener.focus(); }
    }

    backdrop.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', place);
    root.appendChild(backdrop);
    root.appendChild(box);
    closeOpenDialog = close;
    place();
    closeButton.focus();
    return close;
}
```

- **Not tested.** Whether `openDialog` keeps the Tab key inside the dialog on a
  SharePoint page, where SharePoint adds its own elements that can take the focus.

### Loading, nothing found, and failed

Every screen that reads data has three more states than the one with data.

- **Default (Automators Anonymous).** Loading: one short line, such as "Loading
  studies…", in an element with `role="status"` that is on the page before the
  read starts.
- **Default (Automators Anonymous).** Nothing found: say that there are none, such
  as "There are no studies yet." That is a different sentence from "No studies
  match these filters."
- **Default (Automators Anonymous).** Failed: a box with `role="alert"` that says
  what happened in one sentence, has a "Try again" button, and gives another way
  to the same data when there is one.
- **Default.** A message for a person names no account and says what to do next,
  as the main page says under Requests.

```js
// Makes the box for a read that failed. tryAgain runs when the person asks for another read.
// whatHappened says what happened and what to do next, such as
// 'The studies did not load. Check your connection, then select Try again.'
function failedBox(whatHappened, tryAgain) {
    return el('div', { 'class': 'app-state is-error', role: 'alert' }, [
        el('p', { text: whatHappened }),
        el('div', { 'class': 'app-actions' }, [button('Try again', 'app-button is-primary', tryAgain)])
    ]);
}
```

### Keyboard, focus, and motion

- **Constraint (WCAG 2.2, level AA).** The element that has the keyboard focus must
  show it. A target for a click is at least 24 by 24 CSS pixels.
- **Default (Automators Anonymous).** One rule gives every link, button, input,
  select, and text area an outline of 2 pixels, 2 pixels away from it, on
  `:focus-visible`. The outline uses `--brand`, so it is navy in the light look and
  maize in the dark look.
- **Default (Automators Anonymous).** Text for a screen reader only is in an
  element with one class, such as `app-sr-only` above, that makes it 1 pixel in
  size and cuts off the rest. It does not use `display:none`, which hides it from
  the screen reader too.
- **Default (Automators Anonymous).** Inside
  `@media (prefers-reduced-motion:reduce)`, turn every transition off.
- **Default (Automators Anonymous).** A transition is short, 0.15 to 0.22 seconds,
  and it is for a change the person caused: a hover, a press, or a panel that
  opens.
- **Default (Automators Anonymous).** One `@media (max-width:640px)` rule makes the
  paddings smaller and the inputs as wide as the screen. The grid does the rest.

### Words on the screen

- **Default (Automators Anonymous).** Write each sentence for a person who sees the
  app for the first time and does not know how it works inside.
- **Default (Automators Anonymous).** Leave a sentence out when a person would do
  nothing wrong without it. A note about how the code counts, and a legend that
  repeats the screen, are the usual ones to remove.
- **Default (Automators Anonymous).** When a rule of the app must be said, use one
  short sentence in the person's own words, next to the thing it is about.
- **Default (Automators Anonymous).** A label must not say more than the data
  knows. When a name is on a row only because a search matched it, the label does
  not give that person a role.
- **Default (Automators Anonymous).** Say when the data was last read, in a short
  line at the bottom of the page.

### Testing the look

- **Default (Automators Anonymous).** Give the app a local test page and a file of
  made-up data that the script reads in place of SharePoint. Do not copy rows from
  a real list into a test file.
- **Default (Automators Anonymous).** Look at screenshots of a wide window and a
  narrow one, such as 1280 and 320 CSS pixels wide, before the file goes to a site.
- **Default.** After that, check the app on a SharePoint page. SharePoint's own
  styles and bars are not on the local page.
- **Default (Automators Anonymous).** The script writes its name and its
  version to the console when it starts, such as `example-app.js 1.2.0 loaded`.
  That line shows which copy of the file the page has, and it has no data in it.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Internal app patterns](internal-app-patterns.md)
- [Full-screen apps](full-screen-apps.md)
- [Depression Center external website UI patterns](external-site-patterns.md)
- [Requests in code](requests.md)
- [Accessibility skill](../../accessibility/SKILL.md)
- [Links on a modern page, and `data-interception`](https://learn.microsoft.com/sharepoint/dev/spfx/hyperlinking)
- [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [Relative luminance, the formula behind every contrast ratio](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance)
- [Contrast (Minimum), WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [Non-text Contrast, WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [Target Size (Minimum), WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [The dialog (modal) pattern of the ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [ARIA live regions, such as role="status"](https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Guides/Live_regions)
- [prefers-reduced-motion](https://developer.mozilla.org/docs/Web/CSS/@media/prefers-reduced-motion)
