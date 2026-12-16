/*
This file is part of TrackMaster
src/app/parts/full-screen.js
Author(s): Gabriel Mongefranco; Jeremy Gluskin.
Created: 2026-12-15
Last Modified: 2026-12-15
Summary: Full screen. The app covers the whole browser window, with SharePoint's own bars behind
         it, until the person chooses "Exit full screen" or a site owner edits the page. This
         file keeps that choice, finds SharePoint's bars and its Edit button, and keeps the
         keyboard and screen readers out of the page that the app covers.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       The shell in ui.js draws the app and adds the class tm-full, and the style sheet makes an
       element with that class cover the window.
       SharePoint does not document the names of its own elements, and they can change. When this
       file does not find one, the app still works: it changes nothing, or the shell tells the
       person what to select.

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

    // The name under which the browser tab remembers that full screen is off, followed by the
    // address of the page. SharePoint draws the web part again when a person edits the page, so
    // the choice must outlive this copy of the app. It ends when the person closes the tab.
    var OFF_NAME = 'trackmaster:full-screen-off:';
    // How high the app is drawn in full screen, as the style sheet has it. It is above the
    // Microsoft 365 bar. It is just below SharePoint's Copilot button, which is at 999999, and
    // below SharePoint's own panels and notices, which are at 1000000.
    var LAYER_HEIGHT = 999998;
    // The web part's <div>, the app's own element in it, and the class of that element while it
    // covers the window.
    var MOUNT_ID = 'trackmaster-app';
    var APP = '#' + MOUNT_ID + ' .tm-app';
    var COVERING_CLASS = 'tm-full';
    var COVERING_APP = '#' + MOUNT_ID + ' .' + COVERING_CLASS;
    // How far a box may be from the top left corner of the window, and how much smaller than the
    // window it may be, in pixels, and still count as covering it. A scroll bar of the page can
    // take the second one.
    var EDGE_TOLERANCE = 2;
    var SCROLL_BAR = 24;
    // A bar at the top of the window is lower than this, in pixels. Anything higher is not a bar.
    var BAR_LIMIT = 120;
    // SharePoint opens some panes next to the page, such as Copilot's chat, and makes the page
    // narrower. Such a pane is at least this wide, in pixels. The app needs at least the second
    // width next to it, which is what a person has at 400% zoom.
    var LEAST_PANE = 180;
    var LEAST_APP = 320;
    // The attributes with which SharePoint shows, hides, or moves a part that is already on the page.
    var SHOWING_ATTRIBUTES = ['style', 'class', 'hidden'];
    // SharePoint's own elements. The first is the part of a page that scrolls, under the bars.
    // The others are the Microsoft 365 bar, the site header, and the page's toolbar.
    var SCROLLING_PART = '[data-automation-id="contentScrollRegion"]';
    var BARS = ['#SuiteNavWrapper', '#spSiteHeader', '[data-automation-id="SiteHeader"]', '#spCommandBar'];
    var TOOLBAR_ID = 'spCommandBar';
    var EDIT_BUTTON = '[data-automation-id="pageCommandBarEditButton"]';
    // An element that SharePoint has on a page only while the page is open for editing.
    var EDITED_PART = '[data-automation-id="CanvasZoneEdit"]';
    // How many elements deep the app looks for something that takes room on the page, inside an
    // element that SharePoint adds to the body for its panels.
    var PANEL_DEPTH = 3;
    // Elements that show nothing, so they need no change when the app covers the page.
    var SHOWS_NOTHING = ['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT', 'BASE', 'TITLE'];

    // True when the person turned full screen off. It is kept for the tab too, when the browser allows that.
    var isOff = readIsOff();
    // The functions to call when full screen is turned on or off.
    var listeners = [];
    // Puts the covered page back as it was, or null while the app covers nothing.
    var uncoverPage = null;
    // The bars that are still drawn over the top of the app. People can see them, so they stay in reach.
    var barsOnTop = [];
    // Stops the watch on the page, or null while nothing watches it.
    var stopWatch = null;
    // How much of the app was above the visible part of the window when the person turned full
    // screen on or off, in pixels, or null when the app has no place to put back.
    var placeToKeep = null;

    // ### The Choice ###

    // The name for this page in the browser's storage for the tab.
    function offName() {
        return OFF_NAME + window.location.pathname.toLowerCase();
    }

    // True when this tab remembers that full screen is off. A browser can refuse the storage.
    function readIsOff() {
        try { return window.sessionStorage.getItem(offName()) === '1'; } catch (refused) { return false; }
    }

    // True while the page is open for editing. The app must not cover the page then, because the
    // person needs SharePoint's buttons to save it. SharePoint adds Mode=Edit to the address.
    function pageIsBeingEdited() {
        return /[?&]mode=edit(?:&|$)/i.test(window.location.search) || document.querySelector(EDITED_PART) !== null;
    }

    // Calls every listener. A listener that throws stops nothing else.
    function tellListeners() {
        listeners.slice().forEach(function (listener) {
            try { listener(); } catch (failure) { console.error('TrackMaster: a listener of full screen failed. ' + failure); }
        });
    }

    // True when an element in the web part can cover the window. An element around the web part can
    // prevent it, such as one with a CSS transform. An empty element shows whether it works, so the
    // answer is known also while the app is in its place on the page.
    function windowIsFree() {
        var mount = document.getElementById(MOUNT_ID);
        if (!mount) { return false; }
        var sample = document.createElement('div');
        sample.className = COVERING_CLASS;
        mount.appendChild(sample);
        var box = sample.getBoundingClientRect();
        sample.remove();
        return Math.abs(box.left) <= EDGE_TOLERANCE && Math.abs(box.top) <= EDGE_TOLERANCE &&
            Math.abs(box.width - window.innerWidth) <= SCROLL_BAR && Math.abs(box.height - window.innerHeight) <= SCROLL_BAR;
    }

    /**
     * Gives the width that a pane of SharePoint takes at the right of the page, such as Copilot's
     * chat. The app leaves that part of the window free, also when it does not cover the window.
     * @returns {number} The width in pixels, which is 0 when no pane is open.
     */
    function paneWidth() {
        var region = document.querySelector(SCROLLING_PART);
        var box = region ? region.getBoundingClientRect() : null;
        var free = box && box.width > 0 ? Math.round(window.innerWidth - box.right) : 0;
        return free >= LEAST_PANE ? free : 0;
    }

    // False when a pane of SharePoint leaves too little room for the app. SharePoint's own page then
    // shows, so the person can use the pane.
    function hasRoomForApp() {
        var pane = paneWidth();
        return pane === 0 || window.innerWidth - pane >= LEAST_APP;
    }

    /**
     * Says whether the app can cover the window on this page now. It may not while the page is
     * open for editing, and it cannot when something around the web part keeps it in its place or
     * when a pane of SharePoint needs most of the window.
     * @returns {boolean} True when the person can turn full screen on.
     */
    function canCover() {
        return !pageIsBeingEdited() && hasRoomForApp() && windowIsFree();
    }

    /**
     * Says whether the app should cover the window. It should from the start, until the person
     * turns full screen off in this browser tab. It never should while the page is being edited.
     * @returns {boolean} True when the app should cover the window.
     */
    function isOn() {
        return !isOff && canCover();
    }

    /**
     * Turns full screen on or off for this page, until the person closes the browser tab.
     * @param {boolean} on True to cover the window.
     * @returns {undefined} Nothing.
     */
    function set(on) {
        notePlace();
        isOff = on !== true;
        try {
            if (isOff) { window.sessionStorage.setItem(offName(), '1'); } else { window.sessionStorage.removeItem(offName()); }
        } catch (refused) { /* The choice is then kept until the page is loaded again. */ }
        tellListeners();
    }

    /**
     * Calls a function whenever full screen is turned on or off, when the app can no longer cover
     * the window or can again, such as after the page was edited, when SharePoint's bars change
     * where the app or the content of the page starts, and when a pane next to the page opens or
     * closes. The function gets no value; it calls isOn, canCover, topOfPage, or paneWidth.
     * @param {Function} listener The function to call.
     * @returns {Function} A function that stops the calls.
     */
    function onChange(listener) {
        if (typeof listener !== 'function') { throw new Error('TrackMaster.fullScreen.onChange needs a function.'); }
        listeners.push(listener);
        if (!stopWatch) { stopWatch = watchPage(); }
        return function () {
            var index = listeners.indexOf(listener);
            if (index !== -1) { listeners.splice(index, 1); }
            if (listeners.length === 0 && stopWatch) {
                stopWatch();
                stopWatch = null;
            }
        };
    }

    // Returns a function that runs another one before the browser draws the page again. Many calls
    // before that moment run it once.
    function oncePerFrame(action) {
        var isWaiting = false;
        return function () {
            if (isWaiting) { return; }
            isWaiting = true;
            window.requestAnimationFrame(function () {
                isWaiting = false;
                action();
            });
        };
    }

    // True for an element of the app itself, or inside it.
    function isInApp(element) {
        return element.nodeType === Node.ELEMENT_NODE && element.closest('#' + MOUNT_ID) !== null;
    }

    // Calls a function when a part of the page around the app arrives, leaves, shows, hides, or has
    // moved, and when the window changes size. It returns the function that stops the calls. What
    // happens inside the app changes nothing for the page, and leaving it out keeps the app from
    // answering its own changes without end.
    function onPageChange(action) {
        function onMoved(event) { if (!isInApp(event.target)) { action(); } }
        // The page also gets narrower without any of these events, when a script moves a pane.
        var sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(action) : null;
        var watchedPart = null;
        function watchSize() {
            var region = document.querySelector(SCROLLING_PART);
            if (!sizes || region === watchedPart) { return; }
            sizes.disconnect();
            if (region) { sizes.observe(region); }
            watchedPart = region;
        }
        var watcher = new MutationObserver(function (records) {
            watchSize();
            if (records.some(function (record) { return record.target.isConnected && !isInApp(record.target); })) { action(); }
        });
        watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: SHOWING_ATTRIBUTES });
        window.addEventListener('resize', action);
        document.addEventListener('transitionend', onMoved);
        document.addEventListener('animationend', onMoved);
        watchSize();
        return function () {
            watcher.disconnect();
            if (sizes) { sizes.disconnect(); }
            window.removeEventListener('resize', action);
            document.removeEventListener('transitionend', onMoved);
            document.removeEventListener('animationend', onMoved);
        };
    }

    // Watches the page for as long as someone listens, and returns the function that stops it.
    // SharePoint opens a page for editing without loading it again and without an event that says
    // so, and it draws some of its bars seconds after the app starts.
    function watchPage() {
        var couldCover = canCover();
        var lastTop = topOfPage();
        var lastPane = paneWidth();
        var isStopped = false;
        var stop = onPageChange(oncePerFrame(function () {
            if (isStopped) { return; }
            var canCoverNow = canCover();
            var top = topOfPage();
            var pane = paneWidth();
            if (canCoverNow === couldCover && top === lastTop && pane === lastPane) { return; }
            // A pane can push the app back into the page, and the person was reading something in it.
            if (canCoverNow !== couldCover && !pageIsBeingEdited()) { notePlace(); }
            couldCover = canCoverNow;
            lastTop = top;
            lastPane = pane;
            // SharePoint needs its page back at once when a person edits it.
            if (!canCoverNow && uncoverPage) { uncoverPage(); }
            tellListeners();
        }));
        return function () {
            isStopped = true;
            stop();
        };
    }

    // ### The Place of the App in the Window ###

    // Returns the bars in a list of elements that are drawn at one point of the window, from the
    // highest one down to the app. A bar is as wide as the window. A notice is not, and the first
    // row of a panel is not a bar either, because the panel around it is high. A bar can draw
    // something below its own box, such as a shadow or a second line of text, and that does not count.
    // A bar can get narrower with the page. right is the width of a pane next to the page.
    function barsAbove(layer, drawn, y, right) {
        var bars = [];
        for (var i = 0; i < drawn.length && !layer.contains(drawn[i]); i++) {
            var box = drawn[i].getBoundingClientRect();
            var isBar = box.top <= y && box.bottom > y && box.width >= window.innerWidth - right - SCROLL_BAR;
            for (var node = drawn[i]; isBar && node && !node.contains(layer); node = node.parentElement) {
                isBar = node.getBoundingClientRect().height < BAR_LIMIT;
            }
            if (isBar && !drawn[i].contains(layer)) { bars.push(drawn[i]); }
        }
        return bars;
    }

    // Finds how much of the top of the window something else still covers while the app is in full
    // screen, such as a bar of the organization's own. The app then starts below it. Returns null
    // when the browser cannot say, because a dialog is open that keeps everything else out of reach.
    // right is the width of a pane next to the app.
    function coveredTop(layer, right) {
        var below = 0;
        var bars = [];
        var isKnown = true;
        var ownTop = layer.style.top;
        var scrolled = layer.scrollTop;
        // With the app at the top of the window, what is behind it is never drawn above it.
        if (ownTop) { layer.style.top = '0px'; }
        while (isKnown && below < BAR_LIMIT) {
            var y = below + EDGE_TOLERANCE;
            var drawn = document.elementsFromPoint(Math.round((window.innerWidth - right) / 2), y);
            isKnown = drawn.indexOf(layer) !== -1;
            var found = isKnown ? barsAbove(layer, drawn, y, right) : [];
            if (found.length === 0) { break; }
            // A second bar can be right under the first one, so the next search is below them. Each bar
            // reaches below the point of this search, so the search always moves down and ends.
            below = Math.max.apply(null, found.map(function (bar) { return Math.ceil(bar.getBoundingClientRect().bottom); }));
            bars = bars.concat(found);
        }
        if (ownTop) {
            layer.style.top = ownTop;
            // The browser changes how far the app is scrolled when the app gets taller for a moment.
            if (layer.scrollTop !== scrolled) { layer.scrollTop = scrolled; }
        }
        if (!isKnown) { return null; }
        barsOnTop = bars;
        return below;
    }

    /**
     * Finds where a part of the app that stays in one place of the window, such as the side
     * panel, can start. While the app does not cover the window, that is where the content of
     * the page starts, because SharePoint draws its bars over such a part. In full screen it is
     * the top of the app.
     * @returns {number} The distance from the top of the window in pixels, which is 0 when
     *     nothing is in the way.
     */
    function topOfPage() {
        var layer = document.querySelector(COVERING_APP);
        if (layer) { return Math.max(0, Math.round(layer.getBoundingClientRect().top)); }
        var region = document.querySelector(SCROLLING_PART);
        if (region) { return Math.max(0, Math.round(region.getBoundingClientRect().top)); }
        return BARS.reduce(function (top, selector) {
            var bar = document.querySelector(selector);
            return bar ? Math.max(top, Math.round(bar.getBoundingClientRect().bottom)) : top;
        }, 0);
    }

    // ### The Person's Place in a Long Screen ###

    // In full screen the app's own element scrolls, and otherwise a part of the page does. Notes how
    // much of the app is above what the person sees, before full screen changes.
    function notePlace() {
        var app = document.querySelector(APP);
        if (!app) { return; }
        var isCovering = app.classList.contains(COVERING_CLASS);
        placeToKeep = isCovering ? app.scrollTop : Math.max(0, topOfPage() - app.getBoundingClientRect().top);
    }

    /**
     * Scrolls the app to the place that the person saw before they turned full screen on or off.
     * The shell calls it after the app has its new place. It does nothing when the person did not
     * turn full screen on or off.
     * @param {Element} app The app's own element.
     * @returns {undefined} Nothing.
     */
    function keepPlace(app) {
        var place = placeToKeep;
        placeToKeep = null;
        if (place === null || !document.contains(app)) { return; }
        if (app.classList.contains(COVERING_CLASS)) {
            app.scrollTop = place;
        } else if (place > 0 || app.getBoundingClientRect().top < topOfPage()) {
            var scroller = document.querySelector(SCROLLING_PART) || document.scrollingElement;
            scroller.scrollTop += app.getBoundingClientRect().top - topOfPage() + place;
        }
    }

    // ### The Page That the App Covers ###

    // True when something around an element keeps it from being drawn above the app, whatever its
    // own z-index says. The parts of such an element are stacked among themselves only.
    function isHeldDown(element, layer) {
        for (var node = element.parentElement; node && !node.contains(layer); node = node.parentElement) {
            var style = window.getComputedStyle(node);
            if (style.position === 'fixed' || style.position === 'sticky' || (style.position !== 'static' && style.zIndex !== 'auto') ||
                style.transform !== 'none' || style.filter !== 'none' || style.opacity !== '1' || style.isolation === 'isolate') { return true; }
        }
        return false;
    }

    // Returns the elements of the page that people can see while the app covers it, at any depth. They
    // are drawn above the app: SharePoint's own panels and notices, the see-through layer with its
    // Copilot button, and an open dialog or popover, which the browser itself draws above the whole
    // page. Or they are next to the app, where right is the width of a pane at the right.
    function inView(layer, right) {
        var found = [];
        // A pane that still slides in from outside the window counts too.
        function isNextToApp(element) {
            var box = element.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= window.innerWidth - right - EDGE_TOLERANCE;
        }
        function search(element) {
            if (element === layer) { return; }
            if (right > 0 && isNextToApp(element)) {
                found.push(element);
                return;
            }
            if (parseInt(window.getComputedStyle(element).zIndex, 10) > LAYER_HEIGHT && !isHeldDown(element, layer)) {
                found.push(element);
                return;
            }
            Array.prototype.forEach.call(element.children, search);
        }
        Array.prototype.forEach.call(document.body.children, search);
        [':modal', ':popover-open'].forEach(function (state) {
            // A browser that does not know one of the two names refuses it.
            try { found = found.concat(Array.prototype.slice.call(document.querySelectorAll(state))); } catch (unknown) { return; }
        });
        return found;
    }

    // True when an element, or one inside it down to a depth, takes room on the page. An element
    // with nothing in it can still have a place on the page, with a width and no height.
    function takesRoom(element, depth) {
        var box = element.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) { return true; }
        return depth > 0 && Array.prototype.some.call(element.children, function (child) { return takesRoom(child, depth - 1); });
    }

    /**
     * Keeps the keyboard and screen readers out of everything that the app covers. Without it,
     * the Tab key would move through SharePoint's bars behind the app, where nobody sees the
     * focus. It gives each covered element the browser's inert attribute, and removes the
     * attribute when the app no longer covers the page or is no longer on it. SharePoint's own
     * panels and notices and its Copilot button show above the app, so they are left alone, also
     * when one opens in an element that was covered. So is an element right inside the body with text alone in it,
     * because a screen reader reads SharePoint's announcements from there. An element that
     * SharePoint adds later gets the attribute when it arrives.
     *
     * It also finds where the app must start, because a bar of the organization's own can be
     * drawn above the app. Such a bar can arrive late, and it can go away.
     * @param {Element} layer The app's own element, with the class tm-full.
     * @param {Function} onTop Called with the height in pixels that such a bar covers, at the
     *     start and each time it changes. It is 0 when nothing is over the app.
     * @returns {Function} A function that puts the page back as it was. It can be called twice.
     */
    function cover(layer, onTop) {
        var changed = [];
        // What people see above the app and next to it: the bars at its top, and SharePoint's
        // panels, panes, and buttons.
        var seen = [];
        var top = null;
        // A control that had the keyboard focus when its part got covered. A pane can take the focus
        // a moment before the page makes room for it.
        var lostFocus = null;
        var isDone = false;

        // Gives inert to every element next to the app and next to each element around it.
        function coverAll() {
            for (var inside = layer; inside && inside !== document.body; inside = inside.parentElement) {
                var siblings = inside.parentElement ? inside.parentElement.children : [];
                for (var i = 0; i < siblings.length; i++) {
                    if (siblings[i] !== inside) { coverOne(siblings[i]); }
                }
            }
        }

        // Takes inert away from an element that got it here.
        function release(element) {
            var index = changed.indexOf(element);
            if (index === -1) { return; }
            element.inert = false;
            changed.splice(index, 1);
            if (!lostFocus || !element.contains(lostFocus)) { return; }
            if (document.activeElement === document.body) { lostFocus.focus({ preventScroll: true }); }
            lostFocus = null;
        }

        // Gives inert to one element, or takes it away again when a panel opened in the element.
        function coverOne(element) {
            if (SHOWS_NOTHING.indexOf(element.tagName) !== -1) { return; }
            if (seen.indexOf(element) !== -1) {
                release(element);
                return;
            }
            // What people see can be a small part of something that is covered, such as the site
            // header. Only that part stays in reach then.
            if (seen.some(function (part) { return element.contains(part); })) {
                release(element);
                Array.prototype.forEach.call(element.children, coverOne);
                return;
            }
            // SharePoint puts its panels and its announcements into elements right inside the body.
            var isHolder = element.parentElement === document.body && ((element.childElementCount === 0 && element.tabIndex < 0) || !takesRoom(element, PANEL_DEPTH));
            if (isHolder || element.inert === true) { return; }
            // At the start, the shell moves the focus into the app.
            if (top !== null && element.contains(document.activeElement)) { lostFocus = document.activeElement; }
            element.inert = true;
            changed.push(element);
        }

        // What people can see is found first, because it stays in reach. A bar can arrive inside a
        // part that is covered, and the browser does not find what is inert, so such a part is not
        // inert while the app looks for the bars.
        function update() {
            if (isDone) { return; }
            var right = hasRoomForApp() ? paneWidth() : 0;
            var parts = inView(layer, right);
            changed.filter(function (element) {
                return parts.some(function (part) { return element.contains(part); });
            }).forEach(release);
            var newTop = coveredTop(layer, right);
            seen = barsOnTop.concat(parts);
            coverAll();
            if (newTop === null) { newTop = top === null ? 0 : top; }
            if (newTop === top) { return; }
            top = newTop;
            onTop(top);
            tellListeners();
        }

        function undo() {
            if (isDone) { return; }
            isDone = true;
            watcher.disconnect();
            stopUpdates();
            changed.forEach(function (element) { element.inert = false; });
            changed = [];
            if (uncoverPage === undo) { uncoverPage = null; }
        }

        // The web part removes the app's element when the page is opened for editing, and SharePoint
        // needs its page back then, without a wait for the next frame.
        var watcher = new MutationObserver(function () {
            if (!document.contains(layer)) { undo(); }
        });

        if (uncoverPage) { uncoverPage(); }
        uncoverPage = undo;
        var stopUpdates = onPageChange(oncePerFrame(update));
        watcher.observe(document.body, { childList: true, subtree: true });
        update();
        return undo;
    }

    // ### SharePoint's Edit Button ###

    // True for a button whose name is Edit and nothing more. The site header can have a button
    // named "Edit navigation", which is not the one for the page. An icon next to the name can be a
    // letter of an icon font, from the range that Unicode keeps for private use.
    function isNamedEdit(element) {
        var name = String(element.getAttribute('aria-label') || element.textContent || '').replace(/[\uE000-\uF8FF]/g, '');
        return /^edit$/i.test(name.trim());
    }

    // Returns the first button in a part of the page that passes a test, is in view, and is not
    // the app's own.
    function findButton(part, test) {
        var buttons = part.querySelectorAll('button, [role="button"], [role="menuitem"], a');
        for (var i = 0; i < buttons.length; i++) {
            if (buttons[i].getClientRects().length > 0 && !buttons[i].closest('#trackmaster-app') && test(buttons[i])) { return buttons[i]; }
        }
        return null;
    }

    // Returns SharePoint's Edit button for the page, or null. A button named Edit in another place
    // is not it, because the site's own navigation has one too, and so can another web part.
    function editButton() {
        var toolbar = document.getElementById(TOOLBAR_ID);
        return (toolbar && findButton(toolbar, isNamedEdit)) ||
            findButton(document, function (button) { return button.matches(EDIT_BUTTON); });
    }

    /**
     * Opens the page for editing. It turns full screen off first and then selects SharePoint's
     * own Edit button. SharePoint decides whether the person may edit the page.
     * @returns {boolean} True when the Edit button was found and selected. Otherwise the app
     *     tells the person where the button is.
     */
    function editPage() {
        set(false);
        if (uncoverPage) { uncoverPage(); }
        var button = editButton();
        if (!button) { return false; }
        button.click();
        return true;
    }

    TrackMaster.fullScreen = {
        canCover: canCover,
        isOn: isOn,
        set: set,
        onChange: onChange,
        keepPlace: keepPlace,
        topOfPage: topOfPage,
        paneWidth: paneWidth,
        cover: cover,
        editPage: editPage
    };
})();
