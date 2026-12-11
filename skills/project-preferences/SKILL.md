---
name: project-preferences
description: Apply repository-specific preferences when planning, implementing, or reviewing changes in this project.
---

<!--
This file is part of TrackMaster
Last Modified: 2026-12-11
Copyright © 2023-2026 The Regents of the University of Michigan
Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Project preferences

Use this skill when planning, implementing, or reviewing changes in this repository.
Keep all project-specific preferences and workflows in this single file. This skill
supplements `AGENTS.md` and cannot weaken its security, privacy, accessibility,
licensing, testing, or authorization rules.

### Purpose and scope

TrackMaster is a membership tracking tool and customer relationship management
(CRM) system for research centers. It runs on a SharePoint Online site, and it
keeps its records in SharePoint lists. This repository holds the list definitions,
the scripts that run in the browser, the PowerShell scripts, and the design pages
for the data model redesign. Apply these preferences to every change in this
repository.

### Environment and structure

Follow the repository’s existing file and folder naming conventions when adding new files.

TrackMaster has no server of its own. Its browser scripts run inside a SharePoint
page or in the browser console, and they call the SharePoint REST service as the
person who is signed in.

- `src/lists/` has one folder for each current list, with its definition.
- `src/site-assets/` has the scripts and images that a site owner uploads to the
  site's Site Assets library.
- `src/webparts/` has the markup that a site owner pastes into a Modern Script
  Editor web part.
- `src/integrations/` has the code and instructions that connect other products,
  such as Qualtrics, to TrackMaster.
- `scripts/` has the PowerShell scripts.
- `migration/` has the scripts that move TrackMaster to the new lists.
- `docs/` has the design and planning pages. Start at [docs/README.md](../../docs/README.md).
- `images/` has the two placeholder preview images from the template.
  `README.md` does not show them.
- `styles/` has the University of Michigan style sheet from the template.
- `archive/` has files from earlier versions. Do not change any file in it.

The template's sample files with the file header, such as `code-sample-generic.txt`,
are not in this repository's `src/` folder. Use the header text in section 3 of
[AGENTS.md](../../AGENTS.md).

### Setup and verification

This repository has no build step and no automated tests. Check a change to a
browser script on a test SharePoint site, never first on the site that the center
uses every day. If you could not test a change on SharePoint, say so.

[migration/README.md](../../migration/README.md) says how to run the migration
scripts and what has been tested.

Make every change on another branch and open a pull request for it. Do not
commit or push to `main`.

### Project constraints

**Browser scripts.** These rules apply to every new or changed script that runs in
the browser. They keep the scripts working under the SharePoint Online Content
Security Policy (CSP), which is the browser setting that decides which scripts a
page is allowed to run.

- Write plain JavaScript with no outside libraries, and do not load code from a
  content delivery network (CDN).
- Build text with string concatenation, such as `'Created ' + count + ' lists'`.
  Do not use template literals, which are the strings written between backticks.
- Attach event handlers with `addEventListener`. Do not use inline handler
  attributes such as `onclick="..."`.
- Do not use `eval`, `new Function`, or `document.write`.
- Do not hard-code a tenant or site name. Read the site address from the page.

**Information about people.** The TrackMaster lists hold information about real
people. Do not add list rows, site exports, or screenshots that show them to this
repository. Use made-up examples in code, tests, and documentation.

**The README.** Keep `README.md` short, as section 15 of `AGENTS.md` says. New
detail belongs in `docs/` or the knowledge base.

**The redesign.** The pages in `docs/` describe lists that are being built and are
not all in use yet. Before changing a list, a column, or a flow, read the
[redesign overview](../../docs/redesign-overview.md) and its list of decisions,
and update the design pages in the same change.

### Terms

List the one name this project uses for each concept, and use it in the interface,
messages, help, and documentation. For example, "participant", not "subject" or
"patient".

- **The TrackMaster app:** the new interface that people use to work with the
  lists. Its parts are "screens". Not "pages", "views", or "forms" for those parts.
- **List, column, row:** the SharePoint words for where records are kept. Not
  "table", "field", or "item" in anything a person reads. Code and SharePoint
  addresses keep the names SharePoint uses, such as `fields` and `items`.
- **Display name and internal name:** the name a person sees for a list or column,
  and the name code uses for it, such as "Notification Preference (Staff Only)" and
  `StaffNotificationPreference`.
- **Step:** one line of a checklist. Not "checklist item" or "task".
- **To-do:** something a person still has to do, which the app shows on their
  to-do list.
- **Flow:** a Power Automate automation.
- **Phase and checkpoint:** a phase is one part of the build of the app, with
  its own pull request. A checkpoint is a place inside a phase where the work can
  stop and the app can be tried. Not "milestone", "sprint", or "stage".

### Project skills

None yet. The constraints above apply to every change.

### Conclusion

Test browser scripts on a test site, keep information about real people out of the
repository, do not change the files in `archive/`, and open a pull request for
every change.

### Additional resources

- [Documentation index](../../docs/README.md)
- [TrackMaster knowledge base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846)
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Support for Content Security Policy (CSP) in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
