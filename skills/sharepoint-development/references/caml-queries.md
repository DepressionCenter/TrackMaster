<!--
This file is part of TrackMaster
skills/sharepoint-development/references/caml-queries.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: Rules for CAML queries sent to SharePoint Online from a browser script.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: CAML queries

This page is part of the [SharePoint development skill](../SKILL.md). CAML is
SharePoint's older query language, written as XML. Read this page before you send
a CAML query. The labels (Constraint, Default, Observation, Not tested) are
explained on the main page. `request` and `quoted` are the functions in
[Requests in code](requests.md).

Everything here is an **Observation (2026-08-02, Gluskin and Boa: one tenant,
verbose answers)** unless it says otherwise. None of it has been tried in
TrackMaster, Sitenalyzer, or DataLaVista.

### Cases that need CAML

- **Default.** Read rows with `/items` and `$filter`. It is simpler, and it gives
  a link to the next page.
- **Default.** Use CAML only for a question that `$filter` cannot ask. The one
  these projects have met is "rows where this person is one of several people in
  a column".

### Sending a query

A CAML query is a POST to `getitems`, so it needs a request digest although it
only reads.

```js
// Runs one CAML query against a list. listPath is such as /sites/example-site/Lists/Reviews.
async function camlQuery(site, listPath, viewXml) {
    var answer = await request(site, '/_api/web/GetList(@a)/getitems?@a=' + quoted(listPath), {
        method: 'POST',
        body: { query: { __metadata: { type: 'SP.CamlQuery' }, ViewXml: viewXml } }
    });
    if (!answer || !Array.isArray(answer.value)) {
        throw new Error('SharePoint answered the query without a list of rows.');
    }
    return answer.value;
}
```

- Put nothing after `getitems` in the address except the `@a` value. `$expand` is
  ignored there. `$select` replaces the columns named in the query. Name the
  columns in `<ViewFields>` only.
- **Not tested.** The `nometadata` answer of `getitems`, which the function above
  asks for. Gluskin and Boa read the verbose answer, `d.results`.

### Building the XML

- Replace `&`, `<`, `>`, `"`, and `'` in every value before it goes into the XML.
  Check that an ID is a whole number before it goes in.

  ```js
  // Returns text that is safe inside an XML value or attribute.
  function xmlText(value) {
      return String(value === null || value === undefined ? '' : value)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  ```

- `<And>` and `<Or>` take exactly two parts. For three or more conditions, put one
  pair inside the next, and never write three parts side by side.

  ```js
  // Joins conditions with And or Or, two at a time: A, B, C becomes <Or><Or>AB</Or>C</Or>.
  function camlJoin(operator, conditions) {
      if (!conditions.length) { throw new Error('camlJoin needs at least one condition.'); }
      return conditions.reduce(function (joined, next) {
          return '<' + operator + '>' + joined + next + '</' + operator + '>';
      });
  }
  ```

- A whole query, with made-up names:

  ```xml
  <View>
    <Query>
      <Where>
        <Eq>
          <FieldRef Name='Reviewers' LookupId='TRUE'/>
          <Value Type='Integer'><UserID/></Value>
        </Eq>
      </Where>
      <OrderBy><FieldRef Name='ID' Ascending='FALSE'/></OrderBy>
    </Query>
    <ViewFields>
      <FieldRef Name='ID'/><FieldRef Name='Title'/><FieldRef Name='Reviewers'/>
    </ViewFields>
    <RowLimit>500</RowLimit>
  </View>
  ```

### People and lookups

- `<Eq>` on a column with `LookupId='TRUE'` and a number matches a column that
  holds several people as "one of them is this person".
- `<Value Type='Integer'><UserID/></Value>` means the person who sends the query.
  It gave the same rows as that person's ID written out. Keep a way to send an ID
  as well, because `<UserID/>` can never mean anyone else.
- `<In>` works with `LookupId='TRUE'` on a lookup column:

  ```xml
  <In>
    <FieldRef Name='Project' LookupId='TRUE'/>
    <Values><Value Type='Integer'>12</Value><Value Type='Integer'>15</Value></Values>
  </In>
  ```

- `<OrderBy>` on a lookup column with `LookupId='TRUE'` works too.

### Paging

- A CAML query through `getitems` never gave a position for the next page, with
  or without `Paged='TRUE'` on `<RowLimit>`. A plain `<RowLimit>` cuts the result
  short and reports nothing.
- **Default (Gluskin and Boa).** Page by ID. Sort by ID. From the second page on,
  add a condition on the ID of the last row you got. Stop when a page has fewer
  rows than `<RowLimit>`.

  ```xml
  <!-- Newest first: the next page starts below the smallest ID of the last page. -->
  <Lt><FieldRef Name='ID'/><Value Type='Counter'>1284</Value></Lt>
  <OrderBy><FieldRef Name='ID' Ascending='FALSE'/></OrderBy>

  <!-- Oldest first: the next page starts above the largest ID of the last page. -->
  <Gt><FieldRef Name='ID'/><Value Type='Counter'>50</Value></Gt>
  <OrderBy><FieldRef Name='ID' Ascending='TRUE'/></OrderBy>
  ```

- **Default (Gluskin and Boa).** Sort newest first. If the reading stops early,
  the oldest rows are the ones missing. Do any other sort in the browser, after
  all pages have arrived.

### Shape of the answer

- A person or lookup column arrives as `<Name>Id`. The property without `Id` is
  not in the answer at all.
- One person or one lookup is a number. Several people are `{ results: [...] }`
  in a verbose answer. An empty column for several people is `null`.
- A Hyperlink column is an object, and a text column that holds a link is text.
  Read both through one function. See "Reading lists" on the main page.

### Large lists

- **Constraint (Microsoft Learn).** The limit of 5,000 rows applies to CAML too. A
  condition on a column with no index fails in a larger list.
- **Observation (Gluskin and Boa).** In a large library, a condition on
  `FSObjType` (file or folder) failed with a message about the limit. Read one
  folder at a time instead. See [Files and folders](files-and-folders.md).

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Requests in code](requests.md)
- [People and permissions](people-and-permissions.md)
- [Working with lists and list items with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest)
- [The list view threshold of 5,000 rows](https://learn.microsoft.com/troubleshoot/sharepoint/lists-and-libraries/items-exceeds-list-view-threshold)
