#!/usr/bin/env bash
# This file is part of TrackMaster
# build.sh
# Author(s): Gabriel Mongefranco.
# Created: 2026-12-11
# Last Modified: 2026-12-14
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
# The shared SharePoint library, spdev.js. Its parts go inside its frame, src/spdev/spdev.js.
SPDEV_DIR="$SRC_DIR/spdev"
SPDEV_VERSION_FILE="$SPDEV_DIR/version.txt"
SPDEV_BUILD_LIST_FILE="$SPDEV_DIR/build-files.txt"
SPDEV_FRAME_FILE="$SPDEV_DIR/spdev.js"
# The one built file that src/spdev/build-files.txt may name.
SPDEV_BUILT_FILE='spdev.js'
# The build replaces each of these exact lines in src/spdev/spdev.js. build.ps1 and
# src/spdev/tests/load-library.js have the same three lines.
SPDEV_TITLE_MARKER='// spdev.js: the build puts the version of the library on this line.'
SPDEV_VERSION_MARKER="var SPDEV_VERSION = '';"
SPDEV_PARTS_MARKER='// The build puts the parts of the library here.'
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

# Stops the build when a file starts with a byte order mark, the three bytes EF BB BF that some editors
# write before the text. The build would take those bytes as part of the first line, and the message
# about that line would point at text that looks correct. $1 is the file, and $2 is its name in messages.
# It uses bash alone, so it starts no other program.
check_no_byte_order_mark() {
  local first_bytes=''
  # With an empty delimiter, read stops only at a zero byte, so a line ending counts as any other byte.
  # It answers "not finished" for a file of fewer than three bytes, which is not a failure here.
  IFS= read -r -d '' -n 3 first_bytes < "$1" || true
  case "$first_bytes" in
    $'\xEF\xBB\xBF'*) fail "$2 starts with a byte order mark. Save it as UTF-8 without a byte order mark, then run the build again." ;;
  esac
}

# Reads the version in a version file: the first line that is not empty and does not start with #.
# Puts it in version_read. $1 is the file, $2 is its name in messages, and $3 is an example of a version.
read_version() {
  check_no_byte_order_mark "$1" "$2"
  version_read="$(awk '{ gsub(/\r/, ""); sub(/^[ \t]+/, ""); sub(/[ \t]+$/, "") } $0 == "" || /^#/ { next } { print; exit }' "$1")"
  if ! [[ "$version_read" =~ ^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$ ]]; then
    fail "$2 must have one version, such as $3, made of letters, digits, periods, hyphens, and plus signs. A version starts with a letter or a digit and has at most 40 characters. Correct that file and run the build again."
  fi
}

