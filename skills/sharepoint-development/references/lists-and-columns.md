<!--
This file is part of TrackMaster
skills/sharepoint-development/references/lists-and-columns.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Functions and observations for creating SharePoint lists and columns under their internal names from a browser script.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: lists and columns

This page is part of the [SharePoint development skill](../SKILL.md). Read
"Lists and columns" there first: it says why every list and column is created
under its internal name and gets its display name in a second step. This page has
the functions that do it, and the observations about them. The labels (Constraint,
Default, Observation, Not tested) are explained on the main page. `request` is the
function in [Requests in code](requests.md), and so are `readAll` and `pathOf`.

### Creating a list

```js
var LIST_TEMPLATE = 100;      // A list. A document library is 101.

// Creates a list under its internal name, checks its address, then gives it its display name.
// sitePath is the site's path from the host name on, such as /sites/example-site.
async function createList(site, sitePath, internalName, displayName) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(internalName)) {
        throw new Error('The internal name of a list has letters and digits only, such as MemberEvents.');
    }
    var wanted = sitePath + '/Lists/' + internalName;

    // Creating a list at an address that is taken gives a second list with a number at the end.
    var lists = await readAll(site, '/_api/web/lists?$select=Id,RootFolder/ServerRelativeUrl' +
        '&$expand=RootFolder&$top=5000');
    var taken = lists.some(function (list) {
        return !!list.RootFolder && String(list.RootFolder.ServerRelativeUrl).toLowerCase() === wanted.toLowerCase();
    });
    if (taken) {
        throw new Error('This site already has a list at ' + wanted + ', so nothing was created.');
    }

    var created = await request(site, '/_api/web/lists', {
        method: 'POST',
        body: { __metadata: { type: 'SP.List' }, BaseTemplate: LIST_TEMPLATE, Title: internalName }
    });
    if (!created || !/^[0-9a-f-]{36}$/i.test(created.Id)) {
        throw new Error('SharePoint did not say which list it created.');
    }
    var listPath = "/_api/web/lists(guid'" + created.Id + "')";

    // SharePoint builds the address from the first title. Check that it did.
    var folder = await request(site, listPath + '/RootFolder?$select=ServerRelativeUrl');
    var got = folder && folder.ServerRelativeUrl;
    if (String(got).toLowerCase() !== wanted.toLowerCase()) {
        throw new Error('SharePoint created the list at ' + got + ' instead of ' + wanted +
            '. Delete the new list. Then delete the earlier list of that address from the site\'s ' +
            'recycle bin and from the second-stage recycle bin, and create the list again. ' +
            'Leave everything else in both recycle bins.');
    }

    await request(site, listPath, {
        method: 'MERGE',
        overwrite: true,   // The list is new, so nobody else can have changed it
        body: { __metadata: { type: 'SP.List' }, Title: displayName }
    });
    return created.Id;
}
```

- **Observation (2026-12, one new site).** A list created this way
  gets the address `/Lists/<internal name>`, and keeps it after it gets its
  display name.
- **Default.** Read the site's lists first, and create nothing when
  the address is already taken. The function above does that, so running it twice
  adds no second list.
- **Observation.** The address of a document library has no
  `/Lists/` in it: `<site>/<internal name>`.
- **Default.** When the address ends in a number that you did not
  ask for, such as `/Lists/MemberEvents1`, a deleted list of that address may
  still be in a recycle bin. Stop, and say so. Do not go on with the wrong
  address.
- **Constraint (Microsoft Learn).** The page of a site's recycle bin is
  `<site>/_layouts/15/RecycleBin.aspx?view=5`. A link at its end opens the
  second-stage recycle bin.
- **Constraint (Microsoft Learn).** Deleting from the second-stage recycle bin is
  permanent. So tell the person to delete only the earlier list of that address
  from the two recycle bins. Never tell them to empty a recycle bin: it also
  holds the rows and files that other people deleted and may still want back.
- **Default.** Keep the built-in `Title` column. Change its display name when the
  list needs another one. Its internal name stays `Title`.
- **Constraint (Microsoft Learn).** SharePoint also builds the type name of the
  list's rows, `ListItemEntityTypeFullName`, when the list is created. Read it
  from the list. Do not build it from a name.

### Creating a column

Create a column with `createfieldasxml`, which takes the column's definition as XML
and a number called `Options`.

- **Default.** Use two steps. First create the
  column with `Name`, `StaticName`, and `DisplayName` all set to the internal
  name. Then change only its `Title` to the display name, with a MERGE. The
  internal name does not change after that.
