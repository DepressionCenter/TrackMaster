#!/usr/bin/env bash
# This file is part of TrackMaster
# build.sh
# Author(s): Gabriel Mongefranco.
# Created: 2026-12-11
# Last Modified: 2026-12-11
# Summary: Builds the files that a site owner copies to SharePoint. Reads src/ and writes dist/.
#          Needs only bash and standard tools (awk, tr, cut, cat, and sha256sum or shasum), so it runs on
#          Linux, macOS, and Git Bash on Windows. build.ps1 does the same work in PowerShell, and
#          both scripts must write identical files. A change to one needs the same change in the other.
# Notes: See README file for documentation and full license information.
#        Usage: bash build.sh [output folder]
#        With no output folder, the build replaces dist/ in this repository. With one, the folder
#        must be new or empty, and dist/ is not changed. The automated checks use that to compare builds.
#        Exit codes: 0 when the build finished, 1 when it stopped. A message says why and what to do.
#
# Copyright © 2026 The Regents of the University of Michigan
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License along
# with this program. If not, see <https://www.gnu.org/licenses/>.

set -euo pipefail
# Every tool treats the files as bytes, so the result does not depend on the computer's language settings.
export LC_ALL=C
# With CDPATH set, "cd" can go to another folder than the one it was given.
unset CDPATH

### Load Configuration ###
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$REPO_ROOT/src"
APP_DIR="$SRC_DIR/app"
LIB_DIR="$SRC_DIR/lib"
CHECKSUM_FILE="$LIB_DIR/sha256sums.txt"
VERSION_FILE="$APP_DIR/version.txt"
BUILD_LIST_FILE="$APP_DIR/build-files.txt"
ENTRY_FILE="$APP_DIR/trackmaster.js"
# The one built file that src/app/build-files.txt may name. The parts listed for it go inside the entry point.
APP_BUILT_FILE='trackmaster.js'
# The build replaces each of these exact lines in src/app/trackmaster.js. build.ps1 has the same three lines.
VERSION_MARKER="var TM_VERSION = '';"
BUILD_CODE_MARKER="var TM_BUILD = '';"
PARTS_MARKER='// The build puts the parts of the app here.'
# How many characters of the checksum make the build code.
BUILD_CODE_LENGTH=12
FILES_WRITTEN=0

fail() {
  echo "Build failed: $1" >&2
  exit 1
}

# Prints a file's path inside the output folder and counts it.
report_written() {
  echo "  ${1#"$OUT_DIR"/}"
  FILES_WRITTEN=$((FILES_WRITTEN + 1))
}

# Prints the lines of a text file with carriage returns removed. Every line ends in LF, including a
# last line that has no line ending in its file. It uses bash alone, so it starts no other program.
print_lines_without_cr() {
  local line rest
  while IFS= read -r line; do
    printf '%s\n' "${line//$'\r'/}"
  done < "$1"
  # After the loop, line holds what came after the last line ending.
  rest="${line//$'\r'/}"
  [ -z "$rest" ] || printf '%s\n' "$rest"
}

# Copies a text file with carriage returns removed, so every build writes LF line endings.
copy_text_file() {
  tr -d '\r' < "$1" > "$2"
  report_written "$2"
}

if command -v sha256sum > /dev/null 2>&1; then
  files_sha256() { sha256sum -- "$@"; }
  stdin_sha256() { sha256sum | cut -d ' ' -f 1; }
elif command -v shasum > /dev/null 2>&1; then
  files_sha256() { shasum -a 256 -- "$@"; }
  stdin_sha256() { shasum -a 256 | cut -d ' ' -f 1; }
else
  fail "this script needs sha256sum or shasum to check the library files. Install one of them and run the build again."
fi

### Validate Inputs ###
if [ "$#" -gt 1 ]; then
  fail "build.sh takes at most one value, the output folder, and it got $#. Run: bash build.sh [output folder]"
fi

for source_file in app/trackmaster.js app/trackmaster.css app/trackmaster.html.txt app/version.txt app/build-files.txt lib/sha256sums.txt; do
  [ -f "$SRC_DIR/$source_file" ] || fail "src/$source_file is missing. Restore it from git and run the build again."
done

# The version is the first line of version.txt that is not empty and does not start with #.
app_version="$(awk '{ gsub(/\r/, ""); sub(/^[ \t]+/, ""); sub(/[ \t]+$/, "") } $0 == "" || /^#/ { next } { print; exit }' "$VERSION_FILE")"
if ! [[ "$app_version" =~ ^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$ ]]; then
  fail "src/app/version.txt must have one version, such as 2.0-beta1, made of letters, digits, periods, hyphens, and plus signs. Correct that file and run the build again."
fi