# Stops the build unless a file has each of three exact lines once, because the build replaces those lines.
# $1 is the file, $2 is its name in messages, and $3, $4, and $5 are the three lines.
check_markers() {
  local marker_file="$1" marker_label="$2" first_count second_count third_count
  check_no_byte_order_mark "$marker_file" "$marker_label"
  # Counts the three lines in one pass over the file.
  read -r first_count second_count third_count < <(
    awk -v first="$3" -v second="$4" -v third="$5" '
      { gsub(/\r/, "") }
      $0 == first { a++ } $0 == second { b++ } $0 == third { c++ }
      END { print a + 0, b + 0, c + 0 }' "$marker_file")
  check_marker "$marker_label" "$3" "$first_count"
  check_marker "$marker_label" "$4" "$second_count"
  check_marker "$marker_label" "$5" "$third_count"
}

# Stops the build unless a line was counted once. $1 is the file's name in messages, $2 is the line, and
# $3 is how many times the file has it.
check_marker() {
  [ "$3" = "1" ] || fail "$1 must contain the line \"$2\" exactly once, but it appears $3 times. Keep that one line as it is written, then run the build again."
}

# Reads a list of the source files that go into one built file. Each line of the list has the built file,
# a space, and the source file. A line that starts with # is a comment. Puts the source files in
# listed_files, in the order of the list. $1 is the list, $2 is its name in messages, $3 is the folder of
# the source files, $4 is that folder's name in messages, $5 is the one built file that the list may name,
# and $6 is an example of a source file.
read_build_list() {
  local list_file="$1" list_label="$2" source_dir="$3" source_label="$4" allowed_built_file="$5" example_part="$6"
  local list_line built_file part_file extra_word listed_part
  listed_files=()
  check_no_byte_order_mark "$list_file" "$list_label"
  while IFS= read -r list_line || [ -n "$list_line" ]; do
    read -r built_file part_file extra_word <<< "$list_line" || true
    [ -n "${built_file:-}" ] || continue
    case "$built_file" in '#'*) continue ;; esac
    if [ -z "${part_file:-}" ] || [ -n "${extra_word:-}" ]; then
      fail "$list_label has a line that is not \"built file, space, source file\": $list_line. Correct that line, then run the build again."
    fi
    if [ "$built_file" != "$allowed_built_file" ]; then
      fail "$list_label names the built file $built_file, and the only built file that this list may name is $allowed_built_file. Correct the line, or add the new built file to both build.sh and build.ps1."
    fi
    if ! [[ "$part_file" =~ ^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$ ]] || [[ "$part_file" == *..* ]]; then
      fail "$list_label names the source file $part_file. A source file is a path inside $source_label/, such as $example_part, with letters, digits, periods, hyphens, and underscores. Correct that line, then run the build again."
    fi
    [ -f "$source_dir/$part_file" ] || fail "$source_label/$part_file is listed in $list_label but the file is missing. Restore it from git, or remove its line, then run the build again."
    [ -s "$source_dir/$part_file" ] || fail "$source_label/$part_file is listed in $list_label but the file is empty. Restore it from git, or remove its line, then run the build again."
    for listed_part in "${listed_files[@]+"${listed_files[@]}"}"; do
      [ "$listed_part" != "$part_file" ] || fail "$list_label lists $part_file twice. Remove one of the two lines, then run the build again."
    done
    listed_files+=("$part_file")
  done < <(tr -d '\r' < "$list_file")
  [ "${#listed_files[@]}" -gt 0 ] || fail "$list_label lists no source file for $allowed_built_file. Add a line such as \"$allowed_built_file $example_part\", then run the build again."
}

# Prints files joined as they are, with carriage returns removed and one empty line between files. Every
# line ends in LF, including a last line that has no line ending in its file. build.ps1 joins them the
# same way. $1 is the folder of the files, and the other values are the files in the order to join them.
join_parts() {
  local source_dir="$1" parts_count=0 part_file
  shift
  for part_file in "$@"; do
    [ "$parts_count" -eq 0 ] || echo
    print_lines_without_cr "$source_dir/$part_file"
    parts_count=$((parts_count + 1))
  done
}

