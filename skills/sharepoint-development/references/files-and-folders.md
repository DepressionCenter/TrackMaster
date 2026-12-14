<!--
This file is part of TrackMaster
skills/sharepoint-development/references/files-and-folders.md
Author(s): Gabriel Mongefranco; Jeremy Gluskin; Shelley Boa.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Rules for files, folders, libraries, and OneDrive in browser scripts that call SharePoint Online.
Notes: See README file for documentation and full license information.

Copyright © 2026 The Regents of the University of Michigan

Licensed under the GNU Free Documentation License v1.3 or later.
See <https://www.gnu.org/licenses/fdl-1.3.html>. See README for full license information.
-->

# TrackMaster™

## SharePoint development: files and folders

This page is part of the [SharePoint development skill](../SKILL.md). Read it
before you write code that uploads, downloads, moves, copies, or deletes a file
or a folder. The labels (Constraint, Default, Observation, Not tested) are
explained on the main page. `request`, `getDigest`, `checkAddress`,
`fetchWhenNotBusy`, `errorFrom`, `parse`, and `quoted` are the functions in
[Requests in code](requests.md).

### Addresses of files and folders

- **Constraint (Microsoft Learn).** Use `GetFileByServerRelativePath(decodedurl=...)`
  and `GetFolderByServerRelativePath(decodedurl=...)`. The older forms,
  `GetFileByServerRelativeUrl` and `GetFolderByServerRelativeUrl`, do not work for
  a name with `%` or `#` in it.
- **Default (Sitenalyzer).** Pass the path as a value that starts with `@`, through
  `quoted`. The path then holds no text from a person:

  ```js
  // The path of a file, from the host name on, such as /sites/example-site/Shared Documents/Plan.xlsx.
  var fileUrl = site + '/_api/web/GetFileByServerRelativePath(decodedurl=@f)/$value?@f=' + quoted(filePath);
  ```

- **Default.** A path that a person typed, or that came from a list, can point
  anywhere on the host that the person can reach. Check that it starts with the
  library the app works in before you use it.

### Names

- **Observation (Gluskin and Boa).** SharePoint refuses a file name that has any
  of `" * : < > ? / \ |` in it. Its error does not say
  which character. Check the name first, and tell the person which character to
  remove:

  ```js
  // Returns the first character of a name that SharePoint refuses, or '' when the name is fine.
  function badNameCharacter(name) {
      var found = /["*:<>?\/\\|]/.exec(String(name));
      return found ? found[0] : '';
  }
  ```

### Downloading

```js
// Downloads a file and returns its bytes. filePath is such as /sites/example-site/Shared Documents/Plan.xlsx.
async function downloadFile(site, filePath) {
    var url = site + '/_api/web/GetFileByServerRelativePath(decodedurl=@f)/$value?@f=' + quoted(filePath);
    checkAddress(site, url);
    var answer = await fetchWhenNotBusy(url, { credentials: 'same-origin' });
    if (!answer.ok) { throw errorFrom(answer.status, await answer.text()); }
    return answer.arrayBuffer();
}

// True when the bytes start like a ZIP file, which every .xlsx, .docx, and .pptx file does.
function looksLikeZip(bytes) {
    var start = new Uint8Array(bytes.slice(0, 2));
    return start[0] === 0x50 && start[1] === 0x4B;
}
```

- **Default (Gluskin and Boa).** Check the first bytes before you hand a file to a
  library that reads it. An Excel file starts with the two characters `PK`. A
  sign-in page or an error page starts with `<`. Stop with a clear message when
  the bytes are not what the name says.
- **Default.** Treat everything inside a file as text from a stranger. A cell can
  hold markup, a formula, or a very long value.

### Uploading

```js
// Uploads bytes as a new file. Refuses to replace a file unless replace is true.
async function uploadFile(site, folderPath, name, bytes, replace) {
    var url = site + '/_api/web/GetFolderByServerRelativePath(decodedurl=@f)' +
        '/Files/AddUsingPath(decodedurl=@n,overwrite=@o)' +
        '?@f=' + quoted(folderPath) + '&@n=' + quoted(name) + '&@o=' + (replace === true ? 'true' : 'false');
    checkAddress(site, url);
    var answer = await fetchWhenNotBusy(url, {
        method: 'POST',
        credentials: 'same-origin',
        // No Content-Type: the body is the file's bytes, not JSON.
        headers: { 'Accept': 'application/json;odata=nometadata', 'X-RequestDigest': await getDigest(site) },
        body: bytes
    });
    var text = await answer.text();
    if (!answer.ok) { throw errorFrom(answer.status, text); }
    return parse(text);
}
```

