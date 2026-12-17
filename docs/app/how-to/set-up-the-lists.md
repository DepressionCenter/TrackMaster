<!--
This file is part of TrackMaster
docs/app/how-to/set-up-the-lists.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: Steps for a site owner to create TrackMaster's lists on a SharePoint site, bring them up to date, read the report, and start over on a test site.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Set up the lists

[Back to project README](../../../README.md)

TrackMaster keeps its records in SharePoint lists. This page is for a site owner
who puts TrackMaster on a site. It says how to create the lists, how to bring
them up to date after an update of the app, and what to do when the report names
a problem. You do all of it in the app, on the **List setup** screen.

List setup is new, and it has run on one test site so far. Use it on a test site,
and not on the site that your center uses every day.

### Before you start

- [Install the app](build-and-install-the-app.md#install-the-app) on the site.
- You need to be an owner of the site.
- If the site had TrackMaster's lists before and somebody deleted them, delete
  those lists from both recycle bins first. See
  [Delete lists from the recycle bins](#delete-lists-from-the-recycle-bins).
  SharePoint otherwise gives a new list another address, such as
  `/Lists/tmPeople1`, and TrackMaster cannot use it.

### Create the lists

1. Open TrackMaster. On a site with no lists, Home says "TrackMaster's lists are
   not on this site yet." Select **Open List setup**. You can also select
   **Settings**, then **List setup**.
2. Read the address after "This site". It is the site that List setup works on.
3. Select **Check**. It reads the site and changes nothing. On a site with none of
   the lists, it says "List setup would create 42 lists and 1 document library and
   add 504 columns."
4. Decide about **Add the starting rows**. See [Starting rows](#starting-rows). If
   you will copy the data of the earlier TrackMaster to this site, leave it off.
5. Select **Create or update lists**. Read the question, which names the site,
   then select **Create or update lists** again.
6. Keep the page open until it finishes. The first time takes about 3 to 4
   minutes.
   You can open other screens of TrackMaster in the meantime. If you try to close
   the page, your browser asks first.
7. Read the report. Then select **Check** again. It says "Every list, library, and
   column is on this site. There is nothing to do."

If the work stops before the end, such as when your sign-in ends, the report says
why. Start again with **Check**. List setup leaves what is already there.

### What List setup creates

| What | Details |
|---|---|
| 42 lists | Each one has its own address, such as `/Lists/tmPeople`, and a name that people see, such as "People". The [data model](../../data-model.md) describes every list and column. |
| Record Files | A document library for the files of records |
| Settings of each list | Attached files are off, because files go to Record Files. Comments are off. SharePoint keeps the last 50 versions of each row. |
| Permissions of three lists | Members of the site can read Taxonomy and Cleanup Rules, and only owners can change them. Members can add tags, and each person can change only the tags they added. |

List setup does not create the Events calendar, or any document library other than
Record Files. On a new site, ask your administrator to create the ones you need with
the export and import tools in [src/site-assets](../../../src/site-assets). List setup
also adds no list views and no column formatting, and it changes no Power Automate
flow. The standard view of each list shows up to 12 of its columns.

### Read the report

The report has one line for each list. Lists with a problem are at the top.
**List** is the name that people see. **Address** is where SharePoint keeps the
list on your site, such as `/Lists/tmPeople`. Its last part starts with `tm`, so
you can tell TrackMaster's list from another list with the same name.

| Status | Meaning |
|---|---|
| To create, To change | What **Create or update lists** would do. **Details** names each change. |
| Created, Changed | What it did |
| Up to date | The list is as TrackMaster needs it |
| Problem | Something needs you. **Details** says what to do. |
| Not finished | The work stopped before this list was done. Start again with **Check**. |
| Waiting for the cutover | Another list has the name that this one needs. See [A name that another list has](#a-name-that-another-list-has). |

Select **Download the report** to get it as an Excel file. The file has the names
of lists and columns, what happened to each one, and the number of SharePoint's
answer. It has nothing from a row. When SharePoint refuses a change, the screen
also shows SharePoint's own text. The file leaves that text out.

When a list itself is wrong, such as a list at another address, the result says
"List setup cannot change anything on this site until you correct 1 list." The
button to create the lists is then not available. Do what the report says first.

If you wait on another screen, Home tells you when List setup has finished, and
whether a problem needs you.

### Bring the lists up to date

After an update of the app, Home tells a site owner when lists are missing, such
as "This site is missing 3 lists." Home does not tell you about a missing column,
so select **Check** in List setup after each update.

List setup makes the lists match TrackMaster's own description of them:

- **It adds** missing lists, columns, indexes, and rules. One of the rules makes
  SharePoint refuse to delete a tag or a term that is in use.
- **It changes back** a name, a description, or an option that somebody changed.
  Check names each change first. When it would remove an option, it also says how
  many rows have it. Those rows keep their value.
- **It never deletes** a list, a column, or a row.
- **It only reports** a column of the wrong type, a default value or a limit that
  differs, a date or a text of another form, a delete rule that somebody added, and
  permissions that somebody chose.

### Starting rows

The starting rows are 12 rows that TrackMaster needs on a new site: the step
"Inquired", four reminder rules, five field settings for projects, and two cleanup
rules.

- If you will copy the data of the earlier TrackMaster to this site, leave the
  check box off. The copy adds these rows.
- If this site starts empty, turn it on.

List setup adds only the rows that are missing, so it never adds one twice. It
never changes a row that is there.

### Problems and what to do

| The report says | What to do |
|---|---|
| A column is of another type than TrackMaster needs, or points to another list | Open the settings of the list and delete the column. This also deletes the column's values. Then start again with **Check**. |
| Columns of other lists point to an earlier copy of a list, or to a copy that is no longer on the site | Somebody deleted that list. In TrackMaster, select **More**, then **Recycle bin**. Select the list, and select **Restore**. Then start again with **Check**. A new list in its place would lose every link to it. |
| Somebody added a column with a display name that TrackMaster needs | Open the settings of the list and rename the column that somebody added. Then start again with **Check**. |
| SharePoint created a list at another address | An earlier list of that address is in a recycle bin. Delete the new list. Then [delete both from the recycle bins](#delete-lists-from-the-recycle-bins), and start again with **Check**. |
| Comments are still on, or SharePoint does not say whether they are on | Open the settings of the list, then **Advanced settings**. Turn comments off there. |
| Rows on a list can have attached files | Turning this off deletes the files that rows have. Move the files to the Record Files library first. Then turn attachments off in **Advanced settings**. |
| The site has no members group | Set the permissions of Taxonomy, Tags, and Cleanup Rules by hand, as the table above says. |
| "You do not have permission to manage lists on this site" | Ask an owner of the site to run List setup. |
| Anything else that comes back after you start again | Download the report and send it to your administrator. |

To open the settings of a list, open the list, select the gear at the top right,
then **List settings**. In full screen, TrackMaster covers the gear. Select **Exit
full screen** at the bottom of the sidebar first, or open the list in another
browser tab.

### A name that another list has

SharePoint allows only one list with a name on a site. When another list already
has the name "People", TrackMaster's new list keeps the name "tmPeople" for now,
and the report says "Waiting for the cutover". The cutover is the day when your
center changes from the earlier lists to the new ones. TrackMaster works with the
new list in the meantime, because it finds each list by its address.

After somebody renames the other list, run List setup again. The new list then
gets its name.

### Add a column or an option of your own

You can add a column to one of TrackMaster's lists. List setup lists it as a note,
and never changes or deletes it.

Create the column with a name that has no spaces, such as `FavoriteColor`, and
save it. Then rename it to "Favorite Color". If you type the space the first time,
SharePoint gives the column the hidden name `Favorite_x0020_Color`, which every
report and flow then has to use.

Do not add an option to one of TrackMaster's own choice columns. List setup removes
it again. Ask your administrator to add it to TrackMaster.

### Start over on a test site

Use this only on a test site. On a site that people use, a list can be empty on
purpose.

1. In List setup, go to **Remove empty lists** and select **Find empty lists**. It
   shows which lists have no rows and which ones stay, and it moves nothing.
2. Select the button that starts with **Move**. Read the question, which names the
   site and the number of lists, then select **Move to the recycle bin**.
3. [Delete the lists from the recycle bins](#delete-lists-from-the-recycle-bins).
   The screen names the lists. If it also says to restore a list, restore that one
   and do not delete it.
4. Select **Check**, then create the lists again.

List setup never moves a list that has rows, or a list that another list on the
site points to. It has to read the columns of every list on the site to know that.
If SharePoint refuses to show one of them, List setup moves nothing and names the
list. Ask a site owner to check who can open that list, then try again.

Tag Links and Taxonomy Links each have a column with a delete rule, which keeps
people from deleting a tag or a term that is in use. While the rule is on, SharePoint
deletes neither the list with the column nor the list that the column points to. So
List setup turns the rule off right before it moves Tag Links or Taxonomy Links, and
turns it on again when the list stays. If it cannot turn the rule on again, the
result names the column and says how to do it.

To delete one of these lists by hand, turn the rule off first:

1. Open the settings of Taxonomy Links and select the column **Term**. On Tag Links,
   select **Tag**.
2. Clear **Enforce relationship behavior**, which is SharePoint's name for the rule.
   Then select **OK**.
3. Delete Taxonomy Links, then Taxonomy. For tags, delete Tag Links, then Tags.

When somebody restores Taxonomy Links or Tag Links from the recycle bin later, the
rule is still off. Select **Check**, then **Create or update lists**, and List setup
turns it on.

### Delete lists from the recycle bins

1. In TrackMaster, select **More**, then **Recycle bin**. It opens in a new tab.
   To see which names are TrackMaster's, go back to the first tab, open List setup,
   and select **Check**. Its report names every TrackMaster list.
2. Select only the TrackMaster lists, then **Delete**.
3. At the bottom of the page, open the **second-stage recycle bin**.
4. Select only the same lists there, then **Delete**. This is permanent.

Never empty either recycle bin. Both also hold what other people deleted and may
still want back.

### Conclusion

Your site now has TrackMaster's lists. Run **Check** again after each update of the
app. Read [Use the app](../usage.md) for what a person can do next.

### Additional resources

- [TrackMaster app documentation](../README.md)
- [Build and install the app](build-and-install-the-app.md)
- [Target data model](../../data-model.md): every list and column.
- [Delete items from the site collection recycle bin](https://support.microsoft.com/en-us/sharepoint/admin/delete-items-from-the-site-collection-recycle-bin)

[Back to project README](../../../README.md)
