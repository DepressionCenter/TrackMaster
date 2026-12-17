/*
This file is part of TrackMaster
tests/local-site.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The local server for the local test page of the TrackMaster app. It answers the way a SharePoint
         site does: a page that holds the markup from dist/SitePages/trackmaster.html.txt, the files
         of dist/SiteAssets, and the app's requests to SharePoint, which the one stand-in for
         SharePoint in src/spdev/tests/sharepoint-stand-in.js answers from made-up rows and a made-up
         signed-in person. It also serves the parts page, which adds the screen of tests/parts-page.js
         to the app. A page can have pretend SharePoint bars around the app, from
         tests/sharepoint-bars.js, so that full screen can be tried. The pages are sent with a Content Security Policy that blocks inline scripts, as
         SharePoint Online does. The automated checks use it through Playwright, and a person can open
         it in a browser. Every name and address here is made up.
Notes: See README file for documentation and full license information.
       Run the build first, because the local server serves the files in dist/.
       Usage, from the top folder of the repository, to look at the app in your own browser:
         node tests/local-site.js [port]
       Then open the address it prints. The port is 8377 unless you give another one.
       Nothing here is uploaded to a SharePoint site, and nothing is sent to the internet.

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

'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { createStandIn, MASKS, GRAPH_ORIGIN } = require('../src/spdev/tests/sharepoint-stand-in.js');

// ### Load Configuration ###
// The automated checks open the site at this made-up address. Playwright answers every request
// to it from this file, so nothing is sent to the internet.
const TENANT_ORIGIN = 'https://contoso.sharepoint.com';
const SITE_PATH = '/sites/example-site';
const SITE_URL = TENANT_ORIGIN + SITE_PATH;
const PAGE_PATH = SITE_PATH + '/SitePages/trackmaster.aspx';
const PAGE_URL = TENANT_ORIGIN + PAGE_PATH;
// The parts page: the same app, with one more screen that shows each shared part with made-up
// data. Its script is tests/parts-page.js, which is never in dist/.
const PARTS_PAGE_PATH = SITE_PATH + '/SitePages/parts.aspx';
const PARTS_PAGE_URL = TENANT_ORIGIN + PARTS_PAGE_PATH;
const PARTS_SCRIPT_PATH = SITE_PATH + '/_pretend/parts-page.js';
const PARTS_SCRIPT_FILE = path.join(__dirname, 'parts-page.js');
// The style sheet of the parts page alone: the grid of icons and the room between the parts.
const PARTS_STYLE_PATH = SITE_PATH + '/_pretend/parts-page.css';
const PARTS_STYLE = [
    '#trackmaster-app .tm-parts-section { padding-top: 1rem; border-top: 1px solid #c9d3dc; }',
    '#trackmaster-app .tm-parts-section > * + * { margin-top: 0.75rem; }',
    '#trackmaster-app .tm-parts-grid { margin-top: 1rem; }',
    '#trackmaster-app .tm-parts-grid > * + * { margin-top: 0.5rem; }',
    '#trackmaster-app .tm-parts-icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: 0.5rem; }',
    '#trackmaster-app .tm-parts-icons li { display: flex; align-items: center; gap: 0.5rem; padding: 0.25rem 0.5rem; border: 1px solid #c9d3dc; border-radius: 4px; font-size: 0.875rem; }',
    ''
].join('\n');
const ASSETS_PATH = SITE_PATH + '/SiteAssets/';
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const DEFAULT_PORT = 8377;
// The script and the style sheet of the pretend SharePoint bars, which are never in dist/.
const BARS_SCRIPT_PATH = SITE_PATH + '/_pretend/sharepoint-bars.js';
const BARS_SCRIPT_FILE = path.join(__dirname, 'sharepoint-bars.js');
const BARS_STYLE_PATH = SITE_PATH + '/_pretend/sharepoint-bars.css';
const BARS_STYLE = [
    'html, body { height: 100%; }',
    'body { display: flex; flex-direction: column; overflow: hidden; }',
    '#SuiteNavWrapper, #spSiteHeader, #spCommandBar { flex: none; box-sizing: border-box; display: flex; align-items: center; gap: 1rem; padding: 0 1rem; }',
    '#SuiteNavWrapper { position: relative; z-index: 900; height: 48px; background: #00274c; color: #ffffff; }',
    '#spSiteHeader { min-height: 64px; border-bottom: 1px solid #d0d0d0; }',
    '#spSiteHeader p { padding: 0; font-weight: bold; }',
    '#spCommandBar { min-height: 44px; border-bottom: 1px solid #d0d0d0; }',
    '.pretend-scroll { flex: 1 1 auto; overflow: auto; }',
    // A pane next to the page, under the bar at the top, which makes the rest of the page narrower.
    '.pretend-pane { position: fixed; top: 48px; right: 0; bottom: 0; box-sizing: border-box; width: 340px; padding: 1rem; background: #ffffff; border-left: 1px solid #555555; }',
    '.pretend-narrower #spSiteHeader, .pretend-narrower #spCommandBar, .pretend-narrower .pretend-scroll { margin-right: 340px; }',
    '.pretend-panel { position: fixed; top: 0; right: 0; bottom: 0; width: 20rem; padding: 1rem; background: #ffffff; border-left: 1px solid #555555; z-index: 1000000; }',
    ''
].join('\n');
// Stricter than SharePoint Online, which also allows eval. A script or a style sheet runs only when
// it is a file on the site's own address. Inline scripts, inline handlers, and <style> elements do not.
// img-src 'self' allows a person's picture, which is on SharePoint's own picture page on the same host.
const CONTENT_SECURITY_POLICY = "default-src 'self'; script-src 'self'; style-src 'self'; " +
    "img-src 'self' data:; object-src 'none'; base-uri 'self'";
// A page whose check gives it a token for Microsoft Graph may also send requests there. Playwright
// answers them. The local server for a person never allows them, because nothing would answer.
const GRAPH_POLICY = "; connect-src 'self' " + GRAPH_ORIGIN;
const PAGE_LOADER_PATH = SITE_PATH + '/_pretend/page-loader.js';
// The number that the web part adds to the address of a script, as ?pnp=.
const WEB_PART_STAMP = '1765459200000';
const CONTENT_TYPES = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.txt': 'text/plain; charset=utf-8'
};
// The two kinds of address that the stand-in for SharePoint answers: the REST service, and
// SharePoint's own picture page.
const SHAREPOINT_PATHS = ['/_api/', '/_layouts/15/userphoto.aspx'];
// The made-up list that a person finds on the site when they start the local server themselves.
const EXAMPLE_LIST = 'tmExample';
// The largest body of a request that the local server reads, in bytes. The app's own requests are far smaller.
const BODY_MAX_BYTES = 1048576;

// ### Build the Page ###

// Gives what Microsoft Graph and the page's token do for the stand-in of a check, or null for a
// page with no stand-in in its options.
function graphSettingsOf(options) {
    return options && options.standIn ? options.standIn.settings.graph : null;
}

// The script that gives the page window.moduleLoaderPromise, through which a script can ask for a
// token, as a page of a real site did. A page can also reload itself when it is asked.
function pageLoaderScript(standIn) {
    const endings = {
        works: 'return Promise.resolve(' + JSON.stringify(standIn.graphToken()) + ');',
        refused: 'return Promise.reject(new Error(\'login_required\'));',
        silent: 'return new Promise(function () {});',
        reloads: 'window.location.reload(); return new Promise(function () {});'
    };
    return 'window.moduleLoaderPromise = Promise.resolve({ context: { aadTokenProviderFactory: { getTokenProvider: function () {\n' +
        '    return Promise.resolve({ getToken: function () { ' + endings[standIn.settings.graph.pageToken] + ' } });\n} } } });\n';
}

// Returns the markup from dist/SitePages/trackmaster.html.txt without its leading comment, the way
// the web part puts it on the page: with ?pnp= and a number added to the address of the script.
function webPartMarkup() {
    const pasted = fs.readFileSync(path.join(DIST_DIR, 'SitePages', 'trackmaster.html.txt'), 'utf8');
    const withoutComment = pasted.replace(/^\s*<!--[\s\S]*?-->\s*/, '');
    return withoutComment.replace(/(<script src="[^"?]+)(")/g, '$1?pnp=' + WEB_PART_STAMP + '$2');
}