# Counts the three marker lines in one pass over the entry point.
read -r version_marker_count code_marker_count parts_marker_count < <(
  awk -v first="$VERSION_MARKER" -v second="$BUILD_CODE_MARKER" -v third="$PARTS_MARKER" '
    { gsub(/\r/, "") }
    $0 == first { a++ } $0 == second { b++ } $0 == third { c++ }
    END { print a + 0, b + 0, c + 0 }' "$ENTRY_FILE")
check_marker() {
  [ "$2" = "1" ] || fail "src/app/trackmaster.js must contain the line \"$1\" exactly once, but it appears $2 times. Keep that one line as it is written, then run the build again."
}
check_marker "$VERSION_MARKER" "$version_marker_count"
check_marker "$BUILD_CODE_MARKER" "$code_marker_count"
check_marker "$PARTS_MARKER" "$parts_marker_count"

# Each line of build-files.txt has the built file, a space, and the source file. A line that starts with # is a comment.
part_files=()
while IFS= read -r list_line || [ -n "$list_line" ]; do
  read -r built_file part_file extra_word <<< "$list_line" || true
  [ -n "${built_file:-}" ] || continue
  case "$built_file" in '#'*) continue ;; esac
  if [ -z "${part_file:-}" ] || [ -n "${extra_word:-}" ]; then
    fail "src/app/build-files.txt has a line that is not \"built file, space, source file\": $list_line. Correct that line, then run the build again."
  fi
  if [ "$built_file" != "$APP_BUILT_FILE" ]; then
    fail "src/app/build-files.txt names the built file $built_file, and this build writes only $APP_BUILT_FILE. Correct the line or add the new built file to both build.sh and build.ps1."
  fi
  if ! [[ "$part_file" =~ ^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$ ]] || [[ "$part_file" == *..* ]]; then
    fail "src/app/build-files.txt names the source file $part_file. A source file is a path inside src/app/, such as parts/core.js, with letters, digits, periods, hyphens, and underscores. Correct that line, then run the build again."
  fi
  [ -f "$APP_DIR/$part_file" ] || fail "src/app/$part_file is listed in src/app/build-files.txt but the file is missing. Restore it from git, or remove its line, then run the build again."
  [ -s "$APP_DIR/$part_file" ] || fail "src/app/$part_file is listed in src/app/build-files.txt but the file is empty. Restore it from git, or remove its line, then run the build again."
  for listed_part in "${part_files[@]+"${part_files[@]}"}"; do
    [ "$listed_part" != "$part_file" ] || fail "src/app/build-files.txt lists $part_file twice. Remove one of the two lines, then run the build again."
  done
  part_files+=("$part_file")
done < <(tr -d '\r' < "$BUILD_LIST_FILE")
[ "${#part_files[@]}" -gt 0 ] || fail "src/app/build-files.txt lists no source file for $APP_BUILT_FILE. Add a line such as \"$APP_BUILT_FILE parts/core.js\", then run the build again."

# Only files listed in sha256sums.txt are copied, so an unexpected or changed library never reaches the output.
library_files=()
expected_hashes=()
while read -r expected_hash library_name; do
  [ -n "${expected_hash:-}" ] || continue
  # The checksum tool writes an asterisk before the name on some systems.
  library_name="${library_name#\*}"
  if ! [[ "${library_name:-}" =~ ^[A-Za-z0-9._-]+$ ]]; then
    fail "src/lib/sha256sums.txt has a line with a file name that is not allowed. A library file name has letters, digits, periods, hyphens, and underscores only. Correct that line, then run the build again."
  fi
  [ -f "$LIB_DIR/$library_name" ] || fail "src/lib/$library_name is listed in src/lib/sha256sums.txt but the file is missing. Restore the file from git, or remove its line, then run the build again."
  library_files+=("$library_name")
  expected_hashes+=("$expected_hash")
done < <(awk '{ gsub(/\r/, ""); if (NF > 0) { $1 = tolower($1) } print }' "$CHECKSUM_FILE")
[ "${#library_files[@]}" -gt 0 ] || fail "src/lib/sha256sums.txt does not list any library files. Restore that file from git, then run the build again."

# One run of the checksum tool gives the checksum of every library file, in the order of the list.
library_index=0
while read -r actual_hash _; do
  if [ "$actual_hash" != "${expected_hashes[$library_index]}" ]; then
    fail "src/lib/${library_files[$library_index]} does not match its checksum in src/lib/sha256sums.txt. If you replaced this library on purpose, update its line in that file. Otherwise restore the library file from git. Then run the build again."
  fi
  library_index=$((library_index + 1))
done < <(cd "$LIB_DIR" && files_sha256 "${library_files[@]}")
[ "$library_index" -eq "${#library_files[@]}" ] || fail "the checksum tool did not answer for every file in src/lib. Run the build again."

# A file in src/lib that has no checksum stops the build, so nothing is in that folder without a record.
for library_path in "$LIB_DIR"/*; do
  found_name="${library_path##*/}"
  [ "$found_name" != "sha256sums.txt" ] || continue
  is_listed=0
  for library_name in "${library_files[@]}"; do
    if [ "$library_name" = "$found_name" ]; then is_listed=1; fi
  done
  [ "$is_listed" -eq 1 ] || fail "src/lib/$found_name is not listed in src/lib/sha256sums.txt. Add its checksum to that file, or remove the file, then run the build again."
done

