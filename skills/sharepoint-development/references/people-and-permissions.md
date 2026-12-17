<!--
This file is part of TrackMaster
skills/sharepoint-development/references/people-and-permissions.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Rules for people, identity, access, and permission checks in browser scripts that call SharePoint Online.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: people and permissions

This page is part of the [SharePoint development skill](../SKILL.md). Read it
before you write code that reads or saves a person, decides what a person may do,
or checks permissions. The labels (Constraint, Default, Observation, Not tested)
are explained on the main page. `request`, `readAll`, and `quoted` are the
functions in [Requests in code](requests.md).

### Identity

- **Constraint.** SharePoint gives each person a number, the ID, the first time
  they are added to a site collection. The same person has a different ID in
  another site collection.
- **Default.** Decide access and ownership by the person's ID,
  never by their name. Two people can have the same display name. A name can also
  change, and an app that compares names then takes the person's access away with
  no message.
- **Default.** Across site collections, the same person is the
  same sign-in name: the last part of `LoginName`, in lowercase. Read a person's
  `LoginName` with `web/getuserbyid(<ID>)?$select=LoginName`.

  ```js
  // Returns the sign-in name in a LoginName such as i:0#.f|membership|pat@example.org.
  function signInNameOf(loginName) {
      return String(loginName || '').split('|').pop().toLowerCase();
  }
  ```

- **Default.** Never build an email address from a display name,
  and never work out a name from an address. In many organizations the two have
  nothing to do with each other. Read the address from SharePoint.
- **Default.** Ask SharePoint who is signed in, with `currentuser`. A value from
  `_spPageContextInfo` is optional at most. See the main page.
- **Observation (2026-12, one test site).** The `nometadata` answer
  of `currentuser` has `Id`, `LoginName`, `Email`, and `IsSiteAdmin`.
- **Default.** Never save an empty identity. When the ID or the sign-in name is
  missing, stop and say so.
- **Not tested.** Finding a person on another site collection without adding them
  there: `web/siteusers/getbyloginname(@v)` with the quoted `LoginName`. It is
  expected to answer HTTP 404 when the person is not on that site. `ensureuser`,
  below, is the known way, and it adds the person.

### Pictures

- **Observation (2026-12, one test site, size `M`).** SharePoint's
  own picture page gives a person's picture as an image:
  `<site>/_layouts/15/userphoto.aspx?size=M&accountname=` and the person's email
  address, encoded once. `size` is `S`, `M`, or `L`. Microsoft Learn does not
  document this page, so use it only as the address of an image. The shared
  library builds it in `people.pictureAddress`.
- **Default.** The address of a picture holds the person's account. Keep it out
  of the console and out of the page's own address.
- **Default.** Give the image empty alternative text when the person's name is
  next to it, and take the image off the page when it does not load.

### One person's profile

SharePoint's own profile service gives the details that the organization's directory
has about a person, such as their job title and department. The shared library reads it
in `people.profile`.

```js
// Returns the profile of one person, or null when the directory has none.
async function readProfile(site, signInName) {
    var answer = await request(site, '/_api/SP.UserProfiles.PeopleManager/GetPropertiesFor(accountName=@v)?@v=' +
        quoted('i:0#.f|membership|' + signInName));
    return answer && answer.AccountName ? answer : null;
}
```

- **Constraint (Microsoft Learn).** `DisplayName`, `Email`, `Title` (the job title), and
  `PictureUrl` are at the top of the answer. Everything else is in
  `UserProfileProperties`, a list of `Key` and `Value`, such as `Department` and
  `WorkPhone`.
- **Constraint (Microsoft Learn).** In an education subscription, a new person has no
  profile until they first open SharePoint.
- **Observation (2026-12, one test site).** For an account that it does not know,
  SharePoint gave no error, and the function above found no profile. Microsoft Learn
  does not document this answer. Treat HTTP 404, `odata.null`, and an answer with no
  `AccountName` as "no profile". Show the status of any other failure.
- **Default.** The answer is the whole profile. Take the values you need and drop the
  rest. Do not use `ensureuser` to look a person up, because it adds them to the site.
- **Default.** A person can keep a detail private, and it is then missing or empty. Say
  "Not in the directory", and not that the person has none.

### Reading people on rows

- **Default.** Read a person column as `<Name>Id`. One person is a number. Several
  people are a list of numbers in a `nometadata` answer, and `{ results: [...] }`
  in a verbose one. An empty column is `null`.
- **Default.** Load the people of the site collection once, then
  look up each ID in that data. The User Information List has more people than
  `siteusers` has:

  ```js
  // Reads the people of a site collection. collectionPath is such as /sites/example-site.
  function readPeople(site, collectionPath) {
      return readAll(site, '/_api/web/GetList(@a)/items?@a=' + quoted(collectionPath + '/_catalogs/users') +
          '&$select=Id,Title,EMail&$top=5000');
  }
  ```

- **Observation.** The email address is `EMail` in the User
  Information List and `Email` from `getuserbyid` and `currentuser`. Turn both into
  one property when you read them, so that no later code has to know the source.
