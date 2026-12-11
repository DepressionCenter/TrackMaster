<!--
This file is part of TrackMaster
skills/sharepoint-development/references/term-store.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Rules for reading the SharePoint term store, and term values on rows, from a browser script.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: term store

This page is part of the [SharePoint development skill](../SKILL.md). The term
store holds the term sets behind managed metadata columns: lists of terms that
many lists can share, often with terms inside terms. Read this page before you
write code that reads term sets, or that reads or saves a term on a row. The
labels (Constraint, Default, Observation, Not tested) are explained on the main
page. `request` is the function in [Requests in code](requests.md).

### Reading the term store

The term store has its own address on the site, under `/_api/v2.1/`. It answers
in the shape of Microsoft Graph: `value` for a collection, `@odata.nextLink` for
the next page, and property names that start with a small letter.

- **Observation (Sitenalyzer).** These requests work from a page with the person's
  own cookies. Sitenalyzer reads the term sets of a site this way:

  | Step | Address after the site address | What the answer has |
  |---|---|---|
  | 1. The ID of the site collection | `/_api/site?$select=Id` | `Id` |
  | 2. The term store | `/_api/v2.1/sites/<site collection ID>/termStore` | `id`, `defaultLanguageTag`, `languageTags` |
  | 3. Its groups | `.../termStore/groups` | `id`, `displayName`, `scope` |
  | 4. The term sets of a group | `.../termStore/groups/<group ID>/sets` | `id`, `localizedNames`, `description` |
  | 5. Every term of a term set | `.../termStore/sets/<set ID>/terms` | `id`, `labels`, and a link to the next page |
  | 6. The terms at the top of a term set | `.../termStore/sets/<set ID>/children` | The same |
  | 7. The terms inside a term | `.../termStore/sets/<set ID>/terms/<term ID>/children` | The same |

- **Constraint (Microsoft Learn, for Microsoft Graph).** There is no request for
  "every term set of the store". Go through the groups, or ask for one term set by
  its ID.
- **Observation (Sitenalyzer).** A group whose `scope` is `siteCollection` belongs
  to one site collection. Other groups belong to the whole tenant.
- **Default.** Put every ID through `encodeURIComponent` before it goes into the
  address, and check that it looks like a GUID.
- **Default.** Step 5 gives the terms without saying which term is inside which.
  Use steps 6 and 7 for that, and set a limit on how many of those requests one
  screen may send. A deep term set needs one request for each term that has terms
  inside it.
- **Default (Sitenalyzer).** Follow `@odata.nextLink` only while it stays on the
  same site's `/_api/`.
- **Default.** Read a term set once, and keep it for as long as the page is open.
  Term sets change rarely.

### The term set of a column

- **Observation (Sitenalyzer).** A managed metadata column names its term set in
  its definition. Read the column's `SchemaXml`. Its properties `TermSetId`,
  `AnchorId`, and `SspId` are the ID of the term set, the ID of the term that the
  column starts from, and the ID of the term store.
- **Default.** Take the term set from the column. Do not write a term set ID into
  code, because the ID is different on every tenant.

### Term values on a row

- **Observation (DataLaVista).** A column with one term arrives as an object with
  `Label`, `TermGuid`, and `WssId`. A column with several terms arrives as a list
  of such objects, or as `{ results: [...] }` in a verbose answer. Read all three
  shapes through one function.
- **Default.** Match a term by `TermGuid`, never by `Label`. A label can change,
  and two terms can have the same label.
- **Not tested.** For a column with one term, `Label` may hold a number in place
  of the term's text. When you see that, the term's text has to come from the
  term set you read, by `TermGuid`.
- **Not tested.** Saving a term on a row. Two forms to try on a test site:

  1. For one term, save the column as an object:
     `{ __metadata: { type: 'SP.Taxonomy.TaxonomyFieldValue' }, Label: 'Clinic', TermGuid: '<term ID>', WssId: -1 }`.
  2. For several terms, save text in the hidden text column that SharePoint makes
     next to each managed metadata column: `-1;#Clinic|<term ID>;#-1;#Lab|<term ID>`.

  Record what worked here, with the date.

### Changing the term store

- **Observation (Sitenalyzer).** A change through `/_api/v2.1/` works on some
  tenants. Others refuse it for a request made with browser cookies, with HTTP 403
  or a message about OAuth or `notAllowed`. Gluskin and Boa saw the same refusal
  for changes to files through `/_api/v2.1/`.
- **Observation (Sitenalyzer).** When that happens, Sitenalyzer sends the change
  through CSOM: a POST of XML to `/_vti_bin/client.svc/ProcessQuery`. It also
  creates a site collection's own term group only through CSOM, because the other
  route has no way to ask for it.
- **Default.** An app for everyday work reads the term store and does not change
  it. Leave changes to the term store to its own screen in SharePoint, or to a
  tool made for that, such as Sitenalyzer.
- **Default.** Never create a term group for the whole tenant from an app.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Requests in code](requests.md)
- [The term store in Microsoft Graph](https://learn.microsoft.com/graph/api/resources/termstore-store?view=graph-rest-1.0)
- [List the terms inside a term or a term set](https://learn.microsoft.com/graph/api/termstore-term-list-children?view=graph-rest-1.0)
