<#
This file is part of TrackMaster
build.ps1
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-14
Summary: Builds the files that a site owner copies to SharePoint. Reads src/ and writes dist/.
         Runs with the Windows PowerShell 5.1 that comes with Windows, or with PowerShell 7 on
         any system. build.sh does the same work in bash, and both scripts must write identical
         files. A change to one needs the same change in the other.
Notes: See README file for documentation and full license information.
       Usage: .\build.ps1 [-OutputFolder <folder>]
       With no output folder, the build replaces dist/ in this repository. With one, the folder
       must be new or empty, and dist/ is not changed. The automated checks use that to compare builds.
       Exit codes: 0 when the build finished, 1 when it stopped. A message says why and what to do.
       This file is saved as UTF-8 with a byte order mark so Windows PowerShell 5.1 reads it correctly.

Copyright © 2026 The Regents of the University of Michigan

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License along
with this program. If not, see <https://www.gnu.org/licenses/>.
#>

[CmdletBinding()]
param(
    # Where to write the files. Empty means dist/ in this repository.
    [string]$OutputFolder = ''
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

### Load Configuration ###
$RepoRoot = $PSScriptRoot
$SrcDir = Join-Path $RepoRoot 'src'
$AppDir = Join-Path $SrcDir 'app'
$LibDir = Join-Path $SrcDir 'lib'
$ChecksumFile = Join-Path $LibDir 'sha256sums.txt'
$VersionFile = Join-Path $AppDir 'version.txt'
$BuildListFile = Join-Path $AppDir 'build-files.txt'
$EntryFile = Join-Path $AppDir 'trackmaster.js'
# The one built file that src/app/build-files.txt may name. The parts listed for it go inside the entry point.
$AppBuiltFile = 'trackmaster.js'
# The build replaces each of these exact lines in src/app/trackmaster.js. build.sh has the same three lines.
$VersionMarker = "var TM_VERSION = '';"
$BuildCodeMarker = "var TM_BUILD = '';"
$PartsMarker = '// The build puts the parts of the app here.'
# The shared SharePoint library, spdev.js. Its parts go inside its frame, src/spdev/spdev.js.
$SpdevDir = Join-Path $SrcDir 'spdev'
$SpdevVersionFile = Join-Path $SpdevDir 'version.txt'
$SpdevBuildListFile = Join-Path $SpdevDir 'build-files.txt'
$SpdevFrameFile = Join-Path $SpdevDir 'spdev.js'
# The one built file that src/spdev/build-files.txt may name.
$SpdevBuiltFile = 'spdev.js'
# The build replaces each of these exact lines in src/spdev/spdev.js. build.sh and
# src/spdev/tests/load-library.js have the same three lines.
$SpdevTitleMarker = '// spdev.js: the build puts the version of the library on this line.'
$SpdevVersionMarker = "var SPDEV_VERSION = '';"
$SpdevPartsMarker = '// The build puts the parts of the library here.'
# How many characters of the checksum make the build code.
$BuildCodeLength = 12
# Files are read and written through this encoding, in which every byte is one character. A file's bytes
# then pass through unchanged, whatever its real encoding is, and the output matches build.sh byte for byte.
$Bytewise = [System.Text.Encoding]::GetEncoding(28591)
$script:FilesWritten = 0
$script:OutDir = ''

# Prints a message on the error output and stops the build with exit code 1. In $Message every character
# is one byte, as in the text that Read-TextWithoutCr returns, so a name that came from a file is printed
# with the bytes it has in that file. build.sh prints the same bytes. A text that PowerShell itself made,
# such as a folder from the command line, goes through ConvertTo-BytewiseText before it goes into a message.
function Stop-Build([string]$Message) {
    $messageBytes = $Bytewise.GetBytes("Build failed: $Message" + [Environment]::NewLine)
    if ([Console]::IsErrorRedirected) {
        # A file or another program gets the bytes as they are. The console's own writer would change
        # every character that is not ASCII to the code page of the console.
        $errorOutput = [Console]::OpenStandardError()
        $errorOutput.Write($messageBytes, 0, $messageBytes.Length)
        $errorOutput.Flush()
    } else {
        # A console window shows characters, so it gets the bytes read as UTF-8.
        [Console]::Error.Write([System.Text.Encoding]::UTF8.GetString($messageBytes))
    }
    exit 1
}

# Returns a text that PowerShell itself made, such as the name of a folder, in the form that Stop-Build
# takes: every byte of the text in UTF-8 becomes one character.
function ConvertTo-BytewiseText([string]$Text) {
    return $Bytewise.GetString([System.Text.Encoding]::UTF8.GetBytes($Text))
}

# Prints a file's path inside the output folder and counts it.
function Write-Written([string]$Path) {
    $relative = $Path.Substring($script:OutDir.Length + 1).Replace('\', '/')
    Write-Host "  $relative"
    $script:FilesWritten++
}

# Reads a file and returns its text with carriage returns removed.
function Read-TextWithoutCr([string]$Path) {
    # ReadAllBytes keeps a byte order mark at the start of a file. ReadAllText would drop it.
    return $Bytewise.GetString([System.IO.File]::ReadAllBytes($Path)).Replace("`r", '')
}

# Reads a text file and returns its lines with carriage returns removed.
# A final line ending does not count as an extra empty line, which matches how sed and awk read files.
function Read-TextLines([string]$Path) {
    $text = Read-TextWithoutCr $Path
    if ($text.Length -eq 0) { return ,@() }
    if ($text.EndsWith("`n", [System.StringComparison]::Ordinal)) { $text = $text.Substring(0, $text.Length - 1) }
    return ,$text.Split("`n")
}

# Writes lines joined with LF and ending with LF.
function Write-TextLines([string]$Path, [string[]]$Lines) {
    $text = ($Lines -join "`n") + "`n"
    [System.IO.File]::WriteAllText($Path, $text, $Bytewise)
    Write-Written $Path
}

# Copies a text file with carriage returns removed, so every build writes LF line endings.
function Copy-TextFile([string]$Source, [string]$Destination) {
    [System.IO.File]::WriteAllText($Destination, (Read-TextWithoutCr $Source), $Bytewise)
    Write-Written $Destination
}

# Copies a library file byte for byte.
function Copy-LibraryFile([string]$Source, [string]$Destination) {
    Copy-Item -LiteralPath $Source -Destination $Destination
    Write-Written $Destination
}

# Returns the SHA-256 checksum of some bytes, as 64 lowercase characters. It uses .NET itself,
# because the Get-FileHash command can be missing when PowerShell 7 starts Windows PowerShell 5.1.
function Get-Sha256([byte[]]$Bytes) {
    $algorithm = [System.Security.Cryptography.SHA256]::Create()
    try {
        return -join ($algorithm.ComputeHash($Bytes) | ForEach-Object { $_.ToString('x2') })
    } finally {
        $algorithm.Dispose()
    }
}

# Removes spaces and tabs from both ends of a line, as build.sh does.
function Get-TrimmedLine([string]$Line) {
    return $Line.Trim(' ', "`t")
}

# True when two texts have the same characters. PowerShell's own -ceq leaves out some characters
# that cannot be seen, and build.sh compares every byte.
function Test-SameText([string]$First, [string]$Second) {
    return [string]::Equals($First, $Second, [System.StringComparison]::Ordinal)
}

# True when a text starts with another text, character for character.
function Test-StartsWith([string]$Text, [string]$Start) {
    return $Text.StartsWith($Start, [System.StringComparison]::Ordinal)
}

# True when a text ends with another text, character for character.
function Test-EndsWith([string]$Text, [string]$End) {
    return $Text.EndsWith($End, [System.StringComparison]::Ordinal)
}

# Stops the build when a file starts with a byte order mark, the three bytes EF BB BF that some editors
# write before the text. The build would take those bytes as part of the first line, and the message
# about that line would point at text that looks correct. $Label is the file's name in messages.
function Assert-NoByteOrderMark([string]$Path, [string]$Label) {
    $firstBytes = New-Object byte[] 3
    $stream = [System.IO.File]::OpenRead($Path)
    try {
        $bytesRead = $stream.Read($firstBytes, 0, 3)
    } finally {
        $stream.Dispose()
    }
    if ($bytesRead -eq 3 -and $firstBytes[0] -eq 0xEF -and $firstBytes[1] -eq 0xBB -and $firstBytes[2] -eq 0xBF) {
        Stop-Build "$Label starts with a byte order mark. Save it as UTF-8 without a byte order mark, then run the build again."
    }
}

# Reads the version in a version file: the first line that is not empty and does not start with #.
# $Label is the file's name in messages, and $Example is an example of a version.
function Read-Version([string]$Path, [string]$Label, [string]$Example) {
    Assert-NoByteOrderMark $Path $Label
    $version = ''
    foreach ($versionLine in (Read-TextLines $Path)) {
        $trimmedVersion = Get-TrimmedLine $versionLine
        if ($trimmedVersion.Length -eq 0 -or (Test-StartsWith $trimmedVersion '#')) { continue }
        $version = $trimmedVersion
        break
    }
    if ($version -cnotmatch '^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$') {
        Stop-Build "$Label must have one version, such as $Example, made of letters, digits, periods, hyphens, and plus signs. A version starts with a letter or a digit and has at most 40 characters. Correct that file and run the build again."
    }
    return $version
}

# Stops the build unless the lines of a file have each of three exact lines once, because the build
# replaces those lines. $Label is the file's name in messages.
function Assert-MarkerLines([string[]]$Lines, [string]$Label, [string[]]$Markers) {
    foreach ($marker in $Markers) {
        $markerCount = @($Lines | Where-Object { Test-SameText $_ $marker }).Count
        if ($markerCount -ne 1) {
            Stop-Build "$Label must contain the line `"$marker`" exactly once, but it appears $markerCount times. Keep that one line as it is written, then run the build again."
        }
    }
}

# Reads a list of the source files that go into one built file, and returns the source files in the order
# of the list. Each line of the list has the built file, a space, and the source file. A line that starts
# with # is a comment. $ListLabel is the list's name in messages, $SourceDir is the folder of the source
# files, $SourceLabel is that folder's name in messages, $AllowedBuiltFile is the one built file that the
# list may name, and $ExamplePart is an example of a source file.
function Read-BuildList([string]$ListFile, [string]$ListLabel, [string]$SourceDir, [string]$SourceLabel,
    [string]$AllowedBuiltFile, [string]$ExamplePart) {
    $listedFiles = New-Object System.Collections.Generic.List[string]
    Assert-NoByteOrderMark $ListFile $ListLabel
    foreach ($listLine in (Read-TextLines $ListFile)) {
        $trimmedLine = Get-TrimmedLine $listLine
        if ($trimmedLine.Length -eq 0 -or (Test-StartsWith $trimmedLine '#')) { continue }
        $words = @($trimmedLine -split '[ \t]+')
        if ($words.Count -ne 2) {
            Stop-Build "$ListLabel has a line that is not `"built file, space, source file`": $listLine. Correct that line, then run the build again."
        }
        $builtFile = $words[0]
        $partFile = $words[1]
        if (-not (Test-SameText $builtFile $AllowedBuiltFile)) {
            Stop-Build "$ListLabel names the built file $builtFile, and the only built file that this list may name is $AllowedBuiltFile. Correct the line, or add the new built file to both build.sh and build.ps1."
        }
        if ($partFile -cnotmatch '^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$' -or $partFile.Contains('..')) {
            Stop-Build "$ListLabel names the source file $partFile. A source file is a path inside $SourceLabel/, such as $ExamplePart, with letters, digits, periods, hyphens, and underscores. Correct that line, then run the build again."
        }
        if (-not (Test-Path -LiteralPath (Join-Path $SourceDir $partFile) -PathType Leaf)) {
            Stop-Build "$SourceLabel/$partFile is listed in $ListLabel but the file is missing. Restore it from git, or remove its line, then run the build again."
        }
        if ((Get-Item -LiteralPath (Join-Path $SourceDir $partFile)).Length -eq 0) {
            Stop-Build "$SourceLabel/$partFile is listed in $ListLabel but the file is empty. Restore it from git, or remove its line, then run the build again."
        }
        if ($listedFiles.Contains($partFile)) {
            Stop-Build "$ListLabel lists $partFile twice. Remove one of the two lines, then run the build again."
        }
        $listedFiles.Add($partFile)
    }
    if ($listedFiles.Count -eq 0) {
        Stop-Build "$ListLabel lists no source file for $AllowedBuiltFile. Add a line such as `"$AllowedBuiltFile $ExamplePart`", then run the build again."
    }
    # The comma keeps a list of one file a list.
    return ,$listedFiles.ToArray()
}

# Returns the lines of files joined as they are, with carriage returns removed and one empty line between
# files. Every line ends in LF when it is written, including a last line that has no line ending in its
# file. build.sh joins them the same way. $PartFiles are the files in $SourceDir, in the order to join them.
function Join-Parts([string]$SourceDir, [string[]]$PartFiles) {
    $joinedLines = New-Object System.Collections.Generic.List[string]
    for ($i = 0; $i -lt $PartFiles.Count; $i++) {
        if ($i -gt 0) { $joinedLines.Add('') }
        foreach ($partLine in (Read-TextLines (Join-Path $SourceDir $PartFiles[$i]))) { $joinedLines.Add($partLine) }
    }
    return ,$joinedLines.ToArray()
}

# Writes a built file: the lines of a source file with three of them replaced. The line $FirstMarker
# becomes $FirstLine, the line $SecondMarker becomes $SecondLine, and the line $PartsMarker becomes the
# lines of the joined parts.
function Write-BuiltFile([string[]]$SourceLines, [string[]]$PartsLines, [string]$Destination,
    [string]$FirstMarker, [string]$FirstLine, [string]$SecondMarker, [string]$SecondLine, [string]$PartsMarker) {
    $builtLines = New-Object System.Collections.Generic.List[string]
    foreach ($line in $SourceLines) {
        if (Test-SameText $line $PartsMarker) {
            foreach ($partLine in $PartsLines) { $builtLines.Add($partLine) }
        } elseif (Test-SameText $line $FirstMarker) {
            $builtLines.Add($FirstLine)
        } elseif (Test-SameText $line $SecondMarker) {
            $builtLines.Add($SecondLine)
        } else {
            $builtLines.Add($line)
        }
    }
    Write-TextLines $Destination $builtLines.ToArray()
}

### Validate Inputs ###
foreach ($sourceFile in @('app/trackmaster.js', 'app/trackmaster.css', 'app/trackmaster.html.txt', 'app/version.txt', 'app/build-files.txt', 'lib/sha256sums.txt',
        'spdev/spdev.js', 'spdev/version.txt', 'spdev/build-files.txt')) {
    if (-not (Test-Path -LiteralPath (Join-Path $SrcDir $sourceFile) -PathType Leaf)) {
        Stop-Build "src/$sourceFile is missing. Restore it from git and run the build again."
    }
}

$appVersion = Read-Version $VersionFile 'src/app/version.txt' '2.0-beta1'
$spdevVersion = Read-Version $SpdevVersionFile 'src/spdev/version.txt' '0.1.0'

Assert-NoByteOrderMark $EntryFile 'src/app/trackmaster.js'
[string[]]$entryLines = Read-TextLines $EntryFile
Assert-MarkerLines $entryLines 'src/app/trackmaster.js' @($VersionMarker, $BuildCodeMarker, $PartsMarker)
Assert-NoByteOrderMark $SpdevFrameFile 'src/spdev/spdev.js'
[string[]]$spdevFrameLines = Read-TextLines $SpdevFrameFile
Assert-MarkerLines $spdevFrameLines 'src/spdev/spdev.js' @($SpdevTitleMarker, $SpdevVersionMarker, $SpdevPartsMarker)

[string[]]$partFiles = Read-BuildList $BuildListFile 'src/app/build-files.txt' $AppDir 'src/app' $AppBuiltFile 'parts/core.js'
[string[]]$spdevPartFiles = Read-BuildList $SpdevBuildListFile 'src/spdev/build-files.txt' $SpdevDir 'src/spdev' $SpdevBuiltFile 'parts/requests.js'

# Only files listed in sha256sums.txt are copied, so an unexpected or changed library never reaches the output.
# A byte order mark would become part of the first checksum, and the message would then name a library
# file that has not changed.
Assert-NoByteOrderMark $ChecksumFile 'src/lib/sha256sums.txt'
$libraryFiles = New-Object System.Collections.Generic.List[string]
foreach ($checksumLine in (Read-TextLines $ChecksumFile)) {
    $trimmedChecksum = Get-TrimmedLine $checksumLine
    if ($trimmedChecksum.Length -eq 0) { continue }
    $parts = @($trimmedChecksum -split '[ \t]+', 2)
    $expectedHash = $parts[0].ToLowerInvariant()
    $libraryName = ''
    if ($parts.Count -eq 2) { $libraryName = $parts[1] }
    # The checksum tool writes an asterisk before the name on some systems.
    if (Test-StartsWith $libraryName '*') { $libraryName = $libraryName.Substring(1) }
    if ($libraryName -cnotmatch '^[A-Za-z0-9._-]+$') {
        Stop-Build 'src/lib/sha256sums.txt has a line with a file name that is not allowed. A library file name has letters, digits, periods, hyphens, and underscores only. Correct that line, then run the build again.'
    }
    $libraryPath = Join-Path $LibDir $libraryName
    if (-not (Test-Path -LiteralPath $libraryPath -PathType Leaf)) {
        Stop-Build "src/lib/$libraryName is listed in src/lib/sha256sums.txt but the file is missing. Restore the file from git, or remove its line, then run the build again."
    }
    $actualHash = Get-Sha256 ([System.IO.File]::ReadAllBytes($libraryPath))
    if (-not (Test-SameText $actualHash $expectedHash)) {
        Stop-Build "src/lib/$libraryName does not match its checksum in src/lib/sha256sums.txt. If you replaced this library on purpose, update its line in that file. Otherwise restore the library file from git. Then run the build again."
    }
    $libraryFiles.Add($libraryName)
}
if ($libraryFiles.Count -eq 0) {
    Stop-Build 'src/lib/sha256sums.txt does not list any library files. Restore that file from git, then run the build again.'
}

# A file in src/lib that has no checksum stops the build, so nothing is in that folder without a record.
# As in build.sh, a name that starts with a period is left out, and a hidden file is not. The names
# are sorted by code point, the order the bash glob gives under LC_ALL=C, so both scripts name the same file.
$foundNames = [string[]]@(Get-ChildItem -LiteralPath $LibDir -Force | ForEach-Object { $_.Name })
[Array]::Sort($foundNames, [System.StringComparer]::Ordinal)
foreach ($foundName in $foundNames) {
    if ((Test-StartsWith $foundName '.') -or (Test-SameText $foundName 'sha256sums.txt')) { continue }
    if (-not $libraryFiles.Contains($foundName)) {
        Stop-Build "src/lib/$(ConvertTo-BytewiseText $foundName) is not listed in src/lib/sha256sums.txt. Add its checksum to that file, or remove the file, then run the build again."
    }
}

### Prepare Output Folder ###
if ($OutputFolder.Length -gt 0) {
    # Another output folder must be new or empty, so the build never deletes files it did not write.
    $requestedFolder = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputFolder)
    if (Test-Path -LiteralPath $requestedFolder) {
        $isFolder = Test-Path -LiteralPath $requestedFolder -PathType Container
        if (-not $isFolder -or @(Get-ChildItem -LiteralPath $requestedFolder -Force).Count -gt 0) {
            Stop-Build "the output folder $(ConvertTo-BytewiseText $OutputFolder) is a file, or it already has files in it. Give a folder that is empty or does not exist yet."
        }
    }
    New-Item -ItemType Directory -Path $requestedFolder -Force | Out-Null
    $script:OutDir = (Resolve-Path -LiteralPath $requestedFolder).ProviderPath.TrimEnd('\', '/')
    $outLabel = $OutputFolder
} else {
    # dist/ holds only build results, so deleting it first removes files that are no longer built.
    $script:OutDir = Join-Path $RepoRoot 'dist'
    $outLabel = 'dist/'
    if (Test-Path -LiteralPath $script:OutDir) { Remove-Item -LiteralPath $script:OutDir -Recurse -Force }
}
$ScriptsOut = Join-Path (Join-Path $script:OutDir 'SiteAssets') 'scripts'
$StylesOut = Join-Path (Join-Path $script:OutDir 'SiteAssets') 'styles'
$PagesOut = Join-Path $script:OutDir 'SitePages'
foreach ($folder in @($ScriptsOut, $StylesOut, $PagesOut)) {
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
}

### Work Out the Build Code ###
# The build code is the first characters of the SHA-256 checksum of every file the build reads, in this
# order, with carriage returns removed: the app's version, its list of parts, its entry point, each of its
# parts, the style sheet, the web part's markup, and the checksums of the libraries, and then the shared
# SharePoint library's version, its list of parts, its frame, and each of its parts. It changes whenever
# any of them changes, and it is never a date, so two builds of the same files give the same code.
# build.sh computes the same value.
$codeFiles = New-Object System.Collections.Generic.List[string]
$codeFiles.Add($VersionFile)
$codeFiles.Add($BuildListFile)
$codeFiles.Add($EntryFile)
foreach ($partFile in $partFiles) { $codeFiles.Add((Join-Path $AppDir $partFile)) }
$codeFiles.Add((Join-Path $AppDir 'trackmaster.css'))
$codeFiles.Add((Join-Path $AppDir 'trackmaster.html.txt'))
$codeFiles.Add($ChecksumFile)
$codeFiles.Add($SpdevVersionFile)
$codeFiles.Add($SpdevBuildListFile)
$codeFiles.Add($SpdevFrameFile)
foreach ($partFile in $spdevPartFiles) { $codeFiles.Add((Join-Path $SpdevDir $partFile)) }
$codeText = New-Object System.Text.StringBuilder
foreach ($codeFile in $codeFiles) { [void]$codeText.Append((Read-TextWithoutCr $codeFile)) }
$buildCode = (Get-Sha256 ($Bytewise.GetBytes($codeText.ToString()))).Substring(0, $BuildCodeLength)

Write-Host "Building TrackMaster $appVersion (build $buildCode) and spdev.js $spdevVersion into $outLabel..."

### Copy Libraries ###
# Libraries are copied byte for byte into the scripts folder, and style sheets into the styles folder.
# A license text goes next to its library. It also goes into the styles folder when the library has a
# style sheet there, because a style sheet has no license notice of its own.
foreach ($libraryName in $libraryFiles) {
    $libraryPath = Join-Path $LibDir $libraryName
    if (Test-EndsWith $libraryName '.css') {
        Copy-LibraryFile $libraryPath (Join-Path $StylesOut $libraryName)
    } elseif (Test-EndsWith $libraryName '.license.txt') {
        Copy-LibraryFile $libraryPath (Join-Path $ScriptsOut $libraryName)
        $licensePrefix = $libraryName.Substring(0, $libraryName.Length - '.license.txt'.Length)
        foreach ($otherName in $libraryFiles) {
            if ((Test-EndsWith $otherName '.css') -and (Test-StartsWith $otherName $licensePrefix)) {
                Copy-LibraryFile $libraryPath (Join-Path $StylesOut $libraryName)
                break
            }
        }
    } else {
        Copy-LibraryFile $libraryPath (Join-Path $ScriptsOut $libraryName)
    }
}

### Build spdev.js ###
# The first line of the built file says which version of the library it is. build.sh and
# src/spdev/tests/load-library.js write the same line.
[string[]]$spdevPartsLines = Join-Parts $SpdevDir $spdevPartFiles
$builtLibrary = @{
    SourceLines  = $spdevFrameLines
    PartsLines   = $spdevPartsLines
    Destination  = Join-Path $ScriptsOut $SpdevBuiltFile
    FirstMarker  = $SpdevTitleMarker
    FirstLine    = "// spdev.js $spdevVersion, the shared SharePoint library of Automators Anonymous. License: GNU GPL v3 or later, in the notice below."
    SecondMarker = $SpdevVersionMarker
    SecondLine   = "var SPDEV_VERSION = '$spdevVersion';"
    PartsMarker  = $SpdevPartsMarker
}
Write-BuiltFile @builtLibrary

### Build trackmaster.js ###
[string[]]$partsLines = Join-Parts $AppDir $partFiles
$builtApp = @{
    SourceLines  = $entryLines
    PartsLines   = $partsLines
    Destination  = Join-Path $ScriptsOut $AppBuiltFile
    FirstMarker  = $VersionMarker
    FirstLine    = "var TM_VERSION = '$appVersion';"
    SecondMarker = $BuildCodeMarker
    SecondLine   = "var TM_BUILD = '$buildCode';"
    PartsMarker  = $PartsMarker
}
Write-BuiltFile @builtApp

### Copy App Styles and Markup ###
Copy-TextFile (Join-Path $AppDir 'trackmaster.css') (Join-Path $StylesOut 'trackmaster.css')
Copy-TextFile (Join-Path $AppDir 'trackmaster.html.txt') (Join-Path $PagesOut 'trackmaster.html.txt')

if ($script:FilesWritten -eq 1) {
    Write-Host "Build finished. Wrote 1 file to $outLabel."
} else {
    Write-Host "Build finished. Wrote $($script:FilesWritten) files to $outLabel."
}