### Prepare Output Folder ###
if [ "$#" -eq 1 ] && [ -n "$1" ]; then
  # Another output folder must be new or empty, so the build never deletes files it did not write.
  if [ -e "$1" ] && { [ ! -d "$1" ] || [ -n "$(ls -A "$1")" ]; }; then
    fail "the output folder $1 is a file, or it already has files in it. Give a folder that is empty or does not exist yet."
  fi
  mkdir -p "$1"
  OUT_DIR="$(cd "$1" && pwd)"
  out_label="$1"
else
  # dist/ holds only build results, so deleting it first removes files that are no longer built.
  OUT_DIR="$REPO_ROOT/dist"
  out_label="dist/"
  rm -rf "$OUT_DIR"
fi
SCRIPTS_OUT="$OUT_DIR/SiteAssets/scripts"
STYLES_OUT="$OUT_DIR/SiteAssets/styles"
PAGES_OUT="$OUT_DIR/SitePages"
mkdir -p "$SCRIPTS_OUT" "$STYLES_OUT" "$PAGES_OUT"

### Work Out the Build Code ###
# The build code is the first characters of the SHA-256 checksum of every file the build reads, in this
# order, with carriage returns removed: the version, the list of parts, the entry point, each part, the
# style sheet, the web part's markup, and the checksums of the libraries. It changes whenever any of them
# changes, and it is never a date, so two builds of the same files give the same code. build.ps1 computes
# the same value.
code_files=("$VERSION_FILE" "$BUILD_LIST_FILE" "$ENTRY_FILE")
for part_file in "${part_files[@]}"; do
  code_files+=("$APP_DIR/$part_file")
done
code_files+=("$APP_DIR/trackmaster.css" "$APP_DIR/trackmaster.html.txt" "$CHECKSUM_FILE")
build_code="$(cat -- "${code_files[@]}" | tr -d '\r' | stdin_sha256)"
build_code="${build_code:0:$BUILD_CODE_LENGTH}"

echo "Building TrackMaster $app_version (build $build_code) into $out_label..."

### Copy Libraries ###
# Libraries are copied byte for byte into the scripts folder, and style sheets into the styles folder.
# A license text goes next to its library. It also goes into the styles folder when the library has a
# style sheet there, because a style sheet has no license notice of its own.
scripts_copies=()
styles_copies=()
for library_name in "${library_files[@]}"; do
  case "$library_name" in
    *.css)
      styles_copies+=("$LIB_DIR/$library_name")
      report_written "$STYLES_OUT/$library_name"
      ;;
    *.license.txt)
      scripts_copies+=("$LIB_DIR/$library_name")
      report_written "$SCRIPTS_OUT/$library_name"
      license_prefix="${library_name%.license.txt}"
      for other_name in "${library_files[@]}"; do
        case "$other_name" in
          "$license_prefix"*.css)
            styles_copies+=("$LIB_DIR/$library_name")
            report_written "$STYLES_OUT/$library_name"
            break
            ;;
        esac
      done
      ;;
    *)
      scripts_copies+=("$LIB_DIR/$library_name")
      report_written "$SCRIPTS_OUT/$library_name"
      ;;
  esac
done
[ "${#scripts_copies[@]}" -eq 0 ] || cp -- "${scripts_copies[@]}" "$SCRIPTS_OUT/"
[ "${#styles_copies[@]}" -eq 0 ] || cp -- "${styles_copies[@]}" "$STYLES_OUT/"

### Build trackmaster.js ###
parts_lines="$(mktemp)"
trap 'rm -f "$parts_lines"' EXIT

# Join the parts as they are, with carriage returns removed and one empty line between files. Every line
# ends in LF, including a last line that has no line ending in its file. build.ps1 joins them the same way.
parts_count=0
for part_file in "${part_files[@]}"; do
  [ "$parts_count" -eq 0 ] || echo
  print_lines_without_cr "$APP_DIR/$part_file"
  parts_count=$((parts_count + 1))
done > "$parts_lines"

tr -d '\r' < "$ENTRY_FILE" \
  | awk -v version_marker="$VERSION_MARKER" -v version="$app_version" \
        -v code_marker="$BUILD_CODE_MARKER" -v code="$build_code" \
        -v parts_marker="$PARTS_MARKER" -v parts_file="$parts_lines" -v quote="'" '
      $0 == parts_marker {
        while ((getline parts_line < parts_file) > 0) { print parts_line }
        next
      }
      $0 == version_marker {
        print "var TM_VERSION = " quote version quote ";"
        next
      }
      $0 == code_marker {
        print "var TM_BUILD = " quote code quote ";"
        next
      }
      { print }' \
  > "$SCRIPTS_OUT/$APP_BUILT_FILE"
report_written "$SCRIPTS_OUT/$APP_BUILT_FILE"

### Copy App Styles and Markup ###
copy_text_file "$APP_DIR/trackmaster.css" "$STYLES_OUT/trackmaster.css"
copy_text_file "$APP_DIR/trackmaster.html.txt" "$PAGES_OUT/trackmaster.html.txt"

if [ "$FILES_WRITTEN" -eq 1 ]; then
  echo "Build finished. Wrote 1 file to $out_label."
else
  echo "Build finished. Wrote $FILES_WRITTEN files to $out_label."
fi
