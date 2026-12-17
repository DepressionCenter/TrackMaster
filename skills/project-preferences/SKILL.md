---
name: project-preferences
description: Apply repository-specific preferences when planning, implementing, or reviewing changes in this project.
---

<!--
This file is part of TrackMaster
Last Modified: 2026-12-16
Copyright © 2023-2026 The Regents of the University of Michigan
Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Project preferences

Use this skill when planning, implementing, or reviewing changes in this repository.
Keep all project-specific preferences and workflows in this single file. This skill
supplements `AGENTS.md` and cannot weaken its security, privacy, accessibility,
licensing, testing, or authorization rules.

### Purpose and scope

TrackMaster is a membership tracking tool and customer relationship management
(CRM) system for research centers. It runs on a SharePoint Online site, and it
keeps its records in SharePoint lists. This repository holds the list definitions,
the scripts that run in the browser, the PowerShell scripts, and the design pages
for the data model redesign. Apply these preferences to every change in this
repository.

### Environment and structure

Follow the repository’s existing file and folder naming conventions when adding new files.

TrackMaster has no server of its own. Its browser scripts run inside a SharePoint
page or in the browser console, and they call the SharePoint REST service as the
person who is signed in.

- `src/app/` has the source of the TrackMaster app: the entry point, the style
  sheet, the markup for the web part, the version, and the parts in `parts/`.
- `src/spdev/` has the source of `spdev.js`, the shared SharePoint library that
  the app calls SharePoint through: its frame, its parts in `parts/`, its
  version, and its checks and the stand-in for SharePoint in `tests/`.
- `src/lib/` has the libraries the app includes, with their license texts and
  their checksums.
- `tools/preact/` has the tool that builds `src/lib/preact.min.js`.
- `tests/` has the automated checks and the local server for the local test page.
- `dist/` has what the build writes and a site owner uploads.
- `src/lists/` has one folder for each current list, with its definition.
- `src/site-assets/` has the scripts and images that a site owner uploads to the
  site's Site Assets library.
- `src/webparts/` has the markup that a site owner pastes into a Modern Script
  Editor web part.
- `src/integrations/` has the code and instructions that connect other products,
  such as Qualtrics, to TrackMaster.
- `scripts/` has the PowerShell scripts.
- `docs/` has the design and planning pages. Start at [docs/README.md](../../docs/README.md).
- `docs/app/` has the documentation of the TrackMaster app, the new interface.
- `images/` has the two placeholder preview images from the template.
  `README.md` does not show them.
- `styles/` has the University of Michigan style sheet from the template.
- `archive/` has files from earlier versions. Do not change any file in it.

The template's sample files with the file header, such as `code-sample-generic.txt`,
are not in this repository's `src/` folder. Use the header text in section 3 of
[AGENTS.md](../../AGENTS.md).

### Setup and verification

The TrackMaster app has a build step and automated checks. The older scripts in
`src/site-assets/` have neither.

Build the app after every change to `src/app/`, `src/spdev/`, or `src/lib/`:

1. On Windows, run `.\build.ps1`. On other systems, run `bash build.sh`. Both
   need nothing installed, and both write the same files to `dist/`.
2. Commit `dist/` with the change to the source.

Run the automated checks before you commit. They need Node.js, and bash and
PowerShell 7 for the checks of the build:

1. Once, in `tests/`, run `npm ci` and then `npx playwright install chromium`.
   Once, in `tools/preact/`, run `npm ci`.
2. In `tests/`, run `npx playwright test`. It checks the build, the app's source,
   and the app in a browser on the local test page, with an accessibility scan.
3. In the top folder of the repository, run
   `node --test "src/spdev/tests/*.test.js"`. It checks the shared SharePoint
   library against a stand-in for SharePoint, and it needs no package.
4. To look at the app yourself, go to the top folder of the repository, run
   `node tests/local-site.js`, and open the address it prints. It also prints the
   address of the parts page, which shows each shared part of the app with
   made-up data. The parts page is in `tests/` and never in `dist/`. Both pages
   have pretend SharePoint bars around the app, from `tests/sharepoint-bars.js`.

GitHub runs the same checks for every pull request, in
`.github/workflows/ci.yml`. It runs only the checks that the changed files need.
`.github/workflows/release.yml` builds and checks everything when a release is
created.

To change TrackMaster's version, change the one line in `src/app/version.txt`
and run the build. The shared library's version is the one line in
`src/spdev/version.txt`. Only the TrackMaster administrator changes either one.
The build never does.

