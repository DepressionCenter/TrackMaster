/*
This file is part of TrackMaster
tools/preact/preact-entry.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-11
Last Modified: 2026-12-11
Summary: The file that build-preact.js gives to esbuild. It puts Preact and its hooks on the page
         under two names, preact and preactHooks, so that plain scripts can use them.
Notes: See README file for documentation and full license information.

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
*/

import * as preact from 'preact';
import * as preactHooks from 'preact/hooks';

// Preact 11 is published as modules only, and a module sets no name on the page.
// Each name gets a plain copy of the module's functions that no other script can change.
window.preact = Object.freeze(Object.assign({}, preact));
window.preactHooks = Object.freeze(Object.assign({}, preactHooks));