# Writes a built file: a copy of a source file with three of its lines replaced. $1 is the source file,
# $2 is a file with the joined parts, and $3 is the file to write. The line $4 becomes the line $5, the
# line $6 becomes the line $7, and the line $8 becomes the lines of the joined parts.
write_built_file() {
  tr -d '\r' < "$1" \
    | awk -v first_marker="$4" -v first_line="$5" -v second_marker="$6" -v second_line="$7" \
          -v parts_marker="$8" -v parts_file="$2" '
        $0 == parts_marker {
          while ((getline parts_line < parts_file) > 0) { print parts_line }
          next
        }
        $0 == first_marker { print first_line; next }
        $0 == second_marker { print second_line; next }
        { print }' \
    > "$3"
  report_written "$3"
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

for source_file in app/trackmaster.js app/trackmaster.css app/trackmaster.html.txt app/version.txt app/build-files.txt lib/sha256sums.txt \
    spdev/spdev.js spdev/version.txt spdev/build-files.txt; do
  [ -f "$SRC_DIR/$source_file" ] || fail "src/$source_file is missing. Restore it from git and run the build again."
done

read_version "$VERSION_FILE" 'src/app/version.txt' '2.0-beta1'
app_version="$version_read"
read_version "$SPDEV_VERSION_FILE" 'src/spdev/version.txt' '0.1.0'
spdev_version="$version_read"

check_markers "$ENTRY_FILE" 'src/app/trackmaster.js' "$VERSION_MARKER" "$BUILD_CODE_MARKER" "$PARTS_MARKER"
check_markers "$SPDEV_FRAME_FILE" 'src/spdev/spdev.js' "$SPDEV_TITLE_MARKER" "$SPDEV_VERSION_MARKER" "$SPDEV_PARTS_MARKER"

read_build_list "$BUILD_LIST_FILE" 'src/app/build-files.txt' "$APP_DIR" 'src/app' "$APP_BUILT_FILE" 'parts/core.js'
part_files=("${listed_files[@]}")
read_build_list "$SPDEV_BUILD_LIST_FILE" 'src/spdev/build-files.txt' "$SPDEV_DIR" 'src/spdev' "$SPDEV_BUILT_FILE" 'parts/requests.js'
spdev_part_files=("${listed_files[@]}")

# Only files listed in sha256sums.txt are copied, so an unexpected or changed library never reaches the output.
# A byte order mark would become part of the first checksum, and the message would then name a library
# file that has not changed.
check_no_byte_order_mark "$CHECKSUM_FILE" 'src/lib/sha256sums.txt'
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
  # The -- keeps a folder name that starts with a hyphen from being read as an option.
  if [ -e "$1" ] && { [ ! -d "$1" ] || [ -n "$(ls -A -- "$1")" ]; }; then
    fail "the output folder $1 is a file, or it already has files in it. Give a folder that is empty or does not exist yet."
  fi
  mkdir -p -- "$1"
  OUT_DIR="$(cd -- "$1" && pwd)"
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
# order, with carriage returns removed: the app's version, its list of parts, its entry point, each of its
# parts, the style sheet, the web part's markup, and the checksums of the libraries, and then the shared
# SharePoint library's version, its list of parts, its frame, and each of its parts. It changes whenever
# any of them changes, and it is never a date, so two builds of the same files give the same code.
# build.ps1 computes the same value.
code_files=("$VERSION_FILE" "$BUILD_LIST_FILE" "$ENTRY_FILE")
for part_file in "${part_files[@]}"; do
  code_files+=("$APP_DIR/$part_file")
done
code_files+=("$APP_DIR/trackmaster.css" "$APP_DIR/trackmaster.html.txt" "$CHECKSUM_FILE")
code_files+=("$SPDEV_VERSION_FILE" "$SPDEV_BUILD_LIST_FILE" "$SPDEV_FRAME_FILE")
for part_file in "${spdev_part_files[@]}"; do
  code_files+=("$SPDEV_DIR/$part_file")
done
build_code="$(cat -- "${code_files[@]}" | tr -d '\r' | stdin_sha256)"
build_code="${build_code:0:$BUILD_CODE_LENGTH}"

echo "Building TrackMaster $app_version (build $build_code) and spdev.js $spdev_version into $out_label..."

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
        if [[ "$other_name" == *.css && "$other_name" == "$license_prefix"* ]]; then
          styles_copies+=("$LIB_DIR/$library_name")
          report_written "$STYLES_OUT/$library_name"
          break
        fi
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

### Build spdev.js ###
# The joined parts of each built file go through one temporary file, which the script removes when it ends.
parts_lines="$(mktemp)"
trap 'rm -f "$parts_lines"' EXIT

# The first line of the built file says which version of the library it is. build.ps1 and
# src/spdev/tests/load-library.js write the same line.
join_parts "$SPDEV_DIR" "${spdev_part_files[@]}" > "$parts_lines"
write_built_file "$SPDEV_FRAME_FILE" "$parts_lines" "$SCRIPTS_OUT/$SPDEV_BUILT_FILE" \
  "$SPDEV_TITLE_MARKER" "// spdev.js $spdev_version, the shared SharePoint library of Automators Anonymous. License: GNU GPL v3 or later, in the notice below." \
  "$SPDEV_VERSION_MARKER" "var SPDEV_VERSION = '$spdev_version';" \
  "$SPDEV_PARTS_MARKER"

### Build trackmaster.js ###
join_parts "$APP_DIR" "${part_files[@]}" > "$parts_lines"
write_built_file "$ENTRY_FILE" "$parts_lines" "$SCRIPTS_OUT/$APP_BUILT_FILE" \
  "$VERSION_MARKER" "var TM_VERSION = '$app_version';" \
  "$BUILD_CODE_MARKER" "var TM_BUILD = '$build_code';" \
  "$PARTS_MARKER"

### Copy App Styles and Markup ###
copy_text_file "$APP_DIR/trackmaster.css" "$STYLES_OUT/trackmaster.css"
copy_text_file "$APP_DIR/trackmaster.html.txt" "$PAGES_OUT/trackmaster.html.txt"

if [ "$FILES_WRITTEN" -eq 1 ]; then
  echo "Build finished. Wrote 1 file to $out_label."
else
  echo "Build finished. Wrote $FILES_WRITTEN files to $out_label."
fi
