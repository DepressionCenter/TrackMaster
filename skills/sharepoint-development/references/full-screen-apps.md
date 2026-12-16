<!--
This file is part of TrackMaster
skills/sharepoint-development/references/full-screen-apps.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-15
Last Modified: 2026-12-15
Summary: Rules and code for an app on a SharePoint Online page that covers the whole browser window, or that hides only the page toolbar.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: full-screen apps

This page is part of the [SharePoint development skill](../SKILL.md), which explains
the labels (Constraint, Default, Observation, Not tested). Read it before you make an
app fill the browser window, or before you hide one of SharePoint's own bars.

### Purpose and choice

SharePoint draws three bars above the content of a page: the Microsoft 365 bar with
the search box and the person's account, the site header with the site's navigation,
and the page toolbar with buttons such as Edit and Share. An app can take this space
in two ways, and this page calls each of them a view.

| Topic | Cover everything | Hide the page toolbar only |
|---|---|---|
| Microsoft 365 bar, site header, and navigation | Behind the app | Stay |
| Page toolbar | Behind the app | Hidden |
| Method | The app becomes a layer, which is an element drawn over the rest of the page | One CSS rule hides the toolbar, and the app gets the height that is left |
| Best for | A tool that people work in all day | An app whose users also need the site's navigation |

- **Default.** Cover everything. Hide the page toolbar only when people need the
  site's navigation while they use the app.
- **Observation (community sources).** Adding `?env=WebView` or `?env=Embedded` to
  a page address hides some of the bars, only for a person who opens that exact
  link. Microsoft does not document either one, so do not build an app on them.

### Rules for both views

- **Default.** Keep the code in the script file, and add the styles from the script
  or from a style sheet, as the [internal site patterns](internal-site-patterns.md)
  say. Styles typed into the web part would also apply while the page is being
  edited, when no script runs to undo them.
- **Default.** Give everyone a way out, and not only site owners. Anyone may need the
  search box or the Share button. One button says "Exit full screen" while the app
  covers the window, and "Full screen" when it does not.
