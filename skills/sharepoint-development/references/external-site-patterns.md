<!--
This file is part of TrackMaster
skills/sharepoint-development/references/external-site-patterns.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-14
Last Modified: 2026-12-15
Summary: Optional University of Michigan look for public websites, from the Depression Center's public website, with tested color contrast and accessible parts.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: Depression Center external website UI patterns

This page is part of the [SharePoint development skill](../SKILL.md). Read it
before you build a public website in the University of Michigan (U-M) look that the
Depression Center uses. UI means user interface: the part of a website that a person
sees and uses. The main page explains the labels (Constraint, Default, Observation,
Not tested). For a site that only people at the university use, read
[U-M Automators Anonymous UI patterns](internal-site-patterns.md), or
[Internal app patterns](internal-app-patterns.md) for a tool that they work in every
day.

These patterns are optional. The person who uses this skill decides whether to
follow them, change them, or ignore them. The project's accessibility rules, in
[AGENTS.md](../../../AGENTS.md) and the
[accessibility skill](../../accessibility/SKILL.md), apply in every case.

In a label on this page, "Depression Center" means the reference site: the
Depression Center's public website for its open source code, listed under
[Additional resources](#additional-resources). "WCAG" means the Web Content
Accessibility Guidelines, version 2.2. Where the reference site has an accessibility
problem, this page gives the safer pattern.

### Scope

- **Default.** Use these patterns for a public website, one that anyone can open
  without signing in.
- **Default (Depression Center).** The look is a dark navy page with light text,
  maize for emphasis, serif headlines, and monospace labels. The page opens with a
  hero: a large first section with the headline.
- **Default.** Copy the patterns, not the reference site's words, pictures, logo,
  or analytics script. A public site that wants analytics needs a privacy review.

### On a SharePoint page

- **Constraint (Microsoft Learn).** SharePoint Online has no public websites. Build
  a public website outside SharePoint, such as a static site. Use these patterns on
  a SharePoint page only when the page must match a public site.
- **Constraint.** A modern page shows SharePoint's own bars around the app. Leave out
  this page's header, skip link, and footer there.
- **Default.** Start every CSS rule with the app's element, such as `.ext-site`, and
  never style `html`, `body`, `a`, or `*`, which would change SharePoint's own
  links. Start the app's headings one level below the page's title.
- **Constraint (Microsoft Learn).** A web part is as wide as its column. Only a
  communication site has a full-width section, for web parts that support it.
- **Default.** Use a container query (`@container`), which measures the app, not
  the window.
- **Constraint (Microsoft Learn).** A script runs only from the site's own host or
  from a host that a SharePoint administrator adds to the trusted script sources.
- **Observation (2026-12, one test site).** A style sheet in Site Assets loads on a
  modern page, also with `?csp=enforce`.
- **Not tested.** Whether a modern page loads a style sheet or font from another
  host. Serve both from the site, as [Fonts and tokens](#fonts-and-tokens) says.
- **Not tested.** Whether the Modern Script Editor web part can go in a full-width
  section. Draw the dark look as a padded box on a light page.
- **Not tested.** The samples on a SharePoint page, and in Firefox and Safari. They
  work together in Chromium on a plain page. Leave out the address change on
  SharePoint, because a modern page has navigation code of its own.

### Colors

The reference site keeps its colors as design tokens: named values written as CSS
variables. Navy `#00274C` and maize `#FFCB05` are the university's blue and maize.

| Token | Value | Use |
|---|---|---|
| `--navy` | `#00274C` | Every other section, the header, and the panel's header |
| `--navy-deep` | `#001830` | The page |
| `--navy-mid` | `#003366` | Table rows, and the space of a picture that has not loaded |
| `--maize` | `#FFCB05` | The eyebrow, the emphasized phrase, numbers, links, focus outlines, and primary buttons |
| `--maize-dark` | `#E6B800` | The right end of the maize band on featured cards |
| `--maize-glow` | Maize at 18% | The fill of a control under the pointer |
| `--white` | `#FFFFFF` | Headlines and headings |
| `--off-white` | `#F0F4F8` | Body text |
| `--slate-light` | `#C5D3DF` | Text in cards, and descriptions |
| `--slate` | `#8BA3BC` | Small labels, the count, the footer, and hint text |
| `--card-bg` | `#0A1E35` | Cards, the search box, and the panel |
| `--card-border` | Maize at 15% | Lines between sections and around cards. Decoration only. |
| `--tag-bg` | Maize at 10% | Tag buttons |
| `--control-edge` | `#8BA3BC`, the same as slate | The edge of a search box, a tag, or a link button |

### Contrast

- **Constraint (WCAG).** Text needs a contrast ratio of 4.5:1, and large text (24
  px, or 18.66 px bold) 3:1. The edge of a control, a focus outline, and an icon
  that means something need 3:1 against the colors next to them.
- **Default.** Use maize only on the navy colors, because maize on white fails.
  Draw the edge of every control in `--control-edge`, and keep `--card-border` for
  decoration. The reference site draws control edges in faint maize, which fails.
- **Default (Depression Center).** The glows and grid lines in the hero are
  decoration. On their lightest point, `#0A2F4D`, slate is 5.28:1, slate light
  9.01:1, maize 9.03:1, and white 13.75:1.

The ratios use the WCAG formula for relative luminance, rounded down to two
decimals. A color with transparency is shown as the solid color the browser draws.

| Text color | Background | Ratio | Result | Used for |
|---|---|---|---|---|
| Off-white `#F0F4F8` | Page `#001830` | 16.19:1 | Passes | Body text |
| White `#FFFFFF` | Page `#001830` | 17.89:1 | Passes | The headline and section headings |
| Maize `#FFCB05` | Page `#001830` | 11.75:1 | Passes | The eyebrow, the emphasized phrase, numbers, labels, and links |
| Slate light `#C5D3DF` | Page `#001830` | 11.72:1 | Passes | The sentences in the hero |
| Slate `#8BA3BC` | Page `#001830` | 6.87:1 | Passes | Number labels, the count, and the footer |
| White `#FFFFFF` | Navy `#00274C` | 15.05:1 | Passes | Headings in navy sections, and the panel's title |
| Maize `#FFCB05` | Navy `#00274C` | 9.89:1 | Passes | The site title, and the secondary button |
| Slate light `#C5D3DF` | Navy `#00274C` | 9.86:1 | Passes | The organization name, header icons, and the close button |
| Slate `#8BA3BC` | Navy `#00274C` | 5.78:1 | Passes | Small labels in navy sections |
| White `#FFFFFF` | Card `#0A1E35` | 16.79:1 | Passes | Titles of featured cards |
| Off-white `#F0F4F8` | Card `#0A1E35` | 15.20:1 | Passes | Text in the search box |
| Maize `#FFCB05` | Card `#0A1E35` | 11.03:1 | Passes | Card titles |
| Slate light `#C5D3DF` | Card `#0A1E35` | 11.00:1 | Passes | Card text, link buttons, and panel text |
| Slate `#8BA3BC` | Card `#0A1E35` | 6.45:1 | Passes | Summaries, and hint text in the search box |
| Off-white `#F0F4F8` | Navy mid `#003366` | 11.40:1 | Passes | Table rows |
| Navy deep `#001830` | Maize `#FFCB05` | 11.75:1 | Passes | The primary button, the badge, and the skip link |
| Navy deep `#001830` | White `#FFFFFF` | 17.89:1 | Passes | The primary button under the pointer |
| Maize `#FFCB05` | Tag fill `#232F30` (maize at 10% on card) | 9.07:1 | Passes | Tag buttons |
| Maize `#FFCB05` | Glow `#363D2C` (maize at 18% on card) | 7.41:1 | Passes | Tags and link buttons under the pointer |
| Maize `#FFCB05` | Glow `#2E453F` (maize at 18% on navy) | 6.76:1 | Passes | Header icons, the secondary button, and the close button under the pointer |
| Gray `#CCCCCC` | Page `#001830` | 11.14:1 | Passes | Slate, when the person asks for more contrast |
| Gray `#CCCCCC` | Navy `#00274C` | 9.37:1 | Passes | Slate in navy sections, with more contrast |
| Gray `#CCCCCC` | Card `#0A1E35` | 10.46:1 | Passes | Slate in cards, with more contrast |
| Maize `#FFCB05` | White `#FFFFFF` | 1.52:1 | Fails | Never use it as text |

| Edge or outline | Next to | Ratio | Result | Used for |
|---|---|---|---|---|
| Card border `#2F382E` (maize at 15% on card) | Page `#001830` | 1.47:1 | Fails | The edge of the reference site's search box |
| Card border `#2F382E` | Card `#0A1E35` | 1.38:1 | Fails | The edge of the reference site's link buttons on a card |
| Tag border `#4F4E27` (maize at 20% on the tag fill) | Card `#0A1E35` | 1.96:1 | Fails | The edge of the reference site's tags |
| Card `#0A1E35` | Page `#001830` | 1.06:1 | Fails | The fill of the search box alone |
| Slate `#8BA3BC` | Page, card, or navy | 5.78:1 or more | Passes | `--control-edge`, as the text table shows |
| Slate `#8BA3BC` | Tag fill `#232F30` | 5.30:1 | Passes | The edge of a tag |
| Slate `#8BA3BC` | Glow `#363D2C` | 4.33:1 | Passes | The edge of a tag or link button under the pointer |
| Gray `#CCCCCC` | Page, navy, or card | 9.37:1 or more | Passes | `--control-edge`, with more contrast |
| Maize `#FFCB05` | Page, navy, or card | 9.89:1 or more | Passes | Focus outlines, and the edges of the buttons |
| White `#FFFFFF` | Page `#001830` | 17.89:1 | Passes | The primary button under the pointer |

### Fonts and tokens

- **Default (Depression Center).** The fonts are IBM Plex Sans for body text, DM
  Serif Display for the headline and headings, and Space Mono for short labels,
  numbers, tags, and buttons. List common fallback fonts after each, as the tokens
  below do.
- **Default.** Serve the font files from the site itself, with `@font-face` and
  `font-display: swap`. A font service such as Google Fonts receives each visitor's
  network address. The fonts' SIL Open Font License allows serving them yourself.
- **Default.** Keep text at 0.75rem (12 px) or larger. Use capitals and the
  monospace font only for labels of a few words. Put the tokens on `<body>` on a
  static site, or on the app's element on a SharePoint page.
- **Constraint (browser).** Any `display` rule, such as `display: flex` on a card,
  replaces the browser's rule that hides an element marked `hidden`. Add a rule for
  `[hidden]`, which the reference site lacks.
- **Default.** Underline links in running text, because maize and slate light have
  almost the same brightness. Titles, buttons, and rows of links need none.

```css
/* Depression Center look. Every rule starts with .ext-site. */
.ext-site {
    --navy: #00274C; --navy-deep: #001830; --navy-mid: #003366;
    --maize: #FFCB05; --maize-dark: #E6B800; --maize-glow: rgba(255, 203, 5, 0.18);
    --white: #FFFFFF; --off-white: #F0F4F8; --slate: #8BA3BC; --slate-light: #C5D3DF;
    --card-bg: #0A1E35; --tag-bg: rgba(255, 203, 5, 0.10);
    --card-border: rgba(255, 203, 5, 0.15);   /* Decoration only, never the edge of a control */
    --control-edge: var(--slate);             /* 3:1 or more against every background here */
    --radius: 4px; --radius-lg: 8px;
    --sans: 'IBM Plex Sans', system-ui, 'Segoe UI', Roboto, Arial, sans-serif;
    --serif: 'DM Serif Display', Georgia, 'Times New Roman', serif;
    --mono: 'Space Mono', Consolas, Menlo, 'Courier New', monospace;
    container-type: inline-size;              /* Lets @container measure the app, not the window */
    background: var(--navy-deep); color: var(--off-white); font-family: var(--sans); line-height: 1.5;
}
/* Width includes padding and border, so a box set to 100% wide never sticks out. */
.ext-site *, .ext-site *::before, .ext-site *::after { box-sizing: border-box; }
.ext-site [hidden] { display: none !important; }
.ext-site a { color: var(--maize); text-decoration: underline; }
```

### Focus, motion, and contrast settings

- **Default.** Draw a focus outline with `:focus-visible` on every link, button, and
  box, the search box too. Give a control that looks borderless a transparent
  border, so that a Windows contrast theme shows where it is.
- **Default (Depression Center).** The first element is a skip link to
  `<main id="main-content">`, out of view until it has focus. The class `sr-only`
  hides text on the screen and keeps it for screen readers.
- **Constraint (browser).** `prefers-contrast` takes `no-preference`, `more`,
  `less`, or `custom`. Use `more`. The reference site asks for `high`, which never
  matches.
- **Default.** When the person asks for less motion, run each animation once and
  briefly, and turn off transitions and smooth scrolling.

```css
.ext-site a:focus-visible, .ext-site button:focus-visible, .ext-site input:focus-visible { outline: 2px solid var(--maize); outline-offset: 2px; }
.ext-site .skip-link { position: absolute; top: -60px; left: 16px; z-index: 9999; padding: 10px 20px; background: var(--maize); color: var(--navy-deep); font-weight: 700; }
.ext-site .skip-link:focus { top: 16px; }
.ext-site .sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) {
    .ext-site *, .ext-site *::before, .ext-site *::after {
        animation-duration: 0.01ms !important; animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important; scroll-behavior: auto !important;
    }
}
@media (prefers-contrast: more) {
    .ext-site { --card-border: rgba(255, 255, 255, 0.4); --slate-light: #FFFFFF; --slate: #CCCCCC; }
}
```

### Page layout

- **Default (Depression Center).** Content is up to 1200 px wide and centered, in
  sections that alternate between navy deep and navy. Paragraphs stay under about
  70 characters wide. Grids become one column below 640 px, as SharePoint's do.
- **Constraint (WCAG).** Content must fit a window 320 px wide without scrolling
  sideways. Write a grid column as `minmax(min(300px, 100%), 1fr)`, not
  `minmax(300px, 1fr)`, which cuts off the reference site's cards.
- **Default.** Keep the header at the top of the window only when the window is at
  least 641 px wide and 600 px tall, so that at 200% zoom it cannot hide the
  element that has focus.
- **Default.** Write a unit's vision and mission as a description list, `<dl>`. A
  grid with a fixed column, such as an about section, needs a container query.

```css
.ext-site .about-inner { display: grid; grid-template-columns: 1fr 320px; gap: 56px; }
/* Put this block at the end of the style sheet, after the rules it changes. */
@container (max-width: 640px) {
    .ext-site .about-inner { grid-template-columns: 1fr; }
}
```

### Header and footer

- **Default (Depression Center).** The logo, the organization name, and the site
  title are one link to the home page. Each icon link at the right is 40 by 40 px,
  with an `aria-label` and the same `title`, and its icon has `aria-hidden="true"`.
- **Default.** Give the logo empty alternative text when the organization name is
  next to it. Open other sites in the same tab, or say "(opens in a new tab)".
- **Default (Depression Center).** The footer has a row of links and the line "©",
  the year the site is built, "The Regents of the University of Michigan", and the
  unit's name as a link. Hide the `|` before the unit's name from screen readers.

```html
<a class="skip-link" href="#main-content">Skip to main content</a>
<header class="site-header">
    <a class="header-logo" href="./">
        <img src="images/logo.png" alt="" width="44" height="44">
        <span class="header-logo-text"><span class="org">Example Center</span> <span class="title">Research Tools</span></span>
    </a>
    <nav class="header-nav" aria-label="Other sites">
        <a href="https://example.org/" aria-label="Example Center home page" title="Example Center home page">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
        </a>
    </nav>
</header>

<footer class="site-footer">
    <nav class="footer-links" aria-label="Footer"><a href="https://example.org/">Example Center</a> <a href="https://example.org/videos">Video library</a></nav>
    <p class="copyright">&copy; 2026 The Regents of the University of Michigan <span aria-hidden="true">|</span> <a href="https://example.org/">Example Center</a></p>
</footer>
```

```css
.ext-site .site-header { display: flex; align-items: center; gap: 16px; padding: 14px 24px; border-bottom: 1px solid var(--card-border); background: var(--navy); }
.ext-site .header-logo { display: flex; flex: 1; align-items: center; gap: 12px; text-decoration: none; }
.ext-site .header-logo-text { display: flex; flex-direction: column; }
.ext-site .header-logo-text .org { color: var(--slate-light); font-family: var(--mono); font-size: 0.75rem; text-transform: uppercase; }
.ext-site .header-logo-text .title { color: var(--maize); font-family: var(--serif); font-size: 1.1rem; }
.ext-site .header-nav a { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border: 1px solid transparent; color: var(--slate-light); }
.ext-site .header-nav a:hover { background: var(--maize-glow); color: var(--maize); }
@media (min-width: 641px) and (min-height: 600px) {
    .ext-site .site-header { position: sticky; top: 0; z-index: 100; }
}
.ext-site .site-footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px 24px; padding: 24px; }
.ext-site .footer-links { display: flex; flex-wrap: wrap; gap: 16px; }
.ext-site .site-footer a, .ext-site .copyright { color: var(--slate); font-size: 0.8rem; }
```

### Hero and section headings

- **Default (Depression Center).** The hero has an eyebrow (small maize monospace
  capitals after a short line), a white serif headline with one maize phrase inside
  `<em>`, one or two sentences, and an optional list of numbers. Each later section
  starts with a section label, like the eyebrow without the line, and a heading.
- **Default.** Leave labels readable for screen readers unless a label repeats its
  heading, and leave out the `//` that the reference site puts before some labels.

```html
<section class="hero" aria-labelledby="example-hero-heading">
    <p class="eyebrow">Research tools, University of Michigan</p>
    <h1 id="example-hero-heading">Tools that <em>speed up</em> research.</h1>
    <p class="hero-desc">One or two sentences that say what the site offers and who it is for.</p>
</section>
```

```css
.ext-site .eyebrow, .ext-site .section-label { display: flex; align-items: center; gap: 8px; color: var(--maize); font-family: var(--mono); font-size: 0.75rem; letter-spacing: 0.2em; text-transform: uppercase; }
.ext-site .eyebrow::before { content: ''; flex: 0 0 32px; height: 1px; background: var(--maize); }
.ext-site .hero h1, .ext-site .section-heading { color: var(--white); font-family: var(--serif); font-weight: 400; }
.ext-site .hero h1 { margin: 0; font-size: clamp(2rem, 5cqi, 3.5rem); line-height: 1.15; }   /* cqi follows the app's width */
.ext-site .hero h1 em { color: var(--maize); }
.ext-site .hero-desc { max-width: 640px; color: var(--slate-light); }
```

### Cards, tags, and buttons

- **Default (Depression Center).** Items show as a grid of cards with a maize
  monospace title, one or two sentences, tags, and link buttons. A featured card
  adds a picture with empty alternative text, a 3 px maize band at the top, a
  "Featured" badge, and a white serif title.
- **Default.** Build the grid as `<ul role="list">`, because Safari does not report
  a list without bullets to VoiceOver otherwise.
- **Default (Depression Center).** A card's title links to the item's own page, and
  a plain click on it opens the details panel, so the page works with scripts off.
  When an item has no page, the title is a button.
- **Default (Depression Center).** Each tag is a button that puts the tag into the
  search box and moves focus there. Its hidden text comes first, such as "Show
  studies tagged sleep".
- **Constraint (WCAG).** The name of a link or button contains its visible words.
  Put hidden text after the visible word, as in
  `<a class="link-button" href="...">Code<span class="sr-only"> of the sleep study</span></a>`.
- **Constraint (WCAG).** A target needs at least 24 by 24 px. Give tags a minimum
  height of 24 px, link buttons 32 px, and buttons 44 px.

```css
.ext-site .card-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 16px; padding: 0; list-style: none; }
.ext-site .card { position: relative; display: flex; flex-direction: column; gap: 10px; padding: 20px; border: 1px solid var(--card-border); border-radius: var(--radius-lg); background: var(--card-bg); }
.ext-site .card h3 { margin: 0; color: var(--maize); font-family: var(--mono); font-size: 0.9rem; }
.ext-site .card p { margin: 0; color: var(--slate-light); font-size: 0.85rem; }
/* The title is a link, or a button when the item has no page of its own. */
.ext-site .card-title { padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; text-decoration: none; cursor: pointer; }
.ext-site .card-title:hover { text-decoration: underline; }
.ext-site .card--featured { overflow: hidden; }
.ext-site .card--featured::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: linear-gradient(90deg, var(--maize), var(--maize-dark)); }
.ext-site .card--featured h3 { color: var(--white); font-family: var(--serif); font-size: 1.15rem; }
.ext-site .badge { position: absolute; top: 12px; right: 12px; padding: 3px 8px; background: var(--maize); color: var(--navy-deep); font-family: var(--mono); font-size: 0.75rem; }
.ext-site .tags { display: flex; flex-wrap: wrap; gap: 8px; }
.ext-site .tag, .ext-site .link-button, .ext-site .btn-primary, .ext-site .btn-secondary {
    display: inline-flex; align-items: center; border: 1px solid var(--control-edge); border-radius: var(--radius);
    font-family: var(--mono); font-size: 0.75rem; text-decoration: none; cursor: pointer;
}
.ext-site .tag { min-height: 24px; padding: 2px 8px; background: var(--tag-bg); color: var(--maize); }
.ext-site .link-button { min-height: 32px; padding: 4px 10px; color: var(--slate-light); text-transform: uppercase; }
.ext-site .tag:hover, .ext-site .link-button:hover { background: var(--maize-glow); color: var(--maize); }
.ext-site .btn-primary, .ext-site .btn-secondary { min-height: 44px; padding: 10px 20px; border: 2px solid var(--maize); font-weight: 700; text-transform: uppercase; }
.ext-site .btn-primary { background: var(--maize); color: var(--navy-deep); }
.ext-site .btn-primary:hover { border-color: var(--white); background: var(--white); }
.ext-site .btn-secondary { background: transparent; color: var(--maize); }
.ext-site .btn-secondary:hover { background: var(--maize-glow); }
.ext-site .search-input { width: 100%; max-width: 380px; min-height: 40px; padding: 8px 12px; border: 1px solid var(--control-edge); border-radius: var(--radius); background: var(--card-bg); color: var(--off-white); font: inherit; }
.ext-site .search-input::placeholder, .ext-site .count { color: var(--slate); }
```

### Search and count

- **Default (Depression Center).** The search box filters the cards as the person
  types, using each card's lowercase `data-search` text. The count is a live region,
  which a screen reader reads aloud without moving focus.
- **Default.** Give the search box one visible label. Write the count for one item
  and for several, such as "1 study" and "Showing 1 of 3 studies", and change it
  400 milliseconds after the last key. When nothing matches, say what to do next.
- **Default.** Build cards with `textContent`, never markup, and link only to a full
  `https://` address.

```html
<div class="filter-bar" role="search">
    <label for="example-search">Search studies</label>
    <input type="search" id="example-search" class="search-input" autocomplete="off">
    <p class="count" aria-live="polite" aria-atomic="true"></p>
</div>
<ul class="card-grid" role="list"></ul>
<p class="empty-state" hidden>No studies match your search. Try a shorter word, or clear the search box.</p>
```

```js
// Returns the address only when it is a full https:// address, so that a value
// from data such as javascript:alert(1) never becomes a link.
function linkAddress(value) {
    try { var url = new URL(String(value)); } catch (error) { return null; }
    return url.protocol === 'https:' ? url.href : null;
}

// Makes an element with an optional class and text. Text never becomes markup.
function makeElement(tagName, className, text) {
    var element = document.createElement(tagName);
    if (className) { element.className = className; }
    if (text !== undefined) { element.textContent = text; }
    return element;
}

// Builds one card from one item, such as { id: 'sleep', title: 'Sleep study',
// summary: 'One sentence.', address: 'https://example.org/studies/sleep', tags: ['sleep'] }.
function buildCard(item) {
    if (typeof item.title !== 'string' || item.id === undefined) { throw new Error('An item has no title or no ID.'); }
    var tags = item.tags || [];
    var address = linkAddress(item.address);
    var card = makeElement('li', 'card');
    var title = makeElement(address ? 'a' : 'button', 'card-title', item.title);
    var tagRow = makeElement('div', 'tags');
    card.setAttribute('data-search', [item.title, item.summary || ''].concat(tags).join(' ').toLowerCase());
    title.setAttribute('data-id', String(item.id));
    if (address) { title.href = address; } else { title.type = 'button'; }
    card.appendChild(makeElement('h3')).appendChild(title);
    card.appendChild(makeElement('p', '', item.summary || ''));
    tags.forEach(function (tag) {
        var button = tagRow.appendChild(makeElement('button', 'tag'));
        button.type = 'button';
        button.setAttribute('data-tag', String(tag));
        button.appendChild(makeElement('span', 'sr-only', 'Show studies tagged '));
        button.appendChild(document.createTextNode(String(tag)));
    });
    card.appendChild(tagRow);
    return card;
}

// Returns the count as a person would write it, for one item and for several.
function countText(shown, total) {
    var noun = total === 1 ? 'study' : 'studies';
    if (shown === total) { return total + ' ' + noun; }
    if (shown === 0) { return 'No studies match your search'; }
    return 'Showing ' + shown + ' of ' + total + ' ' + noun;
}

// Connects the search box, the tags, the count, and the message for no matches inside root.
function connectSearch(root) {
    var input = root.querySelector('.search-input');
    var timer = null;
    function run() {
        var term = input.value.toLowerCase().trim();
        var cards = root.querySelectorAll('.card-grid .card');
        var shown = 0;
        Array.prototype.forEach.call(cards, function (card) {
            card.hidden = term !== '' && (card.getAttribute('data-search') || '').indexOf(term) === -1;
            if (!card.hidden) { shown += 1; }
        });
        root.querySelector('.empty-state').hidden = shown !== 0;
        clearTimeout(timer);
        timer = setTimeout(function () { root.querySelector('.count').textContent = countText(shown, cards.length); }, 400);
    }
    input.addEventListener('input', run);
    root.addEventListener('click', function (event) {
        var tag = event.target.closest('.tag');
        if (!tag || !root.contains(tag)) { return; }
        input.value = tag.getAttribute('data-tag');
        run();
        input.focus();
    });
}
```

### Slide-out details panel

- **Default (Depression Center).** A plain click on a card's title opens a panel
  that slides in from the right, up to 600 px wide, over a dark layer. A click with
  Ctrl, Shift, or the middle button opens the item's own page.
- **Default.** Build the panel from a `<dialog>` opened with `showModal()`, so the
  browser makes the rest of the page inert, keeps Tab inside, and closes it on
  Escape. `aria-modal` alone does not stop the keyboard.
- **Default.** Move focus to the close button on opening, and back to the title in
  the dialog's `close` event, which runs after every way of closing. Do not make the
  panel a live region, and fill it with `textContent`. On a static site, change the
  page address while the panel is open, so that Back closes it.

```html
<dialog class="panel" aria-labelledby="example-panel-title">
    <div class="panel-inner">
        <div class="panel-header">
            <h2 class="panel-title" id="example-panel-title">Details</h2>
            <button type="button" class="panel-close" aria-label="Close details"><svg width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true" focusable="false"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
        </div>
        <div class="panel-body"></div>
    </div>
</dialog>
```

```css
.ext-site .panel { width: min(600px, 100%); max-width: none; height: 100%; max-height: none; margin: 0 0 0 auto; padding: 0; border: 0;
    border-left: 1px solid var(--control-edge); background: var(--card-bg); color: var(--slate-light); }
.ext-site .panel[open] { animation: ext-panel-in 0.3s ease-out; }
@keyframes ext-panel-in { from { transform: translateX(100%); } to { transform: none; } }
.ext-site .panel::backdrop { background: rgba(0, 0, 0, 0.65); }
/* The inner part fills the panel, so a click on the panel itself is a click on the dark layer. */
.ext-site .panel-inner { height: 100%; overflow-y: auto; overscroll-behavior: contain; }
.ext-site .panel-header { position: sticky; top: 0; display: flex; gap: 12px; padding: 16px 20px; background: var(--navy); }
.ext-site .panel-title { flex: 1; margin: 0; color: var(--white); font-family: var(--serif); font-weight: 400; }
.ext-site .panel-close { width: 40px; height: 40px; border: 1px solid transparent; background: none; color: var(--slate-light); cursor: pointer; }
.ext-site .panel-close:hover { background: var(--maize-glow); color: var(--maize); }
.ext-site .panel-body { padding: 20px; }
```

```js
// Connects the panel inside root. Returns a function that opens it for one item.
function connectPanel(root) {
    var panel = root.querySelector('.panel');
    var body = panel.querySelector('.panel-body');
    var closeButton = panel.querySelector('.panel-close');
    var returnTo = null;
    closeButton.addEventListener('click', function () { panel.close(); });
    panel.addEventListener('click', function (event) { if (event.target === panel) { panel.close(); } });
    // Runs after the close button, a click on the dark layer, and Escape.
    panel.addEventListener('close', function () {
        if (returnTo && document.contains(returnTo)) { returnTo.focus(); }
        returnTo = null;
    });
    return function openPanel(item, trigger) {
        returnTo = trigger;
        panel.querySelector('.panel-title').textContent = item.title;
        body.textContent = '';
        body.appendChild(makeElement('p', '', item.summary || ''));
        var address = linkAddress(item.address);
        if (address) { body.appendChild(makeElement('a', '', 'Open the full page')).href = address; }
        if (!panel.open) { panel.showModal(); }
        closeButton.focus();
    };
}

// Draws a card for each item, in the shape buildCard shows, inside root (the element with
// the class ext-site), and connects the search and the panel.
function startDirectory(root, items) {
    var list = root.querySelector('.card-grid');
    var itemsById = new Map();
    list.textContent = '';
    items.forEach(function (item) { itemsById.set(String(item.id), item); list.appendChild(buildCard(item)); });
    root.querySelector('.count').textContent = countText(items.length, items.length);
    connectSearch(root);
    var openPanel = connectPanel(root);
    // A plain click opens the panel. Any other click opens the item's own page, as a link does.
    list.addEventListener('click', function (event) {
        var title = event.target.closest('.card-title');
        var item = title && itemsById.get(title.getAttribute('data-id'));
        if (!item || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) { return; }
        event.preventDefault();
        openPanel(item, title);
    });
}
```

### Light set for knowledge base pages

- **Observation (Depression Center).** The reference site's second style sheet,
  `um-style.css`, has the colors of the Depression Center's knowledge base pages: a
  white page `#FEFFFF`, navy text, maize primary buttons, and navy links that turn
  maize on navy under the pointer or focus.
- **Default.** Use the light set for a page that must match those pages. Give links
  in the navigation bar the page white, `#FEFFFF`, because `um-style.css` sets
  them blue on blue, and use one of its two blues everywhere. Never use maize
  as text, an outline, or the only edge of a control on white: give a maize button a
  navy border, and draw focus outlines in navy, or in maize in the navigation bar.

| Color | On | Ratio | Needed | Result | Used for |
|---|---|---|---|---|---|
| Navy `#00274C` | Page `#FEFFFF` | 15.03:1 | 4.5:1 | Passes | Text, headings, links, focus outlines, and the border of a maize button |
| Maize `#FFCB05` | Navy `#00274C` | 9.89:1 | 4.5:1 | Passes | A link under the pointer or with focus |
| Navy `#00274C` | Maize `#FFCB05` | 9.89:1 | 4.5:1 | Passes | Text on primary and action buttons, and the navy border against the maize fill |
| Page white `#FEFFFF` | Blue `#174492` | 9.20:1 | 4.5:1 | Passes | The secondary button, links in the navigation bar of the sample below, and blue links on the page |
| Page white `#FEFFFF` | Blue `#174992` | 8.71:1 | 4.5:1 | Passes | The navigation bar, and a highlighted row |
| Blue `#174492` | Blue `#174992` | 1.05:1 | 4.5:1 | Fails | Links in the navigation bar, as `um-style.css` sets them |
| Page white `#FEFFFF` | Navy `#00274C` | 15.03:1 | 4.5:1 | Passes | A selected button, and buttons and navigation bar links under the pointer or with focus |
| Navy `#00274C` | Green gray `#75988D` | 4.75:1 | 4.5:1 | Passes | The action button under the pointer |
| Dark gray `#373D40` | Page `#FEFFFF` | 11.00:1 | 4.5:1 | Passes | Topic descriptions |
| Maize `#FFCB05` | Page `#FEFFFF` | 1.51:1 | 4.5:1 | Fails | Never use it as text, as an outline, or as the only edge of a button |
| Green gray `#75988D` | Page `#FEFFFF` | 3.16:1 | 3:1 | Passes | The edge of the action button under the pointer |
| Maize `#FFCB05` | Blue `#174492` | 6.05:1 | 3:1 | Passes | A focus outline in the navigation bar. On `#174992` it is 5.73:1. |
| Navy `#00274C` | Blue `#174492` | 1.63:1 | 3:1 | Fails | A navy focus outline in the navigation bar. On `#174992` it is 1.72:1. |

```css
/* The light set: the same university colors on a white page. */
.ext-site-light { --page: #FEFFFF; --navy: #00274C; --maize: #FFCB05; --blue: #174492; background: var(--page); color: var(--navy); }
.ext-site-light a { color: var(--navy); text-decoration: underline; }
.ext-site-light a:hover, .ext-site-light a:focus-visible { background: var(--navy); color: var(--maize); }
.ext-site-light :focus-visible { outline: 2px solid var(--navy); outline-offset: 2px; }
.ext-site-light .navbar { background: var(--blue); }
.ext-site-light .navbar a { color: var(--page); }
.ext-site-light .navbar :focus-visible { outline-color: var(--maize); }
.ext-site-light .btn-primary { border: 2px solid var(--navy); background: var(--maize); color: var(--navy); }
/* Each button sets its text color under the pointer too, or the link rule above makes it maize. */
.ext-site-light .btn-primary:hover { background: var(--page); color: var(--navy); }
.ext-site-light .btn-secondary { border: 2px solid var(--blue); background: var(--blue); color: var(--page); }
.ext-site-light .btn-secondary:hover { border-color: var(--navy); background: var(--navy); color: var(--page); }
```

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [U-M Automators Anonymous UI patterns](internal-site-patterns.md), for internal sites
- [Accessibility skill](../../accessibility/SKILL.md)
- [The reference site, the Depression Center's public website for its open source code](https://code.depressioncenter.org/)
- [Contrast (minimum), WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [Non-text contrast, WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [Relative luminance, the formula for the ratios](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance)
- [Label in name, WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html)
- [Target size (minimum), WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [Reflow, WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- [Dialog (modal) pattern, ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [prefers-contrast, Media Queries Level 5](https://www.w3.org/TR/mediaqueries-5/#prefers-contrast)
- [Support for Content Security Policy (CSP) in SharePoint Online](https://learn.microsoft.com/en-us/sharepoint/dev/spfx/content-securty-policy-trusted-script-sources)
- [SharePoint Online public websites to be discontinued](https://learn.microsoft.com/troubleshoot/sharepoint/sites/public-websites-be-discontinued)
- [Use web parts with the full-width column](https://learn.microsoft.com/sharepoint/dev/spfx/web-parts/basics/use-web-parts-full-width-column)
- [SharePoint grid and responsive design](https://learn.microsoft.com/sharepoint/dev/design/grid-and-responsive-design)