/**
 * Builds the local test page, which is in the place of /SitePages/trackmaster.aspx.
 * @param {Object} [options]
 * @param {boolean} [options.moduleLoader] True to give the page a module loader with define.amd,
 *     as a SharePoint page has. A library in module form then needs the app to hide it.
 * @param {boolean} [options.runTwice] True to put the web part's script tag on the page twice,
 *     because the web part can run the file again for the same element.
 * @param {boolean} [options.pageObject] True to give the page window._spPageContextInfo with
 *     webAbsoluteUrl, as some SharePoint pages have. By default the page has no such object,
 *     as some modern pages do not.
 * @param {boolean} [options.partsPage] True for the parts page, which also loads
 *     tests/parts-page.js and its own style sheet after the web part's markup.
 * @param {boolean} [options.bars] True to put pretend SharePoint bars around the app: the
 *     Microsoft 365 bar, the site header with its navigation, the page's toolbar with an Edit
 *     button, which arrives a moment late, and a comment box under the app.
 * @returns {string} The page's markup.
 */
function pageMarkup(options) {
    const opts = options || {};
    const markup = webPartMarkup();
    const scriptTag = (/<script src="[^"]+"><\/script>/.exec(markup) || [''])[0];
    const graph = graphSettingsOf(opts);
    return [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<title>' + (opts.partsPage ? 'parts' : 'trackmaster') + ' - Example Site</title>',
        '<link rel="stylesheet" href="' + SITE_PATH + '/_pretend/page.css">',
        opts.partsPage ? '<link rel="stylesheet" href="' + PARTS_STYLE_PATH + '">' : '',
        opts.bars ? '<link rel="stylesheet" href="' + BARS_STYLE_PATH + '">' : '',
        opts.moduleLoader ? '<script src="' + SITE_PATH + '/_pretend/module-loader.js"></script>' : '',
        graph && graph.pageToken !== 'none' ? '<script src="' + PAGE_LOADER_PATH + '"></script>' : '',
        // The page's policy blocks a script written into the page, so the object comes from a file.
        opts.pageObject ? '<script src="' + SITE_PATH + '/_pretend/page-object.js"></script>' : '',
        '</head>',
        '<body>',
        opts.bars ? '<div id="SuiteNavWrapper"><button type="button">App launcher</button><span>SharePoint</span></div>' : '',
        opts.bars ? '<header id="spSiteHeader"><p>Example Site</p><nav aria-label="Site"><a href="#site-home">Site home</a> ' +
            '<button type="button">Edit navigation</button></nav></header>' : '<header><p>Example Site</p></header>',
        opts.bars ? '<div id="spCommandBar" role="menubar" aria-label="Page"></div>' : '',
        opts.bars ? '<div class="pretend-scroll" data-automation-id="contentScrollRegion">' : '',
        // A SharePoint page has its own main region, and the web part is inside it.
        '<main>',
        '<div data-pretend="modern-script-editor">',
        markup,
        opts.runTwice ? scriptTag : '',
        '</div>',
        opts.partsPage ? '<script src="' + PARTS_SCRIPT_PATH + '"></script>' : '',
        '</main>',
        opts.bars ? '<section aria-label="Comments"><label for="pretend-comment">Comment</label> <input id="pretend-comment"></section></div>' : '',
        // SharePoint puts its panels into an element like this one, which is empty until a panel opens.
        opts.bars ? '<div id="pretend-layout"><p hidden>Another part of the page</p></div>' : '',
        opts.bars ? '<div id="pretend-panels"></div><script src="' + BARS_SCRIPT_PATH + '"></script>' : '',
        '</body>',
        '</html>'
    ].join('\n');
}

