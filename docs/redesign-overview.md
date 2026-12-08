<!--
This file is part of TrackMaster
docs/redesign-overview.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-08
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

- Changing document libraries, site pages, or navigation beyond pointing them
  at the new lists.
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
  child `tmEmailRecipients`, and `tmFormSubmissions`.
- App settings, reminders, and to-dos: `tmFieldSettings`,
  `tmReminderRules`, and `tmTodos`.
- Research terms and tags: `tmTaxonomy` and `tmTags`, with the link lists
  `tmTaxonomyLinks` and `tmTagLinks` that put a term or a tag on a record.
- Administration: `tmAutomations`, `tmAutomationRequests` (created empty),
  and `tmDigitalAssets`.

Every new list also has `LegacyKey`. No new list has a term store column:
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
- **Primary team is gone.** Staff team membership comes from the Teams
  list, which already handles a person on two teams. For everyone else,
  community groups show which cores work with a person.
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

### Reminders and to-dos

`tmReminderRules` holds rules such as "remind the assignee 3 days and 1
day before a consultation's follow-up date, if it is still open". A rule
can remind before a date or a number of days after it. A daily
flow turns the rules into rows in `tmTodos`, and a second daily flow sends
each person one message that lists their to-dos, by email or in Microsoft
Teams. People check to-dos off in the app, and anyone can add a one-time
to-do. The rule screen builds its choices from the list's own columns, so
rules work on custom columns too. These replace flows 286, 300, and 301.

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
it. The migration applies the same rule to the past: 60 people that a form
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
SharePoint page. Each row below is a screen in the app. The app uses the
same browser-session REST approach as the existing export, import, and
people search tools under `src/site-assets/`.

| Screen | Replaces | Main actions |
|---|---|---|
| Program tracking workspace | Bulk-add flow, milestone copy flow, title and totals flows, L1 to L9 budget columns | Pick a program, and a cycle when the program has them. See applications by status and next step, add one or many by pasting UniqNames or picking schools, check off steps with their dates, numbers, and amounts spent, add budget and expense lines, attach contacts by role, set a follow-up, and end a cycle. The app calculates totals and balances by category each time the screen loads. |
| Program setup | Milestones template on each program | Set a program's type and edit its checklist: step names, order, optional steps, the number or amount a step asks for, and the status a step sets. |
| Teams | Flow 285 | Edit a team's leader and members. |
| Organization directory | Company drop-down, School Affiliation drop-down, empty Organizations list | Browse the hierarchy, see current and past contacts by role, change a principal without editing history, see every application for a school by year. |
| Person profile | Existing people search pages | Show the picture, affiliations, email addresses, assistant and manager, group memberships, events, consultations, and applications in one place. Pick the preferred address and check Do not contact. Editing a directory field by hand locks it. |
| Consultation form | Standard consultation form, flow 301 | Record a consultation, link it to a project or application, start a project from it, set a follow-up, and get a warning when a member of the providing team is picked as an attendee. |
| Event participants manager | Update Event Participants flows and the four multi-value lookups | Paste UniqNames, mark registered and attended, add speakers and vendors. |
| Groups and communities | Auto-add columns on the Groups list | See members of any group, and add or change the rules that fill a community. |
| Form review | People created by flows 299 and 302 | Review each new form submission and check off its to-do. For an unknown sender: add the person, link to an existing person, or dismiss. |
| Email tracker | Flow 288 | Record an email on a form like an Outlook message, with To, CC, and BCC lines. Save it as a draft or as sent outside TrackMaster, see each group's members and which addresses matched, and add unmatched U-M people. |
| Taxonomy and tags | The term store and the Enterprise Keywords column | Administrators add, rename, move, merge, and retire research terms, and rename and merge tags. Anyone adds a tag from the Tags box on a form. |
| My to-dos | Reminder emails from flow 286 | See your to-dos and your teams' to-dos, check them off, add a one-time to-do, and choose email or Microsoft Teams for the daily summary. |
| Reminder rules | Flows 286, 300, and 301 | Create and edit reminder rules. Anyone can make rules that remind themselves; team leaders and site owners can make rules for others. |
| Migration console | New | Runs the migration plan in dry-run and live mode, with per-list counts and a downloadable log. |

The existing People search scripts read `SchoolAffiliation` and `Company`
as text. They need a small update to read the new lookups.

### Team-specific fields

Teams want to track extra fields in some places, and the fields differ by
team. There are two common ways to support that. This design uses the
first and avoids the second.

1. **Real columns with a settings list (chosen).** When a team needs a
   new field, the administrator adds a normal column to the list, then adds
   a row to `tmFieldSettings` that says which team, program type, or
   program sees it, its label, and where it goes on the form. The app
   reads both when the page loads, so no code changes. The value is a
   typed column that exports, flows, and reports can filter, sort, and
   total. The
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

- 21 to retire, because the schema, the app, or reminder rules make them
  unnecessary.
- 25 that need logic changes beyond pointing at a new list.
- 18 that only need their list and column references updated.
- 2 generic sub-flows that take the list name as a parameter and need no
  change.

Two new daily flows are added: one builds to-dos from the reminder rules,
and one sends each person their daily summary.

A flow stays only when the work runs on a schedule, starts from something
outside the app, or needs something the browser cannot do. The
[flow impact page](flow-impact.md#flows-that-stay) explains the test.

### Migration

The [migration plan](migration-plan.md) is written so a developer can
implement it as JavaScript that runs in the browser against the SharePoint
REST API, the same way the export and import tools work. It covers list
creation order, reference data seeding, a reviewed crosswalk from the old
drop-down values to organizations, per-list field mappings, how to preserve
created and modified dates and authors, attachments, comments, verification
counts, cutover, and rollback. The past Automation Requests rows are the one
set of data that is not migrated; they stay in the archive.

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
    listed in MCommunity when it is there.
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
    text. The comments are not kept in a text column.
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
    295, 297, and 298 are retired, which makes 18.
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

### Open decisions

None. The TrackMaster administrator closed the last four on 2026-12-05, as
decisions 41 to 44.

### Risks

- The organization crosswalk is a human review step. About 180 distinct
  values from two drop-downs become rows in `tmOrganizations` and
  `tmUmSchools`, and some are near duplicates ("Mill Creek Middle School" and
  "Millcreek Middle School", two spellings of Washtenaw International High
  School). The migration must not run until the crosswalk is approved.
- Version history cannot be copied through the REST API. The old lists stay
  as a read-only archive so history is not lost.
- SharePoint sets the author and date of every new comment, so migrated
  comments show the account that ran the migration and the migration date.
  The plan puts the original author and date at the start of each
  comment's text, and posts the comments oldest first so they stay in
  order.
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
- Dropped columns, such as Mailing Address with 1,458 values and Primary
  Team Engagement with 858, stay only in the archive lists and the final
  JSON export. So do the 60 people who are not migrated.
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
- `src/lists/<List name>/`: current schema exports (`schema.xml`,
  `fields.csv`), column formatting under `columns/`, and views under
  `views/`. Calculated column formulas and column formatting are copied from
  here when the new lists are created.
- `src/site-assets/TrackMaster-Export.js` and `TrackMaster-Import.js`: the
  browser-based tools whose REST helpers the migration script should reuse.
- `src/site-assets/TrackMaster-People-Search-*.js`: scripts that need the
  small lookup update described above.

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
- [TrackMaster knowledge base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846)
- [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)

[Back to project README](../README.md)