- **Observation (Sitenalyzer).** This is the call Sitenalyzer uses to put a file
  into another site.
- **Default (Gluskin and Boa).** Send no JSON content type with a file. Also do not
  set `Content-Length`: the browser sets it, and `fetch` ignores yours.
- **Default.** Never replace a file unless the person asked for that. With
  `overwrite=false`, a file of the same name makes SharePoint refuse the upload.
  Ask the person for another name.
- **Default (Gluskin and Boa).** To set columns on a file after the upload, send a
  MERGE to the file's `ListItemAllFields`, the same way as for a row.
- **Observation (Sitenalyzer, Gluskin and Boa).** One upload request takes a file
  of up to about 250 MB. Sitenalyzer skips larger files and says so.
- **Not tested.** Uploading a larger file in parts, with `StartUpload`,
  `ContinueUpload`, and `FinishUpload`.

### Deleting, moving, and copying

| Action | Call, as a POST | Source |
|---|---|---|
| Delete a file | The file's own address, with `X-HTTP-Method: DELETE` | Gluskin and Boa |
| Delete a folder | `.../GetFolderByServerRelativePath(decodedurl=@f)/recycle` | Gluskin and Boa |
| Move a file | `.../moveto(newurl='<new path>',flags=0)` | Gluskin and Boa |
| Copy a file | `.../copyto(strnewurl='<new path>',boverwrite=false)` | Gluskin and Boa |
| Copy a file, also to another site collection | `/_api/SP.MoveCopyUtil.CopyFileByPath(overwrite=@o)?@o=false`, with the body below | Sitenalyzer |
| Move a folder | `.../moveto(newurl='<new path>')` | Gluskin and Boa |
| Copy a folder | `/_api/SP.MoveCopyUtil.CopyFolder()`, with the body `{ srcUrl, destUrl }` | Gluskin and Boa |

- **Default.** Delete in a way that puts the file or folder in the site's recycle
  bin, so that the person can bring it back.