// ### Answer Requests ###

function textAnswer(status, contentType, body) {
    return {
        status: status,
        headers: {
            'Content-Type': contentType,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
        },
        body: body
    };
}

// The page SharePoint sends, with HTTP 404, for a file that is not there.
function notFound() {
    return textAnswer(404, 'text/html; charset=utf-8',
        '<!DOCTYPE html><html lang="en"><head><title>Not found</title></head><body><p>404 FILE NOT FOUND</p></body></html>');
}

/**
 * Answers one request for the page or for one of the app's files. It answers no request to
 * SharePoint itself. answerSharePoint does that.
 * @param {string} requestPath The path and query of the request, such as
 *     /sites/example-site/SiteAssets/scripts/trackmaster.js?pnp=1.
 * @param {Object} [options] The options of pageMarkup.
 * @returns {{status: number, headers: Object, body: (string|Buffer)}} The answer.
 */
function answer(requestPath, options) {
    const address = new URL(requestPath, TENANT_ORIGIN);
    const pathname = decodeURIComponent(address.pathname);

    if (pathname === PAGE_PATH || pathname === PARTS_PAGE_PATH) {
        const pageOptions = Object.assign({}, options, { partsPage: pathname === PARTS_PAGE_PATH });
        const page = textAnswer(200, 'text/html; charset=utf-8', pageMarkup(pageOptions));
        const graph = graphSettingsOf(options);
        const asksGraph = !!graph && (graph.pageToken !== 'none' || graph.sharePointToken);
        page.headers['Content-Security-Policy'] = CONTENT_SECURITY_POLICY + (asksGraph ? GRAPH_POLICY : '');
        return page;
    }
    if (pathname === SITE_PATH + '/_pretend/page.css') {
        return textAnswer(200, 'text/css', 'body { margin: 0; font-family: sans-serif; }\nheader p { margin: 0; padding: 8px 16px; }\n');
    }
    if (pathname === PAGE_LOADER_PATH && graphSettingsOf(options)) {
        return textAnswer(200, 'application/javascript', pageLoaderScript(options.standIn));
    }
    if (pathname === PARTS_STYLE_PATH) {
        return textAnswer(200, 'text/css', PARTS_STYLE);
    }
    if (pathname === PARTS_SCRIPT_PATH) {
        return textAnswer(200, 'application/javascript', fs.readFileSync(PARTS_SCRIPT_FILE));
    }
    if (pathname === BARS_STYLE_PATH) {
        return textAnswer(200, 'text/css', BARS_STYLE);
    }
    if (pathname === BARS_SCRIPT_PATH) {
        return textAnswer(200, 'application/javascript', fs.readFileSync(BARS_SCRIPT_FILE));
    }
    if (pathname === SITE_PATH + '/_pretend/module-loader.js') {
        // A SharePoint page has a module loader. This one records what registers with it. It also sets
        // define.amd again every few milliseconds, because another script on a SharePoint page can put
        // it back at any time, which is why the app cannot hide it by setting it once.
        return textAnswer(200, 'application/javascript',
            'window.define = function () { window.pretendDefineCalls = (window.pretendDefineCalls || 0) + 1; };\n' +
            'window.define.amd = { pretend: true };\n' +
            'setInterval(function () { try { window.define.amd = { pretend: true }; } catch (cannotSet) { /* Stays as it is. */ } }, 5);\n');
    }
    if (pathname === SITE_PATH + '/_pretend/page-object.js') {
        // The site address is on the host the page is open on, which is the made-up host in the
        // automated checks and this computer when a person starts the local server.
        return textAnswer(200, 'application/javascript',
            'window._spPageContextInfo = { webAbsoluteUrl: window.location.origin + \'' + SITE_PATH + '\' };\n');
    }
    if (pathname.indexOf(ASSETS_PATH) === 0) {
        // Only scripts/<name> and styles/<name>, with a plain file name, so no request can leave dist/.
        const parts = pathname.slice(ASSETS_PATH.length).split('/');
        const folderIsKnown = parts[0] === 'scripts' || parts[0] === 'styles';
        if (parts.length !== 2 || !folderIsKnown || !/^[A-Za-z0-9._-]+$/.test(parts[1]) || parts[1].indexOf('..') !== -1) {
            return notFound();
        }
        const filePath = path.join(DIST_DIR, 'SiteAssets', parts[0], parts[1]);
        const contentType = CONTENT_TYPES[path.extname(parts[1])];
        if (!contentType || !fs.existsSync(filePath)) { return notFound(); }
        return textAnswer(200, contentType, fs.readFileSync(filePath));
    }
    return notFound();
}

