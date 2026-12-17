<!--
This file is part of TrackMaster
docs/app/architecture.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: The structure of the TrackMaster app: its files, how it starts, how it works with SharePoint, what it keeps in the browser, and the reasons for the main choices.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Architecture of the app

[Back to project README](../../README.md)

The TrackMaster app is a set of scripts that run in the browser, on one page of a
SharePoint site. It has no server of its own, and it does everything as the
person who is signed in. This page describes the files of the app, how it starts,
how it works with SharePoint, and what it keeps in the browser. It is for
developers and for people who review the app. It describes only the parts that
are built.

### The app and SharePoint

```mermaid
flowchart TB
    page["SharePoint page with the<br>Modern Script Editor web part"]
    entry["trackmaster.js<br>entry point and the parts of the app"]
    css["trackmaster.css<br>colors and shapes"]
    preact["preact.min.js<br>draws the screens"]
    spdev["spdev.js<br>shared SharePoint library"]
    libs["xlsx.full.min.js and tabulator.min.js<br>Excel files and large tables"]
    rest["SharePoint REST service"]
    graph["Microsoft Graph<br>calendars and pictures"]
    browser["Browser storage<br>the person's own choices"]
    page -->|"runs"| entry
    entry -->|"loads"| css
    entry -->|"loads"| preact
    entry -->|"loads"| spdev
    entry -.->|"loads when a screen needs one"| libs
    spdev -->|"sends requests as the signed-in person"| rest
    spdev -.->|"reads, when the page can get a token"| graph
    entry -->|"keeps the text size, the theme, the colors,<br>and the width of the sidebar"| browser
```

Text description of the diagram: a SharePoint page has the Modern Script Editor
web part, which runs `trackmaster.js`. That file has the entry point and all the
parts of the app. It loads a style sheet, Preact, and the shared SharePoint
library, `spdev.js`. It loads the libraries for Excel files and large tables only
when a screen needs one. List setup needs the one for Excel files, and no screen
needs the one for tables yet. Every request to SharePoint
goes through `spdev.js`. So does every read from Microsoft Graph, Microsoft's
service for Outlook calendars and pictures, when the page can get a token for it.
The app keeps the person's own choices in the browser.

### Files on the site

A site owner uploads these files. The [install page](how-to/build-and-install-the-app.md)
has the steps.

| File | Place on the site | Purpose |
|---|---|---|
| `trackmaster.html.txt` | Pasted into the web part | One empty `div` and one `script` tag |
| `trackmaster.js` | Site Assets, `scripts` | The app's own code |
| `preact.min.js` | Site Assets, `scripts` | Preact, the library that draws the screens |
| `spdev.js` | Site Assets, `scripts` | The shared SharePoint library |
| `xlsx.full.min.js`, `tabulator.min.js` | Site Assets, `scripts` | SheetJS for Excel files, and Tabulator for large tables |
| `trackmaster.css`, `tabulator_simple.min.css` | Site Assets, `styles` | The app's styles, and Tabulator's |
| Files that end in `.license.txt` | Next to each library | The license of each library and of the icons |

The page and the scripts are on the same site. The web part names the script as
`../SiteAssets/scripts/trackmaster.js`, which the browser reads from the address
of the page. So the same two lines work on every site, and no site name is in the
code.

### Source files

The build joins the source files into the files above.