- **Observation (Gluskin and Boa).** A DELETE moved a file to the recycle bin,
  and removed a folder for good. Microsoft Learn's page on data deletion says a
  delete through the API removes a file or a folder for good, and a recycle puts
  it in the recycle bin. Delete a folder through `recycle`, and check a DELETE of
  a file on your site before you depend on it. See Saving rows on the
  [main page](../SKILL.md#saving-rows) for rows.
- **Not tested.** `recycle` on a file.
- **Default (Gluskin and Boa).** Move and copy with `flags=0` and
  `boverwrite=false`. SharePoint then refuses when the new path already has a
  file, and the app can ask for another name. `flags=1` replaces the other file
  with no question.
- **Observation (Gluskin and Boa).** A folder's `moveto` takes no `flags`, and it
  always fails when the new path exists. `copyto` does not work on a folder.
  `CopyFolder` takes full addresses, with `https://` and the host.
- **Observation (Sitenalyzer).** `CopyFileByPath` copies on the server, so the
  bytes do not pass through the browser. Its body takes full addresses:

  ```js
  var body = {
      srcPath: { DecodedUrl: origin + fromPath },
      destPath: { DecodedUrl: origin + toPath },
      options: { KeepBoth: false, ResetAuthorAndCreatedOnCopy: false, ShouldBypassSharedLocks: true }
  };
  ```

  Some tenants refuse this call between site collections. Sitenalyzer then
  downloads the file and uploads it.

### Large libraries

- **Constraint (Microsoft Learn).** The limit of 5,000 rows applies to a library
  too.
- **Observation (Gluskin and Boa).** A filter on `FSObjType`, which tells files
  from folders, failed in a library above the limit, because that column has no
  index.
- **Default (Gluskin and Boa).** When you know the folder, read that folder:
  `GetFolderByServerRelativePath(decodedurl=@f)/Files` and `/Folders`. One folder
  gives a small result, and the limit does not get in the way.

### Folder properties and folder colors

- **Observation (Gluskin and Boa: one tenant; Microsoft does not document this).**
  A folder has a set of properties that are not columns. The color of a folder is
  one of them, named `vti_x005f_colorhex`. One request reads it for every folder
  in a folder:

  ```js
  var path = '/_api/web/GetFolderByServerRelativePath(decodedurl=@f)/Folders?@f=' + quoted(folderPath) +
      '&$select=Name,ServerRelativeUrl,Properties/vti_x005f_colorhex&$expand=Properties&$top=500';
  ```

- The value is a number from 0 to 15, as text. Three values mean the default
  color: no property at all, an empty text, and `'0'`. Test for all three.
- To change the color, send a MERGE to the folder's `/Properties` with the body
  `{ __metadata: { type: 'SP.PropertyValues' }, vti_x005f_colorhex: '5' }`. To go
  back to the default color, save an empty text, which is what SharePoint's own
  screen saves.

### Files on another host of the tenant, such as OneDrive

A person's OneDrive is a site on another host, such as
`https://example-my.sharepoint.com/personal/pat_example_org`. For the browser
that is another origin.

**Observation (Gluskin and Boa, 2026-11, one tenant: a file of the person's own,
and a file that another person shared with them).** Check each route on your own
tenant before you build on it.

| Route | Result |
|---|---|
| `fetch` straight to the OneDrive's own `/_api/` | The browser blocks it, whatever the `credentials` setting |
| `SP.RemoteWeb` on the app's own site, to read | Works: the whole file |
| `/_api/v2.1/shares/` on the app's own site, to read | Works: the file's details and its bytes |
| `/_api/v2.0/drives/<drive ID>/items/<item ID>/content` on the tenant's root site, to read | Works, for the person's own file and for a shared one |
| `SP.RemoteWeb` on the app's own site, to make a folder or save a file | Works in the person's own OneDrive |
| Any change through `/_api/v2.0/` or `/_api/v2.1/` (rename, share, delete) | Refused: HTTP 403 `notAllowed`, with a message that only OAuth is allowed |

```js
// Reading a file on another host through the app's own site.
// otherSite is such as https://example-my.sharepoint.com/personal/pat_example_org
// filePath is such as /personal/pat_example_org/Documents/Plans/Plan.xlsx
var throughRemoteWeb = site + '/_api/SP.RemoteWeb(@u)/web/getfilebyserverrelativeurl(@f)/$value' +
    '?@u=' + quoted(otherSite) + '&@f=' + quoted(filePath);

// Returns the name that the shares route uses for a file: its full address in base64url, after u!.
// new URL encodes a space or an accented letter once and leaves an escape such as %20 as it is,
// so an address that is already encoded, such as one copied from the browser, is not encoded again.
function shareId(fullAddress) {
    var address = new URL(String(fullAddress)).href;
    return 'u!' + btoa(address).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}
var throughShares = site + '/_api/v2.1/shares/' + shareId(otherSite + '/Documents/Plans/Plan.xlsx') +
    '/driveItem/content';
```

- Both routes are requests to the app's own site, with the person's own cookies
  and permissions. Nothing leaves the tenant, and no app registration is needed.
- **Default (Gluskin and Boa).** Read through the drive routes, and save through
  `SP.RemoteWeb`.
- **Constraint (Microsoft Learn).** The name for the shares route is the file's
  address in base64, with `=` removed from the end, `/` changed to `_`, `+`
  changed to `-`, and `u!` in front. The address is encoded once. An address
  that is encoded twice has `%2520` where a space was, and names another file.
- **Not tested.** `shareId` on a real site. It gives the same name for an
  address with a space and for the same address with `%20`. A file name that has
  a `%` of its own must be passed already encoded, with `%25`.
- **Default (Gluskin and Boa).** A link copied from the browser has a marker
  before the path, such as `/:x:/r/personal/...`, and extra values after `?`.
  Remove both to get the path.
- **Default (Gluskin and Boa).** The address of a person's OneDrive holds their
  sign-in name. Keep it in a setting on the site, never in code.
- **Not tested.** A file that is shared with the person when they cannot open the
  OneDrive site itself, the list of a folder through `SP.RemoteWeb`, and saving to
  another person's OneDrive. Also `GetFileByServerRelativePath` behind
  `SP.RemoteWeb`. The code above uses `getfilebyserverrelativeurl`, as Gluskin and
  Boa do, so a name with `%` or `#` in it may fail.
- **Default (Gluskin and Boa).** A script that tries a route in the browser
  console logs the status, the content type, and the number of bytes. It never
  logs what the file holds.

### Additional resources

- [SharePoint development skill](../SKILL.md)
- [Requests in code](requests.md)
- [Working with folders and files with REST](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/working-with-folders-and-files-with-rest)
- [Names with % and # in them, and the path calls that accept them](https://learn.microsoft.com/sharepoint/dev/solution-guidance/supporting-and-in-file-and-folder-with-the-resourcepath-api)
- [Get to know the SharePoint REST service](https://learn.microsoft.com/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service)
- [Encoding a sharing address for the shares route](https://learn.microsoft.com/graph/api/shares-get?view=graph-rest-1.0#encoding-sharing-urls)
