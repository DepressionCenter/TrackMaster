<!--
This file is part of TrackMaster
docs/app/usage.md
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: How to use the parts of the TrackMaster app that work today.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## Use the app

[Back to project README](../../README.md)

This page is for anyone who opens the TrackMaster app, the new interface of
TrackMaster. It says how to move between screens, how to choose the text size,
the theme, and the colors, and how to leave full screen. The app is not finished. Most screens
open and say that they are not built yet, so you cannot look up or change a
record in it today. Site owners can already use two tools in it, List setup and
Site check.

### Open TrackMaster

Open the page that your site owner gave you. Its address ends in
`/SitePages/trackmaster.aspx`, unless the site owner gave it another name.
TrackMaster fills the whole window. You sign in to SharePoint as usual, and
TrackMaster needs no password of its own.

The window has three parts:

- **The sidebar**, on the left, has a button for each main screen. Its top
  shows the name TrackMaster and the name of your site.
- **The top bar** has your picture and your name at the right. Select your name
  to open your menu.
- **The screen** is the rest of the window. Its last line has the version and
  the build code, such as "Version 2.0-beta1, build 1a2b3c4d5e6f". The build
  code says exactly which copy of the app you have. Include this line when you
  report a problem.

### Move between screens

Select a button in the sidebar to open its screen.

