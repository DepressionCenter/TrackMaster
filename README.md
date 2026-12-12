<!--
This file is part of TrackMaster
README.md - Main documentation file for the TrackMaster application.
Author(s): Author(s): Gabriel Mongefranco; Victoria Bennett; Conni Harrigan; et. all.
Created: 2023
Last Modified: 2026-12-11
Summary: TrackMaster is a membership tracking tool and CRM for research centers and institutes at the University of Michigan.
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

-->
![Depression Center Logo](https://github.com/DepressionCenter/.github/blob/main/images/EFDCLogo_375w.png "depressioncenter.org")

# TrackMaster™

## Description
TrackMaster™ is an open-source, SharePoint-based CRM and membership management system for research centers, institutes, cores, and labs. It tracks members, activities, publications, and reporting data in Microsoft 365.

The project includes code and instructions for automating membership workflows such as newsletters and recurring administrative tasks. Research administrators can adapt the lists, reports, and automation to manage a center's community without adopting a separate CRM platform.

Complete deployment and usage documentation is available in the Eisenberg Family Depression Center knowledge base.



## Quick Start Guide

### Prerequisites
Before deploying or administering TrackMaster, ensure you have the following:

**Microsoft 365 Environment**
- A Microsoft 365 subscription through your employer that includes SharePoint Online
- A SharePoint Online site to which you have Site Collection Administrator rights
- Power Platform environment access (required for Power Automate flows)

**Local Tooling**
- [PowerShell 7](https://aka.ms/powershell) — required for all scripts in this repository
- [PnP.PowerShell](https://pnp.github.io/powershell/) — used for SharePoint site export and deployment
- [Power Platform CLI (`pac`)](https://aka.ms/PowerAppsCLI) — used for Power Automate solution export and version control

### Installation

1. **Install PowerShell 7** — download and run the MSI installer from [https://aka.ms/powershell](https://aka.ms/powershell). Open all subsequent terminal sessions using `pwsh.exe`, not `powershell.exe`.

2. **Install PnP.PowerShell** — open PowerShell 7 as Administrator and run:
   ```powershell
   Install-Module PnP.PowerShell -RequiredVersion 1.12.0 -Scope AllUsers -AllowClobber
   ```
   <sub>Version 1.12.0 is required. PnP.PowerShell v2+ requires an Entra ID app registration, which is not available in most corporate environments.</sub>

3. **Install Power Platform CLI** — download and run the MSI installer from [https://aka.ms/PowerAppsCLI](https://aka.ms/PowerAppsCLI).

4. **Set PowerShell execution policy** — in PowerShell 7 as Administrator:
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   ```

5. **Clone this repository** and navigate to the project root:
   ```powershell
   git clone https://github.com/DepressionCenter/TrackMaster.git
   cd TrackMaster
   ```

### Launching TrackMaster
TrackMaster is a SharePoint Online application — no local server or build step is required. Simply navigate to your SharePoint site in a web browser.

**Eisenberg Family Depression Center staff** should use:
[https://umhealth.sharepoint.com/sites/DepressionCenter-TrackMaster](https://umhealth.sharepoint.com/sites/DepressionCenter-TrackMaster)



## Documentation
View the documentation at the [Depression Center Knowledge Base](https://teamdynamix.umich.edu/TDClient/210/DepressionCenter/KB/?CategoryID=846).

Design and planning pages for developers are in the [docs folder](docs/README.md): redesign overview, target data model, entity relationship diagrams, organizations and Peer-to-Peer design, Power Automate flow impact, and data migration plan.


## Additional Resources
None.



## About the Team
The tool was developed by a cohort team of 5 members from the [ITS 2023 internship](https://its.umich.edu/internship/cohorts).



## Contact
To get in touch, contact the individual developers in the check-in history or email trackmaster@umich.edu.

If you need assistance identifying a contact person, email the EFDC's Mobile Technologies Core at: efdc-mobiletech@umich.edu.



## Credits
### Authors:
+ [Gabriel Mongefranco](https://gabriel.mongefranco.com) [(@gabrielmongefranco)](https://github.com/gabrielmongefranco)
+ Conni Harrigan
+ Victoria Bennett

#### Contributors:
+ Eisenberg Family Depression Center [(@DepressionCenter)](https://github.com/DepressionCenter/)
+ ITS Summer Internship 2023 and 2024 cohorts
+ [Jeremy Gluskin](https://www.linkedin.com/in/jeremy-gluskin-16980623/) [(@jerm-ops)](https://github.com/jerm-ops) - Revenue Lifecycle System Coordinator, Quality - Patient Safety, Michigan Medicine. Wrote the SharePoint REST patterns that the SharePoint development skill and the shared SharePoint library draw on.
+ [Shelley Boa](https://www.linkedin.com/in/shelleyboa/) [(@blondilox-ai)](https://github.com/blondilox-ai) - Program Manager, Internal Medicine / Pulmonology & Critical Care, Michigan Medicine. Contributed to those patterns and to the interface patterns.


A huge thank you to the ITS Summer Internship teams who created TrackMaster for the Eisenberg Family Depression Center! The project teams include:

***ITS Summer Internship 2023 Project Cohort:*** 
+ Amit Nyamagoudar - anyamag@umich.edu
+ Avinash Singh - singhav@umich.edu
+ Nivethaa Srijayanthi Ravichandran - nivethaa@umich.edu
+ Reed McAlpin - rmcalpin@umich.edu
+ Taha Abbas - tahaa@umich.edu

***ITS Summer Internship 2024 Project Cohort:*** 
+ Mohammad Arjamand Ali - mohamma@umich.edu
+ Atharva Mandar Kulkarni - atharvak@umich.edu
+ Zhanfeng Charlie Zheng - zfzheng@umich.edu
+ Sandeep Dwarkaprasad Jala - jsandeep@umich.edu

***Project sponsors:***
+ Conni Harrigan
+ [Gabriel Mongefranco](https://gabriel.mongefranco.com) [(@gabrielmongefranco)](https://github.com/gabrielmongefranco)
+ Victoria Bennett



#### This work is based in part on the following projects, libraries and/or studies:
+ [DataLaVista](https://code.depressioncenter.org/datalavista) - DataLaVista™ is a lightweight, client-side reporting and dashboard toolkit. It brings the full power of SQL directly to your browser, allowing you to build high-performance visualizations without the need for expensive server-side licenses or complex backend infrastructure.
+ [Modern Script Editor](https://github.com/pnp/sp-dev-fx-webparts/tree/main/samples/react-script-editor) - The PnP/SPFX delivery vehicle used to deploy this "Unit" into modern SharePoint environments.
+ [Microsoft SharePoint REST API](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/get-to-know-the-sharepoint-rest-service) - The primary data uplink for retrieving SharePoint List items and Document Library metadata.
+ [Sitenalyzer](https://github.com/DepressionCenter/Sitenalyzer) - Sitenalyzer helps you extract a data dictionary and security information from your SharePoint sites.
+ [Preact](https://preactjs.com/) - Draws the parts of a screen, and changes only the parts that differ when the data changes. The TrackMaster app uses it to draw every screen. A copy of Preact 11.3.0, with its hooks, is included in `dist/SiteAssets/scripts`. License: MIT.
+ [SheetJS](https://sheetjs.com/) - Reads and writes spreadsheet files. The TrackMaster app includes it to read and write Excel files. A copy of SheetJS Community Edition 0.20.3 is included in `dist/SiteAssets/scripts`. License: Apache License 2.0.
+ [Tabulator](https://tabulator.info/) - Creates interactive tables. The TrackMaster app includes it for tables that people sort and filter. A copy of Tabulator 6.7.1 is included in `dist/SiteAssets`. License: MIT.
+ See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for the full license texts of the included libraries.


## License
### Copyright Notice
Copyright © 2023-2026 The Regents of the University of Michigan


### Software and Library License
This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License along with this program. If not, see <https://www.gnu.org/licenses/gpl-3.0-standalone.html>.


### Shared SharePoint Library License
The shared SharePoint library, `spdev.js` (Automators Anonymous' SharePoint Dev Library), is the one part of this repository with another license, so that other projects can use it more easily. Its files are in `src/spdev`. It is licensed under the Apache License, Version 2.0. You may not use it except in compliance with the License. You may obtain a copy of the License in [src/spdev/LICENSE](src/spdev/LICENSE) or at <http://www.apache.org/licenses/LICENSE-2.0>.

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

The library's authors are Gabriel Mongefranco, Jeremy Gluskin, and Shelley Boa. See [src/spdev/NOTICE](src/spdev/NOTICE).


### Documentation License
Permission is granted to copy, distribute and/or modify this document 
under the terms of the GNU Free Documentation License, Version 1.3 
or any later version published by the Free Software Foundation; 
with no Invariant Sections, no Front-Cover Texts, and no Back-Cover Texts. 
You should have received a copy of the license included in the section entitled "GNU 
Free Documentation License". If not, see <https://www.gnu.org/licenses/fdl-1.3-standalone.html>



## Citation
If you find this repository, code or paper useful for your research, please cite it.

----

Copyright © 2023-2026 The Regents of the University of Michigan
