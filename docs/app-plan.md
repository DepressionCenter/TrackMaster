<!--
This file is part of TrackMaster
docs/app-plan.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-08
Last Modified: 2026-12-09
Summary: Plan for building the TrackMaster app and the two migration scripts, in phases, with the decisions, risks, and open questions.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## TrackMaster app plan

[Back to project README](../README.md)

This page is the plan for building the TrackMaster app, the single-page app
that people will use to work with the new lists, and the two scripts that
move the current data into those lists. It is written for the TrackMaster
administrator, who approves it, and for the developer who builds each
phase. Nothing on this page is built yet. Every section describes planned
work.

### Status

| Item | State |
|---|---|
| Design direction | Direction B is the likely choice. The administrator is showing the three [mockups](app-mockups/README.md) to the managers first. |
| This plan | Waiting for approval. The administrator answered the first six open questions on 2026-12-09. |
| Code | Not started. The only files so far are this plan and the mockups. |

Work happens on the branch `feature/trackmaster-app`, with one commit for
each phase below.

### Decisions confirmed on 2026-12-08

The TrackMaster administrator confirmed these while this plan was written.
They continue the numbered list in the
[redesign overview](redesign-overview.md#confirmed-decisions). Phase 1
copies them into that page and updates the data model page.

60. The migration is tested on a separate site and then run on the current
    site. Two scripts do it: one reads the current lists and saves a file,
    and one reads that file and fills the new lists. The same two scripts
    are used for the test and for the live run.
61. Saved filters and views are rows in a new list, `tmSavedViews`. A
    person can keep a view to themselves or share it with a team or with
    everyone.
62. The app builds to-dos from the reminder rules, as well as the daily
    flow. Both use the same match key, so neither adds a to-do that is
    already there. To-dos then work before the flow is built.
63. Spreadsheet-style entry adds new rows only. Nothing is saved until the
    person reviews the rows and confirms. The grid cannot change rows that
    already exist.

### Decisions confirmed on 2026-12-09

The administrator confirmed these after trying the mockups.

64. The migration scripts are built second, right after the foundation.
65. The repository gets a local test page, with developer-only tools for
    automated checks.
66. The app may include open-source libraries, and the repository gets a
    build step that prepares the files for upload. The libraries are the
    ones other center projects already use: SheetJS for Excel files,
    Tabulator for grids, and Apache ECharts for charts. The app can then
    read and write Excel files. See [libraries](#libraries-and-the-build-step).
67. Every attendee in a Zoom report who has an email address starts
    checked to add, because that person took part in the event. For an
    outside address, a person must type a name before the app adds them.
68. The screens that are in the redesign overview but were not in the
    request stay in the plan.
69. Calendar 2 is left out until a test on the real site shows that a page
    can read the group calendar. The administrator ran the test on
    2026-12-09: a page can read the group calendar, but it cannot add,
    change, or remove events. See [calendar 2](#calendar-and-calendar-2).
70. The app also suggests an organization from a list of email address
    endings that the administrator supplies. The first list covers
    Michigan schools and school districts, Michigan universities that do
    research, and companies that make wearable devices. See
    [email address endings](#email-address-endings).

### Findings that change the request

These came up while reading the current code and flows. Each one changes
how part of the request is built.

- **Style sheet.** Sitenalyzer does not write its styles in JavaScript. It
  keeps them in a style sheet file, and its script adds that file to the
  page. The app does the same. The entry point still has only one `div`
  and one `script` tag.
- **FieldStationAI.** It has no screen for adding people from a pasted
  list. Its closest tool combines spreadsheets. Two of its ideas are
  reused here: finding the header row, and stopping a spreadsheet from
  treating a cell as a formula.
- **MCommunity.** A browser cannot ask MCommunity for a person's details.
  A test on 2026-12-09 asked `https://mcommunity.umich.edu/api/people/`
  for a made-up uniqname without signing in. MCommunity answered "401,
  authentication credentials were not provided", and its answer did not
  have the header that lets a page on another site read it. So the app
  adds the person with what it has. The existing flows then fill in the
  MCommunity details and the group memberships a few minutes later, once
  they point at the new lists.
- **Microsoft Teams details.** The app can ask SharePoint for a person's
  profile in the Michigan Medicine directory, which is where Teams gets
  its details. This has to be checked on the real site in phase 1.
- **Organization from an email address.** The flow that does this today
  knows two districts by name and otherwise guesses only the contact type
  from words in the address, such as `k12` or `schools`. The app can do
  better with the data it has and with a list of email address endings
  (decision 70), as described under
  [adding one person](#adding-one-person).
- **Group calendar.** A page on the site can read the calendar of the
  Microsoft 365 group, but it cannot change it. The test on 2026-12-09
  found 2 events in the next 30 days, and the page's Microsoft Graph
  permissions include `Group.Read.All` but not `Group.ReadWrite.All`. See
  [calendar 2](#calendar-and-calendar-2).
- **Excel files.** Reading an `.xlsx` file needs a library, and the
  project rule was no outside libraries. Decision 66 changes that rule.
  Phase 1 updates the rule in
  [the project preferences](../skills/project-preferences/SKILL.md).
- **Libraries in other center projects.** Sitenalyzer and DataLaVista keep
  each library as its own file, with a checksum that the build checks,
  and they do not join the libraries into one file. This plan does the
  same. See [libraries](#libraries-and-the-build-step).

### Coverage of the request

| Request | Phase | Notes |
|---|---|---|
| One short entry point and `trackmaster.js`, more scripts if needed, styles added by the script | 1 | See [files](#files) |
| Centered on people, and on schools for Peer-to-Peer | 3, 5 | Home opens on a people search |
| Find someone by name, email, job title, department, or organization, and see their history | 3 | Search runs on saved People data, so it answers as you type |
| Professional, CRM-like, lighter U-M look, easy to use | 0, 1 | Three mockups to choose from |
| Accessible | Every phase | See [accessibility](#accessibility) |
| Add people in bulk from a pasted spreadsheet, with no duplicates | 6 | Compares uniqnames and every email address |
| Import Zoom attendance into an event | 6 | CSV file, Excel file, or pasted rows |
| Import lists of events, consultations, and more | 6 | One import screen with a setup for each list. CSV files, Excel files, or pasted rows. |
| List screens with custom filters and views that can be saved | 3, 7 | `tmSavedViews` |
| Built-in reports | 9 | See [reports](#reports) |
| Add a person while entering a consultation, event, or program | 4 | Every person picker has "Add a person" |
| Add a person with only a uniqname, then fill in details | 3 | See [adding one person](#adding-one-person) |
| Lists of people for mass email, from groups, tags, and filters | 7 | Copy addresses, download, or save as a group |
| Add a consultation or a program application from a person | 4, 5 | Buttons on the person screen |
| Add a Peer-to-Peer school year from a school | 5 | Button on the school's organization screen |
| Suggest a school or organization from an outside email address | 3 | The person can decline any or all |
| Very easy Peer-to-Peer screens | 5 | Tested with the people who use them |
| Add, open, and download attachments | 4 | On every record screen |
| Saved copy of Teams and People, refreshed at least twice a day | 1 | See [saved data in the browser](#saved-data-in-the-browser) |
| Read the latest version before editing | 1 | And warn when someone else saved first |
| Spreadsheet-style entry | 6 | New rows only, with review (decision 63) |
| Calendar in month, week, and year views with program and team filters | 10 | The Events calendar list |
| Group calendar, experimental | 10 | Built as Calendar 2. Reading works on the site. Changes are an open question. |
| Notices about pending to-dos, and a way to manage them | 8 | Count in the navigation and a to-dos screen |
| Script that reads the current data, and script that fills the new lists | 2 | See [migration scripts](#migration-scripts) |

### Design directions

The three mockups are in [docs/app-mockups](app-mockups/README.md). Each
one shows the same made-up people and schools on the same 16 screens, so
the only difference is the design. The screens cover people, Peer-to-Peer,
consultations, events, programs with their cycles and applications,
to-dos, and reports.

| Direction | Layout | Best for |
|---|---|---|
| A: Workspace | Sidebar on the left, tabs on each person or school, tables for lists | People who know business apps and want everything one click away |
| B: Search and timeline | Top bar, a large search box, one history of each person from newest to oldest, large cards | People who are not technical, and looking someone up quickly |
| C: Split view | A list on the left and the chosen row on the right, as in Outlook | Working through many people or schools in a row |

The chosen direction decides the style sheet and the shared parts built in
phase 1. Parts of two directions can be combined, such as the sidebar of A
with the history of B.

### Architecture

The app runs in the browser, inside one Modern Script Editor web part on
one SharePoint page. It has no server. It reads and saves list rows with
the SharePoint REST service as the person who is signed in, so SharePoint
permissions still decide what each person can see and change.

#### Files

The app's code is written as several source files. A build step joins
them into one script and puts everything the site needs into a `dist`
folder.

| Source file in this repository | Purpose |
|---|---|
| `src/app/trackmaster.html.txt` | One `div` and one `script` tag that points to `../SiteAssets/scripts/trackmaster.js`. Pasted into the web part. |
| `src/app/trackmaster.js` | Starts the app. Adds the style sheet, and says which file is missing when one does not load. The build puts the files below inside it. |
| `src/app/parts/core.js` | Site address, requests to SharePoint, waiting and trying again when SharePoint is busy, dates, and safe text |
| `src/app/parts/data.js` | Lists and columns, reading and saving rows, field settings, saved views, and the saved data in the browser |
| `src/app/parts/ui.js` | Shared parts: tables, filters, forms, the person picker, dialogs, messages, and charts |
| `src/app/parts/people.js` | Home, People, the person screen, adding a person, and organizations |
| `src/app/parts/activity.js` | Consultations, events, the email tracker, and form review |
| `src/app/parts/programs.js` | Program tracking, Peer-to-Peer, and program setup |
| `src/app/parts/import.js` | Pasted rows and files, adding people in bulk, imports, Zoom reports, and grid entry |
| `src/app/parts/todos.js` | To-dos and reminder rules |
| `src/app/parts/reports.js` | Reports |
| `src/app/parts/calendar.js` | Calendar and Calendar 2 |
| `src/app/parts/admin.js` | Other lists, groups, teams, tags, field settings, and the site check |
| `src/app/trackmaster.css` | All of the app's own styles |
| `src/lib/` | The library files, their license texts, and `sha256sums.txt` |

| File the build writes | Place on the site |
|---|---|
| `dist/SitePages/trackmaster.html.txt` | Pasted into the web part |
| `dist/SiteAssets/scripts/trackmaster.js` | Site Assets, `scripts` folder. All of the app's own code in one file. |
| `dist/SiteAssets/scripts/` library files | Same folder. One file for each library. |
| `dist/SiteAssets/styles/trackmaster.css` | Site Assets, `styles` folder |
| `dist/SiteAssets/styles/` library style sheet | Same folder |

The person who installs TrackMaster uploads the `dist` folder and does not
need to run the build. The `dist` folder is kept in the repository for
that reason.

#### Libraries and the build step

| Library | Version in other center projects | License | Used for |
|---|---|---|---|
| SheetJS Community Edition | 0.20.3 | Apache 2.0 | Reading and writing Excel and CSV files |
| Tabulator | 6.6.1 | MIT | Grid entry and the review step of an import |
| Apache ECharts | 6.0.0 | Apache 2.0 | Charts in the reports |

- **Build.** Two scripts do the same work and must write identical files:
  `build.ps1` for Windows and `build.sh` for other systems. They need
  nothing installed. They check each library file against its checksum,
  join the app's source files into `trackmaster.js`, and add a version to
  each file address so a browser loads new files after an upgrade.
  Sitenalyzer's build is the model.
- **Libraries stay separate files.** The three libraries are about 2.5 MB
  together. The app loads each one the first time a screen needs it, so
  opening the app to look someone up does not wait for the chart library.
  Each file also keeps its own license text next to it.
- **No outside addresses.** Every library file is uploaded to Site Assets.
  The app never loads code from another site.
- **Where each library comes from.** Phase 1 copies the files from the
  center projects that already use them, checks each version for
  published security problems, and lists them in a new
  `THIRD-PARTY-NOTICES.md`. SheetJS comes from the SheetJS site, because
  the copy on npm is an old version.
- **Formatted Excel files.** SheetJS writes Excel files without cell
  colors or fonts. See the [open questions](#open-questions).

The app's own code keeps the project's rules for browser scripts: plain
JavaScript, no template literals, no inline event handlers, no `eval`,
and no tenant or site name in the code. It keeps its names inside one
`TrackMaster` object, so the app adds one name to the page besides the
libraries' own names.

#### Screens and addresses

Each screen has its own address, such as `#tm/person/214`, so a person can
bookmark a screen, send it to a colleague, and use the browser's Back
button. A to-do's link opens the record it is about.

#### Forms

The app builds each form from the list's own columns and the rows in
`tmFieldSettings`, as the redesign overview requires. A column that the
administrator adds later appears on the form without a code change.

#### Saved data in the browser

The app keeps a copy of some lists in the browser's own storage on each
person's computer, so search and person pickers answer at once.

- **Contents.** People, with only the columns that search and pickers use:
  name, uniqname, email addresses, job title, department, organization,
  school, contact type, center member, Do not contact, and active. Also
  Teams, and the small reference lists such as programs, consultation
  types, organizations, groups, and tags. Notes and phone numbers are not
  kept.
- **Refresh.** When the app opens and the copy is more than 6 hours old,
  the app asks SharePoint for the rows that changed since the last
  refresh. It also compares the row numbers to find deleted rows. A
  Refresh button does the same at any time. A change that a person saves
  in the app goes into the copy right away.
- **Before editing.** When a person opens a row to edit it, the app reads
  that row from SharePoint again. When the person saves and someone else
  saved the same row in between, the app shows both versions and asks
  which values to keep.
- **Limits.** The copy is removed after 14 days without use, and Settings
  has a "Clear saved data" button. See the privacy risk under
  [risks](#risks).

#### Security

- The app shows every value from SharePoint as text, never as markup.
- A downloaded CSV file starts any cell that begins with `=`, `+`, `-`, or
  `@` with an apostrophe, so a spreadsheet does not run it as a formula.
  A downloaded Excel file stores every such cell as text.
- A file that a person picks is read in the browser and is never uploaded
  anywhere except as rows in the lists. The app reads only the cell
  values of an Excel file, not its formulas or macros.
- The app sends requests only to the site it runs on, and to Microsoft
  Graph for Calendar 2.
- The browser console gets list names, row numbers, and error text. It
  never gets names, email addresses, or notes.
- The app hides buttons a person cannot use, but SharePoint is what
  enforces permissions. A private saved view is hidden by the app only.
  See [saved views](#saved-views).

#### Accessibility

The target is WCAG 2.2 AA on every screen.

- Each shared part is built once with the keyboard and screen reader
  behavior it needs: tables, tabs, dialogs, the person picker, the date
  box, messages, and charts. Screens reuse those parts.
- Every chart has a table with the same numbers. No status uses color
  alone.
- A part that comes from a library has to pass the same checks as the
  app's own parts. Sitenalyzer found that Tabulator's column headings
  cannot be reached with the keyboard and added that itself. Phase 1
  checks the Tabulator grid with the keyboard and a screen reader before
  any screen uses it. Ordinary list screens use the app's own tables
  unless that check passes.
- Every screen works at 320 pixels wide and at 200% text size.
- Each phase ends with the same checks: an automated scan, a pass with
  the keyboard only, a pass at 320 pixels and at 200%, and a screen reader
  pass on the screens that phase added. The phase's commit message says
  which checks ran and what a person still has to check.

### Feature notes

#### Search

The search box looks through the saved People data: name, uniqname, every
email address, job title, department, organization, and school. Results
appear as you type, with names that start with the typed text first.
Organizations and schools appear in the same results under their own
heading. The arrow keys move through the results and Enter opens one.

#### Adding one person

A person is added with a uniqname or an email address and nothing else.

1. The app checks that nobody in TrackMaster has that uniqname or that
   email address. When someone does, it shows that person and offers to
   open them.
2. For a U-M uniqname, the app adds the address `uniqname@umich.edu`. It
   then asks SharePoint for the profile of `uniqname@med.umich.edu`. When
   there is one, the app fills in the name, job title, department, phone,
   picture, and Teams account, and adds the Michigan Medicine address.
3. For an outside address, the uniqname is the whole address. The app
   suggests an organization and a contact type, as described below.
4. The person reviews what the app found, changes anything, and saves.
5. The existing flows add MCommunity details later, such as the school and
   the appointing department, and the person's group memberships.

The app suggests an organization for an outside address in this order:

1. The organization of other people in TrackMaster whose address ends the
   same way, such as `@larkmoor.example.org`.
2. An organization whose website or email has that ending.
3. A row in the list of [email address endings](#email-address-endings).
4. No organization. The app then offers to add one, with a name taken
   from the address for the person to correct.

It suggests a contact type from the words the flow uses today, such as
`k12`, `schools`, and `isd` for a school contact. Each suggestion has its
own Accept and Decline. Accepting an organization that is not in
TrackMaster adds it.

#### Email address endings

The administrator supplies a spreadsheet that says which organization
uses which email address ending, such as `larkmoor.example.org` for
Larkmoor Community Schools. The app uses it only to suggest. It adds an
organization to TrackMaster when a person accepts a suggestion, so the
Organizations list does not fill with schools the center has never worked
with.

The spreadsheet is a CSV file with one row for each ending and these
columns:

| Column | Example | Notes |
|---|---|---|
| `Domain` | `larkmoor.example.org` | Lower case, with no `@` and no `www.` |
| `OrganizationName` | `Larkmoor Community Schools` | The official name |
| `OrganizationType` | `School district` | One of the Organization Type choices in the data model |
| `ParentOrganizationName` | `Kettle Lake Intermediate School District` | Empty when there is none |
| `City` | `Larkmoor` | |
| `StateProvince` | `MI` | |
| `CountryRegion` | `United States` | |
| `Website` | `https://www.larkmoor.example.org` | |
| `NcesId` | | The national school or district number, when known |
| `Confidence` | `High` | High when the source shows an email address with that ending. Medium when only the website has it. |
| `Source` | `https://www.larkmoor.example.org/contact` | The page where the ending was found |

The list was researched and not checked row by row, so the app shows a
Medium row as "possibly" and never fills in an organization without the
person's choice. Where the list is kept is an
[open question](#open-questions).

#### Adding people in bulk

1. **Paste.** The person pastes rows copied from a spreadsheet, or picks a
   CSV file or an Excel file. The app finds the header row and matches the columns by
   their names, such as Email, Uniqname, First name, and Title. The person
   can change any match.
2. **Review.** Each row gets a status: New, Already in TrackMaster,
   Repeated in this list, or Needs an email. The app compares uniqnames
   and every email address, without regard to capital letters. The person
   can fix a cell, and chooses Add or Skip for each row. For a person who
   is already in TrackMaster, the choices are Skip or Fill in empty
   details.
3. **Add.** The app adds the rows one at a time and shows progress. A row
   that fails stays on the screen with the reason, so the person can fix
   it and try again.

#### Imports and Zoom reports

One import screen handles events, consultations, program applications,
and organizations. Each has a setup that names its columns and how to
match them. The steps are the same as for people: paste or pick a file,
review, then add.

For a Zoom report, the person opens an event and chooses "Add attendance
from Zoom". The app recognizes the participant report, the webinar
attendee report, and the registration report. It joins the rows of a
person who left and came back, and matches people by email address.

Every attendee who has an email address starts checked, because that
person took part in the event (decision 67).

- An attendee who is in TrackMaster is marked as attended.
- An attendee with a U-M address who is not in TrackMaster is added, with
  the name from the Michigan Medicine directory or from the report.
- An attendee with an outside address needs a name. Zoom often shows
  something else, such as "iPhone" or a first name. The app shows what
  Zoom has and waits for the person to type the name. Until then that row
  is not added, and the app says how many rows are waiting.
- A row with no email address, such as someone who called in by phone,
  cannot be added. It still counts in the number of attendees.

#### Grid entry

A grid adds several consultations, events, or program applications at
once. It uses the Tabulator library. Each cell checks what is typed, and a person cell only accepts
someone from People or a new person added on the spot. Pasting from a
spreadsheet fills the cells. Nothing is saved until the person reviews
the rows and confirms, and the grid never opens rows that already exist.

#### Saved views

`tmSavedViews` has one row for each saved view.

| Display name | Internal name | Type | Notes |
|---|---|---|---|
| View Name | `Title` | Text | |
| List | `ListName` | Text | Such as `tmPeople` |
| Owner | `Owner` | Lookup to tmPeople | The person who saved it |
| Shared With | `SharedWith` | Choice: Only me, A team, Everyone | |
| Team | `Team` | Lookup to tmTeams | For A team |
| View Settings | `ViewSettings` | Note | The columns, filters, sort order, and grouping, written by the app |
| Notes, LegacyKey | | | |

A view that is shared with "Only me" is hidden by the app from other
people. It is not a secret, because anyone who can open the list in
SharePoint can read its rows. A saved view on People is also a mailing
list: it always shows the people who match today.

#### Mailing lists

From any People view, a person can copy the email addresses, download the
list, or save the people as a manual group. Filters cover groups, tags,
research terms, contact type, organization, school, center membership,
and activity, such as "attended an event for this program in the last 12
months". Every one of these actions leaves out people marked Do not
contact and says how many.

#### Attachments

Every record screen has a Files section to add, open, download, and
remove files. PDF files and pictures open in a new browser tab. Word,
Excel, and PowerPoint files should open in Office for the web. Phase 1
checks that on the real site.

#### To-dos

The navigation shows the number of open to-dos as text on every screen.
The to-dos screen lists a person's own to-dos and their teams' to-dos,
with overdue ones first, and lets them check one off, add a one-time
to-do, and open the record a to-do is about.

When a person opens the app, it checks the reminder rules for that
person's records and their teams' records, at most once every few hours.
It adds a to-do only when no to-do has the same match key. If two people
on a team open the app at the same moment, both could add the same team
to-do, so the app reads the match key again after adding and removes the
later copy.

#### Reports

Each report has a chart, a table with the same numbers, filters for year
and team, and a download as an Excel file. The charts use the Apache
ECharts library, with its screen reader descriptions and patterns turned
on, so no chart depends on color alone.

| Report | Asked for | Source |
|---|---|---|
| Consultations by team by year | Yes | `tmConsultations` |
| Consultations by type, and by the school and department of the PI | | `tmConsultations`, `tmPeople` |
| Center members by school and department | Yes | `tmPeople`, `tmUmSchools`, `tmUmDepartments` |
| Growth in membership | Yes | `tmGroupMemberships` for the center membership group |
| Growth in publications by year | Yes | `tmPublications` |
| Event registrants and attendees by program by year | | `tmEvents`, `tmEventParticipants` |
| Applications by status for each cycle, with award totals and acceptance rate | | `tmProgramApplications`, `tmProgramBudgetEntries` |
| Peer-to-Peer by school year: schools, mentors, students, surveys, money given and spent | | `tmProgramApplications`, `tmApplicationSteps`, `tmProgramBudgetEntries` |
| People reached each year, new and returning, by contact type | | Consultations, events, and applications |
| Open and overdue to-dos by team | | `tmTodos` |
| Records to fix: people with no email address or no organization, and likely duplicates | | `tmPeople`, `tmPersonEmails` |

#### Calendar and Calendar 2

**Calendar** shows the Events calendar list in a month view, with week
and year views, and filters for program and for team. Repeating events
appear on each of their dates. A list view of the same events is there
for small screens and screen readers. A person can add and change a
single event in the app. A repeating series opens in the SharePoint form.

**Calendar 2** is experimental. It would show the calendar of the
Microsoft 365 group that is connected to the site, and add, change, and
remove its events. That needs the Microsoft Graph permission
`Group.Read.All` to read and `Group.ReadWrite.All` to change, approved
for SharePoint pages by a tenant administrator. Microsoft's page for
reading a group calendar also lists `Calendars.Read` as enough to read.

The administrator tested this on 2026-12-09 with a short script pasted
into the browser console on a page of the site. The script asked the page
for a Microsoft Graph token, listed the permissions on the token, and read
the next 30 days of the group calendar. It changed nothing.

| Check | Result |
|---|---|
| The site is connected to a Microsoft 365 group | Yes |
| The page can get a Microsoft Graph token | Yes |
| The token has `Group.Read.All` | Yes |
| The page can read the group calendar | Yes, 2 events in the next 30 days |
| The token has `Group.ReadWrite.All` | No |

So Calendar 2 can show the group calendar, with the same month, week, and
year views and filters as Calendar. It cannot add, change, or remove
events. The choices for changes are in the
[open questions](#open-questions). The site check in phase 1 runs the same
test, so the app finds out if the permissions change later.

Two more limits apply. A script in a web part has no supported way to ask
for a Microsoft Graph token, so Calendar 2 depends on parts of SharePoint
that Microsoft can change without notice. And adding an event to a group
calendar can send an invitation to the group's members, so whatever adds
events must say that before it saves one.

### Migration scripts

Two scripts move the data. Both run in the browser console as a site
owner, in the same way as [create-lists.js](../migration/README.md), and
both only report what they would do unless they are told to save.

| Script | Runs on | Purpose |
|---|---|---|
| `migration/extract.js` | The current site | Reads every current list, with comments and the names of attached files, and saves one file |
| `migration/import.js` | The site with the new lists | Reads that file and fills the new lists by the rules in the [migration plan](migration-plan.md) |

- The test run uses a separate site: run `create-lists.js` there, then
  `import.js` with the file from the current site. The live run uses the
  current site for all three.
- The file has information about real people. It stays on the
  administrator's computer or in a folder that only administrators can
  open, and it never goes into this repository.
- Attached files are not in the file. The import script reads each one
  from the current site when it needs it, which works because both sites
  are in the same tenant.
- The import script finds each target row by its `LegacyKey`, so it can
  run again after a failure without adding rows twice.
- On another site, the people who created and changed each row are
  matched by their sign-in name.
- The organization crosswalk is still reviewed by the administrator
  before the import script will save anything.
- The scripts replace the migration console screen in the redesign
  overview. Phase 2 updates the migration plan to match.

### Phases

Each phase ends with one commit, the documentation for what it added, and
a short list for the administrator to try on the test site.

| Phase | Name | What it adds | Done when |
|---|---|---|---|
| 0 | Plan and mockups | This page and the three mockups | A direction is chosen and the plan is approved |
| 1 | Foundation | The entry point, the scripts that start the app, the style sheet in the chosen direction, requests to SharePoint, the saved data in the browser, navigation, the search box, and the shared parts. The build scripts, the three libraries with their checksums and license texts, `THIRD-PARTY-NOTICES.md`, and the updated rule about libraries in the project preferences. `tmSavedViews` in `create-lists.js` and the data model. A site check screen that reports which lists exist and whether directory lookups, attachments, and Microsoft Graph work. A local test page. | The app opens on the test site and finds a person by typing |
| 2 | Migration scripts | `extract.js` and `import.js`, the updated migration plan, and the counts that prove nothing was lost | A test site has the migrated data and the counts match |
| 3 | People and organizations | The People list with filters and saved views, the person screen with history, adding and editing a person with directory details and suggestions, and the organization directory with contacts by role | A person can be found, read, added, and edited |
| 4 | Consultations and events | Their lists and forms, "Add a person" in every person picker, starting a project from a consultation, event participants, and attachments on every record | A consultation and an event with participants can be entered from start to finish |
| 5 | Programs and Peer-to-Peer | Program tracking, steps, money, contacts by role, the Peer-to-Peer schools screen and school year screen, adding an application from a person and a school year from a school, and program setup | The Peer-to-Peer team can run a school year in the app |
| 6 | Bulk entry and imports | Adding people in bulk, the import screen for pasted rows, CSV files, and Excel files, Zoom reports, grid entry, and the list of email address endings | A pasted list, an Excel file, and a Zoom report are added with no duplicates |
| 7 | Lists, groups, and mailing lists | List screens for the remaining lists, groups and communities, tags and research terms, and mailing lists | A mailing list can be built from a group, a tag, and a filter |
| 8 | To-dos and reminders | The to-do count and screen, to-dos built from rules, the reminder rules screen, and form review | A follow-up date produces a to-do for the right person |
| 9 | Reports | The reports listed above | Each report matches a hand count on the test site |
| 10 | Calendar | Calendar, and Calendar 2 for reading the group calendar | The month, week, and year views match the SharePoint calendar and the group calendar in Outlook |
| 11 | Remaining screens and review | The email tracker, teams, field settings, usage and architecture pages, a full accessibility review, and removing the old People search pages | Every screen in the redesign overview exists and the review is clean |
| 12 | Go-live | The live migration on the current site and the cutover steps in the migration plan | The team works in the app on the current site |

Phase 2 comes early on purpose (decision 64). Every later phase is easier
to check with the center's real data on the test site, and the migration
is the part with the most risk.

### Testing

- **Local test page.** A page that stands in for SharePoint and answers
  the app's requests with made-up rows. It lets each phase be tried and
  scanned for accessibility problems before anything is uploaded. It
  needs Node.js on the developer's computer only. Nothing from it is
  uploaded to the site.
- **Build.** A check runs both build scripts and fails when they write
  different files, or when a library file does not match its checksum.
- **Parsers.** Pasted rows, CSV files, Excel files, and Zoom reports are
  tested with made-up files, including empty input, a missing header row,
  quoted cells, repeated people, and a Zoom row with no email address.
- **Test site.** The administrator tries each phase on the test site with
  the list in that phase's commit. Anything that needs the real tenant,
  such as directory lookups and Microsoft Graph, can only be checked
  there.

### Risks

- **Saved data on a shared computer.** The copy in the browser has the
  names, email addresses, and job titles of about 2,300 people. Anyone who
  uses the same Windows account and browser could read it. Every
  SharePoint site in the tenant also shares the same browser storage, so
  a script on another site could read it in that person's browser. The
  14-day limit, the short list of columns, and the "Clear saved data"
  button reduce this. Ask the privacy office whether that is enough.
- **Directory lookups.** Reading another person's profile may be turned
  off in the tenant. The app then adds a person with the name the person
  types, and the flows fill in the rest.
- **Flows.** Directory details from MCommunity, the daily message, and
  group updates still depend on the flows in the
  [flow impact page](flow-impact.md). The app does not replace them.
- **Edits outside the app.** A change made directly in a SharePoint list
  skips the app's rules, as the redesign overview already says.
- **Several rows in one save.** SharePoint saves one row at a time. A save
  that writes several rows can stop partway. The app says which part it
  did not save and lets the person try again.
- **Size.** The app is larger than any script in this repository so far.
  Twelve source files need a strict naming rule, the build check, and the
  local test page to stay maintainable.
- **Libraries.** Each library is code the center did not write. Someone
  has to watch for security notices and replace a file when one is
  published. The checksum file shows when a library file changed. A
  library can also behave differently from the app's own parts with a
  keyboard or a screen reader, which is why each one is checked before
  use.
- **Researched list of email address endings.** Some rows will be wrong
  or out of date. The app only suggests from it, and a person accepts or
  declines every suggestion.
- **Calendar 2.** It reads the group calendar with a way of getting a
  token that Microsoft does not document for scripts, so it can stop
  working after a SharePoint update. Calendar 2 is labeled experimental
  for that reason, and nothing else in the app depends on it.

### Open questions

The first six open questions are now decisions 64 to 69. These came up
from the answers. They do not block the choice of a direction. Each has a
recommended answer that the plan uses unless the administrator says
otherwise.

1. **Where the list of email address endings is kept.** A new list,
   `tmEmailDomains`, that the administrator can change and that the
   import screen can fill from the CSV file. Or a file in Site Assets
   that is replaced as a whole. Recommended: the new list.
2. **One file or several for the libraries.** Keep each library as its own
   file that the app loads when a screen first needs it, as Sitenalyzer
   and DataLaVista do. Or join the libraries and the app into one file of
   about 3 MB that loads every time the app opens. Recommended: separate
   files.
3. **Formatted Excel files.** SheetJS is enough to read Excel files and to
   write plain ones. Cell colors, bold headings, and column widths in a
   downloaded file need a second library. Recommended: start with plain
   files, and add the second library only if a report needs formatting.
   Name the library the center already uses, so the plan can record it.
4. **Tabulator on list screens.** Use Tabulator only for grid entry and
   the import review, or for every list screen as Sitenalyzer does.
   Recommended: decide after the keyboard and screen reader check in
   phase 1.
5. **Changes to the group calendar.** Calendar 2 can read the group
   calendar but not change it. The choices are: read only, with an "Open
   in Outlook" link on each event; a flow that adds, changes, and removes
   events for the app; or asking a tenant administrator to approve
   `Group.ReadWrite.All`, which would let every SharePoint page in the
   tenant change every group the signed-in person can reach.
   Recommended: read only with the Outlook link first, and a flow later
   if people ask for it.

### Conclusion

Show the three mockups to the managers, choose a direction, answer any
open question you disagree with, and approve the plan. Phase 1 then
starts with the entry point, the build scripts, the style sheet in the
chosen direction, and the site check. Read the
[mockups page](app-mockups/README.md) next.

### Additional resources

- [Mockups of the three design directions](app-mockups/README.md)
- [Redesign overview](redesign-overview.md)
- [Target data model](data-model.md)
- [Data migration plan](migration-plan.md)
- [Migration scripts](../migration/README.md)
- [Power Automate flow impact](flow-impact.md)
- [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Working with files attached to list items](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest#working-with-files-attached-to-list-items-by-using-rest)
- [Work with user profiles in SharePoint](https://learn.microsoft.com/sharepoint/dev/general-development/work-with-user-profiles-in-sharepoint)
- [Microsoft Graph: list the events of a group calendar](https://learn.microsoft.com/graph/api/group-list-calendarview?view=graph-rest-1.0)
- [Manage access to Microsoft Entra ID-secured APIs in SharePoint](https://learn.microsoft.com/sharepoint/api-access)
- [Microsoft Graph: create an event in a group calendar](https://learn.microsoft.com/graph/api/group-post-events?view=graph-rest-1.0)
- [SheetJS Community Edition](https://docs.sheetjs.com/)
- [Tabulator](https://tabulator.info/)
- [Apache ECharts](https://echarts.apache.org/)

[Back to project README](../README.md)
