/*
This file is part of TrackMaster
tests/local-site.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The local server for the local test page of the TrackMaster app. It answers the way a SharePoint
         site does for the app's own files: a page that holds the markup from
         dist/SitePages/trackmaster.html.txt, and the files of dist/SiteAssets. The page is sent with a Content Security Policy that blocks inline
         scripts, as SharePoint Online does. The automated checks use it through Playwright, and a
         person can open it in a browser. It answers no request to SharePoint's REST service.
         Every name and address here is made up.
Notes: See README file for documentation and full license information.
       Run the build first, because the local server serves the files in dist/.
       Usage, from the top folder of the repository, to look at the app in your own browser:
         node tests/local-site.js [port]
       Then open the address it prints. The port is 8377 unless you give another one.
       Nothing here is uploaded to a SharePoint site.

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

// ### Load Configuration ###
// The automated checks open the site at this made-up address. Playwright answers every request
// to it from this file, so nothing is sent to the internet.
const TENANT_ORIGIN = 'https://contoso.sharepoint.com';
const SITE_PATH = '/sites/example-site';
const SITE_URL = TENANT_ORIGIN + SITE_PATH;
const PAGE_PATH = SITE_PATH + '/SitePages/trackmaster.aspx';
const PAGE_URL = TENANT_ORIGIN + PAGE_PATH;
const ASSETS_PATH = SITE_PATH + '/SiteAssets/';
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const DEFAULT_PORT = 8377;
// Stricter than SharePoint Online, which also allows eval. A script or a style sheet runs only when
// it is a file on the site's own address. Inline scripts, inline handlers, and <style> elements do not.
const CONTENT_SECURITY_POLICY = "default-src 'self'; script-src 'self'; style-src 'self'; " +
    "img-src 'self' data:; object-src 'none'; base-uri 'self'";
// The number that the web part adds to the address of a script, as ?pnp=.
const WEB_PART_STAMP = '1765459200000';
const CONTENT_TYPES = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.txt': 'text/plain; charset=utf-8'
};

// ### Build the Page ###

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
 * @returns {string} The page's markup.
 */
function pageMarkup(options) {
    const opts = options || {};
    const markup = webPartMarkup();
    const scriptTag = (/<script src="[^"]+"><\/script>/.exec(markup) || [''])[0];
    return [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<title>trackmaster - Example Site</title>',
        '<link rel="stylesheet" href="' + SITE_PATH + '/_pretend/page.css">',
        opts.moduleLoader ? '<script src="' + SITE_PATH + '/_pretend/module-loader.js"></script>' : '',
        '</head>',
        '<body>',
        '<header><p>Example Site</p></header>',
        // A SharePoint page has its own main region, and the web part is inside it.
        '<main>',
        '<div data-pretend="modern-script-editor">',
        markup,
        opts.runTwice ? scriptTag : '',
        '</div>',
        '</main>',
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
 * Answers one request to the local server.
 * @param {string} requestPath The path and query of the request, such as
 *     /sites/example-site/SiteAssets/scripts/trackmaster.js?pnp=1.
 * @param {Object} [options] The options of pageMarkup.
 * @returns {{status: number, headers: Object, body: (string|Buffer)}} The answer.
 */
function answer(requestPath, options) {
    const address = new URL(requestPath, TENANT_ORIGIN);
    const pathname = decodeURIComponent(address.pathname);

    if (pathname === PAGE_PATH) {
        const page = textAnswer(200, 'text/html; charset=utf-8', pageMarkup(options));
        page.headers['Content-Security-Policy'] = CONTENT_SECURITY_POLICY;
        return page;
    }
    if (pathname === SITE_PATH + '/_pretend/page.css') {
        return textAnswer(200, 'text/css', 'body { margin: 0; font-family: sans-serif; }\nheader p { margin: 0; padding: 8px 16px; }\n');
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
 * Opens the local test page in a Playwright page. Playwright answers every request itself:
 * requests to the made-up site get the answers above, and every other request is stopped.
 * @param {import('@playwright/test').Page} page The Playwright page.
 * @param {Object} [options] The options of pageMarkup.
 * @param {boolean} [options.open] False to set up the answers without opening the page.
 * @returns {Promise<void>}
 */
async function openLocalSite(page, options) {
    const opts = options || {};
    await page.route('**/*', function (route) { return route.abort(); });
    await page.route(TENANT_ORIGIN + '/**', function (route) {
        const address = new URL(route.request().url());
        const result = answer(address.pathname + address.search, opts);
        return route.fulfill({ status: result.status, headers: result.headers, body: result.body });
    });
    if (opts.open !== false) { await page.goto(PAGE_URL); }
}

// ### Serve the Site to a Person ###

// Serves the same answers over HTTP on this computer only, for a person to look at.
function serve(port) {
    const server = http.createServer(function (request, response) {
        let result;
        try {
            result = answer(request.url || '/', { moduleLoader: true });
        } catch (problem) {
            result = notFound();
        }
        response.writeHead(result.status, result.headers);
        response.end(result.body);
    });
    server.on('error', function (problem) {
        console.error('The local server could not start on port ' + port + ' (' + problem.code + '). ' +
            'Give another port, such as: node tests/local-site.js 8400');
        process.exit(1);
    });
    server.listen(port, '127.0.0.1', function () {
        console.log('The local test page is ready. Open this address in your browser:');
        console.log('  http://127.0.0.1:' + port + PAGE_PATH);
        console.log('It serves the files in dist/, so run the build again after you change the source.');
        console.log('Press Ctrl+C to stop it.');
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
    serve(port);
}

module.exports = {
    openLocalSite: openLocalSite,
    answer: answer,
    pageMarkup: pageMarkup,
    TENANT_ORIGIN: TENANT_ORIGIN,
    SITE_PATH: SITE_PATH,
    SITE_URL: SITE_URL,
    PAGE_URL: PAGE_URL,
    DIST_DIR: DIST_DIR
};
