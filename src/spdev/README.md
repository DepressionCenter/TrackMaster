<!--
This file is part of TrackMaster
src/spdev/README.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-17
Summary: A short page about spdev.js, the shared SharePoint library: what it is, how to build and check it, its authors, and its license.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# spdev.js

## Automators Anonymous' SharePoint Dev Library

[Back to project README](../../README.md)

`spdev.js` is one JavaScript file for an app that runs on a SharePoint Online
page and calls SharePoint as the person who is signed in. It finds the site,
sends requests, says who is signed in, reads permissions, creates and changes
lists and columns, and reads from Microsoft Graph. It adds one name to the page, `SPDev`, and it needs no other
library. It names no tenant, site, list, or app.

Its checks pass against a stand-in for SharePoint. The SharePoint development
skill marks what a test site showed with labels such as "Observation (2026-12,
one test site)".

### What it has

| Part | Functions |
|---|---|
| Site | `SPDev.start()`, `SPDev.site()`, `SPDev.findSite()` |
| Requests | `SPDev.request()`, `SPDev.send()`, `SPDev.readAll()`, `SPDev.quoted()`, `SPDev.idOf()`, `SPDev.listPath()` |
| People | `SPDev.people.me()`, `SPDev.people.signInName()`, `SPDev.people.isSignInName()`, `SPDev.people.pictureAddress()`, `SPDev.people.profile()` |
| Permissions | `SPDev.permissions.read()`, `SPDev.permissions.has()`, `SPDev.permissions.isSiteOwner()`, `SPDev.permissions.kinds` |
| Lists and columns | `SPDev.lists.read()`, `SPDev.lists.columns()`, `SPDev.lists.create()`, `SPDev.lists.change()`, `SPDev.lists.createColumn()`, `SPDev.lists.changeColumn()`, `SPDev.lists.access()`, `SPDev.lists.setMemberLevel()`, `SPDev.lists.recycle()`, `SPDev.lists.recycleEmpty()` |
| Microsoft Graph | `SPDev.graph.read()`, `SPDev.graph.permissions()`, `SPDev.graph.picture()` |

`SPDev.version` is the library's version. Each function has its options, its
results, and its errors in a comment above it in `parts/`. The
[shared SharePoint library](../../docs/sharepoint-library.md) page has an
example, the table of errors, and the parts that are planned.

### Use it

1. Copy the built file, `dist/SiteAssets/scripts/spdev.js`, to your site's
   Site Assets library.
2. Load it with a `script` tag before your own script.
3. Call `SPDev.start()` and wait for it. Then call the other functions.

```js
// These lines belong inside an async function.
await SPDev.start();
var me = await SPDev.people.me();
var mayAdd = SPDev.permissions.has(await SPDev.permissions.read({ list: '/Lists/Members' }), 'AddListItems');
```

### Files

| File or folder | Purpose |
|---|---|
| `spdev.js` | The frame of the library. The build puts the version and the parts inside it. |
| `parts/` | The source, one file for each part |
| `build-files.txt` | The parts in the order the build joins them |
| `version.txt` | The library's version. Only the administrator of the project changes it. |
| `tests/` | The checks, the stand-in for SharePoint, and two scripts for trying the library on a test site |

### Build it

From the top folder of the repository, run `.\build.ps1` on Windows or
`bash build.sh` on other systems. Both need nothing installed, and both write
the same `dist/SiteAssets/scripts/spdev.js`.

### Check it

The checks need Node.js and no package. From the top folder of the repository,
run:

```
node --test "src/spdev/tests/*.test.js"
```

The checks run the library against `tests/sharepoint-stand-in.js`, which
answers the way the
[SharePoint development skill](../../skills/sharepoint-development/SKILL.md)
says SharePoint does. Each check that depends on how the site is found runs
with and without `_spPageContextInfo`, the page object that some modern pages
do not have.

The stand-in was written from the same rules as the library, so it cannot show
that a rule is wrong. To try the library on a real site, follow the steps at
the top of `tests/try-on-a-site.js`, for requests and rows, and of
`tests/try-lists-on-a-site.js`, for lists and columns. Use a test site, never a site
that people use. The scripts print statuses, counts, and yes or no answers only. They
never print an address, a name, an account, or what a row holds.

### Rules for a change

- Follow the [SharePoint development skill](../../skills/sharepoint-development/SKILL.md).
  When you find one of its statements wrong, correct the skill in the same
  change.
- Keep every name of a tenant, site, list, app, or person out of the code.
- Keep SharePoint's own text and everything personal out of error messages
  and out of the browser console.
- Add a check for every change, and say in the pull request which checks ran.

### Authors

- **Gabriel Mongefranco** designed the library and wrote the code it starts from.
- **Jeremy Gluskin** wrote the SharePoint REST patterns that many of its rules
  come from.
- **Shelley Boa** contributed to those patterns and to the interface patterns
  of the authors' apps.

Keep all three names when you copy or change the library.

### License

GNU General Public License v3.0 or later. Each source file has the notice, and
the [LICENSE](../../LICENSE) file of this repository has the full text. A
project that includes the library shares its own code under the same license.

### Additional resources

- [Shared SharePoint library](../../docs/sharepoint-library.md)
- [SharePoint development skill](../../skills/sharepoint-development/SKILL.md)
- [Implementation plan of the app that uses the library](../../docs/implementation-plan.md)

[Back to project README](../../README.md)
