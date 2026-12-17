<!--
This file is part of TrackMaster
docs/data-model.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-16
Summary: Target SharePoint list structure for TrackMaster, with every list, column, lookup, the Record Files library, and the rename map from the current lists.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Target data model

[Back to project README](../README.md)

This page defines the new SharePoint lists for TrackMaster: their internal
names, display names, columns, lookups, and how each maps to the current
lists. It is the specification for creating the lists and the reference for
the [migration plan](migration-plan.md). Read the
[redesign overview](redesign-overview.md) first for the reasons behind the
structure.

The lists and columns on this page are current, and the
[List setup](app/how-to/set-up-the-lists.md) screen of the app creates
exactly these. Their definitions are in
[lists.js](../src/app/parts/lists.js).
The rules on this page include the decisions through 2026-12-16 in the
[redesign overview](redesign-overview.md#confirmed-decisions), with one
exception. Checkpoint 8.4 of the
[implementation plan](implementation-plan.md#phase-8-to-dos-reminders-and-cleanup)
changes who gets a team to-do in the daily summary. The
[To-dos section](#tmtodos-to-dos) says where.

### Naming rules

- List internal names start with `tm` and use camel case with no spaces or
  symbols, for example `tmProgramApplications`. The internal name is the list
  URL segment, so it is set when the list is created and never changed.
- List display names are plain English and can contain spaces.
- Column internal names are the display name in Pascal case with no spaces or
  symbols, for example `UmSchool` for "U-M School" and `FollowUpDate` for
  "Follow Up Date". Built-in columns such as `Title`, `Created`, `Modified`,
  `Author`, and `Editor` keep their SharePoint names.
- Lookup columns are named after the thing they point to (`Organization`,
  `Program`, `Person`), not after the target list.
- Yes/No columns that answer a question start with `Is` or `Has`
  (`IsCenterMember`, `HasAttendedEvents`).
- A list or a column is created under its internal name and gets its
  display name afterward. SharePoint then never builds an internal name
  from a display name, which is how the current lists got names such as
  `Group_x0020_Membership`. This is decision 131 in the
  [app plan](app-plan.md#decisions-confirmed-on-2026-12-11).

### Diagram

The [entity relationship diagrams](erd.md) show every list with its
columns and the lookups between them. In short: organizations form a tree
through a parent lookup, and people connect to organizations through one
primary organization and any number of role rows. Teams run programs. A
program has a checklist of steps and can have cycles. An application
belongs to a program and, when the program has cycles, to a cycle. It
points to a person or an organization and has three child lists: contacts
by role, steps, and budget lines. A consultation or a publication can
point to an application. Events, groups, organizations, tracked emails, and
interactions connect to people through bridge lists. Each email address of
a person is
a row in its own list. Community rules fill community groups, and reminder
rules create to-dos. Research terms and tags are rows in their own lists,
and link rows put them on any record. The files of a record are in the
Record Files library.

### List rename map

| Current display name | Current internal name | New internal name | New display name | Change |
|---|---|---|---|---|
| People | `People` | `tmPeople` | People | Drop-downs become lookups; group membership moves to a bridge list; email addresses move to a child list; the Teams account stays a Person column |
| (new) | | `tmPersonEmails` | Person Emails | New child list; one row per email address, so no two people can share one |
| Organizations | `Organizations` | `tmOrganizations` | Organizations | Rebuilt (current list has 0 rows); hierarchy and types added |
| (new) | | `tmOrganizationContacts` | Organization Contacts | New bridge list |
| Appointing Schools | `AppointingSchools` | `tmUmSchools` | U-M Schools and Colleges | Alias column added |
| Appointing Departments and Schools | `Department` | `tmUmDepartments` | U-M Departments | School becomes a lookup |
| Teams | `Teams List` | `tmTeams` | Teams | Projected and hidden columns and the member accounts column dropped |
| Groups List | `Groups` | `tmGroups` | Groups | Group type and center membership flag added; auto-add settings move to community rules |
| (new) | | `tmGroupMemberships` | Group Memberships | New bridge list |
| (new) | | `tmCommunityRules` | Community Rules | New child list of groups; one row per rule that fills a community |
| Programs and Offerings | `Programs` | `tmPrograms` | Programs | Program type, tracking mode, and short name added; the milestones template becomes rows in `tmProgramSteps` |
| (new) | | `tmProgramSteps` | Program Steps | New list; one row per step on a program's checklist, from the milestones templates |
| Program Cycle Summary | `ProgramSummary` | `tmProgramCycles` | Program Cycles | Hidden columns and stored totals dropped |
| Program Participant Tracking | `ProgramParticipantTracking` | `tmProgramApplications` | Program Applications | One row per applicant per cycle, or per project, with shared status stages; organization lookup added; the cycle becomes optional; budget lines and steps move to child lists |
| (new) | | `tmApplicationSteps` | Application Steps | New child list; one row per step on an application, replacing the milestones table on each tracking row |
| (new) | | `tmProgramApplicationContacts` | Program Application Contacts | New bridge list |
| (new) | | `tmProgramBudgetEntries` | Program Budget Entries | New child list; one row per budget or expense line, replacing the L1 to L9 columns |
| Consultation Types | `Services` | `tmConsultationTypes` | Consultation Types | Hidden columns dropped |
| Consultations | `Engagement History` | `tmConsultations` | Consultations | Program and Team become real lookups; a link to a project or application added |
| Event Summary | `Event Attendance` | `tmEvents` | Event Summary | Four multi-value lookups move to a bridge list. The display name stays, because the Events calendar already has the name Events. |
| (new) | | `tmEventParticipants` | Event Participants | New bridge list |
| Events (calendar) | `Events` | `Events` (unchanged) | Events (unchanged) | Not changed; see [lists kept as they are](#lists-kept-as-they-are) |
| Publications | `Publications` | `tmPublications` | Publications | Rename, plus a link to projects and applications |
| Citations | `Citations` | `tmCitations` | Citations | Rename only |
| Referrals | `Referrals` | `tmReferrals` | Referrals | Rename only |
| Email Tracker | `EmailTracker` | `tmEmailTracker` | Email Tracker | Projected columns, stored counts, and open and click rates dropped; a status and To, CC, and BCC lines added; recipients move to a bridge list |
| (new) | | `tmEmailRecipients` | Email Recipients | New bridge list; one row per recipient of a tracked email |
| (new) | | `tmInteractions` | Interactions | New list; one row per meeting, phone call, email, chat, or note that is not a consultation |
| (new) | | `tmInteractionPeople` | Interaction People | New bridge list; one row per person on an interaction |
| Forms and Surveys | `FormSubmissions` | `tmFormSubmissions` | Forms and Surveys | Organization lookup and review columns added. Every submission gets a to-do for the program's team, and an unknown outside sender waits for review instead of becoming a person |
| Do Not Contact List | `DoNotContact` | (not migrated) | | Replaced by the Do Not Contact checkbox on People. The list has 1 row, and that person's box is already checked. |
| Automations List | `AutomationFlows` | `tmAutomations` | Automations | Rename only |
| Automation Requests | `AutomationRequests` | `tmAutomationRequests` | Automation Requests | Created empty with lookups re-pointed; past rows stay in the archive |
| Shared Digital Assets Tracker | `Shared Digital Assets Tracker` | `tmDigitalAssets` | Digital Assets | Rename only |
| (new) | | `tmFieldSettings` | Field Settings | New list; see [app settings, reminders, and to-dos](#app-settings-reminders-and-to-dos) |
| (new) | | `tmSavedViews` | Saved Views | New list; one row per view a person saved for a list screen in the app |
| (new) | | `tmEmailDomains` | Email Address Endings | New list; one row per email address ending and the organization that uses it |
| (new) | | `tmReminderRules` | Reminder Rules | New list; replaces the reminder logic in flows 286, 300, and 301 |
| (new) | | `tmTodos` | To-dos | New list; one row per follow-up a person or team needs to do |
| (new) | | `tmCleanupRules` | Cleanup Rules | New list; one row per rule that removes old rows from a list |
| (attached files) | | `tmRecordFiles` | Record Files | New document library; the files of records, which are attached to rows today. See [record files](#record-files). |
| (new) | | `tmTaxonomy` | Taxonomy | New list; the terms of the three research term sets, which are in the term store today |
| (new) | | `tmTags` | Tags | New list; the tags, which are Enterprise Keywords in the term store today |
| (new) | | `tmTaxonomyLinks` | Taxonomy Links | New list; one row per research term on a record |
| (new) | | `tmTagLinks` | Tag Links | New list; one row per tag on a record |
| Publicity | `Promotions` | (not migrated) | | Not in use |
| Team Members | `Team Members` | (not migrated) | | Not in use |
| TestList | `TestList` | (not migrated) | | Test data |

The existing document libraries (Automation Files, Shared Documents, the
team document libraries, Site Assets, Site Pages) are out of scope and
keep their names. Record Files is the only library the new model adds.

### Columns on every list

| Display name | Internal name | Type | Purpose |
|---|---|---|---|
| Title | `Title` | Text | Built in. The display name varies by list (Full Name, Name, Event Title). Bridge lists fill it automatically. |
| Legacy Key | `LegacyKey` | Text, indexed | Source list internal name and item ID, such as `Engagement History:124`. Rows derived from a drop-down value use the field and value, such as `People.Company:Saline Area Schools`. Empty for rows created after the migration. |
| Notes | `Notes` | Note | Free text. Present on the same lists as today. |
| Active | `Active` | Yes/No, default Yes | Present where the current list has it, plus the reference lists. |
| System Version | `SysVersion` | Number | Loop guard for flows. Replaces `_SysVersion` on the same lists. |
| System Flow | `SysFlow` | Text | Loop guard for flows. Replaces `_SysFlow` on the same lists. |

`LegacyKey` is on every new list, including bridge and child lists, and
on the Record Files library. The tables below repeat some of these names
as reminders.

Rows on the new lists have no attached files. The files of a record are
in the [Record Files library](#record-files), so attached files are
turned off on every new list.

Rows on the new lists have no comments either. A comment is a Note
interaction in [tmInteractions](#tminteractions-interactions), so every note
is in one list that can be filtered, exported, and imported. A flow that
added comments adds a system note there instead. The migration
turns each old comment into a Note interaction. Checkpoint 2.7 of the
[implementation plan](implementation-plan.md#phase-2-home-and-settings) turns
comments off on the new lists.

No list has a column that marks a row as deleted. When someone deletes a row in
the app, the app moves the row to the site's recycle bin, where it can be
restored for 93 days. It also moves the rows that belong only to that row, such
as the people on an interaction, and the record's folder of files.

No new list has a term store column. Tags, Research Areas, Research
Methodologies and Applications, and Population Focus are not columns any
more. A record's tags and research terms are rows in two link lists, as
described under [research terms and tags](#research-terms-and-tags), so a
record on any list can have them. Where a table below lists Tags or
Research taxonomy with the other columns, it means the app shows those
boxes on that list's screen. The Events calendar is not changed and keeps
the Tags column it has today, which still uses the term store.

SharePoint allows 12 lookup-type columns per query, and a term store
column counts as one. Without the four term store columns, the widest
lists are `tmProgramApplications` with nine lookups and `tmConsultations`
with eight. With Created By and Modified By, that is 11 and 10 of the 12.
App queries and flows on those two lists should still ask only for the
columns they need.

### Columns that name a person

No new list has a Person or Group column, except `TeamsAccount` on
`tmPeople`. A column that names a person, such as an assignee, a sender,
or the person a to-do belongs to, is a lookup to `tmPeople`. Reports then join every list to people the same way.

- The app matches the signed-in person's login to `UniqName` to find their
  row in `tmPeople`, and finds their teams from `tmTeams`. When nobody
  matches, the app says so and offers to add the person.
- A picker for a staff member, such as the assignee of a consultation,
  lists the people who are the leader or a member of any team.
- A team or a group keeps the email address of its Microsoft Teams group as
  text.
- A person keeps their Michigan Medicine account in `TeamsAccount`, which
  is a Person column as it is today. The flows that fill a person's
  details from Microsoft 365 read it, and the account's address is also
  a row in `tmPersonEmails`. See
  [pictures and Teams chat](#pictures-and-teams-chat).
- Flows look for a person's Michigan Medicine account by the UniqName
  followed by `@med.umich.edu`, and for their U-M profile by the UniqName
  followed by `@umich.edu`.
- The built-in Created By and Modified By columns are the only other
  account columns. SharePoint fills them in itself.

### Reference lists

#### tmUmSchools (U-M Schools and Colleges)

One row per University of Michigan school, college, or institute with
appointing power. Source: `AppointingSchools` (30 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Name | `Title` | Text, unique | Yes | `Title` | |
| Campus | `Campus` | Choice: UM Ann Arbor, UM Flint, UM Dearborn | Yes | `Campus` | |
| Website | `Website` | URL | | `Website` | Currently text; convert |
| Aliases | `Aliases` | Note | | new | Other spellings, one per line, such as "Literature, Sciences, and the Arts". Used to match old School Affiliation values. |
| Display Name | `DisplayName` | Calculated | | `DisplayName` | Name and campus, same formula |
| Active | `Active` | Yes/No | | new | |
| Notes, Tags, LegacyKey | | | | | |

#### tmUmDepartments (U-M Departments)

One row per standardized appointing department. Source: `Department`
(254 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Department | `Title` | Text | Yes | `Title` | Add the school in parentheses where the same name exists in two schools |
| School | `UmSchool` | Lookup to tmUmSchools, indexed | Yes | `field_1` (text) | Matched by name or alias during migration |
| MCommunity Prefixes | `McommunityPrefixes` | Note | | `Prefixes` | |
| Active | `Active` | Yes/No | | new | |
| LegacyKey | | | | | |

`field_2` (Campus) and `DisplayTitle` are dropped. Campus comes from the
school, and display formatting is done by the app.

#### tmOrganizations (Organizations)

One row per external organization: K-12 schools, districts, intermediate
school districts, universities, health systems, foundations, community
partners, vendors, and government agencies. The University of Michigan and
Michigan Medicine are rows too, so every person can have an organization.
Source: the `Company` and `School Affiliation` values on People, through the
reviewed crosswalk described in the
[organizations page](organizations-and-schools.md#seeding-organizations-from-current-values).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Name | `Title` | Text, unique, indexed | Yes | crosswalk | Official name |
| Organization Type | `OrganizationType` | Choice: School, School district, Intermediate school district, University, Health system, Foundation, Community partner, Vendor, Government agency, Other | Yes | crosswalk | |
| Parent Organization | `ParentOrganization` | Lookup to tmOrganizations, indexed | | crosswalk | A school points to its district; a district to its intermediate school district; Michigan Medicine to University of Michigan |
| School Level | `SchoolLevel` | Choice: Elementary, Middle, High, K-12, Other | | crosswalk | Schools only |
| Aliases | `Aliases` | Note | | crosswalk | Other names, one per line |
| Website | `Website` | URL | | | |
| Email | `Email` | Text | | | Main contact email, not a person's |
| Phone | `Phone` | Text | | | |
| Fax | `Fax` | Text | | | |
| Mailing Address | `MailingAddress` | Note | | | |
| City | `City` | Text | | | |
| State/Province | `StateProvince` | Choice | | | Same options as People |
| Country/Region | `CountryRegion` | Choice | | | Same options as People |
| County | `County` | Text | | | Useful for Michigan school reporting |
| NCES ID | `NcesId` | Text | | | Optional national school ID, for deduplication |
| Display Name | `DisplayName` | Calculated | | | `=[Name]&IF(ISBLANK([City]),""," ("&[City]&")")`. Distinguishes schools with the same name in different districts. |
| Active | `Active` | Yes/No | | | |
| Notes, Tags, LegacyKey | | | | | |

The contact lookups on the current Organizations list (`PrimaryContact`,
`ProxyContact`, `SalesContact`, `TechnicalContact`, `LeadershipContact`) are
replaced by rows in `tmOrganizationContacts`.

#### tmTeams (Teams)

Internal teams and cores. Source: `Teams List` (7 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Team Name | `Title` | Text, unique | Yes | `Title` | |
| Description | `Description` | Text | | `Description` | |
| Shared Drive | `SharedDrive` | URL | | `Team_x0020_Drive` | |
| Web Page | `WebPage` | URL | | `Team_x0020_WebPage` | |
| Slack | `Slack` | URL | | `Slack` | |
| Teams Account | `TeamsAccount` | Text | | `Teams` | The email address of the team's Microsoft Teams group. Today this is a Person or Group column. |
| GitHub | `GitHub` | URL | | `GitHub` | |
| Team Calendar | `Calendar` | URL | | `Team_x0020_Calendar` | |
| MCommunity Group | `McommunityGroup` | Text | | `MCommunity_x0020_Group` | The email address of the team's MCommunity group |
| Team Leader | `Leader` | Lookup to tmPeople | Yes | `Team_x0020_Leader` | |
| Faculty Leads | `FacultyLeads` | Lookup to tmPeople, multi | | `FacultyLeads` | |
| Team Members | `TeamMembers` | Lookup to tmPeople, multi | | `TeamMembers` | Small and stable, so a multi-value lookup is enough |
| Active, Tags, LegacyKey | | | | | |

Dropped: the five projected columns, `_hiddenTeamMemberEmails`, and
`TeamMembersAccounts`, a copy of the members' Microsoft 365 accounts.
`TeamMembers` already says who is on the team.

When someone saves a team in the app, each new member who has no
`PrimaryTeam` on `tmPeople` gets this team. When a person leaves their
Primary Team, it changes to another team they are on, or to empty. Flow 285
does the same when someone changes a team directly in the list.

The columns that Teams and Groups both have use the same internal names
on both lists: `Description`, `Leader`, `SharedDrive`, `WebPage`, `Slack`,
`GitHub`, `Calendar`, `TeamsAccount`, and `McommunityGroup`. The app uses
one form layout for a team and a group. Teams and Groups stay two lists,
because the columns that point to a team must not accept a group.

#### tmGroups (Groups)

Groups of people. There are three types of group: MCommunity groups sync
their members from MCommunity, community groups get their members from
[community rules](#tmcommunityrules-community-rules), and manual groups are
edited by hand. Mass email and reports read the members of every type from
the same `tmGroupMemberships` list. Source: `Groups` (14 rows: 10 synced
from MCommunity and 4 communities).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Group Name | `Title` | Text, unique | Yes | `Title` | |
| Group Type | `GroupType` | Choice: MCommunity, Community, Manual | Yes | new; MCommunity when `Sync` is Yes, Community when the group has auto-add settings, Manual otherwise | |
| Description | `Description` | Note | | `Description` | |
| Group Leader | `Leader` | Lookup to tmPeople | | `Group_x0020_Leader` | |
| MCommunity Group | `McommunityGroup` | Text, unique | | `MCommunity_x0020_Group` | Same validation formula |
| Teams Account | `TeamsAccount` | Text | | `Teams_x0020_Account` | The email address of the group's Microsoft Teams group. Today this is a Person or Group column, and one group has a value. |
| Group Drive | `SharedDrive` | URL | | `Group_x0020_Drive` | |
| Group Web Page | `WebPage` | URL | | `Group_x0020_WebPage` | |
| Slack, GitHub, Calendar | same | URL | | same | |
| Meeting Schedule | `MeetingSchedule` | Text | | `Meeting_x0020_Schedule` | |
| Program | `Program` | Lookup to tmPrograms | | `Program` | The program this group belongs to. A community rule can add the members of every group in a program. |
| Is Center Membership Group | `IsCenterMembershipGroup` | Yes/No | | new | Exactly one row is Yes. Replaces the Power Automate environment variable that holds the group ID. |
| Display Name | `DisplayName` | Calculated | | `GroupDisplayName` | |
| Active, Notes, Tags, LegacyKey | | | | | |

Dropped: `GroupMembers` (a calculated link), the projected leader email,
`Sync` (replaced by `GroupType` = MCommunity), and the auto-add columns
`Programs` and `Teams`, which become rows in `tmCommunityRules`.

#### tmPrograms (Programs)

Top-level programs and offerings. Source: `Programs` (20 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Program | `Title` | Text, unique | Yes | `Title` | |
| Short Name | `ShortName` | Text | Yes | new; the text in parentheses in the current title, such as P2P | Used in cycle and application titles instead of parsing parentheses |
| Description | `Description` | Note | | `Description` | |
| Program Manager | `ProgramManager` | Lookup to tmPeople | | `Program_x0020_Manager` | |
| Primary Team | `Team` | Lookup to tmTeams | | `Team` | |
| Program Type | `ProgramType` | Choice: Grant, Research incubator, Peer to Peer, Presentation series, Ongoing program, Project, Other program | Yes | new | See [program types](#program-types) |
| Tracking Mode | `TrackingMode` | Choice: People, Organizations; default People | Yes | new; Organizations for P2P | Tells the app and flows whether applications are per person or per organization |
| Documents | `Documents` | URL | | `Documents` | |
| Webpage | `Webpage` | URL | | `Webpage` | |
| Active | `Active` | Yes/No | | new | |
| Tags, LegacyKey | | | | | |

Dropped: `_hiddenTmID`, `_hiddenTmNam`, `DisplayTemplateJSTemplateHidden`,
and `MilestonesTemplate`. Each step in a program's template becomes a row
in `tmProgramSteps`, as described under [program steps](#program-steps).

#### Program types

Every program has one type. The type does three things. Field settings can
show a column for one type only. The app uses the type's word for a row in
Program Applications. Reports can group programs by type.

| Program type | Programs | The app calls each row |
|---|---|---|
| Grant | Impact Grants, Collaborative Minds Mini-Grants, Scholar Awards, Ouida Award, Michael Louis Smith Award, Eisenberg Prize | An application |
| Research incubator | Research Incubator | An application |
| Peer to Peer | P2P | A school |
| Presentation series | DIGIT-MI, MCN, MDEN | An application |
| Ongoing program | MeTRIC, Research Support, Member Engagement, PAVE, WMHS | An application |
| Project | Automation Projects, Code Publishing | A project |
| Other program | Psych Tank, Think Tank, Athletes Connected, Campus Mind Works | An application |

An ongoing program runs all year and has no cycles. Automation Projects
and Code Publishing are new programs that the migration adds. Each of
their rows in Program Applications is one project, such as "EMA-CleanR",
as described under [projects](#projects). Both start with no team, no
program manager, and no projects, and the administrator fills in the team
and the program manager later. The administrator can change a program's
type at any time.

#### tmConsultationTypes (Consultation Types)

Source: `Services` (21 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Consultation Type | `Title` | Text, unique | Yes | `Title` | |
| Program | `Program` | Lookup to tmPrograms | | `Program` | |
| Provided By | `Team` | Lookup to tmTeams | Yes | `ProvidedBy` | |
| Description | `Description` | Note | | `Summary` | |
| Active | `Active` | Yes/No | | new | |
| Tags, LegacyKey | | | | | |

Dropped: `hiddenProvidedBy`, `hiddenProgram`, `hiddenTeamMemberEmails`, and
the projected team member emails. The app filters consultations by team
and by program through the real lookups on `tmConsultations`.

### People and their links

#### tmPeople (People)

One row per person. Source: `People` (2,303 rows). Columns not listed here
keep their current internal name and type.

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Full Name | `Title` | Text | | `Title` | |
| UniqName | `UniqName` | Text, unique, indexed | Yes | `UniqName` | Same validation formula |
| Contact Type | `ContactType` | Choice | Yes | `ContactType` | Same options |
| Preferred Email | `PreferredEmail` | Text, indexed | | `Email` (calculated) | The address to use for this person. Someone picks it on the person screen from the person's rows in [tmPersonEmails](#tmpersonemails-person-emails). |
| Teams Account | `TeamsAccount` | Person | | `TeamsAccount` | The person's Michigan Medicine account, as today. Empty when the person has no account. The account's address, such as `uniqname@med.umich.edu`, is also a row in `tmPersonEmails`. See [pictures and Teams chat](#pictures-and-teams-chat). |
| Do Not Contact | `DoNotContact` | Yes/No | | `DoNotContact` | Checked means send this person nothing. See [do not contact](#do-not-contact). |
| Organization | `Organization` | Lookup to tmOrganizations, indexed | | `Company`, and `SchoolAffiliation` for K-12 values | Primary employer or school. See the organizations page for the rules. |
| U-M School | `UmSchool` | Lookup to tmUmSchools, indexed | | `SchoolAffiliation` when the value is a U-M school | U-M contacts only |
| Appointing Department | `AppointingDepartment` | Lookup to tmUmDepartments | | `Department0` | U-M people only. The correct department for reporting, including faculty whose MCommunity department is wrong because of a split appointment. |
| Department | `Department` | Text | | `Department` (choice) | Filled from MCommunity for U-M people, and by hand for others when known, such as a school counselor's department. The 71-option choice list is dropped. |
| Job Rank | `JobRank` | Choice | | `Job_x0020_Rank` | |
| State/Province | `StateProvince` | Choice | | `State_x002f_Province` | |
| Country/Region | `CountryRegion` | Choice | | `Country_x002f_Region` | |
| Assistant | `Assistant` | Lookup to tmPeople | | new | The person to contact when scheduling with this person, such as a PI's administrative assistant |
| Manager | `Manager` | Lookup to tmPeople | | new | Staff only. The person this staff member reports to, entered by hand on the person screen because the U-M directory does not list managers. When a reminder rule says to tell the manager, this person's overdue to-dos are added to the manager's daily summary. For a person who works on two teams, this is whoever they report to, even when that is the other team's leader. |
| Primary Team | `PrimaryTeam` | Lookup to tmTeams | | `PrimaryTeamEngagement`, for people on a team only | Only for a person who is a member, leader, or faculty lead of a team. The team that gets this person's notifications and assignments. Empty for everyone else. See [primary team](app-plan.md#primary-team) in the app plan. |
| Locked Fields | `LockedFields` | Choice, multi: Name, Contact Type, Job Title, Job Rank, Department, Organization, U-M School, Phone Numbers, Website and Profiles | | new | Fields the MCommunity and Office 365 sync flows must not change. The app checks the field here when someone edits it by hand, so a corrected job title stays corrected. |
| Notification Preference (Staff Only) | `StaffNotificationPreference` | Choice: Email, Microsoft Teams, Off; default Email | | new | Staff only. How this person gets the daily message that lists their to-dos. |
| Center Member | `IsCenterMember` | Yes/No | | `CenterMember` (calculated) | Set by the group sync from the center membership group |
| Last Event Attendance Date | `LastEventAttendanceDate` | Date | | `LastEventAttndanceDate` | Spelling fixed |
| Internal Speaker | `InternalSpeaker` | Yes/No | | `Internal_x0020_speaker_x003f_` | |
| External Speaker | `ExternalSpeaker` | Yes/No | | `External_x0020_Speaker_x003f_` | |
| Earned Media | `EarnedMedia` | Yes/No | | `Earned_x0020_Media_x003f_` | |
| Profile Picture | `ProfilePictureURL` | Text | | `ProfilePictureURL` | A saved picture address. 262 people have one today. The display name was an emoji. See [pictures and Teams chat](#pictures-and-teams-chat). |
| System Version, System Flow | `SysVersion`, `SysFlow` | | | `_SysVersion`, `_SysFlow` | |
| LegacyKey | | | | | |

Unchanged columns: `Honorific`, `FirstName`, `LastName`, `Credentials`,
`JobTitle`, `BusinessPhone`, `MobilePhone`, `City`, `Biography`, `Notes`,
`CenterMembershipJoinDate`, `ReferralSource`, `HasReceivedServices`,
`LastServiceDate`, `HasAttendedEvents`, `MCommunityRole`, `DisplayName`,
`ContactName`, `Active`.
The website, profile, and social media columns are in the next table.

Dropped:

- `Company`, `SchoolAffiliation`, `Department0`, `_hiddenSchool`,
  `_SysProfile`, and the projected `Appointing_x0020_Department_x003`,
  which the new lookups replace.
- `Group_x0020_Membership`, which moves to `tmGroupMemberships`.
- `Email` (calculated), the old `PreferredEmail` (an override for the
  calculated address), `AdditionalEmail1`, and `AdditionalEmail2`. Every
  address becomes a row in `tmPersonEmails`. The new `PreferredEmail` is
  plain text and holds the address that the calculated `Email` shows
  today. Calculated columns that use `Email`, such as `ContactName`, use
  `PreferredEmail` instead.
- `ResearchAreas`, `ResearchMethodologies`, `Populations`, and `TaxKeyword`,
  the four term store columns. A person's research terms and tags become
  rows in `tmTaxonomyLinks` and `tmTagLinks`.
- `PrimaryPI` and `PrimaryLab`, because they are hard to keep current.
  They hold values for 17 and 4 people today.
- `PrimaryInvestigator` and `StudyTeamMember`, the two Yes/No columns
  that go with them. They are Yes for 4 and 3 people today.
- The values of `PrimaryTeamEngagement` for people who are not on a team,
  because people receive services from every core. 858 people have a value
  today. The column itself stays as `PrimaryTeam`, only for people who are
  on a team. For everyone else, community groups show which cores work
  with them, based on their consultations, events, and applications.
- `HomePhone`, `FaxNumber`, and `Address` (shown as Mailing Address), which
  TrackMaster does not need. They hold values for 0, 3, and 1,458 people
  today. Most mailing addresses are office addresses copied from the
  directory, which MCommunity still has. `MobilePhone` and `BusinessPhone`
  stay.

Values in dropped columns stay in the archive lists and in the final JSON
export.

Website, profiles, and social media:

| Display name | Internal name | Type | Source | What to enter |
|---|---|---|---|---|
| Website | `Website` | URL | `Website` | The person's professional or lab website |
| Depression Center Profile | `DepressionCenterProfile` | URL | `DepressionCenterProfile` | Their profile page on the Depression Center website |
| External Profile | `ExternalProfile` | URL | `ExternalProfile` | Their profile page at their department or organization |
| Michigan Experts | `MichiganExperts` | Text | `MREID` | Profile link on experts.umich.edu. Filled by flow 304. |
| ORCID iD | `OrcidId` | Text | `ORCID` | The iD only, such as 0000-0002-1825-0097 |
| Scopus Author ID | `ScopusAuthorId` | Text | `Scopus` | The number only, without the scopus.com link |
| LinkedIn | `LinkedIn` | Text | `LinkedIn` | Profile link, such as https://www.linkedin.com/in/name |
| Bluesky | `Bluesky` | Text | `Bluesky` | Handle or profile link, such as @name.bsky.social |
| X (Twitter) | `XTwitter` | Text | `Twitter` | Profile link, such as https://x.com/name |
| GitHub | `GitHub` | Text | `GitHub` | Profile link, such as https://github.com/name. A GitLab link is fine too. |
| Facebook | `Facebook` | Text | `Facebook` | Profile link. No one has a value today. |

Each of these columns holds one account: the person's main one. When
MCommunity or Michigan Experts lists an account, that is the main one. A
person with a second X account or Scopus Author ID keeps it in `Notes`. No
cell in the current data holds more than one account. The app shows each
value as a link.

Lookup budget: `tmPeople` has six lookup columns (`Organization`,
`UmSchool`, `AppointingDepartment`, `Assistant`, `Manager`,
`PrimaryTeam`). With `TeamsAccount`, Created By, and Modified By, that is
9 of the 12 lookup-type columns SharePoint allows per query.

#### Pictures and Teams chat

`TeamsAccount` is a Person column, as it is today. It holds the person's
Michigan Medicine account. The app reads the account's address from it.
For the picture, the app uses the first of these that applies:

1. When `ProfilePictureURL` has an address, the app shows that picture.
2. When `TeamsAccount` has an account, the app asks SharePoint for that
   account's picture, with an address such as
   `/_layouts/15/userphoto.aspx?size=M&accountname=uniqname@med.umich.edu`.
   The People search page and the current column formatting already get
   pictures this way.
3. Otherwise the app shows the person's initials.

The Teams chat link is `https://teams.microsoft.com/l/chat/0/0?users=`
followed by the account's address. The app grays the link out when
`TeamsAccount` is empty.

Flow 248 fills `TeamsAccount` when it finds the person's Michigan Medicine
account, the same way it does today. When someone sets the account on
the person screen, they type its address, and the app asks SharePoint for
the matching site user with `/_api/web/ensureuser` before it saves.

Filling the column adds the account to the site's list of users. It gives
the account no access to the site, and SharePoint sends the person no
email about it. The 1,424 people who have a value today are already on
that list.

The column formatting on People keeps the picture and the hover card with
the person's Microsoft 365 profile, because it still reads
`[$TeamsAccount.email]`.

#### tmPersonEmails (Person Emails)

One row per email address of a person. An address can belong to only one
person. SharePoint enforces that, because the address column is unique.
Source: `UniqName`, `PreferredEmail`, `AdditionalEmail1`, and
`AdditionalEmail2`, and the address of the account in `TeamsAccount`, on
`People` (3,822 rows).

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Email Address | `Title` | Text, unique, indexed | Yes | Saved in lowercase with no spaces around it |
| Person | `Person` | Lookup to tmPeople, indexed | Yes | |
| Email Type | `EmailType` | Choice: U-M, Michigan Medicine, Work, Personal, Other | Yes | U-M is the UniqName followed by `@umich.edu`. Michigan Medicine is an address that ends in `@med.umich.edu`. |
| LegacyKey | | | | `People:<person id>:<source column>` |

How the app and the flows use this list:

- The person screen lists the person's addresses. Someone can add or
  remove an address and pick which one is preferred. The app writes the
  preferred address to `PreferredEmail` on the person, so screens, exports,
  and reports read one plain text column.
- Every person with a U-M UniqName has a U-M row. The app adds it when
  someone adds the person, and flow 270 adds it for a person that another
  flow added.
- To find the person behind an address, such as a form sender or a pasted
  recipient, the app or flow runs one filter on this list. Today that
  takes a search of four columns on People.
- Every person who has a Michigan Medicine account in `TeamsAccount` has
  a Michigan Medicine row here with the account's address. Flow 248 adds
  the row when it finds the account, and the app adds it when someone
  sets the account on the person screen. A pasted recipient or a form
  sender with that address then matches the person.
- When someone types an address that another person already has,
  SharePoint refuses it. The app then says who has it, such as "This
  address belongs to Jane Doe", and offers to open that person.

A person can have any number of addresses. After the migration, 722
people have one, 1,321 have two, 122 have three, 23 have four, and 55
have none.

| Email type | Rows after the migration |
|---|---|
| U-M | 1,963 |
| Michigan Medicine | 1,424 |
| Other | 435 |

The migration cannot tell a work address from a personal one, so every
outside address starts as Other.

#### Do not contact

`DoNotContact` on `tmPeople` is the only do not contact setting. Checked
means: send this person nothing. One person is checked today. The separate
Do Not Contact List is not migrated. It has one row, for that same person,
and the migration copies its reason into the person's Notes.

- Every screen that shows the person shows a "Do not contact" label.
- Every action that produces a list of addresses leaves these people out
  and says how many, such as "Left out 2 people marked Do not contact".
  This covers copying addresses, exporting the members of a group or
  community, and picking recipients.
- Flows that add or update people never clear the box.
- The reason goes in the person's Notes. There is no separate reason
  column.
- The app warns before someone deletes a person who is marked, because a
  form could add the person again without the mark.
- A person who wants to stop one newsletter or leave one group is removed
  where that list is managed: in the mailing tool, in MCommunity for an
  MCommunity group, or in TrackMaster for a manual group. That is not do
  not contact.
- TrackMaster cannot stop email that is sent outside it, such as to the
  address of an MCommunity group. When someone checks the box for a person
  who is in an MCommunity group, the app says that the person also has to
  be removed from the group in MCommunity.

#### tmOrganizationContacts (Organization Contacts)

One row per person, organization, role, and period. Source: none today; the
migration creates rows for principals when a P2P contact's job title says
"Principal" or "Counselor", and the app fills the rest over time.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by code: "Principal: Person Name at Organization Name" |
| Organization | `Organization` | Lookup to tmOrganizations, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | Yes | |
| Role | `Role` | Choice: Primary contact, Executive contact, Principal, Counselor, Sales contact, Technical contact, Billing contact, Sponsor contact, Staff, Other | Yes | Executive contact is the owner, director, or superintendent. Sponsor contact is a person at a third party, such as a foundation, who handles the relationship. |
| Start Date | `StartDate` | Date | | |
| End Date | `EndDate` | Date | | Empty means current |
| Is Current | `IsCurrent` | Calculated | | `=ISBLANK([End Date])` |
| Notes, LegacyKey | | | | |

The app enforces that one person has at most one current row per role
per organization.

#### tmGroupMemberships (Group Memberships)

One row per person per group per membership period. Source: the
`Group_x0020_Membership` multi-value lookup on People (1,266 people have at
least one group).

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by code: "Group Name: Person Name" |
| Group | `Group` | Lookup to tmGroups, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | Yes | |
| Source | `Source` | Choice: MCommunity sync, Manual, Community rule, Migration | Yes | |
| Joined Date | `JoinedDate` | Date | | For the center membership group, copied from `CenterMembershipJoinDate`; otherwise the migration date, since the current data has no history |
| Left Date | `LeftDate` | Date | | Empty means current. The sync sets it instead of deleting the row. |
| Is Current | `IsCurrent` | Calculated | | `=ISBLANK([Left Date])` |
| Notes, LegacyKey | | | | |

The community flow adds and ends only rows whose `Source` is Community
rule. It never changes rows added by hand or by the migration.

The daily flows can add a person again after someone removes them from a
group in TrackMaster. That is intended, and no column on a membership row
keeps a person out.

- An MCommunity group is managed in MCommunity. The sync adds a person
  again when they are still a member there. To take a person out of the
  group, remove them in MCommunity.
- A community lists everyone who matches its rules. The community flow
  adds a person again when they still match a rule.
- A manual group changes only when someone changes it in TrackMaster.

#### tmCommunityRules (Community Rules)

One row per rule that adds people to a community group. A community is the
set of people who match any of its rules. Source: the `Programs` and
`Teams` auto-add columns on the 4 current community groups.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by code, such as "Mobile Technologies community: Consultations by Mobile Technologies" |
| Community | `Community` | Lookup to tmGroups, indexed | Yes | A group whose type is Community |
| Rule Type | `RuleType` | Choice: Consultations, Events, Program applications, Group members | Yes | |
| Team | `Team` | Lookup to tmTeams | | Consultations whose type belongs to this team. Events and applications whose program belongs to this team. |
| Program | `Program` | Lookup to tmPrograms | | Consultations, events, and applications for this program. For Group members, every group that belongs to this program. |
| Source Group | `SourceGroup` | Lookup to tmGroups | | Group members only: the group whose current members are added |
| Attended Only | `AttendedOnly` | Yes/No | | Events only. No adds everyone who registered or attended. |
| Accepted Only | `AcceptedOnly` | Yes/No | | Program applications only. No adds everyone who applied. |
| Months to Look Back | `MonthsToLookBack` | Number | | Only activity in this many months before today. Empty means any time. |
| Active | `Active` | Yes/No | | |
| Notes, LegacyKey | | | | |

Who each rule type adds:

| Rule type | People added |
|---|---|
| Consultations | The attendees and the PI of each matching consultation |
| Events | Each person in `tmEventParticipants` for a matching event |
| Program applications | The applicant, the primary contact, and the application contacts of each matching application whose status is not Inquiry. With Accepted Only, only applications that are Accepted or Completed. |
| Group members | The current members of the source group, or of every group in the chosen program |

Each rule needs a team, a program, or a source group. The app checks this
when the rule is saved.

Example: the Mobile Technologies community has five rules. Consultations
by the Mobile Technologies team, Events by the Mobile Technologies team,
and one Group members rule for each of three related groups. The events
rule covers events for any program the team runs.

A daily flow reads every active rule, works out who matches, adds a
`tmGroupMemberships` row with `Source` = Community rule for each new match,
and sets `LeftDate` on Community rule rows for people who no longer match
any rule. That only happens when a rule uses Months to Look Back, or when a
rule is changed or turned off.

### Program tracking

#### tmProgramCycles (Program Cycles)

One row per program per cycle. A program does not need cycles. Only 4 of
the 20 current programs have any: Impact Grants, Research Incubator, P2P,
and Psych Tank. Source: `ProgramSummary` (16 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Title | `Title` | Text | | `Title` | Filled by code as "Short Name Cycle", such as "P2P 2025-2026" |
| Program | `Program` | Lookup to tmPrograms, indexed | Yes | `Program` | |
| Cycle | `Cycle` | Choice | Yes | `Cycle` | Same options |
| Status | `Status` | Choice | Yes | `Status` | Same options |
| Cycle Start Date, Cycle End Date | `StartDate`, `EndDate` | Calculated | | same | |
| Pre-Launch Date, Application Opening Date, Application Closing Date, Final Decision Date | same | Date | | same | |
| Award or Presentation Date | `PresentationDate` | Date | | `PresentationDate` | |
| Feedback Survey Date | `FeedbackSurveyDate` | Date | | `FinalFollowUpDate` | |
| Application Link | `ApplicationLink` | URL | | same | |
| Related Email Outreach | `RelatedEmails` | Lookup to tmEmailTracker, multi | | `RelatedEmail` | |
| Research taxonomy, Tags, Notes, SysVersion, SysFlow, LegacyKey | | | | | |

The cycle has no stored totals. The app calculates these numbers from the
cycle's applications and their budget entries each time it shows a cycle:

| Number | How the app calculates it |
|---|---|
| Applicants | Applications in the cycle with any status except Inquiry |
| Recipients | Applications that are Accepted or Completed |
| Total award amount | Sum of the Budget entries on the cycle's applications |
| Average award amount | Total award amount divided by the number of recipients |
| Acceptance rate | Recipients divided by applicants |

Dropped: `ApplicantsCount`, `ParticipantsCount`, `TotalAwardAmount`,
`AverageAwardAmount`, and `AcceptanceRate` (calculated by the app
instead), `ApplicantsCalculated`, `ParticipantsCalculated`, and
`TotalAwardCalculated` (older copies of the same numbers),
`_hiddenProgram`, `_hiddenProgramID`, and the two projected team columns.
Where an old total differs from what the app calculates, the migration
writes the old numbers into the cycle's notes, as described in the
[migration plan](migration-plan.md#tmprogramcycles-from-programsummary).

#### tmProgramApplications (Program Applications)

One row each time a person or an organization takes part in a program,
from first contact to the final outcome: an application to a grant cycle,
a school's year in P2P, or a project. The applicant is a person for most
programs and an organization for P2P. People who ask about a program but
never apply stay on the list with the status Inquiry, so there is no
separate list of prospects to copy from. Source:
`ProgramParticipantTracking` (182 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Title | `Title` | Text | | `Title` | Filled by the app: "Cycle Title: Applicant or Organization". Without a cycle, "Short Name: Applicant or Organization". For a project, "Short Name: Project Name". |
| Program | `Program` | Lookup to tmPrograms, indexed | Yes | derived from cycle | Picked by the person, or filled in by the app from the cycle |
| Program Cycle | `ProgramCycle` | Lookup to tmProgramCycles, indexed | | `ProgramCycle` | Empty for a program that has no cycles. When the program has cycles and this is empty, the app warns and saves anyway. |
| Project Name | `ProjectName` | Text | | new | The name of a project, such as "EMA-CleanR". Shown for the Project type through field settings. |
| Applicant | `Applicant` | Lookup to tmPeople, indexed | | `Participant` | Filled in when the program tracking mode is People |
| Organization | `Organization` | Lookup to tmOrganizations, indexed | | `Participant:_hiddenSchool` matched to an organization | Filled in when the tracking mode is Organizations |
| Sponsor Organization | `SponsorOrganization` | Lookup to tmOrganizations | | new | The foundation or partner running the program for this school, if any |
| Primary Contact | `PrimaryContact` | Lookup to tmPeople | | `PrimaryContact` | |
| Status | `Status` | Choice: Inquiry, Applied, Under review, Accepted, Completed, Declined, Withdrawn; default Inquiry | Yes | `Status` and `ApprovalStatus` | See the status table below |
| Legacy Status | `LegacyStatus` | Text | | `Status` and `ApprovalStatus` | The old values, such as "Closed; Rejected". Not shown on forms. |
| Assignee | `Assignee` | Lookup to tmPeople | | `Assignee` | The staff member handling this application. Today a Person column. |
| Application Date | `ApplicationDate` | Date | | same | Labeled Start Date for the Project type through field settings |
| Next Follow Up Date | `FollowUpDate` | Date | | same | |
| Closed Date | `ClosedDate` | Date | | same | Set by the app when the status changes to Completed, Declined, or Withdrawn. Labeled End Date for the Project type. |
| Publications | `Publications` | Note | | same | |
| External Grants | `ExternalGrants` | Note | | same | |
| Referred By | `ReferredBy` | Lookup to tmPeople | | `ReferredBy` | |
| Related Email Outreach | `RelatedEmails` | Lookup to tmEmailTracker, multi | | `RelatedEmail` | |
| Research taxonomy, Tags, Notes, SysVersion, SysFlow, LegacyKey | | | | | |

The application has no stored totals and no step columns. Each time the
app shows an application, it calculates the total awarded, the total
spent, and the balance from
[tmProgramBudgetEntries](#tmprogrambudgetentries-program-budget-entries),
and finds the next step in
[tmApplicationSteps](#tmapplicationsteps-application-steps).

Every program uses the same status stages:

| Status | Meaning |
|---|---|
| Inquiry | Asked about the program but has not applied |
| Applied | Sent an application or a letter of intent |
| Under review | The program is reviewing the application |
| Accepted | Selected or awarded, and taking part |
| Completed | Finished the program |
| Declined | The program turned the application down or did not fund it |
| Withdrawn | The applicant decided not to take part, before or after applying |

There is no Closed status. Today's Closed rows become Completed, Declined,
or Withdrawn, based on their approval status, and `ClosedDate` still
records when the application ended.

Decision steps that differ by program, such as a letter of intent review
or a site visit, are [program steps](#program-steps), not extra status
values. For a project, the app shows the status Accepted as "In
progress". The stored value stays Accepted, so reports use the same seven
values for every program.

Dropped: `ApprovalStatus` (merged into `Status`, with the old values in
`LegacyStatus`), the 36 `L1` to `L9` columns and the 7 balance columns
(moved to `tmProgramBudgetEntries`), `Milestones` (each row of the table
becomes a row in `tmApplicationSteps`), `TotalAwardAmount`,
`TotalExpenseAmount`, and `TotalBalanceAmount` (calculated by the app),
`MentorsCount` and `ParticipantsCount` (empty or zero on all 182 rows; the
steps hold these numbers now), the rating and likes columns, and the nine
projected columns.

#### Program steps

A program's steps are its checklist: the things that happen, in order, for
each applicant, school, or project. Examples are "Submit full proposal"
for a grant and "Mentor training attendance" for P2P. The steps are used
exactly as each program manager wrote them. Two lists hold them:

- [tmProgramSteps](#tmprogramsteps-program-steps) has one row per step on a
  program's checklist.
- [tmApplicationSteps](#tmapplicationsteps-application-steps) has one row
  per step on one application, with its dates and numbers.

TrackMaster works this way today, with a milestones template on the
program and a copy of it on each tracking row. The difference is that each
step is now a row with typed columns instead of a line in a table inside a
text box.

The app uses the steps like this:

1. When someone adds an application, the app adds a row to
   `tmApplicationSteps` for each active step of the program and each
   active shared step, in order. A later change to the program's checklist
   affects new applications only.
2. The application screen shows the steps in order as a checklist.
   Checking a step saves today's date as its completed date, and the
   person can change the date.
3. The app shows the first step in order that is not complete as the next
   step, and skips optional steps. This is how a team sees where each
   school or applicant is. The app works it out each time, and no column
   stores it.
4. The app warns and never blocks. When someone checks off a step while
   an earlier one is still open, the app says so and saves anyway.
5. A step that asks for a number is complete when it has both the
   completed date and the number. A step that asks for an amount spent is
   complete when it also has the amount. When one is missing, the app
   warns, saves what was entered, and shows what the step still needs,
   such as "Needs a number".
6. The app saves the amount spent as an Expense row in
   [tmProgramBudgetEntries](#tmprogrambudgetentries-program-budget-entries)
   that points to the step, so all money is in one list.
7. The team can add a second row of the same step to an application, such
   as a second education activity in one school year.
8. An application with no steps has an "Add the program's steps" button.
9. When a program step has a value in Sets Status, completing the step
   sets the application to that status, such as Completed for a closeout
   step.

Due dates start empty. The team types a due date on a step when it has
one. Default due dates based on a cycle date or the start date can be
added later as settings on the program step, without changing any
existing rows.

Today, 3 of the 20 programs have a milestones template with step names:
Impact Grants (15 steps), Research Incubator (18), and P2P (15). The other
17 templates are empty tables. The migration creates all 48 as program
steps. It also creates an application step for every step row in the 182
tracking rows: 2,742 rows, 1,320 for Impact Grants and 1,422 for Research
Incubator. Only 8 of the 182 tracking rows have any completed date, all
for Impact Grants.

Today, flow 295 sets the follow-up date 180 days after an application
reaches "Completed - Final Survey Pending", as a prompt to send a final
survey. The new design has no automatic survey reminder. A team that wants
one sets a follow-up date by hand, or the administrator adds a reminder
rule with Days After set to 180.

#### tmProgramSteps (Program Steps)

One row per step on a program's checklist. Source: the `MilestonesTemplate`
table on each `Programs` row (48 steps across 3 programs), plus one new
shared step.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Step | `Title` | Text | Yes | The step name as the program manager wrote it, such as "Mentor training attendance" |
| Program | `Program` | Lookup to tmPrograms, indexed | | Empty means every program shares the step |
| Step Order | `StepOrder` | Number | Yes | Position on the checklist. The migration numbers the steps 10, 20, 30, and so on, so a team can put a new step between two others. |
| Is Optional | `IsOptional` | Yes/No | | The app never shows an optional step as the next step |
| Number Label | `NumberLabel` | Text | | What number the step asks for, such as "Mentors" or "Surveys taken". Empty means the step asks for no number. |
| Has Expense | `HasExpense` | Yes/No | | Yes when the team reports an amount spent with this step, such as a P2P education activity |
| Expense Category | `ExpenseCategory` | Choice: the Category options in tmProgramBudgetEntries | | The category of the Expense row the app adds for this step |
| Sets Status | `SetsStatus` | Choice: the Status options in tmProgramApplications | | When someone completes the step, the app sets the application to this status. Empty means the status does not change. The migration leaves it empty. |
| Active | `Active` | Yes/No, default Yes | | No keeps the step off new applications. Applications that already have the step keep it. |
| Notes, LegacyKey | | | | `Programs:<program id>:Step:<position>` |

The shared step is "Inquired", with no program and Step Order 0. Every
new application gets it. The app fills in its completed date when the
application is added: the form submission date when the application comes
from the form review screen, the consultation date when a project starts
from a consultation, and today's date otherwise. The person can change it.

The migration sets Is Optional to Yes on the six steps whose names start
with "(Optional)": four for Impact Grants and two for Research Incubator.

Ten of the 15 P2P steps ask for a number, and three of those also ask for
an amount spent. The migration sets these columns from the table below,
matched by the step's position in the template. The step names are
shortened here. The migration copies them exactly as written.

| Position | P2P step | Number Label | Has Expense | Expense Category |
|---|---|---|---|---|
| 1 | School participates | Students at the school | | |
| 2 | Mentor training attendance | Mentors | | |
| 3 | Education conference attendance | P2P students | | |
| 4 | Pre-test with P2P members | Surveys taken | | |
| 5 | Pre-test with the general school population | Surveys taken | | |
| 9 | Education activity | Participants | Yes | Education Activities |
| 10 | Recognition activity | Participants | Yes | Recognition Activities |
| 11 | Promotion activity | Participants | Yes | Promotion Activities |
| 12 | Post-test with P2P members | Surveys taken | | |
| 13 | Post-test with the general school population | Surveys taken | | |

The other five P2P steps ask for a date only: proposal received, proposal
reviewed, proposal feedback provided, mentor end-of-year feedback, and
closeout. No Impact Grants or Research Incubator step asks for a number.

#### tmApplicationSteps (Application Steps)

One row per step on one application. Source: the `Milestones` table on
each `ProgramParticipantTracking` row (2,742 step rows today).

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Step | `Title` | Text | Yes | Copied from the program step when the row is added, so a later rename does not change past applications |
| Application | `Application` | Lookup to tmProgramApplications, indexed | Yes | |
| Program Step | `ProgramStep` | Lookup to tmProgramSteps | Yes | The checklist row this step came from. The app reads Is Optional, Number Label, Has Expense, and Sets Status from it. |
| Program | `Program` | Lookup to tmPrograms, indexed | Yes | Written by the app from the application, so the app and reminder rules can filter steps by program |
| Program Cycle | `ProgramCycle` | Lookup to tmProgramCycles, indexed | | Written by the app from the application, so one query returns every step in a cycle. Empty when the application has no cycle. |
| Step Order | `StepOrder` | Number | Yes | Copied from the program step |
| Due Date | `DueDate` | Date, indexed | | Typed by the team. Empty unless someone fills it in. |
| Completed Date | `CompletedDate` | Date | | When the step was done |
| Reported Number | `ReportedNumber` | Number | | The number the step asks for, such as 12 mentors. The label comes from the program step. |
| Notes, LegacyKey | | | | `ProgramParticipantTracking:<id>:Step:<position>` |

The amount spent on a step is not a column here. It is an Expense row in
`tmProgramBudgetEntries` whose Step column points to this row.

`Program` and `ProgramCycle` are copies of the application's values, not
totals. SharePoint cannot filter one list by a column that is two lookups
away, so the app writes both when it adds the steps and updates them if
someone moves the application to another cycle.

This list grows faster than any other except To-dos: 16 to 19 rows for
each new application in a program that has a checklist. The app always
filters it by `Application`, `ProgramCycle`, or `Program`, and reminder
rules filter it by `DueDate`. All four are indexed, so the list can grow
past 5,000 rows.

#### tmProgramApplicationContacts (Program Application Contacts)

People attached to an application with a role. For P2P this is where
mentors, the principal, the counselor, and the sponsor contact for that
school year are recorded.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by code |
| Application | `Application` | Lookup to tmProgramApplications, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | Yes | |
| Role | `Role` | Choice: Applicant, Principal investigator, Co-investigator, Mentor, Student leader, Primary contact, Sponsor contact, Principal, Counselor, Other | Yes | |
| Notes, LegacyKey | | | | |

#### tmProgramBudgetEntries (Program Budget Entries)

One row per budget or expense line on an application, with no limit on the
number of lines. Money given to an applicant or a school is a Budget line.
Extra money given later is another Budget line with its own date. Money
spent is an Expense line, and when the team reports it with a step, the
line points to that step. Source: the nine `L1` to `L9` column groups (Item,
Category, Date, Amount) on each tracking row. Only one row in the current
data uses `L2`, and `L1` holds the default "Budget Allocation" line on every
row. The columns existed only to make the standard edit form usable; the
program tracking screen in the app edits lines as rows instead.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Item | `Title` | Text | Yes | From `LnItem`, such as "Budget Allocation" or "Pizza night" |
| Application | `Application` | Lookup to tmProgramApplications, indexed | Yes | |
| Entry Type | `EntryType` | Choice: Budget, Expense | Yes | Budget is money awarded or allocated. Expense is money spent. From the sign of `LnAmount`. |
| Step | `Step` | Lookup to tmApplicationSteps | | The step this amount was spent on, such as a P2P education activity. Empty for every other line. |
| Category | `Category` | Choice: General, Campaign, Conference, Education Activities, Food and Snacks, Promotion Activities, Recognition Activities | Yes | From `LnCategory` |
| Entry Date | `EntryDate` | Date | | From `LnDate` |
| Amount | `Amount` | Currency, minimum 0 | Yes | Always entered as a positive number. From the absolute value of `LnAmount`. |
| Signed Amount | `SignedAmount` | Calculated (currency) | | `=IF([Entry Type]="Expense",-[Amount],[Amount])`. Adding this column up gives the balance. |
| Notes, LegacyKey | | | | `ProgramParticipantTracking:<id>:L<n>` |

No column stores a total. Each time the app shows an application, it adds
up these rows to get the total awarded, the total spent, the balance, and
the balance in each category. The seven per-category balance columns on
the current list (General Balance, Campaign Balance, and so on) are
dropped.

Example: one school's year in P2P.

| Entry Date | Item | Entry Type | Amount | Category | Step |
|---|---|---|---|---|---|
| 2025-09-05 | Budget Allocation | Budget | 1,000.00 | General | |
| 2025-11-12 | Education activity | Expense | 350.00 | Education Activities | Education activity |
| 2026-02-03 | Recognition activity | Expense | 500.00 | Recognition Activities | Recognition activity |
| 2026-03-01 | Extra allocation | Budget | 300.00 | General | |
| 2026-04-20 | Promotion activity | Expense | 400.00 | Promotion Activities | Promotion activity |

The school received 1,300.00, spent 1,250.00, and has 50.00 left.

#### Projects

A project is work for a person that runs over weeks or months, such as
"Sleep Data Automation for Fitbit" or "EMA-CleanR". It usually starts
with a meeting, has more meetings along the way, produces something such
as a knowledge base article, a code repository, or a publication, and has
an end date. Projects use the same lists as applications, so they get
steps, contacts, a status, and to-dos without a separate set of lists.

- Each kind of project is a program with the type Project. The migration
  adds two: Automation Projects and Code Publishing.
- Each project is one row in `tmProgramApplications`, with no cycle. The
  person who asked for the work is the applicant, and Project Name holds
  the name. The app shows Application Date as Start Date and Closed Date
  as End Date.
- A project uses the statuses Inquiry, Accepted, Completed, Declined, and
  Withdrawn. The app shows Accepted as "In progress".
- Each meeting is a consultation whose Project or Application column
  points to the project. The consultation screen has a "Start a project"
  button. It adds the project with the consultation's PI as the applicant
  and the consultation date as the start date, then links the two.
- Results, such as a knowledge base article, a code repository, or a
  paper, are added as publications. Each one points to the project
  through its Projects and Applications column.

The same link works for other programs. A Research Incubator kickoff
meeting, for example, can point to that person's application.

### Activity lists

#### tmConsultations (Consultations)

Source: `Engagement History` (265 rows).

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Title (Optional) | `Title` | Text | | `Title` | |
| Attendees | `Attendees` | Lookup to tmPeople, multi | Yes | `Recipient` | The people who received the consultation. Staff from the providing team are not listed here. |
| Project PI or Main Contact | `PI` | Lookup to tmPeople, indexed | Yes | `PI` | |
| Consultation Date | `ConsultationDate` | Date, indexed | Yes | `Date` | Indexed so the app can find the people contacted since a date |
| Consultation Type | `ConsultationType` | Lookup to tmConsultationTypes, indexed | Yes | `ServicesReceived` | |
| Team | `Team` | Lookup to tmTeams | | projected `Service_x0020_Type_x003a_hiddenP` | Written by the app from the consultation type |
| Program | `Program` | Lookup to tmPrograms | | projected `Service_x0020_Type_x003a_hiddenP0` | Same |
| Project or Application | `Application` | Lookup to tmProgramApplications, indexed | | new | The project or application this meeting belongs to, if any. See [projects](#projects). |
| Follow Up Deadline | `FollowUpDate` | Date | | same | |
| Notebook Link | `NotebookLink` | Note | | `Notebook` | |
| Fiscal Year, Calendar Year | same | Calculated | | same | |
| Publications | `Publications` | Note | | same | |
| Funding | `Funding` | Note | | `ExternalGrants` | |
| Status | `Status` | Choice | | same | |
| Active | `Active` | Calculated | | same | |
| Submission Date, Resubmission Date | same | Date | | same | |
| Grant Features | `GrantFeatures` | Choice, multi | | same | |
| Amount Requested, Amount Awarded | same | Currency | | same | |
| Term of Funding (Months) | `FundingTermMonths` | Number | | `FundingTerm` | |
| Grant Start Date | `GrantStartDate` | Date | | same | |
| Assignee | `Assignee` | Lookup to tmPeople | | same | The staff member leading the consultation. Today a Person column. |
| Related Email Outreach | `RelatedEmails` | Lookup to tmEmailTracker, multi | | `RelatedEmail` | |
| Referral Source | `ReferralSource` | Text | | same | |
| Match Key | `MatchKey` | Text, indexed | | new | `Meeting:` and the meeting's `iCalUId`, when the consultation was filled in from a calendar. Microsoft Graph gives that ID the same value on every attendee's calendar, and each meeting of a repeating series has its own. The app uses it to find a meeting that anyone already logged. Not shown on forms. |
| Research taxonomy, Tags, Notes, SysVersion, SysFlow, LegacyKey | | | | | |

Dropped: the seven projected columns.

A consultation is one meeting on one date. Today 49 people have two or
more consultations, and no column connects those rows. `Application`
connects the meetings that belong to one project or application.

Lookup budget: with `Application`, `tmConsultations` has eight lookup
columns. With Created By and Modified By, that is 10 of the 12 lookup-type
columns SharePoint allows per query.

There is no column for staff who attended. The consultation type shows
which team provided the consultation, and `Assignee` shows who led it. When
someone picks an attendee who is a member of the providing team, the app
asks them to confirm, and reports that count consultation recipients leave
those team members out the same way. Add a Staff Attendees column only if
the center needs to report staff time.

#### tmEvents (Event Summary)

Hosted events with their registrants, attendees, and reporting data.
Source: `Event Attendance` (170 rows), shown today as "Event Summary".

The list keeps the display name Event Summary. The internal calendar is
already called Events and cannot be renamed, and SharePoint allows only
one list with a name on a site. The two lists hold different things: the
calendar shows what each team has going on and syncs with Outlook, and
this list tracks the events the center hosts, with the people who
registered and attended.

| Display name | Internal name | Type | Required | Source | Notes |
|---|---|---|---|---|---|
| Event Title | `Title` | Text, unique | Yes | `Title` | |
| Event Date | `EventDate` | Date, indexed | Yes | same | Indexed so the app can find the people contacted since a date |
| Program | `Program` | Lookup to tmPrograms, indexed | | `Program` | |
| Overall Rating | `OverallRating` | Number | | same | |
| Calculate Totals Automatically | `AutoCalculateCounts` | Yes/No | | same | Decides whether the app sets the two counts or a person types them. See [event counts](#event-counts). |
| # Registrants | `RegistrantsCount` | Number | | same | A stored number |
| # Attendees | `AttendeesCount` | Number | | same | A stored number |
| Event Location | `EventLocation` | Note | | same | |
| Event Webpage | `Webpage` | URL | | same | |
| Shared Folder | `SharedFolder` | URL | | same | |
| Event Recording | `EventRecording` | URL | | `Video` | |
| Center Expenses | `CenterExpenses` | Currency | | `Expenses` | |
| Total Cost | `TotalCost` | Currency | | `Cost` | |
| Event Description | `EventDescription` | Note | | same | |
| Event Year-Month, Fiscal Year, Calendar Year | same | Calculated | | same | |
| Research taxonomy, Tags, Notes, LegacyKey | | | | | |

Dropped: `Registrants`, `Attendees0`, `Speakers`, `Vendors` (moved to
`tmEventParticipants`).

#### Event counts

The two counts on an event stay as stored numbers. They are the exception
to the rule of no stored totals, because a person can enter an event with
only the totals, such as 85 attendees, and no list of the people who came.
Calculate Totals Automatically on the event decides how the counts are
filled in:

- When the box is checked, the app shows the event's lists of registrants
  and attendees. Each time someone changes those lists, the app sets the
  two counts from the event's rows in `tmEventParticipants`. The daily
  flow 274 sets them again, which covers rows that a flow added.
- When the box is not checked, a person types the two counts. The app
  does not show the lists, and nothing else changes the counts.

#### tmEventParticipants (Event Participants)

One row per person per event.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by code |
| Event | `Event` | Lookup to tmEvents, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | Yes | |
| Role | `Role` | Choice: Participant, Speaker, Vendor | Yes | From which multi-value lookup held the person |
| Registered | `Registered` | Yes/No | | Yes if the person was in `Registrants` |
| Attended | `Attended` | Yes/No | | Yes if the person was in `Attendees0` |
| Notes, LegacyKey | | | | `Event Attendance:<event id>:<person id>` |

A person who both registered and attended gets one row with both flags set.

#### tmPublications, tmCitations, tmReferrals

These change internal list name and lookup targets only, with a few column
renames:

| List | Column renames | Lookup targets |
|---|---|---|
| tmPublications | `RelatedEmail` to `RelatedEmails` | `PI`, `Authors` to tmPeople; `Consultations` to tmConsultations; `Programs` to tmPrograms; `Applications` to tmProgramApplications (new); `RelatedEmails` to tmEmailTracker |
| tmCitations | none | `Publication` to tmPublications |
| tmReferrals | none | `Client` and `Assignee` to tmPeople; `ReferredByTeam`, `ReferredToTeam` to tmTeams |

`Assignee` on `tmReferrals` is a Person column today and becomes a lookup
to tmPeople.

A referral records that one team sent a person to another team. It stays for
reporting. When someone saves a referral, the app adds one to-do for the
assignee, or for the receiving team when nobody is assigned. The to-do is due
on the referral's `FollowUpDate`. The app then sets `ReferralStatus` to
Completed, which means that the referral reached the other team, so nobody has
to open it again. The migration sets every old referral to Completed and adds
no to-do for it.

`tmPublications` also gets one new column, Projects and Applications
(`Applications`), a multi-value lookup to tmProgramApplications. With it, a
publication can point to the project or application it came from. The
`Consultations` and `Programs` lookups stay, although both are empty on
all 434 rows today.

Projected columns (`Authors_x003a_UniqName`, `Client_x003a_Email`, and so
on) are dropped everywhere. The app and reports read them through the
lookup.

#### tmEmailTracker (Email Tracker)

One row per email that a team wants on record. The email tracker screen is
a form that looks like an Outlook message. Source: `EmailTracker` (7
rows).

| Display name | Internal name | Type | Source | Notes |
|---|---|---|---|---|
| Email Subject | `Title` | Text | same | |
| Status | `EmailStatus` | Choice: Draft, Sent outside TrackMaster | new | Required. Migrated emails are Sent outside TrackMaster. A third status, Sent from TrackMaster, is added when the app can send email. |
| Date Sent | `DateSent` | Date | same | Empty on a draft |
| From | `Sender` | Lookup to tmPeople | same | Today a Person column shown as Sender. Starts as the signed-in person. |
| Team | `Team` | Lookup to tmTeams | same | Starts as the sender's team |
| Program | `Program` | Lookup to tmPrograms | same | |
| To | `ToRecipients` | Note | `EmailRecipients` | The To line as typed |
| CC | `CcRecipients` | Note | new | The CC line as typed |
| BCC | `BccRecipients` | Note | new | The BCC line as typed |
| Message | `Message` | Note, rich text | same | Formatted text pasted from Outlook keeps its formatting |
| Results and Outcomes | `Outcomes` | Note | `Notes` | Renamed so `Notes` keeps its usual meaning |
| # Recipients | `TotalRecipients` | Number | same | Typed by the sender. It can be higher than the number of recipient rows, such as for a group whose members TrackMaster does not have. |
| Copy Tags to Recipients | `CopyTagsToRecipients` | Yes/No | `TagsSync` | |
| Display Name | `DisplayName` | Calculated | `EmailDisplayName` | |
| Tags, SysVersion, SysFlow, LegacyKey | | | | |

Dropped: `GroupRecipients` (a group is now a line entry and its members
are recipient rows; no email has a value in it today),
`EmailRecipientsPeople` (each person becomes a row in `tmEmailRecipients`),
`PeopleCount` and `NewPeopleCount` (the app counts the recipient rows
instead), and `EmailOpenRate` and `EmailClickRate` (TrackMaster does not
get open or click rates, and no row has a value in either column).

The form has these parts:

- From, To, CC, BCC, and Email Subject lines, and a formatted message, laid
  out as in Outlook.
- Status, Date Sent, Team, and Program boxes.
- A Tags box, as on every other form, and the Copy Tags to Recipients box.
- A Save button.
- A Send button that is grayed out, with the hint "Sending from TrackMaster
  is not available yet." The status column is there now so that turning
  Send on later needs no list change.

Someone types or pastes email addresses, UniqNames, and the addresses of
groups and teams into the To, CC, and BCC lines, separated by commas, semicolons,
spaces, or new lines. A column copied from an export works. As someone
types, the form suggests people and groups by name and puts the picked
one on the line as its address. The form has no special handling for
pictures in the message.

When the app can send email, Send will save the email with the status
Sent from TrackMaster, and a flow will send it, because a browser cannot
send email. The flow will send to each person's own address and leave out
the people marked Do not contact.

#### tmEmailRecipients (Email Recipients)

One row per recipient of a tracked email. One filter on this list answers
whether a person received a communication. Source:
`EmailRecipientsPeople` on `EmailTracker` (4,872 rows).

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by the app |
| Sent Email | `SentEmail` | Lookup to tmEmailTracker, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | | Empty when the address matches nobody, and on the row of a group that the app could not expand |
| Line | `RecipientLine` | Choice: To, CC, BCC | | Empty on migrated rows, because the old list did not record it |
| Address | `Address` | Text, indexed | | What the sender typed for this recipient: an email address, a UniqName, or the address of a group. Empty for a person who was reached through a group or a team. |
| Group | `Group` | Lookup to tmGroups | | The group the person was reached through, as a member or as its leader. On the row of a group that the app could not expand, the group itself. |
| LegacyKey | | | | `EmailTracker:<email id>:<person id>` |

A person gets one row per email. When a person is on an email more than
once, the app keeps the row for the address typed for them over a row
from a group, and To over CC over BCC.

When someone saves an email, the app reads each entry on the To, CC, and
BCC lines and shows what it found, such as "Matched 212 of 230 addresses.
18 match nobody."

1. An entry that is the address of a group in `tmGroups`, by its
   MCommunity group address or its Teams account address: the form shows
   the group's members under it, the way Outlook expands a group. The app
   adds one row for each current member in `tmGroupMemberships`, and one
   for the group's leader when the group has one, with `Group` set. That
   covers every group that has members in TrackMaster:
   the MCommunity groups it syncs, the communities, and the manual groups.
2. A group in `tmGroups` that has no membership rows gets one row, with
   `Group` set and no person. The sender types the number of people in
   # Recipients.
3. An entry that is the address of a team in `tmTeams`, by its MCommunity
   group address or its Teams account address: the form shows the people
   in the team's Team Members column and the team's leader under it. It
   does not add the faculty leads. The app adds one row for each of
   them, with `Person` only. The To, CC, or BCC line keeps the
   team's address as typed. When the same address is on a group and on a
   team, the app uses the group.
4. An entry that is a person's UniqName, or an address in
   `tmPersonEmails`, gets one row with `Person` and `Address`.
5. An entry that matches nothing gets one row with `Address` only, so the
   address can still be searched. For unmatched addresses that end in
   `@umich.edu` or `@med.umich.edu`, the form offers to add those people.
6. A person marked Do not contact still gets a row when they received the
   email, and the form warns about them, such as "2 recipients are marked
   Do not contact".
7. When Copy Tags to Recipients is checked, the app adds the email's tags
   to each recipient who is a person, as rows in `tmTagLinks`. It skips a
   tag the person already has.

While the status is Draft, the app saves the three lines as typed and
shows what it found, but it saves no recipient rows, because nobody has
received a draft. It saves the rows when the status changes to Sent
outside TrackMaster. When someone changes the lines of a sent email
later, the app adds and removes only the rows that changed.

The app uses the members a group has on the day it saves the rows. Record
an email soon after sending it, so the rows match the people who received
it.

To find out whether an address received an email, the app looks the
address up in `tmPersonEmails` and filters this list by `Person`. It also
filters by `Address`, which finds addresses that match nobody.

The screen replaces flow 288, which reads the recipients and adds them to
People today.

This list has 4,872 rows after the migration and grows by 600 to 1,200
rows for each email, going by the seven emails tracked so far. The app
filters it by `SentEmail`, `Person`, or `Address`, and all three are
indexed.

#### tmFormSubmissions (Forms and Surveys)

One row per form or survey submission. A submission is also the record of
an inquiry, such as a school asking about P2P. Every submission adds a
to-do for the team that runs the program named on the form, so someone
reviews it. When the sender is not already in `tmPeople`, the submission
keeps their details as typed and waits for that review, instead of a flow
creating a person for everyone who writes in. Source: `FormSubmissions`
(219 rows, all with a program).

| Display name | Internal name | Type | Source | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | same | |
| Form Type | `FormType` | Choice | same | |
| Submitter | `Submitter` | Lookup to tmPeople, indexed | same | Set by the flow when the email matches a person, or by the team during review |
| Submitter Name | `SubmitterName` | Text | new | As typed on the form |
| Submitter Email | `SubmitterEmail` | Text, indexed | new | As typed on the form |
| Submitter Organization | `SubmitterOrganization` | Text | new | As typed on the form, such as a school name |
| Review Status | `ReviewStatus` | Choice: New, Linked, Added, Dismissed; default New | new | Whether the sender is in `tmPeople`. See below. |
| Organization | `Organization` | Lookup to tmOrganizations | new | For P2P and partner forms, the school or district the form is about |
| Program | `Program` | Lookup to tmPrograms, indexed | same | |
| Team | `Team` | Lookup to tmTeams | projected team | Written by code from the program |
| Source | `Source` | Text | same | |
| Details | `Details` | Note | same | |
| Membership Requested | `MembershipRequested` | Yes/No | `RequestMembership` | |
| Tags, LegacyKey | | | | |

| Review status | Meaning |
|---|---|
| New | The sender did not match anyone in `tmPeople`, and the team has not decided what to do yet. |
| Linked | The submission is linked to an existing person, by the flow or by the team. |
| Added | The team added the sender as a new person. |
| Dismissed | The team decided no person record is needed. |

When a submission arrives, the flow looks for the submitter email in
[tmPersonEmails](#tmpersonemails-person-emails), which has every address
of every person. If one matches, it sets `Submitter` and Linked. If the email ends in `@umich.edu`
or `@med.umich.edu`, the flow adds the person as it does today, because the
directory fills in their details. For any other email, it adds no person
and sets New. Every submission is saved in this list, whoever sent it. A
submission never creates a referral. When Membership Requested is Yes, the
form review screen shows it, and the review to-do brings it to the team.

Then the flow adds one to-do, "Review form submission", for the team that
runs the form's program, whoever the sender is. It is a team to-do: one
row that any member can finish. The flow fills Match Key with
`Form:<submission ID>`, so a rerun does not add a second one. The team
checks the to-do off on the app's form review screen. When the review
status is New, the screen first asks the team to add the person, link the
submission to someone already in TrackMaster, or dismiss it. For a P2P
inquiry, the same screen can also record the person's role at the school
and add an application with the status Inquiry.

The migration applies the same rule to the past. A person that a form flow
added with only an outside email is not migrated when no other list uses
that person, as described in the
[migration plan](migration-plan.md#people-who-are-not-migrated). Their
submissions keep the name, email, and organization as typed, with
`Submitter` empty. That is 60 people and 60 submissions today.

#### tmInteractions (Interactions)

One row per meeting, phone call, email, chat, note, or system note that is
not a consultation. New list. The [app plan](app-plan.md#interactions)
describes how the app fills it. Everyone with access to the site can read
every row.

A flow adds a [system note](app-plan.md#system-notes) to record something
about a row, such as what the flow changed. The row can be in any list, such
as `tmConsultations` or `tmEvents`, and List and Item ID say which row it is.
No one can pin a system note, so the
[cleanup rule](#tmcleanuprules-cleanup-rules) for interactions removes it
after 2 years.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Subject | `Title` | Text | Yes | Such as "Planning meeting for the spring symposium" |
| Interaction Type | `InteractionType` | Choice: Chat, Email, Meeting, Note, Phone call, System note, Other; indexed | Yes | Only flows add a system note |
| Interaction Date | `InteractionDate` | Date and time, indexed; default now | Yes | When it happened, or when the note was written |
| End Date | `EndDate` | Date and time | | When a meeting or a call ended |
| Details | `Details` | Note, plain text | | The notes, the current message of an email, or the text of a file. It holds about 64,000 characters. |
| Logged By | `LoggedBy` | Lookup to tmPeople, indexed | | The staff member who logged it. Empty for a system note. The app requires it for every other type. |
| Team | `Team` | Lookup to tmTeams | | The [current team](app-plan.md#current-team-and-remembered-filters) of the person who logged it |
| List | `ListName` | Text | | The list of the record this interaction is about, such as `tmOrganizations`. Empty when it is about people only. |
| Item ID | `ItemId` | Number, indexed | | The record's item ID in that list |
| Pinned | `IsPinned` | Yes/No | | Only a note can be pinned, and not a system note |
| Follow Up Date | `FollowUpDate` | Date | | |
| Source | `Source` | Choice: TrackMaster app, Shared mailbox, Migration, Flow; default TrackMaster app | Yes | How the row was added. A system note has Flow. |
| Match Key | `MatchKey` | Text, indexed | | `Email:` and the email's message ID, `Meeting:` and the meeting's `iCalUId`, as on `tmConsultations`, or `Merge:` and the item IDs of the two people in a [merge](app-plan.md#merging-people). The app and the flow use it to find an email, a meeting, or a merge that was already logged. An ID longer than the column allows is saved as its SHA-256 hash. Not shown on forms. |
| Tags, LegacyKey | | | | |

Lookup budget: two lookup columns, four with Created By and Modified By.

#### tmInteractionPeople (Interaction People)

One row per person on an interaction, so one interaction can be about
several people. A column that holds several people cannot be indexed,
which is why this is a bridge list, like `tmEventParticipants`.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by code |
| Interaction | `Interaction` | Lookup to tmInteractions, indexed | Yes | |
| Person | `Person` | Lookup to tmPeople, indexed | | Empty when the address matched nobody |
| Address | `Address` | Text, indexed | | The email address found for this person in an email or a meeting. Empty when someone picked the person by name. |
| Contact Date | `ContactDate` | Date, indexed | | The date of the interaction, copied here so the app can find recent contacts with one filter. Empty for a note or a system note. |
| LegacyKey | | | | |

### Administration lists

| List | Source | Changes |
|---|---|---|
| tmAutomations | `AutomationFlows` (66 rows) | Rename only. Same columns. |
| tmAutomationRequests | `AutomationRequests` (152 rows, not migrated) | Created empty. `PI` points to tmPeople, `Event` to tmEvents, `Group` to tmGroups, `Flow` to tmAutomations. Projected columns dropped. The 152 past requests are logs and stay in the archive. The list and flow 162 stay, because the app asks a flow for work by adding a row here. Two columns, two request types, and one status are new. See [tmAutomationRequests](#tmautomationrequests-automation-requests). |
| tmDigitalAssets | `Shared Digital Assets Tracker` (76 rows) | `AssetID` to `AssetId`, `Team` display name stays "Owner". `Assignee` is a Person column today and becomes a lookup to tmPeople. |

#### tmAutomationRequests (Automation Requests)

One row per request for a flow to do some work. The app adds the row,
flow 162 reads it, and the flow writes the status and the result on the
same row. The app plan describes how the app
[asks for an update](app-plan.md#update-now) and the
[screen that shows the requests](app-plan.md#automation-requests).

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Submission | `Title` | Text; the default is a formula that gives the date and time | Yes | When the request was added. The formula is the one on the current list. |
| Automation Type | `AutomationType` | Choice | | The work that is asked for. The choices are listed below. |
| Status | `Status` | Choice: Submitted, Running, Finished, Failed, Canceled; default Submitted | Yes | The flow sets it. The app sets Canceled when a site owner cancels a request that is still Submitted. Failed is new. |
| Person | `Person` | Lookup to tmPeople, indexed | | New. The person to update, for "Update one person". |
| Result | `Result` | Note, plain text | | New. What the flow reports when it stops, such as how many people it updated or why it failed. |
| Default Contact Type | `ContactType` | Choice: the contact types | | For "Refresh publications for a contact type", the contact type whose people the flow refreshes |
| Group | `Group` | Lookup to tmGroups | | For "Sync Group members for a specific group" |
| List of Users | `UserList` | Note | | The people a request is for, when it is for several |
| Flow Name | `Flow` | Lookup to tmAutomations | | The flow that worked on the request |
| Flow Instance Link | `FlowInstanceLink` | Link | | The flow's run in Power Automate, when the flow saves it |
| PI | `PI` | Lookup to tmPeople | | Kept from the current list, for the import requests |
| Event | `Event` | Lookup to tmEvents | | Kept from the current list, for the import requests |
| Override Participants | `OverrideParticipants` | Yes/No, default Yes | | Kept from the current list, for the import requests |
| Template | `Template` | Note, rich text | | Kept from the current list, for the import requests |
| Submission Form | `SubmissionForm` | Calculated, text | | Kept from the current list. It names the form from the four Confirm columns. |
| ConfirmPeopleUpload, ConfirmPIAssignment, ConfirmEventAttendanceUpload, ConfirmEventRegistrationUpload | The same | Yes/No | | Kept from the current list. Not in the All Items view. |
| LegacyKey | | | | |

The choices of Automation Type:

| Choice | Notes |
|---|---|
| Update one person | New. The app adds it for "Update now" on a person. |
| Refresh publications for a contact type | New. A site owner adds it in the app. |
| Update multiple People using MCommunity and Office 365 | On the current list |
| Sync Group members for a specific group | On the current list |
| Sync Programs to Events Calendar | On the current list |
| Add People in bulk by copying and pasting UniqNames | An import request |
| Add or update People in bulk using a spreadsheet | An import request |
| Assign a Primary Investigator to multiple people | An import request |
| Add event registrants to existing event | An import request |
| Add event attendees to existing event | An import request |
| Add event speakers to existing event | An import request |
| Add event summaries in bulk using a spreadsheet | An import request |

The app's own import screens replace the seven import requests. Phase 6
of the [app plan](app-plan.md#phases) then lists the choices and columns
that nothing uses any longer, the administrator confirms the list, and
`lists.js` leaves them out. Until then the list keeps them.

A site member can add a row to this list directly in SharePoint, because
the list has the site's permissions. So a flow that should run only for
a site owner checks who added the row.

Lookup budget: five lookup columns, seven with Created By and Modified
By.

### Research terms and tags

Research terms and tags are rows in TrackMaster's own lists. They are not
term store columns, because term store columns are hard to read and write
from code. Four lists hold them:

| List | One row is | Who can change it |
|---|---|---|
| `tmTaxonomy` | One research term | Administrators only |
| `tmTags` | One tag | Anyone can add a tag |
| `tmTaxonomyLinks` | One research term on one record | Anyone who can edit the record |
| `tmTagLinks` | One tag on one record | Anyone who can edit the record |

The taxonomy and the tags are two lists because SharePoint sets
permissions for a whole list. With two lists, SharePoint itself refuses a
staff member who tries to add a research term, and lets the same person
add a tag.

#### tmTaxonomy (Taxonomy)

One row per research term. Source: the three term sets in the term store
that the Research Areas, Research Methodologies and Applications, and
Population Focus columns use today. Records use 115 of their terms today:
72, 20, and 23.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Term | `Title` | Text | Yes | Not unique, because the same name can be under two parents |
| Term Set | `TermSet` | Choice: Research Areas, Research Methodologies and Applications, Population Focus | Yes | Indexed |
| Parent Term | `ParentTerm` | Lookup to tmTaxonomy, indexed | | The term one level up, in the same term set. Empty for a term at the top of its set. |
| Active | `Active` | Yes/No | | No hides the term from the boxes on forms. Records that have the term keep it. |
| Notes, LegacyKey | | | | `LegacyKey` = `TermStore:<term GUID>` |

Each term set is a tree. A term points to its parent, the same way an
organization points to its parent organization. A term such as
"Postpartum depression" would point to "Depression", and that term to
"Mood disorders". The list is small, so the app reads it once when it
opens and builds the trees in the browser.

Permissions: staff can read this list. Only administrators can add,
change, or delete a row. They do that on the taxonomy and tags screen,
where they add a term, rename it, move it under another parent, merge it
into another term, or mark it inactive.

#### tmTags (Tags)

One row per tag. Source: the Enterprise Keywords values in the Tags
column of the current lists. Records use 249 tags today.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Tag | `Title` | Text, unique, indexed | Yes | SharePoint refuses a second tag with the same name |
| Active | `Active` | Yes/No | | No hides the tag from the Tags box on forms |
| Notes, LegacyKey | | | | `LegacyKey` = `Keyword:<term GUID>` |

Tags are a flat list. Anyone can add a tag by typing it into a Tags box.
The box suggests the tags that match what the person has typed, so they
pick one that exists before adding a new one.

Permissions: staff can add rows. In the list's advanced settings, choose
"Create items and edit items that were created by the user". A staff
member can then fix a tag they just added, and only administrators rename
or delete a tag that someone else added. This setting does not apply to
a person whose permission level lets them manage lists, so give staff the
Contribute level on this list.

#### tmTaxonomyLinks (Taxonomy Links) and tmTagLinks (Tag Links)

One row per research term on a record, and one row per tag on a record.
The two lists have the same columns, except that one has `Term` and the
other has `Tag`.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Title | `Title` | Text | | Filled by the app |
| Term | `Term` | Lookup to tmTaxonomy, indexed | Yes | On `tmTaxonomyLinks` only |
| Tag | `Tag` | Lookup to tmTags, indexed | Yes | On `tmTagLinks` only |
| List Name | `ListName` | Text | Yes | The internal name of the record's list, such as `tmPeople` |
| Item ID | `ItemId` | Number, indexed | Yes | The record's item ID in that list |
| LegacyKey | | | | `<source list>:<item id>:<column>:<term GUID>` |

A link row names its record by list name and item ID, the same way a
to-do does. It does not use a lookup to the record, because a lookup
column points to one list, and a term or a tag can be on a record in any
list.

How the app uses these lists:

- Every record screen has a Tags box. The screens for people,
  consultations, events, program cycles, and program applications also
  have a box for each of the three term sets, where someone picks terms
  from the tree. Showing the boxes on another screen needs no list change.
- When a record opens, the app reads its rows from both link lists, with
  one filter on `ItemId` and `ListName` for each list.
- When someone saves a record, the app adds a row for each term or tag
  that was added and deletes the row for each one that was removed. It
  does not add the same term or tag to a record twice.
- When someone deletes a record in the app, the app deletes its link rows.
- To find the records that have a term, the app filters `tmTaxonomyLinks`
  on `Term`. To include the terms under it, such as everything under
  "Depression", the app takes those term IDs from the tree and filters on
  all of them.
- Adding a tag to many records, such as the recipients of an email, adds
  link rows and does not change the records. No flow that runs when a
  person changes is started, and the person's modified date stays as it
  was.
- SharePoint refuses to delete a term or a tag that is on a record,
  because the `Term` and `Tag` lookups restrict deletes. The app then says
  how many records have it, such as "This tag is on 12 records", and
  offers to merge it into another one or to mark it inactive. Merging
  moves the link rows to the other term or tag.

After the migration, `tmTaxonomyLinks` has 955 rows and `tmTagLinks` has
1,904 rows. People have 1,549 of the tag rows.

### Lists kept as they are

The Events calendar (`Events`, template 106) is not changed at all. It is
the SharePoint events list, synced with Outlook, and its columns cannot be
customized. Its name, columns, and data stay as they are, and no other list
looks it up.

When the migration goes to another site, the migration screen can copy
the calendar's events there. That copy is off unless the administrator
turns it on, and it is unavailable when the source and the destination
are the same site. This is decision 132 in the
[app plan](app-plan.md#list-setup-and-migration).

Two of its columns hold the names of programs and teams as fixed choices:

- `Program` (choice) lists program titles. Flow 287 rewrites these choices
  from the Programs list whenever a program changes. After cutover it reads
  from `tmPrograms` instead.
- `Category` (choice, required) lists team and topic names, such as
  Communication, Membership, and Mobile Technologies. No flow syncs these
  choices today, so the administrator edits them by hand when a team is
  added or renamed. Flow 259 copies the chosen category to Outlook.

Both columns stay choice columns. Reports that need to join a calendar
event to a program match on the program title.

The calendar's Tags column also stays as it is and still uses the term
store. Tags on calendar events are not rows in `tmTagLinks`. Eight
calendar events have tags today.

### App settings, reminders, and to-dos

#### tmFieldSettings (Field Settings)

Controls which columns each team, program type, or program sees on the
app's forms, in what order, and with what label. It lets a team track
extra columns without a code change. The
[redesign overview](redesign-overview.md#team-specific-fields) explains
why this approach was chosen over generic user-defined fields. The
migration creates this list and adds five starting rows for the Project
type, listed below. The administrator adds the rest.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Label | `Title` | Text | Yes | Text shown on the form, such as "IRB number" |
| List | `ListName` | Choice: the `tm` list internal names | Yes | Such as `tmConsultations` |
| Column | `ColumnName` | Text | Yes | Column internal name, such as `IrbNumber` |
| Team | `Team` | Lookup to tmTeams | | Empty means every team |
| Program Type | `ProgramType` | Choice: the Program Type options in tmPrograms | | Empty means every program type |
| Program | `Program` | Lookup to tmPrograms | | Empty means every program |
| Section | `Section` | Text | | Heading the column appears under on the form, such as "Funding" |
| Sort Order | `SortOrder` | Number | | |
| Visibility | `Visibility` | Choice: Show, Hide, Read only; default Show | Yes | |
| Is Required | `IsRequired` | Yes/No | | The app warns when this column is empty for this team, program type, or program, and saves anyway |
| Help Text | `HelpText` | Text | | One short sentence shown under the box |
| Active | `Active` | Yes/No | | |

A column with no rows in this list shows for everyone, which is how the
standard columns work. A column with at least one row shows only where a
matching row says Show or Read only. When more than one row matches, the
app uses the most specific one: a row for the program, then a row for the
program type, then a row for the team, then a row with none of them. The
app finds the team and program from the item being edited, such as the
consultation type's team or the application's program, and the program
type from the program.

Program steps are not columns, so they have no rows here. They are rows in
[tmProgramSteps](#tmprogramsteps-program-steps).

The List column offers the internal names of the 42 lists. The Record
Files library is not one of them, because it has no form in the app.

Example: the Data and Design team wants an IRB number on consultations. The
administrator adds a text column `IrbNumber` to `tmConsultations`, then adds
one row here with List = `tmConsultations`, Column = `IrbNumber`,
Team = Data and Design, Section = Funding, and Visibility = Show. Other
teams do not see the box, and the value is a normal column that exports,
flows, and reports can filter and total.

Example: projects have a name, and they use other labels for two dates.
The migration adds these five rows, all with List =
`tmProgramApplications` and Visibility = Show:

| Column | Program Type | Label | Why |
|---|---|---|---|
| `ProjectName` | Project | Project Name | Only projects have a name |
| `ApplicationDate` | empty | Application Date | Keeps the column showing for every other type |
| `ApplicationDate` | Project | Start Date | The more specific row gives projects their own label |
| `ClosedDate` | empty | Closed Date | Keeps the column showing for every other type |
| `ClosedDate` | Project | End Date | The more specific row gives projects their own label |

#### tmSavedViews (Saved Views)

One row per view that a person saved for a list screen in the app: the
columns, the filters, the sort order, and the grouping. New list.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| View Name | `Title` | Text | Yes | |
| List | `ListName` | Text | Yes | The internal name of the list the view shows, such as `tmPeople` |
| Owner | `Owner` | Lookup to tmPeople | Yes | The person who saved it |
| Shared With | `SharedWith` | Choice: Only me, A team, Everyone; default Only me | Yes | |
| Team | `Team` | Lookup to tmTeams | | For a view that is shared with a team |
| View Settings | `ViewSettings` | Note | | Written by the app. Not shown on forms. |
| Notes, LegacyKey | | | | |

The app hides an "Only me" view from other people. It is not a secret,
because anyone who can open the list in SharePoint can read its rows.

#### tmEmailDomains (Email Address Endings)

One row per email address ending and the organization that uses it, such
as `larkmoor.example.org` for Larkmoor Community Schools. The app uses
the list only to suggest an organization for a new person. New list,
filled from a file the administrator supplies. See
[email address endings](app-plan.md#email-address-endings) in the app
plan.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Domain | `Title` | Text, unique | Yes | Lower case, with no `@` and no `www.` |
| Organization Name | `OrganizationName` | Text | Yes | The official name |
| Organization Type | `OrganizationType` | Choice: the Organization Type options in tmOrganizations | | |
| Parent Organization Name | `ParentOrganizationName` | Text | | Empty when there is none |
| City | `City` | Text | | |
| State/Province | `StateProvince` | Text | | As in the file, such as `MI` |
| Country/Region | `CountryRegion` | Text | | |
| Website | `Website` | URL | | |
| NCES ID | `NcesId` | Text | | The national school or district number, when known |
| Confidence | `Confidence` | Choice: High, Medium | | High when the source shows an email address with this ending. Medium when only the website has it. |
| Source | `Source` | Note | | The page where the ending was found |
| Organization | `Organization` | Lookup to tmOrganizations | | Empty until a person accepts a suggestion that adds the organization |
| LegacyKey | | | | |

#### tmReminderRules (Reminder Rules)

One row per rule that creates to-dos from a date on a list, such as "remind
the assignee 3 days and 1 day before a consultation's follow-up date, if it
is still open". Anyone can make a rule that reminds themselves. Team
leaders and site owners can make rules that remind other people. The
app's reminder rules screen builds the column choices from the chosen
list, so rules can use custom columns too.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Rule Name | `Title` | Text | Yes | Such as "Consultation follow-up" |
| List | `ListName` | Choice: the `tm` list internal names | Yes | Such as `tmConsultations` |
| Date Column | `DateColumn` | Text | Yes | Internal name of a date column on that list, such as `FollowUpDate` |
| Days Before | `DaysBefore` | Choice, multi: 30, 14, 7, 3, 1, 0 | | When to remind before the date. 0 means on the date. Fill in this or Days After. |
| Days After | `DaysAfter` | Number | | Remind this many days after the date instead, such as 180 for six months |
| Remind When Overdue | `RemindWhenOverdue` | Yes/No, default Yes | | Keep listing the to-do every day after the due date until it is done |
| Tell Manager After | `TellManagerAfter` | Number | | Days after the due date. If the to-do is still open and the assigned person has a manager, it is added to the manager's daily summary. Empty means never. |
| Condition Column | `ConditionColumn` | Text | | Internal name, such as `Status` |
| Condition | `Condition` | Choice: equals, does not equal, is one of, is not one of, is empty, is not empty | | |
| Condition Value | `ConditionValue` | Text | | Such as "Completed; Withdrawn". Separate several values with semicolons. |
| Team | `Team` | Lookup to tmTeams | | Only items for this team, through the item's team or its program's team |
| Program | `Program` | Lookup to tmPrograms | | Only items for this program |
| Send To | `SendTo` | Choice: Person on the item, Team on the item, Specific people, Me | Yes | Me is the person who made the rule. Team on the item makes one to-do that any member can finish for the team. Specific people makes a separate to-do for each person, for work that each of them has to do. |
| Recipient Column | `RecipientColumn` | Text | | For Person on the item, a column that points to a person, such as `Assignee`. For Team on the item, a team column such as `ReferredToTeam`. When the list has no team column, the team of the item's program. |
| Team When Empty | `TeamWhenEmpty` | Yes/No | | For Person on the item: when that column is empty, remind the item's team instead |
| Recipients | `Recipients` | Lookup to tmPeople, multi | | For Specific people. For Me, the app fills in the person who made the rule. |
| Message | `Message` | Text | | One sentence added to each to-do, such as "Check whether the PI needs more help." |
| Active | `Active` | Yes/No | | |
| Notes, LegacyKey | | | | |

The migration creates these four rules. They do what flows 286, 300, and
301 do today for consultations and applications, plus the cycle reminder
teams asked for and a rule for interactions:

| Rule | List and date | When | Condition | Send to |
|---|---|---|---|---|
| Consultation follow-up | `tmConsultations`, `FollowUpDate` | 3 days and 1 day before, and on the date | `Status` is not one of Completed; Declined; Declined on Resubmission; Withdrawn | `Assignee`, or the consultation's team when empty |
| Interaction follow-up | `tmInteractions`, `FollowUpDate` | On the date | None | `LoggedBy` |
| Application follow-up | `tmProgramApplications`, `FollowUpDate` | On the date | `Status` is not one of Completed; Declined; Withdrawn | `Assignee`, or the program's team when empty |
| Application closing | `tmProgramCycles`, `ApplicationClosingDate` | 7 days and 1 day before | `Status` is not one of Cycle Ended; Closed | The program's team |

A referral has no rule, because saving one adds its to-do at once.

A rule reads one list. Steps have their own due dates, so a team that
types due dates on its steps can add a rule on `tmApplicationSteps`, such
as Date Column = `DueDate`, Days Before = 3 and 0, Condition Column =
`CompletedDate`, Condition = is empty, and Send To = Team on the item.
The step row has the program, so the to-do goes to the team that runs it.
None of the starting rules does this, because step due dates start empty.

#### tmTodos (To-dos)

One row per follow-up that a person or a team needs to do. Most to-dos come
from a reminder rule, and both the app and the reminder flow add those. The
form flows add one for each form submission. In the app, saving a referral
adds one, and typing `@` and the name of a person or a team in a note adds one
for them. Anyone can also add a one-time to-do in the app, on an item or on
its own. The app shows each person their own to-dos and the open to-dos of
their teams, and they check them off when done.

A to-do belongs to one person or to one team, never both. A team to-do is
a single row, not a copy for each member. Every member sees that one row
in the app and in their daily summary. When one member checks it off, it
is done for the whole team, it leaves everyone's list, and Modified By
shows who did it.

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| To-do | `Title` | Text | Yes | Filled by the flow from the rule name and the item title, or typed |
| Assigned To | `AssignedTo` | Lookup to tmPeople, indexed | | For a to-do that belongs to one person. Empty for a team to-do. |
| Team | `Team` | Lookup to tmTeams, indexed | | For a to-do that belongs to a whole team. Empty when Assigned To is filled. |
| List | `ListName` | Text | | The list of the item, such as `tmConsultations`. Empty for a to-do on its own. |
| Item ID | `ItemId` | Number | | |
| Item Link | `ItemLink` | URL | | Opens the item in the app |
| Reminder Rule | `ReminderRule` | Lookup to tmReminderRules | | Empty for a one-time to-do |
| Due Date | `DueDate` | Date | Yes | The date from the item plus the rule's Days After, or the date typed for a one-time to-do |
| Next Reminder Date | `NextReminderDate` | Date, indexed | | The next day this to-do appears in the daily summary. Set by the flows. |
| Status | `Status` | Choice: Open, Done, Dismissed; default Open | Yes | Indexed |
| Completed Date | `CompletedDate` | Date | | |
| Last Sent Date | `LastSentDate` | Date | | The last day the to-do was in a daily summary |
| Match Key | `MatchKey` | Text, indexed | | Filled by the app or the flow as rule ID, list, item ID, person or team, and due date, so both can find the to-do again and neither adds it twice. For a form review to-do, `Form:<submission ID>`. For a referral, `Referral:<referral ID>`. For a mention, `Mention:` and the list, the item ID, and the person or team, such as `Mention:tmInteractions:4120:Person:214`. Not shown on forms. |
| Notes, LegacyKey | | | | |

The app builds to-dos from the rules too. When a person opens it, it checks the
rules for that person's records and their teams' records, at most once every few
hours. It adds a to-do only when no to-do has the same match key, so to-dos work
before the flows below are built.

Two daily flows use these lists:

1. **Build to-dos**, early each morning. For each active rule, it reads the
   items whose due date falls between 90 days ago and the furthest Days
   Before value from today, and that meet the condition, team, and
   program. The due date is the item's date, plus Days After when the rule
   has it. The flow adds a to-do for each item and recipient that does not
   have one yet: one row when the recipient is a person, and one row when
   the recipient is a team. It marks open rule to-dos as Done when the item
   no longer matches, such as when the status changed to Completed, the
   date was cleared, or the item was deleted. When the date on an item
   changes, the flow marks the old to-do as Done and adds a new one with
   the new due date.
2. **Send daily summary**, an hour later. It collects open to-dos whose
   Next Reminder Date is today or earlier. It lists each person's own
   to-dos in their message, lists each team to-do in the message of every
   member of that team without copying the row, and adds overdue to-dos to
   the manager's message when a rule says to tell the manager and the
   assigned person has a manager. It
   sends each person one message, by email or in Microsoft Teams based on
   their Notification Preference setting in `tmPeople`. Then it sets Last
   Sent Date
   and moves Next Reminder Date to the next Days Before date, to the next
   day when the to-do is overdue and the rule says to keep reminding, or
   clears it. Checkpoint 8.4 changes one part of this message. It lists a team
   to-do only for the people whose Primary Team it is, and always for the team
   leader (decision 113). The app still shows it to everyone on the team.

Done and dismissed to-dos stay on the list for reporting. The flows and
the app filter on the indexed `Status` column, so the list can grow past
5,000 rows without reaching the view threshold. A
[cleanup rule](#tmcleanuprules-cleanup-rules) removes done and dismissed
to-dos older than two years.

#### tmCleanupRules (Cleanup Rules)

One row per rule that removes rows older than a number of months from a
list. New list. The app's Cleanup screen and a monthly flow run the
active rules, and every row they remove goes to the site's recycle bin.
See [cleanup and deleted rows](app-plan.md#cleanup-and-deleted-rows) in
the app plan.

Site members can read this list and only site owners can change it,
because a rule removes rows.

The migration adds two rules:

| Rule | List and date | Keep for | Condition |
|---|---|---|---|
| Interactions older than 2 years | `tmInteractions`, `InteractionDate` | 24 months | `IsPinned` does not equal Yes |
| Finished to-dos older than 2 years | `tmTodos`, `DueDate` | 24 months | `Status` is one of Done; Dismissed |

| Display name | Internal name | Type | Required | Notes |
|---|---|---|---|---|
| Rule Name | `Title` | Text | Yes | Such as "Interactions older than 2 years" |
| List | `ListName` | Choice: the `tm` list internal names | Yes | |
| Date Column | `DateColumn` | Text | Yes | Internal name of a date column on that list, such as `InteractionDate` |
| Keep For (Months) | `KeepForMonths` | Number, default 24 | Yes | Rows whose date is older than this are removed. At least 1. |
| Condition Column | `ConditionColumn` | Text | | Internal name, such as `IsPinned` |
| Condition | `Condition` | Choice: the same options as on tmReminderRules | | Only rows that meet the condition are removed |
| Condition Value | `ConditionValue` | Text | | Separate several values with semicolons |
| Active | `Active` | Yes/No | | |
| Last Run Date | `LastRunDate` | Date and time | | Set by the app or the flow |
| Rows Removed | `RowsRemoved` | Number | | How many rows the last run removed |
| Notes, LegacyKey | | | | |

### Record files

#### tmRecordFiles (Record Files)

A document library that holds the files of records, such as the agenda
of a consultation or the application a school sent. Today those files are
attached to rows. In the new model no row has attached files, so each
file has its own version history, can be shared on its own, and shows on
the app's Files screen.

- **Address.** `/tmRecordFiles`, next to the site's other libraries.
- **Folders.** Each record that has files has one folder, named with the
  list's internal name and the record's item ID, such as
  `tmRecordFiles/tmConsultations/412`. The app adds the folder when
  someone adds the record's first file.
- **No names in addresses.** A folder name has only the list and the
  number, so no person's name is part of a file's address.
- **Finding a record's files.** The app reads the record's folder. The
  library needs no column that points to the record.
- **Permissions.** The site's own. Sharing a file or a folder gives that
  person access to that file or folder only.

| Display name | Internal name | Type | Notes |
|---|---|---|---|
| Name | `FileLeafRef` | File | Built in. The file's name. |
| Legacy Key | `LegacyKey` | Text, indexed | For a file the migration copied: the old list and row it was attached to, such as `Engagement History:124` |

### Indexes and uniqueness

| List | Unique | Indexed |
|---|---|---|
| tmPeople | `UniqName` | `UniqName`, `PreferredEmail`, `Organization`, `UmSchool`, `LegacyKey` |
| tmPersonEmails | `Title` | `Title`, `Person`, `LegacyKey` |
| tmOrganizations | `Title` | `Title`, `ParentOrganization`, `LegacyKey` |
| tmOrganizationContacts | | `Organization`, `Person`, `LegacyKey` |
| tmGroupMemberships | | `Group`, `Person`, `LegacyKey` |
| tmCommunityRules | | `Community`, `LegacyKey` |
| tmProgramApplications | | `ProgramCycle`, `Program`, `Applicant`, `Organization`, `LegacyKey` |
| tmProgramApplicationContacts, tmProgramBudgetEntries | | `Application`, `LegacyKey` |
| tmProgramSteps | | `Program`, `LegacyKey` |
| tmApplicationSteps | | `Application`, `Program`, `ProgramCycle`, `DueDate`, `LegacyKey` |
| tmEventParticipants | | `Event`, `Person`, `LegacyKey` |
| tmEmailRecipients | | `SentEmail`, `Person`, `Address`, `LegacyKey` |
| tmTaxonomy | | `TermSet`, `ParentTerm`, `LegacyKey` |
| tmTags | `Title` | `Title`, `LegacyKey` |
| tmTaxonomyLinks | | `Term`, `ItemId`, `LegacyKey` |
| tmTagLinks | | `Tag`, `ItemId`, `LegacyKey` |
| tmFormSubmissions | | `Submitter`, `SubmitterEmail`, `Program`, `LegacyKey` |
| tmTodos | | `AssignedTo`, `Team`, `Status`, `NextReminderDate`, `MatchKey`, `LegacyKey` |
| tmConsultations | | `PI`, `ConsultationDate`, `ConsultationType`, `Application`, `MatchKey`, `LegacyKey` |
| tmEvents | `Title` | `EventDate`, `Program`, `LegacyKey` |
| tmInteractions | | `InteractionType`, `InteractionDate`, `LoggedBy`, `ItemId`, `MatchKey`, `LegacyKey` |
| tmInteractionPeople | | `Interaction`, `Person`, `Address`, `ContactDate`, `LegacyKey` |
| tmEmailDomains | `Title` | `Title`, `LegacyKey` |
| tmPublications | `DOI`, `DimensionsID` | `LegacyKey` |
| tmGroups | `Title`, `McommunityGroup` | `LegacyKey` |
| tmTeams, tmPrograms, tmConsultationTypes, tmUmSchools | `Title` | `LegacyKey` |
| all other lists | | `LegacyKey` |

### Choices in the list definitions

The tables above do not say these things. Most of them are choices in
[lists.js](../src/app/parts/lists.js), where they can be changed.

- **Deleting a row that a lookup points to.** Only the Term and Tag
  lookups on the two link lists refuse the delete. On the current lists,
  13 of the lookups that the new lists keep have a rule: 10 refuse the
  delete, and 3 delete the rows that point to the deleted row. The new
  lists do not copy those rules. To add one, put `onDelete: 'Restrict'`
  or `onDelete: 'Cascade'` on the lookup.
- **Indexes.** A column is indexed when its own row or the indexes table
  says so.
- **Saved Views.** View Name, List, Owner, and Shared With are required,
  because the app cannot show a view without them.
- **Email Address Endings.** State/Province and Country/Region are plain
  text, because the imported file has values such as `MI`. Source is a
  multi-line text column, so a long page address fits.
- **Interaction Date** starts as the current date and time.
- **The Record Files library** keeps the version settings that SharePoint
  gives a library. `src/app/parts/setup.js` decides this.
- **Required columns.** The definitions follow the Required column of
  each table. Where a table has none, a column is required when it is
  today. Date Sent, From, and Team on Email Tracker are not, so that a
  person can save a draft with only a subject.
- **Choice options that stay the same** are copied from the current
  lists. "Choice 20" in Honorific is left out, because no person uses it.
- **Formulas** are the ones that the current lists have, with the new
  column names. Three differ:
  - The validation rule of MCommunity Group on Groups contains an error
    today (`#NAME?`). The new list has the corrected rule.
  - Display Name on Email Tracker leaves out the date when Date Sent is
    empty, because a draft has no date.
  - Display Name and Contact Name on People no longer name the dropped
    Company and School Affiliation columns.
- **Notes columns** keep formatted text on the lists where they have it
  today, and are plain text on the new lists.
- **Lookups** show the Title of the row they point to. The shared library
  decides this, in `src/spdev/parts/lists.js`.
- **System Version and System Flow** start at 1 and "NA" on every list
  that has them.

### Conclusion

Every list above holds one kind of row, every relationship is a lookup or a
bridge row, and every migrated row can be traced back to its source through
`LegacyKey`. Use this page as the checklist when creating lists, and the
[migration plan](migration-plan.md) for the order and the field-by-field
transforms.

### Additional resources

- [Redesign overview](redesign-overview.md)
- [TrackMaster app plan](app-plan.md)
- [Entity relationship diagrams](erd.md)
- [Organizations, schools, and Peer-to-Peer](organizations-and-schools.md)
- [Data migration plan](migration-plan.md)
- [Power Automate flow impact](flow-impact.md)
- [SharePoint list view lookup threshold](https://learn.microsoft.com/en-us/office365/servicedescriptions/sharepoint-online-service-description/sharepoint-online-limits):
  the 12-column limit referenced above.

[Back to project README](../README.md)