| Source | Built file | Purpose |
|---|---|---|
| `src/app/trackmaster.js` | `trackmaster.js` | The entry point. It loads the other files, starts the app, and shows a message when something does not load. |
| `src/app/parts/core.js` | `trackmaster.js` | The site, the signed-in person, requests through the shared library, the person's own choices, and turning a value into safe text |
| `src/app/parts/data.js` | `trackmaster.js` | Reading, adding, saving, and removing the rows of a list |
| `src/app/parts/icons.js` | `trackmaster.js` | The table of icons, copied from Bootstrap Icons |
| `src/app/parts/screens.js` | `trackmaster.js` | The table of screens and the address of each one |
| `src/app/parts/look.js` | `trackmaster.js` | The themes, the color palettes, the text sizes, and the change to dark colors |
| `src/app/parts/full-screen.js` | `trackmaster.js` | Full screen, and everything the app knows about SharePoint's own bars |
| `src/app/parts/ui.js` | `trackmaster.js` | The sidebar, the top bar, Profile settings, and the shared parts of a screen, such as a table or a dialog |
| `src/app/parts/lists.js` | `trackmaster.js` | The table of lists: every list, its columns, and the 12 starting rows |
| `src/app/parts/setup.js` | `trackmaster.js` | The work of List setup, with no screen: comparing a site with the table of lists, creating and correcting, and moving empty lists to the recycle bin |
| `src/app/parts/site-check.js` | `trackmaster.js` | The work of Site check, with no screen: trying each thing that the app needs, and the words for each result |
| `src/app/parts/excel.js` | `trackmaster.js` | Writing an Excel file for download, with every value as text |
| `src/app/parts/setup-screens.js` | `trackmaster.js` | The List setup screen, the Site check screen, and the message on Home for a site that is missing lists |
| `src/app/trackmaster.css` | `trackmaster.css` | All of the app's styles |
| `src/app/trackmaster.html.txt` | `trackmaster.html.txt` | The markup for the web part |
| `src/spdev/` | `spdev.js` | The shared SharePoint library. It has no TrackMaster code, so other projects can use it. |
| `src/lib/` | The library files | Copies of the libraries, with a checksum for each one |

`src/app/build-files.txt` lists the parts in the order the build joins them. A part
can use what an earlier part set up.

Everything in the app is inside one object, `TrackMaster`, such as
`TrackMaster.core.me()`. The libraries add `preact`, `preactHooks`, and `SPDev`, and
`XLSX` and `Tabulator` when a screen needs them. The app adds no other name to the page.

### How the app starts

1. SharePoint opens the page. The web part adds the empty `div` and runs
   `trackmaster.js`.
2. The entry point finds its own folder from its own address.
3. It loads the style sheet, Preact, and the shared library. Each address ends with
   the build code, so a browser loads the new files after an update.
4. It runs the parts of the app, and Preact draws the first view in the `div`.
5. The shared library finds the address of the site and has SharePoint confirm it.
   It then asks who is signed in and whether they are a site owner.
6. The app shows the sidebar, the top bar, and the screen that the page's address
   names. It uses the text size, the theme, and the colors that the person chose, and it fills the
   window.

When a step fails, the app shows a message in its own place on the page. It never
covers the window before step 6, so the person can still use the SharePoint page.

### Screens and addresses

Each screen has an address, such as `#tm/settings/list-setup`, at the end of the
page's address. A person can bookmark it, send it, and use the browser's Back
button.

A screen is one entry in the table of screens, which says its address, its title,
its icon, where its button goes, and who sees it. The sidebar, More, and Settings
are drawn from that table. Adding a screen means adding a source file with an
entry like this one, and one line in `src/app/build-files.txt`:

```js
// A screen is a function that describes what to show. Preact draws it.
function ExampleScreen(props) {
    var h = preact.h;
    return h(preact.Fragment, null,
        h(TrackMaster.ui.Header, { title: props.entry.title, icon: props.entry.icon }),
        h('p', null, 'The rest of the screen.'));
}

TrackMaster.screens.add({
    address: 'settings/example',
    title: 'Example',
    icon: 'gear',
    place: 'settings',
    order: 200,
    siteOwnersOnly: true,
    view: ExampleScreen
});
```

A screen that is not built yet has the number of its phase in place of `view`, and
the app says that it is planned.

An entry of More or Settings can also have `sitePage`, the address of one of
SharePoint's own pages. Its link then opens that page in a new tab. Recycle bin
works this way, with `/_layouts/15/RecycleBin.aspx?view=5`. The link has the
attribute `data-interception="off"`, because SharePoint otherwise opens the page in
the same tab, and TrackMaster closes.

### Reading and saving in SharePoint

The app uses the SharePoint REST service, the web addresses under `/_api/` that
SharePoint gives every site. A screen never sends a request itself. It calls
`TrackMaster.data` for rows, or `TrackMaster.core.request` for anything else, and
both use the shared library.

The shared library does the following for every request:

- It sends the request only to the host that the page is on.
- It gets the short-lived code, called a request digest, that SharePoint needs
  before it saves anything.
- It waits and tries again when SharePoint says that it is busy.
- It stops after 90 seconds, unless the caller gives another limit.
- It turns a failure into a message that says what happened and what to do next.

A save includes the version of the row that the person started from. When someone
else saved the row first, SharePoint refuses the save, and nobody's change is lost.
Removing a row puts it in the site's recycle bin.