- **Constraint (Microsoft Learn).** `Options` is a sum. 8 asks SharePoint to use the
  `Name` in the XML as the internal name. 16 adds the column to the default view.
  Send 8 in step 1 as well, plus 16 when the column belongs in the default view.
- **Default.** Always compare `InternalName` in the answer with the name you asked
  for, and stop when they differ. Nothing else in the answer shows the problem.

```js
var KEEP_INTERNAL_NAME = 8;
var ADD_TO_DEFAULT_VIEW = 16;

// Adds a text column under its internal name, then gives it the display name people see.
// listPath is such as /_api/web/lists(guid'...').
async function createTextColumn(site, listPath, internalName, displayName, inDefaultView) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(internalName)) {
        throw new Error('The internal name of a column has letters and digits only, such as FollowUpNote.');
    }
    // Step 1: all three names are the internal name, so SharePoint has nothing to encode.
    var xml = '<Field Type="Text" Name="' + internalName + '" StaticName="' + internalName + '" ' +
        'DisplayName="' + internalName + '" MaxLength="255" />';
    var created = await request(site, listPath + '/fields/createfieldasxml', {
        method: 'POST',
        body: { parameters: {
            SchemaXml: xml,
            Options: KEEP_INTERNAL_NAME + (inDefaultView === true ? ADD_TO_DEFAULT_VIEW : 0)
        } }
    });
    if (!created || created.InternalName !== internalName || !/^[0-9a-f-]{36}$/i.test(created.Id)) {
        throw new Error('SharePoint named the column ' + (created && created.InternalName) +
            ' instead of ' + internalName + '. Delete that column, then create it again.');
    }
    // Step 2: only the display name changes. The internal name stays.
    await request(site, listPath + "/fields(guid'" + created.Id + "')", {
        method: 'MERGE',
        overwrite: true,   // The column is new, so nobody else can have changed it
        body: { __metadata: { type: 'SP.Field' }, Title: displayName }
    });
    return created;
}
```

- **Observation (2026-09, no `Options` sent).** With one request
  and two different names, SharePoint ignores `Name` and `StaticName`. It makes
  the internal name from the display name, encoded and sometimes cut short, and
  reports no error. A column gets the name that was asked for only when `Name` and
  `DisplayName` are the same text. The two steps above avoid this.
- **Observation (2026-12, one new site, `Options` 24, which is 8 plus
  16).** With one request, two different names, and option 8, a column gets the
  `Name` in the XML as its internal name. The two steps do not depend on it.
- **Observation.** The MERGE in step 2 can name the type `SP.Field`, as the
  function above does, or the column's own type, such as `SP.FieldText` or
  `SP.FieldCalculated`.
- **Observation.** `fields/getbytitle('<display name>')` finds a
  column by its display name. So a column that got a wrong internal name can be
  found and deleted without knowing that name.
- **Observation.** On an empty list, `Indexed="TRUE"`,
  `EnforceUniqueValues="TRUE"`, and `Required="TRUE"` in the XML take effect when
  the column is created. A column with unique values must also have an index.
- **Observation.** A calculated column is created with its internal
  name as its `Title`, and then renamed, in the same two steps.
- **Observation.** A formula for a calculated column is written two
  ways. Sent as a property of a new `SP.FieldCalculated`, it names other columns by
  their display names in square brackets, such as `[Start Date]`. Inside the XML of
  a column, it names them by their internal names.
- **Default.** Replace `&`, `<`, `>`, `"`, and `'` in every other value you put
  into the XML, such as a description or a choice. `xmlText` in
  [CAML queries](caml-queries.md) does that.
- **Default.** To add a column that already exists to a view, send a POST to
  `views/getbytitle('All Items')/viewfields/addviewfield('<InternalName>')`.
- **Not tested.** A digit or a symbol at the start of a name becomes a code too, such
  as `_x0032_026_x0020_Goal` for "2026 Goal". So a name that starts with an
  underscore is not always one of SharePoint's own.
- **Default.** A column that someone adds by hand in SharePoint follows the same
  rule: type the internal name first, such as `FavoriteColor`, save, and then
  rename the column to "Favorite Color".

### Changing what is already there

A tool that sets up lists runs more than once, so it compares first and changes only
what differs.

- **Default.** Use one description of the lists, and one function that compares a
  site with it. Show its answer before any change, carry it out, then read the site
  again and compare once more. A change that SharePoint accepted and did not keep
  shows up only in the second comparison.
