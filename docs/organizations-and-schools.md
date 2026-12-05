<!--
This file is part of TrackMaster
docs/organizations-and-schools.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-04
Summary: Design for organizations, their contacts, U-M schools, and how the Peer-to-Peer program is tracked by school and year.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Organizations, schools, and Peer-to-Peer

[Back to project README](../README.md)

This page explains how organizations and schools are modeled in the new
structure and how the Peer-to-Peer Depression Awareness program (P2P) uses
them. It is for the administrator who will approve the organization crosswalk
and for the developer building the organization directory and program
tracking screens in the TrackMaster app. Column details are in the
[target data model](data-model.md).

### Current state

- `Company` on People is a choice column with 43 options, but 104 distinct
  values are in use because the column allows typed-in values. 2,247 people
  have a value; 2,011 of them are "Michigan Medicine" or "University of
  Michigan". The rest are school districts, a few foundations, and other
  universities. 91 values are used by three people or fewer.
- `School Affiliation` on People is a choice column with 95 options. Only 11
  options match a row in the Appointing Schools list, and those cover 1,422
  people. The other 76 distinct values in use are K-12 schools and a few
  U-M units written differently from the Appointing Schools list, covering
  232 people. Some K-12 names appear twice with different spellings.
- 226 people have the contact type "Peer-to-Peer Partner". Their
  `School Affiliation` holds the school and `Company` holds the district.
- Appointing Departments store their school as text in `field_1`, with no
  link to the Appointing Schools list.
- The Organizations list exists with 19 columns and zero rows. Its contact
  columns are single lookups per role, with no history.
- Program Participant Tracking reads the school from the participant's
  People record through a projected column. The participant is expected to
  be the principal, so a principal change rewrites the school on past rows.

### Organizations

`tmOrganizations` holds every external organization. The University of
Michigan and Michigan Medicine are rows too, so each person has exactly one
primary organization. The `ParentOrganization` lookup gives the hierarchy.

Example rows:

| Name | Type | Parent | School level |
|---|---|---|---|
| Washtenaw Intermediate School District | Intermediate school district | | |
| Saline Area Schools | School district | Washtenaw Intermediate School District | |
| Harvest Elementary School | School | Saline Area Schools | Elementary |
| Saline High School | School | Saline Area Schools | High |
| Chris Collins Foundation | Foundation | | |
| University of Michigan | University | | |
| Michigan Medicine | Health system | University of Michigan | |
| Eastern Michigan University | University | | |

Rules:

- A school always has a parent district when the district is known. A
  private or charter school with no district has no parent.
- The app shows the hierarchy as a tree and lets a user add a child
  under any organization.
- `Aliases` holds other spellings, one per line, so the migration and the
  app's search can match "Millcreek Middle School" to "Mill Creek
  Middle School".
- `DisplayName` adds the city in parentheses so two schools with the same
  name can be told apart in a plain SharePoint drop-down.

### Contact roles

`tmOrganizationContacts` records which people hold which roles at which
organizations, with start and end dates. One organization can have many
contacts, one person can be a contact for many organizations, and a role can
change hands without editing history.

| Role | Meaning |
|---|---|
| Primary contact | The person TrackMaster users call first. For a school, often the school social worker or the P2P advisor. |
| Executive contact | Owner, director, superintendent, or account executive. |
| Principal | School principal. Schools only. |
| Counselor | School counselor. Schools only. |
| Sales contact | For vendors and partners with a commercial relationship. |
| Technical contact | For vendors and technical partners. |
| Billing contact | For vendors and sponsors who invoice or are invoiced. |
| Sponsor contact | A person at a different organization, such as a foundation, who runs the relationship on the organization's behalf. The row's organization is the school; the person's own organization is the foundation. |
| Staff | Any other person who works there and is worth linking. |

Example of a principal change at Harvest Elementary School:

| Person | Role | Start date | End date |
|---|---|---|---|
| Person A | Principal | 2021-08-01 | 2025-06-30 |
| Person B | Principal | 2025-07-01 | |

The "Change principal" action in the organization directory screen sets
the end date on the current row and adds the new row in one step. Past P2P
applications still show Person A as the principal for their years, because
the application contacts list (below) records who held the role in that
cycle.