/**
 * Says whether a request is one that SharePoint itself answers, and not a page or a file.
 * @param {string} pathname The path of the request, without its query.
 * @returns {boolean} True for the REST service and for SharePoint's own picture page.
 */
function isForSharePoint(pathname) {
    const lower = pathname.toLowerCase();
    return SHAREPOINT_PATHS.some(function (part) { return lower.indexOf(part) !== -1; });
}

/**
 * Answers one request to SharePoint with the stand-in.
 * @param {Object} standIn A stand-in from createStandIn in src/spdev/tests/sharepoint-stand-in.js.
 * @param {Object} request
 * @param {string} request.method GET or POST.
 * @param {string} request.url The full address of the request.
 * @param {Object} [request.headers] The headers of the request.
 * @param {string} [request.body] The body of the request, as text.
 * @param {string} [localOrigin] The address the page is really open on, such as
 *     http://127.0.0.1:8377, when that is not the made-up host. The stand-in knows only the
 *     made-up host, so the request is given to it as a request to that host. The made-up host
 *     in a JSON answer is then written as the local address, because the shared SharePoint
 *     library accepts a site address only on the host the page is open on.
 * @returns {{status: number, headers: Object, body: (string|Buffer)}} The answer.
 */
function answerSharePoint(standIn, request, localOrigin) {
    const asked = new URL(request.url);
    const url = localOrigin ? TENANT_ORIGIN + asked.pathname + asked.search : request.url;
    const result = standIn.answer({ method: request.method, url: url, headers: request.headers || {}, body: request.body || '' });
    const headers = Object.assign({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, result.headers);
    let body = result.body;
    const isJson = String(result.headers['Content-Type'] || '').indexOf('application/json') === 0;
    if (localOrigin && isJson && typeof body === 'string') { body = body.split(TENANT_ORIGIN).join(localOrigin); }
    return { status: result.status, headers: headers, body: body };
}

/**
 * Opens the local test page in a Playwright page. Playwright answers every request itself:
 * requests to the made-up site get the answers above, requests to SharePoint get the answers
 * of the stand-in, and every other request is stopped.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @param {Object} [options] The options of pageMarkup, and these.
 * @param {Object} [options.standIn] A stand-in that the check created with createStandIn, so
 *     that the check can choose the signed-in person and the lists. The default is a new one.
 * @param {boolean} [options.open] False to set up the answers without opening the page.
 * @param {boolean} [options.parts] True to open the parts page in place of the app's page.
 * @param {string} [options.hash] The hash to open the page with, such as #tm/people.
 * @returns {Promise<Object>} The stand-in that answers the page's requests to SharePoint.
 */
async function openLocalSite(page, options) {
    const opts = options || {};
    const standIn = opts.standIn || createStandIn();
    await page.route('**/*', function (route) { return route.abort(); });
    await page.route(TENANT_ORIGIN + '/**', function (route) {
        const request = route.request();
        const address = new URL(request.url());
        const result = isForSharePoint(address.pathname) ?
            answerSharePoint(standIn, {
                method: request.method(), url: request.url(), headers: request.headers(), body: request.postData() || ''
            }) :
            answer(address.pathname + address.search, Object.assign({}, opts, { standIn: standIn }));
        return route.fulfill({ status: result.status, headers: result.headers, body: result.body });
    });
    await page.route(GRAPH_ORIGIN + '/**', function (route) {
        const request = route.request();
        const result = standIn.answer({ method: request.method(), url: request.url(), headers: request.headers(), body: '' });
        return route.fulfill({ status: result.status, headers: result.headers, body: result.body });
    });
    if (opts.open !== false) {
        const target = (opts.parts ? PARTS_PAGE_URL : PAGE_URL) + (opts.hash || '');
        // A browser that is already on the page treats a new hash as a change inside the page, so
        // the page is left first, and the app then starts again with this stand-in.
        if (page.url().split('#')[0] === target.split('#')[0]) { await page.goto('about:blank'); }
        await page.goto(target);
    }
    return standIn;
}

// ### Serve the Site to a Person ###

// Reads the body of a request to the local server, as text. Resolves with null for a body
// that is larger than the local server reads.
function readBody(request) {
    return new Promise(function (resolve, reject) {
        const chunks = [];
        let size = 0;
        request.on('data', function (chunk) {
            size += chunk.length;
            if (size <= BODY_MAX_BYTES) { chunks.push(chunk); }
        });
        request.on('end', function () { resolve(size > BODY_MAX_BYTES ? null : Buffer.concat(chunks).toString('utf8')); });
        request.on('error', reject);
    });
}

/**
 * Serves the same answers over HTTP on this computer only, for a person to look at. One stand-in
 * for SharePoint answers the app's requests, so a row that the person adds stays until the
 * local server stops. The made-up site has one list, with three rows.
 * @param {number} port The port to listen on, or 0 for any port that is free.
 * @returns {Promise<{pageAddress: string, partsAddress: string, person: string, list: string, rowCount: number, close: Function}>}
 *     The address to open in a browser, the address of the parts page, the display name of the
 *     made-up signed-in person, the address of the made-up list after the site address, how
 *     many rows it has, and a function that stops the local server and returns a promise.
 * @throws {Error} The promise is rejected when the local server cannot listen on the port.
 */
function serve(port) {
    // Set once the local server listens, because port 0 becomes a real port only then.
    let localOrigin = '';
    // The person has Full Control, so the tools for site owners, such as List setup, can be tried too.
    const standIn = createStandIn({ siteMask: MASKS.fullControl });
    const exampleRows = [{ Title: 'First example row', Status: 'New' }, { Title: 'Second example row', Status: 'Done' },
        { Title: 'Third example row', Status: 'New' }];
    standIn.addList('/Lists/' + EXAMPLE_LIST, { columns: ['Title', 'Status'], rows: exampleRows });

    const server = http.createServer(async function (request, response) {
        let result;
        try {
            const address = new URL(request.url || '/', localOrigin);
            if (isForSharePoint(address.pathname)) {
                // The body of a POST arrives after its headers, so it is read before the stand-in answers.
                const body = await readBody(request);
                result = body === null ?
                    textAnswer(413, 'text/plain; charset=utf-8', 'The body of the request is too large for the local server.') :
                    answerSharePoint(standIn, { method: request.method, url: address.href, headers: request.headers, body: body },
                        localOrigin);
            } else {
                result = answer(request.url || '/', { moduleLoader: true, bars: true });
            }
        } catch (problem) {
            result = notFound();
        }
        response.writeHead(result.status, result.headers);
        response.end(result.body);
    });
    return new Promise(function (resolve, reject) {
        server.on('error', reject);
        server.listen(port, '127.0.0.1', function () {
            localOrigin = 'http://127.0.0.1:' + server.address().port;
            resolve({
                pageAddress: localOrigin + PAGE_PATH,
                partsAddress: localOrigin + PARTS_PAGE_PATH,
                person: standIn.person.Title,
                list: '/Lists/' + EXAMPLE_LIST,
                rowCount: exampleRows.length,
                close: function () {
                    return new Promise(function (closed) {
                        server.close(closed);
                        // A browser keeps its connections open, and the local server would wait for them.
                        server.closeAllConnections();
                    });
                }
            });
        });
    });
}

if (require.main === module) {
    if (!fs.existsSync(path.join(DIST_DIR, 'SitePages', 'trackmaster.html.txt'))) {
        console.error('The local server has nothing to serve, because dist/ is missing. ' +
            'Run build.ps1 or build.sh first, then start the local server again.');
        process.exit(1);
    }
    const portText = process.argv[2] || String(DEFAULT_PORT);
    const port = Number(portText);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
        console.error('The port must be a whole number from 1024 to 65535, and it was "' + portText + '". ' +
            'Run: node tests/local-site.js 8377');
        process.exit(1);
    }
    serve(port).then(function (site) {
        console.log('The local test page is ready. Open this address in your browser:');
        console.log('  ' + site.pageAddress);
        console.log('The page shows the TrackMaster sidebar, the top bar with the picture and the name of ' + site.person +
            ', and the screen that the address names. The person is a site owner, so Settings, List setup, and Site check work too. ' +
            'Each screen of a later phase says it is not built yet.');
        console.log('The parts page shows each shared part of the app with made-up data. Open this address for it:');
        console.log('  ' + site.partsAddress);
        console.log('A stand-in answers in place of SharePoint, so the person and every row are made up. The made-up site ' +
            'has one list, ' + site.list + ', with ' + (site.rowCount === 1 ? '1 row' : site.rowCount + ' rows') + ' and the columns Title and Status.');
        console.log('To read its rows, paste this line into the browser console:');
        console.log('  TrackMaster.data.rows(\'' + EXAMPLE_LIST + '\', { select: [\'Id\', \'Title\', \'Status\'] }).then(console.table)');
        console.log('It serves the files in dist/, so run the build again after you change the source.');
        console.log('Press Ctrl+C to stop it.');
    }, function (problem) {
        console.error('The local server could not start on port ' + port + ' (' + problem.code + '). ' +
            'Give another port, such as: node tests/local-site.js 8400');
        process.exit(1);
    });
}

module.exports = {
    openLocalSite: openLocalSite,
    answer: answer,
    answerSharePoint: answerSharePoint,
    isForSharePoint: isForSharePoint,
    pageMarkup: pageMarkup,
    serve: serve,
    EXAMPLE_LIST: EXAMPLE_LIST,
    TENANT_ORIGIN: TENANT_ORIGIN,
    SITE_PATH: SITE_PATH,
    SITE_URL: SITE_URL,
    PAGE_URL: PAGE_URL,
    PARTS_PAGE_URL: PARTS_PAGE_URL,
    DIST_DIR: DIST_DIR
};
