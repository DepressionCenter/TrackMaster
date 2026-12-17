<!--
This file is part of TrackMaster
docs/migration-plan.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-16
Summary: Step-by-step plan for migrating TrackMaster data from the current lists to the new tm lists through the SharePoint REST API, with field mappings and verification.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Data migration plan

[Back to project README](../README.md)

This page describes how to move every row from the current TrackMaster
lists into the new lists defined in the [target data model](data-model.md)
without losing data. It is written so a developer can implement it as
JavaScript that runs in the browser against the SharePoint REST API, in the
same way as the existing export and import tools in `src/site-assets/`. It
covers preparation, list creation, reference data, the migration order, the
field-by-field transforms, verification, cutover, and rollback.

### Principles

1. Never modify or delete a source row. The old lists become a read-only
   archive after cutover.
2. Every target row has a `LegacyKey`. Each run looks up the target row
   by `LegacyKey` first and updates it if it exists, so the script can be
   rerun after a failure or to pick up late edits.
3. Dry-run mode performs every read and transform and writes nothing. It
   produces the same counts and the same log as a live run.
4. Reference data (teams, programs, schools, organizations) is created
   before the rows that point at it. Lookups from teams, groups, and
   programs to people are filled after the people exist.
5. Logs contain item IDs, list names, counts, and error text. They never
   contain names, emails, phone numbers, or free-text field values.
6. The script runs under a site collection administrator account using the
   browser session, so no app registration is needed. It stores its ID maps
   and logs as JSON files in the `AutomationFiles` library under a
   `Migration` folder, which only administrators can read.

### Prerequisites

- A test site, or a copy of the production site, where the whole plan is run
  first. The existing export and import tools can recreate the current
  lists on a test site.