Today the app reads the site's address and title, the signed-in person and their
picture, and their permissions. Home asks which lists are on the site, once for
each time the page is loaded. List setup reads and changes lists and columns, and
it can add the 12 starting rows. Site check reads which lists are there, the site's
group, and one person's profile. No other screen reads or saves rows yet.

The [shared SharePoint library](../sharepoint-library.md) page has the details.

### Microsoft Graph

Microsoft Graph is Microsoft's service for what is outside SharePoint. The app only
reads from it, through `TrackMaster.core.graph`. It needs a token, a short-lived key
that the SharePoint page can get. Microsoft does not promise a script in a web part
that this works, so everything else in the app works without it.

Two parts of the app use it today:

- **Site check** reads the permissions on the token, the group calendar, the
  person's own calendar, and their picture.
- **The top bar** asks for the person's picture when SharePoint's own picture does not
  load.

Asking for a token can make SharePoint reload the page. While the page waits for one,
`core.js` keeps a count in the browser's storage for the tab. A count that is still
there when the page opens again says that the last visit ended during such a wait, and
Site check says so. After two such visits in a row the app stops asking until the tab
closes. For the picture, one is enough. When the browser does not let the app keep the
count, the top bar does not ask for a picture.

Site check tries each thing on its own, so a failure of one is a line in the result and
stops nothing else. It sends each read and looks at the answer. It uses the permissions
on the token only to explain a refusal. Its results stay inside the screen, so the
details of a colleague are gone when another screen opens.

### The lists

`lists.js` describes every list once: its name, its columns, their types and
settings, and the starting rows. List setup, the forms of later phases, and the
migration all read that table. A change to a list is a change to that file.

Each list and column has two names. The internal name, such as `FollowUpDate`,
never changes, and reports and flows use it. The display name, such as "Follow Up
Date", is what people see. List setup creates everything under its internal name,
asks SharePoint which name it really gave, and then sets the display name.

List setup works in these steps:

1. It tests the table of lists for mistakes. It sends nothing when there is one.
2. It reads the site: the lists, their columns, how many rows have an option that
   would go away, and who can change three of the lists.
3. One function compares the site with the table. **Check** stops here and shows
   the result.
4. A run creates the missing lists, then plain columns, then columns that point to
   another list, then calculated columns, because each kind needs the one before it.
   It then corrects settings and permissions.
5. It reads the site again and compares once more. The report shows what is on the
   site, and not what was asked for.

When a list itself is wrong, such as a list at another address or one that was
deleted while other lists point to it, a run changes nothing until a person corrects
it. A problem with one column does not stop the rest. A failure that every later
request would meet too, such as a sign-in that ended, stops the run. Running it
again is safe, because it leaves what is already there.

What List setup is doing is kept outside its screen, so the work goes on while
another screen is open. It stops when the page closes.

### Data kept in the browser

| What | Where | How long |
|---|---|---|
| The text size, the theme, the colors, the dark mode choice, and the width of the sidebar | The browser's own database (IndexedDB), under `trackmaster:profile`, for each site and each person | Until the person clears the browser's data |
| That full screen is off | The browser's storage for the tab, under a name that starts with `trackmaster:full-screen-off:` | Until the person closes the tab |
| How many visits in a row ended while the page waited for a token for Microsoft Graph | The browser's storage for the tab, under a name that starts with `trackmaster:graph-unfinished:` | Until a wait for a token ends, or until the person closes the tab |

The app keeps no password, no key, and nothing about another person. When the
browser refuses to store data, the app uses a choice until the page closes and says
so.

### Text size, themes, colors, and full screen

The style sheet multiplies every text size by `--tm-type`, a number that the person's
text size sets. So a new rule gives a text size as
`calc(0.875rem * var(--tm-type))`, and never as `0.875rem` alone. An automated check
finds a rule that does not. Space and most widths do not use the number. The longest
line of the sentence at the top of a screen and of a message does, so a line keeps
about 80 letters at every size.

A theme decides the shapes, and a color palette decides the colors. The style sheet
gives each color a name, such as `--tm-text`, and each palette sets the same names.
A screen uses the names only, so it works in every palette.