### U-M schools and departments

`tmUmSchools` replaces Appointing Schools and `tmUmDepartments` replaces
Appointing Departments and Schools. The department now looks up its school
instead of storing the school name as text. `tmUmSchools` gains an `Aliases`
column so the migration can match the U-M values found in
`School Affiliation`, such as "Literature, Sciences, and the Arts" for the
College of Literature, Science, and the Arts.

U-M schools are not organizations. They are units inside the University of
Michigan organization, and they are only meaningful for U-M contacts.

### Affiliation rules for people

Which fields a person has depends on who they are.

| Contact kind | Organization | U-M School | Appointing Department |
|---|---|---|---|
| U-M faculty or staff (Member, Prospective Member, U-M Staff, EFDC Staff, EFDC Leadership, Alumni, Undergraduate Student) | University of Michigan or Michigan Medicine | Their school or college | Their department, when known |
| Peer-to-Peer Partner at a school | The school | empty | empty |
| Peer-to-Peer Partner at a district office | The district | empty | empty |
| Foundation or community partner staff | The foundation or partner | empty | empty |
| Vendor | The vendor | empty | empty |
| Faculty at another university (U-M External Partner, Other) | The other university | empty | empty |

The MCommunity and Office 365 sync flows that fill `School Affiliation` today
keep their logic and write the matching `tmUmSchools` row ID instead of text.
They never touch `Organization` for a contact whose organization is not
University of Michigan or Michigan Medicine.

### Peer-to-Peer tracking

P2P reports by school and school year. The redesign keeps all programs in
one application list and uses the program's `TrackingMode` to switch
behavior.

- `tmPrograms` row "Peer-to-Peer Depression Awareness (P2P)" has
  `TrackingMode` = Organizations and `ShortName` = P2P.
- `tmProgramCycles` keeps one row per school year, such as "P2P 2025-2026".
- `tmProgramApplications` has one row per school per cycle, from the
  school's first inquiry onward. `Organization` is the school. `Applicant`
  is empty. `PrimaryContact` is whoever runs the program for that school in
  that year, which may be a foundation person. `SponsorOrganization` is the
  foundation when one is involved. A school that asks about P2P and then
  decides not to take part keeps its row with the status Withdrawn.
- `tmProgramApplicationContacts` records the people involved that year with
  a role: Mentor, Principal, Counselor, Primary contact, Sponsor contact,
  Student leader.
- The P2P checklist (school participates, mentor training, education
  conference, pre-test, proposal, activities, post-test, mentor feedback,
  closeout) becomes 15 rows in `tmProgramSteps`, used exactly as the P2P
  team wrote them. Each school's application gets its own row for each
  step in `tmApplicationSteps`, plus the shared first step, "Inquired".
- Every P2P step has a completed date. Ten of the steps also ask for a
  number, such as the number of mentors or the number of surveys taken,
  and a step is complete when it has both. The team checks the steps off
  in order, and the next step that is not done shows where the school is.
- `tmProgramBudgetEntries` holds budget and expense lines, one row per
  line, by category (Campaign, Conference, Education Activities, Food and
  Snacks, Promotion Activities, Recognition Activities, General). The P2P
  team gives each school an amount, recorded as a Budget line. When a
  school reports an education, recognition, or promotion activity, the
  team enters the amount spent on that step, and the app saves it as an
  Expense line linked to the step. Extra money given later in the year is
  another Budget line.

With this structure, a report by school and year is a join of
applications to organizations and cycles, with dates and counts from the
application's step rows and money from its budget rows. Nothing depends on
who the principal is today.

Example: the school year 2025-2026 for Harvest Elementary School.

| List | Row |
|---|---|
| tmProgramCycles | P2P 2025-2026 |
| tmProgramApplications | P2P 2025-2026: Harvest Elementary School (Saline), Organization = Harvest Elementary School, Sponsor Organization = Chris Collins Foundation, Primary Contact = Person C, Status = Accepted |
| tmProgramApplicationContacts | Person B as Principal, Person D as Counselor, Persons E, F, G as Mentor, Person C as Sponsor contact |
| tmApplicationSteps | Inquired, completed 2025-08-20. School participates, completed 2025-09-02, 410 students. Mentor training attendance, completed 2025-09-18, 3 mentors. Education conference attendance, completed 2025-10-07, 12 P2P students. The other 12 steps are not done yet, and the next step is the pre-test with P2P members. |
| tmProgramBudgetEntries | Budget: Budget Allocation, 500.00, General. Expense: Pizza night, 120.00, Food and Snacks, with no step. The app shows a balance of 380.00. |

