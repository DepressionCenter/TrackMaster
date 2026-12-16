<!--
This file is part of TrackMaster
docs/flow-impact.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-16
Summary: Classification of all TrackMaster Power Automate automations into retire, change, re-point, and no change, with the reason for each.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Power Automate flow impact

[Back to project README](../README.md)

This page lists every automation in the Automations List as of the
2026-10-13 snapshot (66 rows, including 5 that are already turned off and
one duplicate) and says what the redesign means for each. It is a checklist
for the person updating the flows. The IDs are the item IDs in the
Automations List. It has the decisions about the
[TrackMaster app](app-plan.md) through 2026-12-16, except two parts. The
[planned changes](#changes-described-later) section names them.

### Categories

- Retire: the new structure or the TrackMaster app makes the flow unnecessary. Turn
  it off at cutover and delete it after the first full cycle.
- Change: the flow needs logic changes beyond pointing at a new list or
  renamed column. The reason column says what changes.
- Re-point: the flow only needs its list references, column names, and
  environment variables updated. Column renames are listed in the
  [data model](data-model.md).
- No change: the flow takes the list name as a parameter and works as is.

Totals: 22 retire, 28 change, 15 re-point, 1 no change. Two new daily flows
are added for reminders and to-dos, and one monthly flow for cleanup; see
[new flows](#new-flows).

### Flows that stay

The TrackMaster app does everything that follows from a person saving a
row: titles, copies of a program or team on a related row, steps on a new
application, and closed dates. The app also calculates totals each time it
shows them, so no flow has to keep stored totals current.

The app cannot start a flow. When it needs work that only a flow can do, it
adds a row to `tmAutomationRequests`. Flow 162 reads the row, does the work or
calls the flow that does it, and writes the status and the result on the same
row.

A flow stays only when one of these is true:

| A flow stays when | Examples |
|---|---|
| The work must happen on a schedule, with nobody signed in | Building to-dos, sending the daily summary, the daily directory and group updates |
| The work starts from something outside the app | A form notification email, a change in an MCommunity group, an edit in the Outlook calendar |
| The work needs something the browser cannot do | Sending email, calling the U-M directory with its key, changing the choices of a column |

The app's logic runs only when people edit through the app. An edit made
directly in a SharePoint list skips it, so the new lists stay out of the
site navigation. Flow 285 is an exception. It keeps Primary Team right when
someone changes a team directly in the list, because Primary Team decides who
gets notifications.

### Flows to retire

| ID | Flow | Reason |
|---|---|---|
| 251 | TrackMaster Flow - Update Consultation Type Hidden Fields When Changes Occur | The hidden copy columns on Consultation Types no longer exist. Consultations get real `Team` and `Program` lookups, written by the app. |
| 296 | TM: Add New Program Participants | The program tracking screen in the app bulk-adds applications from pasted UniqNames or picked schools. |
| 283 | TM: Update Event Participants | The event participants screen in the app writes `tmEventParticipants` rows directly. |
| 282 | TrackMaster Sub Flow - UpdateEventParticipants | Called only by 283 and the automation request path; replaced by the app. |
| 263 | TM: Duplicate Publicity | The Publicity list is not in use and is not migrated. |
| 290 | TM: Move Prospect to People List | Already off. The Prospects list it reads no longer exists. |
| 271 | TrackMaster Flow - Email Center Members | Already off. |
| 272 | TrackMaster Sub Flow - Update People item using Teams | Already off. Replaced by 248. |
| 247 | TrackMaster Daily Flow - Get MCommunity Groups from RSS and Save to CSV | Already off. Replaced by 308. |
| 307 | TrackMaster Daily Flow - Get MCommunity Groups from API and Save to CSV (older copy) | Already off. Duplicate of 308. |
| 286 | TrackMaster Daily Flow - Send Follow Up Reminders | Replaced by reminder rules for consultations and applications, and the two new to-do flows. The default rules remind the same people on the follow-up date, as today. A referral needs no rule, because saving it adds a to-do that is due on its follow-up date. |
| 300 | TM: Set Program Participant Reminder | Replaced by the "Set follow-up" action on the application screen, which sets `FollowUpDate` and `Assignee`. The application follow-up rule then creates the to-do. The app can also download a calendar file for anyone who wants the date in Outlook. |
| 301 | TM: Set Consultation Reminder | Same as 300, on the consultation screen. |
| 294 | TrackMaster - Process Changes to Program Cycle Summary | The app fills in the cycle's `Title` on save. The cycle has no stored totals to update. The hidden program columns no longer exist. The step that moves every open application to "Completed - Final Survey Pending" when a cycle ends is replaced by "End cycle" on the program tracking screen, which asks first and then marks the accepted applications as Completed. |
| 295 | TrackMaster - Process Changes to Program Participant Tracking | The app fills in the application's `Title` and `Program`, sets `ClosedDate` when the status changes to Completed, Declined, or Withdrawn, and adds the program's steps to a new application as rows in `tmApplicationSteps`. The `ApprovalStatus` default and the `Participant:_hiddenSchool` logic have nothing left to update. The follow-up date set 180 days after "Completed - Final Survey Pending" is removed, and nothing replaces it: a team that wants a survey reminder sets a follow-up date by hand, or the administrator adds a reminder rule. |
| 297 | TrackMaster Sub Flow - Update Program Statistics | The app calculates applicant and recipient counts, award totals, amounts spent, and balances from `tmProgramApplications` and `tmProgramBudgetEntries` each time it shows them. No column stores them. |
| 298 | TrackMaster Daily Flow - Update Program Statistics Hourly | It only called 297 every hour. |
| 288 | TrackMaster Flow - Sync Email Tracker Recipients to People List | The email tracker screen reads the To, CC, and BCC lines, expands each group that has members in TrackMaster and each team, adds the group's or team's leader, and saves one row per recipient in `tmEmailRecipients`. It offers to add unmatched U-M people, and it copies tags as rows in `tmTagLinks` when the box is checked. The stored contact counts are dropped. |
| 289 | TrackMaster Flow - Link Do Not Contact to People | The Do Not Contact List is not migrated. The Do Not Contact checkbox on People is the only setting. |
| 291 | TrackMaster Flow - Process Changes in People List | Both of its jobs are gone. Team membership is edited on `tmTeams`, and no Do Not Contact List is left to update when a person changes. |
| 253 | TrackMaster Flow - Send Referral Notifications | Saving a referral in the app adds a to-do for the receiving team or person, and the daily summary sends it (decision 96). The app sets the referral to Completed at once. |
| 305 | TrackMaster Flow - Create Membership Requests from New Form Submissions | Form submissions no longer create referrals (decision 97). Every submission already gets a review to-do for the team that runs the form's program, and the form review screen shows whether the person asked for membership. |

### Flows that need logic changes

| ID | Flow | Change |
|---|---|---|
| 162 | TrackMaster Flow - Process Automation Requests | Reads `tmAutomationRequests` (created empty) and `tmAutomations`. Handles two new request types: "Update one person", which names the person in the new Person column, and "Refresh publications for a contact type". Sets `Status` to Running when it starts, and to Finished or Failed when it stops. Writes what happened in `Result`, and the link to its run in `FlowInstanceLink`. Leaves a request alone when its status is Canceled. For a whole contact type, it first checks that a site owner added the row, because any site member can add one directly in SharePoint. |
| 249 | TM: Update Contact Info Now | Flow 162 calls its work for the person in the request, so it no longer starts from a button on a row. Uses `tmPeople`. Skips each field checked in the person's `LockedFields`. |
| 303 | TM: Refresh Publications | Flow 162 calls its work, for one person or for every active person of a contact type, so nobody has to start it by hand. Uses `tmPeople`. |
| 285 | TrackMaster Flow - Update Team Member Accounts After Updating Teams List | Gets one new job: it keeps `PrimaryTeam` on `tmPeople` right when someone changes a team directly in the list (decision 106). A new member who has no Primary Team gets this team. When a person leaves their Primary Team, it changes to another team they are on, or to empty. The app does the same when someone saves a team there. Its old jobs end: `TeamMemberAccounts` is dropped, and the emails it copied into Consultation Types have no column any more. |
| 287 | TrackMaster - Sync Program Changes | Remove the part that copies program names into hidden columns on cycles and applications, since those columns no longer exist. Keep the part that rewrites the Events calendar's `Program` choices, reading program titles from `tmPrograms`. The calendar cannot be customized, so its `Program` column stays a choice column. |
| 275 | TrackMaster Sub Flow - Update Common People Fields | Writes `UmSchool` as a lookup ID (match the guessed school name against `tmUmSchools` name and aliases) instead of `SchoolAffiliation` text. Writes `Organization` as the University of Michigan or Michigan Medicine row ID instead of `Company` text, and only when the current value is empty or one of those two. Writes the MCommunity department to the `Department` text column instead of the old choice column. Skips each field checked in the person's `LockedFields`. Stops reading `PrimaryTeamEngagement`. Stops reading and writing `_SysProfile`, which is dropped. |
| 248 | TrackMaster Sub Flow - Update Person with Info from Office 365 Account | Same school, organization, and `LockedFields` changes as 275. Stops writing `Address`, which is dropped. Writes `OrcidId`, `XTwitter`, and `MichiganExperts` instead of `ORCID`, `Twitter`, and `MREID`. Uses the team of the person who created the record where it now uses `PrimaryTeamEngagement`. Finds the person's Michigan Medicine account and writes it to `TeamsAccount` as today, because that column is still a Person column. Its "Resolve person" step does not change. After it finds the account, it adds the account's address as a Michigan Medicine row in `tmPersonEmails` when the person does not have that row. |
| 277 | TrackMaster Sub Flow - Get Person Info from MCommunity | Returns the school name as today; add the `tmUmSchools` ID to its output so callers do not repeat the match. |
| 244 | TrackMaster Sub Flow - Update People with info from Spreadsheet | Spreadsheet columns for school and company must be resolved to `UmSchool` and `Organization` IDs, with a clear error row when no match exists. The upload template changes to match: it drops Home Phone, Fax Number, and Mailing Address, and uses the new names for ORCID iD, Scopus Author ID, X (Twitter), and Michigan Experts. Email columns in the spreadsheet become rows in `tmPersonEmails`, and the first one becomes `PreferredEmail` when the person has none. |
| 302 | TrackMaster Flow - Process Form and Survey Notification Emails | Stops creating a person for every sender. Fills `SubmitterName`, `SubmitterEmail`, and `SubmitterOrganization` from the form, then looks for a person with a matching UniqName, or with that address in `tmPersonEmails`. If one matches, it sets `Submitter` and `ReviewStatus` = Linked. If the email ends in `@umich.edu` or `@med.umich.edu`, it adds the person as today. Otherwise it adds no person and sets `ReviewStatus` = New. For every submission, whoever sent it, it adds one "Review form submission" to-do for the team that runs the form's program, with `MatchKey` = `Form:<submission ID>`. Form fields for school and district resolve to `tmOrganizations` rows (create a School row under the district when missing, following the crosswalk rules), and the `Organization` lookup is set. Never clears `DoNotContact` on a person. |
| 299 | TrackMaster Flow - Process P2P Manual Requests | Same changes as 302: no new person for an unknown outside sender, and a review to-do for the P2P team on every request. Stops writing `PrimaryTeamEngagement`. Recording a principal or counselor in `tmOrganizationContacts` moves to the form review screen, after the team adds or links the person. |
| 274 | TrackMaster Daily Flow - Update Metadata and Hidden Fields | Event counts and `LastEventAttendanceDate` come from `tmEventParticipants` (count rows with `Attended` = Yes per event; latest event date per person) instead of the `Attendees0` lookup. As today, it sets the counts only for events with Calculate Totals Automatically checked. Speaker history comes from rows with `Role` = Speaker. Stops reading and writing `PrimaryTeamEngagement` and `_SysProfile`. The first is replaced by `PrimaryTeam`, which only staff have, and the second is dropped. It reads `TeamsAccount` only to fill `_SysProfile`, so it stops reading that too. |
| 276 | TrackMaster Sub Flow - Update Last Service Dates in People List | An applicant may be an organization. For `TrackingMode` = Organizations, use `tmProgramApplicationContacts` people instead of `Applicant`. Count only applications that are Accepted or Completed as services received. |
| 281 | TrackMaster Sub Flow - Get Community by Program or Team | Takes one `tmCommunityRules` row and returns the people who match it, by rule type: consultation attendees and PIs, event participants from `tmEventParticipants`, applicants and contacts from `tmProgramApplications` and `tmProgramApplicationContacts`, or group members from `tmGroupMemberships`. Applies the team, program, Attended Only, Accepted Only, and Months to Look Back settings. The Publicity part is removed. |
| 279 | TrackMaster Sub Flow - Get Event Participants | Read `tmEventParticipants` filtered by event or program and role instead of the `Attendees0` lookup. |
| 284 | TrackMaster Sub Flow - EventSummaryUpload | Writes registrants and attendees as `tmEventParticipants` rows (upsert on event and person) instead of multi-value lookups. |
| 242 | TrackMaster Sub Flow - Add Group to Person | Upserts a `tmGroupMemberships` row (set `LeftDate` to empty if a past row exists, otherwise add) instead of appending to the multi-value lookup. Sets `IsCenterMember` and `CenterMembershipJoinDate` when the group has `IsCenterMembershipGroup` = Yes. |
| 266 | TrackMaster Sub Flow - Remove Group from Person | Sets `LeftDate` on the current membership row instead of removing the lookup value. Clears `IsCenterMember` for the center group. |
| 254 | TrackMaster Sub Flow - Get Group Members from People List | Reads current rows from `tmGroupMemberships` and returns People IDs and UniqNames through the `Person` lookup. |
| 241 | TrackMaster Sub Flow - Update Group Membership Using CSV File | Computes the difference between the CSV and the current `tmGroupMemberships` rows for the group, then calls 242 and 266 only for the differences. Today it patches the lookup on every person. |
| 280 | TrackMaster Sub Flow - Update Community Membership | Runs daily instead of on request. For each group with `GroupType` = Community, calls 281 for each active rule, then adds `tmGroupMemberships` rows with `Source` = Community rule for new matches and sets `LeftDate` on Community rule rows for people who no longer match. Never changes rows from other sources. When someone removed a person by hand and the person still matches a rule, the flow adds a new row for them, which is intended. |
| 260 | TrackMaster Sub Flow - Get Team Info | Finds a person's teams from the leader, the faculty leads, and the members on `tmTeams` instead of `PrimaryTeamEngagement`. When the person is on two teams, returns both, with their `PrimaryTeam` as the main one (decision 106). Reads the team's `TeamsAccount` as a text email address, and stops reading `TeamMemberAccounts`, which is dropped. |
| 243 | TrackMaster Sub Flow - Parse UniqName CSV | Stops reading the old `PreferredEmail` override on People. For a value that is an email address, it looks for the person in `tmPersonEmails`. |
| 245 | TrackMaster Subflow - Create People Fast by UniqName Only | Stops writing the old `PreferredEmail` override. When it adds a person by an outside address, it sets the new `PreferredEmail`, and flow 270 adds the address rows. |
| 270 | TrackMaster Flow - Cleanup Tasks When Adding New People | Adds the person's rows in `tmPersonEmails`: the U-M address when the UniqName is a U-M one, and `PreferredEmail` when it is filled. Sets `PreferredEmail` to the U-M address when it is empty. Skips an address that already has a row. |
| 309 | TrackMaster Sub Flow - Get Membership Manager Info | Finds the membership manager's row in `tmPeople` by the email in the environment variable. It looks for the address in `tmPersonEmails`, where every person with a Michigan Medicine account has that account's address. It returns the row's ID instead of the account, because `Assignee` is a lookup. Gets the manager's team from 260's new output. Flow 305, which assigns a membership request to this manager today, is retired. Retire this flow too if no other flow calls it. |
| 292 | TrackMaster Sub Flow - Batch-Update Tags in List Items | Adds a row in `tmTagLinks` for each item and tag, and adds a tag to `tmTags` when it is new, instead of writing the Tags column. With Replace Existing, it first deletes the item's other tag rows. Its inputs stay the same. Going by the step names, only flow 288 calls it today, and 288 is retired. Retire this flow too if no other flow calls it. |
| 273 | TrackMaster Sub Flow - Add Comment to List Item | Adds a [system note](app-plan.md#system-notes) about the row instead of a comment, because comments are turned off on the new lists (decision 196). It still takes the list name as a parameter, so it works for every list. See [system notes from flows](#system-notes-from-flows). |

### Flows that only need re-pointing

| ID | Flow | Notes |
|---|---|---|
| 240 | TrackMaster Daily Flow - Populate PowerAutomate Flows List | `tmAutomations`. |
| 246 | TrackMaster Daily Flow - Update Group Membership | `tmGroups`, filtered on `GroupType` = MCommunity instead of `Sync`. The center membership group is found by `IsCenterMembershipGroup` instead of an environment variable. |
| 250 | TrackMaster Daily Flow - Update People list with info from Office 365 | `tmPeople`. |
| 255 | TM: Quick Add by Email or UniqName | `tmPeople`. |
| 257 | TrackMaster Sub Flow - Get Group and Team Info from MCommunity Email | `tmGroups`, `tmTeams`, `McommunityGroup`. |
| 258 | TrackMaster Sub Flow - Get Group Members from MCommunity CSV File | Reads a document library; no list change. |
| 259 | TrackMaster Flow - Sync Calendar Categories After Updating | No list change; the calendar is not changed. It copies the item's category to Outlook. No flow updates the `Category` choices themselves, so the administrator edits them by hand when a team changes. |
| 261 | TrackMaster Sub Flow - Get Team Lead Email | `tmTeams`, `Leader`. |
| 262 | TrackMaster Sub Flow - Extract UniqNames from Spreadsheet | No list change. |
| 267 | TrackMaster Sub Flow - Get Group Lead Email | `tmGroups`, `Leader`. |
| 269 | TrackMaster Sub Flow - PeopleUpload | Calls 244 and 245. |
| 278 | TrackMaster Sub Flow - Get Service Recipients | `tmConsultations`, `tmConsultationTypes`, `ConsultationType`, `Team`. |
| 304 | TrackMaster Sub Flow - Get Michigan Experts Data | `tmPeople`, `tmPublications`, and the renamed `XTwitter`, `OrcidId`, and `MichiganExperts` columns. It fills social media columns only when they are empty, so it never replaces a person's main account. |
| 306 | TrackMaster Sub Flow - Get Group Members from MCommunity API | No list change. |
| 308 | TrackMaster Daily Flow - Get MCommunity Groups from API and Save to CSV | `tmGroups`. |

### Flows with no change

| ID | Flow | Notes |
|---|---|---|
| 293 | TrackMaster Sub Flow - Batch-Update List Items | Takes the list name as a parameter. Writes `SysFlow`, so pass the new column name. |

### Flows that the import screens replace

The app's import screens do the bulk imports of people, events, and
consultations that flows do today (decision 121). They come in phase 6 of the
[implementation plan](implementation-plan.md#phase-6-bulk-entry-imports-and-dropped-files),
before the cutover. These four flows are part of those imports:

- 244, Update People with info from Spreadsheet
- 262, Extract UniqNames from Spreadsheet
- 269, PeopleUpload
- 284, EventSummaryUpload

The tables above still count them under the change that each one would need.
Wait with those changes until phase 6. The administrator then confirms the
request types that nothing uses any longer, and each of the four flows is
retired when no other flow calls it.

### New flows

| Flow | Schedule | What it does |
|---|---|---|
| TrackMaster Daily Flow - Build To-dos | Daily, early morning | Reads each active row in `tmReminderRules`, adds a `tmTodos` row for each matching item and recipient that does not have one, and marks rule to-dos as Done when their item no longer matches. |
| TrackMaster Daily Flow - Send Daily Summary | Daily, one hour after the first | Sends each person one message listing their open to-dos, their teams' open to-dos, and overdue to-dos of the people they manage when a rule says so. Sends by email or in Microsoft Teams, based on `StaffNotificationPreference` in `tmPeople`, to the person's U-M address. |

The [data model page](data-model.md#tmtodos-to-dos) describes both flows
step by step. The app also builds to-dos from the rules when a person opens it.
Both write the same Match Key, so neither adds a to-do that is already there.
To-dos then work before these flows are built.

Flow 280 also changes from running on request to running daily, so communities
stay current without anyone starting it.

#### System notes from flows

Any flow can record something about a record, such as what it changed on a
consultation or an event (decision 196). A new flow calls flow 273 for this,
as the flows of today do, and gives it the list name, the item ID, and the
text. Flow 273 then adds one row in `tmInteractions`:

| Column | Value |
|---|---|
| `InteractionType` | System note |
| `Source` | Flow |
| `InteractionDate` | Now |
| `ListName` | The internal name of the list, such as `tmPeople`, `tmConsultations`, or `tmEvents` |
| `ItemId` | The item ID of the record in that list |
| `Details` | The text |
| `Title` | The start of the text |
| `LoggedBy` | Empty, because no person logged it |

- **People.** When the list is `tmPeople`, the flow also adds a row in
  `tmInteractionPeople` with that person and an empty `ContactDate`. A
  person's history is read from that list.
- **Rows without a screen.** Some rows have no screen of their own, such as a
  participant of an event. The calling flow gives the record the row belongs
  to, such as the event.
- **No repeated runs.** A system note is a row of its own. Adding one does not
  change the record, so it does not start the flows that run when the record
  changes.

#### Changes described later

Checkpoint 8.4 of the
[implementation plan](implementation-plan.md#phase-8-to-dos-reminders-and-cleanup)
adds two descriptions to this page:

- The daily summary lists a team to-do only for the people whose Primary Team
  it is, and always for the team leader (decision 113). The table above still
  has the earlier rule, in which every member of the team gets it.
- A monthly flow runs the active rules in `tmCleanupRules` and puts the rows it
  removes in the recycle bin (decision 91).

A flow that adds emails from a shared mailbox as interactions is a possible
later addition (decision 83). It is not part of any phase.

### Logic that moves into the app

| Today | New home |
|---|---|
| Computed titles on cycles and applications, the program on an application, and the closed date (294, 295) | Program tracking screen on save |
| Milestone template copy (295) | Program tracking screen: when someone adds an application, the app adds one row to `tmApplicationSteps` for each step on the program's checklist |
| Bulk add of participants (296) | Program tracking screen |
| Budget balances by category (seven calculated columns), totals, and cycle counts (297, 298) | Calculated by the app from `tmProgramBudgetEntries` and `tmProgramApplications` each time it shows them. No column stores them. |
| Event registrants, attendees, speakers (283, 282, 284) | Event participants screen |
| Hidden copies of team and program (251, and the hidden column part of 287) | Real lookups written on save |
| Principal and counselor on a school | Organization directory screen, `tmOrganizationContacts` |
| Referral notifications (253) | Referral form, which adds a to-do for the receiving team or person |
| Referrals from membership requests on a form (305) | Form review screen, which shows Membership Requested |
| The two separate actions that start flows 249 and 303 for a person | "Update now" on the person screen, which adds a row to `tmAutomationRequests` |
| Bulk imports of people, events, and consultations from a spreadsheet | Import screens |
| Follow-up reminders and Outlook reminders (286, 300, 301) | Reminder rules screen, to-do screen, and the "Set follow-up" action |
| Closing open applications when a cycle ends (294) | "End cycle" on the program tracking screen, which asks before it marks the accepted applications as Completed |
| Follow-up date 180 days after a project is completed (295) | Removed. A team sets a follow-up date by hand, or the administrator adds a reminder rule. |
| New people from P2P and other forms (299, 302) | Form review screen, where the team also checks off the review to-do for each submission |
| Team membership from the primary team, and the copy of member accounts (285, 291) | Team members on `tmTeams`, edited in the app, which also sets Primary Team for a new member. `TeamMemberAccounts` is dropped. |
| Email tracker recipients, people added from recipients, and tag copies (288) | Email tracker screen, which saves recipients as rows in `tmEmailRecipients` and copied tags as rows in `tmTagLinks` |
| Tags and research terms in the term store columns | Tags and research term boxes on the record screens, which save rows in `tmTagLinks` and `tmTaxonomyLinks` |
| Links between the Do Not Contact List and People (289, 291) | Not needed. The Do Not Contact checkbox on People is the only setting. |

### Environment variables

| Variable | Change |
|---|---|
| Center membership group ID and name | Replaced by `IsCenterMembershipGroup` on `tmGroups`. |
| TrackMaster SharePoint site base URL | Unchanged. |
| Contact Type rank, Center Leadership contact type, Membership manager email | Unchanged. |
| MCommunity API key | Unchanged. |

### Order of work

1. Build the new lists and run the migration in dry-run mode on a copy of
   the site.
2. Change 273 so that it adds system notes. Update the callers of the two
   generic sub-flows, 273 and 293, to pass new list names. Then update the
   re-point flows and test each against the test site.
3. Rewrite the change flows, starting with the People sync chain (277, 275,
   248, 270, 249, 250) because everything else depends on People being
   correct. Then change 162, so that "Update now" in the app works.
4. Build the two new to-do flows and test them against the default
   reminder rules on the test site.
5. Turn off every flow during the final migration pass. Turn the re-point
   and change flows and the two new flows on after verification. Leave the
   retire flows off.
6. Delete the retired flows after one full program cycle has run on the
   new lists.

### Conclusion

Twenty-eight of the 66 automations need real changes, fifteen only need
their references updated, one needs no change, and twenty-two go away. Two
new daily flows handle reminders and to-dos, and a monthly one runs the
cleanup rules. The flows that stay run on a schedule, start from something
outside the app, or do something the browser cannot. The biggest rework is
in the People sync chain, in group membership and communities, and in the
form flows, which stop creating people for unknown senders.

### Additional resources

- [Redesign overview](redesign-overview.md)
- [Target data model](data-model.md)
- [Data migration plan](migration-plan.md)
- [TrackMaster app plan](app-plan.md): how the app
  [asks a flow for an update](app-plan.md#update-now), and the
  [screen that shows the requests](app-plan.md#automation-requests).
- [TrackMaster app implementation plan](implementation-plan.md)

[Back to project README](../README.md)
