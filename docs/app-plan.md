<!--
This file is part of TrackMaster
docs/app-plan.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-08
Last Modified: 2026-12-11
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
| Design direction | Chosen: direction A, Workspace, with the split view of direction C, the Home screen of direction B, and the other changes in decisions 99 to 103. See [design direction](#design-directions). |
| This plan | Waiting for approval. Decisions 60 to 113 are confirmed. Three questions are still open, and none of them blocks phase 1. |
| Code | The app is not started. The script that creates the lists, [create-lists.js](../migration/README.md), has the lists and columns of decisions 60 to 113. Nobody has run that version on a real site yet. |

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

The administrator confirmed these after trying the mockups, and after the
tests of MCommunity and the group calendar.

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
69. There is no separate Calendar 2 screen. The test on the real site
    showed that a page can read the group calendar but cannot add, change,
    or remove its events. Decision 71 uses that result.
70. The app also suggests an organization from a list of email address
    endings that the administrator supplies. The first list covers
    Michigan schools and school districts, Michigan universities that do
    research, and companies that make wearable devices. See
    [email address endings](#email-address-endings).
71. The calendar shows the events from the site's Events list and the
    events from the group calendar together, in one month, week, and year
    view. Group calendar events are read only. Each one has a link that
    opens it in Outlook, and a Teams meeting also has its join link. Not
    every site has a group calendar. On a site without one, the calendar
    shows the Events list only. See [calendar](#calendar).
72. The list of email address endings is kept in a new list,
    `tmEmailDomains`. The administrator can change its rows, and the import
    screen fills it from the CSV file.
73. Each library stays its own file, and the app loads it the first time a
    screen needs it. The page itself refers to one script only: the entry
    point. See [files](#files).
74. The app reads and writes Excel files with SheetJS Community Edition
    0.20.3, the same file that Sitenalyzer and DataLaVista use. Formatting
    is not required, but it is wanted where possible, especially in lists
    of people. See [Excel files](#excel-files).
75. Whether list screens use Tabulator is decided before building phase 3,
    the first phase with list screens. Tabulator's accessibility counts in
    its favor.

### Decisions confirmed on 2026-12-10

The administrator confirmed these after a test that read their own Outlook
calendar from a page of the site. Decisions 76 to 85 add interactions:
records of meetings, phone calls, emails, chats, and notes, with the
people involved. See [interactions](#interactions). Decisions 86 to 93 add
features that CRM systems usually have, and the rules for cleanup and
deleting. Decisions 94 and 95 decide how people tell a colleague about an
interaction. Decisions 96 and 97 change how referrals work.

76. One button, "Add interaction", replaces "Add a consultation" on the
    person, organization, and application screens. It offers Consultation,
    Chat, Email, Meeting, Note, Phone call, and Other. Consultation opens
    the consultation form and saves to `tmConsultations`, as before. The
    other types save to a new list, `tmInteractions`.
77. A second new list, `tmInteractionPeople`, has one row for each person
    on an interaction. One interaction can then be about several people and
    shows in the history of each of them.
78. Every interaction form takes an email dragged from Outlook. The app
    fills in the people it can find and puts the email in the interaction.
    Meetings, phone calls, and consultations also take a calendar item or an
    `.ics` file. Notes and consultations also take Word, text, and PDF
    files: the app reads their text, or attaches the file when it cannot.
    Chats take text dragged or pasted from Teams or Slack, where those
    programs allow it.
79. A meeting has a Calendar button that lists the person's own past and
    upcoming Outlook meetings. Picking one fills in the meeting.
80. An email is saved with its subject and its current message. The earlier
    messages quoted below it are left out.
81. Everyone who has access to the site can read every interaction and
    every note, so teams can see each other's work.
82. A note can be pinned. Pinned notes show at the top of the person's
    screen.
83. A flow may later add emails that people send or forward to a shared
    mailbox, the way flows add form submissions today. The two lists have
    the columns that flow needs from the start.
84. The app does not use Outlook tasks or Microsoft To Do. Follow-ups are
    TrackMaster to-dos.
85. Consultations keep their Notes column for notes. A closer link with
    OneNote is a possible later feature. See
    [OneNote for consultations](#onenote-for-consultations).
86. Site owners and team leaders can merge two people who turn out to be
    the same person. See [merging people](#merging-people).
87. Each person screen shows the person's last contact, and the People
    list and mailing lists can filter on it, such as center members with
    no contact in the last 6 months. See [last contact](#last-contact).
88. The search box can also search the text of interactions and the notes
    of consultations. See [searching notes](#searching-notes).
89. A My meetings screen lists the person's past and upcoming Outlook
    meetings. An upcoming meeting has a meeting brief about each attendee.
    See [meeting briefs](#meeting-briefs).
90. The consultation form has the same Calendar button as a meeting.
91. Interactions are kept for 2 years by default. Site owners set cleanup
    rules on an admin screen, and both the app and a monthly flow remove
    the rows those rules find. See
    [cleanup and deleted rows](#cleanup-and-deleted-rows).
92. Every delete, in the app and in the cleanup, puts the row in the
    site's recycle bin, where it can be restored. No list gets a column for
    deleted rows.
93. When a person asks to be removed, TrackMaster keeps their data,
    because it is the center's internal record. Do not contact is still
    the way to stop contacting them.
94. Typing `@` in the details of an interaction, or in a consultation's
    Notes, mentions a staff member or a team. Saving adds a to-do for each
    one, with a link to the interaction or consultation, and the daily
    summary sends it. See [mentions](#mentions).
95. An interaction and a consultation have a "Message in Teams" button. It
    opens a Teams chat with the people mentioned and a draft message with a
    link to the record, for the person to send. See
    [Message in Teams](#message-in-teams).
96. Referrals between teams stay, for reporting. Referral is also a choice
    under "Add interaction". Saving a referral adds a to-do for the team or
    person it is sent to, and the app closes the referral at once, so
    nobody has to update it again. See [referrals](#referrals).
97. Form submissions no longer create referrals. Flow 305, which only
    creates a referral for each form that asks for membership, retires. A
    membership request reaches the team through the form's review to-do.

### Decisions confirmed on 2026-12-11

The administrator confirmed these after showing the mockups to their
manager. Decisions 99 to 103 and 111 choose the design. Decisions 104 to
106 are
about teams and filters. Decisions 107 to 109 add a Files screen for the
site's document libraries. Decisions 112 and 113 answer two questions
that this plan had left open.

98. The migration sets every referral to Completed, including the ones
    that are open today, and adds no to-dos for them.
99. The app is built in direction A, Workspace: a sidebar on the left with
    the main sections as buttons that are always visible. Decisions 100 to
    103 change parts of it. See [design direction](#design-directions).
100. The sidebar has Home, People, Peer-to-Peer, Consultations, Events,
     Programs, Calendar, Files, Reports, and More. Settings, for site
     owners, replaces "Add people" at the bottom. See
     [navigation](#navigation).
101. A main record, such as one consultation, opens as a full page. A
     screen that is related to the record you are looking at opens in a
     side panel, and so do properties and similar details. Adding
     something opens a dialog. See [how screens open](#how-screens-open).
102. List screens have a split view, with the list on the left and the
     chosen row on the right, as in direction C. Each person chooses split
     view or full width. The list on the left has a box that filters as
     you type, and it can be collapsed. See [split view](#split-view).
103. In full width, the Reports button opens a menu that lists every
     report. In split view, the reports are the list on the left.
104. Each staff member chooses a default team in Profile settings, from
     the teams they are a member, leader, or faculty lead of. Every team
     filter starts on that team, and the person can change it or show all
     teams. The choice is kept in the browser. See
     [default team and remembered filters](#default-team-and-remembered-filters).
105. Each screen remembers the filters a person used last, and applies
     them again when the person comes back, until they reset them or
     close the browser. This also works with TrackMaster open in several
     windows.
106. People keeps the Primary Team Engagement column, renamed Primary
     Team. It is filled only for people who are on a team, and it decides
     who gets notifications and assignments. It can be a different team
     from the person's default team. See [primary team](#primary-team).
107. A Files screen shows the site's Documents library, to browse, add,
     open, edit, rename, move, and delete files and folders. A person can
     switch to any other document library on the site that they have
     permission to open. See [files screen](#files-screen).
108. Sharing a file or folder uses SharePoint's own Share dialog, so
     sharing with people outside U-M follows the site's sharing settings.
109. The Files screen has a Sync button that does what SharePoint's own
     Sync button does. The calendar has a "Connect to Outlook" button that
     does what the classic calendar's button does.
110. A way for people to build their own reports is a later feature,
     probably by connecting DataLaVista, another center project.
111. The Home screen is the one from direction B: a greeting, a large
     search box, the person's to-dos, the people they worked with
     recently, and shortcuts. See [home](#home).
112. The files of a record are kept in a document library, Record Files,
     and not attached to the row. Each record that has files has its own
     folder. The files show on the record and on the Files screen, and a
     person can share them from either place. Managers asked for this in
     the current TrackMaster. See [files of a record](#files-of-a-record).
113. The daily summary lists a team to-do only for the people on that
     team whose Primary Team it is, and always for the team leader. The
     to-dos screen still shows the to-dos of every team a person is on.
     See [to-dos](#to-dos).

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
  permissions include `Group.Read.All` but not `Group.ReadWrite.All`. So
  the calendar shows group calendar events as read only. See
  [calendar](#calendar).
- **Formatted Excel files.** Sitenalyzer and DataLaVista have only one
  Excel library, SheetJS Community Edition. Sitenalyzer's data dictionary
  is formatted only with column widths and filter buttons on the heading
  row, because that edition does not write bold text or colors. See
  [Excel files](#excel-files).
- **Excel files.** Reading an `.xlsx` file needs a library, and the
  project rule was no outside libraries. Decision 66 changes that rule.
  Phase 1 updates the rule in
  [the project preferences](../skills/project-preferences/SKILL.md).
- **Libraries in other center projects.** Sitenalyzer and DataLaVista keep
  each library as its own file, with a checksum that the build checks,
  and they do not join the libraries into one file. This plan does the
  same. See [libraries](#libraries-and-the-build-step).
- **A person's own calendar.** A page on the site can read the Outlook
  calendar of the person who is signed in. A test on 2026-12-10 found 29
  meetings in the last 14 days, 27 of them with attendee addresses. So the
  Calendar button can fill in a meeting's people from its attendees. See
  [the Calendar button](#the-calendar-button).
- **Email, chats, and OneNote.** The page's Microsoft Graph token has
  `Calendars.Read`, but not the permissions that read email, Teams chats,
  or OneNote (`Mail.Read`, `Chat.Read`, and `Notes.Read`). So emails and
  chats come into the app when a person drops or pastes them, or later
  through a flow, and a consultation's OneNote notebook stays a link.
- **The Sync button.** Microsoft documents the link that starts the
  OneDrive sync app for a library, so the app can build the same link as
  SharePoint's own Sync button. See [files screen](#files-screen).
- **The Share dialog.** Microsoft has no documented way for a script to
  open SharePoint's Share dialog. The dialog is a page of the site,
  `/_layouts/15/sharedialog.aspx`, and an open-source set of SharePoint
  controls shows that page inside a frame. The app does the same. It is
  not a documented interface, so phase 10 checks it on the real site and
  the screen always has "Open in SharePoint" as another way to share.
- **Connect to Outlook.** The classic calendar's button opens a link that
  only classic Outlook for Windows understands. Reports from other
  organizations say the new Outlook for Windows, Outlook on the web, and
  Outlook for Mac do not accept it. Phase 10 checks this on the center's
  computers. See [calendar](#calendar).
- **Primary Team Engagement.** The data model drops this column, because
  it tried to say which one team works with each of 858 people. Decision
  106 keeps the column for a narrower purpose: the main team of a staff
  member. See [primary team](#primary-team).

### Coverage of the request

| Request | Phase | Notes |
|---|---|---|
| One short entry point and `trackmaster.js`, more scripts if needed, styles added by the script | 1 | See [files](#files) |
| Centered on people, and on schools for Peer-to-Peer | 3, 5 | Home opens on a people search |
| Find someone by name, email, job title, department, or organization, and see their history | 3 | Search runs on saved People data, so it answers as you type |
| Professional, CRM-like, lighter U-M look, easy to use | 0, 1 | Direction A was chosen from three mockups (decision 99) |
| The main sections as buttons that are always visible, with Peer-to-Peer as one of them | 1 | See [navigation](#navigation) |
| Split view or full width, chosen by each person | 1, 3 | See [split view](#split-view) |
| A default team that every team filter starts on, and filters that are remembered | 1 | See [default team and remembered filters](#default-team-and-remembered-filters) |
| A primary team for each staff member | 1, 2, 11 | See [primary team](#primary-team) |
| Accessible | Every phase | See [accessibility](#accessibility) |
| Add people in bulk from a pasted spreadsheet, with no duplicates | 6 | Compares uniqnames and every email address |
| Import Zoom attendance into an event | 6 | CSV file, Excel file, or pasted rows |
| Import lists of events, consultations, and more | 6 | One import screen with a setup for each list. CSV files, Excel files, or pasted rows. |
| List screens with custom filters and views that can be saved | 3, 7 | `tmSavedViews` |
| Built-in reports | 9 | See [reports](#reports) |
| Reports that people build themselves | Later | Probably by connecting DataLaVista (decision 110) |
| Add a person while entering a consultation, event, or program | 4 | Every person picker has "Add a person" |
| Add a person with only a uniqname, then fill in details | 3 | See [adding one person](#adding-one-person) |
| Lists of people for mass email, from groups, tags, and filters | 7 | Copy addresses, download, or save as a group |
| Add a consultation or a program application from a person | 4, 5 | Buttons on the person screen. A consultation is one of the choices under "Add interaction" (decision 76). |
| Record meetings, phone calls, emails, chats, and notes about one or more people | 4 | See [interactions](#interactions) |
| Drop an email, a calendar item, a document, or a chat into an interaction | 6 | See [dropping files and messages](#dropping-files-and-messages) |
| Fill in a meeting from your own Outlook calendar | 4 | Tested on 2026-12-10. See [the Calendar button](#the-calendar-button). |
| Pin notes to the top of a person | 4 | See [pinned notes](#pinned-notes) |
| Add emails sent to a shared mailbox | Later | A flow built later. The lists are ready for it (decision 83). |
| A closer link between consultations and OneNote | Later | See [OneNote for consultations](#onenote-for-consultations) |
| Merge two people who are the same person | 7 | See [merging people](#merging-people) |
| See each person's last contact, and find people nobody has contacted lately | 4, 7 | See [last contact](#last-contact) |
| Search the text of notes | 7 | See [searching notes](#searching-notes) |
| A brief about the attendees of an upcoming meeting | 4 | See [meeting briefs](#meeting-briefs) |
| Fill in a consultation from your own Outlook calendar | 4 | The same Calendar button as a meeting (decision 90) |
| Remove old interactions after 2 years, with a way to restore them | 8 | See [cleanup and deleted rows](#cleanup-and-deleted-rows) |
| Tell a colleague about an interaction | 8 | Mentions make to-dos, and "Message in Teams" opens a chat (decisions 94 and 95) |
| Refer a person to another team, and report on referrals | 4, 9 | The referral closes itself and leaves a to-do for the other team. See [referrals](#referrals). |
| Stop form submissions from creating referrals | 12 | Flow 305 retires at the cutover (decision 97) |
| Add a Peer-to-Peer school year from a school | 5 | Button on the school's organization screen |
| Suggest a school or organization from an outside email address | 3 | The person can decline any or all |
| Very easy Peer-to-Peer screens | 5 | Tested with the people who use them |
| Add, open, and download the files of a record | 4 | On every record screen. The files are in the Record Files library (decision 112). See [files of a record](#files-of-a-record). |
| Browse, manage, open, edit, delete, and share the files and folders of the site's document libraries | 10 | See [files screen](#files-screen) |
| Sync the library you are looking at to your computer | 10 | The same link as SharePoint's own Sync button (decision 109) |
| Saved copy of Teams and People, refreshed at least twice a day | 1 | See [saved data in the browser](#saved-data-in-the-browser) |
| Read the latest version before editing | 1 | And warn when someone else saved first |
| Spreadsheet-style entry | 6 | New rows only, with review (decision 63) |
| Calendar in month, week, and year views with program and team filters | 10 | The Events calendar list |
| Group calendar | 10 | Its events show in the same calendar, read only, with a link to open each one in Outlook (decision 71) |
| Sync the calendar to Outlook | 10 | "Connect to Outlook", for classic Outlook for Windows (decision 109) |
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

The administrator chose direction A on 2026-12-11 (decision 99), with the
changes below. Two parts come from the other directions: the split view
from C and the Home screen from B. The direction decides the style sheet
and the shared parts built in phase 1. The mockup of direction A does not
show these changes yet.

#### Home

Home is the screen from direction B (decision 111), inside the sidebar
and top bar of direction A. From top to bottom it has:

1. Today's date and a greeting with the person's first name.
2. A large search box, labeled "Find a person by name, uniqname, email,
   job title, department, or organization". The results show under it as
   the person types.
3. Two cards side by side: "Your to-dos", with the first five and a link
   to all of them, and "People you worked with recently".
4. Shortcuts: "Add a person", "Add interaction", and "Peer-to-Peer
   schools". The mockup says "Add a consultation". Decision 76 changed
   that button to "Add interaction".

The search box at the top of every other screen is not repeated on Home,
because Home has the large one.

#### Navigation

Every main section is a button that is always visible, so nobody has to
look through menus for it (decision 100).

| Place | What is there |
|---|---|
| Sidebar on the left | Home, People, Peer-to-Peer, Consultations, Events, Programs, Calendar, Files, Reports, and More. Each one is a button with an icon and its name. |
| Bottom of the sidebar | Settings, for site owners only. It replaces "Add people". |
| Top of every screen | The search box, an "Add" button, To-dos with the number that are open, My meetings, and the person's name, which opens Profile settings |
| "Add" button | A person, an interaction, an event, or people in bulk |
| More | Records: Organizations, Referrals, Publications, Email tracker, Form review, and Groups and communities. Bulk entry: Add people in bulk, Import, and Grid entry. |
| Settings | Teams, Field settings, Reminder rules, Cleanup, Research terms and tags, Email address endings, and Site check |
| Profile settings | The person's default team, split view or full width, and "Clear saved data" |

- **Two kinds of settings.** Settings is for the people who run the site.
  Profile settings is each person's own choices. The app hides Settings
  from everyone who is not a site owner, and SharePoint permissions still
  decide what a person can change.
- **Collapsing the sidebar.** A button makes the sidebar narrow, with the
  icons only. Each icon keeps its name for screen readers and shows it
  when the pointer or the keyboard focus is on it.
- **Reports.** In full width, the Reports button opens a menu that lists
  every report, so a person goes straight to the one they want
  (decision 103).
- **Small screens.** At 320 pixels wide, or at 200% text size, the sidebar
  becomes one Menu button that opens the same list.

#### How screens open

| What a person opens | How it opens | Examples |
|---|---|---|
| A main record | A full page with its own address | A person, an organization, a consultation, an event, a program, a cycle, an application, a school year |
| Something related to the record on the screen | A side panel on the right. The record stays on the screen behind it. | An interaction in a person's history, a participant of an event, a step of an application, the record a to-do is about |
| Properties and similar details | The same side panel | The details and versions of a file, who changed a record and when, the settings of a saved view |
| Adding something | A dialog | Add a person, an interaction, a consultation, an event, or a to-do |

- A side panel that shows a main record has an "Open full page" link.
- The side panel is part of the address, so the browser's Back button
  closes it and a link to it can be sent to a colleague.
- The side panel takes the keyboard focus when it opens, closes with the
  Escape key, and puts the focus back on the button or link that opened
  it. On a narrow window it covers the whole screen.
- Editing a main record happens on its own page.

#### Split view

A list screen can show in two ways (decision 102). A button on every list
screen switches between them, and so does Profile settings. The choice is
kept in the browser with the person's other
[settings](#default-team-and-remembered-filters).

| | Full width | Split view |
|---|---|---|
| The list | A table across the whole screen | A narrow list on the left |
| Choosing a row | Opens the record as a full page | Shows the record on the right, with an "Open full page" link |
| Filters | All of them above the table | A box above the list that filters as you type, with the other filters behind a Filters button |
| Reports | Chosen from the Reports menu | Listed on the left, with the chosen report on the right |

- **Collapsing the list.** A button hides the list on the left, so the
  record has the whole width, and shows it again.
- **Narrow windows.** When the window is too narrow for both parts, the
  screen shows the list, and choosing a row opens the record as a full
  page.
- **Keyboard.** The Up and Down arrow keys move through the list, and
  nothing needs dragging.

### Architecture

The app runs in the browser, inside one Modern Script Editor web part on
one SharePoint page. It has no server. It reads and saves list rows with
the SharePoint REST service as the person who is signed in, so SharePoint
permissions still decide what each person can see and change.

#### Files

The app's code is written as several source files. A build step joins
them into one script and puts everything the site needs into a `dist`
folder.

The page and the scripts are in different folders of the same site. For
a site at `/sites/example-site`:

| What | Address |
|---|---|
| The page with the Modern Script Editor web part | `/sites/example-site/SitePages/trackmaster.aspx` |
| The entry point and the libraries | `/sites/example-site/SiteAssets/scripts/` |
| The style sheets | `/sites/example-site/SiteAssets/styles/` |

The web part has one `script` tag with the address
`../SiteAssets/scripts/trackmaster.js`. From a page in `SitePages`, the
browser reads that as `/sites/example-site/SiteAssets/scripts/trackmaster.js`,
so the same tag works on every site with no site name in it. The entry
point then finds its own folder from its own address and loads the
libraries from that folder and the style sheets from the `styles` folder
next to it. The page never refers to any other script (decision 73).

| Source file in this repository | Purpose |
|---|---|
| `src/app/trackmaster.html.txt` | One `div` and one `script` tag that points to `../SiteAssets/scripts/trackmaster.js`. Pasted into the web part. |
| `src/app/trackmaster.js` | The entry point. Starts the app, adds the style sheets, loads each library when a screen first needs it, and says which file is missing when one does not load. The build puts the files below inside it. |
| `src/app/parts/core.js` | Site address, requests to SharePoint, waiting and trying again when SharePoint is busy, dates, and safe text |
| `src/app/parts/data.js` | Lists and columns, reading and saving rows, field settings, saved views, and the saved data in the browser |
| `src/app/parts/ui.js` | Shared parts: the sidebar, the side panel, the split view, tables, filters, forms, the person picker, dialogs, messages, charts, and Profile settings |
| `src/app/parts/people.js` | Home, People, the person screen, adding a person, and organizations |
| `src/app/parts/activity.js` | Consultations, interactions, events, the email tracker, and form review |
| `src/app/parts/programs.js` | Program tracking, Peer-to-Peer, and program setup |
| `src/app/parts/import.js` | Pasted rows and files, adding people in bulk, imports, Zoom reports, grid entry, and reading dropped emails, calendar items, documents, and chats |
| `src/app/parts/todos.js` | To-dos and reminder rules |
| `src/app/parts/reports.js` | Reports |
| `src/app/parts/calendar.js` | The calendar, with events from the Events list and the group calendar |
| `src/app/parts/files.js` | The Files screen for the site's document libraries |
| `src/app/parts/admin.js` | Other lists, groups, teams, tags, field settings, merging people, cleanup rules, and the site check |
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
- **Excel files.** What SheetJS can and cannot format is under
  [Excel files](#excel-files).
- **Libraries for dropped files.** Reading a dropped email, calendar item,
  Word file, or PDF file needs more libraries. Phase 6 checks each
  candidate below for its license, size, and security notices before
  adding it, and the app attaches the file instead of reading it when a
  candidate is left out.

| File | Candidate library | Notes |
|---|---|---|
| Email or calendar item from classic Outlook, `.msg` | msgreader | Dragging from classic Outlook to Edge or Chrome is expected to give this kind of file. Phase 6 checks it. |
| Saved email, `.eml` | postal-mime | |
| Calendar file, `.ics` | ical.js | Reads the time zones in the file |
| Word file, `.docx` | mammoth.js | The app asks it for the text only |
| PDF file | PDF.js | The app asks it for the text only, with its use of `eval` turned off |

#### Excel files

SheetJS Community Edition 0.20.3 reads and writes the Excel files
(decision 74). It is the file that Sitenalyzer and DataLaVista already
use, with the same checksum.

Every Excel file the app writes gets the formatting that this edition can
write, which is what Sitenalyzer's data dictionary has:

- Column widths that fit the contents.
- Filter buttons on the heading row.
- A second sheet that says what the file holds, such as the saved view,
  the filters, the date, and how many people marked Do not contact were
  left out.

This edition does not write bold text, colors, or a frozen heading row.
Those are wanted for lists of people, but not required. A library that
writes them would be a fourth library. See the
[open questions](#open-questions).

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
- **Limits.** The copy is removed after 14 days without use, and Profile
  settings has a "Clear saved data" button. See the privacy risk under
  [risks](#risks).
- **Settings and filters.** The same storage holds each person's default
  team, their choice of split view or full width, and the filters they
  used last. These hold no information about other people. See
  [default team and remembered filters](#default-team-and-remembered-filters).

#### Security

- The app shows every value from SharePoint as text, never as markup.
- A downloaded CSV file starts any cell that begins with `=`, `+`, `-`, or
  `@` with an apostrophe, so a spreadsheet does not run it as a formula.
  A downloaded Excel file stores every such cell as text.
- A file that a person picks or drops is read in the browser. It is never
  uploaded anywhere except as rows in the lists, as a file in the
  record's folder in the Record Files library, or, on the Files screen,
  as a file in the library the person is looking at. The app reads only
  the cell values of an Excel file, not its formulas or macros.
- The app builds the address of a record's folder from the list's
  internal name and the record's item ID only. A file name that a person
  typed or dropped is sent to SharePoint as a name, never as part of a
  folder's address.
- The Files screen shows file and folder names as text. It never shows
  what is inside a file. Opening a file hands it to Office or to a new
  browser tab.
- The Share dialog is a page of the same site, shown in a frame. The app
  listens only to messages that come from the site's own address, and it
  uses them only to resize and close the frame.
- The Sync and "Connect to Outlook" buttons open a link to a program on
  the person's computer. The app builds each link from the site's own
  addresses and list numbers, never from text that a person typed.
- Text from a dropped email, chat, or document is saved as plain text and
  shown as text. The app never shows an email's own formatting or
  pictures, and never opens its links.
- Search results from SharePoint come with their own markup around the
  matching words. The app takes out that markup, shows the text as text,
  and marks the matching words itself.
- The "Message in Teams" draft has the subject and a link only, never the
  details, so the text of a note is not copied into Teams.
- Merging people, the Cleanup screen, and the rest of Settings are hidden
  from everyone except site owners, and team leaders for merging.
  SharePoint permissions still decide what each person can change.
- The app sends requests only to the site it runs on, and to Microsoft
  Graph to read the group calendar and the signed-in person's own
  calendar. It never changes either calendar.
- The browser console gets list names, row numbers, and error text. It
  never gets names, email addresses, or notes.
- The app hides buttons a person cannot use, but SharePoint is what
  enforces permissions. A private saved view is hidden by the app only.
  See [saved views](#saved-views).

#### Accessibility

The target is WCAG 2.2 AA on every screen.

- Each shared part is built once with the keyboard and screen reader
  behavior it needs: the sidebar, the side panel, the split view, tables,
  tabs, dialogs, the person picker, the date box, messages, and charts.
  Screens reuse those parts.
- The Share dialog is Microsoft's own, so its keyboard and screen reader
  behavior is Microsoft's. The frame that holds it has a name, takes the
  focus when it opens, and gives the focus back when it closes.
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

#### Searching notes

The last line of the search results is "Search notes for" and the typed
words, such as "Search notes for IRB delay" (decision 88). It opens a
results screen that searches:

- The subject and details of every interaction.
- The title and the Notes column of every consultation.

Each result shows the type, the date, the people, who logged it, and the
words around the match. Filters narrow the results by type, team, and
date.

Notes are not in the saved data on the person's computer, so this search
asks SharePoint's search service each time, limited to those two lists.
SharePoint adds a new or changed row to its search results within a few
minutes, and sometimes longer. The results screen says that a note saved
in the last few minutes may not appear yet. SharePoint returns only the
rows the person is allowed to read.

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
person's choice.

The rows are kept in a new list, `tmEmailDomains` (decision 72). It has
one row for each ending, with the columns above. `Domain` is in the
`Title` column and is unique. One more column, `Organization`, is a
lookup to `tmOrganizations`. It is empty until a person accepts a
suggestion that adds the organization, so the next suggestion for that
ending points at the same row. In the list, `StateProvince` and
`CountryRegion` are plain text, so a value from the file such as `MI` is
kept as it is. The list is in `create-lists.js` and in the
[data model](data-model.md#tmemaildomains-email-address-endings).

The administrator can change rows in the app or in SharePoint. The import
screen adds rows from the CSV file and updates rows whose `Domain` is
already there.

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

#### Merging people

Site owners and team leaders can merge two people who are the same person
(decision 86). The app hides the merge from everyone else.

1. **Pick the two people.** Start from the list of likely duplicates in
   the Records to fix report, or from "Merge with another person" on a
   person screen. When the two people have different U-M uniqnames, the
   app warns that they are probably two different people.
2. **Choose what to keep.** The app shows the two people side by side.
   The person merging picks which one to keep, usually the older one, and
   which value to keep for each detail that differs. An empty detail takes
   the other person's value.
3. **Move the rows.** The app finds every lookup to `tmPeople` in every
   `tm` list from the lists' own column settings, so a lookup column added
   later is included. It moves each row that points to the other person
   to the kept person: email addresses, organization roles, group
   memberships, event participants, email recipients, people on
   interactions, applications and their contacts, consultations,
   publications, referrals, to-dos, and the leaders of teams, groups, and
   programs. It also moves the rows that name a record by list and item
   ID, such as tags, research terms, and to-dos, and the
   [files of the person](#files-of-a-record). In a column that holds
   several people, such as Attendees, the app puts the kept person in
   place of the other one and lists nobody twice.
4. **Repeated rows.** When both people were in the same group or at the
   same event, the app keeps one row. For an event, the kept row is marked
   registered or attended when either row was.
5. **Finish.** The app removes the other person, which puts that row in
   the recycle bin, and then saves the kept person's details. The order
   matters because a uniqname can belong to one person only, so the kept
   person can take the other person's uniqname only after the other row
   is gone.
6. **Record the merge.** The app adds a note to the kept person, such as
   "Merged with Jordan Example, person 512, on 2026-12-10 by Sam Example."
   The note lists every row the merge moved, by list and item ID, so a
   site owner can undo the merge by hand.

A merge saves many rows and can stop partway. Running it again finishes
the job, because the app moves only the rows that still point to the other
person. Flows that run when a row changes run for each moved row, and
phase 7 lists which flows those are.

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

`tmSavedViews` has one row for each saved view. The list is in
`create-lists.js` and in the [data model](data-model.md#tmsavedviews-saved-views).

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

#### Default team and remembered filters

**Default team (decision 104).** Profile settings has a Default team box.

- **Choices.** Only the teams the person is a member, leader, or faculty
  lead of. A person who is on no team has no default team.
- **What it does.** Every team filter in the app starts on the default
  team: on list screens, reports, to-dos, and the calendar. The person can
  pick another team or "All teams" at any time. A person with no default
  team starts on "All teams".
- **Where it is kept.** In the browser, in the same storage as the
  [saved data](#saved-data-in-the-browser), for the person who is signed
  in. It is not saved to SharePoint. The 14-day limit does not remove it.
  "Clear saved data" does.
- **When it is empty.** The app sets it to the person's
  [primary team](#primary-team) from their row in People. That happens
  the first time the person opens the app on a computer, and again after
  "Clear saved data".
- **It only starts filters.** The default team does not change who gets
  to-dos or messages. The primary team does that.

**Remembered filters (decision 105).** Each screen that has filters
remembers the ones the person used last, including a saved view they
chose. When the person comes back to the screen, the app applies them
again.

When a screen opens, the app uses the first of these that exists:

1. The filters this window used on the screen before.
2. The filters used last on the screen in any window, since the browser
   was opened.
3. The screen's usual filters, with the team filter on the default team.

- **Reset.** Every screen with filters has a Reset button. It goes back
  to number 3 and removes what was remembered for that screen.
- **Several windows.** Each window keeps its own filters while it is open,
  so changing a filter in one window does not change the list in another.
  The browser storage holds one set for each screen: the filters used
  most recently in any window. A new window starts from that set.
- **Where they are kept.** In the same browser storage as the saved data,
  not in the browser's local storage.
- **Closing the browser.** A browser does not tell a page that it is
  closing. So the app marks each browser session with a session cookie,
  which the browser removes when it closes. The cookie holds a random
  value and nothing about the person, and it is limited to the address
  of the app's page. When the app opens and the cookie is not there, the
  app removes the remembered filters.
- **Reopened tabs.** Edge and Chrome can be set to open the tabs from
  last time when they start. They then keep session cookies, so the
  filters come back with the tabs. Phase 1 tests this in both browsers.
- **Other people's filters.** A filter set is kept for the person who is
  signed in. Someone else who signs in to the site in the same browser
  does not get it.

#### Primary team

The current People list has a Primary Team Engagement column. The data
model drops it. Decision 106 keeps it with a narrower meaning: the main
team of a person who is on a team.

| Display name | Internal name | Type | Source | Notes |
|---|---|---|---|---|
| Primary Team | `PrimaryTeam` | Lookup to tmTeams | `PrimaryTeamEngagement`, for people on a team only | Empty for everyone who is not on a team |

- **Who has one.** Only a person who is a member, leader, or faculty lead
  of at least one team. For everyone else the column is empty, and the
  person screen does not show it.
- **Choices.** Only the teams that person is on.
- **What it decides.** Who gets notifications and assignments. When
  TrackMaster has to pick one team for a staff member, it picks this one:
  the team that a new consultation or interaction starts on, and the team
  that flow 260 returns as the person's main team. It also decides whose
  daily summary lists a team to-do (decision 113). See [to-dos](#to-dos).
- **When a person joins a team.** Saving a team in the app sets Primary
  Team for each new member who has none. Flow 285 does the same when
  someone changes a team directly in the list.
- **When a person leaves their primary team.** Primary Team changes to
  another team they are on, or to empty when there is none.
- **Migration.** `import.js` fills Primary Team for each person on a
  team. It uses the person's current Primary Team Engagement value when
  that is a team they are on. Otherwise it uses the team they are on,
  and for a person on two teams the active team that comes first by
  name. The migration report lists every person on two teams, so the
  administrator can check them.
- **Not the default team.** A person's default team starts from their
  Primary Team, but changing one never changes the other.

The column is in `create-lists.js` and in the
[data model](data-model.md). Phase 1 updates the
[migration plan](migration-plan.md), the rows for flows 260 and 285 on
the [flow impact page](flow-impact.md), and the decision about dropped
People columns in the [redesign overview](redesign-overview.md).

#### Mailing lists

From any People view, a person can copy the email addresses, download the
list, or save the people as a manual group. Filters cover groups, tags,
research terms, contact type, organization, school, center membership,
and activity, such as "attended an event for this program in the last 12
months". Every one of these actions leaves out people marked Do not
contact and says how many.

#### Files of a record

Every record screen has a Files section to add, open, download, rename,
share, and remove files. The files are kept in a document library named
Record Files, and not attached to the row (decision 112). Where this page
says the app attaches a file to a record, it adds the file to that
record's folder.

- **One folder for each record.** A record's files are in a folder named
  with the list and the record's number, such as
  `tmRecordFiles/tmConsultations/412`. The app adds the folder when
  someone adds the record's first file. A record with no files has no
  folder.
- **No names in addresses.** The folder name has only the list and the
  number, so no person's name is part of a file's address.
- **Opening.** A Word, Excel, or PowerPoint file opens in Office for the
  web, and a PDF file or a picture opens in a new browser tab, the same
  as on the [Files screen](#files-screen).
- **Sharing.** "Share" on a file opens SharePoint's own Share dialog
  (decision 108), with the same reminder about health and participant
  information.
- **On the Files screen.** Record Files is one of the libraries in the
  Library menu. There the app shows the list's name and the record's
  name next to each folder, such as "Consultations" and "412, Budget
  questions", and each folder has an "Open the record" link.
- **Who can see them.** Everyone with access to the site, the same as the
  record itself.
- **Deleting a record.** The app removes the record's folder with it.
  Both go to the site's recycle bin (decision 92). The cleanup does the
  same for the rows it removes.
- **Merging people.** The files of the person who is removed move to the
  folder of the person who is kept. When both have a file with the same
  name, the moved file gets a number added to its name.
- **Lists have no attached files.** `create-lists.js` turns that setting
  off on the new lists, so nobody adds a file in a SharePoint form where
  the app would not show it.
- **Migration.** `import.js` copies each file that is attached to a row
  today into the new record's folder.

`create-lists.js` creates the library. See
[record files](data-model.md#record-files) in the data model.

#### Files screen

The Files screen shows a document library of the site inside the app
(decision 107). It reads and changes files with the SharePoint REST
service as the person who is signed in, so SharePoint permissions decide
what each person sees and can do. It does not use Microsoft Graph.

- **Which library.** The screen opens on the site's Documents library,
  the one whose address ends in `Shared Documents`. A Library menu lists
  the other document libraries on the site. SharePoint only returns the
  libraries the person has permission to open. The menu leaves out hidden
  libraries, and Site Assets and Site Pages, which hold the app itself.
  Libraries on other sites are not in this version. Record Files, the
  library with the [files of records](#files-of-a-record), is in the
  menu too.
- **Browsing.** The folders and files of the current folder, with the
  path above them, such as Documents > Grants > 2026. Each part of the
  path is a link. The list can be sorted and filtered by name, and a
  search box searches the whole library.
- **Adding.** "Upload" picks files, and a person can also drop files on
  the list. "New folder" adds a folder. The app sends a large file in
  parts and shows how much is done.
- **Opening and editing.** A Word, Excel, or PowerPoint file opens in
  Office for the web in a new tab, and "Open in desktop app" opens it in
  the program on the person's computer. Both are SharePoint's own ways of
  editing, so several people can work in a file together. A PDF file or
  a picture opens in a new tab.
- **Managing.** Rename, move, copy, download, and delete. A deleted file
  or folder goes to the site's recycle bin (decision 92). The app asks
  first, and for a folder it says how many files are inside.
- **Details.** The details and the earlier versions of a file open in the
  side panel.
- **Open in SharePoint.** Always there. It opens the same folder in
  SharePoint's own library screen.
- **What a person cannot do.** The app hides a button when SharePoint
  says the person does not have that permission. When SharePoint still
  refuses, the app says what it could not do and why.

**Sharing (decision 108).** "Share" on a file or folder opens SharePoint's
own Share dialog in the app. It is the dialog people already know: add
people, choose whether they can view or edit, copy a link, and manage who
has access.

- **People outside U-M.** The dialog follows the sharing settings of the
  tenant and the site. When the site allows it, a file or folder can be
  shared with an outside address from here. The app adds no rule of its
  own and does not see who a file was shared with.
- **A reminder.** Above the dialog, one line: "Do not share files that
  have health or participant information with people outside U-M."
- **How it works.** The dialog is the site's page
  `/_layouts/15/sharedialog.aspx`, shown in a frame with the library and
  the file or folder to share. Microsoft does not document this page for
  scripts, and an update to SharePoint can change it.
- **When it does not open.** The app says "Sharing could not open here"
  and offers "Open in SharePoint", where the Share button works. Phase 10
  checks the dialog on the real site for a file and for a folder, and the
  site check reports whether it opens.

**Sync (decision 109).** "Sync" starts the OneDrive sync app for the
library on the screen, the same as SharePoint's own Sync button. The
files then show in File Explorer.

- **How it works.** The app opens a link that starts with
  `odopen://sync`, with the site, the library, and the person's sign-in
  address. Microsoft documents this link. The browser asks the person
  whether to open OneDrive.
- **What it needs.** The OneDrive sync app, on Windows or on a Mac. A page
  cannot tell whether OneDrive opened, so a hint under the button always
  says: "Needs the OneDrive app on this computer."
- **What it syncs.** The whole library, not one folder.

#### Interactions

An interaction is a record of a meeting, a phone call, an email, a chat,
or a note, with its date, the people involved, and who logged it
(decisions 76 to 85). It answers the question "who at the center talked
to this person, when, and about what". The mockups were made before
interactions were decided, so they still show "Add a consultation". Phase
4 adds the interaction form, which opens in a dialog (decision 101).

##### Adding an interaction

The person, organization, and application screens have one "Add
interaction" button. It offers these types:

| Type | Saved in | Use it for |
|---|---|---|
| Consultation | `tmConsultations` | A service the center provided. Reports count it. The consultation form opens. |
| Chat | `tmInteractions` | A conversation in Teams or Slack |
| Email | `tmInteractions` | One email worth keeping. For an email sent to many people, use the email tracker. |
| Meeting | `tmInteractions` | A meeting that is not a consultation, such as a planning meeting |
| Note | `tmInteractions` | Something to remember about the person or the record |
| Phone call | `tmInteractions` | A call |
| Other | `tmInteractions` | Anything else, such as a visit to a school |
| Referral | `tmReferrals` | Sending the person to another team. The referral form opens. See [referrals](#referrals). |

The interaction form has the type, the subject, the date and time, the
details, the people, the Tags box, a follow-up date, and a Files section.

- When someone starts it from a person, the form already has that person
  on it. When someone starts it from an organization or an application,
  the interaction is about that record, and the form offers the record's
  contacts.
- The hint above the details says "Everyone with access to this site can
  read this." (decision 81).
- Logged By starts as the signed-in person.
- A follow-up date makes a to-do for the person who logged it, through a
  reminder rule that phase 8 adds: Interaction follow-up, on
  `tmInteractions` and `FollowUpDate`, on the date, sent to the person in
  `LoggedBy`.
- Each person's history shows their interactions, newest first, together
  with their consultations, events, applications, and tracked emails. The
  screen of the record an interaction is about shows it too.

##### The two lists

Both lists are in `create-lists.js` and in the
[data model](data-model.md#tminteractions-interactions).

`tmInteractions` has one row for each interaction:

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Subject | `Title` | Text | Yes | Such as "Planning meeting for the spring symposium". Filled from a dropped email or meeting, or typed. |
| Interaction Type | `InteractionType` | Choice: Chat, Email, Meeting, Note, Phone call, Other; indexed | Yes | |
| Interaction Date | `InteractionDate` | Date and time, indexed | Yes | When it happened, or when the note was written. Starts as now. |
| End Date | `EndDate` | Date and time | | When a meeting or a call ended. Filled from the calendar. |
| Details | `Details` | Note, plain text, unlimited length | | The notes, the email's current message, or the text of a dropped file. It holds about 64,000 characters. |
| Logged By | `LoggedBy` | Lookup to tmPeople, indexed | Yes | Starts as the signed-in person |
| Team | `Team` | Lookup to tmTeams | | Starts as the team of the person who logged it, when they are on one team |
| List | `ListName` | Text | | The list of the record this interaction is about, such as `tmOrganizations`. Empty when it is about people only. |
| Item ID | `ItemId` | Number, indexed | | The record's item ID in that list |
| Pinned | `IsPinned` | Yes/No | | Only a note can be pinned. See [pinned notes](#pinned-notes). |
| Follow Up Date | `FollowUpDate` | Date | | |
| Source | `Source` | Choice: TrackMaster app, Shared mailbox, Migration; default TrackMaster app | Yes | How the row was added |
| Match Key | `MatchKey` | Text, indexed | | `Email:` and the email's message ID, or `Meeting:` and the meeting's Outlook ID. The app and the flow use it to find an email or a meeting that was already logged. An ID longer than the column allows is saved as its SHA-256 hash. |
| Tags, LegacyKey | | | | |

`tmInteractionPeople` has one row for each person on an interaction:

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by the app |
| Interaction | `Interaction` | Lookup to tmInteractions, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | | Empty when the address matched nobody |
| Address | `Address` | Text, indexed | | The email address found for this person in a dropped email or meeting, or by the flow. Empty when someone picked the person by name. |
| Contact Date | `ContactDate` | Date, indexed | | The interaction's date, copied here so the app can find recent contacts with one filter. Empty for a note. See [last contact](#last-contact). |
| LegacyKey | | | | |

- **One row for each person.** A single column that holds several people
  would be simpler, but SharePoint cannot index it. Once the list passed
  5,000 rows, the app could no longer find a person's interactions.
  Events and tracked emails use one row for each person for the same
  reason.
- **Reading.** For a person's history, the app filters
  `tmInteractionPeople` on `Person`, then reads those interactions. For a
  record's screen, it filters `tmInteractions` on `ListName` and `ItemId`.
- **Deleting.** When someone deletes an interaction in the app, the app
  deletes its rows in `tmInteractionPeople` first, and its folder in the
  Record Files library with it. When someone deletes the
  record an interaction is about, the app keeps the interaction and clears
  its List and Item ID, so it stays in the history of the people on it.
- **Lookups.** `tmInteractions` has two lookup columns, four with Created
  By and Modified By.

##### People on an interaction

When an email or a meeting brings in addresses, the app lists each one,
as the Zoom step does:

- An address of someone in TrackMaster starts checked.
- A U-M address that nobody in TrackMaster has starts checked. Saving adds
  the person, as described under [adding one person](#adding-one-person).
- An outside address that nobody has needs a name, as in decision 67. It
  stays unchecked until a name is typed.
- The address of a group or a team in TrackMaster starts unchecked. The
  app does not add its members.
- The signed-in person is left out, because they are Logged By.
- A row that stays unchecked is not saved.

A person can also add people by name with the person picker, which offers
"Add a person". When an email has more than 25 addresses, the app says so
and suggests the email tracker instead.

##### Dropping files and messages

Each interaction form has a drop area with a "Choose a file" button and a
box to paste into, so a person who cannot drag can add the same things.

| Type | Takes | What the app fills in |
|---|---|---|
| Every type | An email from Outlook, or a saved `.msg` or `.eml` file | The subject, the date sent, the people from the From, To, and CC lines, and the current message in the details |
| Meeting, Phone call, and Consultation | A calendar item from Outlook, or an `.ics` file | The subject, the start and end, and the people from the organizer and the attendees |
| Note and Consultation | A Word `.docx` file, a `.txt` file, or a PDF file | The file's text in the details |
| Chat | Text dragged or pasted from Teams or Slack | The text in the details. Email addresses in the text, and names that match a person in TrackMaster exactly, are offered unchecked. |

- **Files without text.** When the app cannot read any text from a file,
  such as a scanned PDF or an old `.doc` file, it attaches the file
  instead. A file of any other kind is attached too.
- **Keeping the file.** An "Also attach the file" box keeps the original
  file as well as its text. It starts unchecked.
- **Long text.** When the text is longer than the details column holds,
  the app saves the first 60,000 characters and attaches the file.
- **Files in an email.** The app lists the files attached to a dropped
  email, and the person checks the ones to attach to the interaction.
- **Meeting invitations.** The app leaves out an invitation's own text,
  because it is often joining details and passcodes. An "Add the
  invitation text" button adds it.
- **Consultations.** Text from an email or a document goes into the
  consultation's Notes column, after a line that says where it came from,
  such as "From an email on 2026-12-03: Budget questions". The people are
  offered as attendees, with the usual warning for members of the team
  that provides the consultation.
- **What a drag gives the page.** This depends on the program and its
  version. Dragging from classic Outlook to Edge or Chrome is expected to
  give a `.msg` file. The new Outlook, Outlook on the web, Teams, and Slack
  may give only text, or nothing. Phase 6 tests each one on the center's
  computers. When a drag does not work, the person saves the email as a
  file and drops that, or copies and pastes. In Teams, "Share to Outlook"
  sends a message as an email, which can then be dropped.

##### The current message of an email

The app keeps the message the sender wrote and leaves out the earlier
messages quoted below it (decision 80). It cuts the text at the first line
that starts a quoted message, such as these:

```text
From: Jordan Example <jordan@example.org>
Sent: Tuesday, December 1, 2026 3:14 PM
```

```text
-----Original Message-----
```

```text
On Tue, Dec 1, 2026 at 3:14 PM Jordan Example <jordan@example.org> wrote:
```

The person sees the result before saving and can choose "Keep the whole
email" when the cut is in the wrong place. A formatted email becomes plain
text, and its pictures are left out.

##### The Calendar button

A meeting and a consultation each have a Calendar button (decisions 79
and 90). It lists the signed-in person's own Outlook meetings two weeks at
a time, starting with last week and this week, with Earlier and Later
buttons. Each meeting shows its date, time, subject, and number of
attendees, and "Logged" when an interaction or a consultation already has
it. Picking a meeting fills in the subject, the start and end, and the
people, as for a dropped calendar item. On a consultation, it fills in the
consultation date and offers the people as attendees. When someone else
already logged the same meeting, the app says who and offers to open it.

To find a meeting that was logged as a consultation, `tmConsultations`
has a Match Key column, the same as the one on `tmInteractions`.

The app reads the calendar through Microsoft Graph with the same token as
the group calendar, so the same risk applies. The administrator tested it
on 2026-12-10 with a short script pasted into the browser console on a
page of the site. The script read the last 14 days of their calendar and
printed counts only. It changed nothing.

| Check | Result |
|---|---|
| The page can read the signed-in person's own calendar | Yes, 29 meetings in the last 14 days |
| Meetings with attendee addresses | 27 |
| Teams meetings among them | 0 |

The site check in phase 1 runs the same test.

##### Meeting briefs

The My meetings screen lists the signed-in person's past and upcoming
meetings, the same list the Calendar button shows (decision 89). Home has
a link to it.

- A past meeting has "Log", which starts a meeting, a phone call, or a
  consultation with the meeting filled in.
- An upcoming meeting has "Prepare", which opens a meeting brief.

A meeting brief has a short section for each attendee who is in
TrackMaster:

- Name, job title, and organization.
- Last contact, and the pinned notes.
- Open applications, with their status and next step.
- Open to-dos about the person.
- Upcoming events the person registered for.

Attendees who are not in TrackMaster are listed with "Add a person". The
brief is only shown on the screen. It saves nothing. After the meeting,
"Log this meeting" starts the interaction with the meeting filled in.

##### Pinned notes

A note has a Pin button (decision 82). A pinned note shows above the
history on the screen of each person on it, and on the screen of the
record it is about. When there are more than three, the screen shows the
three newest and a "Show all pinned notes" link. Pinned notes are a
section at the top of the screen, above the tabs. Anyone can pin or unpin
a note.

##### Mentions

Typing `@` in the details of an interaction, or in a consultation's Notes,
opens a picker of staff and teams (decision 94). Staff are the people who
lead or belong to a team, as in the other staff pickers. The text keeps
the name, such as "@Sam Example".

When the person saves, the app adds a to-do for each person or team
mentioned:

- **What it says.** Who mentioned them and where, such as "Sam Example
  mentioned you: Planning meeting for the spring symposium". It is due
  that day.
- **The link.** The to-do points to the interaction or the consultation
  with the columns every to-do already has: List, Item ID, and Item Link.
  Item Link opens the record in the app, so the to-dos screen and the
  daily summary both have a link to click.
- **Teams.** A team mention makes one team to-do, which any member can
  check off.
- **No repeats.** The match key is `Mention:` followed by the list, the
  item ID, and the person or team, such as
  `Mention:tmInteractions:4120:Person:214`. Saving again adds no second
  to-do for someone already mentioned. Taking a name out of the text does
  not remove a to-do that was already added.
- **When it arrives.** The to-do count shows it at once. The daily summary
  sends it the next morning, by email or in Teams as the person's
  Notification Preference says. Checking it off means the person read it.
- **Yourself.** A person who mentions themselves gets no to-do.

##### Message in Teams

The interaction and consultation screens have a "Message in Teams" button
(decision 95). It opens Microsoft Teams with a chat with those people, or
with the chat they already have, and a draft message with the subject and
a link to the record. The person reads the draft and sends it. The app
sends nothing itself. The button uses the link format that Microsoft
documents for starting a chat.

- The chat includes each person mentioned in the record, and the leader
  and members of each team mentioned. When nobody is mentioned, the button
  first asks who to include.
- Teams needs each person's Teams account, which is `TeamsAccount` on
  `tmPeople`. A person without one is left out, and the app says so, such
  as "Left out 1 person who has no Teams account." or "Left out 3 people
  who have no Teams account."
- The draft has the subject and the link only, not the details.

##### Referrals

A referral records that one team sent a person to another team (decision
96). It stays in `tmReferrals` for reporting. Referral is a choice under
"Add interaction", like Consultation. The referral form has the person,
the team they are sent to, an optional assignee on that team, the reason,
and a follow-up date that starts one week out. The sending team starts as
the team of the person who logs it.

When the person saves, the app does two things:

1. It adds one to-do for the assignee, or for the receiving team when
   nobody is assigned, such as "Referral from Outreach and Education:
   Jordan Example, membership". The to-do is due on the referral's
   follow-up date, and its List, Item ID, and Item Link point to the
   referral. Its match key is `Referral:` and the referral's ID.
2. It sets the referral's status to Completed. Here Completed means the
   referral reached the other team. The to-do holds the work from then on,
   and nobody has to open the referral again.

- **Notices.** The daily summary sends the to-do like any other. Flow 253,
  which sends referral notifications today, retires.
- **No reminder rule.** The Referral follow-up rule in the data model is
  not created, because the to-do already has the follow-up date as its
  due date.
- **Reports.** A report counts referrals by sending and receiving team and
  by year. The referral screen and the report also show what happened
  next where the app can see it, such as the person becoming a center
  member, having a consultation with the receiving team, or attending one
  of its events.
- **Migrated referrals.** The migration sets every referral to Completed,
  including the 23 that are open today, and adds no to-dos for them.

Form submissions no longer create referrals (decision 97). Flow 305 only
creates a referral for each form submission that asks for membership, so it
retires. Every submission already gets a review to-do for the team that
runs the form's program, and the form review screen shows Membership
Requested. Phase 8 checks that the membership form's program belongs to
the team that handles membership, so a request reaches the same people as
before.

Phase 1 updates the data model and the [flow impact page](flow-impact.md)
for both decisions.

##### Emails from a shared mailbox

A flow may later add emails that people send or forward to a shared
mailbox (decision 83). The lists already have what it needs. The flow
would:

1. Read each email that arrives in the shared mailbox, and skip it when
   an interaction already has the same Match Key.
2. Set Logged By to the person who sent or forwarded it, and save the
   subject and the current message. For a forwarded email, it saves the
   message that was forwarded, with that message's sender and recipients.
3. Add a row in `tmInteractionPeople` for each From, To, and CC address,
   leaving out the shared mailbox's own address. A row gets the person
   when the address is in `tmPersonEmails`, and only the address when it
   matches nobody. The flow does not add people.
4. Set Source to Shared mailbox. When an address matched nobody, add a
   to-do for the person in Logged By to review the interaction. The
   interaction screen lists those addresses with "Add a person".

##### OneNote for consultations

A consultation has a link to its OneNote notebook in Notebook Link, and
that stays as it is (decision 85). Possible later features:

- **A page for each consultation.** A flow adds a page to the team's
  notebook when a consultation is added. Every page has the same headings,
  with the date, the PI, the attendees, and a link back to the
  consultation. The flow saves the page's link in Notebook Link. Power Automate's OneNote
  connector can add pages, so the app needs no new permission.
- **The page's text on the consultation screen,** or picking a page from
  the team's notebook instead of pasting a link. These need a Microsoft
  Graph permission to read OneNote, which the page's token does not have.
  A tenant administrator would have to approve it for SharePoint pages,
  or a flow would have to copy the text.
- **Opening the notebook in the OneNote app** as well as in the browser.

#### Last contact

A person's last contact is the newest of these (decision 87):

- An interaction of any type except Note.
- A consultation where the person is an attendee or the PI.
- An event the person attended.

An email in the email tracker does not count, because it went to many
people at once.

- **Person screen.** It shows a line such as "Last contact: 3 weeks ago.
  Meeting, logged by Sam Example." with a link to that record, or "No
  contact recorded."
- **Filters.** The People list and mailing lists have "Contacted in the
  last" and "Not contacted in the last" filters with a number of months.
  A saved view can keep them, such as center members not contacted in the
  last 6 months.
- **How the app finds it.** To find the people contacted since a date, the
  app reads `tmInteractionPeople` on `ContactDate`, `tmConsultations` on
  `ConsultationDate`, and the participants of the events since that date.
  Each is one filter on an indexed column. `create-lists.js` indexes
  `ConsultationDate` and `EventDate` for this.
- **Nothing stored on the person.** The app does not save a last contact
  date on `tmPeople`. Saving one there would start the flows that run when
  a person changes, every time someone logs an interaction.
- **Contact Date.** The app sets `ContactDate` on each row in
  `tmInteractionPeople` when it saves an interaction, and changes it when
  the interaction's date or type changes. The shared mailbox flow sets it
  too.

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

The daily summary lists a team to-do for fewer people than the to-dos
screen does (decision 113):

| Where | Who sees a team to-do |
|---|---|
| The to-dos screen and the count at the top of every screen | Everyone on the team, as before |
| The daily summary, by email or in Teams | The people on the team whose [Primary Team](#primary-team) it is, and always the team leader |

A person on two teams then gets the daily to-dos of their main team only,
and still sees the other team's to-dos in the app. Any person on the team
can check a team to-do off. The to-dos list does not change for this. The
flow that sends the daily summary reads Primary Team from `tmPeople`, and
phase 8 describes that on the [flow impact page](flow-impact.md).

#### Cleanup and deleted rows

- **Deleting.** Every delete in the app and in the cleanup uses
  SharePoint's normal delete, which puts the row in the site's recycle bin
  (decision 92). The row can be restored from there for 93 days from the
  day it was removed. After that, SharePoint deletes it for good. A site
  collection administrator can restore any removed row. No list has a
  column that marks rows as deleted.
- **Child rows.** When the app removes a row, it also removes the rows
  that belong only to it, such as the people on an interaction and the
  row's tags and research terms, and the record's folder in the Record
  Files library. Restore them together.
- **Removal requests.** When a person asks to be removed, TrackMaster keeps
  their data (decision 93). Do not contact keeps them out of mailing
  lists.

The cleanup removes rows that are older than a set number of months
(decision 91). A new list, `tmCleanupRules`, has one row for each rule.
It is in `create-lists.js` and in the
[data model](data-model.md#tmcleanuprules-cleanup-rules). Site members
can read the list and only site owners can change it, so SharePoint
itself refuses a rule from anyone else.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Rule Name | `Title` | Text | Yes | Such as "Interactions older than 2 years" |
| List | `ListName` | Choice: the `tm` list internal names | Yes | |
| Date Column | `DateColumn` | Text | Yes | Internal name of a date column on that list, such as `InteractionDate` |
| Keep For (Months) | `KeepForMonths` | Number, default 24 | Yes | Rows whose date is older than this are removed |
| Condition Column, Condition, Condition Value | same as on `tmReminderRules` | | | Only rows that meet the condition are removed |
| Active | `Active` | Yes/No | | |
| Last Run Date | `LastRunDate` | Date and time | | Set by the app or the flow |
| Rows Removed | `RowsRemoved` | Number | | How many rows the last run removed |
| Notes, LegacyKey | | | | |

The migration adds two rules:

| Rule | List and date | Keep for | Condition |
|---|---|---|---|
| Interactions older than 2 years | `tmInteractions`, `InteractionDate` | 24 months | `IsPinned` does not equal Yes |
| Finished to-dos older than 2 years | `tmTodos`, `DueDate` | 24 months | `Status` is one of Done; Dismissed |

The second rule replaces the yearly to-do cleanup in the data model.
Pinned notes are kept until someone unpins them. People, consultations,
events, applications, and referrals get no rule, because the reports count
them across years. A site owner can add a rule for another list.

- **Cleanup screen.** In the admin section, for site owners only. It lists
  each rule with the number of rows it would remove today. "Remove now"
  asks first, such as "Remove 312 interactions older than 2 years? You can
  restore them from the site's recycle bin for 93 days." When it is done,
  the rule shows the date and the number of rows removed.
- **Monthly flow.** A flow runs the active rules once a month and removes
  rows the same way, with their child rows. It must put the rows in the
  recycle bin, as the app does. Phase 8 describes the flow on the
  [flow impact page](flow-impact.md) and checks that its delete step uses
  the recycle bin.

#### Reports

Each report has a chart, a table with the same numbers, filters for year
and team, and a download as an Excel file. The charts use the Apache
ECharts library, with its screen reader descriptions and patterns turned
on, so no chart depends on color alone. The team filter starts on the
person's [default team](#default-team-and-remembered-filters).

In full width, the Reports button in the sidebar opens a menu that lists
the reports below. In split view, they are the list on the left
(decision 103).

People cannot build their own reports in this plan. That is a later
feature, probably by connecting DataLaVista, another center project
(decision 110).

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
| Interactions by type, by team, and by month | | `tmInteractions` |
| Referrals by sending and receiving team, by year, with what happened next | Yes | `tmReferrals`, `tmGroupMemberships`, `tmConsultations`, `tmEventParticipants` |
| Records to fix: people with no email address or no organization, and likely duplicates with a link to [merge them](#merging-people) | | `tmPeople`, `tmPersonEmails` |

#### Calendar

The calendar has a month view, a week view, and a year view, and filters
for program and for team. A list view of the same events is there for
small screens and screen readers. It shows events from two places
together (decision 71):

| | Events list on the site | Group calendar |
|---|---|---|
| Where the events are | The site's Events calendar list | The calendar of the Microsoft 365 group connected to the site, the one people see in Outlook and Teams |
| Change in the app | Yes. A person can add and change a single event. A repeating series opens in the SharePoint form. | No. Each event has "Open in Outlook", and a Teams meeting also has "Join in Teams". |
| Program and team | From the event's columns | None. The program and team filters leave these events out, and a "Group calendar" choice shows or hides them. |
| How it looks | The usual event style | Labeled "Group calendar" in text, with a different border, so color is not the only difference |

- **Repeating events.** Both kinds appear on each of their dates.
- **The same event in both places.** When an event in the Events list and
  a group calendar event have the same title and start time, the calendar
  shows the Events list one and says it is also on the group calendar.
- **A site with no group calendar.** Not every site is connected to a
  Microsoft 365 group. The calendar then shows the Events list only, with
  no message. When the site has a group but the page cannot read its
  calendar, the calendar shows the Events list and one line: "The group
  calendar could not be read, so only events from the Events list are
  shown." That line stays until the person closes it, and the site check
  says why.
- **Reading only.** The app never adds, changes, or removes a group
  calendar event, so it cannot send invitations to the group's members.
- **Connect to Outlook.** A button adds the Events list to the person's
  Outlook as a calendar that stays in sync, the same as "Connect to
  Outlook" on the classic calendar (decision 109). The app opens the same
  kind of link as that button, which starts with `stssync://`. Phase 10
  compares the app's link with the one the classic button makes on the
  real site.
- **Which Outlook.** The link works with classic Outlook for Windows.
  Reports from people who have tried it say the new Outlook for Windows,
  Outlook on the web, and Outlook for Mac do not accept it. A hint under
  the button says: "Needs classic Outlook for Windows." Phase 10 checks
  this on the center's computers.
- **The group calendar in Outlook.** It needs no button. Members of the
  group already have it in Outlook, under the group.

Reading the group calendar needs the Microsoft Graph permission
`Group.Read.All`, approved for SharePoint pages by a tenant administrator.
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

The site check in phase 1 runs the same test, so the administrator can
see when the permissions change.

A script in a web part has no supported way to ask for a Microsoft Graph
token. Reading the group calendar depends on parts of SharePoint that
Microsoft can change without notice. When that stops working, the
calendar still shows the Events list.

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
  are in the same tenant. It puts the file in the new record's folder in
  the Record Files library (decision 112), and it skips a file that is
  already there, so it can run again.
- The import script finds each target row by its `LegacyKey`, so it can
  run again after a failure without adding rows twice.
- On another site, the people who created and changed each row are
  matched by their sign-in name.
- The organization crosswalk is still reviewed by the administrator
  before the import script will save anything.
- The scripts replace the migration console screen in the redesign
  overview. Phase 2 updates the migration plan to match.

`create-lists.js` was updated on 2026-12-11 for decisions 60 to 113. It
now creates 42 lists and the Record Files library. Since the version the
administrator ran on 2026-12-08, it adds:

| What | Why |
|---|---|
| `tmInteractions` and `tmInteractionPeople` | Decisions 76 and 77 |
| `tmSavedViews` | Decision 61 |
| `tmEmailDomains` | Decision 72 |
| `tmCleanupRules`, which site members can only read | Decision 91 |
| The Record Files library, `tmRecordFiles`, with attached files turned off on the lists | Decision 112 |
| `PrimaryTeam` on `tmPeople` | Decision 106 |
| `MatchKey` on `tmConsultations` | Decisions 79 and 90 |
| Indexes on `ConsultationDate` and `EventDate` | Decision 87 |

Run on a site that has the earlier lists, it adds only what is missing.
The [migration scripts page](../migration/README.md) says how, and what
is still unchecked on a real site.

### Phases

Each phase ends with one commit, the documentation for what it added, and
a short list for the administrator to try on the test site.

| Phase | Name | What it adds | Done when |
|---|---|---|---|
| 0 | Plan and mockups | This page and the three mockups | A direction is chosen and the plan is approved |
| 1 | Foundation | The entry point, the scripts that start the app, the style sheet in direction A, requests to SharePoint, the saved data in the browser, the sidebar and top bar, the Home screen, the search box, and the shared parts, including the side panel and the split view. Profile settings with the default team, and remembered filters. The build scripts, the three libraries with their checksums and license texts, `THIRD-PARTY-NOTICES.md`, and the updated rule about libraries in the project preferences. A run of the updated `create-lists.js` on the test site. Decisions 60 to 113 copied into the redesign overview, with the rules they change in the data model, the diagrams, and the flow impact page. A site check screen that reports which lists exist and whether directory lookups, the Record Files library, reading the group calendar, and reading the person's own calendar work. A local test page. | The app opens on the test site and finds a person by typing |
| 2 | Migration scripts | `extract.js` and `import.js`, the updated migration plan, attached files copied into the Record Files library, Primary Team for each person on a team, and the counts that prove nothing was lost | A test site has the migrated data and the counts match |
| 3 | People and organizations | The People list with filters and saved views, the person screen with history, adding and editing a person with directory details and suggestions, and the organization directory with contacts by role | A person can be found, read, added, and edited |
| 4 | Consultations, interactions, and events | Their lists and forms, the "Add interaction" button with its eight types, referrals that close themselves and add a to-do, people on an interaction, the Calendar button on meetings and consultations, the My meetings screen with meeting briefs, pinned notes, last contact on the person screen, "Add a person" in every person picker, starting a project from a consultation, event participants, and the files of every record in the Record Files library | A consultation, a meeting with three people, and an event with participants can be entered from start to finish |
| 5 | Programs and Peer-to-Peer | Program tracking, steps, money, contacts by role, the Peer-to-Peer schools screen and school year screen, adding an application from a person and a school year from a school, and program setup | The Peer-to-Peer team can run a school year in the app |
| 6 | Bulk entry, imports, and dropped files | Adding people in bulk, the import screen for pasted rows, CSV files, and Excel files, Zoom reports, grid entry, the list of email address endings, and dropping emails, calendar items, documents, and chats into an interaction, with the libraries this needs | A pasted list, an Excel file, and a Zoom report are added with no duplicates, and a dropped email becomes an interaction with the right people |
| 7 | Lists, groups, mailing lists, and merging | List screens for the remaining lists, groups and communities, tags and research terms, mailing lists, the last contact filters, searching notes, and merging people | A mailing list can be built from a group, a tag, and a filter, and two made-up duplicates are merged with every row moved |
| 8 | To-dos, reminders, and cleanup | The to-do count and screen, to-dos built from rules, the reminder rules screen, the Interaction follow-up rule, mentions that make to-dos, "Message in Teams", form review, the Cleanup screen, the monthly cleanup flow's description, and the daily summary's rule for team to-dos (decision 113) | A follow-up date produces a to-do for the right person, and the cleanup puts old rows in the recycle bin |
| 9 | Reports | The reports listed above, and the Reports menu | Each report matches a hand count on the test site |
| 10 | Calendar and files | The calendar with events from the Events list and, where the site has one, the group calendar, and the "Connect to Outlook" button. The Files screen, with the Share dialog and the Sync button. | The month, week, and year views match the Events list and the group calendar in Outlook, and a site with no group calendar shows its Events list only. A file is uploaded, renamed, shared, deleted, and restored, and the library syncs to a computer. |
| 11 | Remaining screens and review | The email tracker, teams with Primary Team set for new members, field settings, usage and architecture pages, a full accessibility review, and removing the old People search pages | Every screen in the redesign overview exists and the review is clean |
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
- **Dropped files.** Emails, calendar files, and documents are tested
  with made-up files, including an email with a long thread, an email
  with 30 addresses, an `.ics` file with a time zone, a scanned PDF with
  no text, and an empty Word file.
- **Merging and cleanup.** On the test site, two made-up people who share
  a group, an event, a consultation, and an interaction are merged. The
  number of rows for each person is counted before and after. A cleanup
  rule is run on made-up interactions with dates on both sides of the
  limit, and the removed rows are restored from the recycle bin.
- **Filters and windows.** With TrackMaster open in two windows, a filter
  changed in one window does not change the other. A new window starts
  with the filters used last. After the browser is closed and opened
  again, every screen is back on the default team.
- **Files.** On the test site, a made-up file and folder are uploaded,
  renamed, moved, shared with a person inside U-M and with a made-up
  outside address, deleted, and restored from the recycle bin. A person
  who can only read the library sees no Upload or Delete button, and
  SharePoint refuses the same request when it is sent anyway. Sync is
  tried on a computer with OneDrive and on one without it.
- **Files of a record.** A made-up file is added to a made-up
  consultation and to a made-up person. Each shows on its record and on
  the Files screen. Deleting the consultation puts its folder in the
  recycle bin, and restoring both brings the file back on the record. A
  file name with characters that SharePoint does not allow is refused
  with a message that says which characters to remove.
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
  Thirteen source files need a strict naming rule, the build check, and the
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
- **Group calendar.** The app reads the group calendar with a way of
  getting a token that Microsoft does not document for scripts, so it can
  stop working after a SharePoint update. The calendar then shows the
  Events list only, and the Calendar button on a meeting says it cannot
  read Outlook, so the person types the meeting.
- **Dragging from other programs.** What a page receives when someone
  drags from Outlook, Teams, or Slack depends on the program and its
  version, and an update can change it. Every drop area also has a file
  button and a box to paste into, and phase 6 tests each program on the
  center's computers.
- **A wrong merge.** After a merge, the moved rows belong to the kept
  person. A site collection administrator can restore the other person
  from the recycle bin, but the moved rows have to be moved back by hand,
  using the list of moved rows in the merge note. The warning about two
  different uniqnames and the side-by-side review make a wrong merge
  less likely.
- **Student and health information in interactions.** Emails, chats, and
  notes can mention students, patients, or a person's health. Everyone
  with access to the site can read every interaction (decision 81), and
  the text is copied into SharePoint, outside the mailbox or chat it came
  from. The hint above the details says who can read them. Ask the privacy
  office whether teams need a rule about what not to save.
- **The Share dialog.** The app shows a SharePoint page that Microsoft
  does not document for scripts, so an update to SharePoint can stop it
  from opening or change how it looks. "Open in SharePoint" still works,
  and the site check reports the problem.
- **Sharing files outside U-M.** The Files screen makes sharing easier,
  including with outside people when the site allows it. A file can have
  health or participant information. The reminder above the dialog is the
  app's only control. The site's sharing settings are the real one. Ask
  the privacy office and the SharePoint administrators which setting this
  site should have.
- **Record files outside the app.** Record Files is an ordinary library,
  so a person can also open it in SharePoint or sync it to a computer.
  Someone who renames or moves a record's folder there takes those files
  off the record in the app. A synced library also puts copies of the
  files on that computer. The Files screen shows which record each
  folder belongs to, and says when a folder matches no record.
- **Deleting from a library.** A person who can change the library can
  delete a whole folder from the Files screen. It can be restored from
  the recycle bin for 93 days, as in SharePoint itself.
- **Connect to Outlook.** It depends on classic Outlook for Windows.
  Microsoft is moving people to the new Outlook, which is reported not to
  accept the link. The button then does nothing useful for those people,
  and the calendar in the app is how they see the events.
- **Remembered filters.** A person can forget that a filter is still on
  and think rows are missing. Every screen says in text which filters are
  on, next to the Reset button.
- **Broad permissions for SharePoint pages.** The token in the test also
  had permissions such as `Sites.FullControl.All` and
  `Files.ReadWrite.All`, which the tenant approved for SharePoint pages
  before this project. The app does not use them. Any script on any
  SharePoint page in the tenant can, with the signed-in person's access.
  That is a question for the tenant administrators, not for this app.

### Open questions

Every earlier open question is now a decision, from 64 to 113. Three
remain. None of them blocks phase 1.

1. **Tabulator on list screens.** Use Tabulator only for grid entry and
   the import review, or for every list screen as Sitenalyzer does.
   Decided before building phase 3 (decision 75), after the keyboard and
   screen reader check in phase 1.
2. **Bold text and colors in Excel files.** SheetJS Community Edition
   writes column widths and filter buttons, but not bold text, colors, or
   a frozen heading row. Recommended: start with SheetJS alone. If the
   administrator wants that formatting for lists of people, phase 1 checks
   an open-source library that writes it, such as ExcelJS, for its
   license, size, and security notices before adding it as a fourth
   library.
3. **Comments on the current lists.** Teams have used comments for the
   notes that interactions now hold. Recommended: the migration turns
   each old comment into a Note interaction, with the comment's own date,
   Logged By set to its author, and the interaction about the new row. A
   comment on a person also puts that person on the interaction. Comments
   are then turned off on the new lists, so all notes are in one list
   that can be filtered, exported, and imported. Otherwise the migration
   posts the old comments again as comments, as the
   [migration plan](migration-plan.md) says today. Decided in phase 2,
   once `extract.js` reports how many comments each list has. Mentions in
   the app (decision 94) mean nobody needs comments for @mentions.

### Conclusion

The direction is chosen, and the two questions about the files of a
record and team to-dos are answered. The next step is to approve the
plan. Phase 1 then starts with the entry point, the build scripts, the
style sheet in direction A, and the site check. Before that, the
administrator can run the updated `create-lists.js` on the test site.
Read the [mockups page](app-mockups/README.md) next.

### Additional resources

- [Mockups of the three design directions](app-mockups/README.md)
- [Redesign overview](redesign-overview.md)
- [Target data model](data-model.md)
- [Data migration plan](migration-plan.md)
- [Migration scripts](../migration/README.md)
- [Power Automate flow impact](flow-impact.md)
- [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Working with folders and files with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest)
- [Work with user profiles in SharePoint](https://learn.microsoft.com/sharepoint/dev/general-development/work-with-user-profiles-in-sharepoint)
- [Microsoft Graph: list the events of a group calendar](https://learn.microsoft.com/graph/api/group-list-calendarview?view=graph-rest-1.0)
- [Microsoft Graph: list the events of a person's calendar](https://learn.microsoft.com/graph/api/user-list-calendarview?view=graph-rest-1.0)
- [OneNote (Business) connector for Power Automate](https://learn.microsoft.com/connectors/onenote/)
- [Teams link that starts a chat with a draft message](https://learn.microsoft.com/microsoftteams/platform/concepts/build-and-test/deep-link-teams#deep-link-to-start-a-new-chat)
- [Restore deleted items from the site collection recycle bin](https://learn.microsoft.com/sharepoint/restore-deleted-items-from-site-collection-recycle-bin)
- [Manage access to Microsoft Entra ID-secured APIs in SharePoint](https://learn.microsoft.com/sharepoint/api-access)
- [Working with folders and files with the SharePoint REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest)
- [The link that starts the OneDrive sync app for a library](https://learn.microsoft.com/sharepoint/deploy-on-windows#autoconfigure-sharepoint-site-synchronization)
- [Synchronize Outlook with a SharePoint folder](https://learn.microsoft.com/office/client-developer/outlook/pia/how-to-synchronize-outlook-with-a-sharepoint-folder)
- [ShareDialog, the open-source control that shows SharePoint's Share dialog in a frame](https://pnp.github.io/sp-dev-fx-controls-react/controls/ShareDialog)
- [SheetJS Community Edition](https://docs.sheetjs.com/)
- [Tabulator](https://tabulator.info/)
- [Apache ECharts](https://echarts.apache.org/)

[Back to project README](../README.md)
