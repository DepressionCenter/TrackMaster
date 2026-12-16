<!--
This file is part of TrackMaster
docs/erd.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-16
Summary: Entity relationship diagrams for the new TrackMaster lists, showing each list's columns and lookups.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Entity relationship diagrams

[Back to project README](../README.md)

This page shows the new TrackMaster lists as entity relationship diagrams
(ERDs). The first diagram shows every list and how they connect. The next
five diagrams show the columns of each list, grouped by area. The
[target data model](data-model.md) has the full column details, including
display names, required columns, and where each value comes from.

GitHub draws these diagrams automatically. In Visual Studio Code, install
the "Markdown Preview Mermaid Support" extension to see them in the
Markdown preview.

### Reading the diagrams

- Each box is a SharePoint list, labeled with its internal name.
- Each row in a box is a column: the column type, the internal name, a key
  marker, and sometimes a note in quotes.
- `PK` marks the built-in item ID. `FK` marks a lookup column, and the note
  names the list it points to. `UK` marks a column that must be unique.
- The line between two boxes shows how many rows connect. A line ending in
  a crow's foot means "many". A line ending in a circle means "zero is
  allowed".

| Type in the diagram | SharePoint column type |
|---|---|
| Counter | Built-in item ID |
| Text | Single line of text |
| Note | Multiple lines of text |
| Choice, ChoiceMulti | Choice, allowing one or several values |
| Number, Currency, Date | Number, Currency, Date and time |
| YesNo | Yes/No |
| URL | Hyperlink |
| Lookup, LookupMulti | Lookup, allowing one or several rows |
| Calculated | Calculated |
| File | The file itself, in a document library |