- **More** has the screens you open less often, such as Organizations and
  Referrals. It also has a link to the
  [recycle bin](#restore-something-that-was-deleted).
- **Settings** has the tools for site owners. You see it only if you are a site
  owner.
- **Your browser's Back button** returns to the screen before.
- **A bookmark** works for each screen, because each one has its own address.
  You can also send the address to a colleague who can open the site.

A screen that is not ready says so, such as "This screen is not built yet. It
is planned for phase 3."

To make more room, select **Collapse sidebar** at the bottom of the sidebar. The
sidebar then shows its icons only. The name of a screen shows when you point at
its icon or move to it with the keyboard. Select **Expand sidebar** to show the
names again. TrackMaster keeps your choice for your next visit.

### Set up the lists

Only site owners have this screen. Select **Settings**, then **List setup**. It
creates TrackMaster's lists on the site, or adds what is missing.

1. Select **Check**. It shows what List setup would do, and changes nothing.
2. Select **Create or update lists**, and confirm.
3. Keep the page open until it finishes. You can open other screens of
   TrackMaster in the meantime.

[Set up the lists](how-to/set-up-the-lists.md) has every step, and says what to do
about each problem in the report.

### Check what works on your site

Only site owners have this screen. Select **Settings**, then **Site check**. It
tries what TrackMaster needs from your site and from Microsoft 365, and changes
nothing.

1. If you want to check the directory, type the email address of a colleague.
   TrackMaster shows you their details and does not keep them.
2. Select **Check**. This can take half a minute.
3. Read the result of each line.

| Result | What it means |
|---|---|
| Works | TrackMaster can use it. |
| Does not work | The line says what to do, and what TrackMaster does without it. |
| None | Your site or your account does not have it, and TrackMaster does not need it. For example, not every site has a Microsoft 365 group. |
| Not found | The directory has nobody with the address you typed. |
| Not checked | Something else has to come first. The line says what. |

A line about a calendar says how many events there are. It never shows what they
are about.

If the page reloads when you select Check, a message on the screen says so. Select
Check once more. SharePoint can reload the page while a request for a permission waits
for an administrator. After two reloads, TrackMaster stops asking, and the line about
the token says what to do.

### Restore something that was deleted

What people delete on your site goes to the site's recycle bin. It stays there for
93 days, unless somebody deletes it from the recycle bin too.

1. Select **More**, then **Recycle bin**. SharePoint's recycle bin opens in a new
   tab, and TrackMaster stays open in its own tab.
2. Select what you want back, then **Restore**. SharePoint puts it back where it
   was.
3. Go back to the tab with TrackMaster, and reload the page.

SharePoint decides what you see in the recycle bin. If you cannot find something,
ask a site owner to look for it.

### Change the text size

1. Select your name at the top right, then **Profile settings**.
2. Under **Text size**, move the slider. You can also select the small **A** for
   smaller text or the large **A** for larger text.

There are seven sizes, and everyone starts with **Medium**, the one in the middle.
The name of your size shows under the slider. TrackMaster changes at once, and there
is no Save button.

This changes the text and the icons next to it. To make everything larger, also the
pictures and the space, use the zoom of your browser. Press Ctrl and the plus sign, or Command and
the plus sign on a Mac.

### Choose a theme and colors

1. Select your name at the top right, then **Profile settings**.
2. Under **Theme**, choose the shapes you like. Calm is a plain page with thin
   lines. Layered has a tinted heading with an icon, and cards on a tinted page.
3. Under **Colors**, choose one of the eight color palettes. Each one works with
   both themes.

TrackMaster changes at once, and there is no Save button.

| Colors | Description | While your computer is in dark mode |
|---|---|---|
| Navy | Dark blue and gold | Changes to Night |
| Sky | Bright blue and gold | Changes to Night |
| Forest | Green and gold | Changes to Night |
| Plum | Purple and gold | Changes to Night |
| Slate | Gray and gold | Changes to Night |
| Night | Light text on dark blue | Stays the same |
| High contrast light | Black on white with strong lines | Changes to High contrast dark |
| High contrast dark | White and yellow on black | Stays the same |

Some computers turn on dark mode in the evening. To keep the colors you chose
all day, clear **Use dark colors when this computer does**.

Your choices are kept in the browser you are using, for this site. On another
computer, or in another browser, you choose them again. Nobody else sees them.

### Full screen

TrackMaster fills the window when it opens, and SharePoint's own bars are behind
it.

- **To see SharePoint's bars,** select **Exit full screen** at the bottom of the
  sidebar. If the window is low, scroll the sidebar to reach it.
- **To fill the window again,** select **Full screen** in the same place.

Your choice lasts until you close the browser tab.

SharePoint's Copilot button stays in view at the lower right. Select it to open
Copilot. When its chat opens at the right side of the page, TrackMaster gets
narrower so that you can use both. If the window has no room for both,
SharePoint's page shows until you close the chat.

### Edit the SharePoint page

Only site owners have this choice.

1. Select your name at the top right, then **Edit this page**. TrackMaster
   leaves full screen, and SharePoint opens the page for editing.
2. Make your change, then publish the page. TrackMaster shows in its place on
   the page.
3. Select **Full screen** at the bottom of the sidebar.

If TrackMaster cannot find SharePoint's Edit button, it says so. Close the
message, then select **Edit** in the bar at the top of the page.

### Use the keyboard

Everything in TrackMaster works with the keyboard. A line around a control shows
where you are.

| Key | What it does |
|---|---|
| Tab, and Shift + Tab | Moves to the next control, and to the one before |
| Enter | Opens a link or selects a button |
| Space | Selects a button, or checks and clears a check box |
| Up and Down arrows | Move through an open menu, and through the choices of a theme or a color |
| Arrow keys, Home, and End | On the text size slider, move by one size, or to the smallest or the largest size |
| Escape | Closes an open menu, or a message that is in front of the screen |

The first control of TrackMaster is **Skip to the screen**. It moves past the
sidebar and the top bar.

### Narrow windows and large text

In a narrow window, or when you make the page much larger, the sidebar becomes a
**Menu** button at the top left. Select it to open the list of screens, and
select **Close** or press Escape to close it. Full screen and Exit full screen
are at the bottom of that list.

### Messages you may see

| Message | What to do |
|---|---|
| "TrackMaster has no screen at this address." | The address has a mistake, or the screen has moved. Select **Go to Home**. |
| "Only site owners can open this screen." | Ask a site owner to do this task for you. Select **Go to Home**. |
| "TrackMaster is not set up on this site yet." | Ask a site owner to finish the setup. |
| "TrackMaster's lists are not on this site yet." or "This site is missing 3 lists." | Only site owners see this. Select **Open List setup**, then follow [Set up the lists](how-to/set-up-the-lists.md). |
| "Your browser did not keep this choice, so TrackMaster uses it only until you close this page." | Allow this site to store data in your browser, reload the page, then choose again. |
| A message that names a file, such as "TrackMaster could not load spdev.js" | Tell a site owner. The [install page](how-to/build-and-install-the-app.md#problems-when-the-app-starts) says what to check. |

If any other message shows again after you reload the page, contact your
administrator.

### Conclusion

You can now move around the app and make it comfortable to read. The screens for
people, consultations, events, and programs come in later phases, which the
[implementation plan](../implementation-plan.md#phases-at-a-glance) lists.

### Additional resources

- [TrackMaster app documentation](README.md)
- [Build and install the app](how-to/build-and-install-the-app.md)
- [Set up the lists](how-to/set-up-the-lists.md)
- [Implementation plan](../implementation-plan.md)
- [TrackMaster knowledge base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846):
  help for the TrackMaster that the center uses now.

[Back to project README](../../README.md)
