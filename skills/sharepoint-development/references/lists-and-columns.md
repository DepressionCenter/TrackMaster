<!--
This file is part of TrackMaster
skills/sharepoint-development/references/lists-and-columns.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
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
the functions that do it, and what each project saw. The labels (Constraint,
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

- **Observation (2026-12-08, TrackMaster: 37 lists on one new site).** Each list
  got the address `/Lists/<internal name>`, and kept it after the list got its
  display name.
- **Default (TrackMaster).** Read the site's lists first, and create nothing when
  the address is already taken. The function above does that, so running it twice
  adds no second list.
- **Observation (TrackMaster).** The address of a document library has no
  `/Lists/` in it: `<site>/<internal name>`.
- **Default (TrackMaster).** When the address ends in a number that you did not
  ask for, such as `/Lists/MemberEvents1`, a deleted list of that address may
  still be in a recycle bin. Stop, and say so. Do not go on with the wrong
  address.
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

- **Default (Gluskin and Boa, TrackMaster).** Use two steps. First create the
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

- **Observation (2026-09, Gluskin and Boa: about 85 columns on two lists, no
  `Options` sent).** With one request and two different names, SharePoint ignored
  `Name` and `StaticName`. It made the internal name from the display name,
  encoded and sometimes cut short, and reported no error. Only columns whose
  `Name` and `DisplayName` were the same text got the name that was asked for.
  The two steps above were their correction, and it worked every time.
- **Observation (2026-12-08, TrackMaster: the columns of 37 lists on one new site,
  `Options` 24, which is 8 plus 16).** With one request, two different names, and
  option 8, every
  column got the `Name` in the XML as its internal name. The script compares each
  answer and stops at the first difference, and it did not stop. So option 8
  worked on that site. The two steps do not depend on it.
- **Observation (Gluskin and Boa).** The MERGE in step 2 names the type
  `SP.Field`. TrackMaster's script names the column's own type, such as
  `SP.FieldText` or `SP.FieldCalculated`.
- **Observation (Gluskin and Boa).** `fields/getbytitle('<display name>')` finds a
  column by its display name. So a column that got a wrong internal name can be
  found and deleted without knowing that name.
- **Observation (Gluskin and Boa).** On an empty list, `Indexed="TRUE"`,
  `EnforceUniqueValues="TRUE"`, and `Required="TRUE"` in the XML take effect when
  the column is created. A column with unique values must also have an index.
- **Observation (TrackMaster).** A calculated column is created with its internal
  name as its `Title`, and then renamed, in the same two steps.
- **Observation (TrackMaster).** A formula for a calculated column is written two
  ways. Sent as a property of a new `SP.FieldCalculated`, it names other columns by
  their display names in square brackets, such as `[Start Date]`. Inside the XML of
  a column, it names them by their internal names.
- **Default.** Replace `&`, `<`, `>`, `"`, and `'` in every other value you put
  into the XML, such as a description or a choice. `xmlText` in
  [CAML queries](caml-queries.md) does that.
- **Default.** To add a column that already exists to a view, send a POST to
  `views/getbytitle('All Items')/viewfields/addviewfield('<InternalName>')`.
- **Default.** A column that someone adds by hand in SharePoint follows the same
  rule: type the internal name first, such as `FavoriteColor`, save, and then
  rename the column to "Favorite Color".

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Requests in code](requests.md)
- [People and permissions](people-and-permissions.md)
- [CAML queries](caml-queries.md)
- [Working with lists and list items with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest)
- [AddFieldOptions, the numbers for `Options`](https://learn.microsoft.com/dotnet/api/microsoft.sharepoint.client.addfieldoptions?view=sharepoint-csom)
- [Delete items from the site collection recycle bin](https://support.microsoft.com/en-us/sharepoint/admin/delete-items-from-the-site-collection-recycle-bin)