### App behavior for P2P

The program tracking workspace changes when the selected program's tracking
mode is Organizations:

1. The "Add application" picker searches `tmOrganizations` by name, alias,
   and city, limited to type School by default, with an option to add a new
   school under a chosen district.
2. When a school is picked, the app reads its current contacts from
   `tmOrganizationContacts` and proposes them as application contacts
   (principal, counselor, primary contact, sponsor contact). The user can
   accept, remove, or add people.
3. The application form shows the school's steps in order as a checklist.
   Checking a step saves today's date. The form asks for the number when
   the step has one, and for the amount spent on the three activity
   steps. When something is missing or a step is out of order, the app
   warns and saves anyway.
4. The app calculates totals on the application and counts on the cycle
   each time it shows them. No column stores them.
5. The cycle screen groups applications by district, then school, and
   shows step progress as "4 of 16 steps done" with the next step.
6. When a school asks about P2P through a form, the P2P team gets a to-do
   to review it. When the sender is new, the form review screen lets them
   add the person, record their role at the school, and add an application
   with the status Inquiry for the current cycle.

The organization directory screen shows, for any school, every application
by year with its contacts, steps, and counts. That is the P2P history
view.

### Seeding organizations from current values

The migration creates organizations from the values in use on People. Before
any rows are written, a crosswalk file is generated, reviewed by a person,
and approved. The file has one row per distinct source value.

| Column | Meaning |
|---|---|
| `source_field` | `Company` or `SchoolAffiliation` |
| `source_value` | The exact text in use |
| `people_count` | How many people have it |
| `action` | `organization`, `um_school`, `alias`, or `ignore` |
| `organization_name` | The canonical name to create or match |
| `organization_type` | One of the organization types |
| `parent_name` | The canonical name of the parent, if any |
| `school_level` | For schools |
| `city` | For schools, to fill `DisplayName` |
| `um_school_name` | For `um_school` actions, the matching tmUmSchools name |
| `notes` | Reviewer remarks |

Proposed rules for the generated draft, which the reviewer may override:

- `Company` values "Michigan Medicine" and "University of Michigan" map to
  the two U-M organizations.
- `SchoolAffiliation` values that match a tmUmSchools name or alias become
  `um_school`.
- `SchoolAffiliation` values ending in "School", "Academy", "High", or
  "Middle", or that belong to a person whose `Company` is a district, become
  a `School` organization with `parent_name` = that `Company` value.
- `Company` values containing "Schools", "School District", "Public
  Schools", or "Consortium" become `School district`. Values containing
  "Intermediate School District" or "ISD" become `Intermediate school
  district`.
- `Company` values containing "Foundation" become `Foundation`; values
  containing "University" or "College" become `University`.
- Two values that differ only by spacing, punctuation, or case are merged,
  and the second becomes an `alias` of the first.
- Anything else becomes `Community partner` for the reviewer to confirm.

After the crosswalk is approved, the migration creates organizations in two
passes (all rows first, then parents), then sets `Organization` and
`UmSchool` on each person. For Peer-to-Peer Partners whose job title
contains "Principal" or "Counselor", it also creates a current row in
`tmOrganizationContacts` with that role and an empty start date, since the
start date is unknown.

### Conclusion

Organizations become real rows with a hierarchy, contact roles carry dates so
history survives staff changes, U-M schools are separate from K-12 schools,
and a P2P application points at the school itself. Read the
[migration plan](migration-plan.md) for the crosswalk and seeding steps.

### Additional resources

- [Target data model](data-model.md)
- [Redesign overview](redesign-overview.md)
- [Data migration plan](migration-plan.md)
- [NCES school search](https://nces.ed.gov/ccd/schoolsearch/): source for
  optional national school IDs.

[Back to project README](../README.md)