The automated checks cannot sign in to SharePoint. Check a change to a browser
script on a test SharePoint site, never first on the site that the center uses
every day. If you could not test a change on SharePoint, say so.

When you test on SharePoint, add `?csp=enforce` to the page address, such as
`https://your-tenant.sharepoint.com/sites/your-site/SitePages/trackmaster.aspx?csp=enforce`.
SharePoint then blocks scripts the way it does when it enforces the Content
Security Policy (CSP), which is the browser setting that decides which scripts a
page is allowed to run. Check the browser console for messages about blocked
scripts.

Before calling a change to a browser script done, search the markup and the
scripts for what the rules below forbid, such as `<script>` tags with code in
them, `onclick="..."`, `javascript:` links, and `document.write(`.

[Set up the lists](../../docs/app/how-to/set-up-the-lists.md) says how to create
TrackMaster's lists on a site. The table of
[things to try on the test site](../../docs/sharepoint-library.md#things-to-try-on-the-test-site)
says what has been tested there.

Make every change on another branch and open a pull request for it. Do not
commit or push to `main`.

### Project constraints

**Browser scripts.** These rules apply to every new or changed script that runs in
the browser. They keep the scripts working under the SharePoint Online Content
Security Policy.

- Put all JavaScript in `.js` files that a site owner uploads to the site's Site
  Assets library. Do not put code inside `<script>` tags in the markup that goes
  into the web part.
- Write plain JavaScript, and do not load code from a content delivery network
  (CDN). Only the TrackMaster app uses outside libraries, under the rules below.
- Build text with string concatenation, such as `'Created ' + count + ' lists'`.
  Do not use template literals, which are the strings written between backticks.
- Attach event handlers with `addEventListener`. Do not use inline handler
  attributes such as `onclick="..."`, and do not set one from code, such as
  `element.setAttribute('onclick', ...)`.
- Do not use `eval`, `new Function`, `document.write`, or `javascript:` links.
- Do not build `<script>` elements from text. Do not add markup that has scripts
  or event handler attributes with `innerHTML` or `insertAdjacentHTML`.
- Show every value that comes from SharePoint, a file, or a person as text, never
  as markup. A list name such as `<img src=x>` then shows as those characters.
- Do not hard-code a tenant or site name. Read the site address from the page.

**The TrackMaster app.** These rules apply to the app that the
[implementation plan](../../docs/implementation-plan.md) builds. Most of them come
from another of the center's tools that runs in the Modern Script Editor web part.
The app is being built one phase at a time, so some files named here come in a
later checkpoint.

- Edit the files in `src/`. Never edit `dist/` by hand, because each build
  replaces it.
- `build.ps1` and `build.sh` must write identical files, so a change to one needs
  the same change in the other.
- Use lowercase names for every file the app ships, such as `trackmaster.js`. Only
  the SharePoint folder names `SitePages` and `SiteAssets` keep their capitals.
- Keep the markup and the scripts as separate files, so that a site owner can
  paste the markup into the web part and upload the scripts to Site Assets.
- Use only the open-source libraries that the
  [app plan](../../docs/app-plan.md#libraries-and-the-build-step) lists. Load each
  one from a copy in Site Assets. A library must work without inline scripts,
  because SharePoint does not allow them.
- A library's license must be compatible with the GNU General Public License
  v3.0 or later. MIT, BSD, Apache License 2.0, ISC, and the GNU Lesser General
  Public License are. If a license is missing or unclear, do not add the
  library. Ask the project maintainers first.
- In the change that adds a library, save its license text next to it in
  `src/lib`, such as `src/lib/tabulator.license.txt`, add its checksum to
  `src/lib/sha256sums.txt`, and add its name, version, and license text to
  `THIRD-PARTY-NOTICES.md`. Check the version for published security problems
  first, and say what you checked.
- In the same change, credit the library in the "This work is based in part on
  the following projects, libraries and/or studies" list in `README.md`. Include
  its name and link, what it does, what TrackMaster uses it for, the version that
  is included, and its license. For example:
  `[SheetJS](https://sheetjs.com/) - Reads and writes spreadsheet files. The
  TrackMaster app includes it to read and write Excel files. A copy of SheetJS
  Community Edition 0.20.3 is included in dist/SiteAssets/scripts. License:
  Apache License 2.0.`
- Add a library in its newest release on that day, wherever possible. A version
  number in a plan page is not final.
- When you remove a library, remove its file, its license text, its checksum,
  its notice, and its credit.
- Start the name of every database, storage key, and cookie that the app keeps
  in the browser with `trackmaster:`, or with `trackmaster-` where a colon is not
  allowed. Other apps on the same SharePoint address share that storage.
- Send every request to SharePoint through the shared library,
  `spdev.js`. A screen never calls `fetch`. The library gets the
  request digest of the site it saves to, which is a short-lived code that
  SharePoint requires, and it waits and tries again when SharePoint says it is
  busy. The [library page](../../docs/sharepoint-library.md) lists its parts.
- Read the [SharePoint development skill](../sharepoint-development/SKILL.md)
  before you write or change code that calls SharePoint, in the library or in a
  script. When you try one of its "Not tested" statements on a test site, update
  the skill in the same change.
- Keep the library reusable. Its source is in `src/spdev/`. It has
  no TrackMaster list, column, or screen in it, and it shows nothing to a
  person. Every file in it names the library's three authors in its file header,
  as the [library's README](../../src/spdev/README.md) lists them.
- Create a list or a column under its internal name first, such as
  `FollowUpNote`, and set its display name second, such as "Follow Up Note". A
  report or a Power Automate flow then uses `FollowUpNote`, never
  `Follow_x0020_Up_x0020_Note`.
- Build screens with Preact, written as function calls such as
  `preact.h('h1', null, 'People')`, with no JSX. A screen gives Preact a
  description of what to show. It does not build, change, or remove elements
  itself, and it never uses `dangerouslySetInnerHTML`.
- Start every screen with `TrackMaster.ui.Header`, which has the screen's one
  heading of level 1. Return the screen's parts in a `preact.Fragment`, not inside
  another element, so that the header reaches both edges of the window.
- Use the named colors of `src/app/trackmaster.css`, such as `var(--tm-text)`, and
  never a color value, so that a screen works in every palette. A theme decides the
  shapes and a palette decides the colors. A new palette needs an entry in
  `src/app/parts/look.js`, its colors in the style sheet, and a line in
  `tests/look.spec.js`, which measures the contrast of every pair of colors. A dark
  palette also goes into the list of the rule for paper in the style sheet.
- The app fills the browser window. Draw everything inside the app's own element,
  because a menu or a dialog that is added to the page itself shows behind the app.
  Keep the names of SharePoint's own elements in `src/app/parts/full-screen.js` only.
- Do not edit `src/lib/preact.min.js` by hand. The tool in `tools/preact/`
  builds it from one exact version. To change the version, follow the steps in
  the [build and install page](../../docs/app/how-to/build-and-install-the-app.md#update-preact).
- Add a source file of the app to `src/app/build-files.txt`, after the parts it
  needs. Each part keeps its own names inside one function and adds what other
  parts use to the `TrackMaster` object.
- Write a value that starts with `=`, `+`, `-`, or `@` to a downloaded file as
  text, so that a spreadsheet does not run it as a formula.
- When a change adds, renames, or removes a file that a site owner uploads,
  update the installing steps in
  [docs/app/how-to](../../docs/app/how-to/build-and-install-the-app.md) in the
  same change.

**Icons.** These rules apply to the TrackMaster app and to any other page in this
repository that shows an icon.

- Use an icon from [Bootstrap Icons](https://icons.getbootstrap.com/) wherever it
  has one that fits. Draw your own only when it has none for the meaning, and
  say so in a comment next to the drawing.
- Write the icon's SVG code into the source. In the app, copy it into the table
  of icons in `src/app/parts/icons.js`, under the icon's Bootstrap Icons name,
  such as `person-plus`. Do not add `.svg` files, an icon font, or a style sheet
  from Bootstrap Icons, and do not link to an icon on another site. A site owner
  then has no icon files to upload, and an icon is copied to another project by
  copying its line.
- Copy the code as Bootstrap Icons publishes it: the `<path>` elements, drawn in
  a box of 16 by 16 (`viewBox="0 0 16 16"`) and filled with `currentColor`, which
  is the color of the text next to the icon.
- Keep each icon once, and draw it by its name through the app's shared function,
  `TrackMaster.ui.icon(name)`.
- An icon next to a label that says the same thing gets `aria-hidden="true"` and
  `focusable="false"`, so that a screen reader skips it. A button that shows only
  an icon has its name as text for screen readers.
- Never use an icon, or the color of an icon, as the only sign of a meaning.
- Bootstrap Icons has the MIT license. Keep its license text in `src/lib`, name
  the version the icons were copied from in `THIRD-PARTY-NOTICES.md`, and credit
  it in the same list in `README.md`.

**Information about people.** The TrackMaster lists hold information about real
people. Do not add list rows, site exports, or screenshots that show them to this
repository. Use made-up examples in code, tests, and documentation.

**The documentation of the app.** Put every page about using, installing, or
changing the app in `docs/app/`, and describe only what works today. Plans stay in
`docs/`. When a change adds or changes what a person sees or does, update
[the usage page](../../docs/app/usage.md) in the same change. When it changes how
the app is put together, update
[the architecture page](../../docs/app/architecture.md). Link these pages to each other
with addresses inside the folder, such as `usage.md`. Those links then still work when
the pages move up to `docs/` at the release of TrackMaster 2.0.

**The README.** Keep `README.md` short, as section 15 of `AGENTS.md` says. New
detail belongs in `docs/` or the knowledge base. Do not change its Description
section for now, because it still has to match the version of TrackMaster that
the center uses today. Credit lines for libraries and icons are the exception:
add them as the rules above say.

**The redesign.** The pages in `docs/` describe lists that are being built and are
not all in use yet. Before changing a list, a column, or a flow, read the
[redesign overview](../../docs/redesign-overview.md) and its list of decisions,
and update the design pages in the same change.

### Terms

List the one name this project uses for each concept, and use it in the interface,
messages, help, and documentation. For example, "participant", not "subject" or
"patient".

- **The TrackMaster app:** the new interface that people use to work with the
  lists. Its parts are "screens". Not "pages", "views", or "forms" for those parts.
- **List, column, row:** the SharePoint words for where records are kept. Not
  "table", "field", or "item" in anything a person reads. Code and SharePoint
  addresses keep the names SharePoint uses, such as `fields` and `items`.
- **Display name and internal name:** the name a person sees for a list or column,
  and the name code uses for it, such as "Notification Preference (Staff Only)" and
  `StaffNotificationPreference`.
- **Step:** one line of a checklist. Not "checklist item" or "task".
- **To-do:** something a person still has to do, which the app shows on their
  to-do list.
- **Flow:** a Power Automate automation.
- **Phase and checkpoint:** a phase is one part of the build of the app, with
  its own pull request. A checkpoint is a place inside a phase where the work can
  stop and the app can be tried. Not "milestone", "sprint", or "stage".
- **Local test page:** the page on a developer's computer that shows the app
  without SharePoint. The local server, `tests/local-site.js`, serves it. Not
  "local test site" or "pretend site".
- **Build code:** the 12 characters that the build works out from every file it
  reads, and that the app shows next to its version. Not "build number" or
  "hash".
- **Theme:** the shapes of the app, which a person chooses: Calm or Layered. Not
  "skin" or "style".
- **Color palette:** the colors of the app, which a person chooses, such as Navy.
  Interface text says "Colors". Not "color scheme".
- **Full screen:** the app fills the browser window, and SharePoint's bars are
  behind it. Not "maximized" or "focus mode".
- **Administrator:** the person a message tells someone to contact when a problem
  needs help, as in "If this message shows again, contact your administrator."
  Not "the person who looks after the app" or "support". A message says it only
  for a problem the person cannot fix themself.

### Project skills

- [SharePoint development](../sharepoint-development/SKILL.md): read it before you
  write, review, or debug JavaScript that calls SharePoint from a page. It is
  reusable in other projects, so it has its own folder and names no TrackMaster
  list or site. TrackMaster follows its internal app patterns and its rules for
  full-screen apps.

The constraints above apply to every change.

### Conclusion

Test browser scripts on a test site, keep information about real people out of the
repository, do not change the files in `archive/`, and open a pull request for
every change. In the app, keep every script in Site Assets, call SharePoint
through the shared library, build screens with Preact, and take icons from
Bootstrap Icons with their SVG code in the source.

### Additional resources

- [Documentation index](../../docs/README.md)
- [TrackMaster app documentation](../../docs/app/README.md)
- [SharePoint development skill](../sharepoint-development/SKILL.md)
- [Shared SharePoint library](../../docs/sharepoint-library.md)
- [TrackMaster knowledge base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Support for Content Security Policy (CSP) in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
- [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)
- [Bootstrap Icons](https://icons.getbootstrap.com/)
- [GNU license list, with GPL compatibility notes](https://www.gnu.org/licenses/license-list.html)
