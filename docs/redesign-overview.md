<!--
This file is part of TrackMaster
docs/redesign-overview.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-17
Summary: Design document for restructuring TrackMaster's SharePoint lists into a relational model, with organizations, schools, and Peer-to-Peer tracking.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Redesign overview

[Back to project README](../README.md)

This page explains why TrackMaster's lists are being restructured, what the
new structure looks like at a high level, which decisions are confirmed, and
which are still open.
It is written for the people who will build and review the change: the
TrackMaster administrator, the developer writing the migration script and the
TrackMaster app, and anyone maintaining the Power Automate flows. The detailed
pages are linked from each section.

### Background

TrackMaster is a SharePoint Online site that the Eisenberg Family Depression
Center uses as a membership tracker and CRM. Several intern cohorts built it
between 2023 and 2024, and the lists have been renamed several times since.
The names users see no longer match the internal names in URLs and in the
REST API. For example, the list shown as "Consultations" is still
`Engagement History` internally, "Event Summary" is `Event Attendance`, and
"Program Cycle Summary" is `ProgramSummary`.

The site has 25 lists and 66 Power Automate automations. A large share of the
flows exist only to work around limits of the standard SharePoint list
interface:

- SharePoint cannot show a lookup of a lookup, so nine "hidden" text columns
  hold copies of team and program names, and about 30 projected columns
  depend on them. Six flows keep those copies in sync.
- Parent and child lists are hard to edit together in the standard forms, so
  flows create program participant rows in bulk, copy milestone templates,
  compute titles, and recalculate totals after every change.
- Many-to-many relationships are stored as multi-value lookups on one side,
  which makes history and per-link attributes impossible. Event attendance,
  group membership, and team membership all work this way.

The site now has the React Modern Script Editor web part, which can host a
single-page app that reads and writes any list through the SharePoint REST
API. That removes the reason for most of these workarounds.

### Problems this redesign solves

1. Internal list and column names do not match display names. New lists use
   the `tm` prefix with no spaces or symbols, and column internal names match
   their display names.
2. Organizations are a drop-down on the People list (`Company`, 43 options,
   104 distinct values in use). They need their own list with a parent and
   child hierarchy, contact roles, and history.
3. The `School Affiliation` drop-down mixes University of Michigan schools
   with K-12 schools. Only 11 of its 95 options are U-M schools. The other
   options exist for the Peer-to-Peer (P2P) program. U-M schools and K-12
   schools become two different things.
4. P2P reports by school and school year, while every other program reports
   by person. The current workaround links each P2P tracking row to the
   school principal's People record and reads the school from there, so a
   principal change rewrites history. Tracking rows will link to the school
   organization directly, and people attach to the row with a role.
5. Budget and expense lines live in nine repeated column groups (L1 to L9),
   and milestones live in an HTML table, on the program tracking list.
   Budget lines become a child list with one row per line. Milestones
   become two lists: each program's checklist of steps, and one row for
   each step on each application.
6. Reporting needs joins through hidden copies. With real lookups, bridge
   lists, and a stable `LegacyKey` on every row, reports can join on IDs.
7. Follow-up reminders are built into three flows for three lists, and
   nobody can change them without editing a flow. Reminder rules and a
   to-do list let users set up reminders on any date column.
8. Inquiry forms add a People row for every outside person who writes in,
   including the many who never take part. Those submissions now wait for
   the team to review them.

### Goals and non-goals

Goals, in priority order:

1. Do not lose any existing data. Every migrated row keeps a pointer to its
   source row, old lists stay as a read-only archive until the new site has
   run for a full cycle, and the migration can be rerun safely.
2. Make the day-to-day user experience better through the TrackMaster app, whose screens
   edit a parent and its children on one page.
3. Reduce the number of Power Automate flows and the amount of logic in the
   ones that remain.
4. Make reporting easier. This matters, but ranks below the user experience.

Non-goals for this phase:

- Changing the existing document libraries, site pages, or navigation beyond
  pointing them at the new lists. One library is new: Record Files.
- Rebuilding the MCommunity and Office 365 sync logic. Those flows keep their
  logic and only change where they read and write.
- Migrating the Publicity (`Promotions`) and Team Members lists, and the
  TestList. They are not in use and are left in the archive.

### Design rules

These rules decide every structural choice in the
[target data model](data-model.md).

- The app is the interface. The design does not depend on SharePoint list
  views or the standard forms. The limits of SharePoint as storage still
  apply to the app's own queries, such as an indexed column for filtering
  a list of more than 5,000 rows and 12 lookup columns per query.
- One list per real-world thing: a person, an organization, a team, a
  program, a program cycle, an application, a step, a consultation, an
  event.
- A relationship gets its own bridge list when it has attributes
  (a role, a date, a status), when history matters, or when one side can hold
  many rows. Otherwise a plain lookup or multi-value lookup is fine.
- A lookup replaces every choice column whose options are really rows in
  another list. `Company` and `School Affiliation` on People are the main
  cases. The Events calendar is the exception, because it cannot be
  customized.
- No hidden copy columns. When the app has to filter by a value that is
  two lists away, such as the program of an application's step, it writes
  a real lookup on save.
- No Person or Group columns. A column that names a person is a lookup to
  `tmPeople`, so reports join every list to people the same way. The app
  finds the signed-in person by UniqName. The one exception is
  `TeamsAccount` on People, which holds the person's own Michigan
  Medicine account. Created By and Modified By are the only other
  account columns.
- No term store columns. Research terms and tags are rows in TrackMaster's
  own lists, and link rows put them on a record. Term store columns are
  hard to read and write from code.
- No attached files and no comments on the new lists. The files of a record
  are in the Record Files library, where each one can be shared and has its
  own versions. A comment is a Note interaction, so every note is in one list
  that can be filtered and exported. A flow adds a system note there instead
  of a comment.
- No column for deleted rows. A row that someone deletes goes to the site's
  recycle bin, where it can be restored.
- No stored totals. The app calculates counts, sums, balances, and step
  progress from the rows each time it shows them. A stored total is wrong
  until something recalculates it, and that takes a flow. There are two
  exceptions. One is a value that is very slow to calculate in the
  browser, such as the last event date for each of 2,300 people, which a
  daily flow still fills in. The other is the two counts on an event,
  because a person can type them for an event that has no list of
  attendees.
- Every new list has a `LegacyKey` text column, indexed, holding the source
  list and item ID (for example `Engagement History:124`). It makes the
  migration rerunnable and lets reports join old exports to new rows.
- Internal list names start with `tm` and use camel case, such as
  `tmProgramApplications`. Column internal names are the display name in
  Pascal case with no spaces, such as `UmSchool` for "U-M School". Built-in
  columns such as `Title` keep their SharePoint names.
- The app does everything that follows from a person saving a row, such
  as adding a parent with its children, filling in titles, and bulk adds.
  A flow stays only when the work runs on a schedule, starts from
  something outside the app such as a form email, or needs something the
  browser cannot do, such as sending email.