- **Default.** The data must be able to grow. A person who is
  added to the site during the session is not in what was loaded at the start.
  When an ID is not found, read that one person with `getuserbyid(<ID>)` and add
  them.
- **Default.** When an ID is still not found, show something a
  person can see, such as "Unknown person (123)". Do not show an empty space, and
  do not stop the screen. A person column can hold a SharePoint group, and a group
  is not in the list of people.

### Adding a person to a site

`ensureuser` adds a person to the site collection when they are not there yet, and
answers with their ID there.

```js
// Returns the person's ID on the site, and adds them to the site when they are not there yet.
async function ensurePerson(site, loginName) {
    var person = await request(site, '/_api/web/ensureuser', {
        method: 'POST',
        body: { logonName: loginName }
    });
    if (!person || typeof person.Id !== 'number') {
        // SharePoint answers HTTP 200 with no Id when it knows no such account.
        throw new Error('SharePoint does not know this account. Check the name, then try again.');
    }
    return person.Id;
}
```

- **Default.** Pass the whole `LoginName`, such as
  `i:0#.f|membership|pat@example.org`. It goes in the body. A call that takes it
  in the address, such as `getusereffectivepermissions`, gets it through `quoted`.
- **Observation.** `ensureuser` can answer HTTP 200 with no `Id`.
  That means SharePoint knows no such account. Treat it as "no such person", and do
  not treat it as success.
- **Observation.** Run `ensureuser` for a person, and wait for
  its answer, before you ask for their permissions. SharePoint sometimes needs the
  person to be on the site before it answers their permissions correctly.
- **Default.** Do not hide a failure of `ensureuser`. Report it. Code that ignores
  the error and goes on fails at the next request instead, for a reason that is
  harder to read.
- **Default.** To save a person in a column, get their ID on this
  site with `ensureuser`, then save the ID through `<Name>Id`.
- **Not tested.** `ensureuser` with a `nometadata` body, as the function above
  sends it. Code that is known to work sends the same body with
  `Content-Type: application/json;odata=verbose`. Other calls with parameters
  accept a `nometadata` body.

### Searching for people

To let someone pick a person by typing part of a name, send a POST to
`/_api/SP.UI.ApplicationPages.ClientPeoplePickerWebServiceInterface.clientPeoplePickerSearchUser`.

```js
// Returns the people and groups whose names start with what was typed.
async function searchPeople(site, typed) {
    var answer = await request(site,
        '/_api/SP.UI.ApplicationPages.ClientPeoplePickerWebServiceInterface.clientPeoplePickerSearchUser', {
            method: 'POST',
            accept: 'application/json;odata=verbose',
            body: { queryParams: {
                __metadata: { type: 'SP.UI.ApplicationPages.ClientPeoplePickerQueryParameters' },
                AllowEmailAddresses: true,
                AllowMultipleEntities: false,
                AllUrlZones: false,
                MaximumEntitySuggestions: 50,
                PrincipalSource: 15,   // Every source
                PrincipalType: 13,     // People (1), distribution lists (4), security groups (8)
                QueryString: String(typed)
            } }
        });
    var text = answer && answer.d && answer.d.ClientPeoplePickerSearchUser;
    if (typeof text !== 'string') {
        throw new Error('SharePoint answered the search for people in a form this code does not know.');
    }
    return JSON.parse(text);   // The answer holds JSON as text, so it is read a second time
}
```

- **Observation.** The answer holds its result as text that must
  be turned into JSON a second time. In a verbose answer the text is
  `d.ClientPeoplePickerSearchUser`.
- **Not tested.** Where the text is in a `nometadata` answer. The function above
  asks for verbose for this one call.
- **Observation.** The search matches the start of a name only.
  It finds nothing for text from the middle of a name. Say so near the search box.
- **Observation.** `PrincipalType` 13 leaves out SharePoint
  groups, which are 16.
- **Default.** What a person types into the search box is personal. Keep it out of
  the console and out of addresses.

### Permissions

SharePoint describes what a person may do as a mask: two numbers named `High` and
`Low`. Each permission is one bit of the mask.

| Whose permissions, and where | Address after `/_api/` |
|---|---|
| The signed-in person, on the site | `web/effectivebasepermissions` |
| The signed-in person, on a list | `web/GetList(@a)/effectivebasepermissions` |
| Another person, on the site | `web/getusereffectivepermissions(@u)?@u=` and the quoted `LoginName` |

- **Constraint (Microsoft Learn).** The permissions have numbers that start at 1,
  in `PermissionKind`. Permission `n` is bit `n - 1`. Bits 0 to 31 are in `Low`,
  and bits 32 and up are in `High`. Full Control is a mask of its own, `FullMask`.
- **Observation.** A `nometadata` answer is an object with `High` and
  `Low`. Both arrive as text, such as `"134418529"`. Turn them into numbers first.
- **Default.** Check that the answer has `High` and `Low` before you test it. The
  function below answers "no" for a mask it cannot read, which is the safe answer
  for a permission. An answer in an unknown form should still be reported, not
  shown to the person as "you do not have permission".
