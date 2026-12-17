<!--
This file is part of TrackMaster
docs/implementation-plan.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The order in which the TrackMaster app is built: 12 phases, each split into checkpoints where the work can stop and the app can be tried.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## TrackMaster app implementation plan

[Back to project README](../README.md)

This page says in which order the TrackMaster app is built. The
[TrackMaster app plan](app-plan.md) says what the app does and why. This
page splits that work into 12 phases, and each phase into checkpoints. A
checkpoint is a place where the work can stop, and the app can be built,
uploaded, and tried. The page is written for the TrackMaster
administrator, who approves it, and for the developer who builds each
phase. Phase 1 is merged, and so is checkpoint 2.1, List setup, which
created the lists on the test site on 2026-12-16. Some of its
[tries](#tries-of-checkpoint-21) are still to come. Checkpoint 2.2, Site
check, is built, and most of its [tries](#tries-of-checkpoint-22) worked on
2026-12-17.

### Status

| Item | State |
|---|---|
| This page | Merged on 2026-12-11. Pull request 13, merged the same day, added its changes for decisions 141 to 145. It now has decisions 146 to 210 too. |
| The design | In the [app plan](app-plan.md), which was merged on 2026-12-11. This page added decisions 126 to 140. Decisions 141 to 145 came the same day, with Preact and the shared SharePoint library. Decisions 146 to 171 confirm the choices that came with them and answer the questions of phase 1. Decision 172 says which branches phase 1 uses. Decisions 173 to 182 answer the choices, tries, and reviews of checkpoint 1.2, and say how later phases are split. Decision 183 confirms the choices of checkpoints 1.3 and 1.4, and decision 184 names the button that makes the sidebar narrow. Decisions 185 to 192 add the themes, the color palettes, and full screen, and decision 193 confirms their choices. Decision 194 gives the documentation of the app its own folder. Decision 195 confirms the choices of checkpoint 1.5, and decision 196 adds system notes. Decision 197 says how phase 2 is split into pull requests, and decisions 198 and 199 confirm the choices of checkpoint 2.1. Decision 200 says when "Remove empty lists" is taken out, and decision 201 adds a link to the site's recycle bin. Decisions 202 and 203 are about the size of the text. Decisions 204 to 207 answer the open points of checkpoint 2.2, and decisions 208 and 209 confirm the choices of the text size and of checkpoint 2.2. Decision 210 confirms that the recycle bin screen is checkpoint 3.7. |
| Code | Phase 1 is merged, and phase 2 is being built. Checkpoint 1.1 was merged with pull request 14 on 2026-12-11. The administrator had opened it on the test site in Edge, and the page showed the name TrackMaster, the version, and the build code. The page showed the same with `?csp=enforce` at the end of its address. The try with the page saved again became one of the tries of checkpoint 1.2. Checkpoint 1.2 is built on the branch `feature/app-checkpoint-1-2-sharepoint-library`: the first four parts of the shared SharePoint library, its checks, the build step that writes `spdev.js`, and `core.js` and `data.js` in the app. On 2026-12-12 the administrator opened it on the test site. The page showed the administrator's picture and name and the site owner line, with and without `?csp=enforce` at the end of its address. The page also showed the app once after it was edited and saved again. The administrator then ran the console script of decision 161, and on 2026-12-14 ran it again. Most rules held, and the skill records each result. A delete removed rows for good, and `recycle()` ignored the row version, so `TrackMaster.data.recycle` now checks the version and then moves the row to the recycle bin (decision 174). A site admin's permissions lacked only Add and Customize Pages, so the library's test for Full Control allows that one to be missing (decision 175). The administrator answered every choice of checkpoint 1.2 on 2026-12-14 (decisions 173 to 177), opened its final build on the test site the same day, with and without `?csp=enforce`, and merged pull request 15. Checkpoints 1.3 and 1.4 were merged with pull request 16 on 2026-12-15: the table of screens, the table of icons, the shell with the sidebar and the top bar, the eight shared parts, and the parts page of the local test page. The administrator confirmed the [choices of checkpoints 1.3 and 1.4](#choices-of-checkpoints-13-and-14) on 2026-12-14 (decision 183). On 2026-12-15 the administrator opened the page on the test site: the sidebar with the site's title, the picture and the name in the top bar, the Home screen, and the version line showed. The other tries of checkpoint 1.3 are to come. The [look and full screen](#look-and-full-screen) were merged with pull request 17 on 2026-12-16. On 2026-12-15 the administrator tried them on the test site. The administrator reported that everything looked and worked well, with one exception: SharePoint's Copilot button showed above the app and could not be selected. Decision 192 came from that. The administrator then tried the correction on the test site and reported that it works. Checkpoint 1.5 was merged with pull request 18 on 2026-12-16. It changed pages only. Checkpoint 2.1 is built on the branch `feature/app-checkpoint-2-1-list-setup`. On 2026-12-16 the administrator ran List setup on the test site, and it created the 42 lists and the document library. The [tries of checkpoint 2.1](#tries-of-checkpoint-21) have the results. The script that created the lists before, `create-lists.js`, is removed (decision 130). The [text size](#text-size) (decisions 202 and 203) is built on the branch `feature/app-text-size`. On 2026-12-17 the administrator tried it on the test site and reported that it works. Checkpoint 2.1 was merged with pull request 19 and the text size with pull request 20, both on 2026-12-17. Checkpoint 2.2, Site check, is built on the branch `feature/app-checkpoint-2-2-site-check`. On 2026-12-17 the administrator ran it on the test site, and every row about Microsoft Graph and the directory worked. |

### Changes from the app plan

The administrator decided these from 2026-12-11 to 2026-12-17. They are
decisions 126 to 172 ([2026-12-11](app-plan.md#decisions-confirmed-on-2026-12-11)),
173 to 184 ([2026-12-14](app-plan.md#decisions-confirmed-on-2026-12-14)),
185 to 192 ([2026-12-15](app-plan.md#decisions-confirmed-on-2026-12-15)),
193 to 200 ([2026-12-16](app-plan.md#decisions-confirmed-on-2026-12-16)),
and 201 to 210 ([2026-12-17](app-plan.md#decisions-confirmed-on-2026-12-17))
in the app plan.

| Decision | The change | What it replaces |
|---|---|---|
| 126 | Phase 1 is the shell of the app and the build scripts. Phase 2 is Home and Settings. Phase 3 is People. | Phase 1 of the app plan also had Home, the search box, the saved data, and the site check. Those move to phase 2. |
| 127 | A List setup screen in Settings creates the lists and brings them up to date. It does what `create-lists.js` does. | Pasting `create-lists.js` into the browser console |
| 128 | A screen in Settings, "Migration from TrackMaster 1.0", copies the data. It takes the address of the source site and the address of the destination site. The lists must be on the destination first. It is built in phase 2, so that staff try every later screen with the center's real data. | The two console scripts of decision 60, `extract.js` and `import.js`, and the file that the first one saved |
| 129 | Each phase has one branch and one pull request. A phase can have more than one commit. | One commit for each phase |
| 130 | `create-lists.js` is removed once List setup works. It was only for trying the lists out. | Keeping the console script next to the app |
| 131 | Every list and column is created under its internal name, which has no spaces or symbols, such as `FollowUpDate`. It then gets its display name, which has the spaces and capital letters a person expects, such as "Follow Up Date". The internal names of the current columns, with their encoded spaces and symbols, are one reason for the redesign. | Nothing. It confirms the naming rules of the data model and says how List setup keeps them. |
| 132 | The migration screen can copy the events of the Events calendar. That is off to start with, because a copy inside one site would add every event a second time. The destination already has the calendar. | The Events calendar was left out of the migration |
| 133 | List setup does not add the starting rows on its own. A check box, "Add the starting rows", is off to start with. | An earlier version of this page, in which every run of List setup added them |
| 134 | On the migration screen, the source site address starts with the site the app is open on. The destination site address starts empty and has a "Use this site" button. | Nothing. It confirms what this page proposed. |
| 135 | A file with the internal names and types of the current site's columns is kept in `tests/`, for checking the migration's rules. It has no rows and no names of people. | Nothing. It confirms what this page proposed. |
| 136 | The app uses Tabulator for a table where it fits, such as a long list that people sort and filter. | Open question 1 of the app plan, and the wait in decision 75 |
| 137 | Excel files need no bold text or colors. The app writes them with SheetJS alone, the library that Sitenalyzer uses. | Open question 2 of the app plan |
| 138 | Icons come from Bootstrap Icons wherever it has one that fits. The SVG code of each icon is written into the app's source, not kept as `.svg` files. | Nothing. No page said where the icons come from. |
| 139 | The migration turns each old comment into a Note interaction. Comments are turned off on the new lists. | The last open question of the app plan, and the part of the migration plan that posts old comments again as comments |
| 140 | Each library, and Bootstrap Icons, gets a credit line in `README.md`, as in Sitenalyzer and Agentprise. The Description section of `README.md` stays as it is. | Credits in `THIRD-PARTY-NOTICES.md` only |
| 141 | The screens are built with Preact, in its newest release, written as function calls with no JSX. | The app's own function for building parts of a page, `el` |
| 142 | The repository builds Preact into one plain script file, with a tool that names the exact version, and keeps the file and its checksum. | Nothing. Preact is new to the plan. |
| 143 | The app calls SharePoint through the shared library `spdev.js`, which the phases of this page build. | Requests to SharePoint written inside `core.js` |
| 144 | A SharePoint development skill has the rules for code that calls SharePoint. | Nothing. It adds to the project preferences. |
| 145 | `README.md` credits Jeremy Gluskin and Shelley Boa as contributors. | Nothing |
| 146 | The choices that came with decisions 141 to 145 are confirmed: esbuild builds the Preact file, a screen is a Preact component named `view`, the shared parts are Preact components, and the entry point loads Preact and `spdev.js` before the app starts. | Open questions 1 to 4 of the app plan |
| 147 | The six choices about the shared library are confirmed. Its source can move once the administrator creates a project for it. | Open question 5 of the app plan, and the six choices on the library page that waited for an answer |
| 148 | The current team is kept in the browser and starts from Primary Team, and a site owner can choose any team. `tmAutomationRequests` has the Failed status and the Result column. | Nothing. It confirms two earlier choices. |
| 149 | TrackMaster's version is set by hand in `src/app/version.txt` and starts at 2.0-beta1. The library's version is set by hand in `src/spdev/version.txt` and starts at 0.1.0. Only the administrator changes them. The build works out a build code from a checksum of the files it reads, and puts it in the address of every file the entry point loads. | "A version" in each file address, with no rule for where it comes from |
| 150 | At checkpoint 1.1 the build does not write `spdev.js`. The library and its build step come at checkpoint 1.2, and the try with `?csp=enforce` is repeated there. | Nothing. It says when the build starts to write the library. |
| 151 | The checks in `tests/` use `@playwright/test` and `@axe-core/playwright`. The library's checks use the test runner that comes with Node.js. GitHub Actions run the checks: `ci.yml` for pull requests, with only the checks the changed files need, and `release.yml` for a release, with everything. | Nothing. No page named the test tools. |
| 152 | Every library is added in its newest release on that day, wherever possible. Tabulator is 6.7.1 at checkpoint 1.1. | Tabulator 6.6.1, copied from Sitenalyzer |
| 153 | There is one stand-in for SharePoint, in `src/spdev/tests/` from checkpoint 1.2. The app's checks use it too. At checkpoint 1.1, `tests/` has a small local server and no stand-in. | A second stand-in in `tests/` |
| 154 | `build-files.txt` has one line for each source file: the built file, a space, and the source file. The build puts the parts inside one function of the entry point. Both scripts write LF line endings and UTF-8 with no byte order mark, and take an optional output folder. `.gitattributes` keeps the line endings. | Nothing. It says how the build works. |
| 155 | The comment at the top of `trackmaster.html.txt` has short installing steps, and each checkpoint report lists the files to upload. | Nothing. The full how-to page still comes at checkpoint 1.5. |
| 156 | `recycle(list, id, version)` takes the row version. `row` gives the row and its version, and `save` gives the new version. `TrackMaster.core.send(options)` gives the status and the row version with the data. | `recycle(list, id)`, and `request` as the only name for a request |
| 157 | In what `TrackMaster.core.me()` gives, the account is the sign-in name, the picture is SharePoint's own photo address, and site owner uses the three checks of the SharePoint development skill. | Nothing. It says what each value is. |
| 158 | When the sign-in ends during a long job, the job stops with a message that says to sign in again and reload the page. The job is safe to start again. | Waiting and trying again when the sign-in expires |
| 159 | An error's message from the library has the status only. SharePoint's own text, with accounts removed, is a separate detail that a screen can show. It never goes to the browser console. | An error turned into one message with no account in it |
| 160 | One request has a time limit of 90 seconds, which a caller can change. | A time limit with no number |
| 161 | For the tries of checkpoint 1.2, the administrator creates one made-up list by hand and pastes a short script into the browser console. The script prints statuses and counts only. | Nothing. It says how the tries are done. |
| 162 | `TrackMaster.core.profile` is kept in the browser's own database, for each site and each person. | Nothing. It says where the choices are kept. |
| 163 | The browser's address shows `#tm/` and then the screen's address. `screens.add` takes the address alone, and `screens.open` takes either form. | Nothing. It says which form each name takes. |
| 164 | A screen's entry also has an icon, an order, and, for a screen that is not built yet, its phase number. A later phase replaces a not-built entry by adding a screen with the same address. | Nothing. It adds to the entry. |
| 165 | In phase 1, More and Settings each open a screen that lists its entries as links. | Nothing |
| 166 | The sidebar has no headings between its buttons. Its top shows the name TrackMaster and the site's own title. The breadcrumb comes in phase 3. | The headings, the words "Depression Center", and the breadcrumb in the mockup of direction A |
| 167 | The button that makes the sidebar narrow is built at checkpoint 1.3. | Nothing. No checkpoint named it. |
| 168 | The two fixed messages are each followed by a "Go to Home" link. | The two messages with no next step |
| 169 | One command starts the local server, and the administrator opens the parts page on the developer's computer. The parts page is never in `dist/`. | Nothing. It says how the parts page is opened. |
| 170 | `.gitignore` ignores `migration/*.xlsx`, `migration/*.csv`, and the two `node_modules` folders. The developer may install the tools the work needs. A development image is allowed, and is added only if it has been tried. | Nothing |
| 171 | The shared SharePoint library, `spdev.js`, keeps the GNU General Public License v3.0 or later, as the rest of TrackMaster. The administrator considered the Apache License 2.0 and kept this license, because the library starts from the center's own code, which already has it. | Nothing. It confirms rule 9 of the library page. |
| 172 | Phase 1 has four branches and four pull requests. Checkpoint 1.1 has its own, and so does checkpoint 1.2. Checkpoints 1.3 and 1.4 share one. Checkpoint 1.5 has its own. Each branch starts from the newest `main`, after the administrator merged the pull request before it. | One branch and one pull request for all of phase 1 (decision 129) |
| 173 | The choices of checkpoint 1.2 stay as they were built, apart from decisions 174 to 177. The frame file of the shared library stays. | Nothing. It confirms the choices on the shared library page. |
| 174 | `TrackMaster.data.recycle` reads the row's version first, moves nothing when it differs, and otherwise moves the row to the recycle bin with `recycle()`. | The delete of decision 156, which removed rows for good on the test site |
| 175 | The shared library tests Full Control as every permission, with Add and Customize Pages allowed to be missing, in `permissions.has(mask, 'FullMask')` and in the site owner check. | An exact comparison with Microsoft's `FullMask`, which says no for every owner of a site that does not allow custom scripts |
| 176 | The console script prints statuses, counts, and yes or no answers only. | The two numbers of the person's permissions and the pattern of a row version, which its second run printed |
| 177 | The picture stays the address of SharePoint's own picture page, and checkpoint 2.2 also gets it through Microsoft Graph. | Nothing. It confirms a choice of checkpoint 1.2 and adds to checkpoint 2.2. |
| 178 | The tries of `contextinfo` on a subsite and of an ended sign-in are dropped. | Those two rows of the tries of checkpoint 1.2 |
| 179 | Before each later phase starts, the developer proposes its branches and pull requests, and the administrator chooses. | Nothing. Decision 172 covers phase 1 only. |
| 180 | The build refuses a `src/lib/sha256sums.txt` with a byte order mark, and `.gitattributes` keeps the line endings of `*.ps1` files and of `.github` fixed. | Nothing |
| 181 | A message that needs help ends with "contact your administrator", in the app and in the shared library alike. | "Tell the person who looks after the app" in the library and "the person who looks after TrackMaster" in the app |
| 182 | A message says to contact the administrator only for a problem the person cannot fix themself. For a typed site address that is not on this host, the library says what address to use. | The library's refusal of a typed address, which asked the person to report an app problem |
| 183 | The twelve [choices of checkpoints 1.3 and 1.4](#choices-of-checkpoints-13-and-14) stay as they were built. | Nothing. It confirms what this page proposed where the plan said nothing. |
| 184 | The button that makes the sidebar narrow says "Collapse sidebar", and "Expand sidebar" when the sidebar is narrow, with an arrow icon that points the way the sidebar will move. | "Make the sidebar narrow" and "Make the sidebar wide", as checkpoint 1.3 was first built |
| 185 | The app has two themes, Calm and Layered. Everyone starts with Calm. | One look, with a plain heading on a white page |
| 186 | The app has eight color palettes, and each one works with either theme: Navy, Sky, Forest, Plum, Slate, Night, High contrast light, and High contrast dark. | One set of colors |
| 187 | The app uses dark colors while the person's computer is in dark mode. A person can turn this off. | Nothing |
| 188 | Each person chooses their theme and colors in Profile settings, in the menu under their name. Both are built now. | Checkpoint 2.5, which was to add the menu and Profile settings. It now adds to them. |
| 189 | The app fills the browser window when it opens. Everyone can exit full screen, and a site owner can choose "Edit this page". | The app stayed in its place on the page |
| 190 | The SharePoint development skill has three kinds of patterns, for an internal site, an internal app, and an external site, and a page on full-screen apps. | Two kinds of patterns |
| 191 | Decisions 185 to 190 have their own branch and pull request, between checkpoints 1.4 and 1.5. | The four branches of decision 172. Phase 1 now has five. |
| 192 | In full screen, SharePoint's Copilot button stays visible above the app, and it works. The app makes room for the pane that Copilot's chat opens in. | Nothing. The button showed, and could not be selected. |
| 193 | The fifteen choices under [look and full screen](#look-and-full-screen) stay as they were built. | Nothing. It confirms what the developer chose where the decisions said nothing. |
| 194 | The documentation of the app, which is the new interface, has its own folder, `docs/app/`. When TrackMaster 2.0 is released, its pages move up to `docs/` and replace the pages that are out of date by then. | `docs/architecture.md` and `docs/how-to/`, next to the planning pages |
| 195 | The [choices of checkpoint 1.5](#choices-of-checkpoint-15) stay as they are. | The part of decision 33 that retired flow 285 |
| 196 | Flow 273 adds a [system note](app-plan.md#system-notes), a type of interaction that only flows add. It can be about any record, such as a consultation or an event. No one can pin it, and the cleanup removes it after 2 years. | Flow 273 added a comment to a row, and the new lists have no comments |
| 197 | Phase 2 has six branches and six pull requests: one for checkpoint 2.1, one for checkpoint 2.2, one for checkpoints 2.3 and 2.4, one for checkpoint 2.5, one for checkpoints 2.6 and 2.7, and one for checkpoints 2.8 and 2.9. When two checkpoints do not work well in one pull request, each gets its own. | One branch and one pull request for the phase (decision 129) |
| 198 | The sixteen [choices of checkpoint 2.1](#choices-of-checkpoint-21) are confirmed before the checkpoint is built. List setup turns comments off at checkpoint 2.1, its checks are written new, and a new list keeps its internal name as its display name while an old list has the name. | Turning comments off at checkpoint 2.7, checks carried over from `create-lists.js`, and an old list and a new list with the same display name |
| 199 | Choices 17 to 25 of [checkpoint 2.1](#choices-of-checkpoint-21) stay as they were built. | Nothing. It confirms what the developer chose while building the checkpoint. |
| 200 | "Remove empty lists" is taken out of List setup when phase 3 or phase 4 is built. | The open point of checkpoint 2.1, with the proposed answer to take it out before List setup runs on the current site |
| 201 | More has a link to the site's recycle bin, which opens SharePoint's own page in a new tab. A screen of TrackMaster's own takes its place in phase 3, as checkpoint 3.7. | Nothing. The app sent deleted rows to the recycle bin and had no way to open it. |
| 202 | The text of the app is 12.5% larger. This size is called Medium, and everyone starts with it. | Body text of 16 pixels |
| 203 | Each person chooses their text size in Profile settings, with a slider that has three notches on each side of Medium. | Nothing. The app had one text size, which followed the browser's own. |
| 204 | Site check does not try to read a flow's run from Power Automate. Phase 11 looks at it again. | The row for it in Site check, and the try that the app plan had for phase 2 |
| 205 | Site check has eight rows: the lists and the library, the directory, a token for Microsoft Graph, its permissions, the site's group, the group calendar, the person's own calendar, and their picture. A calendar row has counts only. A site with no group has no problem. | Four things to check, with no list of the rows |
| 206 | The site owner types a colleague's email address to test the directory. Site check shows the details that SharePoint's own profile service gives. The app does not keep them. | The open point of checkpoint 2.2, with the proposed answer to show yes or no and never a value |
| 207 | The top bar asks Microsoft Graph for the signed-in person's picture only when SharePoint's own picture does not load. | Nothing. Decision 177 did not say what the picture is for. |
| 208 | The six choices of the text size stay as they are. | Nothing. The developer made them where decisions 202 and 203 said nothing. |
| 209 | The nine choices of checkpoint 2.2 stay as they are. | Nothing. The developer made them where decisions 204 to 207 said nothing. |
| 210 | The recycle bin screen is checkpoint 3.7. | The number that the developer chose for decision 201 |

The migration is still tried on a separate site first and then run on
the current site, as decision 60 says. The same screen does both.

Two smaller things follow from decision 126. The split view and the
remembered filters move from phase 1 to phase 3, where the first list
screen uses them. Apache ECharts moves from phase 1 to phase 9, where
the first chart uses it.

Phases 4 to 12 keep the order and the contents they have in the app
plan. That order was already reviewed, each phase needs only the phases
before it, and the app plan's references to phase numbers stay right.

### Sites used while building

| Place | What it is | Used for |
|---|---|---|
| Local test page | A page on the developer's computer, which a small local server serves. From checkpoint 1.2, a stand-in answers the app's requests with made-up rows (decision 153). | Every checkpoint, before anything is uploaded |
| Test site | A separate SharePoint site on the same host as the current site, such as two sites under `https://your-tenant.sharepoint.com` | The administrator, and later the staff, try each checkpoint here. It is the destination of every test migration. |
| Current site | The site the center uses every day, with the TrackMaster 1.0 lists | The source of the migration. The app only reads it until phase 12. |

From checkpoint 2.4 on, the test site holds information about real
people. Give it the same members as the current site and nobody else.
See the [risks of this order](#risks-of-this-order).

### Rules for every phase

1. **One branch and one pull request for each phase, unless the
   administrator chooses another split.** A branch starts from the newest
   `main`. Nothing is pushed to `main`. The administrator merges a pull
   request after trying what it adds. Before each phase starts, the
   developer proposes its branches and pull requests, and the
   administrator chooses (decision 179). Phase 1 has five branches and
   five pull requests: one for checkpoint 1.1, one for checkpoint 1.2,
   one for checkpoints 1.3 and 1.4 together, one for the look and full
   screen, and one for checkpoint 1.5 (decisions 172 and 191). Phase 2
   has six: one for checkpoint 2.1, one for checkpoint 2.2, one for
   checkpoints 2.3 and 2.4, one for checkpoint 2.5, one for checkpoints
   2.6 and 2.7, and one for checkpoints 2.8 and 2.9. When two
   checkpoints do not work well in one pull request, each gets its own
   (decision 197). Each branch starts after the administrator merged
   the pull request before it. Inside a pull request with two
   checkpoints, the developer still builds one, stops, and waits.
2. **As many commits as the work needs.** A phase can have several
   commits (decision 129). The last commit of a checkpoint says which
   checks ran and what a person still has to check by hand.
3. **A checkpoint leaves a working app.** Both build scripts run, the
   automated checks pass, and the app opens on the test site with every
   earlier screen still working.
4. **A screen that is not built yet says so.** Its sidebar button is
   there from phase 1. The screen shows one line, such as "This screen is
   not built yet. It is planned for phase 5."
5. **Shared parts come with their first screen.** A part such as the
   split view or the person picker is built in the phase of the first
   screen that uses it, so it is tried with a real screen. The eight
   parts of checkpoint 1.4 are the exception, and they are tried on the
   parts page.
6. **The rules for browser scripts still apply.** Plain JavaScript, no
   template literals, no inline event handlers, no `eval`, and no tenant
   or site name in the code. Screens are written as Preact function
   calls, with no JSX (decision 141). The app keeps its names inside one
   `TrackMaster` object. Every source file starts with the file header
   from [AGENTS.md](../AGENTS.md). The
   [project preferences](../skills/project-preferences/SKILL.md#project-constraints)
   have the full list. It includes the rules that Sitenalyzer follows
   on SharePoint, such as a name that starts with `trackmaster:` for
   everything the app keeps in the browser.
7. **The app finds a list by its address.** It uses the address, such as
   `/Lists/tmPeople`, and never the display name. On the current site an
   old list has the display name that a new list needs until the
   cutover, so the new list keeps its internal name as its display name
   until then (decision 198).
8. **Internal names have no spaces or symbols.** The
   [naming rules](data-model.md#naming-rules) of the data model apply. A
   column's internal name is in Pascal case, such as `FollowUpDate`. A
   list's internal name starts with `tm`, such as `tmPeople`. The app
   creates the list or column under that name and then gives it its
   display name, which is plain English with spaces and capital letters,
   such as "Follow Up Date" (decision 131). SharePoint then never builds
   an internal name from a display name, which is how the current lists
   got names such as `Group_x0020_Membership`.
9. **Values are text.** The app shows every value from SharePoint as
   text, never as markup. The browser console and every report get list
   names, row numbers, counts, and error text. They never get names,
   email addresses, or notes. For an error, the browser console gets
   the status only, and never SharePoint's own text (decision 159).
   One line is outside the app's control: when a person's picture does
   not load, the browser itself writes a line with the picture's
   address to the console of that person's own browser.
10. **Made-up data only in the repository.** Tests and documentation use
    made-up people and schools.
11. **The test site comes first.** Nothing changes the current site
    before phase 12.
12. **Documentation is part of the phase.** The pages in `docs/` that a
    phase makes wrong are corrected in the same pull request. A phase that
    adds a screen or a step also adds it to the
    [documentation of the app](app/README.md), in `docs/app/`
    (decision 194).
13. **Icons come from Bootstrap Icons.** The app uses an icon from
    [Bootstrap Icons](https://icons.getbootstrap.com/) wherever it has
    one that fits (decision 138). The icon's SVG code is copied into
    `src/app/parts/icons.js`, under the icon's own name, such as
    `person-plus`. The app has no `.svg` files and no icon font, so a
    site owner has no icon files to upload. An icon next to its label
    is hidden from screen readers. A button that shows only an icon has
    its name as text for screen readers.
14. **SharePoint is called through the shared library.** No screen
    calls `fetch`. Every request goes through `spdev.js`
    (decision 143), and that code follows the
    [SharePoint development skill](../skills/sharepoint-development/SKILL.md).
    The library has no TrackMaster name in it. A rule that the skill
    marks "Not tested" is tried on the test site at the checkpoint that
    first uses it, and the skill is updated in the same pull request.
15. **A screen never changes the page itself.** A screen gives Preact a
    description of what to show. It does not build, change, or remove
    elements, and it never uses `dangerouslySetInnerHTML`. A Tabulator
    grid or a chart gets an empty element that Preact leaves alone.

Each checkpoint that adds or changes a screen ends with these checks: an
automated accessibility scan, a pass with the keyboard only, and a pass
at 320 pixels wide and at 200% text size. Each phase ends with a screen
reader pass on the screens it added. The target is WCAG 2.2 AA, as in
the [app plan](app-plan.md#accessibility).

### Files

Phase 1 creates this layout. Later phases add files to it. The app plan
has the full [list of source files](app-plan.md#files).

| File or folder | Purpose | First phase |
|---|---|---|
| `build.ps1` and `build.sh` | The build, for Windows and for other systems. Both write the same files, with LF line endings and UTF-8 with no byte order mark. Both take an optional output folder, which the automated check uses (decision 154). | 1 |
| `.gitattributes` | Keeps `src/lib` and `dist` byte for byte, and the source files, the `*.ps1` files, and the files in `.github` with LF line endings (decisions 154 and 180) | 1 |
| `src/app/build-files.txt` | The source files in the order the build joins them. It has one line for each source file: the built file, a space, and the source file, such as `trackmaster.js parts/core.js`. A line that starts with `#` is a comment. Both build scripts read it, so the order is written once (decision 154). | 1 |
| `src/app/version.txt` | TrackMaster's version, which starts at 2.0-beta1. It is the one place where the version is set. Only the administrator changes it, and the build never does (decision 149). | 1 |
| `src/app/trackmaster.html.txt` | One `div` and one `script` tag, pasted into the web part. A comment at its top has short installing steps (decision 155). | 1 |
| `src/app/trackmaster.js` | The entry point. It adds the style sheet, loads Preact and, from checkpoint 1.2, the shared SharePoint library, and then starts the app. It loads any other file when a screen first needs it. The build puts the files from `parts/` inside one function of it, at a marker line. The entry point calls that function after Preact has loaded, and from checkpoint 1.2 after the library has loaded too (decision 154). | 1 |
| `src/app/trackmaster.css` | The app's styles: the colors of each palette, the shapes of each theme, and every part, in direction A | 1 |
| `src/app/parts/core.js` | The app's site, its requests, and the signed-in person, each through the shared SharePoint library. A person's choices kept in the browser, dates, and safe text. | 1 |
| `src/app/parts/screens.js` | The table of screens, the address of each screen, and the browser's Back button | 1 |
| `src/app/parts/look.js` | The themes, the color palettes, and the text sizes, the choices each person made, and the change to dark colors with the computer (decisions 185 to 188 and 203). The colors and the sizes themselves are in `trackmaster.css`. | 1 |
| `src/app/parts/full-screen.js` | Full screen: the choice, SharePoint's bars and its Edit button, and the page that the app covers (decision 189) | 1 |
| `src/app/parts/ui.js` | The shell, Profile settings, and the shared parts, as Preact components | 1 |
| `src/app/parts/icons.js` | The table of icons: the SVG code of each Bootstrap Icons icon the app uses, under the icon's name | 1 |
| `src/app/parts/data.js` | Reading and saving rows. From phase 2, the saved data in the browser. | 1 |
| `src/app/parts/lists.js` | The table of lists: every list, its columns, and its starting rows. Moved from `create-lists.js`. | 2 |
| `src/app/parts/setup.js` | The work of List setup, with no screen: the check, the run, the starting rows, and "Remove empty lists". The migration uses it too. | 2 |
| `src/app/parts/site-check.js` | The work of Site check, with no screen | 2 |
| `src/app/parts/setup-screens.js` | The List setup and Site check screens, and the message on Home for a site that is missing lists | 2 |
| `src/app/parts/excel.js` | Writing a downloaded Excel file with every value stored as text, and reading the cell values of a file that a person chooses | 2 |
| `src/app/parts/home.js` | Home, the search box, the current team, and what phase 2 adds to Profile settings | 2 |
| `src/app/migration/` | The migration: its rules, the part that reads the source site, the part that saves to the destination, the verification, and the screen | 2 |
| `src/spdev/` | The shared SharePoint library, from checkpoint 1.2: its parts, its own `build-files.txt`, its own README, and its checks. It has no TrackMaster code. See the [shared SharePoint library](sharepoint-library.md). | 1 |
| `src/spdev/spdev.js` | The frame of the library: its file header, the `SPDev` object, and two marker lines. The build puts the library's version and the files from `src/spdev/parts/` inside it, the same way it puts the app's parts inside the entry point. | 1 |
| `src/spdev/version.txt` | The library's version, which starts at 0.1.0. It is the one place where that version is set. Only the administrator changes it, and the build never does. Checkpoint 1.2 adds it (decision 149). | 1 |
| `src/spdev/tests/` | The library's own checks, which use the test runner that comes with Node.js (decision 151), and the one stand-in for SharePoint, `sharepoint-stand-in.js`. The app's checks in `tests/` use that stand-in too, from checkpoint 1.2 (decision 153). The folder also has `load-library.js`, which joins the parts the way the build does so that the checks need no build, and `try-on-a-site.js`, the script for the tries on the test site (decision 161). | 1 |
| `tools/preact/` | The tool that builds `src/lib/preact.min.js` from the published package: `package.json`, `package-lock.json`, an entry file, and `build-preact.js`. It needs Node.js, and only when Preact changes. | 1 |
| `src/lib/` | The library files, with `preact.min.js` among them, their license texts, the license text of Bootstrap Icons, and `sha256sums.txt` | 1 |
| `tests/` | The local test page and the automated checks, which use `@playwright/test` and `@axe-core/playwright` (decision 151). At checkpoint 1.1 it has a small local server, `tests/local-site.js`, that serves `dist/` the way a site does, and no stand-in for SharePoint. From checkpoint 1.2 its checks use the one stand-in in `src/spdev/tests/` (decision 153). Needs Node.js on the developer's computer only. | 1 |
| `.github/workflows/ci.yml` | The GitHub Actions workflow for pull requests. It runs only the checks that the changed files need, so that it stays short (decision 151). | 1 |
| `.github/workflows/release.yml` | The GitHub Actions workflow that builds and checks everything when the administrator creates a release (decision 151) | 1 |
| `dist/` | What the build writes and a site owner uploads. Kept in the repository, so installing needs no build. | 1 |
| `THIRD-PARTY-NOTICES.md` | The libraries and Bootstrap Icons, with their versions and their licenses | 1 |
| `README.md` | One credit line for each library and one for Bootstrap Icons, in its list of the projects this work is based on (decision 140). Nothing else in it changes. | 1 |

The build writes these script files, besides the other libraries:

| File the build writes | Holds | Loaded |
|---|---|---|
| `dist/SiteAssets/scripts/trackmaster.js` | The entry point and every file in `src/app/parts/` | By the web part's one `script` tag |
| `dist/SiteAssets/scripts/preact.min.js` | Preact and its hooks | By the entry point, before the app starts |
| `dist/SiteAssets/scripts/spdev.js` | Every file in `src/spdev/parts/`. The build writes it from checkpoint 1.2 (decision 150). | By the entry point, before the app starts |
| `dist/SiteAssets/scripts/trackmaster-migration.js` | Every file in `src/app/migration/` | Only when a site owner opens the migration screen |

The entry point puts the build code in the address of every file it
loads, so a browser loads the new files after an upgrade. The web
part's own `script` tag gets none (decision 149).

The migration is its own file for two reasons. Nobody else's browser
downloads it. After the old lists are removed, taking the migration out
of the app means deleting that folder and one entry in the table of
screens. The shared library is its own file so that another project can
copy it as it is.

### Names that later phases use

Every part of the app is inside the `TrackMaster` object. These are the
names that later phases depend on. A phase can add to them. Changing one
means changing every screen that uses it, so they are fixed here.

| Name | What it does | Checkpoint |
|---|---|---|
| `TrackMaster.version` and `TrackMaster.build` | The version from `src/app/version.txt` and the build code (decision 149). The page shows both. | 1.1 |
| `TrackMaster.loadFile(name)` | Loads a library, or `trackmaster-migration.js`, once. Says which file is missing when one does not load. | 1.1 |
| `preact` and `preactHooks` | Preact's own functions. A screen uses `preact.h` to describe what to show, and hooks such as `preactHooks.useState` to keep its data. | 1.1 |
| `SPDev` | The shared SharePoint library. Its parts and names are on the [shared SharePoint library](sharepoint-library.md#parts-of-the-library) page. | 1.2 |
| `TrackMaster.core.start()` | Finds the site and the signed-in person through the shared library, once. The app calls it before it shows a screen. | 1.2 |
| `TrackMaster.core.site()` | Gives the address of the site the app is open on, which the shared library found and SharePoint confirmed | 1.2 |
| `TrackMaster.core.request(options)` | Sends one request to SharePoint through the shared library and gives back the data only. The options are the site, the address after the site, the method, the body, and the version of the row for a change. With no site, it uses the app's own site. For a request that saves, it gets the site's request digest, which is a short-lived code that SharePoint requires. It waits and tries again when SharePoint says it is busy, and it turns an error into a message a person can read. | 1.2 |
| `TrackMaster.core.send(options)` | Sends one request the same way, and gives back the status and the row version with the data (decision 156) | 1.2 |
| `TrackMaster.core.readAll(options)` | Reads every page of a long answer, through the shared library | 1.2 |
| `TrackMaster.core.quoted(value)` and `TrackMaster.core.idOf(value)` | Put a value into an address safely: `quoted` for text in a filter, and `idOf` for the number of a row or a person. They are the shared library's functions, so that no screen calls the library itself. | 1.2 |
| `TrackMaster.core.listPath(options)` | Builds the part of an address that finds a list by its own address, such as `/Lists/tmPeople`, on the app's own site. `data.js` uses it. | 1.2 |
| `error.userMessage` | Every failure of a request is an `Error` with `userMessage`: text for the person that says what happened and what to do next, and names no account. A screen shows it. The browser console gets the kind of failure and the HTTP status only (decision 159). | 1.2 |
| `TrackMaster.core.me()` | Gives the signed-in person's ID, name, account, and picture, and whether they are a site owner. The account is the sign-in name. The picture is SharePoint's own photo address for the person. Site owner uses the three checks of the SharePoint development skill, in order (decision 157). The shared library asks SharePoint for them. | 1.2 |
| `TrackMaster.core.profile` | Keeps a person's own choices, such as the current team, in the browser's own database (IndexedDB). It keeps them for each site and each person, so that the test site and the current site do not share choices (decision 162). `set` answers false when the browser keeps a choice only until the page closes. | 1.2 |
| `TrackMaster.core.siteTitle()` | Gives the site's own title, which the top of the sidebar shows under the name TrackMaster (decision 166). It asks SharePoint once for each time the page is loaded. | 1.3 |
| `TrackMaster.data.rows(list, query)`, `row(list, id)`, `add(list, values)`, `save(list, id, values, version)`, `recycle(list, id, version)` | Read and save rows of a list. A list is named by the last part of its address, such as `tmPeople`. `query` has the columns to read, and can have conditions, an order, and a page size. `rows` reads every page. `row` gives the row and its version, and takes an optional list of columns. `save` sends the version the person started from, so the app can tell when someone else saved first, and gives the new version. When SharePoint's answer has no version, `save` and `add` give none, and the screen reads the row before its next change. `recycle` takes the row version too. It reads the row's version first, moves nothing when it differs, and otherwise moves the row to the site's recycle bin with SharePoint's `recycle()` request, because a delete removes a row for good and `recycle()` ignores the version (decisions 156 and 174). | 1.2 |
| `TrackMaster.screens.add(screen)` | Adds one screen to the table of screens: its address alone, such as `settings/list-setup`, its title, a few words on what it is for, the heading it is under in More or Settings, its icon, where its button goes and in which order, who sees it, the file it needs, and the Preact component that shows it. The entry of a screen that is not built yet also has its phase number, and it can have `sitePage`, the address of one of SharePoint's own pages. More or Settings then opens that page in a new tab until the screen is built. A later phase replaces that entry by adding a screen with the same address (decisions 163 and 164). | 1.3 |
| `TrackMaster.screens.open(address)` | Opens a screen by its address. It takes the address alone, such as `person/214`, or the form the browser shows, such as `#tm/person/214` (decision 163). | 1.3 |
| `TrackMaster.screens.href(address)`, `current()`, `find(address)`, `entries(place)`, `isOpen(entry, address)`, and `onChange(listener)` | The rest of the table of screens: the address of a screen as a link needs it, such as `#tm/person/214`; the screen the browser's address names, with the parts after the entry's address, such as `['214']`; one entry; the entries of one place in their order; whether an entry's screen or a screen inside it is open; and a function to call when the address or the table changes. The shell uses them, and a screen uses `href` for its links. | 1.3 |
| `TrackMaster.ui` | The shared parts, as Preact components. Phase 1 has `icon`, which gives the element for one icon from the table of icons by its name, with `hasIcon` and `iconNames`, and `Dialog`, `SidePanel`, `Message`, `Table`, `Field`, `Menu`, `Tabs`, and `Progress`. The look adds `Header`, which every screen starts with, `Card`, `Badge`, `FilterButtons`, and `countText`, which gives words such as "6 of 1,240 people". Preact puts every value in as text. | 1.3, 1.4, and the look |
| `TrackMaster.look.current()`, `choose(choice)`, `load()`, `onChange(listener)`, `themes`, and `palettes` | The look that shows now, a change of it, the read of the kept choice, a call when it changes, and the names of the themes and the palettes (decisions 185 to 188). A screen needs none of these. It uses the style sheet's named colors, such as `var(--tm-text)`, and then works in every palette. | The look |
| `TrackMaster.fullScreen.isOn()`, `canCover()`, `set(on)`, `onChange(listener)`, `topOfPage()`, and `editPage()` | Whether the app should cover the window, whether it may on this page, a change of that, a call when it changes, how far from the top of the window a part can start, and the way to SharePoint's Edit button (decision 189). It also has `cover` and `keepPlace`, which the shell uses. | Full screen |
| `TrackMaster.lists.all`, `startingRows`, `find(name)`, `columns(name)`, `address(name)`, and `mistakes()` | The table of lists: every list, the 12 starting rows, one list by its internal name, its columns with Legacy Key, its address after the site address, and what is wrong in the table. Nothing in the table can be changed while the app runs. | 2.1 |
| `TrackMaster.setup.check(options)` and `TrackMaster.setup.run(options)` | Report what a site is missing, and create it. The options are the site, whether to add the starting rows, and a function that gets the steps. Both give one report with a row for each list. | 2.1 |
| `TrackMaster.setup.addStartingRows(options)` | Adds the starting rows that a site does not have. The migration uses it too. | 2.1 |
| `TrackMaster.setup.missing()` | Says how many lists and libraries the site is missing. It asks SharePoint once for each time the page is loaded. | 2.1 |
| `TrackMaster.core.lists` and `TrackMaster.core.hasPermission(options)` | The lists and columns part of the shared library, and one permission of the signed-in person, so that no other part calls the library itself | 2.1 |
| `TrackMaster.ui.SiteNotice` | The message for a site that is missing lists. Home shows it. | 2.1 |
| `TrackMaster.excel.download(options)` | Writes a downloaded Excel file with every value stored as text. The List setup report and the migration's files use it. | 2.1 |
| The part of `TrackMaster.excel` that reads the cell values of a chosen file | Reads the organization crosswalk that the administrator reviewed | The first checkpoint that needs it |
| `TrackMaster.saved` | The saved data in the browser: refresh it, search it, and clear it | 2.5 |
| `TrackMaster.migration` | The migration. Only in `trackmaster-migration.js`. | 2.3 |

A phase adds a screen without changing a shared file. This is the whole
connection between a new screen and the shell:

```js
// A screen is a Preact component. It gets the parts of its address as properties.
function ListSetup(props) {
    var h = preact.h;
    return h(preact.Fragment, null,
        h(TrackMaster.ui.Header, { title: props.entry.title, icon: props.entry.icon }),
        h('p', null, 'The rest of the screen.'));
}

TrackMaster.screens.add({
    address: 'settings/list-setup',
    title: 'List setup',
    place: 'settings',
    siteOwnersOnly: true,
    view: ListSetup
});
```

Every screen starts with the shared header, which has its one heading of
level 1. An entry also has an icon, an order, and a few words on what the
screen is for, which this example leaves out (decision 164). A later phase replaces the entry of a screen that is
not built yet by adding a screen with the same address, so it changes
no shared file.

### Phases at a glance

| Phase | Name | What it adds | Done when |
|---|---|---|---|
| 1 | App shell and build | The build scripts, the Preact file and the tool that builds it, the entry point, the style sheet, the first parts of the shared SharePoint library, the sidebar and top bar, the address of each screen, the first shared parts, the local test page, the automated checks, and the GitHub Actions workflows that run them | The app opens on the test site, every sidebar button opens its screen, and both builds write the same files |
| 2 | Home and Settings | Settings with List setup, Site check, and the migration from TrackMaster 1.0. Home with the search box, the saved data in the browser, and the current team. | The test site has the migrated data, the counts match, and Home finds a migrated person by typing |
| 3 | People and organizations | The People list, the person screen and form, adding a person, the person menu with "Update now", organizations, saved views, and the Recycle bin screen | A person can be found, read, added, and edited, and "Update now" adds its request row |
| 4 | Consultations, interactions, and events | Their lists and forms, "Add interaction", the Calendar button, My meetings, the files of a record, and event participants | A consultation, a meeting with three people, and an event with participants can be entered from start to finish |
| 5 | Programs and Peer-to-Peer | Program setup, program tracking, steps, money, and the Peer-to-Peer screens | The Peer-to-Peer team can run a school year in the app |
| 6 | Bulk entry, imports, and dropped files | Adding people in bulk, the import screen, Zoom reports, grid entry, and dropped emails and documents | A pasted list, an Excel file, and a Zoom report are added with no duplicates |
| 7 | Lists, groups, mailing lists, and merging | The remaining list screens, groups, research terms and tags, mailing lists, searching notes, and merging people | A mailing list is built from a group, a tag, and a filter, and two made-up duplicates are merged |
| 8 | To-dos, reminders, and cleanup | The to-dos screen, reminder rules, mentions, "Message in Teams", form review, and the Cleanup screen | A follow-up date produces a to-do for the right person, and the cleanup puts old rows in the recycle bin |
| 9 | Reports | The reports and the Reports menu | Each report matches a hand count on the test site |
| 10 | Calendar and files | The calendar and the Files screen | The calendar matches the Events list and the group calendar, and a file is uploaded, shared, deleted, and restored |
| 11 | Remaining screens and review | The email tracker, teams, Field settings, "Refresh publications", the Automation requests screen, the usage pages, the rest of the architecture page, and a full accessibility review | Every screen in the redesign overview exists and the review has no open problem |
| 12 | Go-live | The live migration on the current site and the cutover | The team works in the app on the current site |

### Phase 1: app shell and build

The shell is everything a screen needs around it. When this phase ends,
the app opens, shows its sidebar and top bar, and moves between screens
that say they are not built yet. Phase 1 needs no TrackMaster list, so
it can be tried on any site.

| Checkpoint | What it adds | Try it |
|---|---|---|
| 1.1 Build, entry point, and local test page | `build.ps1`, `build.sh`, `build-files.txt`, and `.gitattributes` (decision 154). `src/app/version.txt` with TrackMaster's version, 2.0-beta1 (decision 149). `tools/preact/` and the file it writes, `src/lib/preact.min.js`, with Preact 11.3.0 or the newest release on that day, its checksum, and its license text. The entry point, which finds its own folder, adds the style sheet, loads Preact, and loads any other file when it is first needed. The style sheet with the colors, type, and spacing of direction A. In `src/lib/`, SheetJS 0.20.3, copied from Sitenalyzer, and Tabulator 6.7.1 or the newest release on that day (decision 152), with their checksums and license texts. `THIRD-PARTY-NOTICES.md`, and a credit line for each library in `README.md`. The `tests/` folder with a small local server, `tests/local-site.js`, and the automated checks (decisions 151 and 153). The GitHub Actions workflows, `ci.yml` and `release.yml` (decision 151). The build and test steps in the project preferences, because from this checkpoint the repository has a build step and automated tests. The build does not write `spdev.js` yet (decision 150). | Run the build. Upload `dist` to the test site and paste the web part. The comment at the top of `trackmaster.html.txt` has the steps (decision 155). The page shows the name TrackMaster, its version, and the build code. Open the page again with `?csp=enforce` at the end of its address. The page looks the same, and the browser console reports no blocked script. |
| 1.2 Requests to SharePoint | The first parts of the shared SharePoint library in `src/spdev/`: the site address, requests, the signed-in person, and permissions. Their checks, with the one stand-in for SharePoint (decision 153). `src/spdev/version.txt` with the library's version, 0.1.0 (decision 149), and the library's own `build-files.txt`. The build step that writes `spdev.js` (decision 150). `core.js` and `data.js`, with the names in the table above. | On the test site, the page shows your name and picture. Open the page again with `?csp=enforce`, now that it loads the library. Then create one made-up list by hand, with the steps the developer gives, and paste a short script into the browser console. The script calls the library that the page loaded, and it prints statuses, counts, and yes or no answers only (decisions 161 and 176). It tries what the [shared SharePoint library](sharepoint-library.md#things-to-try-on-the-test-site) page lists for this checkpoint. Record each result in the skill. |
| 1.3 Sidebar, top bar, and addresses | `screens.js`, `icons.js`, and the layout in `ui.js`. The sidebar with Home, People, Peer-to-Peer, Consultations, Events, Programs, Calendar, Files, Reports, and More, and Settings for site owners, with no headings between the buttons. The top of the sidebar, with the name TrackMaster and the site's own title (decision 166). The button that makes the sidebar narrow (decision 167). The top bar with the person's picture and name. A More screen and a Settings screen, each with its entries as links (decision 165). A screen for each button and each link that says it is not built yet. The two fixed messages, each followed by a "Go to Home" link (decision 168). | Choose each button. Open More and Settings, and choose a link in each. Make the sidebar narrow and wide again. Use the browser's Back button. Bookmark a screen and open the bookmark. Do all of it with the keyboard only, and again in a window 320 pixels wide. |
| 1.4 First shared parts | In `ui.js`, as Preact components: the dialog, the side panel, messages, a table, the boxes of a form, the menu button, tabs, and the progress list for a long job. A parts page, on the local test page only, that shows each part with made-up data. The parts page is never in `dist/` (decision 169). | On the developer's computer, start the local server with `node tests/local-site.js` and open the parts page in a browser (decision 169). Open and close the dialog and the side panel with the keyboard. Read the page with a screen reader. |
| Look and full screen (decision 191) | `look.js` and `full-screen.js`. The two themes and the eight palettes in `trackmaster.css`. The header of a screen, the card, the badge, and the filter buttons in `ui.js`. More and Settings as tiles that say what each screen is for. The menu under the person's name, with Profile settings and, for site owners, "Edit this page". Full screen. The skip button, which no longer covers what is above the app. In the SharePoint development skill, a page for internal apps and a page for full-screen apps. | The steps are under [look and full screen](#look-and-full-screen). |
| 1.5 Documentation | Decisions 60 to 196 in the redesign overview, in a short form, with the rules they change in the data model, the diagrams, and the flow impact page. The daily summary's rule and the monthly cleanup flow are the exception, and checkpoint 8.4 describes them. The line of the [data migration plan](migration-plan.md) that still left out Primary Team, corrected. Checkpoint 2.9 updates the rest of that page. A folder for the documentation of the app, [docs/app](app/README.md) (decision 194), with three pages: a short [architecture](app/architecture.md) page, which phase 11 completes, a page on [using the app](app/usage.md), which each phase adds to, and a how-to page, [build and install the app](app/how-to/build-and-install-the-app.md), with the steps for updating Preact. | Read the pages. The [choices of checkpoint 1.5](#choices-of-checkpoint-15) say what the developer decided. |

More about this phase:

- **The build.** The two scripts need nothing installed. They check each
  library file against its checksum and join the source files in the
  order of `build-files.txt`. They put the parts inside one function of
  the entry point, at a marker line. The entry point calls that
  function after Preact has loaded, so a part can use `preact` and
  `TrackMaster` as soon as it runs (decision 154). From checkpoint 1.2
  the scripts also join the parts of the shared SharePoint library into
  its own file, from the library's own `build-files.txt`, and the entry
  point waits for the library too (decision 150). Sitenalyzer's build
  is the model.
- **Versions and the build code.** The build reads TrackMaster's
  version from `src/app/version.txt` and never changes it. It works out
  a build code, which is the first 12 characters of a SHA-256 checksum
  of every file the build reads. The page shows the version and the
  build code. The entry point puts the build code in the address of
  every file it loads, so that a browser loads the new files after an
  upgrade. The build code is never a date or a time, because both
  build scripts must write the same files (decision 149).
- **Installing steps.** The comment at the top of
  `src/app/trackmaster.html.txt` has short steps, and each checkpoint
  report lists the files to upload. The full how-to page came at
  checkpoint 1.5 (decision 155):
  [build and install the app](app/how-to/build-and-install-the-app.md).
- **Test tools and GitHub Actions.** The automated checks in `tests/`
  use `@playwright/test` and `@axe-core/playwright`, as Sitenalyzer
  does, in their newest releases. The library's own checks use the test
  runner that comes with Node.js. One workflow, `ci.yml`, runs for each
  pull request, and it runs only the checks that the changed files
  need. A separate workflow, `release.yml`, builds and checks
  everything when the administrator creates a release (decision 151).
  The checks are in four groups: the two build scripts and the app's
  source, the Preact file, the app in a browser, and, from checkpoint
  1.2, the shared SharePoint library's own checks, which need Node.js
  and no package. A first job of
  `ci.yml` lists the files a pull request changed, and each group runs
  only when its files changed. A pull request that changes only pages
  in `docs/` installs nothing. The build group also runs on Windows,
  where it adds Windows PowerShell 5.1. The Preact group runs
  `npm audit` on the tool's two packages. When every check of a release
  passes, `release.yml` attaches `dist/` to the release as one zip file
  with its checksum. Neither workflow commits, pushes, or changes a
  version number.
- **The local server and the stand-in.** At checkpoint 1.1, `tests/`
  has a small local server that serves `dist/` the way a site does,
  with a Content Security Policy. It has no stand-in for requests,
  because checkpoint 1.1 sends no request to SharePoint. The one
  stand-in comes at checkpoint 1.2, in `src/spdev/tests/`, and the
  app's checks use it too (decision 153). From then on the local
  server answers the app's requests with the stand-in's made-up site,
  rows, and signed-in person.
- **Preact.** Checkpoint 1.1 adds the tool in `tools/preact/` and the
  file it writes. The tool needs Node.js and npm on the developer's
  computer. The two build scripts do not: they copy the file and check
  its checksum. The checkpoint uses the newest release of Preact on
  that day, after reading its security notices, and runs `npm audit` on
  the tool's two packages. A check builds the file again and fails when
  it differs from the one in the repository. The how-to page has the
  [steps for updating Preact](app/how-to/build-and-install-the-app.md#update-preact),
  and the app plan has [what was tested](app-plan.md#preact) on
  2026-12-11.
- **The shared SharePoint library.** Checkpoint 1.2 builds its first
  parts. Later checkpoints add the others, as the
  [shared SharePoint library](sharepoint-library.md#parts-of-the-library)
  page lists: lists and columns at 2.1, Microsoft Graph at 2.2, the
  same person on two sites at 2.4, files at 2.7, and the term store at
  2.8. Its code starts from the functions in the
  [SharePoint development skill](../skills/sharepoint-development/SKILL.md),
  from `create-lists.js`, and from Sitenalyzer. Each of its source
  files names its three authors.
- **Credits.** The change that adds a library also adds its credit
  line to `README.md`, as Sitenalyzer does: the library's name and
  link, what it does, what TrackMaster uses it for, the version that is
  included, and its license. The last line of that list points to
  `THIRD-PARTY-NOTICES.md` for the full license texts. The Description
  section of `README.md` is not changed, because it still has to match
  the version of TrackMaster that the center uses today.
- **The libraries.** SheetJS and Tabulator come in phase 1, because
  phase 2 writes Excel files and the Tabulator check is at checkpoint
  1.4.
  Apache ECharts comes in phase 9 with the first chart, so its version
  is checked for security notices when it is first used. Before a
  library file is added, its version is checked for published security
  problems. Every library is added in its newest release on that day,
  wherever possible, so Tabulator is 6.7.1 and not the 6.6.1 that
  Sitenalyzer has. No published security notice names any Tabulator
  version, as checked on 2026-12-11 (decision 152). The Tabulator files
  come from the `tabulator-tables` package on npm. The SheetJS file
  comes from the SheetJS site, and it has the same checksum as the copy
  in Sitenalyzer.
- **The Tabulator check.** The app uses Tabulator for a table where it
  fits (decision 136). At checkpoint 1.4, the parts page shows a
  Tabulator grid next to the app's own table. Both are tried with the
  keyboard and a screen reader, because a part from a library has to
  pass the same checks as the app's own parts. The grid is drawn inside
  an element that Preact leaves alone. The result goes in the pull
  request. A problem the check finds is corrected in the app's own
  code before a screen uses Tabulator, as Sitenalyzer did for the
  column headings.
- **Icons.** Checkpoint 1.3 adds `icons.js` with the icons of the
  sidebar and the top bar. `THIRD-PARTY-NOTICES.md` names the version
  of Bootstrap Icons they were copied from, and `README.md` gets its
  credit line. A later phase adds the
  icons its screens need to the same table. The parts page shows every
  icon with its name.
- **The other parts of the top bar.** Phase 1 shows the picture and the
  name, with the menu that has Profile settings and, for site owners,
  "Edit this page". Checkpoint 2.5 adds the search box, and the current
  team to the menu. The "Add" button comes in phase 3, My meetings in
  phase 4, and the to-do count in phase 8.
- **The sidebar.** It has no headings between its buttons. Its top
  shows the name TrackMaster and the site's own title, which the app
  reads from SharePoint, in place of the words "Depression Center" in
  the mockup. The breadcrumb of the mockup, the line of links that says
  where a screen is, comes in phase 3, with the first screen that is
  inside another (decision 166). The button that makes the sidebar
  narrow is built at checkpoint 1.3 (decision 167).
- **More and Settings.** In phase 1, each one opens a screen that lists
  its entries as links. Each link opens a screen that says it is not
  built yet (decision 165). The entry of such a screen has its phase
  number, and a later phase replaces the entry by adding a screen with
  the same address (decision 164).
- **Settings is hidden, and SharePoint still decides.** The app hides
  Settings from everyone who is not a site owner. A person who types the
  address of a Settings screen sees "Only site owners can open this
  screen." and a "Go to Home" link (decision 168).

Automated checks added in this phase:

- Both build scripts write the same files, and the `dist` folder in the
  repository matches a new build. The check gives each script its own
  output folder, so it does not change `dist` (decision 154).
- A changed library file stops the build with a message that names it.
- The Preact file in the repository is the same as a new build from the
  versions in the lock file.
- The app's source has no `dangerouslySetInnerHTML`, no `innerHTML`, and
  no call to `fetch` outside the shared SharePoint library.
- The shared SharePoint library passes its own checks, with and without
  `_spPageContextInfo` on the page.
- A screen that is drawn again keeps the keyboard focus on the same
  element.
- A busy answer from SharePoint is tried again after the wait SharePoint
  asked for. An expired request digest is replaced and the request is
  sent again. A request that fails because the sign-in ended is not
  sent again (decision 158).
- A value that looks like markup, such as `<img src=x>`, shows as that
  text.
- Every sidebar button opens its screen, the Back button returns, and an
  unknown address shows "TrackMaster has no screen at this address." and
  a "Go to Home" link (decision 168).
- A person who is not a site owner sees no Settings button and cannot
  open a Settings address.
- An icon name that is not in the table of icons fails a check. The
  app's source has no `.svg` file and no address of an icon file.
- The accessibility scan passes on the shell and on the parts page.

#### Choices of checkpoints 1.3 and 1.4

The developer made these choices where this page said nothing, and the
administrator confirmed them on 2026-12-14 (decision 183).

1. **The parts page is the app with one more screen.** The local
   server serves it at `/SitePages/parts.aspx`, next to the app's own
   page. Its script, `tests/parts-page.js`, adds a screen named Parts
   to the table of screens and opens it, so the parts show inside the
   shell with the app's own styles. The screen has no sidebar button.
2. **The version and the build code show under every screen.** One
   line at the bottom of the screen says "Version 2.0-beta1, build" and
   the code, whatever width the sidebar has. The sidebar shows the
   name TrackMaster and the site's title only.
3. **The width of the sidebar is a choice of the person.** The app
   keeps it with `TrackMaster.core.profile` under the name `sidebar`,
   for each person and each site, so the sidebar opens as the person
   left it.
4. **The site's title is one request.** `TrackMaster.core.siteTitle()`
   reads it from `/_api/web` when the page opens. When that read fails,
   the sidebar shows the name TrackMaster alone, and the browser console
   gets the status.
5. **The skip control is a button.** "Skip to the screen" is the first
   thing the keyboard reaches in the app. It is a button and not a link,
   because a link to a part of the page would change the address, which
   names the screen.
6. **The focus moves to the screen when a screen opens.** The keyboard
   focus goes to the box that holds the screen, so a screen reader reads
   the new screen from its heading. It does not move when the page
   opens, because the person may be reading the SharePoint page around
   the app.
7. **The two fixed messages have headings.** "Screen not found" is above
   "TrackMaster has no screen at this address.", and "Site owners only"
   is above "Only site owners can open this screen.", so every screen
   has one heading of level 1. The address that was typed never shows.
8. **The addresses of More and Settings.** An entry of More has a
   top-level address, such as `organizations`, because it is a main
   record. An entry of Settings is under `settings/`, such as
   `settings/list-setup`, as the example on this page shows.
9. **The phases of the screens that are not built yet** come from the
   [phases table](#phases-at-a-glance): Home 2; People and Organizations
   3; Consultations, Events, and Referrals 4; Peer-to-Peer and Programs
   5; Add people in bulk, Import, Grid entry, and Email address endings
   6; Publications, Groups and communities, and Research terms and tags
   7; Form review, Reminder rules, and Cleanup 8; Reports 9; Calendar
   and Files 10; Email tracker, Teams, Field settings, and Automation
   requests 11.
10. **A screen's view gets four properties:** the address that was
    opened, the parts after its entry's address, the signed-in person,
    and its entry. A screen that needs a file, such as the migration,
    shows a line that says it is loading while `TrackMaster.loadFile`
    loads the file.
11. **The words that only a screen reader gets.** The top bar says
    "Signed in as" before the person's name. A message starts with
    Note, Done, Warning, or Error, and a step of the progress list
    starts with Waiting, Running, Done, Failed, or Skipped, so the icon
    and the color are never the only sign. A box of a form that is not
    required says "(optional)" after its label, as the mockup does.
12. **The names of the parts.** The dialog uses the browser's own
    dialog element. The side panel is a dialog that does not block the
    screen behind it. The table has a sort button in each column
    heading when the screen sorts the rows, and its scrolling box can
    take the keyboard focus. The menu button, the tabs, and the
    progress list follow the keyboard rules of the
    [accessibility skill](../skills/accessibility/SKILL.md).

The Tabulator check of checkpoint 1.4 found two things. The automated
scan reports one problem in the grid: its scrolling box, a `div` that
can take the focus, is a child of the element with the role `grid`,
which allows rows only. The Tab key reaches that scrolling box and
nothing else in the grid, so its column headings, which sort, work with
the pointer only. The app's own table has neither problem. A screen that
uses Tabulator corrects both in the app's own code first, as the rule
above says.

#### Look and full screen

The themes, the palettes, Profile settings, and full screen are between
checkpoints 1.4 and 1.5 (decision 191). Try them on the test site:

1. Upload the files in `dist/SiteAssets/scripts` and
   `dist/SiteAssets/styles`, and open the page. TrackMaster fills the
   whole window.
2. Select your name at the top right, then Profile settings. Choose
   each theme and a few palettes. Reload the page. Your last choice is
   still there.
3. Choose Navy. Change your computer between light and dark mode. The app
   changes with it, and shows Night in dark mode. Clear "Use dark colors
   when this computer does" and change the mode again. The app stays as
   it is.
4. Select "Exit full screen" at the bottom of the sidebar. SharePoint's
   bars are back, and nothing of the app covers them. Make the window
   narrow and select Menu. The top of the menu and its Close button
   show. Select "Full screen".
5. As a site owner, select your name, then "Edit this page". SharePoint
   opens the page for editing. Publish the page. The app shows in its
   place, and "Full screen" covers the window again.
6. Open a new tab with the page and press the Tab key many times. The
   focus stays inside the app, and you can always see where it is.
7. Add `?csp=enforce` to the address and repeat steps 1 and 2.
8. In full screen, select SharePoint's Copilot button in the lower right
   corner. Copilot opens, and you can see it and type in it. When its chat
   opens at the right side, the app gets narrower. Close the chat. The app
   fills the window again. The parts of the app near the button work too.

The developer made these choices where the decisions said nothing, and the
administrator confirmed them on 2026-12-16 (decision 193).

1. **Everyone has a way out.** "Exit full screen" is at the bottom of
   the sidebar for everyone, next to "Collapse sidebar". In a narrow
   window it is in the menu that the Menu button opens. In a low window,
   scroll the sidebar to reach it. "Edit this page" is in the menu under
   the name, because only site owners need it.
2. **The choice lasts as long as the browser tab.** The app keeps it in
   the browser's storage for the tab, for each page. A new tab starts in
   full screen again.
3. **What the app covers is out of reach.** The app gives the parts of
   the page behind it the browser's `inert` attribute, and takes it away
   when it no longer covers them. Without it, the Tab key would move
   through SharePoint's bars where nobody can see them. When the app
   covers the control that has the keyboard focus, the focus moves into
   the app.
4. **The app covers the window only after it has started.** A person
   who sees a start message, or an error, still has the SharePoint page.
5. **A page that is open for editing is never covered.** SharePoint puts
   `Mode=Edit` in the address, with no event that says so. The app looks
   again each time something on the page changes.
6. **Sky has brighter buttons than its drawing had.** With the dark blue
   buttons of the drawing, Sky and Navy looked almost the same in
   Profile settings.
7. **The headings of More.** Its tiles are under "Records" and "Bulk
   entry", the two groups that the app plan names.
8. **The side panel and the drawer start under SharePoint's bars** when
   the app is not in full screen, so that the bars do not cover their
   Close buttons.
9. **What covers a part of the screen closes when the focus leaves it.**
   The menu under the name does, and so does the menu of a narrow window.
   A side panel does when it covers the whole window. The Escape key
   closes a side panel from any place in the app.
10. **"Edit this page" selects the page's own button only.** The site's
    navigation can have a button named "Edit" too. When the app does not
    find the one of the page, it says where the button is.
11. **The app says when a choice is not kept.** A browser can refuse to
    store data. The app then uses the choice until the page closes, and
    a message right under the choice says so.
12. **The end of a side panel has room under it.** A person can scroll its
    last control out from under SharePoint's Copilot button.
13. **The app leaves room for a pane of SharePoint.** The page gets
    narrower when SharePoint opens a pane at its right side, such as
    Copilot's chat. The app then gets narrower by the same width. When
    little width is left, the sidebar shows its icons only. When less than
    320 pixels are left, SharePoint's page shows until the pane
    closes. Microsoft does not document the pane's size, so the app
    measures it.
14. **A long screen stays at the same place.** When a person turns full
    screen on or off, the app scrolls to the part they were reading.
15. **The local test page has pretend SharePoint bars.** The file
    `tests/sharepoint-bars.js` adds them, with an Edit button that opens
    the page for editing as SharePoint does, and a Copilot button above
    the app that opens a pane next to it. It is never in `dist/`.

The names of SharePoint's own bars and of its Edit button are not
documented, and the local test page only imitates them. So each change to
full screen, "Exit full screen", or "Edit this page" is tried on the test
site too.

#### Text size

Decisions 202 and 203 have their own branch and pull request, after
checkpoint 2.1. The [app plan](app-plan.md#text-size) has the seven sizes.
Try them on the test site:

1. Upload `SiteAssets/scripts/trackmaster.js` and
   `SiteAssets/styles/trackmaster.css`, and open the page. The text is a
   little larger than before.
2. Select your name, then Profile settings. Drag the slider under "Text
   size" to each end. The text and the icons next to it change. The
   pictures, the space, and the width of the sidebar stay. A button or a
   row gets larger when its text needs the room.
3. Select the large A and the small A a few times without moving the
   pointer. Then use the arrow keys, Home, and End on the slider.
4. Choose Largest, and open More, Settings, and List setup. No text is cut
   off, and no screen scrolls sideways. Repeat in a narrow window.
5. Reload the page. Your size is still there.
6. If you can, do step 3 with a screen reader. It says the name of each
   size, such as "Very large".

On 2026-12-17 the administrator reported that the text size works on the
test site, and later the same day that all the sizes look fine. Nobody has
tried it with a screen reader yet.

The developer made these choices where the decisions said nothing. The
administrator confirmed them on 2026-12-17 (decision 208):

1. **The steps are not all the same.** Body text is 15, 16, 17, 18, 20, 22,
   or 24 pixels. Very small is the size that the app had before.
2. **"Text size" is the first choice in Profile settings.** Less of the
   page moves above the slider when the text changes there.
3. **Two buttons, and not only a slider.** Some people cannot drag, and
   some phones move a slider only when a person drags it.
4. **Lines of text stay about 80 letters long.** The sentence at the top of
   a screen and the messages get wider when the text gets larger.
5. **The icons next to the text change with it.** The other pictures stay.
6. **The slider and its buttons stay under the pointer.** The text above
   them gets another height at each step. The app scrolls by the same
   distance. At the top of the screen it cannot scroll, so it leaves space
   above "Text size" until the person opens another screen.

#### Choices of checkpoint 1.5

The developer made these choices where this page said nothing. The
administrator confirmed them on 2026-12-16 (decision 195):

1. **Short decisions in the overview.** The redesign overview has each
   decision from 60 to 196 in one or two sentences. The app plan keeps the
   full text, so that a detail is in one place only.
2. **A page for the people who use the app.** The usage pages were planned
   for phase 11. The first one is here already, because people can choose a
   theme, colors, and full screen today.
3. **Four starting reminder rules.** Decision 96 removed the rule for
   referrals, and the app plan added one for interactions. The data model now
   has that one in its place, so the number of starting rules is still four.
4. **Flow 285 stays.** Decision 33 retired it. The app plan then gave it one
   job, to keep Primary Team right when someone changes a team directly in
   the list. The flow impact page counts it under the flows to change.
5. **Flows 162, 249, and 303 count as changed.** They no longer need only
   new list names, because the app asks for their work through Automation
   Requests.
6. **The import flows wait.** The import screens of phase 6 replace four
   flows. The flow impact page says not to change them before then.

One question came up. Comments are turned off on the new lists, and flow 273
adds comments. Decision 196 answers it: the flow adds a
[system note](app-plan.md#system-notes) instead. The list definitions have the new
interaction type System note and the new source Flow, and no longer requires
Logged By.

### Phase 2: Home and Settings

This phase makes the app able to prepare a site and fill it. It ends
with the center's real data on the test site, so every later screen is
tried with it.

| Checkpoint | What it adds | Try it |
|---|---|---|
| 2.1 List setup | `lists.js`, `setup.js`, and `excel.js`. The lists and columns part of the shared SharePoint library, and a stand-in that can create and change lists and columns. The List setup screen, in place of the entry that phase 1 added. The line for a site that is missing lists. The Settings screen stays as phase 1 built it. In More, a link to the site's recycle bin (decision 201). | The test site has none of TrackMaster's lists. Check reports 42 lists, 1 document library, and 504 columns to create. Create them. A second Check reports nothing to do. Then do the [tries of checkpoint 2.1](#tries-of-checkpoint-21). The automated checks cover a site that has the 37 earlier lists, where Check reports 5 lists, 1 document library, and 53 columns to add. |
| 2.2 Site check | `site-check.js` and the Site check screen, which reports what works on this site. The Microsoft Graph part of the shared SharePoint library, which also gives the signed-in person's picture (decisions 177 and 207), and reading one person's profile. A stand-in that answers for Microsoft Graph. | Open Site check on the test site and compare it with the tests of 2026-12-09 and 2026-12-10 in the app plan. Then do the [tries of checkpoint 2.2](#tries-of-checkpoint-22). |
| 2.3 Migration: the screen and the check of the two sites | `trackmaster-migration.js` with the screen, the part that reads the source site, and the rules. "Check the two sites". | Type the current site as the source and the test site as the destination. The check lists every source list with its row count and reports no column without a rule. |
| 2.4 Migration: reference lists, people, and their links | Steps 1 to 3 of the [migration steps](#migration-steps), with the organization crosswalk | Run "Check only", read the report, then Copy. In SharePoint, the new People list on the test site has the people, and the lists next to it have their email addresses, groups, and tags. Run Copy again. No row is added twice. |
| 2.5 Home, search, and the current team | `home.js`. The saved data in the browser. The search box on Home and at the top of every screen. The current team in the menu under the picture, and "Clear saved data" in Profile settings. | Type part of a name, a uniqname, and a department. The right people show as you type. Change your current team. |
| 2.6 Migration: activity lists | Steps 4 and 5 | Check the count of each list against the report. Open a few consultations and applications in the lists on the test site. |
| 2.7 Migration: files, comments, and dates | Steps 6 to 8 | A row that had two attached files has a folder with both in Record Files. A row that had a comment has a Note interaction with the comment's text, its author, and its date. A migrated row shows who created it and when, as on the current site. |
| 2.8 Migration: the Events calendar | Step 9, which is optional and off to start with | With the test site as the destination, turn the option on and copy. The calendar on the test site has the same events, and a repeating event repeats the same way. Copy again. No event is added twice. |
| 2.9 Migration: verification and a full run | Step 10, and the updated [data migration plan](migration-plan.md) | Run the whole migration again on the test site from the start. The verification report has no failure. |

#### List setup

List setup is the first screen in Settings. It does what the script
`create-lists.js` did, with the same list definitions.

| Part of the screen | What it does |
|---|---|
| Check | Reads the site and says what it would create or correct, such as "List setup would create 5 lists and 1 document library and add 53 columns." It changes nothing. It shows each list as To create, To change, Up to date, or Problem, and names each setting it would change. |
| Create or update lists | Available after a check. It asks the person to confirm, and the question names the site's address. It creates what is missing and corrects a column whose display name, required setting, description, or choices differ. It adds a missing index, unique setting, or validation rule and never removes one. The Title column follows the same rules. It also turns comments off on each list. |
| Add the starting rows | A check box that is off to start with (decision 133). When it is checked, the run also adds the starting rows: the shared "Inquired" step, the four reminder rules, the five field settings for projects, and the two cleanup rules. It adds only the ones that are missing, and it never changes one that is already there. |
| Report | One row for each list: Created, Up to date, Changed, or Problem. Each problem says what to do. The report can be downloaded as an Excel file. |
| Remove empty lists | For starting over on a test site. It first shows the lists it would move and changes nothing. It then asks the person to confirm, and the question names the site's address and the number of lists. It moves the TrackMaster lists that have no rows to the recycle bin. It never touches a list that has rows, or a list that a kept list points to. It is taken out when phase 3 or phase 4 is built (decision 200). |

- **One set of list definitions.** The definitions moved from
  `create-lists.js` to `lists.js` without a change: 42 lists, 1 document
  library, and 504 columns. List setup, the forms, and the migration all
  read them from there.
- **Internal name first, display name second.** List setup creates each
  list and each column under its internal name, such as `FollowUpDate`,
  and then gives it its display name, such as "Follow Up Date"
  (decision 131). It reads the column back and reports a problem when
  SharePoint gave it any other internal name. `create-lists.js` did
  this for lists and calculated columns only. For the other columns it
  sent both names in one request. The lists and columns part of the shared SharePoint
  library does the two steps and the check, so the migration and every
  later screen create a list or a column the same way. Reports and
  Power Automate flows then use names such as `FollowUpDate`.
- **Starting rows and the migration.** The check box is for a site
  that migrates nothing. With the check box off, List setup adds no row
  to any list. The migration adds the starting rows itself, as the
  [migration plan](migration-plan.md) says. List setup and the
  migration give a starting row the same Legacy Key, which starts with
  `Default:`, such as `Default:Inquired`. So a site never gets a
  starting row twice, and a site owner can check the box later to add
  the ones that are missing.
- **A column added by hand.** A column that someone adds in SharePoint
  with the name "Favorite Color" gets the internal name
  `Favorite_x0020_Color`. Check reports such a column on a TrackMaster
  list. The how-to page for site owners says how to add a column:
  create it as `FavoriteColor`, then rename it.
- **A site with no lists.** The app opens on a site that has none of
  TrackMaster's lists. A site owner sees "TrackMaster's lists are not on
  this site yet." and a button that opens List setup. Anyone else sees
  "TrackMaster is not set up on this site yet. Ask a site owner to
  finish the setup."
- **The console script.** Checkpoint 2.1 removed
  `migration/create-lists.js` (decision 130), after List setup had
  created the lists on the test site. Its instructions are now in
  [Set up the lists](app/how-to/set-up-the-lists.md). Choice 15 below
  says where the rest of its page went.
- **Checks written new.** The checks that `create-lists.js` passed
  against a stand-in were never in the repository. Checkpoint 2.1 wrote
  the checks of List setup new, from the list on the page of that script.
  The page also had six things nobody had checked on a real site yet.
  The [tries of checkpoint 2.1](#tries-of-checkpoint-21) have those six
  and more.

#### Choices of checkpoint 2.1

The developer proposed these answers where this page was unclear, wrong,
or silent. The administrator confirmed all sixteen on 2026-12-16, before
the checkpoint was built (decision 198). The developer reports any
further choice in the pull request of the checkpoint.

1. **A display name that is taken.** SharePoint allows one list with a
   name on a site. When an old list has the display name that a new list
   needs, the new list keeps its internal name as its display name, such
   as "tmPeople". The report shows that list as "Waiting for the
   cutover", not as a problem. A later run gives the list its display
   name, once the old list is renamed.
2. **Checks written new.** The checks of List setup are new work. The
   one stand-in, in `src/spdev/tests/`, learns to create and change
   lists and columns, to set the permissions of a list, and to move a
   list to the recycle bin. Its lists have SharePoint's own columns.
3. **The Title column is like every other column.** List setup adds a
   missing index or unique setting to it and never removes one. The
   console script removed one that the definition did not ask for.
4. **List permissions are checked.** Check reads the level that site
   members have on Taxonomy, Tags, and Cleanup Rules, and the Tags
   setting that lets a person change only their own rows. It reports a
   difference. A run finishes a change that an earlier run started and
   did not finish.
5. **Comments are turned off at this checkpoint.** List setup sets the
   list's `DisableCommenting` setting on every TrackMaster list. The
   administrator tries that setting on one made-up list first. If
   SharePoint refuses it, the how-to page gives the steps in the list
   settings, and List setup reports each list that still allows
   comments. Checkpoint 2.7 then changes nothing in List setup.
6. **Starting rows are written once.** `lists.js` holds the 12 starting
   rows with every value and Legacy Key. The keys are `Default:Inquired`,
   `Default:` and the rule's name for the four reminder rules and the
   two cleanup rules, such as `Default:Interactions older than 2 years`,
   and `Default:<column>:<Project or All>` for the five field settings.
   List setup and the migration add them through one function. The two
   programs that the migration adds, Automation Projects and Code
   Publishing, are not starting rows.
7. **The report is an Excel file.** One shared part of the app,
   `excel.js`, writes it and stores every value as text. The report has
   the list, the column, the status, and the app's own message with the
   HTTP status. SharePoint's own text shows on the screen only and is
   never in the file.
8. **Names.** The pull request of checkpoint 2.1 proposes the names of
   the lists and columns part of the shared library, and what
   `TrackMaster.lists` gives, and adds them to the tables of names. The
   list definitions are part of `trackmaster.js`, which grows by about
   79,000 bytes.
9. **"Remove empty lists" asks first.** It shows what it would move,
   then asks with the site's address and the number of lists. It keeps a
   list that has rows and every list that such a list points to, and
   says which lists stayed and why. Afterward it names the lists to
   delete from the site's two recycle bins before creating them again.
10. **Choices come from the definitions.** List setup makes the options
    of a choice column match `lists.js`, as the console script does.
    Check names each option it would remove and how many rows use it.
    A new option is added to `lists.js`, and the how-to page says so.
11. **Display names come from the definitions.** List setup changes a
    renamed list or column back. Check shows the display name on the
    site and the one it would set, so the person sees it before the run.
12. **Other settings.** List setup corrects the description of a list
    and of a column. It reports a text limit, a number limit, or a plain
    default value that differs, and does not change it. It also reports a
    formula in place of a plain default value, and the other way around.
    It does not compare one formula with another, because SharePoint can
    store a formula in another form. A Title column gets TrackMaster's
    default value only when it has none.

    SharePoint has to refuse to delete a tag or a term that is in use.
    List setup puts that rule back when it is missing. It reports a delete
    rule that somebody added to another lookup column. It also reports these
    when they differ: how many versions of a row SharePoint keeps, dates
    with or without a time, plain or formatted text, whether a person can
    type an option of their own, and what a calculated column gives.

    It does not compare what only SharePoint's own forms and views show:
    the number of decimals, the height of a text box, a menu or option
    buttons, and the columns of the All Items view.
13. **Columns that List setup did not create.** Check reports a column
    with encoded characters in its internal name only when it is not one
    of SharePoint's own columns, such as `Created_x0020_Date`. It lists
    any other column that no definition has as a note. List setup never
    changes or removes either kind.
14. **A site that is missing lists.** The app reads the addresses of
    the site's lists once when it starts. With none of TrackMaster's
    lists, Home shows the two messages under "A site with no lists".
    With some missing, a site owner sees one line with the number, such
    as "This site is missing 3 lists.", and a button that opens List
    setup. Everyone else keeps working. Until Home is built, the line
    shows above the sentence that says Home is not built yet.
15. **Removing the console script.** The steps of the migration scripts
    page go to a new how-to page, `docs/app/how-to/set-up-the-lists.md`.
    Its choices about the definitions go to the
    [data model](data-model.md). Its record of what was tested goes to
    the table of tries on the
    [shared SharePoint library](sharepoint-library.md#things-to-try-on-the-test-site)
    page. `migration/README.md` is removed with the script, and every
    page that names either one is corrected in the same commit.
16. **The Settings screen stays as phase 1 built it.** Checkpoint 2.1
    replaces the List setup entry with the real screen and adds nothing
    else to Settings.

The developer made these further choices while building the checkpoint. The
administrator confirmed them on 2026-12-16 (decision 199):

17. **The work and the screen are two files.** `setup.js` does the work and
    `setup-screens.js` shows it, so the migration can use the first one
    alone. `check` and `run` take their options by name.
18. **Reading Excel files waits.** Nothing in this checkpoint reads one, so
    `excel.js` only writes them for now.
19. **Earlier versions of rows.** A new list keeps 50, as the console script
    did. List setup also turns this on for a list where it is off, and never
    changes the number on a list that has it on.
20. **A list that is wrong comes first.** When a list is at a wrong address,
    is a library in place of a list, or was deleted while other lists point
    to it, Check says that List setup cannot change anything until somebody
    corrects that list, and "Create or update lists" is not available. A
    deleted list is restored from the recycle bin, because a new one would
    lose every link. A run that cannot create a list stops before it adds
    columns, because columns that point to that list would fail.
21. **A level that somebody chose stays.** When the site members have
    another level than the plan says on Taxonomy, Tags, or Cleanup Rules, and
    it is not one that a stopped run leaves, the report says so and List setup
    does not change it.
22. **A removed list never leaves a broken column behind.** "Remove empty
    lists" also keeps a list that any other list of the site points to, a
    hidden list too. When SharePoint refuses to show the columns of a list
    on the site, it moves nothing and names that list. It moves a list
    before the lists that it points to.
    People and Teams point to each other, so it asks for the rows of both
    before it moves one. If SharePoint then refuses the other one, the
    result names the list to restore. SharePoint refuses to move both lists
    of a lookup that has a delete rule, such as Tag Links and Tags. So the
    removal takes the rule away right before the move, and puts it back when
    the list stays.
23. **Home asks for the lists.** The app reads the addresses of the lists
    when Home first shows, once for each time the page is loaded, and again
    after a run. It sends no such request for a person who opens another
    screen. While List setup runs, and after it ended, Home says so to a
    site owner until they open List setup.
24. **A second script for the test site.** `try-lists-on-a-site.js` creates
    one made-up list with a column of each kind, turns comments off and reads
    the setting back, and moves the list to the recycle bin. It comes before
    the first run of List setup.

25. **A display name that another column has.** When two TrackMaster columns
    have each other's names, a run gives both their own. When somebody added
    a column with a name that TrackMaster needs, the report says to rename
    that column.

No point of checkpoint 2.1 is open. "Remove empty lists" stays while the app
is tried on the test site, and is taken out when phase 3 or phase 4 is built
(decision 200). After go-live, several lists are empty on purpose.

#### Tries of checkpoint 2.1

The administrator does these on the test site, which had none of
TrackMaster's lists before the first run. A run reads the site again at its
end and compares it with the table of lists. So a report with no problem
also says that the settings it compares are on the site.

| Try | Result |
|---|---|
| Check on a site with none of the lists | Worked on 2026-12-16. Every list and the library showed as "To create". |
| Create | Worked on 2026-12-16, in a little over 3 minutes. The report has the 42 lists and the library as "Created", and no problem and no note. |
| The Record Files library is at `/tmRecordFiles`. Attached files and comments are off on the lists. Taxonomy, Tags, and Cleanup Rules have their permissions. | The comparison at the end of that run found no difference. |
| The names of one column of each kind, created in two steps, with `try-lists-on-a-site.js` | Worked on 2026-12-16, for all 13 kinds |
| Comments turned off, and a delete rule added and taken away, on the made-up list of the same script | Worked on 2026-12-16 |
| A second Check that reports nothing to do | To try |
| Interaction Date on a new row | To try. On the made-up list, a date column of the same kind started as the current date. |
| The formulas of the 18 calculated columns, compared in the list settings with `src/app/parts/lists.js` | To try. The run created all 18 in the first of its two ways. |
| A changed column, which a second run corrects | To try |
| "Add the starting rows": the 12 rows are added once, and a second run adds none | To try |
| A column added by hand with the name "Favorite Color", which Check reports | To try |
| "Remove empty lists" | On 2026-12-16 it moved 38 lists and the library. SharePoint refused Taxonomy Links and Tag Links, because each has a lookup with a delete rule, so Taxonomy and Tags stayed too. The app now takes the rule away right before the move. On 2026-12-17 this worked for the four lists that had stayed. |
| The link to the recycle bin in More: it opens SharePoint's page in a new tab, and TrackMaster stays open in its own tab | Worked on 2026-12-17 |
| The deletes from both recycle bins, and Create again. List setup reports any list that SharePoint creates at another address. | Worked on 2026-12-17 |
| The report as an Excel file | Worked on 2026-12-16 |

#### Site check

Site check is the second screen in Settings. A site owner can type the
email address of a colleague, and then selects Check. The app tries
eight things and says for each one whether it works. For each one that
does not, it says what to do, and in one sentence what the app does
without it. It changes nothing. The app plan has
[the eight rows](app-plan.md#site-check).

- **The work has its own file.** `site-check.js` draws nothing, as
  `setup.js` does, so its checks need no browser.
- **One failure stops nothing else.** Each row has its own result. The rows
  that need a token say "Not checked" when the page cannot get one, so one
  cause counts as one problem.
- **The read decides, and not the permissions.** Microsoft says that a page
  may look inside a token only to find out why something does not work. So
  Site check sends each read, and uses the permissions only to explain a
  refusal.
- **The library only reads from Microsoft Graph.** It has no function that
  changes something there. It refuses every address outside
  `https://graph.microsoft.com/v1.0/`.

#### Choices of checkpoint 2.2

The administrator answered the four open points of this checkpoint before it
was built (decisions 204 to 207). The developer made these choices where the
decisions said nothing. The administrator confirmed them on 2026-12-17, after
trying Site check on the test site (decision 209):

1. **One button.** Check tries everything. With no address in the box, the row
   of the directory says "Not checked".
2. **The results are a list, and not a table.** Each result has sentences to
   read. In a narrow window a table would make people scroll sideways to
   read them.
3. **Three answers are not problems:** a site with no group, a person who has
   no profile in the directory, and a person with no picture in Microsoft
   Graph.
4. **No download.** The results can have a colleague's details, so the app
   offers no file. List setup has the report about the lists.
5. **The lists are counted, and not compared.** Check in List setup compares
   their columns and settings.
6. **The app stops asking for a token after two reloads.** Microsoft confirms
   that SharePoint can reload the page each time a script asks for a token,
   while a request for a permission waits for an administrator. The app
   counts the visits that ended while it waited for a token, in the
   browser's storage for the tab. For the picture in the top bar, one such
   visit is enough. A missing picture then never reloads the page again and
   again. When the browser does not let the app keep the count, the top bar
   does not ask for a picture.
7. **The page's own way to get a token may take 20 seconds.** It can wait
   forever. After that, the library asks SharePoint in a second way.
8. **The library keeps a token for one minute, in memory only.** Reads that
   start together then share it.
9. **A busy Microsoft Graph does not hold up SharePoint.** Each of the two
   services has its own wait.

#### Tries of checkpoint 2.2

| Try | Result |
|---|---|
| Check with the box empty. Compare the rows about Microsoft Graph with the tests of [2026-12-09](app-plan.md#calendar) and [2026-12-10](app-plan.md#the-calendar-button). | Worked on 2026-12-17, as in those tests. The page got a token with `Group.Read.All`, `Calendars.Read`, and `User.Read`. Site check read the group calendar, which had no events in the next 30 days, and the person's own calendar. Microsoft Graph gave the person's picture. |
| The row of the group says whether the test site has a Microsoft 365 group | Worked on 2026-12-17. The test site has one. |
| Check with the address of a colleague at Michigan Medicine, and then of a colleague at U-M. The details are theirs. | Worked on 2026-12-17 for colleagues at Michigan Medicine: the picture, name, job title, department, and the other details were theirs. Colleagues at U-M did not show, as expected. U-M has its own Microsoft 365, and a SharePoint page reads only the directory of its own. The app plan already [adds such a person](app-plan.md#adding-one-person) with what it has, and the existing flows fill in their MCommunity details later. |
| Check with an address that does not exist, such as `nobody-at-all@umich.edu`. The row says "Not found", or it has an HTTP status. Nobody has seen how SharePoint answers here. | On 2026-12-17 the row showed no details for that address, and no error. |
| The same checks with `?csp=enforce` at the end of the page address | To try |
| A second Check gives the same results, and the page does not reload | To try |

#### Migration from TrackMaster 1.0

The migration screen is in Settings, for site owners. It follows the
[data migration plan](migration-plan.md), which has every rule for every
column. This section says how the screen works and in which order it is
built.

| Part of the screen | What it does |
|---|---|
| Source site address | The site with the TrackMaster 1.0 lists. It starts with the address of the site the app is open on. |
| Destination site address | The site with the new lists. It starts empty and has a "Use this site" button (decision 134). |
| Check the two sites | Reads both sites and reports what it found. See the table below. |
| Organization crosswalk | "Download draft" writes an Excel file with each Company and School Affiliation value and how many people have it. The administrator fills in what each value becomes, and then chooses the reviewed file here. Step 1 saves nothing until every value in that file has an answer. |
| Copy the events of the Events calendar | A check box that is off to start with. It turns on step 9. It is unavailable when the two addresses are the same site. See [the Events calendar](#the-events-calendar). |
| Steps | The ten steps below, each with its source rows, the rows already on the destination, and its status |
| Check only | Reads the source, works out every row, and reports the counts and the problems. It saves nothing. |
| Copy | Available for a step after "Check only" found nothing that stops it. It asks the person to confirm, and the question names both sites. |
| Stop | Finishes the row it is on and stops. The step can be started again. |
| Download report | An Excel file with the counts and the problems of each step |

The check of the two sites reports these things:

| Check | When it fails |
|---|---|
| Both addresses are SharePoint sites on the same host as this page | "TrackMaster can only copy between two sites on the same host as this page." A page cannot send a request to another host, even one of the same tenant. The host is the first part of an address, such as `your-tenant.sharepoint.com`. |
| The person can read every source list and is a site owner of the destination | The message names the list or the site |
| Every source list that the rules need is there | The message names the missing list |
| Every column of those lists has a rule | The message names each column with no rule. Copy stays unavailable for that list, so no column is lost without a decision. |
| Every TrackMaster list is on the destination | "The destination is missing 3 lists. Open List setup on that site first." |
| With the events option on, the destination has an Events calendar | "The destination has no Events calendar. Add the calendar to that site first, or turn the option off." |

The source and the destination can be the same site. That is how the
live run in phase 12 works. The check then says that both addresses are
the same site.

Rules that the migration code follows:

1. **The source is never changed.** The part that reads the source site
   can only send requests that read. An automated check fails when it
   sends anything else.
2. **A step can run again.** Every row the migration adds has a Legacy
   Key, such as `Engagement History:124`. A run finds the row by that
   key and updates it, so stopping and starting again adds no row twice.
   The migration builds its tables of old and new row numbers from the
   Legacy Key column each time it starts. It saves no such table
   anywhere. The events of the Events calendar are the one exception.
   See [the Events calendar](#the-events-calendar).
3. **The rules are data.** Each destination list has one entry that
   names its source list, its Legacy Key, the columns that copy as they
   are, the renamed columns, the lookups, and the columns that are left
   out with the reason for each. The check and the copy both read that
   entry.
4. **Nothing about people is saved outside the destination.** The
   report holds list names, row numbers, counts, and error text. The
   crosswalk file holds the names of organizations and counts. Apart
   from those two files, the migration saves only rows in the new lists
   and files in the Record Files library.
5. **People who created and changed a row.** When the two sites differ,
   the migration matches each person by their sign-in name.
6. **A long run.** A full run takes a few hours. The screen shows the
   step, the list, and the row count. The browser asks before the page
   closes while a step runs. A page cannot sign in again. So when the
   sign-in ends during a step, the step stops with a message that says
   to sign in again and reload the page, and the step can be started
   again (decision 158).
7. **Old names stay in the rules.** The names of the current columns,
   such as `Group_x0020_Membership`, appear only in the migration's
   rules, where the migration reads the source. No new list or column
   gets its name from them.

The rules are checked against the data dictionary that Sitenalyzer made
from the current site on 2026-10-23. It lists 38 lists and libraries
and 761 columns. The administrator keeps that workbook outside the
repository. Checkpoint 2.3 writes a small file for the automated checks
from it, with the internal names of the lists and columns and their
types, and nothing else (decision 135). A check then fails when a column of a migrated
list has no rule. That file is only for checking the rules. On the real
site, "Check the two sites" reads the columns as they are that day, so a
column added after 2026-10-23 is reported too.

#### Migration steps

| Step | What it fills on the destination | Checkpoint |
|---|---|---|
| 1. Reference lists | U-M schools, U-M departments, organizations from the reviewed crosswalk, teams, programs, program steps, groups, community rules, consultation types, research terms, and tags. Then the starting rows that the destination does not have yet. | 2.4 |
| 2. People | People, except the ones that the [migration plan](migration-plan.md#people-who-are-not-migrated) leaves out. Then the leaders and members of teams, groups, and programs, each person's Primary Team, and Do not contact. | 2.4 |
| 3. People's links | Email addresses, group memberships, organization contacts, and the research terms and tags of people | 2.4 |
| 4. Activity lists | The email tracker and its recipients. Program cycles, applications, their contacts, steps, and budget lines. Consultations, events and their participants, publications, citations, referrals, form submissions, automations, and digital assets. | 2.6 |
| 5. Research terms and tags of other records | The term and tag rows of every list in step 4 | 2.6 |
| 6. Files | The attached files of each old row, in the new row's folder in Record Files. A file that is already there is skipped. | 2.7 |
| 7. Comments | One Note interaction for each comment of each old row (decision 139) | 2.7 |
| 8. Created and modified details | Created, Created By, Modified, and Modified By of each row, set last | 2.7 |
| 9. Events calendar, optional | The events of the source's Events calendar, with their attached files. Only when the administrator turned the option on. | 2.8 |
| 10. Verification | Nothing. It reads both sites and runs the 13 checks of the migration plan. When step 9 ran, it also compares the number of events. | 2.9 |

- **After step 3, phase 3 has what it needs.** The People screens can be
  tried with real people as soon as checkpoint 2.5 is done. Checkpoints
  2.6 to 2.9 finish the migration for the later phases.
- **Checks before the first copy.** "Check only" on step 2 lists the row
  numbers of the people it leaves out and of people who share an email
  address. On step 4 it shows how many applications get each new status
  and how many steps each program gets. The administrator reads these
  before choosing Copy.
- **Comments.** Each old comment becomes a Note interaction about the
  new row, with the comment's text, its own date, and Logged By set to
  its author. A comment on a person also puts that person on the
  interaction. A mention in the text becomes `@` and the person's name
  as text, so nobody gets an email. Each of these interactions has a
  Legacy Key made from the old list, the row, and the comment, so the
  step can run again. "Check only" counts the comments of each list and
  the authors who are not in the People list. The screen shows who
  those authors are, and the report has only the count. Step 7 saves
  nothing until each of them has a row in People, because only a system
  note may have no Logged By. The migration posts no comments. List
  setup turns comments off on the new lists at checkpoint 2.1
  (decision 198).
- **Running a step again.** Saving a row changes its Modified details.
  So after any of steps 1 to 7 runs again, step 8 runs again too. The
  screen says so.
- **Referrals.** Every referral becomes Completed, and the migration
  adds no to-do for one (decision 98).
- **Flows.** No flow runs on the test site. The migration does not turn
  a flow on or off.

#### The Events calendar

The Events calendar keeps its name and its columns, as the
[data model](data-model.md#lists-kept-as-they-are) says. In a migration
inside one site, nothing about it has to move. Step 9 is for a migration
to another site (decision 132).

- **Off to start with.** The check box "Copy the events of the Events
  calendar" is not checked when the screen opens.
- **Never inside one site.** When the source and the destination are the
  same site, the events are already there, and a copy would add each one
  a second time. The check box is then unavailable, and the screen says
  why.
- **The calendar must be there.** The destination already has its Events
  calendar. List setup does not create it. The check of the two sites
  names it when it is missing.
- **What is copied.** Each event with the columns that both calendars
  have, its attached files, and who created and changed it and when. A
  repeating event is copied with its pattern and with the occurrences
  that someone changed or removed. "Check only" lists a column the
  destination does not have, and a Program or Category value that is
  not among the destination's choices.
- **Running it again.** The calendar has no Legacy Key column, and this
  plan adds none. The step matches events by title, start, and end, and
  counts them. A second run adds only what the destination does not
  have, and two real events with the same title and time are each copied
  once.
- **A changed event.** When someone changes the title or the time of an
  event on the source after a copy, the next run adds it as a new event,
  and the earlier copy stays. The report says how many events the
  destination has that the source does not.
- **Tags.** The tags of calendar events are in the term store. They are
  copied when the destination calendar has the same Tags column, and
  counted in the report when it does not.

#### Home

Checkpoint 2.5 adds Home as the app plan
[describes it](app-plan.md#home).

- **Saved data in the browser.** People with the columns that search
  uses, Teams, and the small reference lists. The app refreshes the copy
  when it is more than 6 hours old, removes it after 14 days without
  use, and Profile settings has "Clear saved data".
- **Search.** The large box on Home and the box at the top of every
  other screen search the saved data as the person types. Until phase 3,
  choosing a result opens the person screen's "not built yet" line. The
  result itself shows the name, job title, department, organization, and
  preferred email.
- **Your to-dos.** The card reads the person's to-dos and lets them
  check one off. The migration adds no to-dos, so the card is empty
  until a later phase adds one.
- **People you worked with recently.** The people on the person's most
  recent consultations, newest first. Phase 4 adds interactions to it.
- **Shortcuts.** Home shows a shortcut only when its screen is built.
- **Current team.** The menu under the picture lists the person's teams.
  It needs the migrated teams and people, which is why it comes here and
  not in phase 1.

Automated checks added in this phase:

- List setup on an empty site, on a site with the 37 earlier lists, and
  on a complete site.
- A wrong column type and a wrong lookup target are reported and left
  alone.
- A definition whose internal name has a space or a symbol stops List
  setup before it changes anything.
- After a run, every column has the internal name and the display name
  of its definition. A column that SharePoint named differently is
  reported.
- With "Add the starting rows" off, List setup adds no row. With it on,
  a second run adds no row twice, and neither does a migration that
  runs afterward.
- A comment that is copied twice gives one Note interaction. A comment
  whose author is not in People keeps Copy unavailable for step 7, and
  the downloaded report has the count of such authors without their
  names.
- Site check on a site where everything works, with no token, with each
  permission missing, with no group, and for a person who is not in the
  group. It sends only requests that read.
- The token goes to Microsoft Graph and nowhere else, with no cookie.
- A page that reloads when it is asked for a token is left alone after the
  first time for the picture, and after the second time for Site check. The
  same page is opened with the browser's storage refused, and with storage
  that cannot be written to.
- When Site check ends, the keyboard focus moves to the heading of the
  result. A person who moved the focus out of the screen gets a sentence
  for a screen reader in its place. So does a person who presses Enter
  with a wrong address in the box.
- The details of a colleague are in no other row, in no storage of the
  browser, and not in the browser console.
- The part that reads the source site sends only requests that read.
- "Check only" saves nothing, and reports the same counts as Copy.
- A copy that is stopped after some rows and started again ends with the
  same rows as a copy that was never stopped.
- A source column with no rule is reported, and Copy stays unavailable.
- Two addresses on different hosts, an address that is not a site, and
  a destination with missing lists each give their message.
- With the source and the destination on one site, an old list named
  People and a new list at `/Lists/tmPeople`, whose display name is still
  its internal name, are each found by their address.
- On a site where an old list has the display name that a new list
  needs, List setup reports the new list as waiting for the cutover and
  not as a problem.
- A run of List setup that stops after it gave a list its own
  permissions is reported by the next Check and finished by the next run.
- An option that is on the site and not in the definitions is named by
  Check before a run removes it.
- One of SharePoint's own columns with encoded characters in its name is
  not reported, and a column added by hand is.
- On a site that is missing some lists, a site owner sees how many, and
  a person who is not a site owner sees no such line.
- A value that starts with `=` is stored as text in the downloaded
  report.
- The events option cannot be turned on when both addresses are the
  same site.
- A copy of the events that runs twice adds no event twice. A repeating
  event with one changed and one removed occurrence is the same on the
  destination.
- Search finds a made-up person by name, uniqname, second email address,
  and department. A person marked inactive shows as inactive.
- A person on two teams changes their current team with the keyboard
  alone.

### Phase 3: people and organizations

The People list is the first list screen. It is a long list that
people sort and filter, so it uses Tabulator (decision 136), with what
the check at checkpoint 1.4 found corrected first.

"Remove empty lists" is taken out of [List setup](#list-setup) in this phase
or in phase 4 (decision 200).

| Checkpoint | What it adds | Try it |
|---|---|---|
| 3.1 People list | The parts of a list screen: filters, the Columns button, sorting, full width and split view, and remembered filters. The People list with its nine starting columns. | Filter by contact type and by group. Switch to split view. Open a second window and check that its filters are its own. |
| 3.2 Person screen | The person's details in their sections, and their history from the migrated rows: consultations, events, applications, publications, and referrals. Opening one of those comes with its own phase. | Open three people you know and compare each with the current site. |
| 3.3 Person form and adding a person | The form built from the list's columns, the starting sections, and Field Settings. The list of email addresses. Reading the row again before an edit, and the message when someone else saved first. "Add a person" with a uniqname or an email address, with directory details and suggestions. The "Add" button in the top bar. | Add a made-up person with a uniqname only. Add one with an outside address and decline the suggested organization. Edit a person in two windows and save both. |
| 3.4 The person menu and "Update now" | The actions of the person menu. "Update now" adds a row to Automation Requests. | Choose "Update now" twice. The list has one request row for that person. |
| 3.5 Organizations | The Organizations list and the organization screen, with the hierarchy and the contacts by role | Open a school district and its schools. Change a school's principal. |
| 3.6 Saved views | Saving a set of filters and columns, for yourself, a team, or everyone | Save a view, share it with a team, and open it as another person. |
| 3.7 Recycle bin | The Recycle bin screen, which takes the place of the link in More (decisions 201 and 210). See [cleanup and deleted rows](app-plan.md#cleanup-and-deleted-rows). The shared SharePoint library gets the two requests it needs: reading the recycle bin and restoring from it. | In SharePoint, delete a made-up person from the People list. Restore the person from the screen, and find them in the app. |

The app plan has the details under [people list](app-plan.md#people-list),
[the person menu](app-plan.md#the-person-menu),
[update now](app-plan.md#update-now), and
[adding one person](app-plan.md#adding-one-person). Done when a person
can be found, read, added, and edited, and "Update now" adds its request
row.

### Phase 4: consultations, interactions, and events

| Checkpoint | What it adds | Try it |
|---|---|---|
| 4.1 Consultations | The Consultations list, screen, and form. The files of a record, in the record's folder in Record Files. | Enter a consultation from a person and add a file to it. Delete the consultation. Restore both from the Recycle bin screen, and open the file on the consultation. |
| 4.2 Interactions | "Add interaction" with its eight types, the people on an interaction, pinned notes, the history of a record with its [system notes](app-plan.md#system-notes), referrals that close themselves and add a to-do, and last contact on the person screen | Record a meeting with three people. It shows in the history of each of them. In the list, add a system note about a person and one about a consultation. Each one shows in the history on that record's screen, with no Pin button. |
| 4.3 Your calendar | The Calendar button on a meeting and a consultation, the My meetings screen, and meeting briefs | Fill in a meeting from your Outlook calendar. Try to log the same meeting again. The app says it is already logged. |
| 4.4 Events | The Event Summary list, screen, and form, the preview of a recording, event participants, the history of an event, "Add a person" in every person picker, and starting a project from a consultation | Enter an event, paste ten uniqnames as participants, and mark who attended. In the list, add a system note about the event. It shows on the event's screen. |

Checkpoint 4.2 builds the history of a record as a shared part and adds it
to the person, organization, and consultation screens. Every record screen
that a later checkpoint builds has it too.

Checkpoint 4.2 also adds the function that saves a to-do, because a referral
needs it. The to-dos screen comes in phase 8. Until then a person sees
and checks off their to-dos on Home.

### Phase 5: programs and Peer-to-Peer

| Checkpoint | What it adds | Try it |
|---|---|---|
| 5.1 Program setup and steps | The steps as a shared part, the table of program types, and the Program setup screen | Change the checklist of a made-up program. |
| 5.2 Program tracking | Programs, cycles, and applications, with status, steps, budget lines, contacts by role, and the totals the app calculates. Adding an application from a person. | Compare the totals of three migrated applications with the current site. |
| 5.3 Peer-to-Peer | The schools screen, the school year screen, and adding a school year from a school | The Peer-to-Peer team enters one school year from start to finish. |
| 5.4 Another program type | The check that the app plan describes under [adding another process later](app-plan.md#adding-another-process-later) | A made-up program type with three steps works, and no shared file changed. |

### Phase 6: bulk entry, imports, and dropped files

| Checkpoint | What it adds | Try it |
|---|---|---|
| 6.1 Adding people in bulk | Reading pasted rows, CSV files, and Excel files. The review step. The check for people who are already in TrackMaster. | Paste a list that has two people TrackMaster already has. |
| 6.2 Import screen | Imports of people, events, and consultations, and the list of email address endings | Import a made-up Excel file of events twice. The second import adds nothing. |
| 6.3 Zoom reports | Attendance from a Zoom report into an event | Import a report with an attendee who has no email address. |
| 6.4 Grid entry | New rows typed into a grid, with a review before saving | Type five rows and leave a required box empty in one. |
| 6.5 Dropped files | Emails, calendar items, documents, and chats dropped into an interaction. Each library is checked for its license, size, and security notices before it is added. | Drop an email with a long thread. Only the current message is saved. |
| 6.6 Automation Requests | The request types and columns that only the import flows used leave `lists.js`, after the administrator confirms the list | Read the list of what is removed. |

### Phase 7: lists, groups, mailing lists, and merging

| Checkpoint | What it adds | Try it |
|---|---|---|
| 7.1 Remaining list screens | The list screens under More, such as Publications and Referrals, with filters and saved views | Open each one and filter it. |
| 7.2 Groups, terms, and tags | Groups and communities with their rules. Research terms and tags for site owners. | Add a rule to a community. Merge two made-up tags. |
| 7.3 Mailing lists | A list of people from groups, tags, and filters, with the last contact filters. Copy the addresses, download, or save as a group. | Build a list of center members with no contact in the last 6 months. Nobody marked Do not contact is in it. |
| 7.4 Searching notes | "Search notes for" in the search results | Search for a word from a note you wrote in phase 4. |
| 7.5 Merging people | The eight steps of a merge, the merge record, and "Finish merge" | Merge two made-up people. Stop a second merge partway and finish it. |

### Phase 8: to-dos, reminders, and cleanup

| Checkpoint | What it adds | Try it |
|---|---|---|
| 8.1 To-dos and reminder rules | The to-dos screen, the count in the top bar, a one-time to-do, to-dos built from the reminder rules, and the Reminder rules screen | Set a follow-up date on a consultation. The to-do shows for the assignee, once. |
| 8.2 Mentions and Teams | Typing `@` to mention a person or a team, and "Message in Teams" | Mention a colleague in a note. They get a to-do with a link to it. |
| 8.3 Form review | Reviewing form submissions and unknown senders | Add a person from a made-up submission. |
| 8.4 Cleanup | The Cleanup screen and its rules. The descriptions of the monthly cleanup flow and of the daily summary's rule on the flow impact page. | Run a rule on made-up interactions. Restore the removed rows from the Recycle bin screen. |

### Phase 9: reports

| Checkpoint | What it adds | Try it |
|---|---|---|
| 9.1 The parts of a report | Apache ECharts in `src/lib/`. A chart with a table of the same numbers, the Reports menu, and downloading a report as an Excel file. | Read one chart with a screen reader through its table. |
| 9.2 The reports | The reports the app plan lists under [reports](app-plan.md#reports) | Compare each report with a hand count on the test site. |

### Phase 10: calendar and files

Before this phase, the test site needs its Events calendar with its
events. Step 9 of the migration copies the events.

| Checkpoint | What it adds | Try it |
|---|---|---|
| 10.1 Calendar | Month, week, and year views with events from the Events list and the group calendar, and "Connect to Outlook" | Compare a month with the Events list and with the group calendar in Outlook. |
| 10.2 Files screen | Browsing a library, and adding, opening, renaming, moving, and deleting files and folders | Upload, rename, move, delete, and restore a made-up file. |
| 10.3 Sharing and sync | The Share dialog and the Sync button | Share a file with a colleague. Sync the library on a computer with OneDrive. |

### Phase 11: remaining screens and review

| Checkpoint | What it adds | Try it |
|---|---|---|
| 11.1 Email tracker | The email tracker form and its recipients | Record a made-up email to a group. |
| 11.2 Teams | The Teams screen, which sets Primary Team for a new member | Add a made-up person to a team. |
| 11.3 Field settings | Showing and hiding a field or a section for a team | Hide a section for one team and check it as a person on that team. |
| 11.4 Flow requests | "Refresh publications" for a contact type, and the Automation requests screen | Change a request's status in the list. The screen shows it within a minute. |
| 11.5 Review | The rest of the usage page and of the architecture page that checkpoint 1.5 starts, a full accessibility review of every screen, and removing the old People search pages | Read the review's results. |

### Phase 12: go-live

| Checkpoint | What happens | Done when |
|---|---|---|
| 12.1 Rehearsal | A full migration to the test site with the final rules | The verification report has no failure |
| 12.2 The current site gets the app and the lists | The administrator uploads `dist` to the current site and runs List setup there. A new list keeps its internal name as its display name while an old list has the name. | Site check reports no problem on the current site |
| 12.3 Live migration | With the flows off, the migration runs with the current site as both source and destination. The events option is unavailable, because both are the same site. | The verification report has no failure |
| 12.4 Cutover | The cutover steps of the [data migration plan](migration-plan.md#phase-7-cutover), with the flows changed as the [flow impact page](flow-impact.md) says | The team works in the app on the current site |
| 12.5 Documentation | The pages in `docs/app/` move up to `docs/` and replace the pages that are out of date (decision 194). `README.md` then describes the app. | Every link in the pages works, and no page describes the earlier interface |

After the old lists are removed, which the migration plan sets at 12
months or more after the cutover, one pull request takes the migration
out of the app.

### Conditions the checks must cover

These are easy to miss, because the app plan describes what the app does
when everything is in place. Each one has an automated check at the
checkpoint that adds the code.

| Condition | What a person should see | Checkpoint |
|---|---|---|
| The site has none of TrackMaster's lists | The app opens and says who can set it up | 2.1 |
| A person who is not a site owner opens a Settings address | "Only site owners can open this screen." and a "Go to Home" link (decision 168). SharePoint also refuses the request if it is sent anyway. | 1.3 and 2.1 |
| SharePoint is busy, or a request digest ran out, during a long job | The app waits and tries again, and the job continues | 1.2 and 2.4 |
| The sign-in ends during a long job | The job stops with a message that says to sign in again and reload the page. A page cannot sign in again. The job is safe to start again (decision 158). | 1.2 and 2.4 |
| The migration stops partway | Starting it again adds no row twice | 2.4 |
| The current site has a column the rules do not know | The check names it, and that list is not copied until it has a rule | 2.3 |
| A value looks like markup or like a spreadsheet formula | It shows as text on the screen and in a downloaded file | 1.2, 2.1, and 2.3 |
| An old list has the display name that a new list needs | The new list keeps its internal name as its display name, List setup says so, and each list is found by its address | 2.1 and 2.3 |
| The site has some of TrackMaster's lists and not all | The app works. A site owner sees how many lists are missing, and a button that opens List setup. | 2.1 |
| A column on a TrackMaster list has an internal name with encoded characters, such as `Favorite_x0020_Color` | List setup's check reports it | 2.1 |
| List setup runs with "Add the starting rows" off | No row is added to any list | 2.1 |
| The events option, with the source and the destination on the same site | The check box is unavailable, and the screen says the events are already there | 2.8 |
| The page has no `_spPageContextInfo`, the page object that some modern pages do not have | The app finds the site and the signed-in person by asking SharePoint, and works as on any other page | 1.2 |
| A file of the app does not load, such as `preact.min.js` | A message names the file and the folder, and says the person may not have permission to read it | 1.1 |
| Someone else saved the same row first | The app says so and replaces nothing. The person sees what changed and decides. | 1.2 and 3.3 |

### Risks of this order

The app plan has the [risks](app-plan.md#risks) of the app itself. These
come from the order of the work.

- **Real data on the test site.** From checkpoint 2.4 the test site has
  the same information about people as the current site. It needs the
  same members and the same sharing settings. Ask the privacy office
  whether a second copy of this data needs a review before checkpoint
  2.4.
- **The migration is built before the screens.** A later screen can show
  that a rule was wrong. The rule is corrected and the step is run
  again, which updates the rows it finds by their Legacy Key. When a
  corrected rule no longer adds a row, the row from the earlier run
  stays, and the administrator removes it by hand on the test site.
- **Nothing shows the migrated activity rows until phase 4.** Until then
  the administrator checks them in the lists themselves and in the
  verification report.
- **Flows do not run on the test site.** "Update now", MCommunity
  details, and the daily summary can be tried only as far as the row the
  app adds.
- **Setting who created a row.** SharePoint may refuse to set Created By
  for the account that runs the migration. Checkpoint 2.7 tries it on
  one row first, as the migration plan says.
- **The first checkpoints add no screen for staff.** Phase 1 and
  checkpoints 2.1 to 2.4 are for the developer and the administrator.
  Every later screen needs them, and so does the test migration.
- **The shared library is built together with the first screens.** One
  app tries each part. A part can turn out wrong for another project
  later. The library has no TrackMaster code, and each part has its own
  checks, so a later correction stays in one place.
- **Rules that nobody has tried on a real site.** The skill marks them
  "Not tested". When one turns out wrong at its checkpoint, the library
  changes and the skill is corrected in the same pull request. The
  largest is saving a row without naming its type, which checkpoint 1.2
  tries. The form that Microsoft documents, which names the type, is
  the other way.

### Open questions

The questions of phase 1 are answered. The points that are open for
phase 2 are in the table at the end of this section. Decisions 133 to
139 answer the questions this page and the app plan had. Decisions 141 to 145 came with choices that
the developer made, and the administrator confirmed them on 2026-12-11
(decisions 146 and 147). The app plan lists them under
[open questions](app-plan.md#open-questions), and the
[shared SharePoint library](sharepoint-library.md#confirmed-choices)
page lists the ones about the library. Decision 148 confirms two
earlier choices, and decisions 149 to 171 answer the questions that
came up when phase 1 started. Decisions 172 and 191 say which branches
phase 1 uses. A question that comes up while a phase is built goes in that
phase's pull request. The [shared SharePoint library](sharepoint-library.md#choices-of-checkpoint-12)
page lists the choices the developer made while building checkpoint
1.2. The administrator answered them on 2026-12-14 (decisions 173 to
177). Decisions 195 and 196 answer the questions of checkpoint 1.5.
Decision 197 says which branches phase 2 uses, and decisions 198 to 200
answer the questions of
[checkpoint 2.1](#choices-of-checkpoint-21). Decision 201 adds the link to
the site's recycle bin, which is built with that checkpoint. Decisions 202
and 203 are about the [text size](#text-size), and decision 208 confirms its
choices. Decisions 204 to 207 answer the open points of
[checkpoint 2.2](#choices-of-checkpoint-22), and decision 209 confirms its
choices.

#### Open points of phase 2

Before phase 2 started, the developer compared its plan with the app
plan, the data model, the data migration plan, the console script, the
shared library, and the code. These points came out of that and have no
answer yet. Each one has the checkpoint that needs the answer and the
answer the developer proposes. The developer asks the administrator
about a checkpoint's points before building it, and records each answer
as a decision in that checkpoint's pull request.

| Checkpoint | Open point | Proposed answer |
|---|---|---|
| 2.3 | Who reads the data dictionary workbook to write the file of decision 135, and whether that file may also say that a column is hidden or read-only | The developer reads the names and types of the columns only, after the administrator agrees. An automated check proves that the file has nothing else. |
| 2.3 | "Every column has a rule" does not say which columns count. A current list has many hidden columns and columns of SharePoint's own. | A column needs a rule when it is not hidden and the center added it, or when it is Title, Created, Modified, Created By, Modified By, or Attachments. One general rule leaves out calculated columns and columns that show a column of another list. |
| 2.3 | "Only requests that read" is not defined, and confirming the source address sends one POST to `contextinfo` | A written list: GET requests to the source, and that one POST. The part that reads the source refuses every other request before it is sent. |
| 2.3 | No check compares the time zone and the regional settings of the two sites | "Check the two sites" reads both and reports a difference before any copy |
| 2.3 | The data migration plan still describes saved files of row numbers, a CSV crosswalk, attached files on rows, and posted comments. It is rewritten only at checkpoint 2.9. | At 2.3, a short note at the top of that page names the parts that this page replaces. Each pull request corrects the part it replaces, and 2.9 does the rest. |
| 2.3 | Both build scripts accept one built file for the app, and the entry point does not know `trackmaster-migration.js` | Checkpoint 2.3 changes both scripts, the entry point, and the build checks. The migration file gets a small frame file, as `spdev.js` has. |
| 2.3 | Nobody has tried a read of an old list that has 12 or more lookup, person, and term store columns | Try it at 2.3 on the current site, with a request that only reads. Read lookups and people by their ID columns, and name every column. |
| 2.4 | The privacy office's answer about a second copy of the data, and the comparison of the members of the two sites, are not conditions of the checkpoint | Both are recorded before the first Copy of step 2. Until then the checkpoint is built and checked with made-up rows. |
| 2.4 | The center membership group is named only in a Power Automate environment variable, which a page cannot read | A field on the migration screen lists the groups of the source site, and step 1 waits until one is chosen |
| 2.4 | The migration reads the steps of programs and applications from HTML tables, and the source check forbids every way to read markup | Allow the browser's own parser in one named file of the migration. That file gives back the text of the cells only. |
| 2.4 | A Teams Account, and later Created By and the attendees of an event, need the person added to the destination site by sign-in name. That adds about 1,400 accounts to the test site's list of users. No page says what happens to an account that SharePoint does not know, and "Check only" cannot count those without adding them. | The column stays empty and the report counts the row. "Check only" says how many accounts Copy would add. The administrator agrees to the added accounts first. |
| 2.4 | The term store part of the shared library is planned for checkpoint 2.8, and steps 1 and 3 need it | Build it at 2.4. Checkpoint 2.8 then only adds saving a term on a calendar event. |
| 2.4 | No step adds the tags of Programs, Services, Teams, and Groups | Step 5 covers every migrated list except People |
| 2.4 | Whether a later run needs the reviewed crosswalk file again | Yes. Steps 1 and 2 ask for the file each time the page is opened. |
| 2.4 | Whether a step needs the earlier steps copied first, what a second run saves, and what happens to a running step when the person opens another screen | The steps run in order. A second run saves only a row that is new or differs, and it replaces changes made on the destination. A step keeps running, and its screen shows it when the person comes back. |
| 2.4 | Two pages give different rules for Center Member | Keep the rule of the data migration plan, which uses the group. "Check only" lists the row numbers where the earlier value differs. |
| 2.4 | Nobody has tried saving a lookup with several values, several choices, a link, or a person in the small body form, or a row that leaves a required column empty | Try both at the start of the checkpoint on made-up rows, and record the results in the skill |
| 2.5 | The saved data is "removed after 14 days without use", but the app can remove it only when it opens again. The privacy office has not said whether the copy in the browser is acceptable. | Say on both pages what the app can do, and get the privacy office's answer before the checkpoint is tried with real people |
| 2.5 | The exact rule that finds the signed-in person's row in People, and what Home shows when there is none | Match the sign-in name and the account's email address to the person's email addresses. For a U-M address, also match the part before the @ sign to the uniqname. With no row, Home says so and tells the person to ask a site owner. |
| 2.5 | Which lists the saved copy holds, how it finds changed rows, and what "Clear saved data" removes | People with the columns of the app plan, email addresses, teams, and the small reference lists. A refresh reads every row again. The button removes the copy and the current team, and keeps the theme and the colors. |
| 2.5 | Organizations in the search results, and the screen that a result opens | Results show people, then organizations. Checkpoint 2.5 adds two entries that are not built yet, for a person and an organization, with phase 3. |
| 2.5 | Both cards of Home are empty at this checkpoint, and "most recent consultations" is not defined | The consultations that the person is the assignee of, newest first, and five people. The administrator adds one to-do by hand to try that card. |
| 2.5 | The search box, the current team, and "Clear saved data" change `ui.js`, which is a shared file | Checkpoint 2.5 changes the top bar, the menu under the name, and Profile settings in `ui.js` |
| 2.7 | The Subject, Source, and Team of the note that an old comment becomes, and how its author is matched | Subject is the start of the text, Source is Migration, and Team is empty. The author is matched by account, then by email address. |
| 2.7 | What happens for an author with no row in People, before phase 3 can add one, and what the comments that flow 273 added become | The administrator adds the person to the old People list and runs step 2 again. A comment by a flow's account becomes a system note. The administrator decides both. |
| 2.7 | The starting cleanup rule would remove migrated notes that are older than 2 years | The administrator decides. One way is that the cleanup never removes an interaction whose Source is Migration. |
| 2.7 | Which rows get created and modified details, how the dates are written, and what happens when SharePoint refuses | A row with one source row gets them, and other rows keep the migration's details. Dates are written in the destination's format and time zone. After a refusal the row stays and the report counts it. Try it first, as a site admin and as an owner who is not one. |
| 2.7 | Two tries of this checkpoint, a large file in parts and a file on OneDrive, are not needed by the migration | Move them to phase 10. Add one try: a file name with `%` or `#`. |
| 2.8 | Nobody has tried writing a repeating event with changed and removed occurrences, attaching a file to an event, or saving tags on one | Try each on a made-up calendar on the test site before step 9 is built. The administrator says what is acceptable if changed occurrences cannot be written. |
| 2.8 | How the test site gets its Events calendar, after checkpoint 2.1 removes the page that says how | The how-to page for setting up the lists keeps the steps with the export and import tools |
| 2.9 | Verification checks 1, 5, 6, and 11 read files that the screen no longer saves. Check 8 counts attached files and comments on rows that have neither. Checks 12 and 13 need a side-by-side view. | Each check works out its numbers from the source again. Check 8 compares with the files in Record Files and with the notes. Check 13 compares by code. Check 12 shows 20 rows of a list side by side, on the screen only. |
| 2.9 | "From the start" has two readings, and the current site changes while a test migration runs | Steps 1 to 10 run over the rows that are there. Step 10 lists the rows that no rule gives now, and reports source rows that changed since their copy apart from failures. |

### Conclusion

The build starts with the shell, the build scripts, the Preact file,
and the first parts of the shared SharePoint library. It then makes the
app able to set up a site and fill it with the center's data, and then
adds the screens in the order of the app plan. The choices that came
with decisions 141 to 145 are confirmed. Phase 1 is merged. Phase 2 has
six pull requests (decision 197). Checkpoint 2.1 is merged, and checkpoint
2.2 is built. The
[open points of phase 2](#open-points-of-phase-2) list what the later
checkpoints still need an answer for. Read the [app plan](app-plan.md) for
what each screen does, and the [data migration plan](migration-plan.md) for the rule of every
column.

### Additional resources

- [TrackMaster app plan](app-plan.md)
- [TrackMaster app documentation](app/README.md)
- [Shared SharePoint library](sharepoint-library.md)
- [SharePoint development skill](../skills/sharepoint-development/SKILL.md)
- [Data migration plan](migration-plan.md)
- [Target data model](data-model.md)
- [Redesign overview](redesign-overview.md)
- [Power Automate flow impact](flow-impact.md)
- [Set up the lists](app/how-to/set-up-the-lists.md)
- [Project instructions](../AGENTS.md)
- [Project preferences](../skills/project-preferences/SKILL.md)
- [Bootstrap Icons](https://icons.getbootstrap.com/)
- [Preact](https://preactjs.com/)
- [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Avoid getting throttled in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online)

[Back to project README](../README.md)