In full screen, the app covers SharePoint's bars. It makes the covered parts of the
page unreachable for the keyboard and for screen readers, and it puts them back
when the person leaves full screen. It never covers a page that is open for editing.
SharePoint's Copilot button stays above the app, and the app gets narrower when
SharePoint opens a pane at the side.

Microsoft does not document the names of SharePoint's own bars and buttons, and an
update can change them. Only `full-screen.js` has them, so a correction stays in one
file.

### Security

- **The person's own access.** The app can do only what the signed-in person can do
  in SharePoint. It hides a tool that a person cannot use, and SharePoint enforces
  the permission.
- **Values are text.** A value from SharePoint shows as text, never as markup. A name
  such as `<img src=x>` shows as those characters.
- **No code in the page.** All code is in files in Site Assets. The app works under
  the Content Security Policy of SharePoint Online, the browser setting that decides
  which scripts a page may run.
- **No other sites.** The app loads no code from another site, and every library is a
  copy with a checksum that the build tests. The only other service that it sends a
  request to is Microsoft Graph.
- **The token.** The shared library sends the token for Microsoft Graph to
  `https://graph.microsoft.com` only, and only with requests that read. It keeps the
  token in memory for one minute, and never in the browser's storage or the console. The
  permissions on the token are the ones that the organization approved for every
  SharePoint page. They can allow much more than the app uses.
- **Careful files.** A downloaded report has names of lists and columns, counts,
  and status numbers. It has no value of a row and none of SharePoint's own text.
  Every cell is text, so a value that starts with `=` never becomes a formula.
- **Nothing lost without a question.** List setup deletes no list, column, or row.
  Moving empty lists to the recycle bin needs a second confirmation, and the app
  asks SharePoint for the number of rows again right before each move. A list moves
  before the lists that it points to. SharePoint moves neither of two lists while a
  lookup between them has a delete rule, so the app takes the rule away right before
  the move and puts it back when the list stays. If SharePoint refuses one in the middle, the
  result names the lists to restore. If SharePoint does not show the columns of any
  list on the site, a hidden one too, the app moves nothing, because that list can
  need one of the empty lists.
- **Careful messages.** The app writes the kind of a failure and its status number to
  the browser console. It never writes a name, an account, or SharePoint's own text.
  When a person's picture does not load, the browser itself writes the address of the
  picture, which has that person's account in it. In Site check that can be the
  colleague whose address the site owner typed.

### Accessibility

The target is level AA of the Web Content Accessibility Guidelines (WCAG) 2.2.

The shared parts have the keyboard and screen reader behavior that a screen needs, so
a screen does not build its own. The automated checks scan the app and measure the
contrast of every palette. They compare every text at each text size, and look for
text that is cut off at the smallest and the largest size. They also use the app with the keyboard and in a window
320 pixels wide. Automated checks find only some problems. No test with a screen
reader is recorded yet.

### Main choices

| Choice | Reason |
|---|---|
| The app runs on a SharePoint page, with no server | SharePoint already has the data, the sign-in, and the permissions. The center has no server to look after. |
| Plain JavaScript files in Site Assets | SharePoint's Content Security Policy blocks code inside a page. |
| Preact draws the screens | It changes only the parts of a screen that differ, so the keyboard focus and typed text stay where they are. It is small, about 16 KB. |
| One shared library for SharePoint | A correction is made once, and other projects can use it. |
| The built files are in the repository | A site owner can install the app without building it. |
| Two build scripts that write the same files | A developer on any system can build the app with nothing installed. |

The [redesign overview](../redesign-overview.md#confirmed-decisions) has the full list
of decisions.

### Planned

Later phases add the other screens and the migration from the current lists.
The [implementation plan](../implementation-plan.md#phases-at-a-glance) says what each
phase adds, and phase 11 completes this page.

### Conclusion

You now know which file does what and how the app works with SharePoint. Read
[Build and install the app](how-to/build-and-install-the-app.md) next, and the
[project preferences](../../skills/project-preferences/SKILL.md) before you change
the code.

### Additional resources

- [TrackMaster app documentation](README.md)
- [Use the app](usage.md)
- [Shared SharePoint library](../sharepoint-library.md)
- [Set up the lists](how-to/set-up-the-lists.md)
- [Target data model](../data-model.md): every list and column.
- [Microsoft Graph](https://learn.microsoft.com/graph/overview)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Content Security Policy in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
- [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/)

[Back to project README](../../README.md)
