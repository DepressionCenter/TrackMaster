<!--
This file is part of TrackMaster
docs/sharepoint-library.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: The plan for spdev.js, a shared JavaScript library for apps that call SharePoint Online from a page as the signed-in person.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Shared SharePoint library (spdev.js)

[Back to project README](../README.md)

This page describes `spdev.js`, Automators Anonymous' SharePoint Dev
Library. It is one JavaScript file with the functions that an app on a SharePoint
page needs to call SharePoint as the person who is signed in: finding the site,
sending requests, reading people and permissions, creating lists and columns,
and working with files. The TrackMaster app is the first app that uses it, and
the app's phases build it. The page is written for the developer who builds the
library and for developers of other apps who may use it. Its first six parts
are built. The site address, requests, the signed-in person, and permissions came
at checkpoint 1.2 of the [implementation plan](implementation-plan.md), and the
administrator first ran them on the test site on 2026-12-12. Lists and columns came
at checkpoint 2.1, and the administrator ran them there on 2026-12-16. Microsoft
Graph came at checkpoint 2.2, and the administrator ran it there on 2026-12-17. See
[things to try on the test site](#things-to-try-on-the-test-site).

### Status

| Item | State |
|---|---|
| The library | Its first four parts are built, at checkpoint 1.2: the site address, requests, the signed-in person, and permissions (decision 150 of the [app plan](app-plan.md#decisions-confirmed-on-2026-12-11)). Their checks pass against the stand-in for SharePoint. On 2026-12-12 the administrator opened the app on the test site, and the library found the site, the signed-in person, and their picture, with and without `?csp=enforce`. The administrator ran the console script on 2026-12-12 and again on 2026-12-14, and most rules held. Four did not: a delete removes a row for good, `recycle()` ignores the row version, a row version is not a plain number, and on a site that does not allow custom scripts Full Control lacks one permission. The library and the app changed to match (decisions 174 and 175 of the app plan). The fifth part, lists and columns, is built at checkpoint 2.1. Its checks pass against the stand-in. On 2026-12-16 the administrator ran its console script on the test site, and every step worked. The sixth part, Microsoft Graph, and reading one person's profile are built at checkpoint 2.2, and their checks pass against the stand-in. See [things to try on the test site](#things-to-try-on-the-test-site). The other parts are planned. |
| Where its code is | In this repository, in `src/spdev/`. It can move once the administrator creates a project for it (decision 147). |
| Its version | Set by hand in one place, `src/spdev/version.txt`. It starts at 0.1.0, and only the administrator changes it (decision 149). |
| Its rules | The [SharePoint development skill](../skills/sharepoint-development/SKILL.md), which was added with this page |
| When it is built | In the phases of the [implementation plan](implementation-plan.md), each part with the first screen that needs it |
| Its choices | The administrator confirmed the first six on 2026-12-11 (decision 147). See [confirmed choices](#confirmed-choices). The administrator answered the choices of checkpoint 1.2 on 2026-12-14 (decisions 173 to 177). See [choices of checkpoint 1.2](#choices-of-checkpoint-12). No choice on this page waits for an answer. |

### Authors

| Author | Contribution |
|---|---|
| Gabriel Mongefranco | The design of the library, and the code it starts from in Sitenalyzer, DataLaVista, and TrackMaster |
| Jeremy Gluskin | The SharePoint REST patterns that many of its rules come from, written from their apps for the Modern Script Editor web part |
| Shelley Boa | Contributions to those patterns and to the interface patterns of the same apps |

The header of every source file of the library names all three authors, and so
does the library's own README. The [project README](../README.md) credits Jeremy
Gluskin and Shelley Boa as contributors.

### Reasons for a shared library

Four sets of code already call SharePoint from a page: Sitenalyzer, DataLaVista,
TrackMaster's script that creates lists, and the apps of Jeremy Gluskin and
Shelley Boa. Each one has its own function for requests, and each one
learned something the others did not:

- A read of a list returns 100 rows unless the request asks for more.
- A modern page can have no `_spPageContextInfo`, the object that many scripts read
  the site address and the person's name from.
- A request that reads the wrong shape of an answer gets an empty result and no
  error.
- A column that is created under its display name gets an internal name such as
  `Follow_x0020_Up_x0020_Note`, which every report and flow then has to use.
- A save that sends no row version replaces another person's change.

With one library, a correction is made once, and every app that uses the library
gets it. The skill has the rules and the evidence for each one. The library is
those rules as code.

### Rules for the library's code

1. **No names of places.** The code has no tenant, site, list, or app name, and
   nothing about TrackMaster. A project passes its own names in.
2. **One name on the page.** The library adds one object, `SPDev`.
3. **A plain script.** One file, loaded with a `script` tag. It needs no other
   library and no build tool to use. It does not use Preact.
4. **The same host only.** It sends requests to the host the page is on, with
   `credentials: 'same-origin'`, and to Microsoft Graph when a project asks for
   that. It refuses any other address. It only reads from Microsoft Graph.
5. **The person's own access.** It acts as the signed-in person. It stores no
   password, key, or token.
6. **No personal information in messages.** An error's message has the status
   only. SharePoint's own text, with accounts removed, is a separate detail that
   a screen can show (decision 159). The browser console gets a status, a list
   address, and counts. It never gets SharePoint's own text, a name, an account,
   or the text of a row.
7. **Nothing hidden.** A failure is an error that the app can show. The library
   does not turn an answer it does not understand into an empty result.
8. **The project's rules for browser scripts.** Plain JavaScript, no template
   literals, no `eval`, and every function documented. Each source file starts
   with the file header from [AGENTS.md](../AGENTS.md).
9. **License.** GNU GPL v3 or later, as the rest of this repository (decision 171).
   See [license](#license).

### Parts of the library

Each part is built at the checkpoint of the first screen that needs it.
Checkpoint 1.2 built the first four parts, checkpoint 2.1 the fifth, and checkpoint
2.2 the sixth. The
table has the names they have now. A later change to one of those names means changing every app that
uses it. The names of the other parts are planned names.

| Part | What it does | Names | First checkpoint |
|---|---|---|---|
| Site | Finds the address of the site the page is on. It tries the page's own object, then the page address, then the script's address, and has SharePoint confirm the result. A site can have the name of a folder that every site has, such as a subsite named `lists`, so from an address it tries the longest guess first and then each shorter one, until SharePoint confirms one. It also gives the address of the site collection, and it confirms the address of another site on the same host. | `start()`, `site()`, `findSite()` | 1.2 |
| Requests | Sends one request and gives back the answer. It checks the address, asks for the small answer shape, gets a request digest for each site, and waits and tries again when SharePoint is busy. It stops after a time limit of 90 seconds, which a caller can change (decision 160). It turns an error into a message that has the status only, and keeps SharePoint's own text, with accounts removed, as a separate detail (decision 159). It sends the row version the caller read, and replaces a row only when the caller says so. Three small functions put a value into an address safely. | `request(options)`, `send(options)`, `readAll(options)`, `quoted(value)`, `idOf(value)`, `listPath(options)` | 1.2 |
| People | Says who is signed in, gives the address of a person's picture, and reads one person's profile from the directory. Finds the same person on another site collection by sign-in name. Adds a person to a site and gives their ID there. Keeps the people it has read, and reads one more when an ID is not among them. Searches for people by the start of a name. | Built at 1.2: `people.me()`, `people.signInName()`, `people.pictureAddress()`. Built at 2.2: `people.profile()`, `people.isSignInName()`. Planned: `people.ensure()`, `people.byId()`, `people.search()` | 1.2, 2.2, 2.4, and 3.3 |
| Permissions | Reads what the signed-in person may do on a site or a list, and tests one permission by its documented number. Says whether the person is a site owner. | `permissions.read()`, `permissions.has()`, `permissions.isSiteOwner()`, `permissions.kinds` | 1.2 |
| Lists and columns | Reads the lists and columns of a site. Creates a list or a column under its internal name, then gives it its display name, and reports a problem when SharePoint gave it any other name. Changes the settings of a list or a column. Reads who can change a list, and gives the members of the site one level on it. Moves a list to the recycle bin, or only when it has no rows. | `lists.read()`, `lists.columns()`, `lists.create()`, `lists.change()`, `lists.createColumn()`, `lists.changeColumn()`, `lists.access()`, `lists.setMemberLevel()`, `lists.recycle()`, `lists.recycleEmpty()` | 2.1 |
| Microsoft Graph | Gets a token for Microsoft Graph from the page, or from SharePoint when the page gives none, and sends a read with it. It also names the permissions on the token, and gives the signed-in person's picture. Its error of the kind `not-available` says that no token came back, so the app can keep working without it. | `graph.read()`, `graph.permissions()`, `graph.picture()` | 2.2 |
| Files | Downloads and uploads a file, makes a folder, and moves a file or folder to the recycle bin. It never replaces a file unless the caller says so. | `files.download()`, `files.upload()`, `files.addFolder()`, `files.recycle()` | 2.7 |
| Term store | Reads term sets and their terms, and reads the term values on a row in each shape SharePoint uses | `termStore.sets()`, `termStore.terms()`, `termStore.valuesOf()` | 2.8 |
| Recycle bin | Reads what is in the site's recycle bin and restores it | `recycleBin.read()`, `recycleBin.restore()` | 3.7 |
| Many requests | Sends several requests with a limit on how many run at once | `requestMany()` | The first phase that needs it |

Three things are left out on purpose:

- **CAML queries.** The skill has the rules. The library gets a function for them
  when a screen needs a query that a filter cannot do.
- **Changes to the term store.** TrackMaster only reads it. Sitenalyzer has that
  code, and it moves here if Sitenalyzer starts to use the library.
- **Anything a person sees.** The library draws nothing. Screens, dialogs, and
  messages belong to each app.

### Using the library

A page loads the built file with a `script` tag, calls `SPDev.start()`, and
waits for it. Every other function then uses the site that `start` found. This
example reads rows of a made-up list and changes one of them:

```js
// These lines belong inside an async function.
var site = await SPDev.start();        // { address, path, collection, foundFrom }
var me = await SPDev.people.me();      // { id, name, loginName, signInName, email, isSiteAdmin }

// Every page of a list that is found by its address. $top is required.
var rows = await SPDev.readAll({
    path: SPDev.listPath({
        list: '/Lists/Members',
        rest: '/items',
        query: '$select=Id,Title&$top=5000&$filter=LastName%20eq%20' + SPDev.quoted("O'Brien")
    })
});

// One row with its version, then a change that sends the version back.
var rowPath = SPDev.listPath({ list: '/Lists/Members', rest: '/items(' + SPDev.idOf(rows[0].Id) + ')' });
var read = await SPDev.send({ path: rowPath });
await SPDev.send({ path: rowPath, method: 'MERGE', version: read.version, body: { Title: 'New title' } });
```

`request` gives back the data only. `send` gives back the status and the row
version with the data. A change needs the row version that was read, or
`overwrite: true` when replacing the row is the purpose. Each function has its
options and results in a comment above it in `src/spdev/parts/`.

### Errors

Every failure is an `Error` that the app can show. Its `message` says what
happened and what to do next. It has the HTTP status, and it never has
SharePoint's own text, so it names no account (decision 159).

| Property | What it holds |
|---|---|
| `name` | `SPDevError` |
| `kind` | One word that says what happened. See the next table. |
| `status` | The HTTP status, or 0 when no answer arrived |
| `code` | The service's own code for the error, when it sent one |
| `service` | The service that the failure came from: `SharePoint` or `Microsoft Graph`. When SharePoint refuses to give a token for Microsoft Graph, it is `SharePoint`. |
| `detail` | The service's own text, with every account replaced by "the account", and at most 500 characters. It can still hold a person's display name or a value from a row, because the library can only recognize an account. A screen can show it to the signed-in person. Never store it, and never write it to the browser console. |

| `kind` | When |
|---|---|
| `not-sent` | The library refused to send the request, such as for an address on another host or a change with no row version |
| `no-answer` | The request did not reach the service |
| `time-limit` | No answer came within the time limit, which is 90 seconds unless the caller gave another (decision 160) |
| `busy` | The service still said it was busy after five more tries, or asked for a wait of more than 10 minutes |
| `signed-out` | HTTP 401 |
| `refused` | HTTP 403 |
| `not-found` | HTTP 404 |
| `changed` | HTTP 412. Someone else saved the row first, and nothing was saved. |
| `not-data` | The answer was not in the form the library reads, such as a sign-in page in place of data, or an answer with no list of rows |
| `not-available` | The page could not get a token for Microsoft Graph. An app treats this as normal and works without it. |
| `wrong-name` | SharePoint created a list at another address, or a column with another internal name, than the one asked for. The message says what to delete. |
| `failed` | Any other status |

The library sends a request again in two cases only. After a busy answer it
waits as long as the service asked, and every other request to that service waits
too. After a request digest ran out it gets a new one, once. It sends nothing
again after a time limit, a network failure, or an answer that says the
sign-in ended, because SharePoint may have saved the first request
(decision 158).

### Microsoft Graph

Microsoft Graph is Microsoft's service for what is outside SharePoint, such as
Outlook calendars. This example counts the signed-in person's meetings of one week:

```js
// These lines belong inside an async function, after SPDev.start().
try {
    var answer = await SPDev.graph.read({
        path: '/me/calendarView?startDateTime=2026-12-14T00%3A00%3A00Z&endDateTime=2026-12-21T00%3A00%3A00Z&$select=id&$top=100'
    });
    showCount(answer.value.length);
} catch (error) {
    // Nothing else of the app needs the calendar, so it works without it.
    showMessage(error.message);
}
```

- **Two ways to get a token.** The library first asks the page, the way that
  SharePoint's own web parts do, for at most 20 seconds, or for the caller's own time
  limit when that is shorter. Then it asks SharePoint.
  Microsoft documents neither way for a script in a web part, so both can stop
  working after an update.
- **Asking can reload the page.** SharePoint can open a sign-in page, or reload the
  page while a request for a permission waits for an administrator. The library
  cannot prevent that. An app that asks while it starts must notice the reload and
  stop asking. TrackMaster does this in `core.js`, which counts the waits for a token.
  Only that wait can reload the page, and the read after it cannot.
- **The token.** It is sent to `https://graph.microsoft.com` only, with no cookie. An
  answer that sends the browser to another address is an error. The library keeps
  the token in memory for one minute.
- **Permissions.** They are whatever the organization's administrators approved for
  SharePoint pages. `graph.permissions()` names them, to show to an administrator.
  Never decide from that list what an app does. Send the read, and see whether it
  works.
- **Pages.** A long answer has `@odata.nextLink` when there are more events. No
  function follows that link yet.

### Names, internal and display

The library creates every list and column in two steps, as decision 131 of the
[app plan](app-plan.md#decisions-confirmed-on-2026-12-11) says:

1. It creates the list or column under its internal name, which has letters and
   digits only, such as `FollowUpNote`.
2. It gives it the display name that people see, such as "Follow Up Note".

After step 1 it compares what SharePoint answered with what was asked: the address
of a new list, and the internal name of a new column. When they differ it stops
and says which name SharePoint gave. Reports and Power Automate flows then use
`FollowUpNote` and never `Follow_x0020_Up_x0020_Note`, and a site owner can change
a display name later without breaking any of them. The skill's page on
[lists and columns](../skills/sharepoint-development/references/lists-and-columns.md)
has the functions this part starts from.

This example creates a made-up list with one column:

```js
// These lines belong inside an async function, after SPDev.start().
var list = await SPDev.lists.create({ name: 'MemberEvents', display: 'Member Events' });
await SPDev.lists.createColumn({
    id: list.id,
    column: { type: 'Text', name: 'FollowUpNote', display: 'Follow Up Note', maxLength: 100 }
});
// The app's own settings: no attached files, and no comments.
await SPDev.lists.change({ id: list.id, changes: { attachments: false, commentsOff: true } });
```

SharePoint can create a column and then refuse its display name or its rule. The error
then has `createdColumn`, the new column with the names it has, so that the caller
knows that the column is there.

A formula names another column by its internal name in braces, such as
`{StartDate}`, and the library writes it the way SharePoint needs it. Microsoft
Learn does not document the setting that turns comments off. When SharePoint does
not know it, `lists.read` gives `commentsOff` as null, and never as false.

### Files

| File or folder | Purpose |
|---|---|
| `src/spdev/spdev.js` | The frame of the library: its file header, the `SPDev` object, and the marker lines where the build puts the version and the parts |
| `src/spdev/parts/` | The source, one file for each part in the table above |
| `src/spdev/build-files.txt` | The parts in the order the build joins them. It has one line for each part: the built file, a space, and the source file (decision 154). |
| `src/spdev/version.txt` | The library's version. It is the one place where the version is set. It starts at 0.1.0, and only the administrator changes it (decision 149). |
| `src/spdev/README.md` | A short page: what the library is, its authors, its license, and links to this page and to the skill |
| `src/spdev/tests/` | The library's automated checks, in the files named `*.test.js`, and the one stand-in for SharePoint, `sharepoint-stand-in.js`. The app's checks in `tests/` use the same stand-in (decision 153). `load-library.js` joins the parts the way the build does and runs the library on a made-up page. `try-on-a-site.js` is the script for the tries on a test site (decision 161), and `try-lists-on-a-site.js` is the one for lists and columns. |
| `dist/SiteAssets/scripts/spdev.js` | The one file the build writes, from checkpoint 1.2 (decision 150). A site owner uploads it with the app's other files. |

`build.ps1` and `build.sh` join the parts into the one file, the same way they
build the app: they put the parts inside the frame, at a marker line. They need
nothing installed. The file says its version, in a
comment on its first line and as `SPDev.version`. That version is the number in
`src/spdev/version.txt`. The build reads it and never changes it (decision 149).

### Loading the library

The app's entry point loads `spdev.js` from its own folder before the
app starts, with a `script` tag that it adds to the page. A page that enforces a
Content Security Policy allows that, because the file is on the site's own host.
The entry point puts the app's build code in the file's address, so that a
browser loads the new file after an upgrade (decision 149). When the file does
not load, the entry point shows a message that names the file
and the folder, and says that the person may not have permission to read it.

The entry point's own start-up code is not part of the library, because it has to
run before the library is there: finding the script's folder, starting only once
when the web part runs the file twice, and loading the other files.

### Checks

The library has its own automated checks, which run on the developer's computer
with the test runner that comes with Node.js. The library folder then needs no
packages (decision 151). The checks use one stand-in that answers the way
SharePoint does. It is in `src/spdev/tests/`, and the app's checks in `tests/`
use it too (decision 153).

- The stand-in supplies only what a real page is known to supply. Each check that
  depends on how the site is found runs with and without `_spPageContextInfo`.
- A request to another host, or outside the site's `/_api/`, is not sent.
- A busy answer is waited for, and a request digest that ran out is replaced once.
- A save with an old row version fails with a message, and replaces nothing.
- A read of every page with no row limit is not sent. The wrong answer shape, or
  an error page in place of data, fails with an error. None of them gives an
  empty result.
- A value such as `O'Brien & Sons` is found by a filter, saved, and read back.
- A list or column that SharePoint named differently is reported, and keeps its
  internal name as its display name.
- A list that has rows is never moved by `lists.recycleEmpty`, also when the first
  row arrived after the caller read the list.
- No message holds an account name.
- Only Microsoft Graph gets the token, and only reads are sent there. A path that
  would leave `/v1.0/` is refused before the library asks for a token.
- While Microsoft Graph is busy, requests to SharePoint do not wait.

From the top folder of the repository, run the checks with
`node --test "src/spdev/tests/*.test.js"`. On 2026-12-14 the four parts of
checkpoint 1.2 passed 946 checks against the stand-in. On 2026-12-16, with lists and
columns, the library passed 1,044. On 2026-12-17, with Microsoft Graph, it passed
1,117. GitHub runs the same
checks for each pull request that changes `src/spdev/`. The stand-in was written
from the same rules as the library, so the checks cannot show that a rule is
wrong. Where the test site showed how SharePoint answers, the stand-in answers
the same way: a delete removes a row for good, `recycle()` ignores the row
version, and an answer asked for as `odata=minimalmetadata` has a version on each
row that is not the same text as a read of the row gives. An option gives the
other answer to each. The stand-in writes a row version as an ID and a number
between double quotes, as the test site did. The app compares the number at the
end of a version, and the ID in front of it when both versions have one, so a
version with `W/` in front counts as the same version, and the version of another
row never passes as this row's.

### Things to try on the test site

The skill marked each of these "Not tested", or as a Default or an Observation
that still had to be seen on the test site. The checkpoint that first uses one
tries it on the test site. It writes the result into the skill as the rule the
try showed, and writes the date and the result in this table. The result column
says what the test site showed, or "To try" when nobody has seen it yet.

| What to try | Checkpoint | Result |
|---|---|---|
| The web part loads Preact and the app, with `?csp=enforce` at the end of the page address | 1.1, and again at 1.2 with the library (decision 150) | Worked on 2026-12-11, and again with the library on 2026-12-12. The browser console showed no blocked script. |
| A page that has no `_spPageContextInfo`: the app still finds the site and the person | 1.2 | Worked on 2026-12-12. The app's page had no `_spPageContextInfo`, and the library found the site from the page address. |
| The site address from `contextinfo` on a subsite, and the names of the two addresses in its answer | 1.2 | The names worked on 2026-12-12. A subsite is not tried, because subsites are not a common use (decision 178). |
| Saving a row with no type named in the body | 1.2 | Worked on 2026-12-12, for a new row and for a change |
| Reading the version of every row in one read of a list | 1.2 | `odata=minimalmetadata` gave a version on every row on 2026-12-12. Neither it nor the `owshiddenversion` column is the same text as the version that a read of one row gives (2026-12-14). |
| Whether the answer to a save gives the row's new version | 1.2 | Yes on 2026-12-12, for a new row and for a change. The version is an ID and a number between double quotes, and not a plain number (2026-12-14). |
| Whether `eq` in a filter ignores the case of letters | 1.2 | Yes on 2026-12-12 |
| A filter whose value is encoded once with `encodeURIComponent` | 1.2 | Worked on 2026-12-12, with `'`, `&`, `#`, `%`, and `+` in the value |
| A time limit for one request | 1.2 | Worked on 2026-12-12 |
| `contextinfo` from the address of a library, which Microsoft says answers with the nearest site | 1.2 | Worked on 2026-12-12, from the site's Site Assets library |
| The address of a person's picture, `/_layouts/15/userphoto.aspx` with the person's account | 1.2 | Worked on 2026-12-12, at size `M` |
| Whether a delete of a row puts the row in the site's recycle bin (decision 156) | 1.2 | No. On 2026-12-12 a delete removed rows for good. On 2026-12-14 `recycle()` moved a row to the recycle bin, and it ignored an old row version. The app checks the version first, then sends `recycle()` (decision 174). |
| The three checks for a site owner, each on its own | 1.2 | On 2026-12-12, for a site admin who is not in the owners group: the first check said yes, the second and third said no. On 2026-12-14 the second said no because the site does not allow custom scripts, which takes Add and Customize Pages away from everyone. The test for Full Control now allows that one to be missing (decision 175). |
| A filter with a date and time that has milliseconds, a filter on a Yes/No column written as 0, and a filter with `null` | 1.2 | SharePoint accepted all three with HTTP 200 on 2026-12-12. Each filter kept every row of the try, so none of them showed that it leaves a row out. |
| What SharePoint answers after the sign-in ended: HTTP 401, a sign-in page, or something else (decision 158) | None (decision 178) | Not tried. Signing out of Microsoft 365 also ends access to the page (decision 178). |
| Creating each kind of column in two steps, and the internal name of each | 2.1 | Worked on 2026-12-16, for all 13 kinds |
| Creating all of TrackMaster's lists and columns on a new site | 2.1 | Worked on 2026-12-16: 42 lists, 1 document library, and 504 columns, with no problem in the report. On 2026-12-08 an earlier script created 37 lists on another new site. |
| Turning comments off on one list with the list's `DisableCommenting` setting, and reading the setting back | 2.1 | Worked on 2026-12-16. The setting was off before and on afterward. |
| Adding a delete rule to a lookup column that already exists, reading it back, and taking it away | 2.1 | Worked on 2026-12-16 |
| Moving two lists to the recycle bin when a lookup with a delete rule connects them | 2.1 | Refused on 2026-12-16, for both lists, with HTTP 500. Taking the rule away first worked on 2026-12-17. |
| Adding a row with several options of a choice column in the small body form | 2.1 | Worked on 2026-12-16. The read gave the same options back. |
| Giving the members of a site one level on a list, and letting each person change only their own rows | 2.1 | SharePoint kept both settings on 2026-12-16. Nobody has signed in as a member to see what they allow. |
| A token for Microsoft Graph, and what it may read | 2.2 | Worked with the library on 2026-12-17. The token had `Group.Read.All`, `Calendars.Read`, and `User.Read`, and it read the group calendar and the person's own calendar. On 2026-12-09 and 2026-12-10 a short script in the browser console had done the same on a site of the same tenant. |
| Reading the profile of another person, and what SharePoint answers for an address that does not exist | 2.2 | Worked on 2026-12-17 for one colleague. For an address that does not exist, SharePoint gave no error, and the library found no profile. |
| The signed-in person's picture from Microsoft Graph | 2.2 | Worked on 2026-12-17 |
| Adding a person to a site with the small body form | 2.4 | To try |
| Finding a person on another site collection without adding them there | 2.4 | To try |
| Uploading a large file in parts | 2.7 | To try |
| Moving a file to the recycle bin with `recycle` | 2.7 | To try |
| A file on another person's OneDrive: one that is shared with the signed-in person, the list of a folder, saving a file, and a file name with `%` or `#` in it | 2.7 | To try |
| The name of a file for the shares route, from an address with a space and from the same address with `%20` | The first phase that needs it | To try |
| Term values on a row, with one term and with several | 2.8 | To try |
| The answer to a search for people, in the small answer shape | 3.3 | To try |
| Reading the site's recycle bin, which rows a site member finds there, and restoring a row and a folder | 3.7 | To try |
| The answer to a CAML query, in the small answer shape | The first phase that needs it | To try |
| Saving a term on a row | The first phase that needs it | To try |

### Security and privacy

- The library runs with the whole access of the signed-in person on every site of
  the host. It sends only the requests its caller asks for, and only to addresses
  under a site's `/_api/`.
- Every value in an address is quoted and encoded by the library, so a value that
  a person typed cannot change what a request asks for.
- A Microsoft Graph token is sent to `https://graph.microsoft.com` and nowhere
  else. The library does not log it and does not keep it in the browser's storage.
- The library decides nothing about who may do what. SharePoint's permissions
  decide. A permission check in the library only tells a screen what to offer.
- This page and the skill make no claim about HIPAA. A project that handles
  information about people still needs its own review.

### License

The library has the GNU General Public License v3.0 or later, as the rest of
TrackMaster (decision 171). On 2026-12-11 the administrator considered the Apache
License 2.0, which would make the library easier for other projects to use, and
kept the GNU General Public License. The library starts from the center's own
code in Sitenalyzer, DataLaVista, and `create-lists.js`, and that code already
has this license.

- **Files.** Each source file of the library starts with the file header from
  [AGENTS.md](../AGENTS.md), which has the GNU General Public License notice. The
  [LICENSE](../LICENSE) file of this repository has the license text.
- **Other projects.** The license asks a project that includes the library to
  share its own code under the same license. Sitenalyzer and DataLaVista already
  have this license. Read the license before you add the library to a project
  that has another one.
- **The skill.** The
  [SharePoint development skill](../skills/sharepoint-development/SKILL.md) is
  documentation, and it has the GNU Free Documentation License.

This page is not legal advice. Ask the office that handles software licenses at
your organization when you are not sure.

### Use by other projects

Sitenalyzer and DataLaVista keep their own request code for now. Each can change
to the library later, one part at a time. A project that uses the library copies
the one built file, with its license, and keeps the three authors.

The library has no TrackMaster code in it, so that it can move to a repository of
its own, such as one for Automators Anonymous, without a change. Until then it is
changed here, with a pull request, and each change says which checks ran.

### Confirmed choices

The administrator asked for the library on 2026-12-11, and chose the name of its
file, `spdev.js`, and of its object, `SPDev`. The developer made the six choices
below while writing this page. The administrator confirmed all six on
2026-12-11. They are decision 147 of the
[app plan](app-plan.md#decisions-confirmed-on-2026-12-11). No choice on this
page is waiting for an answer.

| Confirmed choice | The other way |
|---|---|
| The source is in `src/spdev/` in this repository. It can move once the administrator creates a project for it. | A repository of its own from the start |
| The library is its own file, next to the app's file | Joined into the app's file by the build |
| Requests use `credentials: 'same-origin'` | `include`, which Sitenalyzer and the list script send today |
| A save needs the row version, or a clear request to replace the row, so that no save erases another person's change by default | Replace the row unless a version is given |
| Permissions are tested by their documented numbers | The level bits from Gluskin and Boa's code, which the skill keeps as an observation |
| The screens call `TrackMaster.core.request`, which calls the library | The screens call `SPDev.request` themselves |

### Choices of checkpoint 1.2

The developer made these choices while building checkpoint 1.2, because the
pages did not say. The administrator answered each one on 2026-12-14, after
the second try on the test site. The answers are decisions 173 to 177 of the
[app plan](app-plan.md#decisions-confirmed-on-2026-12-14), and the code
follows them.

| Choice | The other way | Answer |
|---|---|---|
| The library has a frame file, `src/spdev/spdev.js`, and the build puts the parts inside it, as it does for the app's entry point. The parts then share private functions, and the page gets one name. | The build writes the frame itself, or each part adds its private functions to the `SPDev` object | Kept (decision 173) |
| The names that were added to the planned ones: `findSite()`, `idOf()`, `listPath()`, `people.pictureAddress()`, and `permissions.kinds` | Keep only the planned names, and leave these to each app | Kept (decision 173) |
| `site()` gives an object with the site address, its path, the address of the site collection, and where the guess that SharePoint confirmed came from | `site()` gives the address as text | Kept (decision 173) |
| A request is allowed over `http` when the page is on the developer's own computer, at `localhost`, `127.0.0.1`, or `[::1]`, so that the local test page works. Every other address needs `https`. | `https` only, and a local test page that cannot send a request | Kept (decision 173) |
| The time limit of 90 seconds is for each time a request is sent. A request that waits because SharePoint is busy starts a new limit when it is sent again. | One limit for the whole request, waits included | Kept (decision 173) |
| When SharePoint asks for a wait of more than 10 minutes, the request ends with an error that says SharePoint is busy | Wait as long as SharePoint asks | Kept (decision 173) |
| While one request waits because SharePoint is busy, every other request of the page waits too | Only the request that got the busy answer waits | Kept (decision 173) |
| The third check for a site owner says "no" when SharePoint does not let the person read the owners group, because an owner can always read it | Report that as an error | Kept (decision 173) |
| A person's picture is the address of SharePoint's own picture page with the person's email address | Leave the picture out until Microsoft Graph is there, at checkpoint 2.2 | Kept, and checkpoint 2.2 also gets the picture through Microsoft Graph (decision 177) |
| In the app, `TrackMaster.data.rows` takes its conditions as a list of column, comparison, and value, and puts each value into the address itself | A screen writes the text of the filter | Kept (decision 173) |
| In the app, `TrackMaster.data.save` and `add` give no version when SharePoint's answer has none. The screen then reads the row before its next change. A second request for the version could give the version of another person's later save. | Read the version in a second request | Kept (decision 173) |
| When the picture of the signed-in person does not load, the browser writes its own line to the console of that person's browser, and the line has the picture's address, which holds their account. The app cannot stop that line, and it is accepted. | Ask for the picture another way, or show no picture | Accepted (decision 177) |
| `TrackMaster.data.recycle` moves a row to the site's recycle bin with a POST to `recycle()` of the row, with the row version. On the test site a delete removed rows for good, as Microsoft Learn's page on data deletion says a delete does, which goes against decision 92. So the app does not send one. A POST in the library sends the row version when the caller gives one. | Send a delete, as decision 156 says, and accept that a row cannot be restored | Changed. `recycle()` ignored the row version on the test site, so the app reads the row's version first and moves nothing when it differs (decision 174) |
| The console script of decision 161 also prints the two numbers of the person's permissions and the pattern of a row version, with each digit shown as 9 and each letter as a. Neither says anything about a person or a row. | Statuses and counts only, as decision 161 says | Changed. The script prints statuses, counts, and yes or no answers only (decision 176) |
| The test for Full Control in `permissions.has(mask, 'FullMask')` and in the site owner check compares the mask with Microsoft's `FullMask` exactly | Allow the one permission that a site without custom scripts takes away from everyone | Changed. The test allows Add and Customize Pages to be missing, because a site that does not allow custom scripts takes it away from everyone, site admins too (decision 175) |

### Conclusion

`spdev.js` puts what four sets of code learned about SharePoint into
one file with three authors. The administrator confirmed its first choices on
2026-12-11. TrackMaster builds it part by part. Its first six parts are built, and
each part is tried on the test site before people depend on it. Read the [SharePoint development skill](../skills/sharepoint-development/SKILL.md)
for the rules, and the [implementation plan](implementation-plan.md) for the order
of the work.

### Additional resources

- [SharePoint development skill](../skills/sharepoint-development/SKILL.md)
- [TrackMaster app plan](app-plan.md)
- [TrackMaster app implementation plan](implementation-plan.md)
- [Project preferences](../skills/project-preferences/SKILL.md)
- [Project instructions](../AGENTS.md)
- [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)
- [Support for Content Security Policy (CSP) in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
- [The provider of tokens in the SharePoint Framework](https://learn.microsoft.com/sharepoint/dev/spfx/use-aadtokenprovider)
- [Access tokens in the Microsoft identity platform](https://learn.microsoft.com/entra/identity-platform/access-tokens)
- [Get to know the SharePoint REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [TrackMaster license](../LICENSE)

[Back to project README](../README.md)