The diagrams leave out the columns that are on every list, to save space:
`LegacyKey` and the built-in Created, Modified, Created By, and Modified By
columns. The [common columns table](data-model.md#columns-on-every-list)
lists them. No list has a term store column. Research terms and tags are
rows in their own lists, shown in the
[last diagram](#research-terms-and-tags).

Some lists name a record by its list and its item ID, and not through a lookup,
because the record can be in any list. To-dos, interactions, and the link rows
of terms and tags do this. No line connects them to the record's list.

### All lists

```mermaid
erDiagram
    tmOrganizations |o--o{ tmOrganizations : "parent of"
    tmOrganizations ||--o{ tmOrganizationContacts : "has contact"
    tmPeople ||--o{ tmOrganizationContacts : "is contact"
    tmOrganizations |o--o{ tmPeople : "employs or hosts"
    tmUmSchools ||--o{ tmUmDepartments : "contains"
    tmUmSchools |o--o{ tmPeople : "U-M school of"
    tmUmDepartments |o--o{ tmPeople : "department of"
    tmPeople |o--o{ tmPeople : "assistant or manager of"
    tmTeams |o--o{ tmPeople : "primary team of"
    tmPeople ||--o{ tmPersonEmails : "has address"
    tmGroups ||--o{ tmGroupMemberships : "has member"
    tmPeople ||--o{ tmGroupMemberships : "member of"
    tmGroups ||--o{ tmCommunityRules : "filled by"
    tmTeams |o--o{ tmPrograms : "runs"
    tmPrograms ||--o{ tmProgramCycles : "has cycle"
    tmPrograms |o--o{ tmProgramSteps : "has step"
    tmPrograms ||--o{ tmProgramApplications : "has application"
    tmProgramCycles |o--o{ tmProgramApplications : "has application"
    tmPeople |o--o{ tmProgramApplications : "applicant"
    tmOrganizations |o--o{ tmProgramApplications : "applying organization"
    tmProgramApplications ||--o{ tmProgramApplicationContacts : "has contact"
    tmPeople ||--o{ tmProgramApplicationContacts : "contact for"
    tmProgramApplications ||--o{ tmApplicationSteps : "has step"
    tmProgramSteps ||--o{ tmApplicationSteps : "copied to"
    tmProgramApplications ||--o{ tmProgramBudgetEntries : "has budget line"
    tmApplicationSteps |o--o{ tmProgramBudgetEntries : "amount spent on"
    tmTeams ||--o{ tmConsultationTypes : "provides"
    tmConsultationTypes ||--o{ tmConsultations : "type of"
    tmPeople ||--o{ tmConsultations : "PI of"
    tmProgramApplications |o--o{ tmConsultations : "meeting for"
    tmPrograms |o--o{ tmEvents : "program of"
    tmEvents ||--o{ tmEventParticipants : "has participant"
    tmPeople ||--o{ tmEventParticipants : "takes part in"
    tmPeople |o--o{ tmPublications : "first author of"
    tmProgramApplications }o--o{ tmPublications : "result of"
    tmPublications |o--o{ tmCitations : "cited by"
    tmPeople ||--o{ tmReferrals : "client of"
    tmTeams ||--o{ tmReferrals : "referred to"
    tmPeople ||--o{ tmInteractions : "logged by"
    tmTeams |o--o{ tmInteractions : "logged for"
    tmInteractions ||--o{ tmInteractionPeople : "involves"
    tmPeople |o--o{ tmInteractionPeople : "takes part in"
    tmTeams |o--o{ tmEmailTracker : "sent by"
    tmEmailTracker ||--o{ tmEmailRecipients : "sent to"
    tmPeople |o--o{ tmEmailRecipients : "received"
    tmGroups |o--o{ tmEmailRecipients : "reached through"
    tmPeople |o--o{ tmFormSubmissions : "submitted by"
    tmAutomations |o--o{ tmAutomationRequests : "runs"
    tmPeople |o--o{ tmAutomationRequests : "update asked for"
    tmTeams ||--o{ tmDigitalAssets : "owns"
    tmTeams |o--o{ tmFieldSettings : "applies to"
    tmPrograms |o--o{ tmFieldSettings : "applies to"
    tmPeople ||--o{ tmSavedViews : "saved by"
    tmTeams |o--o{ tmSavedViews : "shared with"
    tmOrganizations |o--o{ tmEmailDomains : "uses address ending"
    tmReminderRules |o--o{ tmTodos : "creates"
    tmTeams |o--o{ tmTodos : "team to-do"
    tmPeople |o--o{ tmTodos : "assigned to"
    tmCleanupRules
    tmRecordFiles
    tmTaxonomy |o--o{ tmTaxonomy : "parent of"
    tmTaxonomy ||--o{ tmTaxonomyLinks : "used on a record"
    tmTags ||--o{ tmTagLinks : "used on a record"
```

Text description of the diagram: organizations form a tree through a parent
lookup. People connect to organizations in two ways: one primary
organization on the person, and any number of role rows in organization
contacts. U-M schools contain U-M departments, and a person can point to
both. A person can point to another person as their assistant and their
manager, and a staff member points to their primary team. People join groups through group membership rows, and community
rules fill community groups. Teams run programs. A program has a checklist
of steps and can have cycles. An application belongs to a program and can
belong to a cycle. It points to a person or an organization and has three
child lists: contacts by role, steps, and budget lines. A budget line can
point to the step the money was spent on. Consultations point to a
consultation type, which belongs to a team, and can point to an
application. Events have participant rows that point to people.
Publications point to a first author, are cited by citations, and can
point to applications. Referrals point to a client and to
teams. An interaction points to the staff member who logged it and to a team,
and it has one row for each person involved. A tracked email has one row for each recipient, and that row can
point to a person and to the group the person was reached through. Email
outreach, form submissions, digital assets, automation requests, and
field settings point to people, teams, programs, or automations.
A saved view belongs to the person who saved it and can be shared with a team.
An email address ending can point to the organization that uses it.
Reminder rules create to-dos, and a to-do belongs to a person or a team.
Cleanup rules and the Record Files library point to no other list. A cleanup
rule names a list, and a folder in Record Files is named after a list and an
item ID.
Each email address of a person is a row that points to that person. No
list has a Person or Group column: a column that names a person is a
lookup to people. Research terms form a tree, and a link row puts a term
or a tag on a record.

### People, organizations, and groups

```mermaid
erDiagram
    tmUmSchools ||--o{ tmUmDepartments : "contains"
    tmUmSchools |o--o{ tmPeople : "U-M school of"
    tmUmDepartments |o--o{ tmPeople : "department of"
    tmOrganizations |o--o{ tmOrganizations : "parent of"
    tmOrganizations |o--o{ tmPeople : "employs or hosts"
    tmOrganizations ||--o{ tmOrganizationContacts : "has contact"
    tmPeople ||--o{ tmOrganizationContacts : "is contact"
    tmPeople |o--o{ tmPeople : "assistant of"
    tmPeople |o--o{ tmPeople : "manager of"
    tmTeams |o--o{ tmPeople : "primary team of"
    tmPeople ||--o{ tmPersonEmails : "has address"
    tmGroups ||--o{ tmGroupMemberships : "has member"
    tmPeople ||--o{ tmGroupMemberships : "member of"
    tmGroups ||--o{ tmCommunityRules : "filled by"
    tmTeams |o--o{ tmCommunityRules : "team filter"
    tmPrograms |o--o{ tmCommunityRules : "program filter"

    tmUmSchools {
        Counter ID PK
        Text Title UK "Name"
        Choice Campus
        URL Website
        Note Aliases
        Calculated DisplayName
        YesNo Active
    }
    tmUmDepartments {
        Counter ID PK
        Text Title "Department"
        Lookup UmSchool FK "tmUmSchools"
        Note McommunityPrefixes
        YesNo Active
    }
    tmOrganizations {
        Counter ID PK
        Text Title UK "Name"
        Choice OrganizationType
        Lookup ParentOrganization FK "tmOrganizations"
        Choice SchoolLevel
        Note Aliases
        URL Website
        Text Email
        Text Phone
        Text Fax
        Note MailingAddress
        Text City
        Choice StateProvince
        Choice CountryRegion
        Text County
        Text NcesId
        Calculated DisplayName
        YesNo Active
    }
    tmOrganizationContacts {
        Counter ID PK
        Text Title
        Lookup Organization FK "tmOrganizations"
        Lookup Person FK "tmPeople"
        Choice Role
        Date StartDate
        Date EndDate
        Calculated IsCurrent
    }
    tmPeople {
        Counter ID PK
        Text Title "Full Name"
        Text UniqName UK
        Choice ContactType
        Lookup Organization FK "tmOrganizations"
        Lookup UmSchool FK "tmUmSchools"
        Lookup AppointingDepartment FK "tmUmDepartments"
        Lookup Assistant FK "tmPeople"
        Lookup Manager FK "tmPeople, staff only, entered by hand"
        Lookup PrimaryTeam FK "tmTeams, staff only"
        Text PreferredEmail "one of the person's addresses"
        Person TeamsAccount "Michigan Medicine account"
        YesNo DoNotContact "send this person nothing"
        Text FirstName
        Text LastName
        Text JobTitle
        Text Department "from MCommunity or typed"
        Choice JobRank
        Text BusinessPhone
        Text MobilePhone
        ChoiceMulti LockedFields "skipped by the directory sync"
        Choice StaffNotificationPreference "Email, Microsoft Teams, or Off"
        YesNo IsCenterMember
        Date CenterMembershipJoinDate
        Date LastEventAttendanceDate
        Text MichiganExperts
        Text OrcidId
        Text ScopusAuthorId
        Text LinkedIn
        Text Bluesky
        Text XTwitter
        Text GitHub
        Text OtherColumns "about 30 more contact and profile columns"
    }
    tmPersonEmails {
        Counter ID PK
        Text Title UK "Email Address"
        Lookup Person FK "tmPeople"
        Choice EmailType "U-M, Michigan Medicine, Work, Personal, or Other"
    }
    tmGroups {
        Counter ID PK
        Text Title UK "Group Name"
        Choice GroupType "MCommunity, Community, or Manual"
        Note Description
        Lookup Leader FK "tmPeople"
        Text McommunityGroup UK
        Text TeamsAccount "email address"
        URL SharedDrive
        URL WebPage
        URL Slack
        URL GitHub
        URL Calendar
        Text MeetingSchedule
        Lookup Program FK "tmPrograms"
        YesNo IsCenterMembershipGroup
        Calculated DisplayName
        YesNo Active
    }
    tmGroupMemberships {
        Counter ID PK
        Text Title
        Lookup Group FK "tmGroups"
        Lookup Person FK "tmPeople"
        Choice Source "MCommunity sync, Manual, Community rule, or Migration"
        Date JoinedDate
        Date LeftDate
        Calculated IsCurrent
    }
    tmCommunityRules {
        Counter ID PK
        Text Title
        Lookup Community FK "tmGroups"
        Choice RuleType "Consultations, Events, Program applications, or Group members"
        Lookup Team FK "tmTeams"
        Lookup Program FK "tmPrograms"
        Lookup SourceGroup FK "tmGroups"
        YesNo AttendedOnly
        YesNo AcceptedOnly
        Number MonthsToLookBack
        YesNo Active
    }
```

Text description of the diagram: a U-M department belongs to one U-M school.
An organization can belong to a parent organization. A person can point to
one organization, one U-M school, one appointing department, an assistant,
and a manager, where the assistant and manager are also people. A person who
is on a team also points to their primary team. Each
email address of a person is a row in person emails, and an address can
belong to one person only.
Organization contact rows link a person to an organization with a role and
dates. Group membership rows link a person to a group with join and leave
dates. Community rule rows belong to a community group and can name a
team, a program, or another group whose members are added.

### Programs and applications

```mermaid
erDiagram
    tmTeams |o--o{ tmPrograms : "runs"
    tmPrograms ||--o{ tmProgramCycles : "has cycle"
    tmPrograms |o--o{ tmProgramSteps : "has step"
    tmPrograms ||--o{ tmProgramApplications : "has application"
    tmProgramCycles |o--o{ tmProgramApplications : "has application"
    tmPeople |o--o{ tmProgramApplications : "applicant"
    tmOrganizations |o--o{ tmProgramApplications : "applying organization"
    tmProgramApplications ||--o{ tmProgramApplicationContacts : "has contact"
    tmPeople ||--o{ tmProgramApplicationContacts : "contact for"
    tmProgramApplications ||--o{ tmApplicationSteps : "has step"
    tmProgramSteps ||--o{ tmApplicationSteps : "copied to"
    tmProgramApplications ||--o{ tmProgramBudgetEntries : "has budget line"
    tmApplicationSteps |o--o{ tmProgramBudgetEntries : "amount spent on"

    tmTeams {
        Counter ID PK
        Text Title UK "Team Name"
        Text Description
        Lookup Leader FK "tmPeople"
        LookupMulti FacultyLeads FK "tmPeople"
        LookupMulti TeamMembers FK "tmPeople"
        Text TeamsAccount "email address"
        URL SharedDrive
        URL WebPage
        URL Slack
        URL GitHub
        URL Calendar
        Text McommunityGroup "email address"
        YesNo Active
    }
    tmPrograms {
        Counter ID PK
        Text Title UK "Program"
        Text ShortName "such as P2P"
        Note Description
        Lookup ProgramManager FK "tmPeople"
        Lookup Team FK "tmTeams"
        Choice ProgramType "Grant, Project, and five more"
        Choice TrackingMode "People or Organizations"
        URL Documents
        URL Webpage
        YesNo Active
    }
    tmProgramSteps {
        Counter ID PK
        Text Title "Step, as the program manager wrote it"
        Lookup Program FK "tmPrograms, empty for a shared step"
        Number StepOrder
        YesNo IsOptional
        Text NumberLabel "such as Mentors"
        YesNo HasExpense
        Choice ExpenseCategory
        Choice SetsStatus "an application status"
        YesNo Active
    }
    tmProgramCycles {
        Counter ID PK
        Text Title "such as P2P 2025-2026"
        Lookup Program FK "tmPrograms"
        Choice Cycle
        Choice Status
        Calculated StartDate
        Calculated EndDate
        Date PreLaunchDate
        Date ApplicationOpeningDate
        Date ApplicationClosingDate
        Date FinalDecisionDate
        Date PresentationDate
        Date FeedbackSurveyDate
        URL ApplicationLink
        LookupMulti RelatedEmails FK "tmEmailTracker"
    }
    tmProgramApplications {
        Counter ID PK
        Text Title
        Lookup Program FK "tmPrograms"
        Lookup ProgramCycle FK "tmProgramCycles, when the program has cycles"
        Text ProjectName "for the Project type"
        Lookup Applicant FK "tmPeople"
        Lookup Organization FK "tmOrganizations"
        Lookup SponsorOrganization FK "tmOrganizations"
        Lookup PrimaryContact FK "tmPeople"
        Choice Status "Inquiry through Completed"
        Text LegacyStatus
        Lookup Assignee FK "tmPeople"
        Date ApplicationDate
        Date FollowUpDate
        Date ClosedDate
        Note Publications
        Note ExternalGrants
        Lookup ReferredBy FK "tmPeople"
        LookupMulti RelatedEmails FK "tmEmailTracker"
    }
    tmApplicationSteps {
        Counter ID PK
        Text Title "Step, copied from the program step"
        Lookup Application FK "tmProgramApplications"
        Lookup ProgramStep FK "tmProgramSteps"
        Lookup Program FK "tmPrograms"
        Lookup ProgramCycle FK "tmProgramCycles"
        Number StepOrder
        Date DueDate "typed by the team"
        Date CompletedDate
        Number ReportedNumber "such as 12 mentors"
        Note Notes
    }
    tmProgramApplicationContacts {
        Counter ID PK
        Text Title
        Lookup Application FK "tmProgramApplications"
        Lookup Person FK "tmPeople"
        Choice Role "such as Mentor or Principal"
        Note Notes
    }
    tmProgramBudgetEntries {
        Counter ID PK
        Text Title "Item"
        Lookup Application FK "tmProgramApplications"
        Lookup Step FK "tmApplicationSteps"
        Choice EntryType "Budget or Expense"
        Choice Category
        Date EntryDate
        Currency Amount "always positive"
        Calculated SignedAmount "negative for expenses"
        Note Notes
    }
```

Text description of the diagram: a team runs programs. A program has a
type, a checklist of steps, and sometimes cycles. An application belongs
to a program and, when the program has cycles, to a cycle. Each
application points to a person, an organization, or both. An application
has a status, one step row for each step on its program's checklist, and
any number of contacts with a role and budget lines. A step row has a due
date, a completed date, and sometimes a number. A budget line is either a
budget amount or an expense, in one of seven categories, and an expense
can point to the step it was spent on. Totals and counts are not columns.
The app calculates them.

### Consultations, events, interactions, and publications

```mermaid
erDiagram
    tmTeams ||--o{ tmConsultationTypes : "provides"
    tmPrograms |o--o{ tmConsultationTypes : "offers"
    tmConsultationTypes ||--o{ tmConsultations : "type of"
    tmPeople ||--o{ tmConsultations : "PI of"
    tmProgramApplications |o--o{ tmConsultations : "meeting for"
    tmPrograms |o--o{ tmEvents : "program of"
    tmEvents ||--o{ tmEventParticipants : "has participant"
    tmPeople ||--o{ tmEventParticipants : "takes part in"
    tmPeople |o--o{ tmPublications : "first author of"
    tmProgramApplications }o--o{ tmPublications : "result of"
    tmPublications |o--o{ tmCitations : "cited by"
    tmPeople ||--o{ tmReferrals : "client of"
    tmTeams ||--o{ tmReferrals : "referred to"
    tmPeople ||--o{ tmInteractions : "logged by"
    tmTeams |o--o{ tmInteractions : "logged for"
    tmInteractions ||--o{ tmInteractionPeople : "involves"
    tmPeople |o--o{ tmInteractionPeople : "takes part in"

    tmConsultationTypes {
        Counter ID PK
        Text Title UK "Consultation Type"
        Lookup Program FK "tmPrograms"
        Lookup Team FK "tmTeams"
        Note Description
        YesNo Active
    }
    tmConsultations {
        Counter ID PK
        Text Title
        LookupMulti Attendees FK "tmPeople"
        Lookup PI FK "tmPeople"
        Date ConsultationDate
        Lookup ConsultationType FK "tmConsultationTypes"
        Lookup Team FK "tmTeams"
        Lookup Program FK "tmPrograms"
        Lookup Application FK "tmProgramApplications, a project or application"
        Date FollowUpDate
        Note NotebookLink
        Calculated FiscalYear
        Calculated CalendarYear
        Note Publications
        Note Funding
        Choice Status
        Calculated Active
        Date SubmissionDate
        Date ResubmissionDate
        ChoiceMulti GrantFeatures
        Currency AmountRequested
        Currency AmountAwarded
        Number FundingTermMonths
        Date GrantStartDate
        Lookup Assignee FK "tmPeople"
        LookupMulti RelatedEmails FK "tmEmailTracker"
        Text ReferralSource
        Text MatchKey "the calendar meeting it came from"
    }
    tmEvents {
        Counter ID PK
        Text Title UK "Event Title"
        Date EventDate
        Lookup Program FK "tmPrograms"
        Number OverallRating
        YesNo AutoCalculateCounts
        Number RegistrantsCount
        Number AttendeesCount
        Note EventLocation
        URL Webpage
        URL SharedFolder
        URL EventRecording
        Currency CenterExpenses
        Currency TotalCost
        Note EventDescription
        Calculated EventYearMonth
        Calculated FiscalYear
        Calculated CalendarYear
    }
    tmEventParticipants {
        Counter ID PK
        Text Title
        Lookup Event FK "tmEvents"
        Lookup Person FK "tmPeople"
        Choice Role "Participant, Speaker, or Vendor"
        YesNo Registered
        YesNo Attended
        Note Notes
    }
    tmPublications {
        Counter ID PK
        Text Title
        Text AuthorNames
        Date PublicationDate
        Text DOI UK
        Choice JournalName
        Text PublicationLink
        Lookup PI FK "tmPeople"
        LookupMulti Authors FK "tmPeople"
        Text DimensionsID UK
        Text PubMedID
        Text ArxivID
        LookupMulti Consultations FK "tmConsultations"
        LookupMulti Programs FK "tmPrograms"
        LookupMulti Applications FK "tmProgramApplications"
        LookupMulti RelatedEmails FK "tmEmailTracker"
    }
    tmCitations {
        Counter ID PK
        Text Title
        Choice Publisher
        Text Link
        Text DOI
        Lookup Publication FK "tmPublications"
    }
    tmReferrals {
        Counter ID PK
        Text Title "Referral Purpose"
        Lookup Client FK "tmPeople"
        Lookup ReferredByTeam FK "tmTeams"
        Lookup ReferredToTeam FK "tmTeams"
        Lookup Assignee FK "tmPeople"
        Choice ReferralStatus "Completed as soon as it is saved in the app"
        Date FollowUpDate
    }
    tmInteractions {
        Counter ID PK
        Text Title "Subject"
        Choice InteractionType "Chat, Email, Meeting, Note, Phone call, System note, or Other"
        Date InteractionDate
        Date EndDate
        Note Details
        Lookup LoggedBy FK "tmPeople, empty for a system note"
        Lookup Team FK "tmTeams"
        Text ListName "the list of the record it is about, if any"
        Number ItemId "the item ID of that record"
        YesNo IsPinned "notes only, not system notes"
        Date FollowUpDate
        Choice Source "TrackMaster app, Shared mailbox, Migration, or Flow"
        Text MatchKey
    }
    tmInteractionPeople {
        Counter ID PK
        Text Title
        Lookup Interaction FK "tmInteractions"
        Lookup Person FK "tmPeople, empty when the address matches nobody"
        Text Address
        Date ContactDate "empty for a note or a system note"
    }
```

Text description of the diagram: a consultation type belongs to a team and
can belong to a program. A consultation has one type, one PI, and any number
of attendees, and can point to the project or application it is a meeting
for. An event can belong to a program and has participant rows, one per
person, with a role and registered and attended flags. A publication has a
first author, any number of authors, and any number of citations, and can
point to the projects or applications it came from. A referral has a
client and the teams that referred and received it. An interaction is logged
by one person, can belong to a team, and has one row for each person involved.
It can name the record it is about by list and item ID. A row for a person can
have an address that matches nobody.

### Outreach, reminders, and administration

```mermaid
erDiagram
    tmTeams |o--o{ tmEmailTracker : "sent by"
    tmPrograms |o--o{ tmEmailTracker : "about"
    tmPeople |o--o{ tmEmailTracker : "sender of"
    tmEmailTracker ||--o{ tmEmailRecipients : "sent to"
    tmPeople |o--o{ tmEmailRecipients : "received"
    tmGroups |o--o{ tmEmailRecipients : "reached through"
    tmPeople |o--o{ tmFormSubmissions : "submitted by"
    tmOrganizations |o--o{ tmFormSubmissions : "about"
    tmPrograms |o--o{ tmFormSubmissions : "for"
    tmAutomations |o--o{ tmAutomationRequests : "runs"
    tmPeople |o--o{ tmAutomationRequests : "update asked for"
    tmTeams ||--o{ tmDigitalAssets : "owns"
    tmTeams |o--o{ tmFieldSettings : "applies to"
    tmPrograms |o--o{ tmFieldSettings : "applies to"
    tmPeople ||--o{ tmSavedViews : "saved by"
    tmTeams |o--o{ tmSavedViews : "shared with"
    tmOrganizations |o--o{ tmEmailDomains : "uses address ending"
    tmTeams |o--o{ tmReminderRules : "team filter"
    tmPrograms |o--o{ tmReminderRules : "program filter"
    tmReminderRules |o--o{ tmTodos : "creates"
    tmTeams |o--o{ tmTodos : "team to-do"
    tmPeople |o--o{ tmTodos : "assigned to"

    tmEmailTracker {
        Counter ID PK
        Text Title "Email Subject"
        Choice EmailStatus "Draft, or Sent outside TrackMaster"
        Date DateSent
        Lookup Sender FK "tmPeople, shown as From"
        Lookup Team FK "tmTeams"
        Lookup Program FK "tmPrograms"
        Note ToRecipients "the To line, as typed"
        Note CcRecipients "the CC line, as typed"
        Note BccRecipients "the BCC line, as typed"
        Note Message "formatted text"
        Note Outcomes
        Number TotalRecipients "typed by the sender"
        YesNo CopyTagsToRecipients
        Calculated DisplayName
    }
    tmEmailRecipients {
        Counter ID PK
        Text Title
        Lookup SentEmail FK "tmEmailTracker"
        Lookup Person FK "tmPeople, empty when the address matches nobody"
        Choice RecipientLine "To, CC, or BCC"
        Text Address "as typed"
        Lookup Group FK "tmGroups, the group the person was reached through"
    }
    tmFormSubmissions {
        Counter ID PK
        Text Title
        Choice FormType
        Lookup Submitter FK "tmPeople"
        Text SubmitterName "as typed"
        Text SubmitterEmail "as typed"
        Text SubmitterOrganization "as typed"
        Choice ReviewStatus "New, Linked, Added, or Dismissed"
        Lookup Organization FK "tmOrganizations"
        Lookup Program FK "tmPrograms"
        Lookup Team FK "tmTeams"
        Text Source
        Note Details
        YesNo MembershipRequested
    }
    tmAutomations {
        Counter ID PK
        Text Title
        Text FlowID UK
        Choice AutomationSystem
        Choice FlowType
        Text FlowEnvironment
        Note FlowDescription
        URL FlowURL
        Text SharePointLists
        Note SubFlows
        Note Code
        YesNo Active
    }
    tmAutomationRequests {
        Counter ID PK
        Text Title "Submission"
        Choice AutomationType
        Choice Status "Submitted, Running, Finished, Failed, or Canceled"
        Lookup Person FK "tmPeople, the person to update"
        Note Result "written by the flow"
        Lookup PI FK "tmPeople"
        Lookup Event FK "tmEvents"
        Lookup Group FK "tmGroups"
        YesNo OverrideParticipants
        Note UserList
        Choice ContactType
        Note Template
        Calculated SubmissionForm
        YesNo ConfirmPeopleUpload
        YesNo ConfirmPIAssignment
        YesNo ConfirmEventAttendanceUpload
        YesNo ConfirmEventRegistrationUpload
        Lookup Flow FK "tmAutomations"
        URL FlowInstanceLink
    }
    tmDigitalAssets {
        Counter ID PK
        Text Title
        Choice AssetType
        Text AssetId
        URL Location
        Lookup Team FK "tmTeams, shown as Owner"
        Lookup Assignee FK "tmPeople"
        Date NextRenewalDate
        URL RenewalLink
    }
    tmFieldSettings {
        Counter ID PK
        Text Title "Label shown on the form"
        Choice ListName
        Text ColumnName
        Lookup Team FK "tmTeams"
        Choice ProgramType "a program type, or empty for all"
        Lookup Program FK "tmPrograms"
        Text Section
        Number SortOrder
        Choice Visibility "Show, Hide, or Read only"
        YesNo IsRequired
        Text HelpText
        YesNo Active
    }
    tmSavedViews {
        Counter ID PK
        Text Title "View Name"
        Text ListName "the list the view shows"
        Lookup Owner FK "tmPeople"
        Choice SharedWith "Only me, A team, or Everyone"
        Lookup Team FK "tmTeams"
        Note ViewSettings "written by the app"
        Note Notes
    }
    tmEmailDomains {
        Counter ID PK
        Text Title UK "Domain"
        Text OrganizationName
        Choice OrganizationType
        Text ParentOrganizationName
        Text City
        Text StateProvince
        Text CountryRegion
        URL Website
        Text NcesId
        Choice Confidence "High or Medium"
        Note Source
        Lookup Organization FK "tmOrganizations, empty at first"
    }
    tmReminderRules {
        Counter ID PK
        Text Title "Rule Name"
        Choice ListName
        Text DateColumn
        ChoiceMulti DaysBefore "30, 14, 7, 3, 1, 0"
        Number DaysAfter "such as 180"
        YesNo RemindWhenOverdue
        Number TellManagerAfter
        Text ConditionColumn
        Choice Condition
        Text ConditionValue
        Lookup Team FK "tmTeams"
        Lookup Program FK "tmPrograms"
        Choice SendTo "Person on the item, Team on the item, Specific people, or Me"
        Text RecipientColumn
        YesNo TeamWhenEmpty
        LookupMulti Recipients FK "tmPeople"
        Text Message
        YesNo Active
    }
    tmTodos {
        Counter ID PK
        Text Title "To-do"
        Lookup AssignedTo FK "tmPeople"
        Lookup Team FK "tmTeams"
        Text ListName
        Number ItemId
        URL ItemLink
        Lookup ReminderRule FK "tmReminderRules"
        Date DueDate
        Date NextReminderDate
        Choice Status "Open, Done, or Dismissed"
        Date CompletedDate
        Date LastSentDate
        Text MatchKey
    }
    tmCleanupRules {
        Counter ID PK
        Text Title "Rule Name"
        Choice ListName
        Text DateColumn
        Number KeepForMonths
        Text ConditionColumn
        Choice Condition
        Text ConditionValue
        YesNo Active
        Date LastRunDate
        Number RowsRemoved
        Note Notes
    }
    tmRecordFiles {
        File FileLeafRef "in a folder such as tmConsultations/412"
        Text LegacyKey
    }
```

Text description of the diagram: an email outreach row has a status,
points to the person who sent it, and can point to a team and a program.
It keeps the To, CC, and BCC lines as typed and has one row for each
recipient. A recipient row can point to a person and to the group the
person was reached through. A form submission keeps the sender's name,
email, and organization as typed, has a review status, and can point to
the person who sent it, an organization, a program, and a team. An
automation request points to the
automation that runs it and can point to the person to update. A digital asset
belongs to a team. A field
settings row can apply to one team, one program type, one program, or
everyone. A saved view belongs to a person and can be shared with a team. An
email address ending can point to the organization that uses it. A reminder
rule can be limited to one team or program and creates to-dos. A to-do is
assigned to a person or a team and can point to the rule that created it. A
cleanup rule names a list and how many months to keep its rows. Record Files is
a document library with one folder for each record that has files.
`tmAutomationRequests` starts empty, and the migration fills
`tmFieldSettings` with five starting rows for the Project type.

The Events calendar list is not shown. It stays as it is and no other list
points to it.

### Research terms and tags

```mermaid
erDiagram
    tmTaxonomy |o--o{ tmTaxonomy : "parent of"
    tmTaxonomy ||--o{ tmTaxonomyLinks : "used on a record"
    tmTags ||--o{ tmTagLinks : "used on a record"

    tmTaxonomy {
        Counter ID PK
        Text Title "Term"
        Choice TermSet "Research Areas, Research Methodologies and Applications, or Population Focus"
        Lookup ParentTerm FK "tmTaxonomy, empty at the top of a set"
        YesNo Active
    }
    tmTags {
        Counter ID PK
        Text Title UK "Tag"
        YesNo Active
    }
    tmTaxonomyLinks {
        Counter ID PK
        Text Title
        Lookup Term FK "tmTaxonomy"
        Text ListName "the list of the record, such as tmPeople"
        Number ItemId "the item ID of the record"
    }
    tmTagLinks {
        Counter ID PK
        Text Title
        Lookup Tag FK "tmTags"
        Text ListName "the list of the record, such as tmPeople"
        Number ItemId "the item ID of the record"
    }
```

Text description of the diagram: a research term belongs to one of three
term sets and can point to a parent term in the same set, so each set is
a tree. Tags are a flat list. A taxonomy link row puts one term on one
record, and a tag link row puts one tag on one record. A link row names
its record by list name and item ID, so a record in any list can have
terms and tags. No line connects a link row to the record's list, because
the record can be in any list.

### Conclusion

These diagrams show each list's columns and the lookups that connect them.
When a column changes, update the [target data model](data-model.md) first
and then the matching diagram on this page.

### Additional resources

- [Target data model](data-model.md)
- [Redesign overview](redesign-overview.md)
- [Mermaid entity relationship diagram syntax](https://mermaid.js.org/syntax/entityRelationshipDiagram.html)
- [Markdown Preview Mermaid Support for Visual Studio Code](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-mermaid)

[Back to project README](../README.md)