- **Default.** Do not change the type of a column or the list that a lookup points
  to. Report a difference, and say what to delete.
- **Default.** Do not compare formulas as text. SharePoint can give a formula back in
  another form than the one it was sent.
- **Default.** Change the options of a choice column with the type of the column
  itself, `SP.FieldChoice` or `SP.FieldMultiChoice`, and a body in the verbose form.
  The type `SP.Field` has no `Choices`. Rows keep an option that was removed, so
  count the rows that have it first.
- **Observation (2026-12, one test site).** A MERGE with the type `SP.FieldLookup`
  changes the delete rule of a lookup column that exists. `RelationshipDeleteBehavior`
  2 refuses the delete of a row that is in use, and 0 takes the rule away. Give the
  column an index in an earlier request.
- **Not tested.** The value 1 deletes the rows that point to a deleted row. A lookup
  with several values cannot have a delete rule.
- **Observation (2026-12, one test site).** While a lookup with a delete rule connects
  two lists, SharePoint deletes neither one, also when both are empty. The list that
  has the lookup is refused too. `recycle()` answers with HTTP 500 and "This list
  cannot be deleted because one or more lists are related to it."
- **Default.** Before you move a list that has such a lookup, read its `ItemCount`,
  then set the rule to 0. Put the rule back when the list stays, also after an answer
  such as HTTP 504, which does not say whether the change was made. A list that is
  restored from the recycle bin later has no rule, so compare it again.
- **Default.** Set `EnableAttachments` to false only on a list with no rows. Treat it
  as a change that removes the files that rows already have.
- **Observation (2026-12, one test site).** The list property `DisableCommenting`
  turns off comments on a list. A MERGE of the list sets it, and a read returns it.
  Microsoft Learn does not document it. Read it back after the change, and treat a
  site that does not know it as "unknown", never as "comments are off".
- **Default.** When one list has the display name that another one needs, give it its
  internal name first. Two lists can then also trade their names.
- **Default.** Right before a list goes to the recycle bin, read `ItemCount` again.
  Keep a list that has rows, and every list that a kept list points to.
- **Default.** Move a list before the lists that it points to. Two lists can point to
  each other, so read the rows of both before you move one.
- **Default.** When a lookup points to a list that is gone, do not create that list
  again. Say to restore it from the recycle bin. A new list has another ID, so every
  lookup to the earlier one stays broken.
- **Default.** Creating a column and giving it its display name are two requests. When
  SharePoint refuses the second one, the column is there under its internal name, and
  formulas can still name it.

### Permissions of one list

- **Constraint (Microsoft Learn).** A list has its site's permissions until
  `breakroleinheritance`. With `copyRoleAssignments=true` it starts with a copy of
  them, so owners and visitors keep theirs. Send `clearSubscopes=false`. With `true`,
  SharePoint also takes away the permissions that somebody gave a single row, and the
  row is then open to everyone who can open the list.
- **Default.** Change the level of one group in this order: copy the permissions,
  remove the group, add the group with its new level. A run that stops in between
  leaves the group with a copy of its old level, or with none. Look for both states
  the next time, and finish the change.
- **Default.** Leave out the level Limited Access when you read who has which level.
  SharePoint gives it by itself to a group that can open one row or one file.
- **Constraint (Microsoft Learn).** `WriteSecurity` on a list is 1 when everyone who
  can edit can change every row, 2 when each person can change only the rows they
  added, and 4 when nobody can change a row.
- **Observation (2026-12, one test site).** A MERGE of the list sets `WriteSecurity`.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Requests in code](requests.md)
- [People and permissions](people-and-permissions.md)
- [CAML queries](caml-queries.md)
- [Working with lists and list items with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest)
- [AddFieldOptions, the numbers for `Options`](https://learn.microsoft.com/dotnet/api/microsoft.sharepoint.client.addfieldoptions?view=sharepoint-csom)
- [The values of `WriteSecurity`](https://learn.microsoft.com/sharepoint/dev/schema/security-element)
- [Set custom permissions on a list with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/set-custom-permissions-on-a-list-by-using-the-rest-interface)
- [The address of a site's recycle bin](https://learn.microsoft.com/troubleshoot/sharepoint/administration/error-404-onedrive-sharepoint#actions-for-administrators)
- [Delete items from the site collection recycle bin](https://support.microsoft.com/en-us/sharepoint/admin/delete-items-from-the-site-collection-recycle-bin)