- The app warns and never blocks. When something looks wrong, such as a
  step checked off out of order or a missing number, the app says what it
  found and saves anyway. The only exceptions are the few columns marked
  Required in the data model, because a row cannot exist without them,
  such as the program on an application.
- The app builds its forms from the list's columns and the field
  settings list, not from a fixed set of columns in the code. A new column
  then appears on the form without a code change. See
  [team-specific fields](#team-specific-fields).

### Target model at a glance

The full list is in the [target data model](data-model.md). In short:

- Reference lists: `tmTeams`, `tmPrograms`, `tmProgramSteps`,
  `tmProgramCycles`, `tmConsultationTypes`, `tmGroups`, `tmUmSchools`,
  `tmUmDepartments`, `tmOrganizations`.
- People and their links: `tmPeople`, `tmPersonEmails` (one row per email
  address), `tmOrganizationContacts` (person, role, organization, start and
  end dates), `tmGroupMemberships` (person, group, joined and left dates),
  and `tmCommunityRules` (the rules that fill each community group).
- Program tracking: `tmProgramApplications` (one row each time a person or
  an organization takes part in a program, from inquiry to outcome), with
  child lists `tmProgramApplicationContacts`, `tmApplicationSteps`, and
  `tmProgramBudgetEntries`.
- Activities: `tmConsultations`, `tmEvents` with child `tmEventParticipants`,
  `tmPublications`, `tmCitations`, `tmReferrals`, `tmEmailTracker` with
  child `tmEmailRecipients`, `tmFormSubmissions`, and `tmInteractions` with
  child `tmInteractionPeople` (meetings, phone calls, emails, chats, and
  notes).
- App settings, reminders, and to-dos: `tmFieldSettings`, `tmSavedViews`,
  `tmEmailDomains`, `tmReminderRules`, `tmTodos`, and `tmCleanupRules`.
- Research terms and tags: `tmTaxonomy` and `tmTags`, with the link lists
  `tmTaxonomyLinks` and `tmTagLinks` that put a term or a tag on a record.
- Administration: `tmAutomations`, `tmAutomationRequests` (created empty),
  and `tmDigitalAssets`.
- Files: the Record Files document library, `tmRecordFiles`, with one folder
  for each record that has files.

That is 42 lists and one document library. Every new list also has `LegacyKey`. No new list has a term store column:
Tags, Research Areas, Research Methodologies and Applications, and
Population Focus are rows, as described under
[research terms and tags](#research-terms-and-tags).

The [entity relationship diagrams](erd.md) show every list with its columns.

The Events calendar list (template 106, synced with Outlook) is not changed.
It is SharePoint's own events list and cannot be customized, and no other
list looks it up. Its `Program` and `Category` columns stay choice columns:
flow 287 keeps the program choices in sync, and the administrator edits the
team categories by hand. The
[data model page](data-model.md#lists-kept-as-they-are) explains the exception.

### Organizations, schools, and Peer-to-Peer

The [organizations page](organizations-and-schools.md) covers this in detail.
The short version:

- `tmOrganizations` holds K-12 schools, districts, intermediate school
  districts, universities, foundations, community partners, vendors, and
  health systems. A `ParentOrganization` lookup builds the hierarchy, such as
  Harvest Elementary School, which belongs to Saline Area Schools, which
  belongs to Washtenaw Intermediate School District.
- `tmOrganizationContacts` links people to organizations with a role
  (primary contact, executive contact, principal, counselor, sales contact,
  technical contact, sponsor contact) and start and end dates. When a
  principal changes, the old row gets an end date and a new row is added.
  History stays intact.
- `tmUmSchools` and `tmUmDepartments` replace the current Appointing Schools
  and Appointing Departments lists, with the department now looking up its
  school instead of storing the school name as text.
- On `tmPeople`, `Company` becomes an `Organization` lookup and
  `School Affiliation` becomes a `UmSchool` lookup. A K-12 contact's school
  is their organization.
- Each program has a `TrackingMode` of People or Organizations. For P2P, an
  application row links to the school and the cycle. Mentors, the principal,
  the counselor, and a foundation contact attach to the application with a
  role, and the foundation can be recorded as the `SponsorOrganization`.

### Applications and program steps

`tmProgramApplications` has one row each time a person or an organization
takes part in a program, from the first inquiry to the final outcome.
Every program uses the same status stages: Inquiry, Applied, Under review,
Accepted, Completed, Declined, and Withdrawn. A P2P school that asks about
the program and then decides not to take part stays on the list as
Withdrawn, so no separate prospects list is needed.

There is no Closed status. Today's Closed rows become Completed, Declined,
or Withdrawn, and the closed date is still recorded. When someone ends a
cycle on the program tracking screen, the app offers to mark its accepted
applications as Completed. The follow-up date that a flow sets today 180
days after an application is completed, as a prompt to send a final
survey, is not kept. A team that wants that reminder sets a follow-up date
by hand or asks the administrator for a reminder rule.

- **Program types.** Each program has one of seven types: Grant, Research
  incubator, Peer to Peer, Presentation series, Ongoing program, Project,
  or Other program. Field settings can show a column for one type only,
  and the app uses the type's word for a row: an application, a school, or
  a project. The [data model page](data-model.md#program-types) lists the
  type of each program.
- **Cycles are optional.** Only 4 of the 20 current programs have cycles.
  An application always has a program, and it has a cycle only when the
  program uses them.
- **Steps.** Each program has a checklist of steps, used exactly as its
  program manager wrote it. `tmProgramSteps` holds the checklist.
  `tmApplicationSteps` holds one row for each step on each application,
  with a due date, a completed date, and a number when the step asks for
  one, such as the number of mentors trained. The team checks steps off
  in order, and the next step that is not done shows where each applicant
  or school is. Every program shares a first step, "Inquired". The
  [data model page](data-model.md#program-steps) explains the steps.
- **Money.** `tmProgramBudgetEntries` has one row for each amount given or
  spent. For P2P, the team gives a school an amount, and the school
  reports what it spent on each activity. The team enters that amount on
  the activity's step, and the app saves it as an expense row linked to
  the step. Extra money given later is another budget row.
- **Projects.** Longer work for one person, such as "EMA-CleanR", is a row
  in `tmProgramApplications` under a program of the type Project. The
  migration adds two such programs: Automation Projects and Code
  Publishing. Each meeting about a project is a consultation that links to
  it, and its results are added as publications that link to it. The
  [data model page](data-model.md#projects) has the details.

### People

- **Assistant and manager.** Each person can have an assistant, the person
  to contact when scheduling with them. Staff can have a manager, who gets
  their overdue to-dos. A person who works on two teams has one manager:
  whoever they report to. Managers are entered by hand on the person
  screen, because the U-M directory does not list them.
- **Primary team is for staff only.** A person who is on a team has a
  Primary Team. It decides who gets notifications and assignments. Which
  teams a person is on comes from the Teams list, so a person can be on two.
  For everyone else the column is empty, and community groups show which
  cores work with them.
- **Locked fields.** When someone corrects a job title or department by
  hand, the app records that field as locked, and the directory sync flows
  stop overwriting it.
- **Contact details.** Home phone, fax, and mailing address are dropped.
  Mobile phone and business phone stay. The social media and profile
  columns use their official names, such as ORCID iD and Scopus Author ID,
  and each holds the person's main account only.
- **Email addresses.** Each address of a person is a row in
  `tmPersonEmails`, with a type such as U-M or Michigan Medicine. An
  address can belong to one person only, and SharePoint enforces that. The
  person's preferred address is also plain text on the person, so screens
  and reports read one column.
- **Do not contact.** The checkbox on the person is the only setting, and
  it means send this person nothing. Every action in the app that produces
  a list of addresses leaves these people out and says how many. The
  separate Do Not Contact List is not migrated.
- **No account columns.** A column that names a person, such as an
  assignee, is a lookup to People instead of a Microsoft 365 account. The
  app finds the signed-in person by UniqName, and pickers for staff list
  the people who are on any team.
- **Teams account.** A person's Michigan Medicine account stays in a
  Person column, as it is today, so the flow that fills a person's
  details from Microsoft 365 keeps its account and picture steps. The
  account's address is also one of the person's email rows.

### Research terms and tags

Tags, Research Areas, Research Methodologies and Applications, and
Population Focus are term store columns today. They are hard to read and
write from code, so the new lists do not have them.

- **Taxonomy.** `tmTaxonomy` holds the terms of the three research sets.
  Each term points to its parent, so each set is a tree. Only
  administrators can change it.
- **Tags.** `tmTags` is a flat list. Anyone can add a tag by typing it on
  a form.
- **Two lists, because of permissions.** SharePoint sets permissions for a
  whole list. Keeping the taxonomy and the tags apart lets SharePoint
  itself enforce who can add to each.
- **Link rows.** A term or a tag on a record is a row in `tmTaxonomyLinks`
  or `tmTagLinks` that names the record's list and item ID. A record on
  any list can have terms and tags, and no list needs a column for them.
- **Searching.** The term on a link row is indexed, so finding every
  record with a term is one filter. To include the terms under it, the
  app filters on those terms too.
- **Tagging many records.** Adding a tag to 1,000 people adds 1,000 link
  rows and leaves the 1,000 people unchanged.

The [data model page](data-model.md#research-terms-and-tags) has the
columns. The Events calendar keeps its own Tags column.

### Communities

A community is a group whose members come from activity: consultations,
events, applications, or the members of other groups. Communities stay in
`tmGroups` with the group type Community, so mass email and reports treat
every group the same way. Each community has rows in `tmCommunityRules`,
such as "consultations by the Mobile Technologies team" or "members of
these three groups". A daily flow adds new matches to the community. When
someone removes a person who still matches a rule, the flow adds the
person again the next day. That is intended, because a community lists
everyone who matches its rules.

### Interactions

An interaction is a record of a meeting, a phone call, an email, a chat, or a
note: its date, the people involved, and who logged it. It answers who at the
center talked to a person, when, and about what. `tmInteractions` has one row
for each one, and `tmInteractionPeople` has one row for each person on it, so
one meeting shows in the history of everyone who was there. Everyone with
access to the site can read every interaction. The
[app plan](app-plan.md#interactions) has the details.

### Reminders and to-dos

`tmReminderRules` holds rules such as "remind the assignee 3 days and 1
day before a consultation's follow-up date, if it is still open". A rule
can remind before a date or a number of days after it. A daily
flow turns the rules into rows in `tmTodos`, and a second daily flow sends
each person one message that lists their to-dos, by email or in Microsoft
Teams. People check to-dos off in the app, and anyone can add a one-time
to-do. The rule screen builds its choices from the list's own columns, so
rules work on custom columns too. These replace flows 286, 300, and 301.

The app also builds to-dos from the rules when a person opens it, so to-dos
work before the flow does. Two other things add a to-do. Saving a referral
adds one for the receiving team or person, and typing `@` and a name in a note
adds one for that person or team.

### Form submissions

Every form submission adds a to-do for the team that runs the program
named on the form, so someone reviews it. Form submissions no longer
create People rows for people TrackMaster does not know. The submission
keeps the sender's name, email, and organization as typed. When the email
matches a person, the flow links them. Otherwise the app's form review
screen lets the team add the person, link the submission to someone
already in TrackMaster, or dismiss it. Senders with an `@umich.edu` or
`@med.umich.edu` email are still added automatically, because the
directory fills in their details. Every submission is saved, whoever sent
it. A submission does not create a referral. A request for membership
reaches the team through the review to-do.

The migration applies the same rule to the past: 60 people that a form
flow added with only an outside email, and that no other list uses, are
not migrated. Their submissions keep the name and email as typed.

### Tracked emails

The email tracker screen is a form that looks like an Outlook message,
with From, To, CC, BCC, a subject, and a formatted message. A team uses it
to record an email it sent. Each email has a status, Draft or Sent outside
TrackMaster. The form has a Send button that is grayed out until
TrackMaster can send email. The status column is there now so that Send
needs no list change later.

Someone types or pastes addresses, UniqNames, and group addresses into
the three lines. When they save, the app expands each team and each group
that has members in TrackMaster, the way Outlook expands a group, and saves one row
in `tmEmailRecipients` for each recipient. One filter then answers whether
a person received a communication. An address that matches nobody still
gets a row, so it can be searched. For a group whose members TrackMaster
does not have, the sender types the number of recipients. The form also
has a Tags box, and it can copy the email's tags to every recipient.

### User interface plan

The new interface is the TrackMaster app: a single-page app made of
scripts, installed through one React Modern Script Editor web part on one
SharePoint page. Each row below is a screen in the app, or a part of one. The
app calls the SharePoint REST service as the person who is signed in, through
the [shared SharePoint library](sharepoint-library.md). The
[app plan](app-plan.md) has the details of the screens, and the
[app's own documentation](app/README.md) describes what is built.

| Screen | Replaces | Main actions |
|---|---|---|
| Home | New | Search for a person, see your to-dos, and open the people you worked with recently. |
| People list | The current People list | Filter people, choose the columns, save a view, and open a person in a split view. |
| Program tracking workspace | Bulk-add flow, milestone copy flow, title and totals flows, L1 to L9 budget columns | Pick a program, and a cycle when the program has them. See applications by status and next step, add one or many by pasting UniqNames or picking schools, check off steps with their dates, numbers, and amounts spent, add budget and expense lines, attach contacts by role, set a follow-up, and end a cycle. The app calculates totals and balances by category each time the screen loads. |
| Program setup | Milestones template on each program | Set a program's type and edit its checklist: step names, order, optional steps, the number or amount a step asks for, and the status a step sets. |
| Teams | Part of flow 285 | Edit a team's leader and members. Saving a team also sets the Primary Team of a new member who has none. |
| Organization directory | Company drop-down, School Affiliation drop-down, empty Organizations list | Browse the hierarchy, see current and past contacts by role, change a principal without editing history, see every application for a school by year. |
| Person profile | Existing people search pages | Show the picture, affiliations, email addresses, assistant and manager, group memberships, events, consultations, and applications in one place. Pick the preferred address and check Do not contact. Editing a directory field by hand locks it. "Update now" asks the flows to update the person, and site owners and team leaders can merge two people who are the same person. |
| Interactions | Comments on list rows | Record a meeting, a phone call, an email, a chat, or a note about one or more people. Fill in a meeting from your Outlook calendar, pin a note, and mention a colleague. |
| My meetings | New | See your past and upcoming Outlook meetings, log one, and read a brief about the people in the next one. |
| Referral form | The Referrals form, flow 253 | Send a person to another team. The team gets a to-do, and the referral closes itself. |
| Consultation form | Standard consultation form, flow 301 | Record a consultation, link it to a project or application, start a project from it, set a follow-up, and get a warning when a member of the providing team is picked as an attendee. |
| Event participants manager | Update Event Participants flows and the four multi-value lookups | Paste UniqNames, mark registered and attended, add speakers and vendors. |
| Mailing lists | New | Build a list of people from groups, tags, and filters. Copy the addresses, download them, or save the people as a group. |
| Add people in bulk, Import, and Grid entry | The bulk import requests and their flows | Add people, events, and consultations from pasted rows, a spreadsheet, or a Zoom report, after a review. |
| Groups and communities | Auto-add columns on the Groups list | See members of any group, and add or change the rules that fill a community. |
| Form review | People created by flows 299 and 302 | Review each new form submission and check off its to-do. For an unknown sender: add the person, link to an existing person, or dismiss. |
| Email tracker | Flow 288 | Record an email on a form like an Outlook message, with To, CC, and BCC lines. Save it as a draft or as sent outside TrackMaster, see each group's members and which addresses matched, and add unmatched U-M people. |
| Taxonomy and tags | The term store and the Enterprise Keywords column | Administrators add, rename, move, merge, and retire research terms, and rename and merge tags. Anyone adds a tag from the Tags box on a form. |
| My to-dos | Reminder emails from flow 286 | See your to-dos and your teams' to-dos, check them off, add a one-time to-do, and choose email or Microsoft Teams for the daily summary. |
| Reminder rules | Flows 286, 300, and 301 | Create and edit reminder rules. Anyone can make rules that remind themselves; team leaders and site owners can make rules for others. |
| Cleanup | New | Set how long rows such as old interactions are kept, and remove the ones that are older. |
| Reports | New | Read a chart and a table with the same numbers, and download them. |
| Calendar | New | See the Events list and the group calendar together, by month, week, or year. |
| Files | Attached files on list rows | Browse, add, open, share, and delete files, and open the files of a record. |
| List setup | A script that was pasted into the browser console | Create the lists on a site, add what is missing, and correct a setting that differs. |
| Site check | New | See what works on this site, such as reading the group calendar, and what to do about the rest. |
| Field settings | New | Show, hide, or rename a field for a team, with no code change. |
| Email address endings | New | Change which organization the app suggests for an email address. |
| Automation requests | New | See the work that the app asked a flow to do, and its status. |
| Migration from TrackMaster 1.0 | New | Copies the current lists to the new lists. It has a check that changes nothing, counts for each list, and a report. |
| Profile settings | New | Each person chooses their text size, theme, and colors. |

The existing People search pages read `SchoolAffiliation` and `Company` from
the old list. The app replaces them, and phase 11 of the
[implementation plan](implementation-plan.md) removes them.

### Team-specific fields

Teams want to track extra fields in some places, and the fields differ by
team. There are two common ways to support that. This design uses the
first and avoids the second.

1. **Real columns with a settings list (chosen).** When a team needs a
   new field, the administrator adds a normal column to the list, then adds
   a row to `tmFieldSettings` that says which team, program type, or
   program sees it, its label, and where it goes on the form. The app
   reads both when the page loads, so no code changes. A site owner changes
   those rows on the Field settings screen. Every field shows to every team
   until someone hides it. The value is a typed column that exports, flows,
   and reports can filter, sort, and total. The
   [data model page](data-model.md#tmfieldsettings-field-settings) has the
   columns and two examples.
2. **Generic user-defined fields (not used).** This design stores
   field definitions in one list and every value as a text row in another,
   one row per item per field. It looks flexible, but:
   - Every value is text, so SharePoint cannot check types, sort numbers and
     dates correctly, or total amounts.
   - Every report and export needs an extra step to turn rows back into
     columns.
   - The values list grows faster than any other list. Ten fields on 2,300
     people is 23,000 rows.
   - Flows, imports, and the migration all need special code for it.

   A single text column holding all extra values as JSON has the same
   problems.

Program steps are rows in their own lists, which can look like the second
design. They are not the same. A step is the same kind of thing in every
program, and every step row has the same typed columns: an order, a due
date, a completed date, and a number. No date or amount is stored as text.

SharePoint content types offer something similar for the standard forms,
but the app replaces those forms, so a settings list is simpler.

The recommended approach has two costs. Lists get wider over time, and the
administrator adds each column, in list settings or later through an
administration screen in the app. When a team stops using a column, hide it
through the settings list instead of deleting it, so its past values stay.

### Flows

The [flow impact page](flow-impact.md) classifies all 66 automations:

- 22 to retire, because the schema, the app, or reminder rules make them
  unnecessary.
- 28 that need logic changes beyond pointing at a new list.
- 15 that only need their list and column references updated.
- 1 generic sub-flow that takes the list name as a parameter and needs no
  change.

Two new daily flows are added: one builds to-dos from the reminder rules,
and one sends each person their daily summary. A third new flow runs the
cleanup rules once a month.

A flow stays only when the work runs on a schedule, starts from something
outside the app, or needs something the browser cannot do. The
[flow impact page](flow-impact.md#flows-that-stay) explains the test.

### Migration

The migration is a screen in the app, "Migration from TrackMaster 1.0". It
copies the data from the current site to a destination site. It is tried on a
test site first, and then run on the current site, which is then both the
source and the destination.

The [migration plan](migration-plan.md) has the rules: reference data, a
reviewed crosswalk from the old drop-down values to organizations, the
mapping of every field, the created and modified dates and authors,
verification counts, cutover, and rollback. Attached files go to the Record
Files library, and each old comment becomes a Note interaction. The past
Automation Requests rows are the one set of data that is not migrated; they
stay in the archive. The
[implementation plan](implementation-plan.md#migration-from-trackmaster-10)
says how the screen works.

### Confirmed decisions

The TrackMaster administrator confirmed these on 2026-11-05:

1. Group membership is a bridge list, `tmGroupMemberships`, with join and
   leave dates, instead of the multi-value lookup on People.
2. The list now shown as "Program Participant Tracking" gets a display
   name. This was "Program Enrollments" on 2026-11-05 and changed to
   "Program Applications" on 2026-11-08 (decision 8).
3. The Events calendar stays exactly as it is, because it cannot be
   customized. Its program choices stay in sync through flow 287, and its
   team categories are edited by hand.
4. The 152 past Automation Requests rows are not migrated.
   `tmAutomationRequests` is created empty so the spreadsheet import flows
   keep working. A JavaScript import page that processes an uploaded
   template may replace those flows later, and then the list can be retired.
   This changed on 2026-12-11: the app replaces the import flows, and the list
   stays, because the app asks a flow for work through it (decisions 119 and
   121).
5. The four managed metadata columns (Tags, Research Areas, Research
   Methodologies and Applications, Population Focus) are added by hand to
   every new list before the migration runs. Tags is the Enterprise
   Keywords site column, renamed to "Tags". This changed on 2026-12-07:
   the new lists have no term store columns (decisions 46 and 47).
6. Budget and expense lines move from the L1 to L9 columns to
   `tmProgramBudgetEntries`, one row per line. Each line has an entry type
   of Budget or Expense and a positive amount, instead of using a negative
   amount for expenses.
7. On People, `PrimaryPI` and `PrimaryLab` are dropped, the MCommunity
   department column is named Department, and the department lookup is
   named Appointing Department.

The TrackMaster administrator confirmed these on 2026-11-08:

8. Team-specific fields use real columns plus the `tmFieldSettings` list,
   as described under [team-specific fields](#team-specific-fields).
9. Program tracking uses one list, Program Applications, with one row per
   applicant per cycle and shared status stages. Program-specific steps
   were date columns in this decision. They became rows in their own
   lists on 2026-12-04 (decision 24).
10. Communities stay in `tmGroups` with a group type, and
    `tmCommunityRules` holds the rules that fill them.
11. On People, `PrimaryTeamEngagement`, `HomePhone`, `FaxNumber`, and
    `Address` are dropped. `Assistant`, `Manager`, `LockedFields`, and
    `StaffNotificationPreference` are added. The social media and profile
    columns use
    their official names, and each holds one account, the main one, as
    listed in MCommunity when it is there. On 2026-12-11,
    `PrimaryTeamEngagement` came back as `PrimaryTeam`, for people on a team
    only (decision 106).
12. Form submissions from unknown outside senders wait for review instead
    of creating People rows.
13. Consultations have no column for staff attendees.
14. `tmReminderRules` and `tmTodos`, with two daily flows, replace flows
    286, 300, and 301.

The TrackMaster administrator confirmed this on 2026-11-09:

15. Managers are entered by hand, because Microsoft 365 at U-M does not
    list them. When a staff member has no manager, their overdue to-dos
    stay in their own daily summary only.

The TrackMaster administrator confirmed these on 2026-12-04:

16. Applications have seven statuses and no Closed status. The 78 Impact
    Grants applications that are Closed today with no recorded decision
    become Declined.
17. No automatic final survey reminder. The 180-day follow-up date from
    flow 295 is removed. Teams set a follow-up date by hand, or the
    administrator adds a reminder rule later.
18. The migration posts each old comment as a new comment on the new item,
    oldest first, with the original author and date at the start of the
    text. The comments are not kept in a text column. Decision 139 replaced
    this on 2026-12-11: each old comment becomes a Note interaction.
19. `City`, `StateProvince`, and `CountryRegion` stay on People.
20. Form flows add a sender to People only when the email ends in
    `@umich.edu` or `@med.umich.edu`. Every submission is saved in
    `tmFormSubmissions` either way.
21. The "Application closing" reminder is one of the four starting rules.
22. Every form submission adds a review to-do for the team that runs the
    program named on the form, whoever sent it.
23. A to-do belongs to one person or one team, never both. A team to-do
    is one row that any member can finish for the team.
24. Program steps are rows, not columns. `tmProgramSteps` holds each
    program's checklist as its program manager wrote it, and
    `tmApplicationSteps` holds one row for each step on each application.
    Every old step is migrated. A shared first step, "Inquired", applies
    to every program.
25. A step can ask for a number, an amount spent, or both. The amount
    spent is an expense row in `tmProgramBudgetEntries` linked to the
    step. Extra money for a school is another budget row. A step can
    appear more than once on an application.
26. The app is the interface, so the design does not depend on SharePoint
    list views.
27. No stored totals. The app calculates counts, sums, balances, and step
    progress. The stored totals on cycles and applications and the two P2P
    count columns are dropped.
28. The app warns and never blocks.
29. Step due dates are typed by hand and start empty.
30. Each program has one of seven types, and field settings can apply to
    a program type.
31. The cycle is optional on an application.
32. Projects are rows in Program Applications under two new programs of
    the type Project: Automation Projects and Code Publishing. A
    consultation and a publication can link to a project or application.
33. A flow stays only when the work runs on a schedule, starts outside
    the app, or needs something the browser cannot do. Flows 285, 294,
    295, 297, and 298 are retired, which makes 18. Flow 285 stays after all,
    because it sets Primary Team when someone changes a team directly in the
    list (decision 106).
34. Do not contact is the checkbox on People and nothing else. The Do Not
    Contact List is not migrated, and a reason goes in the person's Notes.
35. Each email address of a person is a row in `tmPersonEmails`, and an
    address can belong to one person only. The preferred address is plain
    text on the person.
36. No list has a Person or Group column. A column that names a person is
    a lookup to `tmPeople`. `TeamsAccount` on People and the member
    accounts column on Teams are dropped. Teams and groups keep their
    MCommunity group and their Teams account as email addresses. On
    2026-12-07, `TeamsAccount` on People came back, and it is a Person column
    (decision 55).
37. People that a form flow added with only an outside email are not
    migrated when no other list uses them. Their form submissions keep
    the name and email as typed. That is 60 people today.
38. The email tracker has no open or click rates. Its recipients are rows
    in `tmEmailRecipients`, filled by the app from the picked groups and
    the pasted addresses. The way someone enters recipients changed on
    2026-12-07 (decisions 48 and 49).
39. A project has no column for result links. Its results are added as
    publications that point to it.
40. Flows 288, 289, and 291 are retired, which makes 21.

The TrackMaster administrator confirmed these on 2026-12-05:

41. The daily flows can add a person to a group again after someone
    removes them in TrackMaster, and that is intended. MCommunity groups
    are managed in MCommunity and synced to TrackMaster, and communities
    are filled by their rules. A group membership row has no marker that
    keeps a person out.
42. The registrant and attendee counts on an event stay as stored
    numbers, because a person can enter an event with only the counts and
    no list of attendees. Calculate Totals Automatically on the event
    decides which. When it is checked, the app shows the lists of
    registrants and attendees and sets the counts from them. When it is
    not checked, a person types the counts and the app does not show the
    lists.
43. Athletes Connected and Campus Mind Works have the type Other program.
44. Automation Projects and Code Publishing start with no team, no
    program manager, and no projects, because both programs are new. The
    administrator fills in the team and the program manager later.
45. The migration treats a person as added by a form flow when their
    People row was created within 10 minutes of their first form
    submission. This is the test that decision 37 uses.

The TrackMaster administrator confirmed these on 2026-12-07:

46. Research terms and tags leave the term store. `tmTaxonomy` holds the
    three research term sets as trees, and `tmTags` holds the tags. They
    are two lists so that SharePoint permissions let only administrators
    change the taxonomy while anyone adds a tag.
47. A term or a tag on a record is a row in `tmTaxonomyLinks` or
    `tmTagLinks`, not a value in a column. The row names the record by
    list name and item ID.
48. The email tracker screen is a form like an Outlook message, with From,
    To, CC, BCC, a subject, a formatted message, and a Tags box. An email
    has a status: Draft or Sent outside TrackMaster. The form has a Send
    button that is grayed out until TrackMaster can send email. Pictures
    in the message get no special handling.
49. Email recipients are rows. When someone saves a sent email, the app
    expands each group that has members in TrackMaster and saves one row
    per recipient, with the line, the address as typed, and the group. An
    address that matches nobody still gets a row. Flow 288 stays retired.
50. `TeamsAccount` stays on People as a plain text address, the same as on
    Teams and Groups. It holds the person's Michigan Medicine account
    address. The app builds the picture address and the Teams chat link
    from it. Decision 55 changed this for People.
51. Flow 292 changes to write tag rows, which makes 25 flows to change
    and 2 that need no change.
52. Teams and Groups stay two lists. The columns they both have use the
    same internal names, such as `Leader`, `SharedDrive`, and `Calendar`,
    so the app uses one form layout for both.
53. Someone can type a team's address on the email form. The app expands
    it to the people in the team's Team Members column and the team's
    leader, and not the faculty leads. Expanding a group also adds the
    group's leader. No list changes for this.
54. `tmTags` keeps the setting that lets a staff member change only the
    tags they added. Administrators can change anyone's tags.
55. `TeamsAccount` on People stays a Person column, as it is today.
    Flows 248, 275, and 270 then keep the steps that read and write it,
    and the column formatting keeps the picture and the hover card.
    `TeamsAccount` on Teams and Groups stays a text address, because it
    names a Microsoft Teams group and not a person.
56. Every person with a Michigan Medicine account has that account's
    address as a Michigan Medicine row in `tmPersonEmails`. That makes
    3,822 email rows after the migration.
57. `tmEvents` keeps the display name Event Summary, which the list has
    today. The Events calendar cannot be renamed, and SharePoint allows
    only one list with a name on a site.
58. On People, `PrimaryInvestigator` and `StudyTeamMember` are dropped
    too. They are Yes for 4 and 3 people today, and no flow reads them.
59. The People column that says how a staff member gets the daily
    message is `StaffNotificationPreference`, shown as "Notification
    Preference (Staff Only)". It was `DailySummary` before.

Decisions 60 to 210 came while the TrackMaster app was planned, phase 1 of it
was built, and phase 2 was started. Each one is here in a short form. The
[app plan](app-plan.md#decisions-confirmed-on-2026-12-08) has the full text
and the reasons. A decision that a later one changed says so.

The TrackMaster administrator confirmed these on 2026-12-08:

60. The migration is tried on a separate site and then run on the current
    site. Decision 128 replaced the two scripts of this decision with a
    screen in the app.
61. Saved filters and views are rows in a new list, `tmSavedViews`. A person
    keeps a view to themselves or shares it with a team or with everyone.
62. The app builds to-dos from the reminder rules, as well as the daily flow.
    Both use the same match key, so no to-do is added twice.
63. Spreadsheet-style entry adds new rows only, after a review. It never
    changes rows that exist.

The TrackMaster administrator confirmed these on 2026-12-09:

64. The migration is built second, right after the foundation of the app.
65. The repository has a local test page and tools for automated checks.
66. The app may include open-source libraries, and a build step prepares the
    files to upload. The libraries are SheetJS, Tabulator, and Apache ECharts.
67. Every attendee in a Zoom report who has an email address starts checked to
    add. For an outside address, a person types a name first.
68. The screens that are on this page and were not in the request for the app
    stay in the plan.
69. There is no separate screen for the group calendar. See decision 71.
70. The app suggests an organization from a list of email address endings.
71. One calendar shows the events of the Events list and of the group
    calendar. Group calendar events are read only.
72. The email address endings are rows in a new list, `tmEmailDomains`.
73. Each library is its own file, and the app loads it when a screen first
    needs it. The page refers to one script only.
74. The app reads and writes Excel files with SheetJS Community Edition.
75. Whether list screens use Tabulator is decided before phase 3. Decision 136
    answers it.

The TrackMaster administrator confirmed these on 2026-12-10:

76. One button, "Add interaction", replaces "Add a consultation". A type
    other than Consultation saves to a new list, `tmInteractions`. Decision 96
    adds Referral.
77. A second new list, `tmInteractionPeople`, has one row for each person on an
    interaction.
78. An interaction form takes an email, a calendar item, or a document that a
    person drops on it.
79. A meeting has a Calendar button that lists the person's own Outlook
    meetings.
80. An email is saved with its current message only, without the earlier
    messages below it.
81. Everyone with access to the site can read every interaction and note.
82. A note can be pinned to the top of a person's screen.
83. A flow may later add emails from a shared mailbox. The lists are ready for
    it.
84. The app does not use Outlook tasks or Microsoft To Do.
85. Consultations keep their Notes column. A closer link with OneNote is a
    possible later feature.
86. Site owners and team leaders can merge two people who are the same person.
87. Each person screen shows the person's last contact, and lists of people can
    be filtered on it.
88. The search box can also search the text of interactions and of
    consultation notes.
89. A My meetings screen lists a person's meetings, with a brief about each
    attendee of an upcoming one.
90. The consultation form has the same Calendar button as a meeting.
91. Interactions are kept for 2 years by default. Site owners set cleanup rules,
    and the app and a monthly flow remove the rows those rules find.
92. Every delete puts the row in the site's recycle bin. No list has a column for
    deleted rows.
93. When a person asks to be removed, TrackMaster keeps their data. Do not
    contact is the way to stop contacting them.
94. Typing `@` in an interaction or in a consultation's Notes mentions a person
    or a team. Each mention adds a to-do.
95. A "Message in Teams" button opens a chat with a draft message, which the
    person sends.
96. Referrals stay for reporting. Saving one adds a to-do for the receiving team
    or person, and the app closes the referral at once.
97. Form submissions no longer create referrals, so flow 305 is retired.

The TrackMaster administrator confirmed these on 2026-12-11:

98. The migration sets every referral to Completed and adds no to-do for it.
99. The app is built in design direction A, with a sidebar on the left.
100. The sidebar has Home, People, Peer-to-Peer, Consultations, Events, Programs,
     Calendar, Files, Reports, and More, and Settings for site owners.
101. A main record opens as a full page, something related to it opens in a
     side panel, and adding something opens a dialog.
102. A list screen shows in full width or in a split view. Each person chooses.
103. In full width, the Reports button opens a menu of the reports.
104. Each staff member chooses a default team. Decision 124 replaced this.
105. Each screen keeps the filters a person used last, until they reset them or
     close the browser.
106. People keeps the Primary Team Engagement column under the name Primary Team,
     only for people who are on a team. It decides who gets notifications and
     assignments. This changes decision 11.
107. A Files screen shows the site's document libraries.
108. Sharing a file uses SharePoint's own Share dialog.
109. The Files screen has a Sync button, and the calendar has a "Connect to
     Outlook" button.
110. Reports that people build themselves are a later feature.
111. Home has a greeting, a large search box, the person's to-dos, recent people,
     and shortcuts.
112. The files of a record are in a document library, Record Files, and not
     attached to the row.
113. The daily summary lists a team to-do for the people whose Primary Team it
     is, and always for the team leader.
114. Every list of people starts with the same nine columns.
115. One action, "Update now", asks the flows to update a person's directory
     details and publications.
116. A site owner can refresh the publications of every person of one contact
     type.
117. The app's forms start from the sections of the current forms.
118. Another process with its own steps and status can be added later without
     rebuilding the shared parts.
119. The app asks a flow for work by adding a row to Automation Requests, which
     flow 162 reads. So the list stays, which changes decision 4.
120. An Automation requests screen shows each request and its status.
121. The app's import screens replace the bulk imports that flows do today.
122. Every field shows to every team to start with. A site owner can hide one for
     a team on the Field settings screen.
123. The app never shows System Version and System Flow.
124. Each staff member has a current team, which the whole app uses. It replaces
     the default team of decision 104.
125. The app has no "Alert me".
126. The app is built in this order: the shell, then Home and Settings, then
     People.
127. A List setup screen creates the lists and brings them up to date.
128. A screen in Settings, "Migration from TrackMaster 1.0", copies the data from a
     source site to a destination site.
129. Each phase has one branch and one pull request. Decisions 172, 179, and 191
     changed this.
130. `create-lists.js` is removed once List setup works.
131. A list or a column is created under its internal name, and then gets its
     display name.
132. The migration can copy the events of the Events calendar to another site.
     That is off to start with.
133. List setup adds the starting rows only when a site owner checks a box.
134. The source address of the migration starts with the site the app is open on.
     The destination address starts empty.
135. A file in `tests/` has the names and types of the current site's columns, for
     checking the migration's rules. It has no rows.
136. The app uses Tabulator for a table where it fits.
137. Excel files from the app need no bold text or colors.
138. Icons come from Bootstrap Icons, with their SVG code in the app's source.
139. The migration turns each old comment into a Note interaction. Comments are
     turned off on the new lists. This replaces decision 18.
140. `README.md` credits each library and Bootstrap Icons.
141. The app's screens are built with Preact, written as plain function calls.
142. The repository builds Preact into one plain script file and keeps the file.
143. The app calls SharePoint through a shared library, `spdev.js`.
144. A SharePoint development skill has the rules for code that calls SharePoint.
145. `README.md` credits Jeremy Gluskin and Shelley Boa as contributors.
146. The choices that came with Preact are confirmed, such as a screen being a
     Preact component named `view`.
147. The choices about the shared library are confirmed.
148. The current team is kept in the browser and starts from Primary Team.
     Automation Requests has the Failed status and the Result column.
149. The versions of TrackMaster and of the library are set by hand. The build
     works out a build code from every file it reads.
150. The build writes `spdev.js` from checkpoint 1.2 on.
151. The automated checks use Playwright, axe, and the test runner of Node.js, and
     GitHub Actions run them.
152. Every library is added in its newest release on that day, wherever possible.
153. There is one stand-in for SharePoint, in `src/spdev/tests/`.
154. `build-files.txt` lists the source files that the build joins, and both build
     scripts write the same bytes.
155. The comment at the top of `trackmaster.html.txt` has short installing steps.
156. `TrackMaster.data.recycle` takes the version of the row. Decision 174 changed
     how it removes the row.
157. The signed-in person's account, picture, and site owner answer come from
     SharePoint in the ways that the SharePoint skill names.
158. When the sign-in ends during a long job, the job stops with a message and is
     safe to start again.
159. An error's message has the status only. SharePoint's own text never goes to the
     browser console.
160. One request has a time limit of 90 seconds, which a caller can change.
161. A short console script tried the shared library on the test site.
162. A person's choices are kept in the browser, for each site and each person.
163. The browser's address shows `#tm/` and then the address of the screen.
164. The entry of a screen also has an icon, an order, and, when it is not built
     yet, its phase.
165. In phase 1, More and Settings list their entries as links.
166. The sidebar has no headings, and its top shows the name TrackMaster and the
     site's title.
167. A button makes the sidebar narrow.
168. The messages "TrackMaster has no screen at this address." and "Only site
     owners can open this screen." have a "Go to Home" link.
169. One command starts the local test page. The parts page is never in `dist/`.
170. `.gitignore` keeps the data workbook and the installed tools out of the
     repository.
171. The shared library keeps the GNU General Public License v3.0 or later.
172. Phase 1 has four branches and four pull requests. Decision 191 added a fifth.

The TrackMaster administrator confirmed these on 2026-12-14 and 2026-12-15:

173. The choices of checkpoint 1.2 stay as they were built, apart from decisions
     174 to 177.
174. The app removes a row by checking its version and then moving it to the
     recycle bin.
175. The test for Full Control allows one permission to be missing, which SharePoint
     takes away on a site with no custom scripts.
176. The console script prints statuses, counts, and yes or no answers only.
177. The signed-in person's picture comes from SharePoint's own picture page.
178. Two tries of checkpoint 1.2 are dropped.
179. Before each later phase, the developer proposes its branches and pull requests,
     and the administrator chooses.
180. The build refuses a list of checksums that starts with a byte order mark.
181. A message that needs help ends with "contact your administrator".
182. A message says that only for a problem the person cannot fix themself.
183. The choices of checkpoints 1.3 and 1.4 stay as they were built.
184. The button of decision 167 says "Collapse sidebar" or "Expand sidebar".
185. The app has two themes, Calm and Layered. Everyone starts with Calm.
186. The app has eight color palettes, and each one works with both themes.
187. The app uses dark colors while the person's computer is in dark mode. A person
     can turn this off.
188. Each person chooses their theme and colors in Profile settings.
189. The app fills the browser window when it opens. Everyone can exit full screen,
     and a site owner can choose "Edit this page".
190. The SharePoint skill has patterns for an internal site, an internal app, and an
     external site.
191. The look and full screen have their own branch and pull request.
192. SharePoint's Copilot button stays visible above the app and works.

The TrackMaster administrator confirmed these on 2026-12-16:

193. The choices made while the look and full screen were built stay as they are.
194. The documentation of the app has its own folder, `docs/app/`. At the release of
     TrackMaster 2.0, its pages move up and replace the pages that are out of date.
195. The choices made while checkpoint 1.5 was written stay as they are. Flow 285
     stays with one job, which changes decision 33.
196. Flow 273 adds a system note instead of a comment. A system note is a type of
     interaction that only flows add. It can be about any record, such as a
     person, a consultation, or an event. No one can pin it, and the cleanup
     removes it after 2 years.
197. Phase 2 of the app has six pull requests: one for checkpoint 2.1, one for
     2.2, one for 2.3 and 2.4, one for 2.5, one for 2.6 and 2.7, and one for 2.8
     and 2.9. This changes decision 129 for phase 2.
198. The choices of checkpoint 2.1, List setup, are confirmed before it is built.
     List setup turns comments off on the new lists, and a new list keeps its
     internal name as its display name while an old list has the name.
199. The choices made while List setup was built stay as they are.
200. "Remove empty lists" is taken out of List setup when phase 3 or phase 4 is
     built.

The TrackMaster administrator confirmed these on 2026-12-17:

201. More has a link to the site's recycle bin, which opens SharePoint's own page
     in a new tab. A screen in TrackMaster takes its place in phase 3.
202. The text of the app is 12.5% larger. This size is called Medium.
203. Each person chooses their text size in Profile settings, with a slider that
     has three notches on each side of Medium.
204. Site check does not try to read a flow's run from Power Automate. Phase 11
     looks at it again.
205. Site check has eight rows: the lists, the directory, a token for Microsoft
     Graph, its permissions, the site's group, the group calendar, the person's
     own calendar, and their picture.
206. The site owner types a colleague's email address to test the directory, and
     sees the details it gives. The app does not keep them.
207. The app asks Microsoft Graph for the signed-in person's picture only when
     SharePoint's own picture does not load.
208. The six choices of the text size stay as they are.
209. The nine choices of Site check stay as they are.
210. The recycle bin screen is checkpoint 3.7.

### Open decisions

No decision about the data model is open. The
[implementation plan](implementation-plan.md#open-points-of-phase-2) lists the
points that are open for phase 2 of the app.

### Risks

- The organization crosswalk is a human review step. About 180 distinct
  values from two drop-downs become rows in `tmOrganizations` and
  `tmUmSchools`, and some are near duplicates ("Mill Creek Middle School" and
  "Millcreek Middle School", two spellings of Washtenaw International High
  School). The migration must not run until the crosswalk is approved.
- Version history cannot be copied through the REST API. The old lists stay
  as a read-only archive so history is not lost.
- An old comment becomes a Note interaction with its own date and author. Its
  author needs a row in People, so the migration saves no comment until each
  author has one.
- The SharePoint list view lookup threshold is 12 lookup-type columns per
  query. `tmProgramApplications` has nine lookups and `tmConsultations`
  has eight, and Created By and Modified By count as two more. App
  queries and flows on those lists should select only the columns they
  need.
- A term or tag row names its record by list name and item ID, not by a
  lookup. SharePoint does not remove those rows when someone deletes the
  record directly in its list. The app removes them when someone deletes
  the record in the app.
- The Events calendar keeps its own Tags column in the term store, so a
  search by tag in the app does not find calendar events.
- Reminder rules and field settings refer to columns by internal name. If
  a column is renamed or deleted, its rules and settings stop matching. The
  build to-dos flow logs each rule whose column no longer exists, and the
  administrator should hide columns instead of deleting them.
- Dropped columns, such as Mailing Address with 1,458 values, stay only in
  the archive lists and the final JSON export. So do the values of Primary
  Team Engagement for people who are not on a team, and the 60 people who are
  not migrated.
- An email address can belong to one person only. One address is on three
  people today, and the administrator has to fix that in the old list
  before the live run.
- Totals are calculated, not stored. A report that reads the total
  awarded, the total spent, or the cycle counts from the old lists has to
  add up `tmProgramBudgetEntries` and count `tmProgramApplications`
  instead. Expenses are positive numbers in the new list and negative
  today. Counts come from the new status stages, so they can differ from
  the old ones. Where they differ, the migration keeps the old numbers in
  the cycle's notes.
- Interactions and notes can mention a person's health or a student. Everyone
  with access to the site can read them. The
  [risks in the app plan](app-plan.md#risks) say what to ask the privacy
  office.
- The app's logic runs only when people edit through the app. An edit
  made directly in a SharePoint list skips it. For example, an application
  added that way gets no steps. The new lists stay out of the site
  navigation, and an application with no steps has a button that adds
  them.
- SharePoint saves one row at a time. A save that writes several rows,
  such as a step and its expense, can stop partway. The app says which
  part it did not save and lets the person try again.
- `tmApplicationSteps` grows by 16 to 19 rows for each new application in
  a program with a checklist, and `tmEmailRecipients` grows by 600 to
  1,200 rows for each tracked email. Their filter columns are indexed, so
  both can grow past 5,000 rows.
- Flows must be turned off during the final migration pass, and the
  re-pointed flows must be tested on the new lists before being turned on.

### Files in this repository

- `docs/data-model.md`: target lists and columns.
- `docs/erd.md`: entity relationship diagrams of the target lists.
- `docs/organizations-and-schools.md`: organization and P2P design.
- `docs/flow-impact.md`: automation checklist.
- `docs/migration-plan.md`: migration steps and REST details.
- `docs/app-plan.md`: every screen of the app, with the full text of decisions
  60 to 210.
- `docs/implementation-plan.md`: the order in which the app is built.
- `docs/sharepoint-library.md`: the shared library that sends the app's
  requests to SharePoint.
- `docs/app/`: the documentation of the app, for the people who use, install,
  and change it.
- `src/app/parts/lists.js`: the new lists and their columns, as the List setup
  screen of the app creates them.
- `src/lists/<List name>/`: current schema exports (`schema.xml`,
  `fields.csv`), column formatting under `columns/`, and views under
  `views/`. Calculated column formulas and column formatting are copied from
  here when the new lists are created.
- `src/site-assets/TrackMaster-Export.js` and `TrackMaster-Import.js`: the
  tools that export and import the lists of the current site.
- `src/site-assets/TrackMaster-People-Search-*.js`: the current People search
  pages, which the app replaces.

### Conclusion

With this design, each list holds one kind of thing, relationships are real
lookups or bridge rows, the app does the multi-list editing that flows used
to do, and users can set up their own reminders. Read the [target data model](data-model.md) next, then the
[migration plan](migration-plan.md).

### Additional resources

- [Target data model](data-model.md)
- [Entity relationship diagrams](erd.md)
- [Organizations, schools, and Peer-to-Peer](organizations-and-schools.md)
- [Power Automate flow impact](flow-impact.md)
- [Data migration plan](migration-plan.md)
- [TrackMaster app plan](app-plan.md)
- [TrackMaster app implementation plan](implementation-plan.md)
- [Shared SharePoint library](sharepoint-library.md)
- [TrackMaster app documentation](app/README.md)
- [TrackMaster knowledge base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846)
- [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)

[Back to project README](../README.md)
