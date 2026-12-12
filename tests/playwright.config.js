/*
This file is part of TrackMaster
tests/playwright.config.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Playwright settings for the automated checks of the TrackMaster app. The browser checks run
         against the files in dist/, so run build.ps1 or build.sh first.
Notes: See README file for documentation and full license information.
       Usage, from the tests folder, after "npm ci" and "npx playwright install chromium":
         npx playwright test                    Runs every check in this folder.
         npx playwright test --project=build    Runs one group of checks. The groups are at the end of this file.
       The checks of the shared SharePoint library are in src/spdev/tests/ and run with Node.js alone.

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

const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: '.',
    testMatch: '*.spec.js',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: 'list',
    // A build with Windows PowerShell 5.1 can take longer than the usual 30 seconds on a busy computer.
    timeout: 120000,
    use: {
        trace: 'retain-on-failure'
    },
    // Three groups of checks, so that a run can take only the group that a change needs:
    //   npx playwright test --project=build     The two build scripts and the app's source. Needs no browser.
    //   npx playwright test --project=preact    The Preact file. Needs "npm ci" in tools/preact. Needs no browser.
    //   npx playwright test --project=browser   Every other check file, in Chromium, on the local test page.
    // The shared SharePoint library has checks of its own, which are not in these groups and need no
    // package. Run them from the top folder of the repository:
    //   node --test "src/spdev/tests/*.test.js"
    projects: [
        { name: 'build', testMatch: ['build.spec.js', 'source.spec.js'] },
        { name: 'preact', testMatch: 'preact.spec.js' },
        { name: 'browser', testIgnore: ['build.spec.js', 'source.spec.js', 'preact.spec.js'],
          use: { ...devices['Desktop Chrome'] } }
    ]
});
