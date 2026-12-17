---
name: sharepoint-development
description: Use when writing, reviewing, or debugging browser JavaScript that calls SharePoint Online as the signed-in person, such as an app in the Modern Script Editor web part or a script that creates lists and columns. Covers the SharePoint REST service, internal and display names, people, permissions, files, the term store, Microsoft Graph from a page, apps that fill the whole browser window, and three optional sets of UI patterns, for an internal site, an internal app, and a public website. Also use when a request answers HTTP 200 with empty or missing data, a script is blocked on a modern page, or a new list or column gets the wrong internal name.
metadata:
  authors: Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa
---

<!--
This file is part of TrackMaster
skills/sharepoint-development/SKILL.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: Rules and tested patterns for browser scripts that call SharePoint Online as the signed-in person.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development

Use this skill when you write, review, or debug JavaScript that runs on a SharePoint
Online page and calls SharePoint as the person who is signed in. It was written for
apps that run in the Modern Script Editor web part. Most of it also applies to a
script pasted into the browser console.

Read [AGENTS.md](../../AGENTS.md) and the
[project preferences](../project-preferences/SKILL.md) first. This skill adds to
them. It cannot relax their security, privacy, accessibility, licensing, or testing
rules.

This skill is reusable. It names no tenant, and no site, list, project, or app of
any organization. Its examples use made-up names such as `/sites/example-site`.
Keep it that way when you change it. Two of the three optional sets of UI patterns
are named after the groups that made them, U-M Automators Anonymous and the
Depression Center. To use this skill in another project, copy the whole folder and keep the
authors.

In a project that has the shared library `spdev.js`, call the library
instead of writing a request by hand. This skill then holds the rules for the
library's own code and for anything the library does not do yet. In this repository,
[the shared SharePoint library](../../docs/sharepoint-library.md) page says what the
library has.

### Labels for each statement

Every rule below starts with one of four labels. The label says how far to trust the
rule.

| Label | Meaning | What to do with it |
|---|---|---|
| **Constraint** | SharePoint or the browser enforces it. Microsoft documents it, or it showed every time in more than one app. | Follow it. |
| **Default** | The way the authors' own apps do it, with the reason. | Follow it. If you have a reason not to, say the reason in a comment. |
| **Observation** | Seen on a real site. The label may give the month and the setting. It may not hold on another site or tenant. | Check it on your site before you build on it. |
| **Not tested** | Not yet seen on a real site. | Treat it as a guess. Test it, then change the label. |

After the label comes the source, when the statement has one. A source is named
only when it is documentation or a standard:

- **Microsoft Learn:** Microsoft's documentation, linked under
  [Additional resources](#additional-resources).
- **OData:** the standard that `$select`, `$filter`, and quoted values in a
  SharePoint address follow.
- **WCAG:** the Web Content Accessibility Guidelines.
- **JavaScript:** the language itself.
- **Browser:** what every current browser enforces.

A rule that comes from the authors' own apps has no source name. An observation
may give its month and setting, such as "Observation (2026-12, one test site)".
Two of the three optional sets of UI patterns name the group that made them as the
source, such as "Default (Automators Anonymous)" or "Default (Depression Center)".

When you find a statement wrong, change it in place. Do not leave two statements
that disagree. When a test shows whether a statement marked Not tested is true,
rewrite it as the rule the test showed, and give it a short source, such as
"Observation (2027-01, one test site)". Write the rule, not the story of the test.
The source never names a project, an app, a tenant, a site, a list, or a person.

### The page and its limits

A script in the Modern Script Editor web part runs inside a modern SharePoint page,
next to SharePoint's own scripts and every other web part on the page.

- **Constraint (Microsoft Learn).** SharePoint Online has enforced a Content Security
  Policy (CSP) on modern pages since March 1, 2026. A tenant could delay that until
  June 1, 2026. The policy is the browser setting that decides which scripts a page
  may run. A script runs only when it is a file on an allowed address, and the site's
  own host is one. The browser blocks code written inside a `<script>` tag, a handler
  attribute such as `onclick="..."`, a `javascript:` link, and a script element built
  from text. Classic pages are not covered.
- **Constraint (Microsoft Learn).** The web part no longer runs code that is typed
  into it. Its markup still works. So the web part holds markup only: one element
  for the app, and one `<script src="...">` tag for a file in the site's Site Assets
  library. Give the tag a relative address, such as `../SiteAssets/scripts/app.js`,
  so that no site name is in the markup.
- **Default.** Do not use `eval` or `new Function`. Microsoft's policy still allows
  them today. The authors' own apps do not use them, because a value from a list
  could then run as code.
- **Default.** Test on a test site with `?csp=enforce` at the end of the page
  address, and read the browser console for messages about blocked scripts.
- **Observation.** The web part adds `?pnp=` and a number to the
  script's address. Read `document.currentScript.src` while the file first runs,
  because it is `null` later, inside a callback. `new URL('.', address).href` gives
  the script's folder without the added part. Load style sheets and libraries from
  that folder, so the app works on any site with no site name in the code.
- **Observation.** The web part can run the script file more than once
  for the same element. Mark the app's element when the app starts, such as with
  `data-app-started="true"`, and do nothing when the mark is already there.
- **Observation.** While the web part loads a script, it hides the
  page's module loader, `define.amd`, and it shows the loader again as soon as the
  script has run. A library in UMD form checks for that loader first. When the app
  loads such a library later, the library registers with the loader and never sets
  its own global name. An app can replace `define.amd` with a getter that returns
  `undefined` until its libraries have loaded, and then put the old value back. A
  library built as a plain script that only sets a global name does not need this.
- **Observation (2026-12, one test site).** An entry point in the web
  part can add a `link` element for a style sheet and `script` elements for more
  files in Site Assets, and they load, also with `?csp=enforce`, with no blocked
  script in the browser console. A file built as a plain script, such as a
  library, sets its names on the page, and the page's module loader does not stop
  it.
- **Observation (2026-12, one test site).** An app that marks its
  element when it starts, as above, starts once after the page is edited and
  saved.
- **Observation.** When the console says the browser refused a
  script because its type is `text/html`, SharePoint sent a sign-in page or an
  "access denied" page in place of the file. Check the person's permission on the
  file before you look for a mistake in the script.
- **Constraint (browser).** Every app on the same SharePoint host shares one
  `localStorage`, one `sessionStorage`, one set of IndexedDB databases, and one set
  of cookies. Start each name with the app's own name, such as `example-app:`, and
  never keep a secret there.

### Site address and the signed-in person

- **Observation (2026-11 and 2026-12, two apps).** A modern page
  with the web part can have no `window._spPageContextInfo`. An app that reads the
  sign-in name from it saves records with an empty name, and then treats the
  person's own files as someone else's. A stand-in for SharePoint that supplies the
  object hides this from the tests.
- **Observation.** Some apps read `_spPageContextInfo.webAbsoluteUrl` when it is
  there, and otherwise cut the page address after `/sites/<name>`. That gives the
  wrong site on a subsite.
- **Default.** Treat every value from `_spPageContextInfo` as optional. Make a first
  guess of the site address, then ask SharePoint to confirm it:

  1. Use `_spPageContextInfo.webAbsoluteUrl` when the object exists.
  2. Otherwise use the page address up to the folder the page is in, such as
     `/SitePages/`.
  3. Otherwise use the script's own address up to `/SiteAssets/`.
  4. Send `POST <guess>/_api/contextinfo`. Use `WebFullUrl` from the answer as the
     site address and `SiteFullUrl` as the address of the site collection.
  5. Stop with a message when SharePoint does not confirm the guess, or when the
     address it gives is on another host.

- **Constraint (Microsoft Learn).** `contextinfo` accepts POST only. It answers with
  the address of the nearest site, the address of its site collection, and a request
  digest.
- **Observation (2026-12, one test site).** `contextinfo` sent from
  the address of a library, such as `<site>/SiteAssets`, answers with the site the
  library is in, as Microsoft Learn says.
- **Not tested.** The same from a library of a subsite.
- **Default.** Ask SharePoint who is signed in, once for each page load, with
  `GET <site>/_api/web/currentuser?$select=Id,Title,LoginName,Email,IsSiteAdmin`.
  Do not read the person from the page.
- **Default.** Never save an empty identity as if it were one. When a value the app
  needs is missing, stop and say which value.
- **Default.** The address of any other site comes from a setting or from a person
  who typed it, never from code. Confirm it the same way: send `contextinfo` there,
  and use the `WebFullUrl` it answers.
- **Constraint.** A person's ID belongs to one site collection. Across site
  collections, match people by sign-in name. See
  [People and permissions](references/people-and-permissions.md).

[Requests in code](references/requests.md) has a function that finds the site
address this way.

### Requests

Send every request through one function. That function is the only place that
knows about headers, the request digest, waiting, and errors.

- **Default.** Send requests to the page's own host only. Before sending, check that
  the address starts with `https://`, is on the page's host, and continues with the
  site address and `/_api/`. Refuse an address with a space or a line break in it,
  because every value in an address must be encoded.
- **Default.** Use `credentials: 'same-origin'`. Another site collection on the same
  host is the same origin, so those requests get the person's cookies too.
  Some apps send `include` and check the address first. With `same-origin`, the
  browser sends no cookies to another host, even when the address check misses a
  wrong address.
- **Constraint (browser). Observation (2026-11).** Another host
  of the same tenant, such as a person's OneDrive, is another origin. The browser
  blocks the request, whatever the credentials setting.
  [Files and folders](references/files-and-folders.md) has the routes that work.
- **Default.** Ask for `Accept: application/json;odata=nometadata`. The answer is
  smaller and has a different shape from `odata=verbose`. Read the shape in one
  place. A reader written for the other shape finds nothing and reports no error.

  | What you read | `odata=verbose` | `odata=nometadata` |
  |---|---|---|
  | A collection | `data.d.results` | `data.value` |
  | One object | `data.d` | `data` |
  | The link to the next page | `data.d.__next` | `data['odata.nextLink']` |
  | A column with several values | `{ results: [1, 2] }` | `[1, 2]` |
  | The request digest | `data.d.GetContextWebInformation.FormDigestValue` | `data.FormDigestValue` |
  | An error message | `data.error.message.value` | `data['odata.error'].message.value` |
  | The version of a row | `data.d.__metadata.etag` | Not in the body. With `odata=minimalmetadata`, each row has `odata.etag`, which is not the same text as the `ETag` header. See [Saving rows](#saving-rows). |

  Addresses that start with `/_api/v2.1/`, such as the term store, answer in a third
  shape: `value` for a collection, `@odata.nextLink` for the next page, and
  `error.message` as text.
- **Constraint (Microsoft Learn).** Every POST needs a request digest in the
  `X-RequestDigest` header. That includes a POST that only reads, such as a CAML
  query or a search for people. Get the digest from `POST <site>/_api/contextinfo`.
- **Default.** Keep one digest for each site, until 60
  seconds before the `FormDigestTimeoutSeconds` in the answer, or 1,800 seconds when
  the answer has none. When SharePoint answers HTTP 403 with "security validation"
  in the text, get a new digest and send the request once more.
- **Default (Microsoft Learn documents the header).** Send a MERGE or a DELETE as a
  POST with the `X-HTTP-Method` header. MERGE changes only the columns in the body.
  A DELETE can remove a row for good. To move a row to the recycle bin, see
  [Saving rows](#saving-rows).
- **Constraint (Microsoft Learn).** HTTP 429 and HTTP 503 mean SharePoint is too
  busy. Both come with a `Retry-After` header that says how many seconds to wait. A
  request sent again too early counts against the limit.
- **Default.** Wait for the time in `Retry-After`, at
  least 2 seconds, or 10 seconds when the header is missing. Send the request again
  up to 5 times, then report the problem. After one busy answer, do not send other
  requests at the same time.
- **Default.** Do not send a POST again after a network error or a time limit
  without checking whether the first one arrived. SharePoint may have saved it.
- **Not tested.** What SharePoint answers after the sign-in ended while the page
  was open: HTTP 401, HTTP 403, a sign-in page with HTTP 200, or a redirect to
  another host, which the browser reports as a network error. The shared library
  treats HTTP 401 and a page in place of data as "sign in again, then reload the
  page", and it does not send the request again. Record here what a real site
  answers.
- **Default.** Read the answer as text, then turn it
  into JSON. An error page is HTML, not JSON, and `answer.json()` on it throws an
  error that hides the status.
- **Default.** SharePoint's own error text often names an account.
  Before a message reaches a person or the console, replace every word that has `|`
  or `@` in it with "the account". Tell the person what happened and what to do
  next.
- **Default.** Fail on a shape you did not expect. Code such as
  `row.Link ? row.Link.Url : ''` turns "wrong kind of column" into "empty column",
  and the next developer looks in SharePoint for missing data that is there. Throw
  an error that names the property, or log the mismatch once.

[Requests in code](references/requests.md) has one request function that follows
these rules, with one exception: after a busy answer it does not hold back the
app's other requests. Copy it into a project that has no shared library.

### Reading lists

- **Default.** Find a list by its address, not by its title. A site owner can change
  the title on any day, and the address stays the same:

  ```js
  // sitePath is the site's path from the host name on, such as /sites/example-site.
  var url = site + '/_api/web/GetList(@a)/items' +
      '?@a=' + quoted(sitePath + '/Lists/Members') +
      '&$select=Id,Title,LastName,ManagerId' +
      '&$top=5000';
  ```

  `quoted` is the function under [Values in an address](#values-in-an-address), and
  `pathOf(site)` in [Requests in code](references/requests.md) gives `sitePath`.
  Microsoft Learn shows `GetList` with a value passed this way.
- **Constraint (Microsoft Learn).** A read of `/items` returns the first 100 rows
  unless the address says otherwise. Always send `$top`. The authors' own apps ask
  for up to 5,000 rows in one page.
- **Constraint (Microsoft Learn).** `$skip` does not work for list rows. To read the
  next page, request the link that came with the last page, until an answer has no
  link.
- **Default.** Follow a link to the next page only when it is on the
  same site's `/_api/`. Stop and report it otherwise.
- **Default.** Always send `$select` with the columns you need.
- **Constraint (Microsoft Learn).** In a list with more than 5,000 rows, a filter or
  a sort on a column that has no index fails. Filter on a column with an index, or
  read every page and filter in the browser. Add the index while the list is small:
  SharePoint does not add or remove an index once a list has more than 20,000 rows.
- **Default.** A column's definition says whether it has an index, in
  its `Indexed` property. Read it before you decide which way to filter.
- **Observation (2026-12, one test site).** `eq` in `$filter` ignores
  letter case: `Title eq 'example row'` finds a row titled "Example Row". A
  comparison in the browser does not, unless the code makes both sides lowercase
  first.
- **Observation (2026-12, one test site).** `$filter` accepts a date
  and time with milliseconds, such as `Created ge datetime'2026-12-11T15:30:00.000Z'`,
  a Yes/No column compared with `0`, such as `Attachments eq 0`, and `null`, such
  as `Title ne null`.
- **Not tested.** Whether `ne` with a value finds the rows where the column is
  empty.
- **Constraint (Microsoft Learn).** One query can join at most 12 lookup, person, or
  similar columns. Ask for fewer of them in one request.
- **Default.** Read a lookup or person column as `<Name>Id`, such as `ManagerId`.
  It is a number, or a list of numbers for a column with several values, and it
  needs no `$expand`. Look up the names in data you already have.
- **Default.** When you do need a column of the other row, name it
  in both places: `$select=Manager/Title&$expand=Manager`.
- **Observation (2026-08).** For a column that holds several
  people, `$expand` answered HTTP 200 with a link in place of the people. Read
  `<Name>Id` for those columns.
- **Observation.** A column with several lines of text cannot be
  used in `$filter`. Read the rows and filter in the browser.
- **Observation.** A Hyperlink column answers with an object,
  `{ Url, Description }`. A text column that holds a link answers with text. Read
  both through one function, and check the kind of each column when you add it:

  ```js
  // Returns the address in a Hyperlink column or in a text column, or null.
  function linkOf(value) {
      if (value === null || value === undefined || value === '') { return null; }
      if (typeof value === 'string') { return value; }
      if (typeof value.Url === 'string') { return value.Url || null; }
      throw new Error('A link column has a shape this code does not know.');
  }
  ```

### Values in an address

A value that a person typed, or that came from a list, must not be able to change
the meaning of an address.

- **Constraint (OData).** Inside `'...'`, write each apostrophe twice. `O'Brien`
  becomes `'O''Brien'`.
- **Default.** Then encode the whole quoted value once with
  `encodeURIComponent`, so that `&`, `#`, `+`, and `%` in it stay part of the value.
  `encodeURIComponent` does not change apostrophes.

  ```js
  // Returns value as quoted text for an address, such as 'O''Brien%20%26%20Sons'.
  function quoted(value) {
      var text = String(value === null || value === undefined ? '' : value);
      return encodeURIComponent("'" + text.replace(/'/g, "''") + "'");
  }

  var filter = '&$filter=LastName%20eq%20' + quoted(lastName);
  ```

- **Default.** Encode once. A value that is encoded twice reaches SharePoint with
  `%25` in it and matches nothing. Do not pass an address you built this way through
  another function that encodes it again.
- **Default (Microsoft Learn shows the form).** Put a value that belongs inside
  `(...)` in the path into a parameter that starts with `@`, as `GetList(@a)` does
  above. The path then holds no text from a person.
- **Default.** A number in a path, such as the ID in `items(5)`, is checked first:
  it must be a whole number above 0. Anything else stops with an error.
- **Observation (2026-12, one test site).** A `$filter` value that
  `quoted` encodes once finds text that has `'`, `&`, `#`, `%`, and `+` in it.

### Saving rows

- **Constraint (Microsoft Learn).** A save that sends no `If-Match` header, or sends
  `If-Match: *`, replaces whatever is in the row. To keep another person's change,
  send the version of the row you read. SharePoint answers HTTP 412 when the row has
  changed since then.
- **Default.** Send the row's version whenever a person edits a row that the app
  read first. On HTTP 412, read the row again, show the person what changed, and let
  them decide. Never answer a 412 by sending `*`. Send `*` only when replacing the
  row is the purpose, and say why in a comment.
- **Constraint (Microsoft Learn).** The version is the ETag. A read of one row gives
  it in the `ETag` header of the answer, and a verbose answer also has it in the
  row's metadata.

  ```js
  // These lines belong inside an async function. rowId is a whole number.
  // findList gives the list's path by its ID, and the type name of its rows.
  var list = await findList(site, sitePath + '/Lists/Members');
  var rowPath = list.path + '/items(' + rowId + ')';

  // Reading one row: send gives the row's version from the ETag header. Keep it as
  // text and send it back as it came. Never build one.
  var read = await send(site, rowPath + '?$select=Id,Title,Status');
  var row = read.data;
  var version = read.version;

  // Saving: send the version back. HTTP 412 means someone else saved first.
  try {
      await request(site, rowPath, {
          method: 'MERGE',
          version: version,
          body: { __metadata: { type: list.rowType }, Status: 'Done' }
      });
  } catch (error) {
      if (error.status !== 412) { throw error; }
      // Read the row again, show the person what changed, and let them decide.
  }
  ```

  `findList`, `send`, and `request` are in
  [Requests in code](references/requests.md).
- **Observation (2026-12, one test site).** A row's version is an ID and a
  number between double quotes, such as `"<ID>,3"`, and not a plain number such as
  `"3"`. The `owshiddenversion` column is not the same text. Keep the version as
  text, send it back as it came, and never build one.
- **Observation (2026-12, one test site).** The answer to a new row
  (HTTP 201) and to a MERGE (HTTP 204) has the row's new version in its `ETag`
  header, and `send` returns it. When an answer has none, read the row again
  before the next save.
- **Observation (2026-12, one test site).** A read of rows with
  `Accept: application/json;odata=minimalmetadata` has `odata.etag` on every row,
  but it is not the same text as the `ETag` header of a read of that row. To save
  a row, send the version from a read of that row.
- **Not tested.** Whether a save accepts `odata.etag` in `If-Match`.
- **Constraint (Microsoft Learn).** The documented body for a new row or a change
  names the row's type: `__metadata: { type: ... }`, sent with
  `Content-Type: application/json;odata=verbose`. Read the type from the list, with
  `$select=ListItemEntityTypeFullName`. Do not build it from the title.
- **Observation (2026-12, one test site).** SharePoint also saves a
  new row or a MERGE with no `__metadata`, sent with
  `Content-Type: application/json;odata=nometadata`. The shared library sends this
  form. Several options of a choice column are then a plain list, such as
  `["Email", "Phone"]`.
- **Constraint (Microsoft Learn). Observation (2026-12, one test site).** A delete
  through REST or the client object model removes a row for good, and nothing
  of it is in the site's recycle bin. A recycle puts the row in the recycle bin.
  A POST with `X-HTTP-Method: DELETE` removes a row this way. Two other pages of
  Microsoft Learn say a DELETE moves a row to the recycle bin.
- **Observation (2026-12, one test site).**
  `POST <list path>/items(<id>)/recycle()` moves a row to the recycle bin, and the
  answer has the ID of the row in the recycle bin, as `ListItem.Recycle`
  documents. It ignores `If-Match`: it moved a row that another save had changed.
- **Default.** To move a row to the recycle bin, where a site owner can restore
  it, read the row's version first. When it differs from the version the person
  started from, refuse, say that someone else changed the row, and move nothing.
  Otherwise send `recycle()`. A save in the moment between the read and the move
  is not caught, and the row can still be restored. Send a DELETE only when a row
  must be gone for good.
- **Default.** Save a lookup or person column through `<Name>Id`.
  In a verbose body, several values are `{ results: [15, 902] }`.
- **Default.** SharePoint saves one row at a time, so a save of several rows can
  stop partway. Say which rows were saved, and make the save safe to run again.

### Lists and columns

Every list and every column has two names.

| Name | Example | Who uses it | Can it change |
|---|---|---|---|
| Internal name | `FollowUpNote` for a column, `/Lists/MemberEvents` for a list | Scripts, `$select` and `$filter`, reports, and Power Automate flows | No. SharePoint sets it when the list or column is created. |
| Display name | Follow Up Note, Member Events | People, on SharePoint's own screens | Yes, on any day |

- **Observation.** SharePoint builds the internal
  name from the first name a list or column gets. It writes a space or a symbol
  as a code, so "Follow Up Note" becomes `Follow_x0020_Up_x0020_Note`. It can also
  cut a long name short. Renaming later changes only the display name.
- **Default.** Create every list and column under its internal name first, then
  give it its display name in a second step. An internal name has letters and
  digits only, and starts with a letter, such as `FollowUpNote`. Keep it to 32
  characters or fewer.
- **Default.** The reason is everything that reads the list later. A report, a
  Power Automate flow, and a script all use a column's internal name. With this
  rule none of them has to use `Follow_x0020_Up_x0020_Note`, and a site owner can
  change a display name without breaking any of them.
- **Default.** Use the internal name in code, reports, and flows. Use the display
  name only in text that a person reads.
- **Default.** Create things in this order: the lists, then the
  columns that are not lookups or calculated, then the lookup columns, then the
  calculated columns. A lookup needs the ID of the list it points to, and a
  formula needs the columns it names.
- **Default.** Before the first request, check that the person has
  the `ManageLists` permission: on the site to create a list, and on the list to
  add a column. See [People and permissions](references/people-and-permissions.md).
- **Default.** After each step, compare what SharePoint answered with what you
  asked for: the address of a new list, and the `InternalName` of a new column.
  Stop when they differ. SharePoint reports no error for a wrong name.
- **Default.** For a column, the two steps are:
  create it with `createfieldasxml`, with `Name`, `StaticName`, and `DisplayName`
  all set to the internal name, then change only its `Title` to the display name.
  Send `Options` 8 in the first step, which asks SharePoint to keep the internal
  name in the definition.
- **Default.** A column that someone adds by hand in SharePoint follows the same
  rule: type `FavoriteColor` first, save, and then rename it to "Favorite Color".

[Lists and columns](references/lists-and-columns.md) has the functions that create
a list and a column this way, and what SharePoint answered when they ran on real
sites.

### The look of a page or an app

The skill has three optional sets of UI patterns. UI means user interface: the
part of an app that a person sees and uses. Pick one by what you build. Ask the
person you work for when it is not clear.

| What you build | Patterns | The look |
|---|---|---|
| A page that people open now and then on an internal site, such as its home page or an overview | [Internal site](references/internal-site-patterns.md) | A dark blue band at the top, then tiles |
| A tool that the organization's own people work in every day, with lists, records, and forms | [Internal app](references/internal-app-patterns.md) | No dark band. Two themes, Calm and Layered, and eight color palettes. |
| A public website | [External site](references/external-site-patterns.md) | The look of the center's public website |

- **Default.** For an internal app, ask which theme and which color palette to use.
  Without an answer, use Calm with the Navy palette.
- **Default.** Keep one set of patterns in one app. The accessibility rules apply to
  all three.
- **Default.** An app that people work in for hours can fill the whole browser
  window. Read [Full-screen apps](references/full-screen-apps.md) first, because the
  app then covers SharePoint's own buttons.

### More topics

Read the reference file before you work in one of these areas. Each row has the
rule that matters most there, and the functions the page has.

| Area | Reference | The rule that matters most | Functions |
|---|---|---|---|
| The request function and the site address, as code | [Requests in code](references/requests.md) | One function sends every request. | `findSite`, `pathOf`, `getMe`, `request`, `send`, `readAll`, `findList`, `quoted`, `idOf` |
| Creating lists and columns | [Lists and columns](references/lists-and-columns.md) | Internal name first, display name second, and check the name SharePoint answered. | `createList`, `createTextColumn` |
| People, access, and permission levels | [People and permissions](references/people-and-permissions.md) | Decide access and ownership by the person's ID on the site, never by a name. | `signInNameOf`, `readPeople`, `ensurePerson`, `searchPeople`, `hasPermission` |
| Queries that `$filter` cannot do | [CAML queries](references/caml-queries.md) | A CAML query never pages for you. Page by ID. | `camlQuery`, `camlJoin`, `xmlText` |
| Files, folders, libraries, and OneDrive | [Files and folders](references/files-and-folders.md) | Never replace a file by default, and send no JSON content type with a file. | `downloadFile`, `uploadFile`, `badNameCharacter`, `looksLikeZip`, `shareId` |
| Term sets and term values on a row | [Term store](references/term-store.md) | Read through `/_api/v2.1/`. A change may need CSOM instead. | None |
| The look of a page on an internal site (optional) | [U-M Automators Anonymous UI patterns](references/internal-site-patterns.md) | Draw inside one element, and start every CSS rule with its ID. | `addStyles`, `el`, `button`, `httpsAddress`, `newTabLink`, `toggle`, `countText`, `topOfPage`, `tabStops`, `openDialog`, `failedBox` |
| The look of an internal app (optional) | [Internal app patterns](references/internal-app-patterns.md) | Name every color once, and measure each pair of colors in every palette. | `rowOf`, `paletteCss`, `appCss`, `lookOf`, `startLook`, `readChoice`, `keepChoice`, `lookSettings`, `icon`, `screenHeader`, `menuTiles`, `skipButton` |
| An app that fills the browser window | [Full-screen apps](references/full-screen-apps.md) | Give everyone a way out, and never cover a page that is open for editing. | `startView`, `coverWindow`, `hideToolbar`, `findEditButton`, `pageIsBeingEdited` |
| The look of a public website (optional) | [Depression Center external website UI patterns](references/external-site-patterns.md) | Keep the university's colors at a contrast that passes WCAG 2.2 AA. | `linkAddress`, `makeElement`, `buildCard`, `countText`, `connectSearch`, `connectPanel`, `startDirectory` |

A stand-in for SharePoint that is written from these rules cannot show that a
rule is wrong. Only a real site can. In this repository, the shared library
`spdev.js` has the functions for the site address, requests, the signed-in person,
permissions, and lists and columns, with its own checks and stand-in in `src/spdev/tests/`. Its
scripts `try-on-a-site.js`, for requests and rows, and `try-lists-on-a-site.js`, for
lists and columns, check these statements on a test site. They print statuses,
counts, and yes or no answers only.

### Microsoft Graph from a page

- **Constraint.** A script in a web part has no supported way to ask for a Microsoft
  Graph token. Everything below can stop working after a SharePoint update. Microsoft
  Learn says that the second address below is for internal use.
- **Observation (2026-12, one site, a script in the browser console).** These two
  calls, in this order, give a token that can read a group
  calendar:

  1. `window.moduleLoaderPromise` gives an object. Its
     `context.aadTokenProviderFactory.getTokenProvider()` gives a provider, and
     `provider.getToken('https://graph.microsoft.com')` gives the token.
  2. `POST <site>/_api/SP.OAuth.Token/Acquire` with the body
     `{ resource: 'https://graph.microsoft.com' }` and a request digest. The token
     is `access_token` in the answer.

- **Constraint (Microsoft Learn).** Asking for a token can open a sign-in page in
  place of the page. Microsoft also confirms, in the issue list of the SharePoint
  Framework, that asking reloads the page while a request for a permission waits for
  an administrator. Ask only when a person needs the answer. A script that asks while
  the page opens must notice that the last visit ended that way, and stop asking.
  Otherwise the page can reload again and again. Write a mark to `sessionStorage` before
  you ask for the token, and remove it when the token or a failure comes back. When the
  browser refuses to save the mark, do not ask.
- **Default.** Give the page's own way a time limit, such as 20 seconds. People report
  that it can wait forever.
- **Default.** Treat Microsoft Graph as optional. Put it behind one function that
  answers "not available" when no token comes back, and keep the app working
  without it.
- **Default.** The token's permissions are whatever the tenant's administrators
  approved for SharePoint pages. They can be much wider than the app needs. Use only
  what the app needs, and read only.
- **Constraint (Microsoft Learn).** A page may look inside a token only to find out why
  something does not work, and the form of a token can change. Show the permissions to
  an administrator. Never decide from them what the app does. Send the read, and look
  at the status of the answer.
- **Constraint (Microsoft Learn).** A person must be a member of a Microsoft 365 group
  to read its calendar, also when the token has `Group.Read.All`.
- **Default.** Look at the HTTP status of a failure and not at its code. Microsoft
  does not document every code, and people report that some have changed.
- **Default.** Send the token to `https://graph.microsoft.com` and nowhere else.
  Never log it, and never keep it in the browser's storage. Send the request with
  `redirect: 'error'`, so that no answer can take the token to another address.
- **Default.** The ID of the site's group is `GroupId` in `/_api/site?$select=GroupId`.
  Treat a missing value, an empty one, and an ID of only zeros as a site with no group.

### Answers that look right and are wrong

SharePoint often answers HTTP 200 with data that is empty or cut short. Check this
table before you look in the list for missing data.

| What you see | Likely cause | What to do |
|---|---|---|
| 100 rows from a longer list | No `$top` in the address | Send `$top` and follow the link to the next page |
| An empty result from a list that has rows | The code reads `data.d.results` from a `nometadata` answer, or `data.value` from a verbose one | Read the shape in one function |
| A link, or nothing, where a person should be | `$expand` was not applied | Read `<Name>Id` and look up the name |
| A CAML result that stops at `RowLimit` | CAML gives no position for the next page | Page by ID. See [CAML queries](references/caml-queries.md). |
| A link column that is empty on every row | `.Url` read from a text column, or text read from a Hyperlink column | Read both through one function |
| A filter that matches nothing for a name with an apostrophe or `&` | The value was not doubled, not encoded, or encoded twice | Use `quoted` |
| A save that works, and another person's change is gone | `If-Match: *` | Send the row's version |
| HTTP 403 on a save after the page was open for a long time | The request digest ran out | Get a new digest once, then send again |
| A column named something like `Follow_x0020_Up_x0020_Note` | The column was created under its display name | Delete the column, create it again under its internal name, then rename it. Check `InternalName`. |
| A new list whose address ends in a number, such as `/Lists/MemberEvents1` | A deleted list of that address may still be in a recycle bin | Delete the new list. Delete the earlier list of that address from the site's recycle bin and from the second-stage recycle bin, and nothing else. Then create it again. |
| The browser refuses a script because its type is `text/html` | The person cannot read the file | Check the permission on the file |
| `ensureuser` answers HTTP 200 with no `Id` | SharePoint knows no such account | Treat it as "no such person" |
| A record saved with nobody's name on it | The name was read from `_spPageContextInfo` | Ask `currentuser`, and never save an empty identity |

### Testing

- **Default.** A stand-in for SharePoint must not supply what the
  real page is not known to supply. Run every check with and without
  `_spPageContextInfo`. When a problem shows on the site and not against the
  stand-in, compare what the stand-in gives the app before you read the app's logic
  again.
- **Default.** Make the stand-in answer the way SharePoint does: `nometadata`
  shapes, 100 rows when `$top` is missing, a link to the next page, HTTP 412 for an
  old row version, HTTP 429 with `Retry-After`, HTTP 403 for a digest that ran out,
  and an HTML page for a file the person cannot read.
- **Default.** Include checks that must fail safely: an address on another host is
  not sent, and a value such as `O'Brien & <img src=x onerror=alert(1)>` is saved,
  read back, and shown as those characters.
- **Default.** Try the change on a test site with `?csp=enforce`, never first on a
  site that people use. Say which checks you could not run.
- **Default.** A script that tries something in the browser
  console logs the status, the content type, and counts. It never logs what a row
  or a file holds.

### Privacy and security

- **Default.** Show every value from SharePoint, a file, or a person as text, never
  as markup.
- **Default.** The script acts with the whole access of the person who is signed in,
  on every site of the host. Send only the requests the app needs.
- **Default.** Keep names, sign-in names, email addresses, and the text of rows out
  of the console, out of error messages, and out of the page's own address, which
  the browser keeps in its history. The address of a request is not kept there, so
  a filter may hold a value that a person typed.
- **Default.** The address of a person's OneDrive holds their
  sign-in name. Keep such an address in a setting on the site, not in code.
- **Default.** Hiding a button is not security. SharePoint's permissions decide what
  a person can read and change, so expect SharePoint to refuse a request and say so
  clearly when it does.
- **Default.** Never put a tenant name, a site name, or a person's name in code, in
  a test, or in this skill.

### Checklist

Check each line before you call SharePoint code done.

1. Every request goes through the one request function, or through the shared
   library.
2. No address has a tenant or site name in it. The site address comes from the page
   and is confirmed by SharePoint.
3. The code works when `_spPageContextInfo` does not exist.
4. Every value in an address is doubled, quoted, and encoded once.
5. Every read of rows has `$select` and `$top`, and follows the link to the next
   page.
6. Every filter on a large list uses a column with an index.
7. Every change of a row sends the row's version, or a comment says why it sends
   `*`.
8. Every new list and column is created under its internal name, then given its
   display name. The address of each new list and the `InternalName` of each new
   column are compared with the name that was asked for.
9. People are matched by ID inside one site collection, and by sign-in name across
   site collections. No code builds an email address from a name.
10. A busy answer is waited for, and a failure tells the person what happened and
    what to do next, with no account named.
11. Values are shown as text, and nothing personal goes to the console.
12. The checks ran against a stand-in that supplies only what the real page
    supplies, and the change was tried on a test site with `?csp=enforce`.

### Authors and sources

- **Gabriel Mongefranco** wrote this skill, with the rules that come from the
  Depression Center's own apps.
- **Jeremy Gluskin** wrote the SharePoint REST patterns that much of this skill
  draws on, from their apps for the Modern Script Editor web part.
- **Shelley Boa** contributed to those patterns and to the interface patterns of
  the same apps.

Keep all three names when you copy or change this skill. The README of each project
that uses it credits them as well.

### Additional resources

- [Project instructions](../../AGENTS.md)
- [Project preferences](../project-preferences/SKILL.md)
- [Skills index](../../SKILLS.md)
- [The shared SharePoint library](../../docs/sharepoint-library.md)
- [Support for Content Security Policy (CSP) in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
- [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)
- [Get to know the SharePoint REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Complete basic operations using SharePoint REST endpoints](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/complete-basic-operations-using-sharepoint-rest-endpoints)
- [Navigate the SharePoint data structure represented in the REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/navigate-the-sharepoint-data-structure-represented-in-the-rest-service)
- [Determine SharePoint REST service endpoint URIs](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/determine-sharepoint-rest-service-endpoint-uris)
- [Working with lists and list items with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest)
- [SharePoint data deletion, with a delete and a recycle through the API](https://learn.microsoft.com/sharepoint/sharepoint-data-deletion)
- [ListItem.Recycle, which moves a row to the recycle bin](https://learn.microsoft.com/dotnet/api/microsoft.sharepoint.client.listitem.recycle?view=sharepoint-csom)
- [Use OData query operations in SharePoint REST requests](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/use-odata-query-operations-in-sharepoint-rest-requests)
- [Avoid getting throttled or blocked in SharePoint Online](https://learn.microsoft.com/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online)
- [The list view threshold of 5,000 rows](https://learn.microsoft.com/troubleshoot/sharepoint/lists-and-libraries/items-exceeds-list-view-threshold)
- [Software boundaries and limits, with the limit of 12 lookups in one query](https://learn.microsoft.com/sharepoint/install/software-boundaries-limits-2019#limits-and-boundaries)
- [AddFieldOptions, the numbers for `Options`](https://learn.microsoft.com/dotnet/api/microsoft.sharepoint.client.addfieldoptions?view=sharepoint-csom)
- [Delete items from the site collection recycle bin](https://support.microsoft.com/en-us/sharepoint/admin/delete-items-from-the-site-collection-recycle-bin)
