<!--
This file is part of TrackMaster
docs/README.md
Author(s): Gabriel Mongefranco.
Created: 2026-11-05
Last Modified: 2026-12-11
Summary: Index of the TrackMaster documentation folder.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Documentation

[Back to project README](../README.md)

This folder holds the design and planning pages for TrackMaster that do not
belong in the short project README. Start with the overview if you are new to
the redesign work, then read the page that matches your task. End-user help
lives in the Depression Center knowledge base, linked at the end of this page.

### Data model redesign (2026-2027)

- [Redesign overview](redesign-overview.md): what is being changed, why, the
  confirmed and open decisions, and where to find the other pages.
- [Target data model](data-model.md): every new list, its columns, lookups,
  and the rename map from the current lists and columns.
- [Entity relationship diagrams](erd.md): diagrams of the new lists, their
  columns, and the lookups between them.
- [Organizations, schools, and Peer-to-Peer](organizations-and-schools.md):
  the new organization hierarchy, contact roles, U-M schools, and how the
  Peer-to-Peer program is tracked by school and year.
- [Power Automate flow impact](flow-impact.md): which of the 66 automations
  to retire, which need logic changes, which only need to point at the new
  lists, and the two new flows for reminders and to-dos.
- [Data migration plan](migration-plan.md): step-by-step plan, field
  mappings, and SharePoint REST details for moving the existing data into the
  new lists without losing anything.
- [Migration scripts](../migration/README.md): the script that creates the
  new lists and columns on a SharePoint site, and how to run it.

### TrackMaster app

The app is being built one phase at a time. The implementation plan says
which checkpoint is built.

- [TrackMaster app plan](app-plan.md): what the app does and how it
  migrates the current data, with the decisions and the risks.
- [TrackMaster app implementation plan](implementation-plan.md): the order
  of the build, in 12 phases. Each phase has checkpoints where the work
  can stop and the app can be tried.
- [Shared SharePoint library](sharepoint-library.md): the plan for
  `spdev.js`, one JavaScript file with the functions that an app
  on a SharePoint page needs to call SharePoint. The app's phases build it,
  and other projects can use it. Its first parts come at checkpoint 1.2.
- [App design mockups](app-mockups/README.md): three design directions to
  choose from, with made-up people and schools.

### Writing pages and skills

- [Documentation template](doc-template.md): the starting structure for a new
  page in this folder.
- [Skill authoring examples](skill-examples.md): optional starting points for
  writing a skill, which is a set of instructions that a coding assistant
  follows for one kind of task.

### Conclusion

Read the overview first, then the data model, then the migration plan. The
flow impact page is a checklist to work through once the new lists exist.

### Additional resources

- [Project instructions](../AGENTS.md): the rules that people and coding
  assistants follow when they change this repository.
- [Skills index](../SKILLS.md): the skills this repository has.
- [Third-party notices](../THIRD-PARTY-NOTICES.md): the libraries the app
  includes, with the version and the license of each one.
- [SharePoint development skill](../skills/sharepoint-development/SKILL.md):
  the rules for scripts that call SharePoint from a page, which the shared
  library follows.

- [TrackMaster knowledge base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846):
  end-user documentation for the current site.
- [EFDC repository template](https://github.com/DepressionCenter/EFDC-Repo-Template):
  the writing and documentation rules these pages follow.
- [SharePoint REST service](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service):
  the API used by the migration and the TrackMaster app.

[Back to project README](../README.md)