- **Default.** Give site owners a button that says "Edit this page". It ends the view
  and selects SharePoint's own Edit button. To find site owners, test the `ManageWeb`
  permission as [People and permissions](people-and-permissions.md#permissions) says.
  SharePoint still decides who may edit the page.
- **Default.** Keep the person's choice in `sessionStorage`, which lasts until the
  browser tab closes, because SharePoint can draw the web part again after an edit.
  The name starts with the app's name and ends with the path of the page. Use `try`
  and `catch`, because a browser can refuse the storage.
- **Default.** Start the view only after the app has shown its first screen. When
  the app fails to start, the person still has the whole SharePoint page.

### The shared code

Copy this code for either view. It uses `ROOT_ID`, `R`, `el`, `button`, and
`topOfPage` from the [internal site patterns](internal-site-patterns.md), so copy
those too.

```js
// ### Configuration ###
// SharePoint's own elements. Microsoft does not document these names, and they can change.
var SHAREPOINT = {
    toolbar: '#spCommandBar',
    siteHeader: '#spSiteHeader',
    editButton: '[data-automation-id="pageCommandBarEditButton"]',
    openForEditing: '[data-automation-id="CanvasZoneEdit"]',
    scrollingPart: '[data-automation-id="contentScrollRegion"]'
};
// The events that say that a bar of SharePoint has stopped moving.
var MOVES = ['transitionend', 'animationend'];
// The browser tab keeps the person's choice under this name, for this page only.
var CHOICE_NAME = ROOT_ID + ':view-off:' + window.location.pathname.toLowerCase();

// True when the person turned the view off in this tab.
function readIsOff() {
    try { return window.sessionStorage.getItem(CHOICE_NAME) === '1'; } catch (refused) { return false; }
}
function keepIsOff(isOff) {
    // Without storage, the choice still works until the page loads again.
    try { window.sessionStorage.setItem(CHOICE_NAME, isOff ? '1' : '0'); } catch (refused) { return; }
}
// Sets the CSS rules of the view, in one style element. Empty text takes them away.
function setViewRules(rules) {
    var id = ROOT_ID + '-view-styles';
    var style = document.getElementById(id) || document.head.appendChild(document.createElement('style'));
    style.id = id;
    style.textContent = rules;
}
function pageIsBeingEdited() {
    return /[?&]mode=edit(&|$)/i.test(window.location.search) ||
        document.querySelector(SHAREPOINT.openForEditing) !== null;
}

// Returns the element around the app that scrolls. Without SharePoint's own one, it is the first that can.
function findScroller(root) {
    var scroller = root.closest(SHAREPOINT.scrollingPart);
    if (scroller) { return scroller; }
    scroller = root.parentElement;
    while (scroller && !/auto|scroll/.test(window.getComputedStyle(scroller).overflowY)) {
        scroller = scroller.parentElement;
    }
    return scroller || document.scrollingElement;
}

// Returns SharePoint's Edit button for the page, or null. A control named Edit in another place is not it.
function findEditButton(root) {
    function isNamedEdit(node) {
        // An icon can be a letter of an icon font, from the range that Unicode keeps for private use.
        var name = String(node.getAttribute('aria-label') || node.textContent).replace(/[\uE000-\uF8FF]/g, '');
        return /^edit$/i.test(name.trim());
    }
    var all = document.querySelectorAll('button, [role="button"], [role="menuitem"], a');
    var controls = Array.from(all).filter(function (node) {
        return node.getClientRects().length > 0 && !root.contains(node);
    });
    return controls.find(function (node) { return node.closest(SHAREPOINT.toolbar) && isNamedEdit(node); }) ||
        controls.find(function (node) { return node.matches(SHAREPOINT.editButton); }) || null;
}

// Starts a view and keeps it right while SharePoint changes the page. root is the app's own element, view
// is what coverWindow or hideToolbar returns, place is an element in the app for the buttons, and
// isSiteOwner is true for a person with the ManageWeb permission.
function startView(root, view, place, isSiteOwner) {
    var isOff = readIsOff();
    var isShown = false;
    var isWaiting = false;
    var viewButton = button(view.textOff, 'app-button', function () { turnOff(isShown); });
    var help = el('p', { role: 'status' });

    function update() {
        var wasShown = isShown;
        var isEdited = pageIsBeingEdited();
        var isWanted = !isOff && !isEdited && root.isConnected;
        if (isWanted && !isShown) { isShown = view.on(); }
        if (!isWanted && isShown) { view.off(); isShown = false; }
        if (isShown) { isShown = view.refresh(); }
        viewButton.hidden = isEdited || !view.isOffered();
        viewButton.textContent = isShown ? view.textOn : view.textOff;
        // The keyboard focus may be on something that the view just covered or hid.
        var focused = document.activeElement;
        if (isShown && !wasShown && focused && focused !== document.body && !root.contains(focused) &&
            (focused.closest('[inert]') || focused.getClientRects().length === 0)) { viewButton.focus(); }
    }
    function turnOff(off) {
        isOff = off;
        keepIsOff(off);
        help.textContent = '';
        update();
    }
    function editPage() {
        turnOff(true);   // SharePoint's button must be in view before the search for it
        var edit = findEditButton(root);
        if (edit) { edit.click(); return; }
        help.textContent = 'The app did not find SharePoint\'s Edit button. ' +
            'Select Edit in the bar at the top of this page.';
    }

    function updateSoon() {
        if (isWaiting) { return; }
        isWaiting = true;
        window.requestAnimationFrame(function () { isWaiting = false; update(); });
    }
    // The app's own changes mean nothing for the page, and to answer them would never end.
    function onMoved(event) { if (!root.contains(event.target)) { updateSoon(); } }
    // A script can move a pane without an event. The page's scrolling part then changes its size.
    var sizes = new ResizeObserver(updateSoon);
    var watcher = new MutationObserver(function (records) {
        if (!root.isConnected) {
            // The web part took the app away. Put SharePoint's page back, and stop.
            watcher.disconnect();
            sizes.disconnect();
            window.removeEventListener('resize', updateSoon);
            MOVES.forEach(function (name) { document.removeEventListener(name, onMoved); });
            update();
        } else if (records.some(function (record) { return record.target.isConnected && !root.contains(record.target); })) {
            updateSoon();
        }
    });
    place.appendChild(viewButton);
    if (isSiteOwner) { place.appendChild(button('Edit this page', 'app-button', editPage)); }
    place.appendChild(help);
    update();
    watcher.observe(document.body, { childList: true, subtree: true, attributes: true,
        attributeFilter: ['style', 'class', 'hidden'] });
    sizes.observe(findScroller(root));
    window.addEventListener('resize', updateSoon);
    MOVES.forEach(function (name) { document.addEventListener(name, onMoved); });
}
```

Call `startView` once, after the first screen shows. To hide the page toolbar only,
write `hideToolbar(root)` in place of `coverWindow(root)`. The class
`app-view-buttons` is on an empty element that the app has for these buttons.

```js
var root = document.getElementById(ROOT_ID);
startView(root, coverWindow(root), root.querySelector('.app-view-buttons'), isSiteOwner);
```

- **Not tested.** Whether the code samples on this page work on a SharePoint page.
  Try them on a test site with `?csp=enforce` before you depend on them.

### Cover everything

- **Default. Observation (2026-10, one tenant).** Give the layer the `z-index` 999998.
  This CSS number decides which element is drawn on top. A layer at that height covers
  the Microsoft 365 bar, and a layer at 900 does not. Panels and messages from Fluent
  UI, Microsoft's library of interface parts, use 1000000, so they still show over
  the app.
- **Observation (2026-12, one test site).** SharePoint's Copilot button, in the lower
  right corner, is in a see-through element at 999999 that fills the window and lets
  clicks through. With the layer at 999998, the button shows over the app. Leave room
  at the end of a screen and of a side panel, so a person can scroll the last control
  out from under it.
- **Default. Observation (Microsoft Support).** Copilot's chat opens in a pane on the
  right, next to the page, and the page gets narrower. Make the app narrower too, or
  it covers the pane. The page is narrower when its scrolling part ends well before
  the right edge of the window. When the pane leaves less than 320 pixels, show
  SharePoint's page until the pane closes. A media query does not know about the pane,
  so switch to the app's narrow layout by the width that is left.
- **Not tested.** The measure of that pane on a SharePoint page.
- **Default.** Give the layer a background, or the page shows through it. Let the
  layer scroll, and not the page behind it. When the app shows another screen, set
  the layer's `scrollTop` to 0, so the screen starts at its top.
- **Default.** Keep the person's place in a long screen. The layer scrolls in full
  screen, and the page scrolls without it, so one must get the place of the other.
- **Constraint (browser).** Put each menu, message, and dialog of the app inside the
  layer. One that is added to the body with a lower `z-index` is drawn behind the
  app. The browser draws a `<dialog>` that opens with `showModal` above everything,
  but put the app's own dialogs inside the layer too.
- **Default.** Make two checks. An element around the app, such as one with a CSS
  `transform`, can keep the layer from covering the window. The app then stays in its
  place on the page and offers no full screen. A bar can also be drawn above the
  layer. The app then starts below that bar. Check again when the page changes, because
  such a bar can come late, slide in, be shown by a style, or go away.
- **Default.** For print, put the app back in its place on the page. A fixed layer
  prints only the part that is on the screen.

```js
// Above the Microsoft 365 bar, and below SharePoint's Copilot button at 999999 and Fluent UI's panels at 1000000
var LAYER = 999998;
var BAR_LIMIT = 120;    // Something at the top of the window is a bar when it is lower than this, in pixels
var PANEL_DEPTH = 3;    // How deep to look for something that takes room in an element of the body
var SCROLL_BAR = 24;    // How much of the window a scroll bar of the page can take, in pixels
var LEAST_PANE = 180;   // A pane next to the page is at least this wide, in pixels
var LEAST_APP = 320;    // The app needs at least this width next to a pane, in pixels

// The view that covers the whole window with the app.
function coverWindow(root) {
    var covered = [];     // The elements that this code made inert
    var barsOnTop = [];   // The bars that are still drawn over the top of the app
    var lostFocus = null; // A control that had the keyboard focus when its part got covered
    var seen = [];        // Those bars, and everything else that people see above the app or next to it

    // Returns the width of a pane at the right of the page, such as Copilot's chat, or 0.
    function paneWidth() {
        var region = document.querySelector(SHAREPOINT.scrollingPart);
        var box = region ? region.getBoundingClientRect() : { width: 0 };
        var free = box.width > 0 ? Math.round(window.innerWidth - box.right) : 0;
        return free >= LEAST_PANE ? free : 0;
    }

    // True when an element here can cover the window, and a pane leaves room for it. An empty element shows
    // whether it works.
    function windowIsFree() {
        if (paneWidth() > 0 && window.innerWidth - paneWidth() < LEAST_APP) { return false; }
        var sample = document.createElement('div');
        sample.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;';
        root.appendChild(sample);
        var box = sample.getBoundingClientRect();
        sample.remove();
        return Math.abs(box.left) <= 2 && Math.abs(box.top) <= 2 &&
            Math.abs(box.width - window.innerWidth) <= SCROLL_BAR && Math.abs(box.height - window.innerHeight) <= SCROLL_BAR;
    }
    // Finds the bars that are drawn over the top of the app, and returns their height in pixels. It returns null
    // while an open dialog keeps everything else out of reach. A bar is as wide as the window. The first row of
    // a high panel is not a bar, and neither is a small notice. What a bar draws below its own box, such as a
    // shadow, does not count, so each search is lower than the one before it and the search ends.
    function coveredTop() {
        var bars = [];
        var below = 0;
        function isBar(element) {
            var box = element.getBoundingClientRect();
            if (box.top > below + 2 || box.bottom <= below + 2 ||
                box.width < window.innerWidth - paneWidth() - SCROLL_BAR) { return false; }
            for (var node = element; node && !node.contains(root); node = node.parentElement) {
                if (node.getBoundingClientRect().height >= BAR_LIMIT) { return false; }
            }
            return true;
        }
        while (below < BAR_LIMIT) {
            var drawn = document.elementsFromPoint(Math.round((window.innerWidth - paneWidth()) / 2), below + 2);   // The highest one first
            if (drawn.indexOf(root) === -1) { return null; }
            var found = drawn.slice(0, drawn.findIndex(function (element) { return root.contains(element); })).filter(isBar);
            if (found.length === 0) { break; }
            // A second bar can be right under the first one, so search again below them.
            below = Math.max.apply(null, found.map(function (bar) {
                return Math.ceil(bar.getBoundingClientRect().bottom);
            }));
            bars = bars.concat(found);
        }
        barsOnTop = bars;
        return below;
    }
    // Starts the app below such a bar. With the app at the top of the window, only what is above the app comes
    // before it in the search.
    function placeApp() {
        var top = root.style.top;
        var scrolled = root.scrollTop;
        root.style.top = '0px';
        var below = coveredTop();
        root.style.top = below === null ? top : below + 'px';
        root.style.right = paneWidth() + 'px';
        // The browser can scroll the app when its height changes.
        if (root.scrollTop !== scrolled) { root.scrollTop = scrolled; }
    }
    // True when something around an element keeps it behind the app, whatever its own z-index says.
    function isHeldDown(element) {
        for (var node = element.parentElement; node && !node.contains(root); node = node.parentElement) {
            var style = window.getComputedStyle(node);
            if (/fixed|sticky/.test(style.position) || (style.position !== 'static' && style.zIndex !== 'auto') ||
                style.transform !== 'none' || style.filter !== 'none' || style.opacity !== '1' ||
                style.isolation === 'isolate') { return true; }
        }
        return false;
    }
    // Returns what people see, at any depth: panels, the Copilot button, and open dialogs and popovers above the
    // app, and a pane next to it.
    function findSeen() {
        var found = [];
        var pane = paneWidth();
        function isNextToApp(element) {
            var box = element.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= window.innerWidth - pane - 2;
        }
        function search(element) {
            if (element === root) { return; }
            if ((pane > 0 && isNextToApp(element)) ||
                (parseInt(window.getComputedStyle(element).zIndex, 10) > LAYER && !isHeldDown(element))) {
                found.push(element);
            } else {
                Array.from(element.children).forEach(search);
            }
        }
        Array.from(document.body.children).forEach(search);
        [':modal', ':popover-open'].forEach(function (state) {
            // An older browser refuses a name that it does not know.
            try { found = found.concat(Array.from(document.querySelectorAll(state))); } catch (unknown) { return; }
        });
        return found;
    }
    function takesRoom(element, depth) {
        var box = element.getBoundingClientRect();
        return (box.width > 0 && box.height > 0) ||
            (depth > 0 && Array.from(element.children).some(function (child) { return takesRoom(child, depth - 1); }));
    }
    function holdsOneOf(element, parts) {
        return parts.some(function (part) { return element.contains(part); });
    }
    // Makes an element usable again when this code made it inert.
    function release(element) {
        if (covered.indexOf(element) === -1) { return; }
        element.inert = false;
        covered.splice(covered.indexOf(element), 1);
        if (!lostFocus || !element.contains(lostFocus)) { return; }
        if (document.activeElement === document.body) { lostFocus.focus({ preventScroll: true }); }
        lostFocus = null;
    }
    // Makes one element next to the app inert, or usable again when a panel opened in it.
    function coverOne(element) {
        if (element.contains(root)) { return; }
        var isEmpty = element.parentElement === document.body &&
            ((element.childElementCount === 0 && element.tabIndex < 0) || !takesRoom(element, PANEL_DEPTH));
        if (holdsOneOf(element, seen)) {
            release(element);
            // A bar or a button can be a small part of something that is covered. Only that part stays in reach.
            if (seen.indexOf(element) === -1) { Array.from(element.children).forEach(coverOne); }
        } else if (!isEmpty && !element.inert) {
            // A pane can take the focus a moment before the page makes room for it. It gets the focus back then.
            if (element.contains(document.activeElement)) { lostFocus = document.activeElement; }
            element.inert = true;
            covered.push(element);
        }
    }

    return {
        textOn: 'Exit full screen',
        textOff: 'Full screen',
        isOffered: windowIsFree,
        // Returns false when the app cannot cover the window on this page.
        on: function () {
            if (!windowIsFree()) { return false; }
            // How much of the app is above what the person sees now.
            var place = Math.max(0, topOfPage() - root.getBoundingClientRect().top);
            setViewRules('#' + ROOT_ID + '.app-full{position:fixed;top:0;right:0;bottom:0;left:0;z-index:' + LAYER + ';' +
                'margin:0;overflow:auto;overscroll-behavior:contain;background:var(--surface,#FFFFFF);}' +
                '@media print{#' + ROOT_ID + '.app-full{position:static;overflow:visible;}}');
            root.classList.add('app-full');
            root.scrollTop = place;
            return true;
        },
        // startView calls this after on, and after each change of the page. It returns false when the app can
        // no longer cover the window.
        refresh: function () {
            if (!windowIsFree()) { this.off(); return false; }
            // The browser does not find what is inert, and a bar can come inside a covered part.
            var parts = findSeen();
            covered.filter(function (element) { return holdsOneOf(element, parts); }).forEach(release);
            placeApp();
            seen = barsOnTop.concat(parts);
            for (var inside = root; inside !== document.body; inside = inside.parentElement) {
                Array.from(inside.parentElement.children).forEach(coverOne);
            }
            return true;
        },
        off: function () {
            covered.forEach(function (element) { element.inert = false; });
            covered = [];
            var place = root.scrollTop;
            root.classList.remove('app-full');
            root.style.top = '';
            root.style.right = '';
            setViewRules('');
            var above = topOfPage() - root.getBoundingClientRect().top;
            if (root.isConnected && (place > 0 || above > 0)) { findScroller(root).scrollTop += place - above; }
        }
    };
}
```

#### Keyboard and screen readers

- **Constraint (WCAG 2.2, level AA).** Success criterion 2.4.11, Focus Not Obscured
  (Minimum), says that a control with the keyboard focus must not be entirely
  hidden. Without more code, the Tab key moves through the bars behind the layer.
- **Default.** Give everything behind the layer the `inert` attribute. The browser
  then skips it for the Tab key, for clicks, and for screen readers.
- **Default.** Leave alone what is drawn above the layer, such as a panel at 1000000
  or the Copilot button at 999999. It can be deep inside a part that is covered, so
  look on the whole page. A high `z-index` inside a lower element does not count,
  because the browser draws it at the height of that element.
- **Default.** Leave alone an element right inside the body that is empty, or in which
  nothing takes room on the page. SharePoint can open a panel in it later, and that
  panel must be able to take the focus at once. A closed `<dialog>` is such an
  element too.
- **Default.** Watch the page with a `MutationObserver`, which calls a function when
  elements are added or removed, or when their style changes. SharePoint adds some
  bars seconds after the app starts, and they must become inert too.
- **Default.** Undo every change when full screen ends, and when the app's element
  leaves the page. Do not change an element that was already inert.

### Hide the page toolbar only

- **Default.** Hide the toolbar with a CSS rule, which also works for a toolbar that
  SharePoint adds later or draws again. A style on the toolbar itself does not.
- **Default.** Hide the toolbar only while it has no navigation in it and does not
  contain the app. The rule below tests that with `:has`. When SharePoint has no
  such toolbar, nothing is hidden and the app still works.
- **Default.** Do not give the app the height `100vh`, which is too tall for an app
  that starts below SharePoint's bars. Measure where the app starts, and give it the
  height that is left. Measure again when the window changes size and when elements
  are added or removed.
- **Default.** Keep a smallest height, such as 320 pixels. At a high zoom level the
  bars take most of the window. The page then scrolls, and the app stays usable.
- **Default.** Take away the white strip between the site header and the app, but
  only when it is 24 pixels or less. A larger space has other content in it.

```js
var SMALLEST_HEIGHT = 320;   // In pixels, like the other two numbers
var STRIP_LIMIT = 24;        // A larger space under the site header has other content in it
var REST_LIMIT = 200;        // A page that scrolls further than this has other content below the app

// The view that hides the page toolbar and fits the app into the rest of the window.
function hideToolbar(root) {
    var strip = 'data-' + ROOT_ID + '-strip';
    var lastPlace = '';

    function closeStrip() {
        var header = document.querySelector(SHAREPOINT.siteHeader);
        if (!header) { return; }
        var scroller = findScroller(root);
        // A person who scrolled moved the app closer to a header that stays in its place.
        var scrolled = scroller.contains(header) ? 0 : scroller.scrollTop;
        var space = root.getBoundingClientRect().top + scrolled - header.getBoundingClientRect().bottom;
        if (space < 1 || space > STRIP_LIMIT) { return; }
        for (var node = root.parentElement; node && !node.contains(header); node = node.parentElement) {
            node.setAttribute(strip, '');
        }
    }
    function fitHeight() {
        var scroller = findScroller(root);
        var top = root.getBoundingClientRect().top + scroller.scrollTop;
        // Space under the web part can make the page scroll by a few pixels. The app gives up that much height.
        function rest() { var px = scroller.scrollHeight - scroller.clientHeight; return px <= REST_LIMIT ? px : 0; }
        function setHeight(less) {
            root.style.height = Math.max(SMALLEST_HEIGHT, Math.floor(window.innerHeight - top - less)) + 'px';
        }
        // Setting the height again could move what the person scrolled to, so do it only after a change.
        var place = Math.round(top) + ' of ' + window.innerHeight;
        if (place === lastPlace && rest() === 0) { return; }
        lastPlace = place;
        setHeight(0);
        setHeight(rest());
    }

    return {
        textOn: 'Show page toolbar',
        textOff: 'Hide page toolbar',
        // A person who cannot edit the page may get no toolbar, and then needs no button for it.
        isOffered: function () { return document.querySelector(SHAREPOINT.toolbar) !== null; },
        on: function () {
            setViewRules(SHAREPOINT.toolbar +
                ':not(:has(nav, [role="navigation"], #' + ROOT_ID + ')){display:none !important;}' +
                '[' + strip + ']{padding-top:0 !important;margin-top:0 !important;}' +
                '#' + ROOT_ID + '{box-sizing:border-box;overflow:auto;}' +
                '@media print{#' + ROOT_ID + '{height:auto !important;overflow:visible;}}');
            return true;
        },
        refresh: function () { closeStrip(); fitHeight(); return true; },
        off: function () {
            setViewRules('');
            root.style.height = '';
            lastPlace = '';
            document.querySelectorAll('[' + strip + ']').forEach(function (node) { node.removeAttribute(strip); });
        }
    };
}
```

### Editing the page

- **Default.** Never cover a page, or hide its toolbar, while the page is being
  edited. The person needs SharePoint's buttons to save it.
- **Observation (community sources).** When a page opens for editing, SharePoint adds
  `Mode=Edit` to the address with `history.pushState` and does not load the page
  again. An element with `data-automation-id="CanvasZoneEdit"` is a second sign.
- **Constraint (browser).** `history.pushState` causes no `popstate` event and no
  `hashchange` event. Check for both signs at the start and each time the
  `MutationObserver` runs, also while the app does not cover the window.
- **Observation (the web part's published code).** The web part does not run the
  script while the page is being edited, and it does not clean up after a script
  that already ran. The running copy of the app must undo its own changes.
- **Constraint (Microsoft Learn).** The markup of a SharePoint page is not an
  interface for code, and it can change. Keep every name of a SharePoint element in
  one place. When the code does not find one, change nothing on the page, and tell
  the person where to select Edit.

#### SharePoint's Edit button

- **Default.** Select this button. Do not open the page with `?Mode=Edit` in the
  address. One community page says that it opens any modern page for editing, and
  people in a Microsoft Tech Community discussion report that it does not always work.
- **Observation (2026-11, one tenant).** The button can be a `<button>` with
  `role="menuitem"`, the text "Edit", and no `aria-label`. A search for
  `[role="button"]` alone does not find it.
- **Default.** End the view before the search, because the search skips hidden
  buttons. Look for a control named "Edit" in the page toolbar first, and then for
  the `data-automation-id` on the whole page. Do not look for the name in the rest of
  the page, because the site's navigation and other web parts can have a control
  named "Edit" too.
- **Not tested.** The button's name on a site in another language. The code knows the
  English name only, and shows its message when nothing matches.

### Parts that stay in one place

- **Default.** A dialog or a side panel stays in one place while the rest of the app
  scrolls. Start it where `topOfPage` in the
  [internal site patterns](internal-site-patterns.md#dialogs-and-side-panels) says.
  In full screen that is the top of the app. Otherwise it is below SharePoint's bars,
  which would cover its Close button.
- **Default.** Measure again when full screen turns on or off while a side panel is
  open. A dialog covers the button for full screen, so it needs no second measure.
- **Default.** Give a menu of the app that fills the height of the window the height
  that the app really has, and let it scroll. The button for full screen is often its
  last one, and it must come into view when the keyboard focus gets to it.

### Checklist for a test site

Check each line as a site owner and as another person.

1. The app covers the window, or the toolbar is hidden, also when the bars come late.
2. The Tab key never reaches a control that is out of sight.
3. SharePoint's own panels, messages, and Copilot button show over the app, and they
   work. Copilot's chat opens where a person can see it and type in it.
4. Each menu and dialog shows its Close button, with and without full screen.
5. The way out works for everyone, and the choice is kept when the page loads again.
6. "Edit this page" shows for site owners only, and it opens the page for editing.
7. While the page is being edited, every bar of SharePoint shows and works. After the
   page is saved, the app starts again, and the button turns the view on.
8. With the toolbar hidden, the site's navigation works, only the app scrolls, and no
   white strip shows above the app.
9. The app works at 400% zoom and in a window that is 320 CSS pixels wide.
10. A long screen prints in full.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Internal app patterns](internal-app-patterns.md)
- [U-M Automators Anonymous UI patterns](internal-site-patterns.md)
- [People and permissions](people-and-permissions.md)
- [SharePoint Framework overview, which says that page markup is not an API](https://learn.microsoft.com/sharepoint/dev/spfx/sharepoint-framework-overview)
- [Community list of address settings, such as `?env=WebView` and `?Mode=Edit`](https://learn.microsoft.com/microsoft-365/community/query-string-url-tricks-sharepoint-m365)
- [Community discussion about `?Mode=Edit` in an address](https://techcommunity.microsoft.com/discussions/sharepointdev/having-trouble-with-a-url-with-modeedit-on-it/3791523)
- [Community article on `Mode=Edit` and `pushState`](https://www.eliostruyf.com/check-page-mode-from-within-spfx-extensions/)
- [Microsoft Support: the chat pane opens on the right side of the screen](https://support.microsoft.com/en-us/sharepoint/copilot-in-sharepoint/ask-a-question-about-content)
- [The code of the Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)
- [The z-index numbers of Fluent UI](https://github.com/microsoft/fluentui/blob/master/packages/style-utilities/src/styles/zIndexes.ts)
- [Focus Not Obscured (Minimum), WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)
- [The inert attribute](https://developer.mozilla.org/docs/Web/HTML/Reference/Global_attributes/inert)
- [History: pushState](https://developer.mozilla.org/docs/Web/API/History/pushState)
- [The CSS selector :has()](https://developer.mozilla.org/docs/Web/CSS/:has)