- **Constraint (JavaScript).** `1 << 31` is a negative number. Compare with
  `>>>`, as below, and never with `> 0`.

  ```js
  // Permissions that apps often ask about. The numbers are Microsoft's PermissionKind.
  var PERMISSION = {
      ViewListItems: 1, AddListItems: 2, EditListItems: 3, DeleteListItems: 4,
      OpenItems: 6, ViewVersions: 7, ManageLists: 12, ViewFormPages: 13, Open: 17, ViewPages: 18,
      AddAndCustomizePages: 19, ManagePermissions: 26, BrowseUserInfo: 28, ManageWeb: 31,
      UseClientIntegration: 37, UseRemoteAPIs: 38, CreateAlerts: 40, FullMask: 65
  };

  // True when the mask { High, Low } has the permission. kind is a PermissionKind number.
  // FullMask is Full Control. A site that does not allow custom scripts takes
  // AddAndCustomizePages (bit 18 of Low) away from everyone, so that bit may be missing.
  function hasPermission(mask, kind) {
      if (!mask) { return false; }
      var high = (parseInt(mask.High, 10) || 0) >>> 0;
      var low = (parseInt(mask.Low, 10) || 0) >>> 0;
      if (kind === PERMISSION.FullMask) { return high === 0x7FFFFFFF && ((low | (1 << 18)) >>> 0) === 0xFFFFFFFF; }
      var bit = kind - 1;
      if (bit < 32) { return ((low >>> bit) & 1) === 1; }
      return ((high >>> (bit - 32)) & 1) === 1;
  }
  ```

- **Default.** Ask about the permission the action needs, not about the name of a
  permission level. A site owner can change what "Contribute" means, and can make
  new levels. To add a row, ask for `AddListItems` on that list. To create a list,
  ask for `ManageLists` on the site. To add a column, ask for `ManageLists` on that
  list.
- **Default.** A check in the browser only decides what the screen offers.
  SharePoint decides what is allowed, so every request can still be refused, and
  the app must say so clearly when it is.
- **Default.** When you must show a level name, test the highest
  level first. A person who can edit can also read, so a test for "read" that runs
  first gives the wrong name. When nothing matches, the name is "No access".
- **Observation (2026-09, one tenant).** The masks of three
  permission levels:

  | Level | `High` | `Low` | What the function above finds in it |
  |---|---|---|---|
  | Read | 176 | 134418529 | ViewListItems, OpenItems, ViewVersions, ViewFormPages, Open, ViewPages, BrowseUserInfo, UseClientIntegration, UseRemoteAPIs, CreateAlerts |
  | Add Only | 0 | 196611 | ViewListItems, AddListItems, Open, ViewPages |
  | Limited Access | 560 | 134287360 | ViewFormPages, Open, BrowseUserInfo, UseClientIntegration, UseRemoteAPIs, and one bit that Microsoft's list does not name |

- **Observation (2026-09, one tenant).** Some code tells Edit,
  Design, and Full Control apart by three bits of `High`: `0x100`, `0x4000`, and
  `0x8000`. In Microsoft's list, `0x100` is EditMyUserInfo, and the other two have
  no name. Check these against the levels of your own site before you use them.
  For Full Control, test `FullMask` as the function above does.
- **Observation.** A person who was given one list or one file
  has Limited Access on the site itself. That is how SharePoint works. A check
  that requires Read on the site reports a problem for exactly those people.
  Require Limited Access for the site, and Read or more for the list.

### Site owners

- **Default.** Prefer a permission to "is a site owner". When the app does need to
  know, try these three checks in order:

  1. `web/currentuser?$select=IsSiteAdmin` is `true`.
  2. `web/effectivebasepermissions` is Full Control, as `hasPermission` tests
     `FullMask` above.
  3. The person's ID is in `web/associatedownergroup/users?$select=Id`.

- **Observation.** On a site that does not allow custom scripts,
  SharePoint takes `AddAndCustomizePages` away from everyone, site admins
  too. So an app can read that permission to find out whether a site
  allows custom scripts.
- **Constraint (Microsoft Learn).** Microsoft now calls a site collection
  administrator a "site admin". `IsSiteAdmin` is `true` for a site admin.
- **Observation (2026-12, one test site that does not allow custom scripts).** A
  site admin's `web/effectivebasepermissions` was every permission except
  `AddAndCustomizePages`: `High` 2147483647 and `Low` 4294705151. An exact
  comparison with Microsoft's `FullMask` says no for every owner of such a site,
  so test Full Control as `hasPermission` does above.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Requests in code](requests.md)
- [PermissionKind, the number of each permission](https://learn.microsoft.com/dotnet/api/microsoft.sharepoint.client.permissionkind?view=sharepoint-csom)
- [Work with user profiles in SharePoint](https://learn.microsoft.com/sharepoint/dev/general-development/work-with-user-profiles-in-sharepoint)
- [How profiles get into SharePoint](https://learn.microsoft.com/sharepoint/user-profile-sync)
- [Manage site admins](https://learn.microsoft.com/sharepoint/manage-site-collection-administrators)
- [Working with lists and list items with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest)
