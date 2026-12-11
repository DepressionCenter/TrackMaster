<!--
This file is part of TrackMaster
docs/app-mockups/README.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-08
Last Modified: 2026-12-11
Summary: Index of the three design direction mockups for the TrackMaster app, with how to open and compare them.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## App design mockups

[Back to project README](../../README.md)

This folder has three mockups of the TrackMaster app, one for each design
direction in the [app plan](../app-plan.md). They are for the TrackMaster
administrator, who chooses a direction before any of the app is built.
Every person, school, and number in them is made up, and nothing you do in
a mockup is saved.

### The chosen direction

The administrator chose direction A on 2026-12-11, with the split view
of direction C and the Home screen of direction B. The app plan lists the
other changes under [design directions](../app-plan.md#design-directions).
The mockups do not show those changes. They stay here as a record of the
three choices.

### Opening a mockup

1. Open this folder in File Explorer.
2. Double-click one of the three `.html` files. It opens in your browser.
3. Keep `mock-data.js` in the same folder. All three mockups read their
   people and schools from it.

The mockups are pictures of a design that you can click through. They are
not the app. They do not connect to SharePoint, and they are not uploaded
to the site.

### The three directions

| File | Direction | Layout |
|---|---|---|
| [direction-a.html](direction-a.html) | A: Workspace | A sidebar on the left, tabs on each person and school, and tables for lists. It looks like the business apps many people already know. |
| [direction-b.html](direction-b.html) | B: Search and timeline | A top bar and a large search box. Each person has one history, from newest to oldest. Large cards and large buttons. |
| [direction-c.html](direction-c.html) | C: Split view | A list on the left and the chosen person or school on the right, as in Outlook. Forms open in a panel on the right. |

### Screens in each mockup

Each mockup has the same 16 screens. To go straight to one, add the text
in the second column to the end of the address in your browser.

| Screen | Add to the address | Things to try |
|---|---|---|
| Home | `#home` | Type "larkmoor" or "psychiatry" in the search box |
| People | `#people` | Choose a saved view, add a filter, and copy the email addresses |
| Person | `#person/2` | Read the history, and choose "Add a consultation". `#person/22` is a person marked Do not contact. |
| Peer-to-Peer | `#p2p` | Switch between the two school years |
| School year | `#school/1` | Check off a step. `#school/5` is a finished year with money spent. |
| Add people | `#add-people` | Check the pasted list, and accept or decline the suggested organization |
| To-dos | `#todos` | Check off a to-do and add a new one |
| Reports | `#reports` | Open the numbers under a chart |
| Consultations | `#consultations` | Filter by team, and choose "Add a consultation". The lead researcher box offers "Add a new person". |
| One consultation | `#consultation/1` | Read the summary, open a file, and choose "Mark as completed" |
| Events | `#events` | See the event that has not happened yet, then the past events |
| One event | `#event/2` | Choose "Add attendance from Zoom". Type a name for an outside address and watch the number on the button. `#event/7` has not happened yet. |
| Programs | `#programs` | Compare a program with cycles and one without |
| One program | `#program/2` | Read the steps and the cycles, and choose "Add a cycle". `#program/5` has no cycles. |
| One cycle | `#cycle/4` | See how long applications stay open, and choose "Add an application". `#cycle/3` has ended and shows money. |
| One application | `#application/8` | Check off a step, change the status, and read the money. `#application/13` is a project with no cycle. |

### Points to compare

- How quickly you can find a person and see what the center has done
  with them.
- Whether the Peer-to-Peer screens are clear enough for someone who does
  not use business apps.
- How much you can see without scrolling, and whether that feels calm or
  crowded.
- How each one works on a narrow window. Make the browser window narrow,
  or zoom in to 200%.
- How each one works with the keyboard only. Press Tab to move, and Enter
  or the space bar to choose.

Parts of two directions can be combined. Say which parts you want from
each.

### Accessibility checks so far

Each mockup was opened in a test browser at 1,280 pixels wide and at 320
pixels wide, on all 16 screens. A script checked these things on every
screen:

- No sideways scrolling of the page.
- One main heading, and no skipped heading levels.
- Text contrast of at least 4.5 to 1.
- A name for every button, link, and box.
- Buttons and boxes at least 24 pixels high.
- A dialog that takes the focus, closes with the Escape key, and puts the
  focus back on the button that opened it.

All three pass. A person still has to check each mockup with a screen
reader, at 200% text size, and in the Windows high contrast setting. The
chosen direction gets those checks in phase 1.

### Screens that are not in the mockups

The mockups leave out the calendar, organizations, the import screen for
files, grid entry, and the settings screens. Those follow the direction
you choose.

### Conclusion

The direction is chosen: A, with parts of B and C. Open the three files
to see where each part comes from. The [app plan](../app-plan.md)
describes what is built and in which order.

### Additional resources

- [TrackMaster app plan](../app-plan.md)
- [Redesign overview](../redesign-overview.md)
- [Documentation index](../README.md)

[Back to project README](../../README.md)
