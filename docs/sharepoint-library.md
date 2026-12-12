<!--
This file is part of TrackMaster
docs/sharepoint-library.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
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
library and for developers of other apps who may use it. The library has no code
yet. Its first parts are built at checkpoint 1.2 of the
[implementation plan](implementation-plan.md).

### Status

| Item | State |
|---|---|
| The library | Planned. No code exists. It starts at checkpoint 1.2. Checkpoint 1.1 of the app is built without it (decision 150 of the [app plan](app-plan.md#decisions-confirmed-on-2026-12-11)). |
| Where its code is | In this repository, in `src/spdev/`. It can move once the administrator creates a project for it (decision 147). |
| Its version | Set by hand in one place, `src/spdev/version.txt`. It starts at 0.1.0, and only the administrator changes it (decision 149). |
| Its rules | The [SharePoint development skill](../skills/sharepoint-development/SKILL.md), which was added with this page |
| When it is built | In the phases of the [implementation plan](implementation-plan.md), each part with the first screen that needs it |
| Its choices | The administrator confirmed all six on 2026-12-11 (decision 147). See [confirmed choices](#confirmed-choices). |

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
   that. It refuses any other address.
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
9. **License.** The Apache License 2.0 (decision 171). See [license](#license).

### Parts of the library

Each part is built at the checkpoint of the first screen that needs it. The names
are planned names. Checkpoint 1.2 sets the first ones, and a later change to a
name means changing every app that uses it.

| Part | What it does | Planned names | First checkpoint |
|---|---|---|---|
| Site | Finds the address of the site the page is on. It tries the page's own object, then the page address, then the script's address, and has SharePoint confirm the result. It also gives the address of the site collection. | `start()`, `site()` | 1.2 |
| Requests | Sends one request and gives back the answer. It checks the address, asks for the small answer shape, gets a request digest for each site, and waits and tries again when SharePoint is busy. It stops after a time limit of 90 seconds, which a caller can change (decision 160). It turns an error into a message that has the status only, and keeps SharePoint's own text, with accounts removed, as a separate detail (decision 159). It sends the row version the caller read, and replaces a row only when the caller says so. | `request(options)`, `send(options)`, `readAll(options)`, `quoted(value)` | 1.2 |
| People | Says who is signed in. Finds the same person on another site collection by sign-in name. Adds a person to a site and gives their ID there. Keeps the people it has read, and reads one more when an ID is not among them. Searches for people by the start of a name. | `people.me()`, `people.signInName()`, `people.ensure()`, `people.byId()`, `people.search()` | 1.2, 2.4, and 3.3 |
| Permissions | Reads what the signed-in person may do on a site or a list, and tests one permission by its documented number. Says whether the person is a site owner. | `permissions.read()`, `permissions.has()`, `permissions.isSiteOwner()` | 1.2 |
| Lists and columns | Reads the lists and columns of a site. Creates a list or a column under its internal name, then gives it its display name, and reports a problem when SharePoint gave it any other name. | `lists.read()`, `lists.columns()`, `lists.create()`, `lists.createColumn()` | 2.1 |
| Microsoft Graph | Tries to get a token for Microsoft Graph and sends a read request with it. It answers "not available" when no token comes back, so the app can keep working without it. | `graph.read()` | 2.2 |
| Files | Downloads and uploads a file, makes a folder, and moves a file or folder to the recycle bin. It never replaces a file unless the caller says so. | `files.download()`, `files.upload()`, `files.addFolder()`, `files.recycle()` | 2.7 |
| Term store | Reads term sets and their terms, and reads the term values on a row in each shape SharePoint uses | `termStore.sets()`, `termStore.terms()`, `termStore.valuesOf()` | 2.8 |
| Many requests | Sends several requests with a limit on how many run at once | `requestMany()` | The first phase that needs it |

Three things are left out on purpose:

- **CAML queries.** The skill has the rules. The library gets a function for them
  when a screen needs a query that a filter cannot do.
- **Changes to the term store.** TrackMaster only reads it. Sitenalyzer has that
  code, and it moves here if Sitenalyzer starts to use the library.
- **Anything a person sees.** The library draws nothing. Screens, dialogs, and
  messages belong to each app.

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

### Files

| File or folder | Purpose |
|---|---|
| `src/spdev/parts/` | The source, one file for each part in the table above |
| `src/spdev/build-files.txt` | The parts in the order the build joins them. It has one line for each part: the built file, a space, and the source file (decision 154). |
| `src/spdev/version.txt` | The library's version. It is the one place where the version is set. It starts at 0.1.0, and only the administrator changes it (decision 149). |
| `src/spdev/README.md` | A short page: what the library is, its authors, its license, and links to this page and to the skill |
| `src/spdev/LICENSE` | The text of the Apache License 2.0 (decision 171) |
| `src/spdev/NOTICE` | The copyright holder, the three authors, and which files the license applies to |
| `src/spdev/tests/` | The library's automated checks and the one stand-in for SharePoint. The app's checks in `tests/` use the same stand-in (decision 153). |
| `dist/SiteAssets/scripts/spdev.js` | The one file the build writes, from checkpoint 1.2 (decision 150). A site owner uploads it with the app's other files. |
| `dist/SiteAssets/scripts/spdev.license.txt` | A copy of the license text, which the build puts next to `spdev.js` from checkpoint 1.2 |

`build.ps1` and `build.sh` join the parts into the one file, the same way they
build the app. They need nothing installed. The file says its version, in a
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

- The stand-in supplies only what a real page is known to supply. Every check runs
  with and without `_spPageContextInfo`.
- A request to another host, or outside the site's `/_api/`, is not sent.
- A busy answer is waited for, and a request digest that ran out is replaced once.
- A save with an old row version fails with a message, and replaces nothing.
- A read with no row limit, the wrong answer shape, or an error page in place of
  data fails with an error. None of them gives an empty result.
- A value such as `O'Brien & Sons` is found by a filter, saved, and read back.
- A list or column that SharePoint named differently is reported.
- No message holds an account name.

The functions in the skill's reference pages were run against such a stand-in on
2026-12-11, with 81 checks that passed. They are the code the library starts
from. They have not run against a real site.

### Things to try on the test site

Nobody has seen these on a real site yet. The skill marks most of them "Not
tested". Some are a Default or an Observation in the skill that still has to be
seen on the test site. The checkpoint that first uses one tries it on the test
site, and then updates the skill, with the date and what was seen.

| What to try | Checkpoint |
|---|---|
| The web part loads Preact and the app, with `?csp=enforce` at the end of the page address | 1.1, and again at 1.2 with the library (decision 150) |
| A page that has no `_spPageContextInfo`: the app still finds the site and the person | 1.2 |
| The site address from `contextinfo` on a subsite, and the names of the two addresses in its answer | 1.2 |
| Saving a row with no type named in the body | 1.2 |
| Reading the version of every row in one read of a list | 1.2 |
| Whether the answer to a save gives the row's new version | 1.2 |
| Whether `eq` in a filter ignores the case of letters | 1.2 |
| A filter whose value is encoded once with `encodeURIComponent` | 1.2 |
| A time limit for one request | 1.2 |
| Creating each kind of column in two steps, and the internal name of each | 2.1 |
| A token for Microsoft Graph, and what it may read | 2.2 |
| Adding a person to a site with the small body form | 2.4 |
| Finding a person on another site collection without adding them there | 2.4 |
| Uploading a large file in parts | 2.7 |
| Moving a file to the recycle bin with `recycle` | 2.7 |
| A file on another person's OneDrive: one that is shared with the signed-in person, the list of a folder, saving a file, and a file name with `%` or `#` in it | 2.7 |
| The name of a file for the shares route, from an address with a space and from the same address with `%20` | The first phase that needs it |
| Term values on a row, with one term and with several | 2.8 |
| The answer to a search for people, in the small answer shape | 3.3 |
| The answer to a CAML query, in the small answer shape | The first phase that needs it |
| Saving a term on a row | The first phase that needs it |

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

The library is licensed under the Apache License 2.0 (decision 171). The
administrator chose it on 2026-12-11, so that other projects can use the library
more easily. The rest of TrackMaster stays under the GNU General Public License
v3.0 or later.

- **TrackMaster can include the library.** The Free Software Foundation lists the
  Apache License 2.0 as compatible with version 3 of the GNU General Public
  License. A project under that license can include code under the Apache License
  2.0.
- **The library cannot include TrackMaster's other code.** Code that is only
  under the GNU General Public License cannot go into a file under the Apache
  License 2.0. So the library takes code from Sitenalyzer, DataLaVista,
  `create-lists.js`, or the patterns of Jeremy Gluskin and Shelley Boa only when
  the copyright holder of that code agrees to this license. The Regents of the
  University of Michigan hold the copyright of the first three.
- **Files.** `src/spdev/LICENSE` has the license text. `src/spdev/NOTICE` names
  the copyright holder and the three authors. Each source file of the library
  starts with the Apache License notice. The project `README.md` has a section
  for this license.
- **The skill is not part of it.** The
  [SharePoint development skill](../skills/sharepoint-development/SKILL.md) is
  documentation, and it stays under the GNU Free Documentation License.

This page is not legal advice. Ask the office that handles software licenses at
your organization when you are not sure.

### Use by other projects

Sitenalyzer and DataLaVista keep their own request code for now. Each can change
to the library later, one part at a time. A project that uses the library copies
the one built file with `spdev.license.txt` and the `NOTICE` file, and keeps the
three authors.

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

### Conclusion

`spdev.js` puts what four sets of code learned about SharePoint into
one file with three authors. The administrator confirmed its choices on
2026-12-11. TrackMaster builds it part by part, starting at checkpoint 1.2, and
each part is tried on the test site before a screen depends on it. Read the [SharePoint development skill](../skills/sharepoint-development/SKILL.md)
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
- [Get to know the SharePoint REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Apache License, Version 2.0](https://www.apache.org/licenses/LICENSE-2.0)
- [GNU license list, with GPL compatibility notes](https://www.gnu.org/licenses/license-list.html)

[Back to project README](../README.md)