- The organization crosswalk reviewed and approved (see
  [organizations page](organizations-and-schools.md#seeding-organizations-from-current-values)).
- All Power Automate flows turned off for the final live pass.
- A fresh JSON extract of every source list at the start of the final pass,
  saved in the `Migration` folder, so counts can be compared later.

### Phase 0: prepare

1. Extract every source list to JSON with all fields, including lookup IDs
   (`<Column>Id`), multi-value lookup ID arrays, the taxonomy hidden fields
   (`TaxKeywordTaxHTField` and the three research taxonomy hidden fields),
   `Created`, `Modified`, `AuthorId`, `EditorId`, and attachment file names.
   The export tool already does most of this.
2. Generate the organization crosswalk draft from the distinct `Company` and
   `SchoolAffiliation` values on People, with people counts, using the rules
   on the organizations page. Save it as a CSV in the `Migration` folder.
3. Have the administrator review and approve the crosswalk. The migration
   refuses to run while any row has an empty `action`.
4. Parse the `MilestonesTemplate` HTML table on each program and the
   `Milestones` HTML table on each tracking row, and save the result as
   JSON. Each table row is one step. The first cell is the step name,
   `Date Completed` is the completed date, and `Notes` is the note. The
   P2P template has two more columns, `Data to Ask` and `Response`. Then
   write `Migration/steps-summary.csv` with one row per program and step
   name, and these columns: `program_short_name`, `position`,
   `step_name`, `application_count` (how many tracking rows have the
   step), `completed_count` (how many have a date for it), and
   `note_count` (how many have a note). The administrator checks these
   counts before the live run. The file has no dates and no note text.

5. Write `Migration/application-status.csv` with the count of tracking rows
   for each pair of old `Status` and `ApprovalStatus` values and the new
   status each pair maps to under the
   [status rules](#tmprogramapplications-from-programparticipanttracking),
   so the administrator can check the mapping before the live run.
6. Read the three research term sets from the term store and save them as
   `Migration/taxonomy.json`, with each term's GUID, name, term set, and
   parent GUID. Each term store column names its term set in its
   `TermSetId` property, which
   `/_api/web/lists/getbytitle('People')/fields/getbyinternalnameortitle('ResearchAreas')`
   returns. Read the top terms of a set with
   `/_api/v2.1/termStore/sets/<set id>/children`, and the terms under a
   term with `/_api/v2.1/termStore/sets/<set id>/terms/<term id>/children`.
   Repeat until no term has children. These addresses have the same form
   as the Microsoft Graph term store addresses. Try them in the first dry
   run. If the site refuses them, read the site's hidden
   `TaxonomyHiddenList` instead. Its `IdForTerm` column has the term's
   GUID, and its `Path1033` column has the term's path with the names
   separated by colons. That list has only the terms that a record uses.

### Phase 1: create the lists

The List setup screen of the app does this phase, except steps 6 and 7.
[Set up the lists](app/how-to/set-up-the-lists.md) says how to run it. It
also sets the two list permissions in step 4, so the administrator does not
set them by hand. It saves no `lists.json` for step 7, because the app finds
each list by its address. The steps below describe how the lists are created.

List setup does four more things that the steps below do not describe. It
creates the [Record Files library](data-model.md#record-files), it turns off
attached files and comments on the new lists, and it gives staff Read on
`tmCleanupRules`. The
attachment steps later on this page still copy each file to the new row.
Phase 2 of the [app plan](app-plan.md#phases) changes them to copy each
file into the record's folder in that library.

Create every list in the [rename map](data-model.md#list-rename-map). Create
the lists without lookup columns, then add lookup columns once all lists
exist. `tmAutomationRequests` and `tmTodos` are created like the others but
start empty.

1. Create the list with its internal name as the title so the URL is
   `/Lists/tmOrganizations`, then change the title to the display name.
   Request: `POST /_api/web/lists` with
   `{"__metadata":{"type":"SP.List"},"BaseTemplate":100,"Title":"tmOrganizations"}`,
   then `POST /_api/web/lists/getbytitle('tmOrganizations')` with headers
   `X-HTTP-Method: MERGE` and `IF-MATCH: *` and body
   `{"__metadata":{"type":"SP.List"},"Title":"Organizations"}`.
2. Create non-lookup columns with
   `POST /_api/web/lists/getbytitle('<display name>')/fields/createfieldasxml`,
   passing the field schema XML with the internal name as `Name`,
   `StaticName`, and `DisplayName`. Check the internal name in the answer.
   Then give the column its display name with a second request that changes
   its `Title` (decision 131). Copy calculated formulas,
   validation formulas, defaults, and choice options from
   `src/lists/<List>/schema.xml` and `fields.csv`, changing column
   references to the new internal names.
3. Create lookup columns the same way with `Type="Lookup"` or
   `Type="LookupMulti" Mult="TRUE"`, `List="{target list GUID}"`, and
   `ShowField="Title"`. Read the target GUID from
   `/_api/web/lists/getbytitle('<name>')?$select=Id`.
4. Do not add term store columns. The new lists have none, so nothing in
   this phase is added by hand to every list. Create `tmTaxonomy`,
   `tmTags`, `tmTaxonomyLinks`, and `tmTagLinks` like the other lists.
   Create the `Term` and `Tag` lookups on the two link lists with
   `Indexed="TRUE"` and `RelationshipDeleteBehavior="Restrict"`, so
   SharePoint refuses to delete a term or a tag that is on a record. Then
   the administrator sets the permissions of two lists by hand. On
   `tmTaxonomy`, stop inheriting permissions and give staff Read. On
   `tmTags`, give staff Contribute, and in the list's advanced settings
   choose "Create items and edit items that were created by the user".
5. Set indexes and uniqueness from the
   [indexes table](data-model.md#indexes-and-uniqueness) by updating the
   field with `Indexed` and `EnforceUniqueValues`.
6. Apply column formatting JSON from `src/lists/<List>/columns/` where the
   column still exists. The app does not use list views, so recreate only
   the views under `src/lists/<List>/views/` that the administrator still
   wants for checking data. Views that only existed for Power Automate
   (`zSystem-*`, `zPowerAutomate*`) are not recreated. The `DisplayName`
   formatting on People reads the old `Email` column. Change it to read
   `PreferredEmail` before applying it, or leave it out.
7. Save the list GUIDs and entity type names
   (`ListItemEntityTypeFullName`) to `Migration/lists.json` for the later
   phases.

### Phase 2: seed reference lists

| Order | Target | Source | Notes |
|---|---|---|---|
| 1 | tmUmSchools | AppointingSchools | Copy rows. Fill `Aliases` from the crosswalk rows with action `um_school`. |
| 2 | tmUmDepartments | Department | Copy rows. Resolve `field_1` to a `tmUmSchools` ID by exact name, then alias. Log unmatched IDs and leave `UmSchool` empty for the reviewer. |
| 3 | tmOrganizations | crosswalk | Pass one creates every row with action `organization`. Pass two sets `ParentOrganization` by resolving `parent_name`. `LegacyKey` is `People.Company:<value>` or `People.SchoolAffiliation:<value>`; aliases are stored in `Aliases`, one per line. |
| 4 | tmTeams | Teams List | Copy rows without the three People lookups. |
| 5 | tmPrograms | Programs | Copy rows. `ShortName` from the text in parentheses in the title, or the full title when there are none. `TrackingMode` = Organizations for the P2P program, People otherwise. `ProgramType` from the [program types table](data-model.md#program-types). Then add two new programs, Automation Projects and Code Publishing, with `ProgramType` = Project, `TrackingMode` = People, and `LegacyKey` = `Default:<program title>`. The administrator fills in their team and program manager. |
| 6 | tmProgramSteps | Programs `MilestonesTemplate` | See [program steps](#tmprogramsteps-from-the-milestones-templates). |
| 7 | tmGroups | Groups | Copy rows without `Leader`. `GroupType` = MCommunity when `Sync` is Yes, Community when `Programs` or `Teams` has a value, otherwise Manual. Set `IsCenterMembershipGroup` on the group whose ID matches the environment variable. |
| 8 | tmCommunityRules | Groups `ProgramsId` and `TeamsId` | See [community rules](#tmcommunityrules-from-groups). |
| 9 | tmConsultationTypes | Services | Copy rows; resolve `Program` and `ProvidedBy` through the ID maps. |
| 10 | tmReminderRules | none | Create the four default rules listed in the [data model](data-model.md#tmreminderrules-reminder-rules), with `LegacyKey` = `Default:<rule name>`. |
| 11 | tmFieldSettings | none | Create the five starting rows for the Project type listed in the [data model](data-model.md#tmfieldsettings-field-settings), with `LegacyKey` = `Default:<column>:<program type or All>`. |
| 12 | tmTaxonomy | `Migration/taxonomy.json` from phase 0 | See [taxonomy and tags](#tmtaxonomy-and-tmtags-from-the-term-store). |
| 13 | tmTags | The Tags values on the old lists | See [taxonomy and tags](#tmtaxonomy-and-tmtags-from-the-term-store). |

Each step writes an ID map file `Migration/map-<target>.json` of the form
`{"<source id>": <target id>}`. Organizations map by value instead:
`Migration/map-organizations.json` has `{"Company:<value>": <id>,
"SchoolAffiliation:<value>": <id>}`, and `Migration/map-umschools.json` has
`{"SchoolAffiliation:<value>": <id>}`.

### Phase 3: migrate people

Source: People (2,303 rows). Target: tmPeople, for every person except the
ones described under
[people who are not migrated](#people-who-are-not-migrated). That leaves
2,243 people today.

1. Create each person with every non-lookup column, `Organization`,
   `UmSchool`, and `AppointingDepartment`. These columns are not copied:
   `PrimaryPI`, `PrimaryLab`, `PrimaryInvestigator`, `StudyTeamMember`,
   `HomePhone`, `FaxNumber`, `Address`, `_SysProfile`, the calculated `Email`,
   `AdditionalEmail1`, `AdditionalEmail2`, and the four term store
   columns, whose values become link rows in phase 5.
   `PrimaryTeamEngagement` is not copied here either. Step 6 uses it for
   people who are on a team. The new
   `PreferredEmail` takes the value of the old calculated `Email` when that
   value is an email address, and stays empty otherwise. `TeamsAccount`
   is a Person column in both lists. Write `TeamsAccountId` with the same
   site user ID, because the new list is on the same site. 1,424 people
   have an account today. `Assistant`,
   `Manager`, and `LockedFields` start empty. `StaffNotificationPreference`
   starts as Email. The U-M
   directory does not list managers, so the administrator enters them on
   the person screen after cutover.
2. `Organization` resolution, in this order: if `SchoolAffiliation` maps to
   an organization (a K-12 school), use it; otherwise if `Company` maps to
   an organization, use it; otherwise leave empty and log the item ID.
3. `UmSchool` resolution: if `SchoolAffiliation` maps to a U-M school by
   name or alias, use it; otherwise leave empty.
4. `Department` takes the old `Department` choice value as text.
   `AppointingDepartment` takes the mapped `Department0Id`.
5. `IsCenterMember` is Yes when the old `Group_x0020_MembershipId` array
   contains the center membership group ID.
6. After all people exist, patch `Leader`, `FacultyLeads`, and
   `TeamMembers` on tmTeams, `Leader` on tmGroups, and
   `ProgramManager` on tmPrograms through the People map. Then fill
   `PrimaryTeam` for each person who is a member, leader, or faculty lead of
   a team. Use the person's old `PrimaryTeamEngagement` value when that is a
   team they are on. Otherwise use the team they are on, and for a person on
   two teams the active team that comes first by name. Leave it empty for
   everyone else. The report lists the row number of each person on two
   teams, so the administrator can check them.
7. For each person, migrate attachments and comments as described in the
   REST section.
8. Save `Migration/map-accounts.json`, which maps each site user ID in the
   old `TeamsAccountId` column to the new People ID. Later phases use it to
   turn Person columns such as `Assignee` and `Sender` into lookups to
   tmPeople. Every account in those columns matches a person today. If one
   does not at the final run, leave the lookup empty and log the item ID.
9. Do not contact: `DoNotContact` copies as it is. For each row in the old
   Do Not Contact List, find the person through `LinkedPeople`, set
   `DoNotContact` to Yes, and add "Do not contact: " and the row's reason
   to the person's `Notes`, unless the notes already have it. The list has
   one row today, and that person's box is already checked. If a row has
   no linked person, log its item ID so the administrator can check the
   box by hand.

#### People who are not migrated

Form flows used to add a People row for every sender. The migration leaves
out a person from those flows when all of these are true:

1. A form flow added the person. The person is the `Submitter` of at least
   one form submission, and the People row was created within 10 minutes
   of the person's first submission.
2. Every address the person has is an outside address. None ends in
   `@umich.edu` or `@med.umich.edu`.
3. No other list uses the person. The person is in no group, and no lookup
   names them on consultations, events, program tracking, publications,
   referrals, the email tracker, the Do Not Contact List, teams, groups,
   programs, or automation requests.

For each form submission of such a person, the migration leaves
`Submitter` empty and fills `SubmitterName`, `SubmitterEmail`, and
`SubmitterOrganization` from the person's name, address, and company. The
submission still shows who sent it.

Today a form flow added 96 people. 62 of them have only outside addresses,
and no other list uses 60 of those. The migration leaves out those 60
people and keeps the typed details on their 60 submissions. The other 2
stay. The dry run writes the item IDs of the people it leaves out to
`Migration/people-not-migrated.json`, so the administrator can check the
list before the live run. Their rows stay in the archive list.

### Phase 4: bridge lists for people

| Target | Source | Rule |
|---|---|---|
| tmPersonEmails | People `UniqName`, `PreferredEmail`, `AdditionalEmail1`, `AdditionalEmail2` | See [person emails](#tmpersonemails-from-people). |
| tmGroupMemberships | People `Group_x0020_MembershipId` | One row per person per group ID. `Source` = Migration. `JoinedDate` = `CenterMembershipJoinDate` for the center group when present, otherwise the migration date. `LegacyKey` = `People:<person id>:Group:<group id>`. |
| tmOrganizationContacts | People with contact type Peer-to-Peer Partner | When `JobTitle` contains "Principal" (not "Assistant Principal") create a Principal row; when it contains "Counselor" create a Counselor row. `Organization` is the person's organization. `StartDate` empty. `LegacyKey` = `People:<person id>:Role:<role>`. |

### Phase 5: activity lists

Migrate in this order so lookups resolve. Each list uses the generic
copy-with-map routine: copy scalar columns by the mapping tables below,
resolve lookups through the ID maps, then migrate attachments and
comments. The routine does not copy the four term store columns. The last
step of this phase turns their values into link rows.

| Order | Target | Source | Lookups resolved through |
|---|---|---|---|
| 1 | tmEmailTracker | EmailTracker | Accounts, Teams, Programs |
| 2 | tmEmailRecipients | EmailTracker `EmailRecipientsPeopleId` | EmailTracker, People |
| 3 | tmProgramCycles | ProgramSummary | Programs, EmailTracker |
| 4 | tmProgramApplications | ProgramParticipantTracking | Cycles, People, Organizations, EmailTracker, Accounts |
| 5 | tmProgramApplicationContacts | derived | Applications, People |
| 6 | tmApplicationSteps | `Milestones` table on each tracking row | Applications, Program Steps, Programs, Cycles |
| 7 | tmProgramBudgetEntries | L1 to L9 columns | Applications |
| 8 | tmConsultations | Engagement History | People, ConsultationTypes, EmailTracker, Teams, Programs, Accounts |
| 9 | tmEvents | Event Attendance | Programs |
| 10 | tmEventParticipants | Registrants, Attendees0, Speakers, Vendors | Events, People |
| 11 | tmPublications | Publications | People, Consultations, Programs, EmailTracker |
| 12 | tmCitations | Citations | Publications |
| 13 | tmReferrals | Referrals | People, Teams, Accounts |
| 14 | tmFormSubmissions | FormSubmissions | People, Programs, Teams |
| 15 | tmAutomations | AutomationFlows | none |
| 16 | tmDigitalAssets | Shared Digital Assets Tracker | Teams, Accounts |
| 17 | tmTaxonomyLinks and tmTagLinks | The four term store columns on every migrated list | Taxonomy, Tags, and the ID map of every migrated list |

"Accounts" is the accounts map from phase 3, which turns a Person column
into a lookup to tmPeople. The Do Not Contact List is not migrated as a
list. Phase 3 moves its one row onto the person.

The 152 rows in `AutomationRequests` are not migrated. They are logs of past
imports, and they stay in the archive. `tmAutomationRequests` starts empty.

### Field mapping details

Columns with the same internal name and type copy as is. Only transforms
and renames are listed. Projected columns (`X_x003a_Y`) are never copied.

#### tmProgramCycles from ProgramSummary

- `FinalFollowUpDate` to `FeedbackSurveyDate`.
- `RelatedEmailId` to `RelatedEmailsId` through the EmailTracker map.
- `Title` is recomputed as `<ShortName> <Cycle>`; the old title is kept in
  the log if it differs.
- `ApplicantsCalculated`, `ParticipantsCalculated`, `TotalAwardCalculated`,
  `_hiddenProgram`, `_hiddenProgramID` are not copied.
- `ApplicantsCount`, `ParticipantsCount`, `TotalAwardAmount`,
  `AverageAwardAmount`, and `AcceptanceRate` are not copied, because the
  app calculates them. After the applications and budget entries exist,
  calculate the applicants, recipients, and total award for each cycle
  from the migrated rows, using the rules in the
  [data model](data-model.md#tmprogramcycles-program-cycles). Where any of
  the three differs from the old value, add one line to the cycle's
  `Notes`, such as "Recorded before the migration: 42 applicants, 12
  recipients, $180,000.00 awarded." On a rerun, skip a cycle whose notes
  already have that line. Today the applicant count differs on 4 of the
  16 cycles: 3 have a count that does not match their tracking rows, and
  1 has a count but no tracking rows.

#### tmProgramSteps from the milestones templates

- One row per table row that has a step name in each program's
  `MilestonesTemplate`, in table order. Today that is 48 rows: 15 for
  Impact Grants, 18 for Research Incubator, and 15 for P2P. The other 17
  templates have no step rows.
- `Title` = the step name exactly as written. `Program` through the
  Programs map. `StepOrder` = 10 times the row's position, so 10, 20, 30,
  and so on. `LegacyKey` = `Programs:<program id>:Step:<position>`.
- `IsOptional` = Yes when the step name starts with "(Optional)". That is
  six steps today.
- For the P2P program, set `NumberLabel`, `HasExpense`, and
  `ExpenseCategory` on the ten steps in the
  [P2P step table](data-model.md#tmprogramsteps-program-steps), matched
  by position.
- `SetsStatus` starts empty on every step.
- Add the shared step "Inquired" with no program, `StepOrder` = 0, and
  `LegacyKey` = `Default:Inquired`.

#### tmProgramApplications from ProgramParticipantTracking

- `ProgramCycleId` through the Cycles map; `Program` from the cycle's
  program.
- `ParticipantId` to `ApplicantId` through the People map. When the
  program's tracking mode is Organizations, also set `Organization` from
  the person's organization, and keep `Applicant` as well so the historical
  link to the principal is not lost. The app shows the person as an
  application contact with role Primary contact.
- `Status` comes from the old `Status` and `ApprovalStatus`, checked in
  this order:

  | Old values | New `Status` | Rows today |
  |---|---|---|
  | `ApprovalStatus` = Rejected, or `Status` = Rejection Activities in Progress | Declined | 72 |
  | `ApprovalStatus` = Dropped / Withdrawn / Canceled | Withdrawn | 1 |
  | `ApprovalStatus` = Approved / Awarded / Selected and `Status` = Closed or Completed - Final Survey Pending | Completed | 7 |
  | `ApprovalStatus` = Approved / Awarded / Selected, any other `Status` | Accepted | 24 |
  | `Status` = Expressed Interest | Inquiry | 0 |
  | `Status` = Pre-Application / LOI Submitted or Application Submitted | Applied | 0 |
  | `Status` = Reviewing Application or Approval Activities in Progress | Under review | 0 |
  | `Status` = Project Activities in Progress or Closure Activities in Progress | Accepted | 0 |
  | `Status` = Completed - Final Survey Pending | Completed | 0 |
  | `Status` = Closed with no `ApprovalStatus` | Declined | 78 |

  A pair that matches no row stops the run with the item ID, so nothing is
  given a status by guesswork.

  The 78 rows in the last line are Impact Grants applicants from the 2023,
  2024, and 2025 cycles who were not funded. All 78 were added in one
  import in November 2025, with no application date, closed date, or
  budget lines. The administrator confirmed on 2026-12-04 that they become
  Declined, which gives 150 Declined rows in all.
- `LegacyStatus` = the old `Status` and `ApprovalStatus` joined with "; ",
  such as "Closed; Rejected", or the `Status` alone when `ApprovalStatus`
  is empty.
- `PrimaryContactId`, `ReferredById` through the People map.
- `AssigneeId` through the accounts map, so `Assignee` points to a person.
- `MentorsCount` and `ParticipantsCount` are not copied. Both are empty or
  zero on all 182 rows today. If a row has a value at the final run, log
  the item ID so the administrator can enter the number on the matching
  step.
- `TotalAwardAmount`, `TotalExpenseAmount`, and `TotalBalanceAmount` are
  not copied, because the app calculates them from the budget entries.
  Verification compares the old values with sums of the migrated budget
  entries.
- `Milestones` is not copied to the application. Each row of the table
  becomes a row in `tmApplicationSteps`, as described below.
- `ProjectName` starts empty.
- `RelatedEmailId` to `RelatedEmailsId`.
- Rating and likes columns are not copied.

#### tmProgramApplicationContacts

- For each application whose program is organization-tracked and whose old
  `ParticipantId` is set, one row with `Person` = that person and
  `Role` = Primary contact. `LegacyKey` =
  `ProgramParticipantTracking:<id>:Participant`.
- For each application with `PrimaryContactId` set, one row with role
  Primary contact if not already created.

#### tmApplicationSteps from the milestones tables

- One row per table row that has a step name in each tracking row's
  `Milestones` table, in table order. Today that is 2,742 rows: 1,320 for
  Impact Grants and 1,422 for Research Incubator. Eleven Impact Grants
  applications and the four Psych Tank applications have a table with no
  step rows, so they get no steps.
- `Title` = the step name exactly as written. `Application` through the
  Applications map. `Program` and `ProgramCycle` from the application.
- `ProgramStep` = the row in `tmProgramSteps` for the application's
  program with the same step name, and `StepOrder` from that row. Every
  step name in the tracking rows matches its program's template today. If
  one does not match at the final run, add a program step for it with
  `Active` = No, use that row, and log the program and step position.
- `CompletedDate` from `Date Completed`. When the cell has text that is
  not a date, leave `CompletedDate` empty, put the cell text at the start
  of `Notes`, and log the item ID.
- `Notes` from `Notes`. `ReportedNumber` from `Response` when the table
  has that column and the cell is a number. No tracking row has that
  column today. `DueDate` starts empty.
- `LegacyKey` = `ProgramParticipantTracking:<id>:Step:<position>`.
- The shared "Inquired" step is not added to migrated applications,
  because the old data has no inquiry date.

#### tmProgramBudgetEntries

- For n in 1 to 9: create a row when `LnItem` is not empty or `LnAmount` is
  not zero. Skip the default row where `LnItem` = "Budget Allocation" and
  `LnAmount` = 0 and `LnCategory` = General.
- `Title` = `LnItem`, or "Budget line n" when the item is empty.
- `EntryType` = Expense when `LnAmount` is negative, otherwise Budget. A
  zero amount becomes Budget and is logged by item ID for review.
- `Amount` = the absolute value of `LnAmount`.
- `Category` = `LnCategory`, or General when it is empty. `EntryDate` =
  `LnDate`.
- `LegacyKey` = `ProgramParticipantTracking:<id>:L<n>`.
- `Step` starts empty. No old line points to a step.
- Check: for each application, the sum of `SignedAmount` equals the old
  `TotalBalanceAmount`, and the sum per category equals the old balance
  column for that category, such as `FoodBalance` for Food and Snacks.

#### tmConsultations from Engagement History

- `RecipientId` to `AttendeesId`; `Date` to `ConsultationDate`;
  `ServicesReceivedId` to `ConsultationTypeId`; `Notebook` to
  `NotebookLink`; `ExternalGrants` to `Funding`; `FundingTerm` to
  `FundingTermMonths`; `RelatedEmailId` to `RelatedEmailsId`.
- `Team` and `Program` from the consultation type's team and program.
- `Application` starts empty. No old consultation points to an
  application.
- `AssigneeId` through the accounts map.

#### tmEvents and tmEventParticipants from Event Attendance

- `Video` to `EventRecording`; `Expenses` to `CenterExpenses`; `Cost` to
  `TotalCost`.
- For each event, build a map of person ID to flags from the four arrays:
  `RegistrantsId` sets `Registered`, `Attendees0Id` sets `Attended`,
  `SpeakersId` sets `Role` = Speaker, `VendorsId` sets `Role` = Vendor.
  Everyone else gets `Role` = Participant. One row per person per event.

#### tmEmailTracker and tmEmailRecipients from EmailTracker

- `SenderId` through the accounts map. `Notes` to `Outcomes`, `TagsSync`
  to `CopyTagsToRecipients`, and `EmailDisplayName` to `DisplayName`.
- `EmailStatus` = Sent outside TrackMaster on every migrated email. All 7
  have a date sent.
- `EmailRecipients` to `ToRecipients`. The old list has one box for
  recipients, so its text goes on the To line. `CcRecipients` and
  `BccRecipients` start empty.
- `GroupRecipients`, `PeopleCount`, `NewPeopleCount`, `EmailOpenRate`, and
  `EmailClickRate` are not copied. `GroupRecipients` and the two rate
  columns are empty on all 7 rows.
- For each person ID in `EmailRecipientsPeopleId`, one row in
  `tmEmailRecipients` with `SentEmail` = the email and `Person` through
  the People map. `RecipientLine`, `Address`, and `Group` stay empty,
  because the old list did not record them. `LegacyKey` =
  `EmailTracker:<email id>:<person id>`. Today that is 4,872 rows from 7
  emails.

#### tmTaxonomy and tmTags from the term store

Taxonomy, from `Migration/taxonomy.json`:

- Create the rows one level at a time, starting with the terms that have
  no parent, so every parent exists before its children.
- `Title` = the term's name. `TermSet` = Research Areas, Research
  Methodologies and Applications, or Population Focus. `ParentTerm`
  through the taxonomy map. `Active` = Yes.
- `LegacyKey` = `TermStore:<term GUID>`. Save
  `Migration/map-taxonomy.json` as `{"<term GUID>": <id>}`.
- Every term in the three sets is migrated, including the ones that no
  record uses. Records use 115 terms today.

Tags, from the `TaxKeyword` values in the phase 0 extract:

- Collect each different `TermGuid` with its `Label` from every migrated
  list. That is 249 tags today.
- `Title` = the label. `LegacyKey` = `Keyword:<term GUID>`. Save
  `Migration/map-tags.json` as `{"<term GUID>": <id>}`.
- `Title` is unique. If two keywords have the same label, create the
  first one, point both GUIDs to it in the map, and log both GUIDs. No two
  keywords share a label today.
- A keyword that only the Events calendar uses is not created.

#### tmTaxonomyLinks and tmTagLinks

Run this after every other list in this phase, because a link row needs
the new item ID of its record.

- For each migrated row, read the values of `ResearchAreas`,
  `ResearchMethodologies`, `Populations`, and `TaxKeyword` from the phase
  0 extract. Each value has a `TermGuid`.
- For each value, create one row: `Term` or `Tag` through the taxonomy or
  tags map, `ListName` = the internal name of the new list, and `ItemId`
  = the new item ID from that list's ID map.
- `LegacyKey` = `<source list>:<source item id>:<column>:<term GUID>`,
  such as `People:412:TaxKeyword:<term GUID>`.
- A value whose GUID is in neither map gets no row, and the script logs
  the source list and item ID.
- The Events calendar is not migrated, so the tags on its events stay
  where they are.

Today this gives 955 rows in `tmTaxonomyLinks` and 1,904 rows in
`tmTagLinks`:

| Source list | Research terms | Tags |
|---|---|---|
| People | 169 | 1,549 |
| Engagement History | 618 | 193 |
| Event Attendance | 72 | 51 |
| ProgramParticipantTracking | 96 | 0 |
| Programs | 0 | 31 |
| Referrals | 0 | 32 |
| Citations | 0 | 24 |
| Publications | 0 | 9 |
| Services | 0 | 7 |
| EmailTracker | 0 | 3 |
| Teams List | 0 | 3 |
| Groups | 0 | 2 |
| Total | 955 | 1,904 |

#### tmPersonEmails from People

For each migrated person, collect these values, trim them, and make them
lowercase:

- The UniqName followed by `@umich.edu`, or the UniqName itself when it
  already has an `@` in it. 233 outside people have an email address as
  their UniqName today.
- `PreferredEmail`, `AdditionalEmail1`, and `AdditionalEmail2`.
- The address of the account in `TeamsAccount`. Read it with
  `$select=TeamsAccount/EMail&$expand=TeamsAccount`.

Then create one row in `tmPersonEmails` for each different address:

- `Title` = the address. `Person` through the People map.
- `EmailType` = U-M when the address ends in `@umich.edu`, Michigan
  Medicine when it ends in `@med.umich.edu`, and Other for every other
  address.
- `LegacyKey` = `People:<person id>:<source column>`, such as
  `People:412:AdditionalEmail1`.
- A value that is not an email address gets no row, and the item ID is
  logged. Seven values are like that today.
- An address can belong to one person only. One address is on three
  people today. The dry run lists the item IDs of people who share an
  address, and the administrator fixes them in the old list before the
  live run. In the live run, the first person keeps the address, the
  others do not get that row, and their item IDs are logged.

Today this gives 3,822 rows: 1,963 U-M, 1,424 Michigan Medicine, and 435
Other. These counts take each account's address to be the UniqName
followed by `@med.umich.edu`, which is the address flow 248 searches
for. The extract has the account's site user ID and not its address, so
the dry run shows the real counts. 174 people already have that address
in one of the other columns, and they get one row for it.

#### tmCommunityRules from Groups

Today, flow 281 fills a community from each program in the group's
`Programs` column with four kinds of people, and from each team in its
`Teams` column with consultation recipients. The migration writes the same
behavior as rules, so the communities keep the same members:

- For each program in `ProgramsId`, four rules with `Program` = that
  program: Consultations, Events, Program applications, and Group members.
  `AttendedOnly` and `AcceptedOnly` are No, and `MonthsToLookBack` is empty.
- For each team in `TeamsId`, one Consultations rule with `Team` = that
  team.
- `LegacyKey` = `Groups:<group id>:Program:<program id>:<rule type>` or
  `Groups:<group id>:Team:<team id>:Consultations`.

The 4 community groups have 11 program values and 4 team values today, so
the migration creates 48 rules. The Publicity part of flow 281 has no
rules, because the Publicity list is not migrated.

Current members of community groups are copied in phase 4 with `Source` =
Migration. The community flow never removes those rows, so no one leaves a
community because of the migration.

#### tmPeople from People

See phase 3. `TeamsAccount` keeps its name and stays a Person column.
Renames: the calculated `Email`
to `PreferredEmail` as plain text, `State_x002f_Province` to
`StateProvince`,
`Country_x002f_Region` to `CountryRegion`, `MREID` to `MichiganExperts`,
`ORCID` to `OrcidId`, `Scopus` to `ScopusAuthorId`, `Twitter` to
`XTwitter`, `Job_x0020_Rank` to `JobRank`, `LastEventAttndanceDate` to
`LastEventAttendanceDate`, `Internal_x0020_speaker_x003f_` to
`InternalSpeaker`, `External_x0020_Speaker_x003f_` to `ExternalSpeaker`,
`Earned_x0020_Media_x003f_` to `EarnedMedia`, `_SysVersion` to
`SysVersion`, `_SysFlow` to `SysFlow`.

Profile and social media values are trimmed and otherwise copied as they
are, with one exception: an ORCID iD stored as a link, such as
https://orcid.org/0000-0002-1825-0097, keeps only the iD. One value has a
link today. The script logs, by item ID, any ORCID iD that does not match
the 0000-0000-0000-0000 pattern, any Scopus Author ID that is not all
digits, and any value that looks like more than one account. None do
today.

#### Other renames

- tmTeams: `Team_x0020_Drive` to `SharedDrive`, `Team_x0020_WebPage` to
  `WebPage`, `Team_x0020_Calendar` to `Calendar`,
  `MCommunity_x0020_Group` to `McommunityGroup`, and `Team_x0020_Leader`
  to `Leader`. `Teams` to `TeamsAccount` as text: read the account's
  email address with `/_api/web/getuserbyid(<TeamsId>)?$select=Email`.
  `TeamMembersAccounts` is not copied.
- tmGroups: `Group_x0020_Leader` to `Leader`, `MCommunity_x0020_Group`
  to `McommunityGroup`, `Teams_x0020_Account` to `TeamsAccount` as the
  account's email address, read the same way as for tmTeams,
  `Group_x0020_Drive` to `SharedDrive`, `Group_x0020_WebPage` to `WebPage`,
  `Meeting_x0020_Schedule` to `MeetingSchedule`, `GroupDisplayName` to
  `DisplayName`. `Sync`, `Programs`, and `Teams` are not copied; they
  become `GroupType` and community rules.
- tmPrograms: `Program_x0020_Manager` to `ProgramManager`.
- tmUmDepartments: `Prefixes` to `McommunityPrefixes`; `field_1` resolved
  to `UmSchool`.
- tmConsultationTypes: `ProvidedBy` to `Team`, `Summary` to `Description`.
- tmFormSubmissions: `RequestMembership` to `MembershipRequested`.
  `ReviewStatus` = Linked when the submitter is migrated (105 rows today)
  and empty otherwise, so old submissions do not appear as new inquiries.
  `SubmitterName`, `SubmitterEmail`, and `SubmitterOrganization` start
  empty, except on the 60 submissions of
  [people who are not migrated](#people-who-are-not-migrated), where they
  hold the person's name, address, and company.
- tmReferrals and tmDigitalAssets: `AssigneeId` through the accounts map.
- tmPublications: the new `Applications` column starts empty.
- tmPublications, tmProgramCycles, tmProgramApplications, tmConsultations:
  `RelatedEmail` to `RelatedEmails`.
- tmDigitalAssets: `AssetID` to `AssetId`.

### REST details

The following patterns cover every write the migration needs. Reuse the
request digest, fetch, and paging helpers from
`src/site-assets/TrackMaster-Export.js`.

Reading source rows:

- `GET /_api/web/lists/getbytitle('People')/items?$select=*,Group_x0020_Membership/Id&$expand=Group_x0020_Membership&$top=5000`,
  following `d.__next` until it is absent. Keep each request under 12
  lookup columns in `$select` and `$expand` or SharePoint returns a
  threshold error. Lookup IDs are also available without `$expand` as
  `<Column>Id`, which is enough for the migration.
- Term store values come back on the column as a list of objects, each
  with a `Label` and a `TermGuid`. They are also in a hidden note field,
  for example `TaxKeywordTaxHTField`, as `Label|GUID;Label|GUID`.

Creating or updating a target row:

- Find an existing row with
  `GET .../items?$filter=LegacyKey eq '<key>'&$select=Id`. Update it with
  `POST .../items(<id>)` and `X-HTTP-Method: MERGE`, or create with
  `POST .../items`. The body uses the entity type of the new list, which a
  read of the list gives as `ListItemEntityTypeFullName`, for example
  `{"__metadata":{"type":"SP.Data.TmPeopleListItem"}, ...}`.
- Single lookup: `"OrganizationId": 12`. Multi-value lookup:
  `"AttendeesId": {"__metadata":{"type":"Collection(Edm.Int32)"},"results":[3,7]}`.
- Person columns: the new lists have none. An old Person value becomes a
  lookup to tmPeople through the accounts map, such as `"AssigneeId": 412`
  with the People ID. `AuthorId` and `EditorId` are still site user IDs.
  The new lists live in the same site, so those IDs are reused as they
  are. If the target is a different site, call
  `POST /_api/web/ensureuser` with the login name first.
- Multi-choice: `"GrantFeatures": {"__metadata":{"type":"Collection(Edm.String)"},"results":["Pilot"]}`.
- URL column: `"Website": {"__metadata":{"type":"SP.FieldUrlValue"},"Url":"https://example.org","Description":"example.org"}`.
- Dates: ISO 8601 strings in UTC as returned by the source read.
- Research terms and tags: the new lists have no term store columns. Each
  value becomes a row in `tmTaxonomyLinks` or `tmTagLinks`, such as
  `{"TermId": 31, "ListName": "tmPeople", "ItemId": 412}`.

Preserving created and modified metadata:

- After the row exists, call
  `POST .../items(<id>)/ValidateUpdateListItem` with form values for
  `Created`, `Modified`, `Author`, and `Editor`. People are passed as
  `[{"Key":"i:0#.f|membership|<login>"}]`, and dates as strings in the
  site's regional format, such as `11/5/2026 2:03 PM`. Test on one item
  first and confirm the values in the list before relying on it. Set
  `bNewDocumentUpdate` to false. The login name comes from
  `/_api/web/getuserbyid(<AuthorId>)?$select=LoginName`.
- Do this last for each row, after its attachments and comments. Adding an
  attachment changes `Modified` and `Editor`, and adding a comment may too.
- Version history cannot be copied. The archive keeps it.

Attachments:

- `GET .../items(<old id>)/AttachmentFiles` lists file names and server
  relative URLs. `GET /_api/web/GetFileByServerRelativeUrl('<url>')/$value`
  downloads the bytes. `POST .../items(<new id>)/AttachmentFiles/add(FileName='<name>')`
  with the bytes as the body uploads them. Skip when a file with the same
  name already exists on the target row.

Comments:

Decision 139 of the [app plan](app-plan.md#decisions-confirmed-on-2026-12-11)
replaces this part. The migration turns each old comment into a Note
interaction and posts no comments. The "Read" and "Mentions" steps below
still apply. Phase 2 of the build rewrites the others, as the
[implementation plan](implementation-plan.md#migration-steps) says.

The earlier rule was that the migration posts each old comment as a new
comment on the new item, so people see them in the comments pane as they
do today.

- Read: `GET .../items(<old id>)/Comments` returns each comment's `text`,
  `author` (name and email), `createdDate`, and `mentions`. Follow the
  next-page link until every comment is read, then sort by `createdDate`,
  oldest first. The JSON extracts do not include comments, so this read
  runs against the old lists during the migration.
- Post: `POST .../items(<new id>)/Comments` with the body
  `{"__metadata":{"type":"Microsoft.SharePoint.Comments.comment"},"text":"<text>"}`.
  For one item, post one comment at a time and wait for each response
  before sending the next, so the comments keep their order. Do not put
  comments in a batch request. Different items can run in parallel.
- Text: start each comment with the original author and the original date
  and time in the site's time zone, then the original text, such as
  `Jane Doe, Mar 2, 2025 2:15 PM: Sent the budget template.`
- Mentions: in the old text, a mention is a placeholder such as
  `@mention{0}` that points to an entry in `mentions`. Replace each
  placeholder with `@` and the person's name as plain text, and do not
  send a `mentions` array. SharePoint emails every person in that array,
  and nobody should get an email for an old comment.
- Author and date: SharePoint sets the author to the account running the
  migration and the date to the time of posting. The comments endpoint has
  no documented way to set either one. On the first dry run, test it once:
  post a test comment with `createdDate` and `author` in the body, then
  read it back. If SharePoint kept both values, send them on every
  comment and leave out the author and date at the start of the text. If
  not, which is the expected result, keep the text format above.
- Reruns: before posting to an item, read the comments it already has.
  Skip an old comment when the new item has a comment with the same text.
- Errors: if SharePoint refuses a comment, such as one that is too long
  once the author and date are added, write the item ID and the full
  comment to the log and go on to the next comment. The administrator can
  paste those by hand.
- Likes on comments are not copied.

Throttling and batching:

- SharePoint Online returns HTTP 429 or 503 with a `Retry-After` header
  under load. Honor it, retry with backoff, and keep concurrency at a small
  fixed number (four parallel requests is a safe starting point).
- `POST /_api/$batch` can group up to 100 creates in one request, which
  speeds up tmPeople and the bridge lists. Batching is an optimization, not
  a requirement.
- Expect the full live run to take a few hours for the current volumes
  (about 2,200 people, 4,900 email recipients, 2,900 term and tag rows,
  2,700 application steps, 2,600 email addresses, 1,300 group memberships,
  450 publications, and several hundred event participant rows).

### Phase 6: verification

Run after every dry run and after the live run. Save the report to the
`Migration` folder.

1. Row counts: for each source list, the number of source rows equals the
   number of target rows with a `LegacyKey` from that list. For derived
   lists, the expected count is computed from the source (for example the
   sum of the sizes of the four participant arrays, deduplicated per event).
   `AutomationRequests` and the Do Not Contact List are left out, since
   they are not migrated. For People, the target count is the source count
   minus the people listed in `Migration/people-not-migrated.json`.
2. Lookup resolution: for each lookup column, the number of source rows
   with a value equals the number of target rows with a value, and every
   unresolved source value is listed by item ID.
3. Organization coverage: the number of people with `Organization` or
   `UmSchool` set compared with the number that had `Company` or
   `SchoolAffiliation`, with the difference listed by item ID.
4. Totals: for each application, the sum of its migrated Budget entries
   equals the old `TotalAwardAmount`, the sum of its Expense entries equals
   the absolute value of the old `TotalExpenseAmount`, and the per-category
   sums equal the seven old balance columns. For each cycle, the
   calculated applicants, recipients, and total award are compared with
   the old `ApplicantsCount`, `ParticipantsCount`, and `TotalAwardAmount`.
   They can differ, because the counts now come from the new status
   stages. Each difference is listed for review and written to the
   cycle's notes, instead of failing the run.
5. Statuses: the number of applications with each new status equals the
   count in `Migration/application-status.csv`.
6. Program steps: the number of `tmProgramSteps` rows equals the number of
   step rows in the templates, plus one for "Inquired". For each program
   and step in `Migration/steps-summary.csv`, the number of
   `tmApplicationSteps` rows equals `application_count`, the number with a
   completed date or with date text moved to the notes equals
   `completed_count`, and the number with a note equals `note_count`.
7. Community rules: each current community group has one Consultations
   rule per team in its old `Teams` column and four rules per program in
   its old `Programs` column.
8. Attachments and comments: for each item, the number of attachments and
   the number of comments match the old item. Comments that SharePoint
   refused are listed from the log.
9. People and addresses: every migrated person with at least one valid
   address has a `PreferredEmail` that is one of their rows in
   `tmPersonEmails`. No address appears twice. Every person checked as do
   not contact in the old list is checked in the new one. The number of
   `tmEmailRecipients` rows equals the total number of IDs in the old
   `EmailRecipientsPeopleId` arrays.
10. Accounts: every old `Assignee` and `Sender` value has a lookup value
    in the new list, and the ones that match nobody are listed by item ID.
    Every migrated person who had a Teams account has the same account
    in `TeamsAccount` and a row for its address in `tmPersonEmails`.
11. Terms and tags: the number of `tmTaxonomy` rows equals the number of
    terms in `Migration/taxonomy.json`, and every term except the top ones
    has a parent. For each migrated list, the number of `tmTaxonomyLinks`
    and `tmTagLinks` rows equals the number of term store values on its
    source rows. Values that got no row are listed by source list and item
    ID.
12. Spot checks: twenty randomly chosen rows per major list compared field
    by field in a side-by-side view in the migration console.
13. Created, Modified, Author, and Editor: match on the spot-check rows.

### Phase 7: cutover

1. Announce a freeze. Turn off every Power Automate flow.
2. Take the final JSON extract (phase 0, step 1).
3. Run the live migration. Because of `LegacyKey` upserts, this pass only
   changes rows edited since the previous run, so it is fast.
4. Run verification. Fix any failure before continuing.
5. Point the People search scripts and the TrackMaster app at the new
   lists. Point the site navigation at the app page, not at the new lists,
   because an edit made directly in a list skips the app's logic.
6. Turn on the re-pointed and changed flows and the two new to-do flows,
   in the order on the [flow impact page](flow-impact.md#order-of-work).
   Leave retired flows off. Check the next morning that the daily summary
   arrived for the assignees of open consultations.
7. Remove the old lists from navigation and set their permissions to read
   only for everyone except administrators. Rename their display names with
   a prefix such as "zArchive" so they sort last.

### Phase 8: decommission

Keep the archive lists for one full program cycle, at least twelve months.
Then export them to JSON in the `Migration` folder and delete them, along
with the retired flows and the `Migration` ID map files, which are no longer
needed once `LegacyKey` is the only link. The JSON export is the only copy
of the past Automation Requests rows after that point.

### Rollback

Until step 5 of cutover, rollback means turning the old flows back on,
because the old lists were never changed. After step 5, rollback means
pointing navigation and the People search scripts back at the old lists and turning the old
flows on again; edits made in the new lists during that window need to be
copied back by hand, so keep the window short and verify before step 6.

### Conclusion

The migration creates the new lists, seeds reference data from a reviewed
crosswalk, copies every row with a `LegacyKey`, fills bridge lists from
multi-value lookups, turns milestone tables into step rows, group
settings into community rules, and term store values into term and tag
rows, preserves dates, authors, attachments,
and comments, and proves the result with counts before anything is switched
over. Implement it list by list in the order given, running dry runs on the
test site until verification is clean.

### Additional resources

- [Target data model](data-model.md)
- [Organizations, schools, and Peer-to-Peer](organizations-and-schools.md)
- [Power Automate flow impact](flow-impact.md)
- [SharePoint REST: working with lists and list items](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest)
- [SharePoint REST: folders and files](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest)
- [Avoid getting throttled in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online)

[Back to project README](../README.md)
