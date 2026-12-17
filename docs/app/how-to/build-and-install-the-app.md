<!--
This file is part of TrackMaster
docs/app/how-to/build-and-install-the-app.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: Steps to install the TrackMaster app on a SharePoint site, update it, build it from its source, and update Preact.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Build and install the app

[Back to project README](../../../README.md)

This page has the steps to put the TrackMaster app on a SharePoint site and to
update it later. Site owners need only the first half, because the files to
upload are ready in the `dist` folder. The second half is for developers who
change the app. It says how to build the app, check it, and update Preact, the
library that draws its screens.

The app is not finished. Install it on a test site, and not on the site that
your center uses every day.

### Install the app

#### Before you start

You need:

- A SharePoint Online site where you are a site owner.
- The [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)
  on that site. If you cannot find it when you add a page, ask your SharePoint
  administrator to add it.
- The files in the `dist` folder of this repository. To get them, open the
  [repository on GitHub](https://github.com/DepressionCenter/TrackMaster), select
  **Code**, then **Download ZIP**, and extract the file.

Installing the app adds no list to your site and changes none. The app creates its
lists only when a site owner asks it to. See [Set up the lists](set-up-the-lists.md).

#### Upload the files

1. On your site, open **Site contents**, then **Site Assets**.
2. Create two folders there, named `scripts` and `styles`. Use lowercase letters.
3. Upload every file from `dist/SiteAssets/scripts` to the `scripts` folder.
4. Upload every file from `dist/SiteAssets/styles` to the `styles` folder.

#### Add the page

1. On your site's home page, select **New**, then **Page**, and choose the
   **Modern Script Editor** template.
2. Name the page `trackmaster`. Its address then ends in
   `/SitePages/trackmaster.aspx`.
3. In the Modern Script Editor web part, select the **{ }** button under
   **Edit HTML Code**.
4. Open `dist/SitePages/trackmaster.html.txt` in a text editor, such as Notepad.
   Copy everything in it and paste it into the code editor.
5. Select **Save** in the code editor, then **Save** on the page.
6. Reload the page. TrackMaster fills the window.

#### Check the installation

1. The name at the top right is yours, and the top of the sidebar shows the name
   of your site.
2. The last line of the screen shows the version and the build code.
3. Add `?csp=enforce` to the end of the page's address and open it. SharePoint
   then blocks scripts the way it does when it enforces its Content Security
   Policy, which is the list of scripts a page is allowed to run. TrackMaster
   looks the same.

Everyone who uses the app needs permission to read the page and the two folders.
The members and visitors of a site have it unless someone changed the
permissions of Site Assets. The app works with each person's own permissions, so
it shows nobody more than SharePoint does.

On a new site, TrackMaster has no lists yet. [Set up the lists](set-up-the-lists.md)
is the next step. [Use the app](../usage.md) says what a person can do afterward.

### Update the app

1. Get the newest `dist` folder.
2. Upload every file again, to the same two folders, and choose to replace the
   files that are there.
3. If `dist/SitePages/trackmaster.html.txt` changed below its comment, paste it
   into the web part again. Today it has two lines there, and they seldom change.
4. Reload the page, and compare the build code at the bottom of the screen with
   the one in `trackmaster.js`. Open that file in a text editor and search for
   `TM_BUILD` to find it.

If the page still shows the earlier build code, your browser kept the earlier
file. Clear the browser's saved files for the site, then reload the page. Each
person keeps the text size, the theme, and the colors they chose.

If words run together or a part of a screen looks plain, the page uses the
earlier style sheet. Upload `dist/SiteAssets/styles/trackmaster.css` again. Then
clear the browser's saved files for the site and reload the page.

An update can need a new list or a new column. After each update,
[run Check in List setup](set-up-the-lists.md#bring-the-lists-up-to-date). To see
what else works on your site, [run Site check](../usage.md#check-what-works-on-your-site).

### Edit the page later

TrackMaster covers SharePoint's Edit button. Select your name at the top right,
then **Edit this page**. [Use the app](../usage.md#edit-the-sharepoint-page) has
the steps.

### Remove the app

1. Delete the page `trackmaster` from **Site Pages**.
2. In Site Assets, delete the files that you uploaded to the `scripts` and
   `styles` folders. Keep any file there that belongs to something else.

This removes the app and not its data. TrackMaster's lists and the Record Files
library stay on the site. Each person's text size, theme, colors, and sidebar
width stay in their own browser until they clear its data.

### Problems when the app starts

When the app cannot start, it shows a message in its place on the page, and the
rest of the SharePoint page still works.

| Message | Cause | What to do |
|---|---|---|
| "TrackMaster could not load" and a file name | The file is not in the folder that the message names, or the person may not read it | Upload the file again, with the same name as in `dist`. Then check the permissions of Site Assets. |
| "another script on this page kept it from starting" | Other code on the same page changed a name that the library needs | Remove the other web parts that have code from the page. |
| "This copy of trackmaster.js does not include the app." | The file came from `src/app` and not from `dist` | Upload `dist/SiteAssets/scripts/trackmaster.js`. |
| "TrackMaster could not find out who is signed in." | SharePoint did not answer, or the sign-in ended | Do what the rest of the message says. |
| Nothing shows where the app should be | The web part has no code in it, or only a part of it | Paste the whole file `trackmaster.html.txt` again. |

### Build the app

Build the app after you change a file in `src/app`, `src/spdev`, or `src/lib`.
The build reads those folders and writes `dist`. It needs nothing installed.

1. Open a terminal in the top folder of the repository.
2. On Windows, run:

   ```powershell
   .\build.ps1
   ```

   On other systems, run:

   ```bash
   bash build.sh
   ```

3. Read the last line. It says how many files the build wrote, such as "Build
   finished. Wrote 13 files to dist/." When the build stops instead, its message
   says why and what to do.
4. Commit `dist` together with your change to the source.

Never edit a file in `dist` by hand, because the next build replaces it.

Both scripts write exactly the same files. A change to one needs the same change
in the other. To build into another folder and leave `dist` alone, name a folder
that is empty or does not exist yet:

```powershell
.\build.ps1 -OutputFolder C:\Path\To\Output
```

```bash
bash build.sh /path/to/output
```

#### Version and build code

The version is the one line in `src/app/version.txt`. The shared SharePoint
library has its own version in `src/spdev/version.txt`. Only the TrackMaster
administrator changes them, and the build never does.

The build works out the build code from every file it reads. The same source
always gives the same code, and any change gives a new one. The app adds the code
to the address of each file it loads, so a browser loads the new files after an
update.

### Try the app on your computer

You need [Node.js](https://nodejs.org/) for this and for the checks below.

1. Build the app.
2. In the top folder of the repository, run:

   ```bash
   node tests/local-site.js
   ```

3. Open the address that it prints. This is the local test page. It shows the app
   with a made-up person, a made-up site, and pretend SharePoint bars. It does not
   connect to SharePoint. The made-up person is a site owner, so you can try List
   setup too. The made-up site keeps its lists until you stop the local server.
4. Press Ctrl + C in the terminal to stop it.

It also prints the address of the parts page, which shows each shared part of the
app, such as the table and the dialog, with made-up data.

### Check the app

Run the checks before you commit.

1. Do this once. In `tests`, run `npm ci`, then
   `npx playwright install chromium`. In `tools/preact`, run `npm ci`.
2. In `tests`, run `npx playwright test`. It checks the build, the source, and the
   app in a browser, with a scan for accessibility problems. It needs bash and
   PowerShell 7, because it runs both build scripts.
3. In the top folder, run `node --test "src/spdev/tests/*.test.js"`. It checks the
   shared SharePoint library.

GitHub runs the same checks for each pull request, and only the ones that the
changed files need. The checks cannot sign in to SharePoint, so try every change
on a test site too.

### Update Preact

Preact is the library that draws the screens. It is published in a form that a
plain `script` tag cannot load. A small tool in `tools/preact` turns it into one
file, `src/lib/preact.min.js`. Do not edit that file by hand.

1. Read the release notes of the new version, and its
   [security notices](https://github.com/preactjs/preact/security/advisories).
2. In `tools/preact/package.json`, change the version of `preact`. Use an exact
   version, such as `11.3.0`.
3. In `tools/preact`, run `npm install`. It updates `package-lock.json`.
4. In the same folder, run `npm audit`. It reports published security problems in
   Preact and in esbuild, the program that the tool uses. Do not continue while it
   reports one.
5. In the same folder, run `node build-preact.js`. It writes
   `src/lib/preact.min.js` and its license text, and it updates their two lines in
   `src/lib/sha256sums.txt`.
6. Change the version in `THIRD-PARTY-NOTICES.md` and in the credit line in
   `README.md`.
7. Build the app and run the checks.
8. Try the app on a test site, then open a pull request.

To check that the file in the repository matches its source, run
`node build-preact.js --check` in `tools/preact`. It writes nothing.

For the other libraries and the icons, follow the steps at the end of the
[third-party notices](../../../THIRD-PARTY-NOTICES.md#conclusion).

### Planned

Phase 2 of the [implementation plan](../../implementation-plan.md) also adds Site
check, a screen that says what works on a site. This page then gets a step for it.

### Conclusion

You can now install the app, update it, and build it from its source. Read
[Architecture](../architecture.md) before you change how the app works.

### Additional resources

- [TrackMaster app documentation](../README.md)
- [Set up the lists](set-up-the-lists.md)
- [Use the app](../usage.md)
- [Architecture](../architecture.md)
- [Project preferences](../../../skills/project-preferences/SKILL.md): the rules for
  changes to the app.
- [Third-party notices](../../../THIRD-PARTY-NOTICES.md)
- [Modern Script Editor web part](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor)
- [Content Security Policy in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
- [Preact](https://preactjs.com/)

[Back to project README](../../../README.md)
