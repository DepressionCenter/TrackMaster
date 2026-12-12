<!--
This file is part of TrackMaster
migration/README.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-08
Last Modified: 2026-12-11
Summary: How to run the script that creates the new TrackMaster lists, the Record Files library, and their columns on a SharePoint site.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Migration scripts

[Back to project README](../README.md)

This folder holds the scripts that move TrackMaster to the new lists
described in the [target data model](../docs/data-model.md). It has one
script so far, [create-lists.js](create-lists.js). You paste it into the
browser console on a SharePoint site, and it creates the 42 new lists and
one document library, with their columns, lookups, indexes, and settings.
It adds no rows and no files. This is phase 1 of the
[data migration plan](../docs/migration-plan.md).

> **Run it on a test site first.** An earlier version of the script was
> run on a new SharePoint site. This version adds five lists, a document
> library, and a few columns, and nobody has run it on a real site yet.
> Read the report it prints. See
> [what has been tested](#what-has-been-tested).

### What the script creates

| What | Count |
|---|---|
| Lists | 42 |
| Document libraries | 1 |
| Columns, besides the Title column of each list | 504 |
| Lookup columns | 103 |
| Calculated columns | 18 |

Every list gets the internal name from the data model as the last part of
its address, such as `/Lists/tmPeople`, and the display name from the data
model, such as "People". Every list also gets the Legacy Key column.

The document library is Record Files, at `/tmRecordFiles`. It holds the
files of TrackMaster records, with one folder for each record that has
files, such as `tmRecordFiles/tmConsultations/412`. The script creates the
library and its Legacy Key column. The app adds the folders. Because the
files of a record are in this library, the script turns off attached
files on every list it creates.

The script also sets the permissions of three lists, as the data model
says:

- **Taxonomy:** site members get Read, so only site owners change research
  terms.
- **Tags:** site members get Contribute, and each person can change only
  the tags they added. Site owners can change every tag.
- **Cleanup Rules:** site members get Read, so only site owners change the
  rules that remove old rows.

### Before you start

- You need to be an owner of the site. Creating lists needs permission to
  manage lists, and setting list permissions needs an owner.
- Use a test site first.
- If the site had these lists before and you deleted them, delete those
  lists from the site's recycle bin and from its second-stage recycle bin.
  SharePoint otherwise gives a new list a different address, such as
  `/Lists/tmPeople1`. Delete only those lists. Do not empty either recycle
  bin, because it also holds what other people deleted, and deleting from
  the second-stage recycle bin is permanent.

### Run the script

1. Open any page of the site in Microsoft Edge or Chrome, such as the home
   page.
2. Press F12 and choose the Console tab.
3. Open [create-lists.js](create-lists.js), copy all of it, and paste it
   into the console. The first time, the browser asks you to type
   `allow pasting` first.
4. Press Enter. The script runs a check that changes nothing. It prints
   the site it is working on and what it would create, such as "The script
   would create 42 lists and 1 document library and add 504 columns."
5. Check that the site address in that message is the right site.
6. To create the lists, type this in the console and press Enter:

   ```js
   TrackMasterLists.run({ dryRun: false })
   ```

   It takes a few minutes. The script prints each step, then a table with
   one row per list, then any problems.
7. To save the list IDs for the later migration phases, type:

   ```js
   TrackMasterLists.downloadListIds()
   ```

   The browser saves a file named `lists.json`.

### Run it again

You can run the script as many times as you want. It leaves alone every
list and column that is already there, and adds what is missing. When a
run reports a problem, fix the cause and run the script again.

On a second run, the script also corrects a column whose display name,
required setting, or choices differ from the data model. It adds an index,
a unique setting, or a validation rule that is missing, and it never
removes one. It cannot change the type of a column or the list a lookup
points to. It reports those, and you delete the column in the list
settings before you run the script again.

### Run it on a site that has the earlier lists

A site where the earlier version of the script ran has 37 lists and no
Record Files library. Run this version there the same way. The check
reports what it would do, such as "The script would create 5 lists and 1
document library and add 53 columns." A run with `dryRun: false` then:

- Creates Interactions, Interaction People, Saved Views, Email Address
  Endings, Cleanup Rules, and the Record Files library.
- Adds Primary Team to People and Match Key to Consultations.
- Adds Person and Result to Automation Requests. It also adds two
  request types, "Update one person" and "Refresh publications for a
  contact type", and the status Failed. The app uses this list to ask a
  flow for work.
- Indexes Consultation Date on Consultations and Event Date on Event
  Summary.
- Turns off attached files on each earlier list that has no rows.

A list that has rows keeps its attached files setting, because turning it
off removes the files that rows already have. The report names each such
list. Move its attached files to the Record Files library first, then
turn the setting off in the list's advanced settings.

### Settings

Pass a setting the same way as `dryRun`, such as
`TrackMasterLists.run({ dryRun: false, setListPermissions: false })`.

| Setting | Default | What it does |
|---|---|---|
| `siteUrl` | empty | The site to work on. Empty means the site of the page the console belongs to. |
| `dryRun` | `true` | `true` reports what the script would create. `false` creates it. |
| `setListPermissions` | `true` | `false` leaves the permissions of Taxonomy, Tags, and Cleanup Rules as SharePoint created them. |
| `listAttachments` | `false` | `false` turns off attached files on the lists, because the files of a record are in the Record Files library. `true` leaves them on. |
| `columnsInDefaultView` | `12` | How many columns of each list go into its All Items view. |
| `majorVersionLimit` | `50` | How many versions of each row SharePoint keeps. The library keeps SharePoint's own setting for file versions. |
| `maxBusyRetries` | `5` | How many times to try a request again when SharePoint says it is too busy. |

### Start over on a test site

To remove the lists and create them again, type:

```js
TrackMasterLists.removeEmptyLists({ dryRun: false })
```

This moves the TrackMaster lists that have no rows to the recycle bin,
and the Record Files library when it has no files or folders. It never
touches a list that has rows, or a list that this script does not create.
Before you create the lists again, delete these lists from the site's
recycle bin and from its second-stage recycle bin. Leave everything else
in both recycle bins.

### A list name that is already taken

SharePoint does not allow two lists with the same name on one site. When
another list already has a display name the script needs, the new list
keeps its internal name, such as "tmPeople", and the script reports it.
Rename the other list, then run the script again, and the new list gets
its display name.

This happens on the current TrackMaster site. Most of the new display
names, such as People and Programs, belong to the old lists until they
are renamed at cutover. It does not happen on a new site.

The Events calendar keeps the name Events, so the list of hosted events,
`tmEvents`, has the display name Event Summary, as it does today.

### What the script does not do

- It adds no rows. That includes the starting rows, such as the shared
  "Inquired" step, the five field settings for projects, the reminder
  rules, and the two cleanup rules.
- It adds no files and no folders to the Record Files library.
- It does not create the Events calendar or any other document library.
  The data model keeps them as they are. On a new site, create them with
  the export and import tools in `src/site-assets`.
- It does not create views. It only adds the first 12 columns of each list
  to the All Items view, so a person checking the data sees more than the
  title.
- It does not apply column formatting.
- It does not create term store columns. The new lists have none.
- It does not change any Power Automate flow.

### Choices the script makes

The data model does not say these things, so the script makes a choice.
Each one can be changed in the list definitions at the top of the script.

- **Deleting a row that a lookup points to.** Only the Term and Tag
  lookups on the two link lists refuse the delete, as the data model
  says. On the current lists, 13 of the lookups that the new lists keep
  refuse or pass on a delete: 10 refuse it, and 3 delete the rows that
  point to the deleted row. The script does not copy those rules. To add
  one, put `onDelete: 'Restrict'` or `onDelete: 'Cascade'` on the lookup.
- **Indexes.** A column is indexed when either its own row in the data
  model or the indexes table says so.
- **Saved Views.** View Name, List, Owner, and Shared With are required,
  because the app cannot show a view without them.
- **Email Address Endings.** State/Province and Country/Region are plain
  text, because the imported file has values such as `MI`. Source is a
  multi-line text column, so a long page address fits.
- **Interaction Date** starts as the current date and time.
- **The Record Files library** keeps the version settings SharePoint gives
  a library. The script sets no permissions on it, so everyone who can
  change the site can add and remove files.
- **Required columns.** The script follows the Required column of each
  table. Where a table has none, a column is required when it is today,
  except Date Sent, From, and Team on Email Tracker, so that a draft can
  be saved with only a subject.
- **Choice options that stay the same** are copied from the current
  lists. One option is left out: "Choice 20" in Honorific, a placeholder
  that no person uses.
- **Formulas** are the ones the current lists have, with the new column
  names. Three differ:
  - The validation rule of MCommunity Group on Groups contains an error
    today (`#NAME?`). The script uses the corrected rule.
  - Display Name on Email Tracker leaves out the date when Date Sent is
    empty, because a draft has no date.
  - Display Name and Contact Name on People no longer name the dropped
    Company and School Affiliation columns.
- **Notes columns** keep formatted text on the lists where they have it
  today, and are plain text on the new lists.
- **Lookups** show the Title of the row they point to.
- **System Version and System Flow** start at 1 and "NA" on every list
  that has them.

### What has been tested

On 2026-12-08 the administrator ran an earlier version of the script on a
new SharePoint site. It created the 37 lists it had then, and a later run
on that site showed no errors. During the first run, the browser showed
two messages from SharePoint's own page code while the script created the
calculated columns. They did not come back on the later run, and nobody
found their cause.

Since that run, the script changed. Two People columns were removed and
one was renamed, and the report now says when a calculated column was
created the second way. On 2026-12-11 the script got five more lists, the
Record Files library, Primary Team on People, Match Key on Consultations,
two more indexes, and the setting that turns off attached files. The
same day, Automation Requests got two columns, two request types, and
the status Failed. Nobody has run this version on a real site yet.

The script is also run against a local stand-in for the SharePoint REST
service. These checks pass there:

- A check on an empty site makes no changes and reports 42 lists, 1
  document library, and 504 columns to create.
- A run creates all of them, and the result matches the list definitions,
  including the library's address and attached files turned off on every
  list.
- A second run changes nothing.
- On a site with the 37 earlier lists, a run creates the 5 new lists and
  the library, adds the 53 missing columns, adds the two indexes, and
  turns off attached files only on the lists that have no rows. It also
  adds the new request types and the status Failed to the two choice
  columns of Automation Requests.
- A deleted column, changed choices, a dropped index, and a renamed title
  are found and corrected.
- A wrong column type and a wrong lookup target are reported and left
  alone.
- A name that is already taken is reported, and applied on a later run.
- All 504 column definitions are well-formed XML.

The definitions of the 37 earlier lists were compared with the tables in
the data model on 2026-12-08: display names, types, required settings,
lookup targets, defaults, and the number of choices. The five lists
added on 2026-12-11 were compared with their tables the same way.

These things are still unchecked on a real site:

- Whether SharePoint creates the Record Files library at `/tmRecordFiles`.
- Whether attached files are off on the lists after a run, and whether a
  run turns them off on an earlier list that has no rows.
- Whether Interaction Date starts as the current date and time on a new
  row.

- Whether each of the 18 calculated columns has the right formula. The
  script has two ways of creating a calculated column and tries the second
  when SharePoint refuses the first. Open a calculated column in the list
  settings to check it, such as Display Name on U-M Schools and Colleges,
  which should read `=[Name]&IF([Campus]="",""," - "&[Campus])`.
- Whether Taxonomy, Tags, and Cleanup Rules have the permissions described
  above.
- Whether a second run corrects a changed column on SharePoint the way it
  does on the stand-in.

### Conclusion

Paste the script, read the check, then run it with `dryRun: false`. Read
the report after every run. When it lists a problem, fix the cause and run
the script again.

### Additional resources

- [Target data model](../docs/data-model.md): the lists and columns the
  script creates.
- [TrackMaster app plan](../docs/app-plan.md): how the app uses the lists
  and the Record Files library.
- [Data migration plan](../docs/migration-plan.md): the phases that follow
  this one.
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service):
  the API the script uses.

[Back to project README](../README.md)
