<!--
This file is part of TrackMaster
docs/app-plan.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-08
Last Modified: 2026-12-17
Summary: Plan for the TrackMaster app and the migration of the current data, with the decisions, the design, the phases, the risks, and the open questions.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## TrackMaster app plan

[Back to project README](../README.md)

This page is the plan for building the TrackMaster app, the single-page app
that people will use to work with the new lists, and the migration that
moves the current data into those lists. It is written for the TrackMaster
administrator, who approves it, and for the developer who builds each
phase. The [status](#status) table says what is built, and the rest of
this page is planned work. The [documentation of the app](app/README.md)
describes the parts that are built. The
[implementation plan](implementation-plan.md) splits the work into
phases and checkpoints.

### Status

| Item | State |
|---|---|
| Design direction | Chosen: direction A, Workspace, with the split view of direction C, the Home screen of direction B, and the other changes in decisions 99 to 103. See [design direction](#design-directions). |
| This plan | Merged on 2026-12-11 with decisions 60 to 140. Pull request 13, merged the same day, added decisions 141 to 145, with Preact and the shared SharePoint library. Decisions 146 to 172 came after it. They confirm the choices that came with decisions 141 to 145, answer the questions of phase 1, and say which branches phase 1 uses. Decisions 173 to 184 came on 2026-12-14 and 2026-12-15, after the tries and the reviews of checkpoint 1.2 and the build of checkpoints 1.3 and 1.4. Decisions 185 to 192 came on 2026-12-15, about the look of the app, full screen, and the patterns in the SharePoint skill. Decisions 193 to 196 came on 2026-12-16. They confirm the choices of the look, full screen, and checkpoint 1.5, say where the documentation of the app is, and add system notes. Decisions 197 and 198 came the same day, before phase 2 started. They say how phase 2 is split into pull requests and confirm the choices of checkpoint 2.1. Decisions 199 to 201 came after the first runs of List setup on the test site. Decisions 202 and 203 came on 2026-12-17, about the size of the text. Decisions 204 to 207 came the same day, before checkpoint 2.2 was built. They answer its open points. Decisions 208 to 210 came after Site check was tried on the test site. They confirm the choices of the text size and of checkpoint 2.2, and the number of the checkpoint for the recycle bin screen. Some points about the later checkpoints of phase 2 are open. See [open questions](#open-questions). |
| Implementation plan | Merged on 2026-12-11, with its changes for decisions 141 to 145. It has decisions 146 to 210 too. See the [implementation plan](implementation-plan.md). |
| Code | Phase 1 is merged, and phase 2 is being built. Checkpoint 1.1 was merged with pull request 14 on 2026-12-11, after the administrator opened it on the test site in Edge, with and without `?csp=enforce` at the end of the page address. The try with the page saved again became one of the tries of checkpoint 1.2. Checkpoint 1.2 is built on the branch `feature/app-checkpoint-1-2-sharepoint-library`, with the first four parts of the shared SharePoint library. On 2026-12-12 and 2026-12-14 the administrator opened it on the test site, saved the page again, and ran the console script twice. The [implementation plan](implementation-plan.md) has the results. Decisions 173 to 178 came from them, and decisions 179 and 180 came the same day. The administrator then opened the final build of checkpoint 1.2 on the test site, with and without `?csp=enforce`, and merged pull request 15 on 2026-12-14. Checkpoints 1.3 and 1.4, the shell and the first shared parts, were merged with pull request 16 on 2026-12-15, with their choices confirmed (decision 183). The same day the administrator opened the page on the test site and saw the sidebar with the site's title, the picture and the name, the Home screen, and the version line. The other tries are to come. The themes, the color palettes, Profile settings, and full screen (decisions 185 to 189) were merged with pull request 17 on 2026-12-16. On 2026-12-15 the administrator tried them on the test site. The administrator reported that everything looked and worked well, with one exception: SharePoint's Copilot button showed above the app and could not be selected. Decision 192 came from that. The administrator then tried the correction on the test site and reported that it works. Checkpoint 1.5, the documentation, was merged with pull request 18 on 2026-12-16 and changed no code. Checkpoint 2.1, List setup, is built on the branch `feature/app-checkpoint-2-1-list-setup`. On 2026-12-16 the administrator ran it on the test site, and it created the 42 lists and the document library. The [implementation plan](implementation-plan.md#tries-of-checkpoint-21) has the results. It replaced the script `create-lists.js`, which is removed (decision 130). The [text size](implementation-plan.md#text-size) (decisions 202 and 203) is built on the branch `feature/app-text-size`. On 2026-12-17 the administrator tried it on the test site and reported that it works. Checkpoint 2.1 was merged with pull request 19 and the text size with pull request 20, both on 2026-12-17. Checkpoint 2.2, Site check, is built on the branch `feature/app-checkpoint-2-2-site-check`. On 2026-12-17 the administrator ran it on the test site, and every row about Microsoft Graph and the directory worked. |

The [implementation plan](implementation-plan.md) says how the work is
split into branches, commits, and pull requests.

### Decisions confirmed on 2026-12-08

The TrackMaster administrator confirmed these while this plan was written.
They continue the numbered list in the
[redesign overview](redesign-overview.md#confirmed-decisions), which has each
of them in a short form.

60. The migration is tested on a separate site and then run on the current
    site. Two scripts do it: one reads the current lists and saves a file,
    and one reads that file and fills the new lists. The same two scripts
    are used for the test and for the live run. Decision 128 replaces
    the two scripts and the file with a screen in the app.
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
    of people. See [Excel files](#excel-files). Decision 137 says that
    bold text and colors are not needed.
75. Whether list screens use Tabulator is decided before building phase 3,
    the first phase with list screens. Tabulator's accessibility counts in
    its favor. Decision 136 answers it.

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
that this plan had left open. Decisions 114 to 118 came later the same
day, with the layouts of the current forms and the formatting of the
current People columns. Decisions 119 to 125 answer the questions that
came up with them. Decisions 126 to 128 came with the request for the
[implementation plan](implementation-plan.md), and decisions 129 to 137
answer questions that page and this one asked. Decision 138 says where
the app's icons come from. Decision 139 answers the last open question,
and decision 140 says where the libraries are credited. Decisions 141 to
145 came with the choice of Preact for the screens and of a shared
library for calling SharePoint. Decisions 146 to 172 came after pull
request 13 was merged. Decisions 146 to 148 confirm the choices that
came with decisions 141 to 145, and two earlier ones. Decisions 149 to
155 are about versions, the build, and the test tools. Decisions 156 to
164 are about the names that screens use, requests to SharePoint, and
the tries of checkpoint 1.2. Decisions 165 to 169 are about the shell
of phase 1, decision 171 is about the license of the shared library,
and decision 170 is about the files that Git ignores and
the developer's tools. Decision 172 came when checkpoint 1.1 was
merged, and it says which branches phase 1 uses.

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
     teams. The choice is kept in the browser. Decision 124 replaces
     the default team with a current team. See
     [current team and remembered filters](#current-team-and-remembered-filters).
105. Each screen remembers the filters a person used last, and applies
     them again when the person comes back, until they reset them or
     close the browser. This also works with TrackMaster open in several
     windows.
106. People keeps the Primary Team Engagement column, renamed Primary
     Team. It is filled only for people who are on a team, and it decides
     who gets notifications and assignments. It can be a different team
     from the person's current team. See [primary team](#primary-team).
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
114. Every screen that lists people starts with nine columns: Contact
     Name, Contact Type, Job Title, Department, School or Organization,
     Job Rank, Groups, Tags, and Preferred Email. The center's director
     asked for this short set. A person's other fields show when the
     person is opened. See [people list](#people-list).
115. A person has one "Update now" action. It asks the flows to update
     the person's directory details and publications, which are two
     separate actions today. See [update now](#update-now).
116. A site owner can refresh the publications of every person of one
     contact type, such as every Member, from the app. See
     [update now](#update-now).
117. The app's forms start from the sections of the current SharePoint
     forms, and the person menu starts from the actions of the current
     Contact Name column. The administrator supplied both. See
     [forms](#forms) and [the person menu](#the-person-menu).
118. The app is built so that a screen for another process with its own
     steps and status, such as tracking studies, can be added later
     without rebuilding the shared parts. New lists are allowed for it.
     Nothing for it is built in these phases. See
     [adding another process later](#adding-another-process-later).
119. The app asks a flow for work by adding a row to Automation Requests,
     which flow 162 reads. "Update now" asks for what two flows do today.
     Flow 249 fills in a person's details from Microsoft 365, when the
     person has an account, and from MCommunity. Flow 303 fills in their
     publications. See [update now](#update-now).
120. An Automation requests screen shows every request that a flow works
     on, with who asked, when, and its status. It reads the status that
     the flow writes on the row. See
     [automation requests](#automation-requests).
121. The app's own import screens do the three bulk imports that flows
     do today: people, events, and consultations. Automation Requests
     then needs fewer columns, and phase 6 takes out the ones that only
     the import flows used.
122. Every field shows to every team to start with. The managers decide
     later whether a team hides any. A site owner then shows or hides a
     field or a whole section for a team on the Field settings screen,
     with no code change. See [field settings](#field-settings).
123. System Version and System Flow stay on the lists, because the flows
     use them. The app never shows them.
124. Each staff member has a current team, which replaces the default
     team of decision 104. They choose it in the menu under their picture
     at the top right, from the teams they are on. The whole app follows
     it, so a person on two teams can switch between their two roles. See
     [current team and remembered filters](#current-team-and-remembered-filters).
125. The app has no "Alert me". Nobody uses it today, and Microsoft's
     schedule removes SharePoint Alerts in July 2026.
126. The app is built in this order: first the shell of the app and the
     build scripts, then Home and Settings, then People. The
     [implementation plan](implementation-plan.md) has every phase and
     its checkpoints.
127. A List setup screen in Settings creates TrackMaster's lists on a
     site and brings them up to date. It does what `create-lists.js`
     does, with the same list definitions. See
     [list setup and migration](#list-setup-and-migration).
128. A screen in Settings, "Migration from TrackMaster 1.0", copies the
     data from the current lists, which are TrackMaster 1.0, to the new
     lists. It takes the address of the source site, which starts with
     the address of the site the app is open on, and the address of the
     destination site. The lists must be on the destination first. The
     screen is built in phase 2, so that staff try the later screens
     with the center's real data. It replaces the two scripts of
     decision 60.
129. Each phase is built on one branch and ends in one pull request. A
     phase can have more than one commit.
130. `create-lists.js` is removed once List setup works. The script was
     only for trying the lists out.
131. Every list and column is created under its internal name, which
     has no spaces or symbols, such as `FollowUpDate`. It then gets its
     display name, which has the spaces and capital letters a person
     expects, such as "Follow Up Date". The internal names of the
     current columns, such as `Group_x0020_Membership`, are one reason
     for the redesign. List setup keeps this rule for every list and
     column it creates. The [data model](data-model.md#naming-rules) has
     the naming rules.
132. The migration screen can copy the events of the Events calendar to
     the destination site. That is off to start with, because a copy
     inside one site would add every event a second time. The
     destination already has the calendar. See
     [list setup and migration](#list-setup-and-migration).
133. List setup does not add the starting rows on its own. A check box
     on the screen, "Add the starting rows", is off to start with. The
     starting rows are the shared "Inquired" step, the four reminder
     rules, the five field settings for projects, and the two cleanup
     rules. The migration adds them itself, so a site that gets
     migrated data does not need the check box. See
     [list setup and migration](#list-setup-and-migration).
134. On the migration screen, the source site address starts with the
     site the app is open on. The destination site address starts empty
     and has a "Use this site" button.
135. A file with the internal names and types of the current site's
     columns is kept in `tests/`, so that an automated check can compare
     the migration's rules with them. It has no rows and no names of
     people.
136. The app uses Tabulator for a table where it fits, such as a long
     list that people sort and filter. This answers decision 75. A
     table from Tabulator still has to pass the keyboard and screen
     reader checks before a screen uses it. See
     [accessibility](#accessibility).
137. The app's Excel files need no bold text or colors. The app writes
     them with SheetJS alone, the library that Sitenalyzer uses, with
     column widths and filter buttons. See [Excel files](#excel-files).
138. Icons come from [Bootstrap Icons](https://icons.getbootstrap.com/)
     wherever it has one that fits. The SVG code of each icon is written
     into the app's source. The app has no `.svg` files and no icon
     font, so a site owner has no icon files to upload. See
     [icons](#icons).
139. The migration turns each old comment into a Note interaction, with
     the comment's own date, Logged By set to its author, and the
     interaction about the new row. A comment on a person also puts
     that person on the interaction. Comments are turned off on the new
     lists, so all notes are in one list that can be filtered,
     exported, and imported. Mentions in the app (decision 94) mean
     nobody needs comments for @mentions. See
     [list setup and migration](#list-setup-and-migration).
140. Each library, and Bootstrap Icons, gets a credit line in
     `README.md`, in its list of the projects this work is based on, as
     in Sitenalyzer and Agentprise. `THIRD-PARTY-NOTICES.md` has the
     full license texts. The Description section of `README.md` stays
     as it is, because it still has to match the version of TrackMaster
     that the center uses today.
141. The app's screens are built with [Preact](https://preactjs.com/), a
     small open-source library that changes only the parts of a screen
     that differ when its data changes. The app uses the newest release,
     which is 11.3.0 on 2026-12-11, with its hooks. Screens are written
     as plain function calls. The app uses no JSX and no template
     library, so its source needs no tool to turn it into JavaScript.
     This replaces the app's own function for building parts of a page.
     See [Preact](#preact).
142. This repository builds Preact into one plain script file,
     `src/lib/preact.min.js`, from the published package, with a small
     tool that names the exact version. The file and its checksum are
     kept in the repository, so installing TrackMaster still needs no
     build. When a security problem is found in Preact, updating means
     changing the version, running the tool, and building. See
     [Preact](#preact).
143. The app calls SharePoint through a shared library,
     `spdev.js`, Automators Anonymous' SharePoint Dev
     Library. It finds the site, sends requests to SharePoint and
     Microsoft Graph, and handles people, permissions, lists and
     columns, files, and the term store. It starts from the code of
     DataLaVista, Sitenalyzer, and `create-lists.js`, and from the
     SharePoint patterns of Jeremy Gluskin and Shelley Boa. It has no
     TrackMaster code in it, and it is built in this repository for
     now. Its authors are Gabriel Mongefranco, Jeremy Gluskin, and
     Shelley Boa. See the
     [shared SharePoint library](sharepoint-library.md).
144. A new skill,
     [SharePoint development](../skills/sharepoint-development/SKILL.md),
     has the rules for code that calls SharePoint from a page. It has
     the same three authors, and it names no tenant, site, or app.
145. `README.md` credits Jeremy Gluskin and Shelley Boa as contributors.
146. The choices that came with decisions 141 to 145 are confirmed.
     esbuild builds the Preact file, with the tool in `tools/preact/`.
     A screen is a Preact component named `view`, and the app's own
     function `el` is removed. The shared parts are Preact components
     with names that start with a capital letter. Preact and `spdev.js`
     are two more files that the entry point loads before the app
     starts, and the web part keeps one `script` tag.
147. The choices about the shared library are confirmed. Its source is
     in `src/spdev/` in this repository, and it can move once the
     administrator creates a project for it. It is its own file.
     Requests use `credentials: 'same-origin'`. A save needs the row
     version, or a clear request to replace the row, so that no save
     erases another person's change by default. Permissions are tested
     by their documented numbers. Screens call
     `TrackMaster.core.request`, which calls the library. See the
     [shared SharePoint library](sharepoint-library.md#confirmed-choices).
148. Two earlier choices are confirmed. The current team is kept in the
     browser and starts from Primary Team, and a site owner can choose
     any team. `tmAutomationRequests` has the Failed status and the
     Result column.
149. TrackMaster's version is set by hand in one place,
     `src/app/version.txt`. It starts at 2.0-beta1, and only the
     administrator changes it. The library's version is set by hand in
     one place, `src/spdev/version.txt`, which checkpoint 1.2 adds. It
     starts at 0.1.0, and only the administrator changes it. The build
     never changes either number. The build also works out a build
     code: the first 12 characters of a SHA-256 checksum of every file
     the build reads. The page shows the version and the build code.
     Every file that the entry point loads gets the build code in its
     address, so a browser loads the new files after an upgrade. The
     web part's own `script` tag gets none. The build code is never a
     date or a time, because both build scripts must write the same
     files. See [libraries](#libraries-and-the-build-step).
150. At checkpoint 1.1 the build does not write `spdev.js`. The library
     and its build step come at checkpoint 1.2, and the try with
     `?csp=enforce` is repeated there with the library.
151. The automated checks in `tests/` use `@playwright/test` and
     `@axe-core/playwright`, as Sitenalyzer does, in their newest
     releases. The library's own checks in `src/spdev/tests/` use the
     test runner that comes with Node.js, so the library folder needs
     no packages. GitHub Actions run the checks. One workflow,
     `.github/workflows/ci.yml`, runs for pull requests. It runs only
     the checks that the changed files need, so that it stays short. A
     separate workflow, `.github/workflows/release.yml`, builds and
     checks everything when the administrator creates a release. See
     [testing](#testing).
152. Every library is added in its newest release on that day, wherever
     possible. The version numbers in this plan are not final.
     Tabulator is therefore 6.7.1 at checkpoint 1.1, not 6.6.1. No
     published security notice names any Tabulator version, as checked
     on 2026-12-11. SheetJS 0.20.3, Preact 11.3.0, and esbuild 0.28.2
     are the newest releases on 2026-12-11.
153. There is one stand-in for SharePoint. It is in `src/spdev/tests/`
     from checkpoint 1.2, and the app's checks in `tests/` use it too.
     At checkpoint 1.1, `tests/` has a small local server,
     `tests/local-site.js`, that serves `dist/` the way a site does,
     with a Content Security Policy. It has no stand-in for requests
     yet, because checkpoint 1.1 sends no request to SharePoint.
154. `src/app/build-files.txt` has one line for each source file: the
     built file, a space, and the source file, such as
     `trackmaster.js parts/core.js`. A line that starts with `#` is a
     comment. The library gets its own list,
     `src/spdev/build-files.txt`, at checkpoint 1.2. The build puts the
     parts inside one function of the entry point, at a marker line.
     The entry point calls that function after Preact has loaded, and
     from checkpoint 1.2 after the library has loaded too. So a part
     can use `preact` and `TrackMaster` as soon as it runs. Both build
     scripts write LF line endings and UTF-8 with no byte order mark.
     A new file, `.gitattributes`, keeps `src/lib` and `dist` byte for
     byte and the source files with LF line endings. Both scripts take
     an optional output folder. The automated check uses it to compare
     the two builds with each other and with `dist/` without changing
     `dist/`.
155. The comment at the top of `src/app/trackmaster.html.txt` has short
     installing steps, and each checkpoint report lists the files to
     upload. The full how-to page comes at checkpoint 1.5. It is
     [Build and install the app](app/how-to/build-and-install-the-app.md).
156. `TrackMaster.data.recycle` takes the row version:
     `recycle(list, id, version)`. It sends a delete, and SharePoint
     puts the row in the site's recycle bin. `row(list, id)` gives the
     row and its version. `save` gives the new version. A second name,
     `TrackMaster.core.send(options)`, gives the status and the row
     version with the data. `TrackMaster.core.request(options)` gives
     the data only.
     On 2026-12-12 a delete removed rows for good on the test site, as
     Microsoft Learn's page on data deletion says a delete does. So
     `recycle` moves the row to the recycle bin with SharePoint's
     `recycle()` request instead, to keep decision 92. The administrator
     confirmed this on 2026-12-14, with a check of the version first
     (decision 174).
157. In what `TrackMaster.core.me()` gives, the account is the sign-in
     name. The picture is SharePoint's own photo address for the
     person. Site owner uses the three checks of the SharePoint
     development skill, in order.
158. A page cannot sign in again. When the sign-in ends during a long
     job, the job stops with a message that says to sign in again and
     reload the page, and the job is safe to start again. The app waits
     and tries again only for a busy answer and for a request digest
     that ran out.
159. An error's message from the shared library has the status only.
     SharePoint's own text, with accounts removed, is a separate detail
     that a screen can show. It never goes to the browser console.
160. One request has a time limit of 90 seconds, which a caller can
     change.
161. For the tries of checkpoint 1.2, the administrator creates one
     made-up list by hand on the test site, with steps the developer
     gives. The administrator then pastes a short script into the
     browser console. It calls the library that the page loaded, and it
     prints statuses and counts only.
162. `TrackMaster.core.profile` is kept in the browser's own database
     (IndexedDB), for each site and each person, so that the test site
     and the current site do not share choices.
163. The browser's address shows `#tm/` and then the screen's address,
     such as `#tm/person/214`. `TrackMaster.screens.add` takes the
     address alone, such as `settings/list-setup`.
     `TrackMaster.screens.open` takes either form.
164. A screen's entry in the table of screens also has an icon, an
     order, and, for a screen that is not built yet, its phase number.
     A later phase replaces a not-built entry by adding a screen with
     the same address, so it changes no shared file.
165. In phase 1, More and Settings each open a screen that lists its
     entries as links. Each link opens a screen that says it is not
     built yet.
166. Three things from the mockup of direction A are decided. The
     sidebar has no headings between its buttons. The top of the
     sidebar shows the name TrackMaster and the site's own title, read
     from SharePoint, in place of the words "Depression Center". The
     breadcrumb, the line of links that says where a screen is, comes
     in phase 3, with the first screen that is inside another.
167. The button that makes the sidebar narrow is built at checkpoint
     1.3.
168. The two fixed messages get a link that says what to do next.
     "TrackMaster has no screen at this address." and "Only site owners
     can open this screen." are each followed by a "Go to Home" link.
169. For the parts page of checkpoint 1.4, one command starts the local
     server, `node tests/local-site.js`, and the administrator opens
     the parts page in a browser on the developer's computer. The parts
     page is never in `dist/`.
170. `.gitignore` ignores `migration/*.xlsx` and `migration/*.csv`, so
     that the data dictionary workbook cannot be committed by mistake.
     It also ignores the two `node_modules` folders,
     `tools/preact/node_modules/` and `tests/node_modules/`. The
     developer may install the tools the work needs on the developer's
     computer. A development image that keeps those settings with the
     repository is allowed, and is added only if it has been tried.
171. The shared SharePoint library, `spdev.js`, keeps the license of
     the rest of TrackMaster, the GNU General Public License v3.0 or
     later. The administrator considered the Apache License 2.0, which
     would make the library easier for other projects to use, and kept
     the GNU General Public License. The library starts from the
     center's own code in Sitenalyzer, DataLaVista, and
     `create-lists.js`, and that code already has this license. See the
     [shared SharePoint library](sharepoint-library.md#license).
172. Phase 1 has four branches and four pull requests, in place of the
     one branch and one pull request of decision 129. Checkpoint 1.1
     has its own, and so does checkpoint 1.2. Checkpoints 1.3 and 1.4
     share one. Checkpoint 1.5 has its own. Each branch starts from the
     newest `main`, after the administrator merged the pull request
     before it. The administrator can then merge a checkpoint as soon
     as it has been tried.

### Decisions confirmed on 2026-12-14

The administrator answered these after the second try of checkpoint 1.2
on the test site. Decision 173 confirms the choices of checkpoint 1.2.
Decisions 174 to 178 come from what the test site showed. Decisions 179
and 180 are about later phases and two small build checks. Decisions
181 and 182 came from the fourth review of checkpoint 1.2, the same day,
and are about the wording of messages. Decision 183 confirms the choices
of checkpoints 1.3 and 1.4, which were built the same day. Decision 184
came on 2026-12-15, from the first look at the shell on the test site.

173. The choices of checkpoint 1.2 on the
     [shared SharePoint library](sharepoint-library.md#choices-of-checkpoint-12)
     page stay as they were built, apart from decisions 174 to 177.
     The frame file `src/spdev/spdev.js` stays, so that the parts share
     private functions and other apps depend only on the public names.
174. `TrackMaster.data.recycle` reads the row's version first. When it
     differs from the version the person started from, it moves nothing
     and says that someone else changed the row. Otherwise it moves the
     row to the recycle bin with SharePoint's `recycle()` request. On the
     test site a delete removed rows for good, and `recycle()` ignored
     the version it was sent. A save in the moment between the read and
     the move is not caught, and the row can still be restored. This
     keeps decision 92 and replaces the delete of decision 156.
175. The shared library tests Full Control as every permission, with
     Add and Customize Pages allowed to be missing. SharePoint takes that
     one permission away from everyone on a site that does not allow
     custom scripts, site admins too. Both `permissions.has(mask,
     'FullMask')` and the site owner check use this test, so that a test
     written for Full Control says yes for an owner on such a site.
176. The console script of decision 161 prints statuses, counts, and yes
     or no answers only. It no longer prints the two numbers of the
     person's permissions or the pattern of a row version, which the
     second try printed.
177. The signed-in person's picture stays the address of SharePoint's own
     picture page. Checkpoint 2.2 also gets the picture through Microsoft
     Graph. The browser's own console line for a picture that does not
     load is accepted.
178. Two tries of checkpoint 1.2 are dropped. `contextinfo` on a subsite
     is not tried, because subsites are not a common use. What SharePoint
     answers after the sign-in ended is not tried, because signing out of
     Microsoft 365 also ends access to the page.
179. Before each later phase starts, the developer proposes how it is
     split into branches and pull requests, and the administrator
     chooses.
180. The build also refuses a `src/lib/sha256sums.txt` that starts with a
     byte order mark, and `.gitattributes` keeps the line endings of
     `*.ps1` files and of the `.github` folder fixed. Both come with
     checkpoint 1.2.
181. A message that needs help ends with "contact your administrator",
     in the app and in the shared library alike, as in "If this message
     shows again, contact your administrator." Not "the person who looks
     after the app" or "the person who looks after TrackMaster".
182. A message says to contact the administrator only for a problem the
     person cannot fix themself. When a person types the address of a
     site and it is not on this host, the shared library's message says
     what address to use, and nothing is sent.
183. The twelve choices of checkpoints 1.3 and 1.4, listed in the
     [implementation plan](implementation-plan.md#choices-of-checkpoints-13-and-14),
     stay as they were built. The parts page is the app with one more
     screen, so the parts show inside the shell. The version and the
     build code show in one line under every screen. The two fixed
     messages of decision 168 have the headings "Screen not found" and
     "Site owners only" above their sentences. The width of the sidebar
     is a choice kept for each person and site, the site's title is one
     request, the skip control is a button, the keyboard focus moves to
     the screen when a screen opens, an entry of More has a top-level
     address and an entry of Settings is under `settings/`, each screen
     that is not built yet names the phase of the phases table, a
     screen's view gets the address, the parts after its entry's
     address, the person, and its entry, and the words that only a
     screen reader gets stay as built.
184. The button that makes the sidebar narrow says "Collapse sidebar",
     and "Expand sidebar" when the sidebar is narrow, with an arrow icon
     that points the way the sidebar will move. Not "Make the sidebar
     narrow" and "Make the sidebar wide".

### Decisions confirmed on 2026-12-15

The administrator found the first shell plain, looked at several drawings
of the same screens, and decided these. A dark blue band across the top of
every screen was one of the drawings. It was not chosen, because it is the
first thing a person sees on a screen that they open for a list or a record.

185. The app has two themes. A theme decides the shapes. **Calm** is a
     plain page with thin lines, and everyone starts with it.
     **Layered** has a tinted header with an icon, and cards on a
     tinted page. The names say what a person sees.
186. The app has eight color palettes, and each one works with either
     theme: Navy, Sky, Forest, Plum, Slate, Night, High contrast light,
     and High contrast dark. Calm starts with Navy and Layered with Sky,
     until the person chooses a palette. Every palette meets the
     contrast rules of the
     [accessibility skill](../skills/accessibility/SKILL.md), and the
     automated checks measure every pair of colors.
187. The app uses dark colors while the person's computer is in dark
     mode, which many computers turn on at night. Navy, Sky, Forest,
     Plum, and Slate then change to Night, and High contrast light
     changes to High contrast dark. A person can turn this off.
188. Each person chooses their own theme and colors in Profile settings,
     which the menu under their name opens. Profile settings and that
     menu are built now, and later phases add the rest of both. Settings
     stays for site owners only.
189. The app fills the whole browser window when it opens. Everyone can
     choose "Exit full screen". A site owner can choose "Edit this
     page", which brings SharePoint's own bars back and opens the page
     for editing. See [full screen](#full-screen).
190. The [SharePoint development skill](../skills/sharepoint-development/SKILL.md)
     has three kinds of patterns: internal site, internal app, and
     external site. The pages of an internal site, such as its home
     page, keep the dark blue band. An internal app, which people work
     in every day, uses the two themes and the eight palettes, with Calm
     to start with. The skill also has a page on full-screen apps.
191. Decisions 185 to 190 have their own branch and pull request,
     between checkpoints 1.4 and 1.5. Phase 1 then has five of each.
     This changes decision 172.
192. In full screen, SharePoint's Copilot button stays visible above the
     app, and it works. The app makes room for the pane that Copilot's
     chat opens in.

### Decisions confirmed on 2026-12-16

The administrator decided 193 and 194 after trying the look and full screen on
the test site and merging pull request 17. They decided 195 and 196 after
reading the choices of checkpoint 1.5. They decided 197 and 198 before phase
2 started, after reading the developer's proposal for its pull requests and
the open points of checkpoint 2.1. They decided 199 and 200 after running List
setup on the test site.

193. The fifteen choices that the developer made while building the look and
     full screen, listed in the
     [implementation plan](implementation-plan.md#look-and-full-screen), stay
     as they were built.
194. The documentation of the app, which is the new interface, has its own
     folder, [docs/app](app/README.md). The earlier documentation is for the
     interface that the center uses today. When TrackMaster 2.0 is released,
     the pages of the folder move up to `docs/` and replace the pages that are
     out of date by then.
195. The choices that the developer made while writing checkpoint 1.5, listed
     in the [implementation plan](implementation-plan.md#choices-of-checkpoint-15),
     stay as they are. One of them changes decision 33: flow 285 is not
     retired. It keeps the one job that [primary team](#primary-team) gives it.
196. Flow 273, which other flows call to add a comment to a row, adds a system
     note instead. A system note is a new type of interaction that only flows
     add, such as a record of what a flow changed. It can be about any record,
     such as a person, a consultation, or an event. No one can pin it, and the
     cleanup removes it after 2 years. See [system notes](#system-notes).
197. Phase 2 has six branches and six pull requests: one for checkpoint 2.1,
     one for checkpoint 2.2, one for checkpoints 2.3 and 2.4, one for
     checkpoint 2.5, one for checkpoints 2.6 and 2.7, and one for checkpoints
     2.8 and 2.9. Each branch starts from the newest `main`, after the
     administrator merged the pull request before it. The developer still
     builds one checkpoint at a time. When two checkpoints do not work well in
     one pull request, each gets its own. This changes decision 129 for
     phase 2, as decision 179 allows.
198. The sixteen choices of checkpoint 2.1, listed in the
     [implementation plan](implementation-plan.md#choices-of-checkpoint-21),
     are confirmed before the checkpoint is built. Three of them change what
     the plan said. List setup turns comments off on the new lists at
     checkpoint 2.1, not at checkpoint 2.7. The checks of List setup are
     written new, because the checks that `create-lists.js` passed were never
     in the repository. SharePoint allows one list with a name on a site, so a
     new list keeps its internal name as its display name while an old list
     has the name. The test site has none of TrackMaster's lists, so the first
     try of List setup creates all of them.
199. Choices 17 to 25 of checkpoint 2.1, which the developer made while
     building List setup, stay as they were built. They are in the
     [implementation plan](implementation-plan.md#choices-of-checkpoint-21).
200. "Remove empty lists" stays in List setup while the app is tried on the test
     site. It is taken out when phase 3 or phase 4 is built, because after
     go-live several lists are empty on purpose.

### Decisions confirmed on 2026-12-17

201. More has a link to the site's recycle bin. It opens SharePoint's own page
     in a new tab, so TrackMaster stays open. Phase 3 builds a screen for it in
     TrackMaster, which then takes the place of the link. The
     [implementation plan](implementation-plan.md#phase-3-people-and-organizations)
     has it as checkpoint 3.7, before the first checkpoint that adds files to a
     record.
202. The text of the app is 12.5% larger than it was, because it looked a
     little too small. This size is called Medium, and everyone starts with
     it.
203. Each person chooses their own text size in Profile settings, with a
     slider that has three notches on each side of Medium. It changes the
     text only, and not the space or the pictures around it. It follows the
     [accessibility skill](../skills/accessibility/SKILL.md). See
     [text size](#text-size).
204. Site check does not try to read a flow's run from Power Automate. That
     would need a token for a second service and requests to a third host,
     which the security rules of this plan do not allow. Phase 11 looks at
     it again. Until then nothing needs it, because a flow writes its status
     on the request row.
205. Site check has eight rows: TrackMaster's lists and the Record Files
     library, the directory, a token for Microsoft Graph, the permissions on
     it, the site's Microsoft 365 group, the group calendar, the person's
     own calendar, and their picture. A calendar row has counts only. A site
     with no group has no problem. See [site check](#site-check).
206. To test the directory, the site owner types the email address of a
     colleague. SharePoint's own profile service answers. Site check shows
     the details it found, so that the site owner can see whether they are
     right. The app does not keep them, and no report has them.
207. The top bar asks Microsoft Graph for the signed-in person's picture only
     when SharePoint's own picture does not load. This completes decision
     177.
208. The six choices that the developer made for the text size stay as they
     are. The [implementation plan](implementation-plan.md#text-size) lists
     them.
209. The nine choices that the developer made for Site check stay as they
     are. The [implementation plan](implementation-plan.md#choices-of-checkpoint-22)
     lists them.
210. The recycle bin screen of decision 201 is checkpoint 3.7, as the
     implementation plan has it.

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
  its details. A site owner checks this with
  [Site check](#site-check), by typing a colleague's address.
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
  project rule was no outside libraries. Decision 66 changed that rule in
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
- **Starting a flow.** The "Auto-Update Contact Info" action in the
  current Contact Name column starts flow 249 with a button that belongs
  to SharePoint's list view. Microsoft documents that button for column
  formatting only, so the app cannot use it. The current TrackMaster
  already has another way to ask a flow for work: a row in Automation
  Requests, which flow 162 reads. The app uses that. See
  [update now](#update-now).
- **The publications action.** The column formatting that the
  administrator supplied starts one flow, 249. It has no button for
  publications. The administrator confirmed that the publications action
  is flow 303, "TM: Refresh Publications" (decision 119).
- **Alert Me.** The current person menu has "Alert Me", which opens
  SharePoint's alert page for that person. Microsoft's published schedule
  removes SharePoint Alerts in July 2026 and recommends rules or Power
  Automate instead. Nobody uses it, so the app has no "Alert me"
  (decision 125). See [the person menu](#the-person-menu).
- **Microsoft's profile card.** The current Contact Name column shows a
  person's Microsoft 365 profile card when the pointer is on their
  picture. The card is part of SharePoint's list view, and Microsoft
  documents no way for a page to show it. The app shows its own small
  card instead.
- **The state of a flow run.** Power Automate keeps its own record of
  each run. Reading it needs a token for Power Automate, and nobody has
  checked whether a page on the site can get one. Site check does not try
  it (decision 204). The status that the flow writes on the request row
  needs no token, so the app always has that. See
  [automation requests](#automation-requests).
- **Preact.** Preact 11 is published as modules only. It has no file
  that sets a global name, which is what the app's plain scripts need.
  One command with esbuild, a build tool, joins Preact and its hooks
  into one plain script of about 16 KB. A test on 2026-12-11 ran that
  file in a browser under a policy that allows scripts from the page's
  own host only, and it worked. The web part itself is tried at
  checkpoint 1.1. See [Preact](#preact).
- **Calling SharePoint.** Sitenalyzer, DataLaVista, the script that
  created the lists before List setup did (`create-lists.js`), and the
  apps of Jeremy Gluskin and Shelley Boa each have their own code for calling SharePoint, and each one handles a problem the
  others do not. One of those apps found a modern page with no
  `_spPageContextInfo`, the object that the other three read the site
  address from. This plan had one shared function for requests inside
  the app. Decision 143 makes it a library that every project can use.
  See the [shared SharePoint library](sharepoint-library.md).

### Coverage of the request

| Request | Phase | Notes |
|---|---|---|
| One short entry point and `trackmaster.js`, more scripts if needed, styles added by the script | 1 | See [files](#files) |
| Centered on people, and on schools for Peer-to-Peer | 3, 5 | Home opens on a people search |
| Find someone by name, email, job title, department, or organization, and see their history | 2, 3 | Search runs on saved People data, so it answers as you type. The person screen comes in phase 3. |
| Professional, CRM-like, lighter U-M look, easy to use | 0, 1 | Direction A was chosen from three mockups (decision 99) |
| The main sections as buttons that are always visible, with Peer-to-Peer as one of them | 1 | See [navigation](#navigation) |
| Split view or full width, chosen by each person | 3 | See [split view](#split-view) |
| A current team that the whole app follows, chosen under the person's picture, and filters that are remembered | 2, 3 | Decision 124. The current team comes in phase 2 and remembered filters in phase 3. See [current team and remembered filters](#current-team-and-remembered-filters). |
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
| A short set of columns wherever the app lists people | 3 | Nine columns to start with (decision 114). See [people list](#people-list). |
| The buttons and menu of the current Contact Name column | 3 | See [the person menu](#the-person-menu) |
| Update a person's directory details and publications with one action | 3 | "Update now" (decision 115). See [update now](#update-now). |
| Refresh publications for every person of one contact type | 11 | For site owners (decision 116) |
| Forms with the sections of the current forms | 3, 4, 5 | No field of the current forms is missing. See [forms](#forms). |
| Show or hide a field or a section for a team, with no code change | 11 | Every field shows to start with (decision 122). See [field settings](#field-settings). |
| See the requests that flows are working on, and their status | 11 | See [automation requests](#automation-requests) |
| Preview of an event recording on YouTube | 4 | See [forms](#forms) |
| Other processes with their own steps and status | Later | The shared parts are built so that this needs no rebuild (decision 118). See [adding another process later](#adding-another-process-later). |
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
| Saved copy of Teams and People, refreshed at least twice a day | 2 | See [saved data in the browser](#saved-data-in-the-browser) |
| Read the latest version before editing | 1, 3 | And warn when someone else saved first |
| Spreadsheet-style entry | 6 | New rows only, with review (decision 63) |
| Calendar in month, week, and year views with program and team filters | 10 | The Events calendar list |
| Group calendar | 10 | Its events show in the same calendar, read only, with a link to open each one in Outlook (decision 71) |
| Sync the calendar to Outlook | 10 | "Connect to Outlook", for classic Outlook for Windows (decision 109) |
| Notices about pending to-dos, and a way to manage them | 8 | Count in the navigation and a to-dos screen |
| Move the current data into the new lists | 2 | A migration screen in Settings (decision 128). See [list setup and migration](#list-setup-and-migration). |
| Create the lists and bring them up to date from the app | 2 | List setup (decision 127) |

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
| Bottom of the sidebar | Settings, for site owners only. It replaces "Add people". Below it, "Exit full screen" or "Full screen" (decision 189), and "Collapse sidebar" or "Expand sidebar" (decision 184). |
| Top of every screen | The search box, an "Add" button, To-dos with the number that are open, My meetings, and at the right the person's picture, their name, and the name of their current team |
| Menu under the person's picture | Current team, which opens the list of the person's teams, Profile settings, and, for site owners, "Edit this page" (decision 189) |
| "Add" button | A person, an interaction, an event, or people in bulk |
| More | Records: Organizations, Referrals, Publications, Email tracker, Form review, and Groups and communities. Bulk entry: Add people in bulk, Import, and Grid entry. This site: Recycle bin (decision 201). |
| Settings | List setup, Site check, Migration from TrackMaster 1.0, Teams, Field settings, Reminder rules, Cleanup, Research terms and tags, Email address endings, and Automation requests |
| Profile settings | Text size (decision 203), theme, colors, and "Use dark colors when this computer does" (decisions 185 to 188). Phase 2 adds "Clear saved data", and phase 3 adds split view or full width. |

- **Two kinds of settings.** Settings is for site owners.
  Profile settings is each person's own choices. The app hides Settings
  from everyone who is not a site owner, and SharePoint permissions still
  decide what a person can change.
- **The top of the sidebar.** It shows the name TrackMaster and the
  site's own title, which the app reads from SharePoint. The sidebar has
  no headings between its buttons (decision 166).
- **More and Settings in phase 1.** Each one opens a screen that lists
  its entries as links, and each link opens a screen that says it is not
  built yet (decision 165).
- **Collapsing the sidebar.** A button makes the sidebar narrow, with the
  icons only. Each icon keeps its name for screen readers and shows it
  when the pointer or the keyboard focus is on it. The button is built
  at checkpoint 1.3 (decision 167).
- **Icons.** The icons come from Bootstrap Icons (decision 138). See
  [icons](#icons).
- **Reports.** In full width, the Reports button opens a menu that lists
  every report, so a person goes straight to the one they want
  (decision 103).
- **Small screens.** At 320 pixels wide, or at 200% text size, the sidebar
  becomes one Menu button that opens the same list.

#### Text size

Each person chooses one of seven text sizes in Profile settings (decision
203). The sizes here are for a browser with its usual text size.

| Text size | Body text | Compared with the text before decision 202 |
|---|---|---|
| Smallest | 15 pixels | 6% smaller |
| Very small | 16 pixels | The same |
| Small | 17 pixels | 6% larger |
| Medium | 18 pixels | 12.5% larger |
| Large | 20 pixels | 25% larger |
| Very large | 22 pixels | 38% larger |
| Largest | 24 pixels | 50% larger |

- **The steps.** The steps down from Medium are smaller than the steps up.
  With steps of 10%, the smallest labels would be about 10 pixels. Now no
  text is smaller than 12 pixels.
- **Text only.** The text and the icons next to it change. The space, the
  pictures, and the width of the sidebar stay. A box gets taller when its
  text needs the room, so no text is cut off.
- **Without dragging.** The slider works with the arrow keys, Home, and
  End. A button at each end moves it by one notch. The buttons are 44
  pixels wide and high.
- **In words.** The name of the size shows under the slider, and a screen
  reader says it.
- **It stays under the pointer.** When the text above the slider changes
  its size, the app scrolls by the same distance where it can.
- **With the browser's own settings.** The browser's own text size and zoom
  still work, and this choice is added to them.
- **Where the choice is kept.** In the browser, like the theme and the
  colors.

#### Themes and colors

The theme and the palette are two separate choices (decisions 185 and
186). The theme changes the shapes of the header, the cards, the sidebar,
and the filter buttons. The palette changes the colors and nothing else.

| Palette | Colors | While the computer is in dark mode |
|---|---|---|
| Navy | Dark blue and gold. Calm starts with it. | Night |
| Sky | Bright blue and gold. Layered starts with it. | Night |
| Forest | Green and gold | Night |
| Plum | Purple and gold | Night |
| Slate | Gray and gold | Night |
| Night | Light text on dark blue | Stays |
| High contrast light | Black on white, with strong lines | High contrast dark |
| High contrast dark | White and yellow on black | Stays |

- **Contrast.** Text has a contrast of 4.5 to 1 or more on every
  background it can be on, and 7 to 1 or more in the two high contrast
  palettes. The edge of a box or a button and the line around the
  control with the keyboard focus have 3 to 1 or more.
- **Where the choice is kept.** In the browser, for each person and each
  site, like the width of the sidebar (decision 162). It is not saved to
  SharePoint, so another computer starts with Calm and Navy. When the
  browser refuses to store data, the app uses the choice until the page
  closes, and says so.
- **Colors that a computer sets.** When a person turns on a contrast
  theme in Windows, the browser uses that theme's colors in place of the
  palette's.

#### Full screen

The app covers the window from the start, with SharePoint's bars behind it
(decision 189).

- **Leaving it.** "Exit full screen" at the bottom of the sidebar puts the
  app back in its place on the page, and a long screen stays where the
  person was reading. The choice lasts until the person closes the
  browser tab. "Full screen" covers the window again.
- **Editing the page.** "Edit this page", in the menu under a site
  owner's name, turns full screen off and selects SharePoint's own Edit
  button. When the app cannot find that button, it says where it is.
  SharePoint still decides who can edit the page.
- **The page behind the app.** The keyboard and screen readers cannot
  reach what the app covers, so the focus never goes to a place that
  nobody can see. SharePoint's own panels and notices and its Copilot
  button show above the app and still work. When SharePoint opens a pane
  next to the page, such as Copilot's chat, the app gets narrower. In a
  window with no room for both, SharePoint's page shows until the pane
  closes (decision 192).
- **A page that stays uncovered.** The app never covers a page that is
  open for editing. It also covers nothing until it has started, so a
  person who sees an error message can still use the SharePoint page.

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
[settings](#current-team-and-remembered-filters).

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
them into one script, and the migration into a second one, and puts
everything the site needs into a `dist` folder.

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
Every file that the entry point loads gets the build code in its
address, and the web part's own tag gets none (decision 149).

| Source file in this repository | Purpose |
|---|---|
| `src/app/trackmaster.html.txt` | One `div` and one `script` tag that points to `../SiteAssets/scripts/trackmaster.js`. Pasted into the web part. A comment at its top has short installing steps (decision 155). |
| `src/app/version.txt` | TrackMaster's version, which starts at 2.0-beta1. Only the administrator changes it (decision 149). |
| `src/app/build-files.txt` | One line for each source file: the built file, a space, and the source file (decision 154) |
| `src/app/trackmaster.js` | The entry point. Adds the style sheets, loads Preact and, from checkpoint 1.2, the shared SharePoint library, and then starts the app. Loads each other library when a screen first needs it, and says which file is missing when one does not load. The build puts the files below inside one function of it. The entry point calls that function after Preact has loaded, and from checkpoint 1.2 after the library has loaded too (decision 154). |
| `src/app/parts/core.js` | The app's site, its requests, and the signed-in person, each through the shared SharePoint library. A person's choices kept in the browser, dates, and safe text. |
| `src/app/parts/screens.js` | The table of screens, the address of each screen, and the browser's Back button |
| `src/app/parts/data.js` | Reading and saving rows, field settings, saved views, and the saved data in the browser |
| `src/app/parts/lists.js` | The table of lists: every list, its columns, and its starting rows |
| `src/app/parts/setup.js` | The work of List setup, with no screen. The migration uses it too. |
| `src/app/parts/site-check.js` | The work of Site check, with no screen |
| `src/app/parts/setup-screens.js` | The List setup and Site check screens, and the message on Home for a site that is missing lists |
| `src/app/parts/look.js` | The themes, the color palettes, and the text sizes, the choices each person made, and the change to dark colors with the computer (decisions 185 to 188 and 203) |
| `src/app/parts/full-screen.js` | Full screen, SharePoint's bars, and its Edit button (decision 189) |
| `src/app/parts/ui.js` | Shared parts, as Preact components: the header of a screen, the sidebar, the side panel, the split view, tables, filters, forms, the person picker, dialogs, messages, and charts |
| `src/app/parts/icons.js` | The table of icons: the SVG code of each Bootstrap Icons icon the app uses, under the icon's name |
| `src/app/parts/home.js` | Home, the search box, the current team, and what phase 2 adds to Profile settings |
| `src/app/parts/people.js` | People, the person screen, adding a person, and organizations |
| `src/app/parts/activity.js` | Consultations, interactions, events, the email tracker, and form review |
| `src/app/parts/programs.js` | Program tracking, Peer-to-Peer, and program setup |
| `src/app/parts/import.js` | Pasted rows and files, adding people in bulk, imports, Zoom reports, grid entry, and reading dropped emails, calendar items, documents, and chats |
| `src/app/parts/todos.js` | To-dos and reminder rules |
| `src/app/parts/reports.js` | Reports |
| `src/app/parts/calendar.js` | The calendar, with events from the Events list and the group calendar |
| `src/app/parts/files.js` | The Files screen for the site's document libraries |
| `src/app/parts/admin.js` | Other lists, groups, teams, tags, field settings, merging people, and cleanup rules |
| `src/app/migration/` | The migration from TrackMaster 1.0. The build writes it to its own file, which the app loads only when a site owner opens the migration screen. |
| `src/app/trackmaster.css` | All of the app's own styles |
| `src/lib/` | The library files, with `preact.min.js` among them, their license texts, the license text of Bootstrap Icons, and `sha256sums.txt` |
| `src/spdev/` | The shared SharePoint library, from checkpoint 1.2: its parts, its own README, its version in `version.txt` (decision 149), its checks, and the one stand-in for SharePoint, which the app's checks use too (decision 153). The build writes it to its own file. See the [shared SharePoint library](sharepoint-library.md). |
| `tools/preact/` | The tool that builds `src/lib/preact.min.js` from the published Preact package. It is used only when Preact changes. See [Preact](#preact). |

| File the build writes | Place on the site |
|---|---|
| `dist/SitePages/trackmaster.html.txt` | Pasted into the web part |
| `dist/SiteAssets/scripts/trackmaster.js` | Site Assets, `scripts` folder. All of the app's own code except the migration. |
| `dist/SiteAssets/scripts/trackmaster-migration.js` | Same folder. The migration. |
| `dist/SiteAssets/scripts/spdev.js` | Same folder. The shared SharePoint library. The build writes it from checkpoint 1.2 (decision 150). |
| `dist/SiteAssets/scripts/` library files | Same folder. One file for each library. |
| `dist/SiteAssets/styles/trackmaster.css` | Site Assets, `styles` folder |
| `dist/SiteAssets/styles/` library style sheet | Same folder |

The person who installs TrackMaster uploads the `dist` folder and does not
need to run the build. The `dist` folder is kept in the repository for
that reason.

#### Libraries and the build step

| Library | Version in other center projects | License | Used for |
|---|---|---|---|
| Preact, with its hooks | Not in another center project. 11.3.0 is the newest release on 2026-12-11. | MIT | Drawing every screen (decision 141) |
| SheetJS Community Edition | 0.20.3, which is also the newest release on 2026-12-11 | Apache 2.0 | Reading and writing Excel and CSV files |
| Tabulator | 6.6.1. The app uses 6.7.1, the newest release on 2026-12-11 (decision 152). | MIT | Grid entry, the review step of an import, and other tables where it fits (decision 136) |
| Apache ECharts | 6.0.0. Phase 9 adds the newest release on that day (decision 152). | Apache 2.0 | Charts in the reports |

- **Versions of the libraries.** Every library is added in its newest
  release on that day, wherever possible. The version numbers in this
  plan are not final (decision 152).
- **Build.** Two scripts do the same work and must write identical files:
  `build.ps1` for Windows and `build.sh` for other systems. They need
  nothing installed. They check each library file against its checksum
  and join the app's source files into `trackmaster.js`, in the order
  of `src/app/build-files.txt`. From checkpoint 1.2 they also join the
  parts of the shared SharePoint library into `spdev.js`
  (decision 150). Both write LF line endings and UTF-8 with no byte
  order mark. Both take an optional output folder, so that a check can
  compare two builds without changing `dist` (decision 154).
  Sitenalyzer's build is the model.
- **Versions and the build code.** TrackMaster's version is in
  `src/app/version.txt`, and the library's version is in
  `src/spdev/version.txt`. Only the administrator changes them, and
  the build never does. The build works out a build code, which is the
  first 12 characters of a SHA-256 checksum of every file the build
  reads. The page shows the version and the build code. Every file that
  the entry point loads gets the build code in its address, so a
  browser loads the new files after an upgrade. The build code is never
  a date or a time, because both build scripts must write the same
  files (decision 149).
- **Libraries stay separate files.** SheetJS, Tabulator, and Apache
  ECharts are about 2.5 MB together. The app loads each one the first
  time a screen needs it, so opening the app to look someone up does not
  wait for the chart library. Preact is about 16 KB and every screen
  needs it, so the entry point loads it before the app starts, together
  with the shared SharePoint library. Each file also keeps its own
  license text next to it.
- **No outside addresses.** Every library file is uploaded to Site Assets.
  The app never loads code from another site.
- **Where each library comes from.** Phase 1 copies SheetJS from the
  center projects that already use it. It adds Tabulator in its newest
  release, 6.7.1, which is newer than the copy in those projects
  (decision 152). Phase 9 adds Apache ECharts with the first chart.
  Each version is checked for published security problems before it is
  added, and listed in a new `THIRD-PARTY-NOTICES.md`. SheetJS comes
  from the SheetJS site, because the copy on npm is an old version.
  Preact comes from its published package on npm, through the tool
  under [Preact](#preact).
- **Credits.** The change that adds a library also adds its credit line
  to `README.md`, with its name and link, what it does, what TrackMaster
  uses it for, the version that is included, and its license
  (decision 140). Sitenalyzer's README is the model.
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

#### Preact

The app draws its screens with Preact (decision 141). A screen is a
function that takes the screen's data and gives back a description of
what to show. When the data changes, Preact changes only the parts of
the page that differ. The app's own code does not build, change, or
remove parts of the page.

- **Reasons.** Most screens change while a person works: a list is
  filtered, a form shows and hides fields, a count in the top bar goes
  up. Written by hand, each change needs code that finds the right part
  of the page and updates it. A mistake there shows old data or moves
  the keyboard focus. Preact does that work. It is about 16 KB, and it
  has the MIT license.
- **Written as function calls.** A screen calls Preact's function `h`
  to describe one element, such as
  `h('button', { onClick: save }, 'Save')`. The app does not use JSX,
  a way of writing markup inside JavaScript, so no tool has to turn the
  source into JavaScript. The two build scripts still need nothing
  installed.
- **Values are text.** Preact puts a value into the page as text. The
  app never uses `dangerouslySetInnerHTML`, Preact's way to put markup
  into the page, and an automated check fails when the source has it.
- **Values are turned into text first.** Every value from SharePoint,
  a file, or a person is turned into text before it is passed to `h`. A
  value that is an object could otherwise be read as an element.
  Preact's security notice GHSA-36hm-qxxp-pg3m, for versions 10.26.5 to
  10.28.1, was about that. Version 11 is not in the notice.
- **Event handlers.** A handler is a function that Preact attaches to
  the element. No handler is written as text in the markup, so the
  page's Content Security Policy allows it.
- **Keyboard focus.** Preact keeps the elements that did not change. The
  keyboard focus, and what a person has typed, stay where they are when
  a screen is drawn again.
- **Tabulator and Apache ECharts.** A grid or a chart gets an empty
  element from its screen. Preact leaves alone what the library draws
  inside it.
- **One plain file.** `src/lib/preact.min.js` adds two names to the
  page, `preact` and `preactHooks`. The entry point loads it before the
  app's own code runs.

The file is built by a small tool, so that an update is quick
(decision 142):

- **The tool.** `tools/preact/` has `package.json` and
  `package-lock.json` with the exact versions of `preact` and of
  esbuild, a short entry file, and `build-preact.js`. The tool writes
  `src/lib/preact.min.js` with a first line that names Preact, its
  version, and its license. It copies Preact's license text to
  `src/lib/preact.license.txt` and updates `sha256sums.txt`. Run with
  its check option, it builds again and fails when the file in the
  repository differs.
- **Node.js only for this.** The tool needs Node.js and npm on the
  developer's computer, when Preact changes and for that check.
  `build.ps1` and `build.sh` still install nothing. They copy the file
  and check its checksum, as for the other libraries.
- **Watching for notices.** With Dependabot alerts turned on for the
  repository, GitHub reads `tools/preact/package-lock.json` and reports
  a published security problem in Preact or esbuild. The administrator
  turns that on in the repository's settings.

The steps for updating Preact are on the page
[Build and install the app](app/how-to/build-and-install-the-app.md#update-preact).

Tested on 2026-12-11, on the developer's computer:

- `npm audit` reported no known problem in Preact 11.3.0 or in esbuild
  0.28.2.
- The built file is 15,858 bytes. It has no `eval`, it does not register
  with the page's module loader, and two builds gave the same bytes.
- In Chromium, under a policy that allows scripts and styles from the
  page's own host only, a test page drew a form with hooks, handled
  clicks and typing, and showed `<img src=x onerror=alert(1)>` as that
  text.

Tried on 2026-12-11, on a test SharePoint site, in Edge:

- The administrator uploaded `dist/` and pasted the web part's markup
  into a page. The web part loaded the entry point, and the entry point
  loaded the style sheet and the Preact file. The page showed the name
  TrackMaster, the version 2.0-beta1, and the build code.
- The page had another name than `trackmaster`. The app does not depend
  on the name of the page, because the web part's markup names the
  script by its place next to the page.
- The same page showed the same with `?csp=enforce` at the end of its
  address.

Not tried yet on SharePoint: the page after it is edited and saved
again. Checkpoint 1.2 tries `?csp=enforce` again with the shared
SharePoint library (decision 150). Other browsers and a screen reader
are also still to do, and the accessibility checks of each checkpoint
cover them.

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
The administrator decided that the app's Excel files do not need them
(decision 137), so the app adds no library for them.

The app's own code keeps the project's rules for browser scripts: plain
JavaScript, no template literals, no inline event handlers, no `eval`,
and no tenant or site name in the code. It keeps its names inside one
`TrackMaster` object, so the app adds one name to the page besides the
libraries' own names. Preact adds `preact` and `preactHooks`, and the
shared SharePoint library adds `SPDev`. The
[project preferences](../skills/project-preferences/SKILL.md#project-constraints)
have the full list of rules.

#### Icons

The app uses an icon from
[Bootstrap Icons](https://icons.getbootstrap.com/) wherever it has one
that fits (decision 138). Bootstrap Icons is an open-source set of
icons with the MIT license.

- **SVG code in the source.** The SVG code of each icon is copied into
  one file, `src/app/parts/icons.js`, under the icon's own name, such
  as `person-plus`. The app has no `.svg` files, no icon font, and no
  style sheet from Bootstrap Icons. A site owner has no icon files to
  upload, and an icon is copied to another project by copying its
  line.
- **One table.** Each icon is in the table once. Every screen draws an
  icon by its name through one shared part.
- **Color.** An icon is drawn in the color of the text next to it.
- **Screen readers.** An icon next to its label is hidden from screen
  readers, because the label says the same thing. A button that shows
  only an icon has its name as text for screen readers, and shows it
  when the pointer or the keyboard focus is on it.
- **Never the only sign.** No screen uses an icon or its color as the
  only sign of a meaning.
- **A missing icon.** When Bootstrap Icons has no icon for a meaning,
  the app's own drawing goes in the same table, with a comment that
  says so.
- **Credit.** `README.md` credits Bootstrap Icons, as Agentprise does
  (decision 140). `THIRD-PARTY-NOTICES.md` names the version the icons
  were copied from and its license. The license text is in `src/lib/`.

#### Screens and addresses

Each screen has its own address, such as `#tm/person/214`, so a person can
bookmark a screen, send it to a colleague, and use the browser's Back
button. The browser's address shows `#tm/` and then the screen's
address, which here is `person/214` (decision 163). A to-do's link
opens the record it is about.

#### Forms

The app builds each form from the list's own columns and the rows in
`tmFieldSettings`, as the redesign overview requires. A column that the
administrator adds later appears on the form without a code change.

Each form starts from the sections of the current SharePoint form
(decision 117). The administrator supplied the layouts of five forms on
2026-12-11: People, Consultations, Event Summary, Program Cycle Summary,
and Program Participant Tracking. A check that day compared their 222
fields with the new lists. No field is missing.

| What happens to a field | Fields | Examples |
|---|---|---|
| It is a column on the new list | 126 | Job Title, Consultation Date, Event Recording |
| It becomes rows in another list | 67 | Email addresses, groups, research terms, tags, event participants, steps, budget lines |
| The app calculates it each time | 18 | A cycle's applicants and acceptance rate, an application's balances |
| The data model leaves it out on purpose | 11 | Home Phone, Fax Number, Mailing Address, Primary PI, Primary Lab, Is Primary Investigator, Is Study Team Member, and four hidden columns |

The [data model](data-model.md) gives the reason for each field that is
left out.

How the app decides what a form shows:

1. The app has a starting layout for each list: the sections in order,
   and the columns in each section. The table below has the five
   starting layouts.
2. A row in `tmFieldSettings` changes one column: its section, its
   place, its label, or whether it shows. So a site owner can rearrange
   a form on the [Field settings](#field-settings) screen, without a
   code change.
3. A column that is in no layout and has no row shows in the last
   section, Other.

| Form | Section | What is in it |
|---|---|---|
| Person | Required information | Full Name, UniqName, Contact Type |
| | Name | Honorific, First Name, Last Name, Credentials |
| | Contact information | The person's email addresses, with the preferred one marked. Teams Account, Business Phone, Mobile Phone, City, State/Province, Country/Region, Assistant. |
| | Department | Organization, U-M School, Appointing Department, Department, Job Title, Job Rank |
| | Websites | Website, Depression Center Profile, External Profile, Michigan Experts, ORCID iD, Scopus Author ID, LinkedIn, Bluesky, X (Twitter), GitHub, Facebook |
| | Membership details | The person's groups, Center Membership Join Date, Referral Source. Read only: Center Member. |
| | Service details | Read only: Has Received Services, Last Service Date, Has Attended Events, Last Event Attendance Date |
| | Research terms and tags | Research Areas, Research Methodologies and Applications, Population Focus, Tags, Internal Speaker, External Speaker, Earned Media |
| | Staff | Manager, Primary Team, Notification Preference. Only for a person who is on a team. |
| | Other | Notes, Biography, Profile Picture, MCommunity Role, Do Not Contact, Active, Locked Fields |
| Consultation | Required information | Consultation Type, Consultation Date, Project PI or Main Contact, Attendees |
| | Details | Status, Assignee, Follow Up Deadline, Project or Application, Notes, Notebook Link |
| | Grant and publication information | Submission Date, Resubmission Date, Publications, Funding, Grant Features, Amount Requested, Amount Awarded, Term of Funding (Months), Grant Start Date |
| | Research terms and tags | The three sets of research terms, and Tags |
| | Other | Title (Optional), Related Email Outreach, Referral Source. Read only: Team, Program, Active, Calendar Year, Fiscal Year. |
| Event | Event basics | Event Title, Event Date, Overall Rating |
| | Registrations and attendance | Calculate Totals Automatically, # Registrants, # Attendees, and the lists of registrants and attendees |
| | Event details | Event Description, Program, the speakers and vendors, Event Location, Event Webpage, Shared Folder, Event Recording, Center Expenses, Total Cost, Notes |
| | Research terms and tags | The three sets of research terms, and Tags. Read only: Fiscal Year, Calendar Year, Event Year-Month. |
| Program cycle | Required information | Program, Cycle, Status |
| | Details | Application Link, Notes. Calculated by the app: applicants, recipients, total award amount, average award amount, acceptance rate. |
| | Workflow | Pre-Launch Date, Application Opening Date, Application Closing Date, Final Decision Date, Award or Presentation Date, Feedback Survey Date |
| | Research terms and tags | The three sets of research terms, and Tags |
| | Other | Related Email Outreach. Read only: Title, Cycle Start Date, Cycle End Date. |
| Program application | Required information | Program, Program Cycle, Applicant or Organization, Status. Project Name for a project. |
| | Details | Primary Contact, Assignee, Sponsor Organization, the contacts by role, Publications, External Grants, Notes |
| | Workflow | The steps, Application Date, Next Follow Up Date, Closed Date |
| | Research terms and tags | The three sets of research terms, and Tags |
| | Budget tracking | The budget lines, with no limit on their number. Calculated by the app: total awarded, total spent, the balance, and the balance in each category. |
| | Other | Referred By, Related Email Outreach. Read only: Title. |

- **Section names.** The sections keep their current names. The one
  change is "Research terms and tags", which the current forms call
  "Taxonomy, Tags and Search Terms" and, on an event, "Topics".
- **What changed from the current forms.** The person form has a new
  section, Staff. The email columns become the list of the person's
  addresses. The Milestones table becomes the steps. The nine groups of
  budget columns, L1 to L9, become the budget lines.
- **Read only.** A column that a flow or the app fills in shows on the
  form and cannot be typed into. On the person form these are Center
  Member and the four Service details columns, which the group and
  activity flows set. The administrator can change that for any column
  in Field settings.
- **Never shown.** System Version and System Flow stay on the lists,
  because the flows use them, and the app never shows them (decision
  123): not on a form, not as a column or a filter of a list screen,
  and not in a download. The same goes for Display Name, Contact Name,
  Legacy Status, Match Key, and LegacyKey, which the flows and the app
  fill in.
- **Headings.** A consultation with no title shows its consultation type
  and date as its heading, as the current form shows the type.
- **Event recording.** On the event screen, a recording on YouTube shows
  its preview picture. Choosing the picture plays the video on the
  screen, as the current Event Recording column does. A recording at any
  other address is a link that opens in a new tab. The list of events
  shows a link only, so opening the list sends nothing to YouTube.
- **Fields by team.** Every team sees every field to start with, as on
  the current forms (decision 122). The managers decide later whether a
  team hides any. A site owner then does that on the
  [Field settings](#field-settings) screen, with no code change.
- **Which team decides.** A record that has a team uses that team, such
  as a consultation, whose type belongs to a team. A person and an
  organization have no team of their own, so the
  [current team](#current-team-and-remembered-filters) of the person who
  is looking decides (decision 124).

#### Adding another process later

A process here means a kind of record that goes through steps in order,
with a status that follows from the steps. Peer-to-Peer is one. Each
school year is a record, the program's steps are its checklist, and
completing a step can set the status. The center may want the same for
other work later, such as tracking studies (decision 118). None of that
is built in these phases. The rules below keep it possible without
rebuilding the shared parts of the app.

There are two ways to add a process:

| Way | When it fits | What it needs |
|---|---|---|
| A new program type | The record is about a person or an organization, and the seven statuses of an application fit | No new list. One more Program Type option, the program's steps in Program Steps, rows in Field settings for its labels and columns, and one entry in the app's table of program types. Projects were added to the data model this way. |
| Its own lists | The record is about something else, such as a study, or it needs statuses of its own | New lists in `src/app/parts/lists.js`, and one new source file with its screens. The shared parts do the rest. |

The shared parts follow these rules, so that both ways stay open:

1. **One table of lists.** `data.js` describes each list once: its
   internal name, its columns, the word for one row, and the screen that
   opens a row. Forms, list screens, filters, saved views, imports, and
   downloads work for every list in that table.
2. **One table of screens.** Each source file adds its own screens to
   it: the address, the title, the icon, where its button goes and in
   which order, and who sees it (decision 164). The app builds the
   sidebar, the More menu, and the addresses from that table. A new
   process adds entries and changes no shared file.
3. **A record is named by its list and item ID.** To-dos, tags, research
   terms, files, and interactions already name a record this way. They
   work for a record in a new list as soon as the list is in the table.
   Field settings, reminder rules, and cleanup rules take the list from
   a choice column, and `src/app/parts/lists.js` adds the new list's name
   to those choices.
4. **The steps are a shared part.** The checklist has an order, optional
   steps, due and completed dates, a number, an amount spent, and a
   status that a step can set. Program tracking tells it which two lists
   hold the checklist and the step rows. Another process can give it two
   other lists.
5. **What differs between program types is in one table.** The word for
   a row, the labels of the statuses, whether rows are about people or
   organizations, and whether the type has its own button in the
   sidebar. No screen checks for a program type by name. Peer-to-Peer is
   the first entry in that table.
6. **A status is read from its column.** The app reads the choices of a
   Status column from the list. A process with its own lists has its own
   choices.

Phase 5 checks this on the test site with a made-up program type that
has its own steps, labels, and sidebar button. See [phases](#phases).

#### Saved data in the browser

The app keeps a copy of some lists in the browser's own storage on each
person's computer, so search and person pickers answer at once.

- **Contents.** People, with only the columns that search and pickers use:
  name, uniqname, email addresses, job title, job rank, department,
  appointing department, organization, school, contact type, center
  member, Do not contact, and active. These cover seven of the nine
  starting columns of the [people list](#people-list). Also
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
- **Settings and filters.** The same storage holds each person's current
  team, their choice of split view or full width, and the filters they
  used last. These hold no information about other people. See
  [current team and remembered filters](#current-team-and-remembered-filters).

#### Security

- The app shows every value from SharePoint as text, never as markup.
  Preact puts values into the page as text, and the app never uses
  Preact's way to put markup into the page. See [Preact](#preact).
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
- The app sends requests only to sites on the page's own host and to
  Microsoft Graph. The sites are the site it runs on and, for the
  migration, the two sites the site owner names. The app asks Microsoft
  Graph only for the group calendar, the signed-in person's own calendar,
  and the signed-in person's picture when SharePoint's does not load. It
  only reads them. The token goes to Microsoft Graph and nowhere else, and
  the app never keeps it in the browser's storage. The one exception is an
  event recording on YouTube, on the event screen only. Every request
  to SharePoint goes through the shared SharePoint library, which
  refuses an address on another host.
- An event recording gets a preview only when its address is on
  `youtube.com`, `youtu.be`, or `youtube-nocookie.com`. The app reads
  the video's ID out of the address, checks that it has only letters,
  digits, hyphens, and underscores, and builds the address of the
  picture and of the player from that ID. It never puts the saved
  address into the page as a frame. The player runs in a frame from
  `youtube-nocookie.com`. The frame is limited so that it can play the
  video and cannot open other pages or change the TrackMaster page.
- "Update now" and "Refresh publications" add a row to a list. The app
  never calls a flow, so no address or key of a flow is in the app's
  code. The flow checks that a site owner created a request for a whole
  contact type. See [update now](#update-now).
- The browser console gets list names, row numbers, and the status of
  an error. It never gets names, email addresses, or notes, and it
  never gets SharePoint's own text of an error (decision 159).
- Hiding a field for a team tidies a form. It does not keep a value from
  anyone, because SharePoint permissions are for a whole list. A form
  with hidden fields has a "Show all fields" link. The current team
  also changes no permission.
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
  any screen uses it. A screen uses Tabulator only for a table that
  passes that check, and the app's own table otherwise (decision 136).
- Every screen works at 320 pixels wide and at 200% text size.
- Each checkpoint that adds or changes a screen ends with the same
  checks: an automated scan, a pass with the keyboard only, and a pass
  at 320 pixels and at 200%. Each phase ends with a screen reader pass
  on the screens that phase added. The last commit of a checkpoint says
  which checks ran and what a person still has to check by hand.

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

#### People list

The People list, the members of a group, and a mailing list start with
the same nine columns (decision 114). The center's director asked for
this short set. Every other field shows when the person is opened.

| Column | What it shows | Comes from |
|---|---|---|
| Contact Name | The picture, the name, and the buttons of [the person menu](#the-person-menu) | `Title`, `ProfilePictureURL`, `TeamsAccount` |
| Contact Type | The type's name in a colored label | `ContactType` |
| Job Title | | `JobTitle` |
| Department | The appointing department when the person has one, and otherwise the department | `AppointingDepartment`, `Department` |
| School or Organization | The U-M school when the person has one, and otherwise the organization | `UmSchool`, `Organization` |
| Job Rank | | `JobRank` |
| Groups | The groups the person is in today | `tmGroupMemberships` |
| Tags | | `tmTagLinks` |
| Preferred Email | The address, as a link that starts an email | `PreferredEmail` |

- **One column for two fields.** The current list has School Affiliation
  and Company. The new lists have U-M School and Organization. In the
  School or Organization column, a U-M person shows their school, such
  as Medical School, and everyone else shows their organization, such as
  a school district. The Department column works the same way, as the
  current Contact Name column already does when the pointer is on a
  picture.
- **Other columns.** A Columns button adds and removes columns, and a
  [saved view](#saved-views) keeps the choice. "Reset columns" brings
  back the nine.
- **Narrow windows.** When the window is too narrow for nine columns,
  the list leaves columns out in this order: Tags, Groups, Job Rank,
  School or Organization, Department, Preferred Email, Job Title. At 320
  pixels wide, each person is a block with the name, the contact type,
  and the job title. The narrow list of the [split view](#split-view)
  shows the same three.
- **Groups and Tags.** These are rows in other lists. The app reads them
  for the people on the screen, with one request to each list for each
  page of people. The list cannot be sorted by these two columns.
  Filters on a group or a tag work as they do for
  [mailing lists](#mailing-lists).
- **Lists of people inside a record.** The participants of an event, the
  contacts of an organization, and similar lists show Contact Name and
  Contact Type with that list's own columns, such as Role, Registered,
  and Attended.
- **Organizations.** The Organizations list starts with Name,
  Organization Type, Parent Organization, City, State/Province, and
  Tags.
- **Contact type colors.** The current Contact Type column gives each of
  the 14 types a color. The app keeps them: Member with its icon, the
  four U-M types in one color, and Other with its warning icon. Other is
  the type a new person starts with. The label always has the type's
  name as text, so color is never the only sign, and each color meets
  the contrast rule under [accessibility](#accessibility).
- **Inactive people.** An inactive person's name is gray and has the
  word "Inactive" next to it. The current column crosses the name out,
  which a screen reader does not announce.
- **Pictures.** The saved picture, then the picture of the Teams
  account, then the person's initials, by the rules in the
  [data model](data-model.md#pictures-and-teams-chat).

#### The person menu

The current Contact Name column has buttons and a menu on every row. The
app has them on every row of a list of people and at the top of the
person screen (decision 117).

| Today | In the app |
|---|---|
| Mail button | "Email". Starts an email to the Preferred Email. Grayed out, with the reason, when the person has no address. |
| Teams button | "Chat in Teams". Grayed out when the person has no Teams account. |
| Search button, which looks for the person's name in every list | Not needed. The person screen shows the person's consultations, events, emails, applications, and interactions in one place. |
| Open | Choosing the row opens the person |
| Edit | "Edit" |
| Consultations, Email Tracker, and Events | The same three. Each one opens the person screen on that part of the person's history. The menu shows the dates of the last consultation and the last event, as today. |
| Speaker's History, for speakers only | "Speaker history". Opens the person's events where their role is Speaker. |
| Auto-Update Contact Info, which starts a flow | "Update now" (decision 115). See [update now](#update-now). |
| Alert Me | Not kept (decision 125). Nobody uses it, and Microsoft's schedule removes SharePoint Alerts in July 2026. |
| Version History | "Version history". Opens the side panel with who changed the person and when. |
| Inactivate (Archive) | "Make inactive". The app asks first. Today one click changes the person. An inactive person has "Make active" instead. |
| Microsoft 365 profile card, when the pointer is on the picture | The app's own small card with the name, the job rank or job title, and the department |

- **Opening the menu.** A "More" button opens the menu, with the mouse,
  the keyboard, or a touch. Today the menu opens when the pointer is on
  it, which does not work with a keyboard or a touch screen.
- **Other records.** Edit and Version history are in the same menu on
  every other main record. Make inactive is there for a record whose
  list has an Active box.

#### Update now

Today a person's row has "Auto-Update Contact Info". It starts flow 249,
"TM: Update Contact Info Now", which fills in the person's details from
Microsoft 365, when the person has an account, and from MCommunity. Flow
303, "TM: Refresh Publications", is a second action, which fills in the
person's publications from Michigan Experts. The app has one action for
both, "Update now" (decision 115).

The app cannot start a flow itself. See
[findings](#findings-that-change-the-request). It adds one row to
`tmAutomationRequests`, the list that the current TrackMaster already
uses to ask a flow for work (decision 119). Flow 162 reads each new row.

1. A person chooses "Update now" on a person. The app adds a request row
   with that person and the type "Update one person".
2. Within a few minutes, the flow does for that person what flows 249
   and 303 do today: the details from Microsoft 365 and MCommunity
   first, then the publications.
   It leaves alone every field that is checked in the person's Locked
   Fields.
3. The flow sets the request's status to Running when it starts, and to
   Finished or Failed when it stops. It writes what happened in Result,
   such as "No Michigan Experts profile found."
4. Until then, the person screen says when the update was asked for,
   such as "Update requested at 2:14 PM". It checks the request again
   while the screen is open, and reads the person again when the request
   is finished.
5. When a request for the same person is still waiting, the app says so
   and adds no second one.
6. When the status is Failed, the person screen shows the text in
   Result.
7. When a request is not finished after 30 minutes, the app says "This
   update has not finished. Ask the TrackMaster administrator to check
   the flow."

**Publications for a contact type (decision 116).** The Publications
screen has a "Refresh publications" button, for site owners only. The
site owner picks a contact type, such as Member. The app says how many
active people have that type and asks first, such as "Refresh
publications for 312 members?" It then adds one request row with the
type "Refresh publications for a contact type". The flow goes through
those people. The request then shows on the
[Automation requests](#automation-requests) screen.

**Who can ask.** Anyone who can edit a person can choose "Update now",
as today. The app shows "Refresh publications" to site owners only. A
site member could still add such a row directly in SharePoint, so the
flow checks that a site owner created the row before it works on a whole
contact type.

**What the list and the flows need.** The list changes are in
`src/app/parts/lists.js` and in the
[data model](data-model.md#tmautomationrequests-automation-requests).
The [flow impact page](flow-impact.md#flows-that-need-logic-changes) has the
flow changes.

| Where | Change |
|---|---|
| `tmAutomationRequests` | Two more options in Automation Type: "Update one person" and "Refresh publications for a contact type". One more status, Failed. Two new columns: Person, a lookup to tmPeople, and Result, where the flow writes what happened. The contact type goes in the Default Contact Type column the list already has. |
| Flow 162 | Handles the two new types. Sets the status, and writes Result and the link to its run. Leaves a request alone when its status is Canceled. |
| Flows 249 and 303 | Flow 162 calls their work. Neither needs a button on a row any longer. |
| Columns that only the import flows used | The app's import screens replace those flows (decision 121). Phase 6 lists the request types and columns that nothing uses any longer. The administrator confirms the list, and the script then leaves them out. |

Until the flows read the new lists, a request stays at Submitted. On the
test site, phase 3 checks only that the app adds the right row.

#### Automation requests

The Automation requests screen, in Settings, shows the work that flows
were asked to do (decision 120). It is for site owners.

| Column | What it shows |
|---|---|
| Request | The type, such as "Update one person" |
| About | The person, the contact type, or the group that the request is for |
| Asked by, Asked at | Who added the request, and when |
| Status | Submitted, Running, Finished, Failed, or Canceled, as text |
| Result | What the flow wrote when it stopped |
| Run | A link that opens the flow's run in Power Automate, when the flow saved one |

- **Where the status comes from.** The flow writes it on the request
  row, and the screen reads the row. The newest requests are first.
- **While it is open.** The screen reads the list again every 30 seconds
  while a request is Submitted or Running, and it has a Refresh button.
  It tells a screen reader only when a status changes.
- **Filters.** By status, by type, and by who asked.
- **Canceling.** A site owner can cancel a request that is still
  Submitted. The app sets its status to Canceled, and the flow leaves a
  canceled request alone.
- **A request that takes long.** A request that is Submitted or Running
  for more than 30 minutes is marked "Taking longer than usual".
- **The run in Power Automate.** The screen shows the status on the row.
  When phase 11 starts, the developer asks whether the screen should also
  read the run's own state from Power Automate (decision 204).
- **Other flows later.** The screen lists every row of the list,
  whatever its type. A flow that is asked through this list later shows
  here with no change to the screen.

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
kept as it is. The list is in `src/app/parts/lists.js` and in the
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
3. **Find the rows.** The app finds every lookup to `tmPeople` in every
   `tm` list from the lists' own column settings, so a lookup column added
   later is included. It lists each row that points to the other person,
   and each repeated row of step 6, and changes nothing yet.
4. **Save the merge record.** Before it changes anything, the app adds
   a note to the kept person that says "Merge with Jordan Example,
   person 512, in progress." The note holds what the merge needs to
   finish and what a site owner needs to undo it:
   - every detail of the other person, as it was
   - the value chosen for each detail
   - every row the merge is going to move or remove, by list and item ID

   The note's Match Key is `Merge:` and the item IDs of the two people,
   so the app can find it again. When the list of rows is longer than a
   note holds, the app saves it as a text file in the
   [files of the kept person](#files-of-a-record), and the note links to
   the file.
5. **Move the rows.** The app moves each listed row
   to the kept person: email addresses, organization roles, group
   memberships, event participants, email recipients, people on
   interactions, applications and their contacts, consultations,
   publications, referrals, to-dos, and the leaders of teams, groups, and
   programs. It also moves the rows that name a record by list and item
   ID, such as tags, research terms, and to-dos, and the
   [files of the person](#files-of-a-record). In a column that holds
   several people, such as Attendees, the app puts the kept person in
   place of the other one and lists nobody twice.
6. **Repeated rows.** When both people were in the same group or at the
   same event, the app keeps one row. For an event, the kept row is marked
   registered or attended when either row was.
7. **Finish.** The app removes the other person, which puts that row in
   the recycle bin, and then saves the kept person's details from the
   merge record. The order
   matters because a uniqname can belong to one person only, so the kept
   person can take the other person's uniqname only after the other row
   is gone.
8. **Close the merge record.** The app changes the note to say that the
   merge is done, such as "Merged with Jordan Example, person 512, on
   2026-12-10 by Sam Example." The note keeps the list of rows and the
   other person's details, so a site owner can undo the merge by hand.

A merge saves many rows and can stop partway, for example when the
browser closes.

- **What the person sees.** The note still says "in progress". The kept
  person's screen then says "A merge with Jordan Example did not
  finish" and has a "Finish merge" button, for site owners and team
  leaders. The Records to fix report lists every merge that did not
  finish.
- **Finishing.** The app reads the merge record. It moves the listed
  rows that still point to the other person, and any row that came to
  point to that person since, which it adds to the record. It then does
  steps 6 to 8. It needs neither the other person's row nor the choices
  again, so it can finish even when the other person was already
  removed.
- **One merge at a time.** The app starts no second merge for a person
  who has one in progress.

Flows that run when a row changes run for each moved row, and phase 7
lists which flows those are.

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
`src/app/parts/lists.js` and in the [data model](data-model.md#tmsavedviews-saved-views).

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

#### Field settings

Every field of a form shows to every team to start with (decision 122).
The Field settings screen, in Settings, is where a site owner changes
that. It needs no code change, and nobody has to edit the
`tmFieldSettings` list by hand.

1. The site owner picks a form, such as Consultation.
2. They pick who the change is for: every team, one team, one program
   type, or one program.
3. The screen lists the form's sections and fields in order, as they
   show for that choice.
4. For each field they choose Show, Hide, or Read only. A section has
   the same three choices, which set every field in it at once.
5. They can also change a field's label, its help text, its section, and
   its place in the section, and mark it as required.
6. "Preview" shows the form as that team sees it. Nothing is saved until
   they choose Save.

- **The app writes the rows.** It adds, changes, and removes the rows in
  `tmFieldSettings`. Hiding a field from one team takes two rows in that
  list: one that shows it to everyone and one that hides it from the
  team. The screen writes both.
- **Back to the start.** "Reset" removes the rows for the chosen form
  and team, after asking, so every field shows again.
- **Show all fields.** A form that has hidden fields has a "Show all
  fields" link, so no value is out of reach. Hiding a field tidies a
  form. It does not keep a value from a team.
- **Fields that cannot be hidden.** A field that SharePoint requires,
  such as the UniqName of a person, can be Show or Read only, not Hide.
- **Fields that are never listed.** System Version, System Flow, and the
  other columns that the app never shows (decision 123).
- **New columns.** A column that the administrator adds to a list shows
  on this screen in the section Other, and can be moved from there.
- **Who can use it.** Site owners. The app hides the screen from
  everyone else. A site member can still change the rows of
  `tmFieldSettings` directly in SharePoint, because the list has the
  site's permissions.

#### Current team and remembered filters

**Current team (decision 124).** A staff member who is on a team has a
current team: the team they are working as at the moment. It replaces
the default team of decision 104, which was a box in Profile settings.

- **Where it is chosen.** The top right of every screen shows the
  person's picture, their name, and the name of their current team.
  Choosing the picture opens a menu. Its first entry, "Current team",
  opens the list of the person's teams, with the current one marked.
  Profile settings is the next entry. The menu works with the mouse,
  the keyboard, and a touch.
- **Choices.** Only the teams the person is a member, leader, or faculty
  lead of. A person on one team sees that team and has nothing to
  choose. A person on no team has no current team. A site owner can
  choose any team, to see the app as that team sees it.
- **What follows it.** The whole app:
  - Every team filter starts on the current team: on list screens,
    reports, to-dos, and the calendar. The person can still pick
    another team or "All teams" on any screen. A person with no current
    team starts on "All teams".
  - A new consultation, interaction, or referral starts on the current
    team.
  - On a person and an organization, the current team decides which
    fields show, once the managers have hidden any for a team. See
    [field settings](#field-settings).
- **Changing it.** The screen the person is on shows again for the new
  team, and the team filter of every screen moves to the new team. The
  other remembered filters stay. When a form has changes that are not
  saved, the app asks before it changes the team.
- **Where it is kept.** In the browser, in the same storage as the
  [saved data](#saved-data-in-the-browser), for the person who is signed
  in. It is kept for each site, so that the test site and the current
  site do not share choices (decision 162). It is not saved to
  SharePoint. The 14-day limit does not remove it. "Clear saved data"
  does. So the app opens on the team the person chose last on that
  computer.
- **When it is empty.** The app sets it to the person's
  [primary team](#primary-team) from their row in People. That happens
  the first time the person opens the app on a computer, after "Clear
  saved data", and when the person is no longer on the team they chose.
- **Several windows.** The current team is one choice for the person,
  not one for each window. Another open window shows the new team's
  name at once, and follows it from the next screen the person opens
  there.
- **What it does not change.** Who gets to-dos, assignments, and the
  daily summary. The primary team decides those. It also does not limit
  what a person can open. SharePoint permissions decide that.

**Remembered filters (decision 105).** Each screen that has filters
remembers the ones the person used last, including a saved view they
chose. When the person comes back to the screen, the app applies them
again.

When a screen opens, the app uses the first of these that exists:

1. The filters this window used on the screen before.
2. The filters used last on the screen in any window, since the browser
   was opened.
3. The screen's usual filters, with the team filter on the current team.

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
  filters come back with the tabs. Phase 3 tests this in both browsers.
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
- **What it decides.** Who gets notifications and assignments. When a
  flow has to pick one team for a staff member, it picks this one, such
  as the team that flow 260 returns as the person's main team. It also
  decides whose daily summary lists a team to-do (decision 113). See
  [to-dos](#to-dos). In the app, a new consultation or interaction
  starts on the person's current team instead (decision 124).
- **When a person joins a team.** Saving a team in the app sets Primary
  Team for each new member who has none. Flow 285 does the same when
  someone changes a team directly in the list.
- **When a person leaves their primary team.** Primary Team changes to
  another team they are on, or to empty when there is none.
- **Migration.** The migration fills Primary Team for each person on a
  team. It uses the person's current Primary Team Engagement value when
  that is a team they are on. Otherwise it uses the team they are on,
  and for a person on two teams the active team that comes first by
  name. The migration report lists every person on two teams, so the
  administrator can check them.
- **Not the current team.** A person's
  [current team](#current-team-and-remembered-filters) starts from
  their Primary Team, but changing one never changes the other.

The column is in `src/app/parts/lists.js` and in the
[data model](data-model.md). The
[migration plan](migration-plan.md#phase-3-migrate-people) says how it is
filled, and the [flow impact page](flow-impact.md) says what flows 260 and
285 do with it.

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
- **Lists have no attached files.** List setup turns that setting
  off on the new lists, so nobody adds a file in a SharePoint form where
  the app would not show it.
- **Migration.** The migration copies each file that is attached to a
  row today into the new record's folder.

List setup creates the library. See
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
  with their consultations, events, applications, and tracked emails.
- The screen of every other record, such as an organization, a
  consultation, or an event, has a history too. It shows the interactions
  about that record, newest first, with its [system notes](#system-notes).

##### The two lists

Both lists are in `src/app/parts/lists.js` and in the
[data model](data-model.md#tminteractions-interactions).

`tmInteractions` has one row for each interaction:

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Subject | `Title` | Text | Yes | Such as "Planning meeting for the spring symposium". Filled from a dropped email or meeting, or typed. |
| Interaction Type | `InteractionType` | Choice: Chat, Email, Meeting, Note, Phone call, System note, Other; indexed | Yes | Only flows add a [system note](#system-notes). |
| Interaction Date | `InteractionDate` | Date and time, indexed | Yes | When it happened, or when the note was written. Starts as now. |
| End Date | `EndDate` | Date and time | | When a meeting or a call ended. Filled from the calendar. |
| Details | `Details` | Note, plain text, unlimited length | | The notes, the email's current message, or the text of a dropped file. It holds about 64,000 characters. |
| Logged By | `LoggedBy` | Lookup to tmPeople, indexed | | Starts as the signed-in person. The app requires it. It is empty only for a system note. |
| Team | `Team` | Lookup to tmTeams | | Starts as the current team of the person who logged it |
| List | `ListName` | Text | | The list of the record this interaction is about, such as `tmOrganizations`. Empty when it is about people only. |
| Item ID | `ItemId` | Number, indexed | | The record's item ID in that list |
| Pinned | `IsPinned` | Yes/No | | Only a note can be pinned, and not a system note. See [pinned notes](#pinned-notes). |
| Follow Up Date | `FollowUpDate` | Date | | |
| Source | `Source` | Choice: TrackMaster app, Shared mailbox, Migration, Flow; default TrackMaster app | Yes | How the row was added. A system note has Flow. |
| Match Key | `MatchKey` | Text, indexed | | `Email:` and the email's message ID, `Meeting:` and the meeting's [shared meeting ID](#the-calendar-button), or `Merge:` and the item IDs of the [two people merged](#merging-people). The app and the flow use it to find an email, a meeting, or a merge that was already logged. An ID longer than the column allows is saved as its SHA-256 hash. |
| Tags, LegacyKey | | | | |

`tmInteractionPeople` has one row for each person on an interaction:

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by the app |
| Interaction | `Interaction` | Lookup to tmInteractions, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | | Empty when the address matched nobody |
| Address | `Address` | Text, indexed | | The email address found for this person in a dropped email or meeting, or by the flow. Empty when someone picked the person by name. |
| Contact Date | `ContactDate` | Date, indexed | | The interaction's date, copied here so the app can find recent contacts with one filter. Empty for a note or a system note. See [last contact](#last-contact). |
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
  its List and Item ID, so it stays in the history of the people on it. It
  deletes the system notes about that record, because nobody could find
  them without it.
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

- **Which ID the match key holds.** `Meeting:` and the meeting's
  `iCalUId`, which this plan calls the shared meeting ID. Microsoft
  Graph gives every meeting two IDs. The `id` is different on each
  attendee's calendar, so it cannot show that someone else logged the
  meeting. The `iCalUId` is the same on every attendee's calendar, and
  each meeting of a repeating series has its own.
- **A dropped calendar item.** An `.ics` file of a single meeting has
  the shared meeting ID in its `UID` line, and the app uses it. For one
  meeting of a repeating series, the file has the ID of the whole
  series. So the app looks for a meeting with that start time in the
  person's own calendar and uses the ID from there. It does the same
  for a `.msg` file. When it finds no such meeting, it saves no match
  key and tells the person "TrackMaster could not check whether
  someone already logged this meeting." Phase 6 tests both kinds of
  file.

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

[Site check](#site-check) runs the same test.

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

##### System notes

A system note is an interaction that a flow adds to record something about
a row, such as what the flow changed (decision 196). It takes the place of
the comments that flow 273 adds today. The [flow impact page](flow-impact.md#system-notes-from-flows)
says which columns the flow fills.

- **What it can be about.** Any record that has a screen in the app, such
  as a person, an organization, a consultation, an event, or an
  application. No list needs a column for it, because the system note
  holds the list and the item ID of the record.
- **Where it shows.** In the history on that record's screen, with the
  label "System note". A system note about a consultation or an event
  shows there only, and not in the history of each attendee.
- **What the app leaves out.** "Add interaction" does not offer the type,
  and a system note has no Pin button. It does not count as a
  [last contact](#last-contact), and the report on interactions does not
  count it.
- **How long it is kept.** The cleanup rule "Interactions older than 2
  years" removes it, as it removes every interaction that is not pinned. To
  keep system notes for a shorter time than other interactions, a site
  owner adds a rule with the condition that `InteractionType` equals System
  note. See [cleanup and deleted rows](#cleanup-and-deleted-rows).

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
the current team of the person who logs it.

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
- **No reminder rule.** A referral needs none, because the to-do already
  has the follow-up date as its due date.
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

The [data model](data-model.md#tmpublications-tmcitations-tmreferrals) and the
[flow impact page](flow-impact.md#flows-to-retire) have both decisions.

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

- An interaction of any type except Note and System note.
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
  Each is one filter on an indexed column. List setup indexes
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

- **Deleting.** Every delete in the app and in the cleanup puts the row in
  the site's recycle bin (decision 92). On the test site, SharePoint's
  delete request removed rows for good, as Microsoft Learn's page on data
  deletion says. So the app moves a row with SharePoint's `recycle()`
  request, after it checks the row's version (decision 174). Phase 8 checks
  the same for the delete in the monthly flow. The row can be restored from there for 93 days from the
  day it was removed. After that, SharePoint deletes it for good. A site
  admin can restore any removed row. No list has a
  column that marks rows as deleted.
- **Child rows.** When the app removes a row, it also removes the rows
  that belong only to it, such as the people on an interaction and the
  row's tags, research terms, and system notes, and the record's folder in
  the Record Files library. Restore them together.
- **Recycle bin.** More has a link that opens SharePoint's own recycle bin
  in a new tab (decision 201). Phase 3 replaces the link with a screen. It
  lists what was deleted from TrackMaster's lists and from Record Files,
  with who deleted it and when. What was deleted at the same time is
  together, so a person can restore a record with its rows and files. The
  screen never deletes anything for good. A link on it opens SharePoint's
  own page for everything else. SharePoint decides what each person sees
  and can restore.
- **Removal requests.** When a person asks to be removed, TrackMaster keeps
  their data (decision 93). Do not contact keeps them out of mailing
  lists.

The cleanup removes rows that are older than a set number of months
(decision 91). A new list, `tmCleanupRules`, has one row for each rule.
It is in `src/app/parts/lists.js` and in the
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

Pinned notes are kept until someone unpins them. System notes are never
pinned, so the first rule removes them too. People, consultations,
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
person's [current team](#current-team-and-remembered-filters).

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
| Interactions by type, by team, and by month | | `tmInteractions`, without [system notes](#system-notes) |
| Referrals by sending and receiving team, by year, with what happened next | Yes | `tmReferrals`, `tmGroupMemberships`, `tmConsultations`, `tmEventParticipants` |
| Records to fix: people with no email address or no organization, likely duplicates with a link to [merge them](#merging-people), and merges that did not finish | | `tmPeople`, `tmPersonEmails`, `tmInteractions` |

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
  shown." That line stays until the person closes it, and
  [Site check](#site-check) says why.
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

[Site check](#site-check) runs the same test, so the administrator can
see when the permissions change.

A script in a web part has no supported way to ask for a Microsoft Graph
token. Reading the group calendar depends on parts of SharePoint that
Microsoft can change without notice. When that stops working, the
calendar still shows the Events list.

### Site check

Site check is a screen in Settings, for site owners (decisions 204 to
206). It tries each thing that TrackMaster needs from the site and from
Microsoft 365, when the site owner selects Check. It changes nothing.

| Row | What it tries | What the app does without it |
|---|---|---|
| TrackMaster's lists and document library | Whether the 42 lists and the Record Files library are on the site | A screen that uses a missing list or library cannot show or save anything in it. The row links to List setup. |
| A person's details from the directory | The profile of the colleague whose email address the site owner typed. It shows the name, job title, department, phone, email address, and picture. | People type the details of a new person themselves |
| A token for Microsoft Graph | Whether the page can get one | No Outlook calendar and no group calendar. TrackMaster's own lists do not need it. |
| The permissions on the token | Yes or no for `Group.Read.All`, `Calendars.Read`, and `User.Read`. A site with no group does not need the first one. | The rows after it show what works |
| The Microsoft 365 group of this site | Whether the site has one. A site with no group is not a problem. | The calendar shows the Events list only |
| The group calendar | How many events it has in the next 30 days | The calendar shows the Events list only |
| Your own Outlook calendar | How many meetings it had in the last 14 days, how many have attendee addresses, and how many are in Teams | People type the details of a meeting themselves |
| Your picture from Microsoft Graph | Whether Microsoft Graph gives it | The top bar shows the name alone when SharePoint's picture does not load |

- **Results.** Each row says Works, Does not work, None, Not found, or Not
  checked. A row that does not work says what to do and what the app does
  without it.
- **Personal details.** The details of the colleague show on the screen
  and are gone when another screen opens. No other row has a name, a
  subject, or an address.
- **A page that reloads.** Asking for a token can make SharePoint reload the
  page while a request for a permission waits for an administrator. Site
  check then says that the page was reloaded. After two visits in a row
  that ended this way, the app stops asking in that browser tab, and the
  row of the token says why.

### List setup and migration

Two screens in Settings prepare a site and fill it (decisions 127 and
128). Both are for site owners, and both start with a check that changes
nothing.

| Screen | Purpose |
|---|---|
| List setup | Creates TrackMaster's lists and the Record Files library on the site, and corrects a list that differs from the data model. It adds the starting rows only when the site owner checks "Add the starting rows", which is off to start with (decision 133). It replaced the script `create-lists.js`, which a person pasted into the browser console. |
| Migration from TrackMaster 1.0 | Reads the current lists on the source site and fills the new lists on the destination site by the rules in the [migration plan](migration-plan.md) |

- The migration screen takes two addresses. The source starts with the
  address of the site the app is open on, and the destination starts
  empty (decision 134). The test run uses a separate site as the
  destination. The live run uses the current site for both.
- The migration adds the starting rows that the destination does not
  have yet. List setup and the migration give a starting row the same
  `LegacyKey`, such as `Default:Inquired`, so a site never gets one
  twice.
- The lists must be on the destination first. The screen checks that and
  names a list that is missing.
- Both sites must be on the same host as the page, such as two sites
  under `https://your-tenant.sharepoint.com`. A page cannot send a
  request to another host, even one of the same tenant. The screen then
  reads the source and saves to the destination as the person who is
  signed in.
- The migration never changes the source site.
- The migration saves no file with information about people. It reads
  each row from the source and saves it to the destination. The files it
  writes are its report, which has counts and row numbers, and the draft
  of the organization crosswalk.
- The migration turns each old comment into a Note interaction about
  the new row and posts no comments (decision 139). Comments are turned
  off on the new lists.
- The migration reads each attached file from the source site and puts
  it in the new record's folder in the Record Files library (decision
  112). It skips a file that is already there, so it can run again.
- The migration finds each target row by its `LegacyKey`, so it can run
  again after a failure without adding rows twice.
- On another site, the people who created and changed each row are
  matched by their sign-in name.
- The administrator still reviews the organization crosswalk before the
  migration will save anything.
- The Events calendar keeps its name and columns. The screen has a check
  box, "Copy the events of the Events calendar", for a migration to
  another site (decision 132). It is off to start with, and it is
  unavailable when the source and the destination are the same site,
  where the events are already there.
- List setup creates each list and column under its internal name,
  which has no spaces or symbols, and gives it its display name
  afterward (decision 131). The internal names of the current columns
  appear only in the migration's rules.
- The screen is the migration console of the redesign overview.
  Checkpoint 2.9 updates the migration plan to match.

The [implementation plan](implementation-plan.md#migration-from-trackmaster-10)
has the parts of both screens and the order of the migration's steps.

List setup was built at checkpoint 2.1. It created the lists on the test
site on 2026-12-16, so the script `create-lists.js` is removed (decision
130). List setup creates 42 lists and the Record Files library. An
earlier version of the script, which the administrator ran on
2026-12-08, created 37 lists. Since that version, these are new:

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
| Person and Result on `tmAutomationRequests`, with two more request types and the status Failed | Decisions 119 and 120 |

Run on a site that has the earlier lists, List setup adds only what is
missing. [Set up the lists](app/how-to/set-up-the-lists.md) says how to
run it. The
[tries of checkpoint 2.1](implementation-plan.md#tries-of-checkpoint-21)
say what is still unchecked on a real site.

### Phases

The [implementation plan](implementation-plan.md) splits each phase into
checkpoints, with a short list for the administrator to try on the test
site at each one. Each phase ends with the documentation for what it
added.

| Phase | Name | What it adds | Done when |
|---|---|---|---|
| 0 | Plan and mockups | This page and the three mockups | A direction is chosen and the plan is approved |
| 1 | App shell and build | The build scripts, the file with TrackMaster's version (decision 149), the tool that builds the Preact file, and Preact, SheetJS, and Tabulator with their checksums and license texts, `THIRD-PARTY-NOTICES.md`, their credit lines in `README.md`, and the build and test steps in the project preferences. The entry point, the style sheet in direction A, the first parts of the shared SharePoint library, with the site address, requests to SharePoint, and the signed-in person, the sidebar and top bar with their icons from Bootstrap Icons, the table of screens by the rules under [adding another process later](#adding-another-process-later), and the first shared parts, including the side panel. The two themes, the eight color palettes, the menu under the person's name with Profile settings, and full screen (decisions 185 to 189). A local test page, the automated checks, and the GitHub Actions workflows that run them (decision 151). The decisions from 60 on in the redesign overview, in a short form, with the rules they change in the data model, the diagrams, and the flow impact page. The daily summary's rule and the monthly cleanup flow are the exception, and phase 8 describes them. The [documentation of the app](app/README.md) in its own folder, with a short architecture page, a page for the people who use it, and a how-to page for building and installing it (decision 194). | The app opens on the test site, every sidebar button opens its screen, and both builds write the same files |
| 2 | Home and Settings | Settings, with List setup, which creates the lists and brings them up to date, and the table of lists. A site check screen that reports which lists exist and whether directory lookups, the Record Files library, reading the group calendar, reading the person's own calendar, and reading a flow run from Power Automate work. The migration from TrackMaster 1.0, with the updated migration plan, attached files copied into the Record Files library, Primary Team for each person on a team, the counts that prove nothing was lost, and an optional copy of the events of the Events calendar. The Home screen, the search box, the saved data in the browser, the current team in the menu under the person's picture, and "Clear saved data" in Profile settings. | The test site has the migrated data, the counts match, and Home finds a migrated person by typing |
| 3 | People and organizations | The parts of a list screen, with the split view and remembered filters. The People list with its nine starting columns, filters, and saved views. The person menu, with "Update now". The person screen with history, the person form in its starting sections, adding and editing a person with directory details and suggestions, and the organization directory with contacts by role. The Recycle bin screen. | A person can be found, read, added, and edited, and "Update now" adds its request row |
| 4 | Consultations, interactions, and events | Their lists, and their forms in the starting sections, with the preview of an event recording. The "Add interaction" button with its eight types, referrals that close themselves and add a to-do, people on an interaction, the Calendar button on meetings and consultations, the My meetings screen with meeting briefs, pinned notes, last contact on the person screen, "Add a person" in every person picker, starting a project from a consultation, event participants, and the files of every record in the Record Files library | A consultation, a meeting with three people, and an event with participants can be entered from start to finish |
| 5 | Programs and Peer-to-Peer | Program tracking, steps, money, contacts by role, the Peer-to-Peer schools screen and school year screen, adding an application from a person and a school year from a school, and program setup. The steps as a shared part, and the table of program types. | The Peer-to-Peer team can run a school year in the app. A made-up program type with its own steps, labels, and sidebar button works with no change to the shared files. |
| 6 | Bulk entry, imports, and dropped files | Adding people in bulk, and the import screen for pasted rows, CSV files, and Excel files. These replace the flows that import people, events, and consultations (decision 121), and the Automation Requests columns that only those flows used leave the list definitions. Zoom reports, grid entry, the list of email address endings, and dropping emails, calendar items, documents, and chats into an interaction, with the libraries this needs | A pasted list, an Excel file, and a Zoom report are added with no duplicates, and a dropped email becomes an interaction with the right people |
| 7 | Lists, groups, mailing lists, and merging | List screens for the remaining lists, groups and communities, tags and research terms, mailing lists, the last contact filters, searching notes, and merging people | A mailing list can be built from a group, a tag, and a filter, and two made-up duplicates are merged with every row moved |
| 8 | To-dos, reminders, and cleanup | The to-do count and screen, to-dos built from rules, the reminder rules screen, the Interaction follow-up rule, mentions that make to-dos, "Message in Teams", form review, the Cleanup screen, the monthly cleanup flow's description, and the daily summary's rule for team to-dos (decision 113) | A follow-up date produces a to-do for the right person, and the cleanup puts old rows in the recycle bin |
| 9 | Reports | Apache ECharts, the reports listed above, and the Reports menu | Each report matches a hand count on the test site |
| 10 | Calendar and files | The calendar with events from the Events list and, where the site has one, the group calendar, and the "Connect to Outlook" button. The Files screen, with the Share dialog and the Sync button. | The month, week, and year views match the Events list and the group calendar in Outlook, and a site with no group calendar shows its Events list only. A file is uploaded, renamed, shared, deleted, and restored, and the library syncs to a computer. |
| 11 | Remaining screens and review | The email tracker, teams with Primary Team set for new members, the Field settings screen, "Refresh publications" for a contact type, the Automation requests screen, the rest of the usage page and of the architecture page that phase 1 starts, a full accessibility review, and removing the old People search pages | Every screen in the redesign overview exists and the review is clean |
| 12 | Go-live | The live migration on the current site and the cutover steps in the migration plan | The team works in the app on the current site |

The migration comes early on purpose (decisions 64 and 128). Every later
phase is easier to check with the center's real data on the test site,
and the migration is the part with the most risk.

### Testing

- **Local test page.** A small local server, `tests/local-site.js`,
  serves `dist/` the way a site does, with a Content Security Policy.
  From checkpoint 1.2, one stand-in for SharePoint answers the app's
  requests with made-up rows. It is in `src/spdev/tests/`, and the
  library's checks and the app's checks both use it (decision 153). The
  local test page lets each phase be tried and scanned for
  accessibility problems before anything is uploaded. It needs Node.js
  on the developer's computer only. Nothing from it is uploaded to the
  site. The stand-in supplies only what a real page is known to supply,
  and each check that depends on how the site is found runs with and
  without `_spPageContextInfo`, the page object that some modern pages do
  not have.
- **Test tools.** The automated checks in `tests/` use
  `@playwright/test`, which runs the app in a real browser, and
  `@axe-core/playwright`, which scans a page for accessibility
  problems. Sitenalyzer uses the same two. The library's own checks use
  the test runner that comes with Node.js, so the library folder needs
  no packages (decision 151).
- **GitHub Actions.** One workflow, `.github/workflows/ci.yml`, runs
  for each pull request. It runs only the checks that the changed files
  need, so that it stays short. A separate workflow,
  `.github/workflows/release.yml`, builds and checks everything when
  the administrator creates a release (decision 151). When every check
  passes, it attaches `dist/` to the release as one zip file with its
  checksum. Neither workflow commits, pushes, or changes a version
  number.
- **Build.** A check runs both build scripts, each into its own output
  folder. It fails when they write different files, when `dist/`
  differs from a new build, or when a library file does not match its
  checksum (decision 154). Another check builds the Preact file again
  and fails when it differs from the one in the repository.
- **Shared SharePoint library.** The library has its own checks, which
  the [shared SharePoint library](sharepoint-library.md#checks) page
  lists. The same page lists what nobody has tried on a real site yet,
  with the checkpoint that tries it.
- **Parsers.** Pasted rows, CSV files, Excel files, and Zoom reports are
  tested with made-up files, including empty input, a missing header row,
  quoted cells, repeated people, and a Zoom row with no email address.
- **Dropped files.** Emails, calendar files, and documents are tested
  with made-up files, including an email with a long thread, an email
  with 30 addresses, an `.ics` file with a time zone, a scanned PDF with
  no text, and an empty Word file.
- **Merging and cleanup.** On the test site, two made-up people who share
  a group, an event, a consultation, and an interaction are merged. The
  number of rows for each person is counted before and after. A second
  merge is stopped on purpose after some rows moved, and again after
  the other person was removed. "Finish merge" completes it each time,
  and the note lists every row that moved. A cleanup
  rule is run on made-up interactions with dates on both sides of the
  limit, and the removed rows are restored from the recycle bin.
- **Filters and windows.** With TrackMaster open in two windows, a filter
  changed in one window does not change the other. A new window starts
  with the filters used last. After the browser is closed and opened
  again, every screen is back on the current team.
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
- **Current team.** A made-up person on two teams changes team in the
  menu under their picture. The top bar shows the new team, every team
  filter moves to it, and a new interaction starts on it. A person on one
  team has nothing to choose. The menu works with the keyboard alone.
- **Field settings.** A site owner hides a made-up section for one team.
  A person whose current team is that team does not see the section, and
  a person on another team does. "Show all fields" shows it again, and
  Reset removes the rows. System Version and System Flow show nowhere.
- **Automation requests.** A made-up request shows on the screen. When
  its status is changed by hand in the list, as a flow would change it,
  the screen shows the new status within a minute.
- **Update now.** On the test site, "Update now" on a made-up person adds
  one request row with that person. Choosing it again while the first
  request is waiting adds no second row. A person who is not a site
  owner sees no "Refresh publications" button.
- **People list.** The nine starting columns show for a made-up U-M
  person and a made-up school counselor, each with the right school or
  organization. At 320 pixels wide, each person shows as a block. The
  person menu opens and closes with the keyboard alone.
- **Event recording.** A YouTube address shows a preview that plays. An
  address on another site, and a YouTube address with other text where
  the video's ID belongs, each show as a link only.
- **Another program type.** A made-up program type with three steps is
  added on the test site with a Program Type option, rows in Program
  Steps and Field settings, and one entry in the table of program types.
  Its screen, steps, and status work, and no shared file changed.
- **Test site.** The administrator tries each checkpoint on the test site
  with the list in the implementation plan. Anything that needs the real
  tenant, such as directory lookups and Microsoft Graph, can only be
  checked there.

### Risks

- **Saved data on a shared computer.** The copy in the browser has the
  names, email addresses, and job titles of about 2,300 people. Anyone who
  uses the same Windows account and browser could read it. Every
  SharePoint site on the same host also shares the same browser storage, so
  a script on another site could read it in that person's browser. The
  14-day limit, the short list of columns, and the "Clear saved data"
  button reduce this. Ask the privacy office whether that is enough.
- **Directory lookups.** Reading another person's profile may be turned
  off in the tenant. The app then adds a person with the name the person
  types, and the flows fill in the rest.
- **Flows.** Directory details from MCommunity, the daily message, and
  group updates still depend on the flows in the
  [flow impact page](flow-impact.md). The app does not replace them.
- **Update now needs its flow.** "Update now" and "Refresh publications"
  only add a request. When the flow is off or fails, nothing is updated.
  The app says so after 30 minutes and names who to ask. A request takes
  a few minutes, so "now" is not at once.
- **Recordings on YouTube.** Showing a recording's preview asks YouTube
  for a picture, and playing it loads YouTube's player in a frame. This
  is the app's only request to a site outside Microsoft. It happens on
  the event screen only, as it does in the current list. Ask the privacy
  office if that needs review.
- **Edits outside the app.** A change made directly in a SharePoint list
  skips the app's rules, as the redesign overview already says.
- **Several rows in one save.** SharePoint saves one row at a time. A save
  that writes several rows can stop partway. The app says which part it
  did not save and lets the person try again.
- **Size.** The app is larger than any script in this repository so far.
  Its many source files need a strict naming rule, the build check, and the
  local test page to stay maintainable.
- **Libraries.** Each library is code the center did not write. Someone
  has to watch for security notices and replace a file when one is
  published. The checksum file shows when a library file changed. A
  library can also behave differently from the app's own parts with a
  keyboard or a screen reader, which is why each one is checked before
  use. Preact is in every screen, so a problem in it matters more than
  a problem in a library that one screen uses. The tool that builds its
  file and the steps under [Preact](#preact) are there so that an
  update is quick.
- **A build tool from npm.** The Preact file is built with esbuild, from
  packages that npm serves. The lock file names the exact versions and
  their checksums. The tool runs only on the developer's computer and
  in the GitHub Actions check that builds the file again. The built
  file is in the repository, where a review can compare it with a new
  build. Of those packages, only Preact itself runs on the
  site.
- **A shared library has more than one user.** A change to
  `spdev.js` for TrackMaster can break another app that
  uses it. The library has its own checks and its own version, and no
  TrackMaster code. Until a second project uses it, TrackMaster is the
  only app a change can break.
- **Rules that nobody has tried on a real site.** Some of what the
  shared library is planned to do comes from Microsoft's pages or from
  one project's experience. The SharePoint development skill marks most
  of these rules "Not tested". The
  [shared SharePoint library](sharepoint-library.md#things-to-try-on-the-test-site)
  page lists the checkpoint that tries each one.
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
- **Current team.** A person on two teams can forget which team they
  chose and think rows or fields are missing. The top bar always shows
  the team's name, and a form with hidden fields has "Show all fields".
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

No question about what the app does is open. Some points about the
migration and Home came up before phase 2 started. The
[implementation plan](implementation-plan.md#open-questions) lists them with
the checkpoint that needs each answer. Every earlier open question is now a
decision, from 64 to 140. Decision 136 answers the question about Tabulator on
list screens, decision 137 the one about bold text and colors in Excel
files, and decision 139 the one about comments on the current lists.

Decisions 141 to 145 came with choices that the developer made while
writing them down. The administrator confirmed all of them on
2026-12-11. Decision 146 confirms the first four below, and decision
147 confirms the fifth:

1. The Preact file is built with esbuild, by a tool in `tools/preact/`
   that needs Node.js only when Preact changes. See [Preact](#preact).
2. In the table of screens, a screen is a Preact component named
   `view`. The app's own function for building parts of a page, `el`,
   is removed.
3. The shared parts are Preact components with names that start with a
   capital letter, such as `Dialog` and `SidePanel`.
4. Preact and the shared SharePoint library are two more files in the
   `scripts` folder, which the entry point loads before the app starts.
   The web part still has one `script` tag (decision 73).
5. The choices about the library itself, which the
   [shared SharePoint library](sharepoint-library.md#confirmed-choices)
   page lists.

Decision 148 confirms two earlier choices, about the current team and
about the Failed status and the Result column of
`tmAutomationRequests`. Decisions 149 to 171 answer the questions that
came up when phase 1 started, and decision 172 says which branches
phase 1 uses. Decisions 173 to 182 answer the choices, tries, and
reviews of checkpoint 1.2, and say how later phases are split. Decisions
183 and 184 confirm the choices of checkpoints 1.3 and 1.4. Decisions 185
to 193 say how the app looks, how it fills the window, and which patterns
the SharePoint skill has. Decision 194 says where the documentation of the
app is. Decision 195 confirms the choices of checkpoint 1.5, and decision 196
says what flow 273 does now that the new lists have no comments. Decision 197
says which branches phase 2 uses, and decisions 198 and 199 confirm the
choices of checkpoint 2.1. Decision 200 says when "Remove empty lists" is
taken out of the app, and decision 201 adds a link to the site's recycle bin.
Decisions 202 and 203 set the size of the text and let each person change it.
Decisions 204 to 207 say what Site check tries and shows, and when the app
asks Microsoft Graph for a picture. Decisions 208 and 209 confirm the choices
of the text size and of Site check, and decision 210 confirms that the recycle
bin screen is checkpoint 3.7.

### Conclusion

The direction is chosen, and the two questions about the files of a
record and team to-dos are answered. The current forms and column
formatting are checked against the new lists, and no field is missing.
The screens are built with Preact, and the app calls SharePoint through
a shared library that this project builds. The administrator confirmed
the choices that came with Preact and the library (decisions 146 and
147), and no question about the app is open. The [status](#status) table
says what is merged and what waits for review. Read the implementation
plan next.

### Additional resources

- [TrackMaster app implementation plan](implementation-plan.md)
- [TrackMaster app documentation](app/README.md)
- [Shared SharePoint library](sharepoint-library.md)
- [SharePoint development skill](../skills/sharepoint-development/SKILL.md)
- [Mockups of the three design directions](app-mockups/README.md)
- [Redesign overview](redesign-overview.md)
- [Target data model](data-model.md)
- [Data migration plan](migration-plan.md)
- [Set up the lists](app/how-to/set-up-the-lists.md)
- [Power Automate flow impact](flow-impact.md)
- [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)
- [Column formatting: a button that starts a flow](https://learn.microsoft.com/sharepoint/dev/declarative-customization/formatting-advanced#create-a-button-to-launch-a-flow)
- [Microsoft's notice that SharePoint Alerts are removed in July 2026](https://learn.microsoft.com/troubleshoot/sharepoint/sites/no-alert-notifications)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Working with folders and files with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest)
- [Work with user profiles in SharePoint](https://learn.microsoft.com/sharepoint/dev/general-development/work-with-user-profiles-in-sharepoint)
- [Microsoft Graph: list the events of a group calendar](https://learn.microsoft.com/graph/api/group-list-calendarview?view=graph-rest-1.0)
- [Microsoft Graph: list the events of a person's calendar](https://learn.microsoft.com/graph/api/user-list-calendarview?view=graph-rest-1.0)
- [Microsoft Graph: get a person's picture](https://learn.microsoft.com/graph/api/profilephoto-get?view=graph-rest-1.0)
- [SharePoint Framework: the provider of tokens, AadTokenProvider](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadtokenprovider)
- [Microsoft Graph: the two IDs of a meeting, `id` and `iCalUId`](https://learn.microsoft.com/graph/api/resources/event?view=graph-rest-1.0#properties)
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
- [Bootstrap Icons](https://icons.getbootstrap.com/)
- [Apache ECharts](https://echarts.apache.org/)
- [Preact](https://preactjs.com/)
- [esbuild](https://esbuild.github.io/)
- [Preact security notice GHSA-36hm-qxxp-pg3m](https://github.com/advisories/GHSA-36hm-qxxp-pg3m)

[Back to project README](../README.md)
