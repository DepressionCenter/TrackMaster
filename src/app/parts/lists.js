/*
This file is part of TrackMaster
src/app/parts/lists.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-16
Summary: The table of lists. It has the definition of every TrackMaster list and of the Record
         Files library: the internal name, the display name, the description, and every column
         with its settings. It also has the 12 starting rows. List setup, the forms, and the
         migration all read the lists from here.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js.
       docs/data-model.md describes the same lists for people. Change both together.
       A new option of a choice column is added here first. List setup then adds it to the site.
       An internal name never changes after a site has the list or the column.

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

(function () {
    'use strict';

    // ### The Options of Choice Columns ###

    // State and province options, as on the current People list.
    var STATES = ['Alabama', 'Alaska', 'Alberta', 'American Samoa', 'Arizona', 'Arkansas', 'British Columbia',
        'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
        'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Manitoba', 'Maryland', 'Massachusetts',
        'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'Newfoundland and Labrador',
        'New Brunswick', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
        'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ohio', 'Oklahoma', 'Ontario', 'Oregon', 'Pennsylvania',
        'Puerto Rico', 'Prince Edward Island', 'Rhode Island', 'Quebec', 'Saskatchewan', 'South Carolina', 'South Dakota',
        'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
        'Yukon'];

    // Country and region options, as on the current People list.
    var COUNTRIES = ['Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Antigua and Barbuda', 'Argentina',
        'Armenia', 'Austria', 'Azerbaijan', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin',
        'Bhutan', 'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso',
        'Burundi', 'Cabo Verde', 'Cambodia', 'Cameroon', 'Canada', 'Central African Republic', 'Chad', 'Channel Islands',
        'Chile', 'China', 'Colombia', 'Comoros', 'Congo', 'Costa Rica', 'Côte d\'Ivoire', 'Croatia', 'Cuba', 'Cyprus',
        'Czech Republic', 'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic', 'DR Congo', 'Ecuador', 'Egypt',
        'El Salvador', 'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia', 'Faeroe Islands', 'Finland',
        'France', 'French Guiana', 'Gabon', 'Gambia', 'Georgia', 'Germany', 'Ghana', 'Gibraltar', 'Greece', 'Grenada',
        'Guatemala', 'Guinea', 'Guinea-Bissau', 'Guyana', 'Haiti', 'Holy See', 'Honduras', 'Hong Kong', 'Hungary',
        'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Isle of Man', 'Israel', 'Italy', 'Jamaica', 'Japan',
        'Jordan', 'Kazakhstan', 'Kenya', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Latvia', 'Lebanon', 'Lesotho', 'Liberia',
        'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Macao', 'Madagascar', 'Malawi', 'Malaysia', 'Maldives',
        'Mali', 'Malta', 'Mauritania', 'Mauritius', 'Mayotte', 'Mexico', 'Moldova', 'Monaco', 'Mongolia', 'Montenegro',
        'Morocco', 'Mozambique', 'Myanmar', 'Namibia', 'Nepal', 'Netherlands', 'Nicaragua', 'Niger', 'Nigeria',
        'North Korea', 'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Panama', 'Paraguay', 'Peru', 'Philippines',
        'Poland', 'Portugal', 'Qatar', 'Réunion', 'Romania', 'Russia', 'Rwanda', 'Saint Helena', 'Saint Kitts and Nevis',
        'Saint Lucia', 'Saint Vincent and the Grenadines', 'San Marino', 'Sao Tome & Principe', 'Saudi Arabia', 'Senegal',
        'Serbia', 'Seychelles', 'Sierra Leone', 'Singapore', 'Slovakia', 'Slovenia', 'Somalia', 'South Africa',
        'South Korea', 'South Sudan', 'Spain', 'Sri Lanka', 'State of Palestine', 'Sudan', 'Suriname', 'Sweden',
        'Switzerland', 'Syria', 'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'The Bahamas', 'Timor-Leste', 'Togo',
        'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Uganda', 'Ukraine', 'United Arab Emirates',
        'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan', 'Venezuela', 'Vietnam', 'Western Sahara', 'Yemen',
        'Zambia', 'Zimbabwe'];

    // Honorific options, as on the current People list.
    var HONORIFICS = ['Mr.', 'Ms.', 'Mrs.', 'Mx.', 'Dr.', 'Sir', 'Rev. Dr.', 'Ing.', 'Eur. Ing.', 'Professor', 'Father',
        'Mother', 'Sis.', 'Fr.', 'Pr.', 'Br.', 'Sr.', 'Elder', 'Rabbi', 'Shaykh', 'Emi.', 'Roshi', 'Sensei', 'Ven.'];

    // Job rank options, as on the current People list.
    var JOB_RANKS = ['Learner', 'Research Fellow', 'Assistant Professor', 'Assistant Research Investigator',
        'Assistant Research Scientist', 'Clinical Assistant Professor', 'Collegiate Assistant Professor',
        'Research Assistant Professor', 'Associate Professor', 'Associate Research Investigator',
        'Associate Research Scientist', 'Clinical Associate Professor', 'Collegiate Associate Professor',
        'Research Associate Professor', 'Clinical Professor', 'Collegiate Professor', 'Research Investigator',
        'Research Professor', 'Research Scientist', 'Emerita', 'Emeritus', 'Professor'];

    // Program cycle options, as on the current Program Cycle Summary list.
    var CYCLES = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032',
        'FY2019-2020', 'FY2020-2021', 'FY2021-2022', 'FY2022-2023', 'FY2023-2024', 'FY2024-2025', 'FY2025-2026',
        'FY2026-2027', 'FY2027-2028', 'FY2028-2029', 'FY2029-2030', 'FY2030-2031', 'FY2031-2032', 'FY2032-2033',
        '2019-2020', '2020-2021', '2021-2022', '2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027',
        '2027-2028', '2028-2029', '2029-2030', '2030-2031', '2031-2032', '2032-2033', '2019-Fall', '2020-Fall',
        '2021-Fall', '2022-Fall', '2023-Fall', '2024-Fall', '2025-Fall', '2026-Fall', '2027-Fall', '2028-Fall',
        '2029-Fall', '2030-Fall', '2031-Fall', '2032-Fall', '2019-Winter', '2020-Winter', '2021-Winter', '2022-Winter',
        '2023-Winter', '2024-Winter', '2025-Winter', '2026-Winter', '2027-Winter', '2028-Winter', '2029-Winter',
        '2030-Winter', '2031-Winter', '2032-Winter', '2019-Summer', '2020-Summer', '2021-Summer', '2022-Summer',
        '2023-Summer', '2024-Summer', '2025-Summer', '2026-Summer', '2027-Summer', '2028-Summer', '2029-Summer',
        '2030-Summer', '2031-Summer', '2032-Summer'];

    // Publisher options, as on the current Citations list.
    var PUBLISHERS = ['ABC News', 'American Journal of Psychiatry', 'AP News', 'BBC News',
        'Canadian Primary Care Sentinel Surveillance Network (CPCSSN)', 'CNN', 'Fox', 'Fox News',
        'Harvard Health Publishing', 'IntuitionLabs', 'JAMA Psychiatry', 'Johns Hopkins Medicine',
        'Journal of Medical Internet Research', 'Mayo Clinic', 'Mental Health America',
        'National Alliance on Mental Illness (NAMI)', 'Nature Medicine', 'Newsbreak', 'NPR', 'Other', 'Oxford Academic',
        'PBS', 'Psychiatric Times', 'Psychology Today', 'PubMed', 'Queen\'s University', 'Royal College of Nursing',
        'SLEEP', 'Skywork.ai', 'South Dakota Pharmacists Association (SDPHA)', 'The Lancet Psychiatry',
        'The New York Times', 'Touched by Type 1', 'U.S. News & World Report', 'University of California',
        'University of California, Irvine', 'University of Michigan', 'University of Michigan - Dearborn',
        'University of Michigan - Flint', 'University of Michigan Press', 'University of Oregon', 'WebMD',
        'World Health Organization (WHO)', 'World Sleep Society'];

    // Journal options, as on the current Publications list.
    var JOURNALS = ['ABC News', 'Acta Psychiatrica Scandinavica', 'Acta Psychologica', 'Addiction', 'Advanced Materials',
        'Alzheimer Disease and Associated Disorders', 'Alzheimer’s and Dementia', 'Amazon', 'Amazon Publishing',
        'American Journal of Epidemiology', 'American Journal of Political Science', 'American Journal of Psychiatry',
        'American Journal of Public Health', 'American Psychologist', 'Annals of Clinical Psychiatry',
        'Annual Review of Anthropology', 'Annual Review of Clinical Psychology', 'Annual Review of Public Health',
        'arXiv', 'Assessment', 'Audible', 'Autism', 'Behaviour Research and Therapy', 'Bioinformatics',
        'Biological Psychiatry', 'Biological Psychiatry Global Open Science', 'Bipolar Disorders', 'BJPsych Open',
        'Brain: A Journal of Neurology', 'Ca-A Cancer Journal for Clinicians', 'Cell',
        'Child and Adolescent Psychiatry and Mental Health', 'Child Development',
        'Chinese Journal of Clinical Psychology', 'Chinese Journal of Psychology', 'Circulation', 'Circulation Research',
        'Clinical Diabetes', 'Clinical Psychology Review', 'CNN', 'Comprehensive R Archive Network (CRAN)',
        'Depression and Anxiety', 'Diabetes', 'Diabetes Care', 'Diabetes Care On Air',
        'Diabetes Research and Clinical Practice', 'Diabetes Spectrum', 'Diabetes, Obesity, and Cardiometabolic CARE',
        'Diabetologia', 'Environmental Health Perspectives', 'Environmental Science & Technology', 'Ethics',
        'European Child & Adolescent Psychiatry', 'European Heart Journal', 'Evidence-Based Mental Health', 'Fox',
        'Fox News', 'Frontiers in Psychiatry', 'Frontiers in Psychology', 'General Psychiatry', 'GitHub',
        'Harvard Review of Psychiatry', 'Health Affairs', 'Health Psychology Review',
        'IEEE Transactions on Biomedical Engineering', 'Indian Journal of Psychiatry', 'Infant and Child Development',
        'International Journal of Bipolar Disorders', 'JAMA Cardiology', 'JAMA Psychiatry',
        'JAMA: The Journal of the American Medical Association', 'Journal of Affective Disorders',
        'Journal of Behavioral Addictions', 'Journal of Biomedical Informatics',
        'Journal of Child Psychology and Psychiatry', 'Journal of Child Psychology and Psychiatry and Allied Disciplines',
        'Journal of Clinical Sleep Medicine', 'Journal of Consulting and Clinical Psychology',
        'Journal of Epidemiology and Community Health', 'Journal of Health Economics', 'Journal of Law Reform',
        'Journal of Medical Internet Research', 'Journal of Neurology, Neurosurgery and Psychiatry',
        'Journal of Neuroscience', 'Journal of Psychiatric Research', 'Journal of Psychopathology and Clinical Science',
        'Journal of Sleep Research', 'Journal of the American Academy of Child & Adolescent Psychiatry',
        'Journal of the American Academy of Child and Adolescent Psychiatry', 'Journal of the American Chemical Society',
        'Journal of the American College of Cardiology', 'Journal of the American Medical Informatics Association',
        'Journal of the American Statistical Association', 'Lancet Diabetes & Endocrinology', 'LGBT Health', 'LIFE',
        'Michigan Journal of Community Service Learning', 'Michigan Journal of Economics', 'Michigan Journal of Medicine',
        'Michigan Public', 'Michigan Quarterly Review', 'Michigan Technology Community News',
        'MMWR Recommendations and Reports', 'Molecular Autism', 'Molecular Cancer', 'Molecular Psychiatry', 'MSNBC',
        'Nature', 'Nature Biotechnology', 'Nature Climate Change', 'Nature Communications', 'Nature Genetics',
        'Nature Human Behaviour', 'Nature Medicine', 'Nature Nanotechnology', 'Nature Neuroscience',
        'Nature Reviews Endocrinology', 'Nature Reviews Microbiology', 'NBC', 'Neuron',
        'Neuroscience and Biobehavioral Reviews', 'New England Journal of Medicine', 'New York Times', 'NPR', 'NPR News',
        'Open Journal of Psychiatry', 'Other', 'PBS', 'PLOS Medicine', 'PNAS Nexus', 'Premier Journal of Psychology',
        'Proceedings of the National Academy of Sciences of the United States of America (PNAS)', 'Psychiatry Research',
        'Psychological Assessment', 'Psychological Bulletin', 'Psychological Medicine', 'Psychological Science',
        'Psychotherapy and Psychosomatics', 'PubMed Central', 'Schizophrenia', 'Schizophrenia Bulletin', 'Science',
        'Science Advances', 'Sketchfab', 'Sleep', 'Sleep Medicine', 'Sleep Medicine Reviews', 'Social Science & Medicine',
        'Taiwanese Society of Psychiatry', 'Telangana Journal of Psychiatry', 'The American Economic Review',
        'The American Journal of Geriatric Psychiatry', 'The American Journal of Psychiatry',
        'The American Journal of Sociology', 'The BMJ (British Medical Journal)', 'The Economist',
        'The Journal of Clinical Endocrinology & Metabolism', 'The Lancet', 'The Lancet Diabetes & Endocrinology',
        'The Lancet Psychiatry', 'The Lancet Public Health', 'TIME', 'Translational Psychiatry',
        'Trends in Cognitive Sciences', 'U-M Health Research Resource Library (KB)', 'University of Michigan Press',
        'Wall Street Journal', 'WEMU', 'World Psychiatry'];

    var CONTACT_TYPES = ['Member', 'Prospective Member', 'Alumni', 'Community Partner', 'EFDC Leadership', 'EFDC Staff',
        'Peer-to-Peer Partner', 'U-M Communication Contact', 'U-M External Partner', 'U-M Partner', 'U-M Staff',
        'Undergraduate Student', 'Vendor', 'Other'];
    var PROGRAM_TYPES = ['Grant', 'Research incubator', 'Peer to Peer', 'Presentation series', 'Ongoing program',
        'Project', 'Other program'];
    var APPLICATION_STATUSES = ['Inquiry', 'Applied', 'Under review', 'Accepted', 'Completed', 'Declined', 'Withdrawn'];
    var BUDGET_CATEGORIES = ['General', 'Campaign', 'Conference', 'Education Activities', 'Food and Snacks',
        'Promotion Activities', 'Recognition Activities'];
    var ORGANIZATION_TYPES = ['School', 'School district', 'Intermediate school district', 'University', 'Health system',
        'Foundation', 'Community partner', 'Vendor', 'Government agency', 'Other'];

    // How a reminder rule or a cleanup rule compares a column with a value.
    var CONDITIONS = ['equals', 'does not equal', 'is one of', 'is not one of', 'is empty', 'is not empty'];

    // The internal names of the lists, without the document library. Three columns offer them as choices.
    var TM_LIST_NAMES = ['tmUmSchools', 'tmUmDepartments', 'tmOrganizations', 'tmTeams', 'tmGroups', 'tmPrograms',
        'tmConsultationTypes', 'tmPeople', 'tmPersonEmails', 'tmOrganizationContacts', 'tmGroupMemberships',
        'tmCommunityRules', 'tmProgramCycles', 'tmProgramApplications', 'tmProgramSteps', 'tmApplicationSteps',
        'tmProgramApplicationContacts', 'tmProgramBudgetEntries', 'tmConsultations', 'tmEvents', 'tmEventParticipants',
        'tmPublications', 'tmCitations', 'tmReferrals', 'tmEmailTracker', 'tmEmailRecipients', 'tmFormSubmissions',
        'tmInteractions', 'tmInteractionPeople', 'tmAutomations', 'tmAutomationRequests', 'tmDigitalAssets',
        'tmTaxonomy', 'tmTags', 'tmTaxonomyLinks', 'tmTagLinks', 'tmFieldSettings', 'tmSavedViews', 'tmEmailDomains',
        'tmReminderRules', 'tmTodos', 'tmCleanupRules'];

    // ### Functions That Describe a Column ###

    // Each helper returns the definition of one column. The options are:
    //   required, unique, indexed   true or false. A unique column is always indexed.
    //   def, defFormula             the default value, or a formula that gives it
    //   desc                        the description shown in the list settings
    //   choices, fillIn, radio      for choice columns
    //   decimals, min, max          for number and currency columns
    //   rich, lines                 for multi-line text columns
    //   dateTime                    true for a date with a time. Dates have no time otherwise.
    //   maxLength                   for single-line text columns
    //   validation                  { formula, message }
    //   onDelete                    'Restrict' or 'Cascade', for a lookup column
    //   formula, result             for calculated columns. result is Text, Number, Currency, DateTime, or Boolean.
    //   view                        false keeps the column out of the All Items view
    // A formula names another column by its internal name in braces, such as {EndDate}. {Title} is the title column.

    function column(type, name, display, options) {
        var definition = { type: type, name: name, display: display };
        var given = options || {};
        Object.keys(given).forEach(function (key) { definition[key] = given[key]; });
        return definition;
    }
    function text(name, display, options) { return column('Text', name, display, options); }
    function note(name, display, options) { return column('Note', name, display, options); }
    function choice(name, display, choices, options) {
        var definition = column('Choice', name, display, options);
        definition.choices = choices;
        return definition;
    }
    function multiChoice(name, display, choices, options) {
        var definition = column('MultiChoice', name, display, options);
        definition.choices = choices;
        return definition;
    }
    function number(name, display, options) { return column('Number', name, display, options); }
    function currency(name, display, options) { return column('Currency', name, display, options); }
    function date(name, display, options) { return column('DateTime', name, display, options); }
    function yesNo(name, display, options) {
        var definition = column('Boolean', name, display, options);
        if (definition.def === undefined) { definition.def = '0'; }
        return definition;
    }
    function url(name, display, options) { return column('URL', name, display, options); }
    function person(name, display, options) { return column('User', name, display, options); }
    function lookup(name, display, targetList, options) {
        var definition = column('Lookup', name, display, options);
        definition.to = targetList;
        return definition;
    }
    function multiLookup(name, display, targetList, options) {
        var definition = column('LookupMulti', name, display, options);
        definition.to = targetList;
        return definition;
    }
    function calculated(name, display, result, formula, options) {
        var definition = column('Calculated', name, display, options);
        definition.result = result;
        definition.formula = formula;
        return definition;
    }

    // Columns that many lists have.
    function active() {
        return yesNo('Active', 'Active', { def: '1', desc: 'No hides this row from the pickers in the app.' });
    }
    function notes(options) {
        var given = options || {};
        return note('Notes', 'Notes', { rich: given.rich === true, lines: given.lines || 6 });
    }
    function systemColumns() {
        return [
            number('SysVersion', 'System Version', { decimals: 0, min: 1, def: '1', view: false,
                desc: 'Used by flows to tell their own changes from a person\'s changes. Do not edit.' }),
            text('SysFlow', 'System Flow', { maxLength: 128, def: 'NA', view: false,
                desc: 'The last flow that changed this row. Do not edit.' })
        ];
    }
    function legacyKey() {
        return text('LegacyKey', 'Legacy Key', { indexed: true, view: false,
            desc: 'The old list and row this row was copied from, such as Engagement History:124. Empty for rows added after the migration.' });
    }

    // Formulas that more than one list uses. dateColumn is the internal name of a date column.
    function fiscalYearFormula(dateColumn) {
        var d = '{' + dateColumn + '}';
        return '=TEXT(IF(AND(MONTH(' + d + ')>=1,MONTH(' + d + ')<=6),YEAR(' + d + ')-1,YEAR(' + d + ')),"0000")&"-"&' +
            'TEXT(IF(AND(MONTH(' + d + ')>=7,MONTH(' + d + ')<=12),YEAR(' + d + ')+1,YEAR(' + d + ')),"0000")';
    }
    function calendarYearFormula(dateColumn) {
        return '=TEXT(YEAR({' + dateColumn + '}),"0000")';
    }

    // The People list uses these columns in two formulas. Naming a column in a calculated column lets column
    // formatting read that column even when it is not in the view.
    var PEOPLE_FORMATTING_COLUMNS = 'CONCATENATE({ID},{UniqName},{Title},{ContactType},{PreferredEmail})&' +
        'CONCATENATE({JobTitle},{JobRank},{Department})&' +
        'CONCATENATE({HasReceivedServices},{HasAttendedEvents},{LastServiceDate},{LastEventAttendanceDate},{Active},{ProfilePictureURL})';

    // An email address has no spaces, one @ that is not the first character, and a period after the @ that is not
    // the last character. An empty value passes.
    function emailAddressFormula(columnName) {
        var c = '{' + columnName + '}';
        return '=IF(LEN(' + c + ')<=0,TRUE,AND(ISERROR(FIND(" ",' + c + ',1)),IF(ISERROR(FIND("@",' + c + ',2)),FALSE,' +
            'AND(ISERROR(FIND("@",' + c + ',FIND("@",' + c + ',2)+1)),IF(ISERROR(FIND(".",' + c + ',FIND("@",' + c + ',2)+2)),FALSE,' +
            'FIND(".",' + c + ',FIND("@",' + c + ',2)+2)<LEN(' + c + '))))))';
    }

    // ### The Lists ###

    // Each list has:
    //   name       the internal name, which becomes the last part of the list's address
    //   display    the name people see
    //   desc       the list description
    //   title      settings for the built-in Title column: display, required, unique, indexed, def, defFormula, desc
    //   columns    the other columns, in the order of docs/data-model.md
    //   membersRole, onlyOwnRows   permissions that differ from the site's. See the Taxonomy and Tags lists.
    //   library    true for a document library. Its address has no /Lists/ part, and it has no title settings.
    // Every list and the library also have the Legacy Key column, which TrackMaster.lists.columns adds.

    var LISTS = [

        // --- Reference lists ---

        {
            name: 'tmUmSchools', display: 'U-M Schools and Colleges',
            desc: 'One row per University of Michigan school, college, or institute that appoints faculty.',
            title: { display: 'Name', required: true, unique: true },
            columns: [
                choice('Campus', 'Campus', ['UM Ann Arbor', 'UM Flint', 'UM Dearborn'], { required: true }),
                url('Website', 'Website'),
                note('Aliases', 'Aliases', { desc: 'Other spellings of the name, one per line.' }),
                calculated('DisplayName', 'Display Name', 'Text', '={Title}&IF({Campus}="",""," - "&{Campus})'),
                active(),
                notes()
            ]
        },
        {
            name: 'tmUmDepartments', display: 'U-M Departments',
            desc: 'One row per standardized appointing department.',
            title: { display: 'Department', required: true },
            columns: [
                lookup('UmSchool', 'School', 'tmUmSchools', { required: true, indexed: true }),
                note('McommunityPrefixes', 'MCommunity Prefixes',
                    { desc: 'Department prefixes from MCommunity, separated by commas.' }),
                active()
            ]
        },
        {
            name: 'tmOrganizations', display: 'Organizations',
            desc: 'One row per organization, such as a school, a district, a university, a foundation, or a vendor.',
            title: { display: 'Name', required: true, unique: true },
            columns: [
                choice('OrganizationType', 'Organization Type', ORGANIZATION_TYPES, { required: true }),
                lookup('ParentOrganization', 'Parent Organization', 'tmOrganizations', { indexed: true,
                    desc: 'A school points to its district, and a district to its intermediate school district.' }),
                choice('SchoolLevel', 'School Level', ['Elementary', 'Middle', 'High', 'K-12', 'Other'], { desc: 'Schools only.' }),
                note('Aliases', 'Aliases', { desc: 'Other names, one per line.' }),
                url('Website', 'Website'),
                text('Email', 'Email', { desc: 'The organization\'s main contact address, not a person\'s.' }),
                text('Phone', 'Phone'),
                text('Fax', 'Fax'),
                note('MailingAddress', 'Mailing Address'),
                text('City', 'City'),
                choice('StateProvince', 'State/Province', STATES, { fillIn: true }),
                choice('CountryRegion', 'Country/Region', COUNTRIES, { fillIn: true }),
                text('County', 'County'),
                text('NcesId', 'NCES ID', { desc: 'The national school ID, when known.' }),
                calculated('DisplayName', 'Display Name', 'Text', '={Title}&IF(ISBLANK({City}),""," ("&{City}&")")'),
                active(),
                notes()
            ]
        },
        {
            name: 'tmTeams', display: 'Teams',
            desc: 'One row per internal team or core.',
            title: { display: 'Team Name', required: true, unique: true },
            columns: [
                text('Description', 'Description'),
                url('SharedDrive', 'Shared Drive'),
                url('WebPage', 'Web Page'),
                url('Slack', 'Slack'),
                text('TeamsAccount', 'Teams Account', { desc: 'The email address of the team\'s Microsoft Teams group.' }),
                url('GitHub', 'GitHub'),
                url('Calendar', 'Team Calendar'),
                text('McommunityGroup', 'MCommunity Group', { desc: 'The email address of the team\'s MCommunity group.' }),
                lookup('Leader', 'Team Leader', 'tmPeople', { required: true }),
                multiLookup('FacultyLeads', 'Faculty Leads', 'tmPeople'),
                multiLookup('TeamMembers', 'Team Members', 'tmPeople'),
                active()
            ]
        },
        {
            name: 'tmGroups', display: 'Groups',
            desc: 'One row per group of people: an MCommunity group, a community, or a group edited by hand.',
            title: { display: 'Group Name', required: true, unique: true },
            columns: [
                choice('GroupType', 'Group Type', ['MCommunity', 'Community', 'Manual'], { required: true }),
                note('Description', 'Description'),
                lookup('Leader', 'Group Leader', 'tmPeople'),
                text('McommunityGroup', 'MCommunity Group', { unique: true,
                    desc: 'The email address of the MCommunity group whose members this group copies.',
                    validation: { formula: emailAddressFormula('McommunityGroup'),
                        message: 'Enter the group\'s email address, such as example-group@umich.edu.' } }),
                text('TeamsAccount', 'Teams Account', { desc: 'The email address of the group\'s Microsoft Teams group.' }),
                url('SharedDrive', 'Group Drive'),
                url('WebPage', 'Group Web Page'),
                url('Slack', 'Slack'),
                url('GitHub', 'GitHub'),
                url('Calendar', 'Calendar'),
                text('MeetingSchedule', 'Meeting Schedule'),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'The program this group belongs to.' }),
                yesNo('IsCenterMembershipGroup', 'Is Center Membership Group',
                    { desc: 'Yes on the one group whose members are the center\'s members.' }),
                calculated('DisplayName', 'Display Name', 'Text',
                    '=IF({Active},{Title}&IF({McommunityGroup}<>""," ("&{McommunityGroup}&")",""))'),
                active(),
                notes({ rich: true })
            ]
        },
        {
            name: 'tmPrograms', display: 'Programs',
            desc: 'One row per program or offering.',
            title: { display: 'Program', required: true, unique: true },
            columns: [
                text('ShortName', 'Short Name', { required: true, desc: 'Used in cycle and application titles, such as P2P.' }),
                note('Description', 'Description'),
                lookup('ProgramManager', 'Program Manager', 'tmPeople'),
                lookup('Team', 'Primary Team', 'tmTeams'),
                choice('ProgramType', 'Program Type', PROGRAM_TYPES, { required: true }),
                choice('TrackingMode', 'Tracking Mode', ['People', 'Organizations'], { required: true, def: 'People',
                    desc: 'Whether each application is for a person or for an organization.' }),
                url('Documents', 'Documents'),
                url('Webpage', 'Webpage'),
                active()
            ]
        },
        {
            name: 'tmConsultationTypes', display: 'Consultation Types',
            desc: 'One row per type of consultation a team provides.',
            title: { display: 'Consultation Type', required: true, unique: true },
            columns: [
                lookup('Program', 'Program', 'tmPrograms'),
                lookup('Team', 'Provided By', 'tmTeams', { required: true }),
                note('Description', 'Description', { rich: true }),
                active()
            ]
        },

        // --- People and their links ---

        {
            name: 'tmPeople', display: 'People',
            desc: 'One row per person.',
            title: { display: 'Full Name', required: false },
            columns: [
                text('UniqName', 'UniqName', { required: true, unique: true,
                    desc: 'The U-M UniqName, or the email address of a person outside U-M.',
                    validation: { formula: '=IF(ISNUMBER(SEARCH("umich.edu",{UniqName})),FALSE,TRUE)',
                        message: 'Enter the UniqName only, without @umich.edu or @med.umich.edu.' } }),
                choice('ContactType', 'Contact Type', CONTACT_TYPES, { required: true, def: 'Other' }),
                choice('Honorific', 'Honorific', HONORIFICS),
                text('FirstName', 'First Name'),
                text('LastName', 'Last Name'),
                text('Credentials', 'Credentials', { maxLength: 60, desc: 'Such as M.D., Ph.D., separated by commas.' }),
                text('PreferredEmail', 'Preferred Email', { indexed: true,
                    desc: 'The address to use for this person. It is one of the person\'s rows in Person Emails.',
                    validation: { formula: '=IF(OR({PreferredEmail}="",ISNUMBER(SEARCH("@",{PreferredEmail}))),TRUE,FALSE)',
                        message: 'Enter an email address, such as name@example.org.' } }),
                person('TeamsAccount', 'Teams Account', { desc: 'The person\'s Michigan Medicine account, when they have one.' }),
                yesNo('DoNotContact', 'Do Not Contact', { desc: 'Yes means send this person nothing.' }),
                lookup('Organization', 'Organization', 'tmOrganizations', { indexed: true, desc: 'The person\'s main employer or school.' }),
                lookup('UmSchool', 'U-M School', 'tmUmSchools', { indexed: true }),
                lookup('AppointingDepartment', 'Appointing Department', 'tmUmDepartments',
                    { desc: 'U-M people only. The department to use in reports.' }),
                text('Department', 'Department', { desc: 'Filled from MCommunity for U-M people, and by hand for others.' }),
                text('JobTitle', 'Job Title'),
                choice('JobRank', 'Job Rank', JOB_RANKS),
                text('BusinessPhone', 'Business Phone'),
                text('MobilePhone', 'Mobile Phone'),
                text('City', 'City'),
                choice('StateProvince', 'State/Province', STATES, { fillIn: true }),
                choice('CountryRegion', 'Country/Region', COUNTRIES, { fillIn: true }),
                lookup('Assistant', 'Assistant', 'tmPeople', { desc: 'The person to contact when scheduling with this person.' }),
                lookup('Manager', 'Manager', 'tmPeople', { desc: 'Staff only. The person this staff member reports to.' }),
                lookup('PrimaryTeam', 'Primary Team', 'tmTeams',
                    { desc: 'Only for a person who is on a team. The team that gets this person\'s notifications and assignments.' }),
                multiChoice('LockedFields', 'Locked Fields', ['Name', 'Contact Type', 'Job Title', 'Job Rank', 'Department',
                    'Organization', 'U-M School', 'Phone Numbers', 'Website and Profiles'],
                    { desc: 'The MCommunity and Office 365 sync flows do not change these.' }),
                choice('StaffNotificationPreference', 'Notification Preference (Staff Only)', ['Email', 'Microsoft Teams', 'Off'],
                    { def: 'Email', desc: 'How this staff member gets the daily message that lists their to-dos.' }),
                yesNo('IsCenterMember', 'Center Member', { desc: 'Set by the group sync from the center membership group.' }),
                date('CenterMembershipJoinDate', 'Center Membership Join Date', { dateTime: true }),
                text('ReferralSource', 'Referral Source'),
                yesNo('HasReceivedServices', 'Has Received Services'),
                date('LastServiceDate', 'Last Service Date'),
                yesNo('HasAttendedEvents', 'Has Attended Events'),
                date('LastEventAttendanceDate', 'Last Event Attendance Date'),
                yesNo('InternalSpeaker', 'Internal Speaker'),
                yesNo('ExternalSpeaker', 'External Speaker'),
                yesNo('EarnedMedia', 'Earned Media'),
                choice('MCommunityRole', 'MCommunity Role', ['Alumni', 'Faculty and Staff', 'Retiree', 'Sponsored Affiliate',
                    'Student', 'Graduate Student', 'None'], { def: 'None' }),
                text('ProfilePictureURL', 'Profile Picture', { desc: 'The address of a saved picture of this person.' }),
                url('Website', 'Website', { desc: 'The person\'s professional or lab website.' }),
                url('DepressionCenterProfile', 'Depression Center Profile'),
                url('ExternalProfile', 'External Profile', { desc: 'Their profile page at their department or organization.' }),
                text('MichiganExperts', 'Michigan Experts', { desc: 'Profile link on experts.umich.edu.' }),
                text('OrcidId', 'ORCID iD', { desc: 'The iD only, such as 0000-0002-1825-0097.' }),
                text('ScopusAuthorId', 'Scopus Author ID', { desc: 'The number only.' }),
                text('LinkedIn', 'LinkedIn'),
                text('Bluesky', 'Bluesky'),
                text('XTwitter', 'X (Twitter)'),
                text('GitHub', 'GitHub'),
                text('Facebook', 'Facebook'),
                note('Biography', 'Biography', { rich: true, lines: 8 }),
                notes(),
                calculated('DisplayName', 'Display Name', 'Text',
                    '={Title}&" ("&{UniqName}&")"&IF(TRUE,"",' + PEOPLE_FORMATTING_COLUMNS + ')'),
                calculated('ContactName', 'Contact Name', 'Text', '={Title}&IF(TRUE,"",' + PEOPLE_FORMATTING_COLUMNS + ')'),
                active()
            ].concat(systemColumns())
        },
        {
            name: 'tmPersonEmails', display: 'Person Emails',
            desc: 'One row per email address of a person. An address can belong to only one person.',
            title: { display: 'Email Address', required: true, unique: true, desc: 'Saved in lowercase with no spaces around it.' },
            columns: [
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('EmailType', 'Email Type', ['U-M', 'Michigan Medicine', 'Work', 'Personal', 'Other'], { required: true })
            ]
        },
        {
            name: 'tmOrganizationContacts', display: 'Organization Contacts',
            desc: 'One row per person, organization, role, and period.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Organization', 'Organization', 'tmOrganizations', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Role', 'Role', ['Primary contact', 'Executive contact', 'Principal', 'Counselor', 'Sales contact',
                    'Technical contact', 'Billing contact', 'Sponsor contact', 'Staff', 'Other'], { required: true }),
                date('StartDate', 'Start Date'),
                date('EndDate', 'End Date', { desc: 'Empty means current.' }),
                calculated('IsCurrent', 'Is Current', 'Boolean', '=ISBLANK({EndDate})'),
                notes()
            ]
        },
        {
            name: 'tmGroupMemberships', display: 'Group Memberships',
            desc: 'One row per person per group per membership period.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Group', 'Group', 'tmGroups', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Source', 'Source', ['MCommunity sync', 'Manual', 'Community rule', 'Migration'], { required: true }),
                date('JoinedDate', 'Joined Date'),
                date('LeftDate', 'Left Date', { desc: 'Empty means current.' }),
                calculated('IsCurrent', 'Is Current', 'Boolean', '=ISBLANK({LeftDate})'),
                notes()
            ]
        },
        {
            name: 'tmCommunityRules', display: 'Community Rules',
            desc: 'One row per rule that adds people to a community group.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Community', 'Community', 'tmGroups', { required: true, indexed: true, desc: 'A group whose type is Community.' }),
                choice('RuleType', 'Rule Type', ['Consultations', 'Events', 'Program applications', 'Group members'], { required: true }),
                lookup('Team', 'Team', 'tmTeams'),
                lookup('Program', 'Program', 'tmPrograms'),
                lookup('SourceGroup', 'Source Group', 'tmGroups', { desc: 'Group members rules only: the group whose current members are added.' }),
                yesNo('AttendedOnly', 'Attended Only', { desc: 'Events rules only. No adds everyone who registered or attended.' }),
                yesNo('AcceptedOnly', 'Accepted Only', { desc: 'Program applications rules only. No adds everyone who applied.' }),
                number('MonthsToLookBack', 'Months to Look Back', { decimals: 0, min: 0, desc: 'Empty means any time.' }),
                active(),
                notes()
            ]
        },

        // --- Program tracking ---

        {
            name: 'tmProgramCycles', display: 'Program Cycles',
            desc: 'One row per program per cycle.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true }),
                choice('Cycle', 'Cycle', CYCLES, { required: true, defFormula: '=TEXT(YEAR(Today),"0000")' }),
                choice('Status', 'Status', ['Not Started', 'Preparing Cycle', 'Accepting Applications', 'Reviewing Applications',
                    'In Progress', 'Cycle Ended', 'Closed'], { required: true, def: 'Not Started' }),
                calculated('StartDate', 'Cycle Start Date', 'DateTime',
                    '=IF(LEFT({Cycle},2)="FY","7/1/"&MID({Cycle},3,4),IF(ISNUMBER(FIND("Fall",{Cycle})),"9/1/"&LEFT({Cycle},4),' +
                    'IF(ISNUMBER(FIND("Winter",{Cycle})),"1/1/"&LEFT({Cycle},4),IF(ISNUMBER(FIND("Summer",{Cycle})),"6/1/"&LEFT({Cycle},4),' +
                    'IF(AND(ISNUMBER(FIND("-",{Cycle})),LEN({Cycle})=9),"9/1/"&LEFT({Cycle},4),IF(LEN({Cycle})=4,"1/1/"&{Cycle},""))))))'),
                calculated('EndDate', 'Cycle End Date', 'DateTime',
                    '=IF(LEFT({Cycle},2)="FY","6/30/"&RIGHT({Cycle},4),IF(ISNUMBER(FIND("Fall",{Cycle})),"12/31/"&LEFT({Cycle},4),' +
                    'IF(ISNUMBER(FIND("Winter",{Cycle})),"5/31/"&LEFT({Cycle},4),IF(ISNUMBER(FIND("Summer",{Cycle})),"8/31/"&LEFT({Cycle},4),' +
                    'IF(AND(ISNUMBER(FIND("-",{Cycle})),LEN({Cycle})=9),"8/31/"&RIGHT({Cycle},4),IF(LEN({Cycle})=4,"12/31/"&{Cycle},""))))))'),
                date('PreLaunchDate', 'Pre-Launch Date'),
                date('ApplicationOpeningDate', 'Application Opening Date'),
                date('ApplicationClosingDate', 'Application Closing Date'),
                date('FinalDecisionDate', 'Final Decision Date'),
                date('PresentationDate', 'Award or Presentation Date'),
                date('FeedbackSurveyDate', 'Feedback Survey Date'),
                url('ApplicationLink', 'Application Link'),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                notes({ rich: true })
            ].concat(systemColumns())
        },
        {
            name: 'tmProgramApplications', display: 'Program Applications',
            desc: 'One row each time a person or an organization takes part in a program: an application, a school year, or a project.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true }),
                lookup('ProgramCycle', 'Program Cycle', 'tmProgramCycles', { indexed: true, desc: 'Empty for a program that has no cycles.' }),
                text('ProjectName', 'Project Name', { desc: 'The name of a project. Used by programs of the Project type.' }),
                lookup('Applicant', 'Applicant', 'tmPeople', { indexed: true, desc: 'Filled in when the program tracks people.' }),
                lookup('Organization', 'Organization', 'tmOrganizations', { indexed: true, desc: 'Filled in when the program tracks organizations.' }),
                lookup('SponsorOrganization', 'Sponsor Organization', 'tmOrganizations'),
                lookup('PrimaryContact', 'Primary Contact', 'tmPeople'),
                choice('Status', 'Status', APPLICATION_STATUSES, { required: true, def: 'Inquiry' }),
                text('LegacyStatus', 'Legacy Status', { view: false, desc: 'The status and approval status from before the migration.' }),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The staff member handling this application.' }),
                date('ApplicationDate', 'Application Date'),
                date('FollowUpDate', 'Next Follow Up Date'),
                date('ClosedDate', 'Closed Date'),
                note('Publications', 'Publications', { rich: true }),
                note('ExternalGrants', 'External Grants', { rich: true }),
                lookup('ReferredBy', 'Referred By', 'tmPeople'),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                notes({ rich: true })
            ].concat(systemColumns())
        },
        {
            name: 'tmProgramSteps', display: 'Program Steps',
            desc: 'One row per step on a program\'s checklist.',
            title: { display: 'Step', required: true },
            columns: [
                lookup('Program', 'Program', 'tmPrograms', { indexed: true, desc: 'Empty means every program shares the step.' }),
                number('StepOrder', 'Step Order', { required: true, decimals: 0, desc: 'The position on the checklist.' }),
                yesNo('IsOptional', 'Is Optional'),
                text('NumberLabel', 'Number Label', { desc: 'What number the step asks for, such as Mentors. Empty means no number.' }),
                yesNo('HasExpense', 'Has Expense', { desc: 'Yes when the team reports an amount spent with this step.' }),
                choice('ExpenseCategory', 'Expense Category', BUDGET_CATEGORIES),
                choice('SetsStatus', 'Sets Status', APPLICATION_STATUSES, { desc: 'Completing the step sets the application to this status.' }),
                active(),
                notes()
            ]
        },
        {
            name: 'tmApplicationSteps', display: 'Application Steps',
            desc: 'One row per step on one application.',
            title: { display: 'Step', required: true },
            columns: [
                lookup('Application', 'Application', 'tmProgramApplications', { required: true, indexed: true }),
                lookup('ProgramStep', 'Program Step', 'tmProgramSteps', { required: true }),
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true, desc: 'Copied from the application.' }),
                lookup('ProgramCycle', 'Program Cycle', 'tmProgramCycles', { indexed: true, desc: 'Copied from the application.' }),
                number('StepOrder', 'Step Order', { required: true, decimals: 0 }),
                date('DueDate', 'Due Date', { indexed: true }),
                date('CompletedDate', 'Completed Date'),
                number('ReportedNumber', 'Reported Number', { desc: 'The number the step asks for, such as 12 mentors.' }),
                notes()
            ]
        },
        {
            name: 'tmProgramApplicationContacts', display: 'Program Application Contacts',
            desc: 'One row per person attached to an application with a role.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Application', 'Application', 'tmProgramApplications', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Role', 'Role', ['Applicant', 'Principal investigator', 'Co-investigator', 'Mentor', 'Student leader',
                    'Primary contact', 'Sponsor contact', 'Principal', 'Counselor', 'Other'], { required: true }),
                notes()
            ]
        },
        {
            name: 'tmProgramBudgetEntries', display: 'Program Budget Entries',
            desc: 'One row per budget or expense line on an application.',
            title: { display: 'Item', required: true },
            columns: [
                lookup('Application', 'Application', 'tmProgramApplications', { required: true, indexed: true }),
                choice('EntryType', 'Entry Type', ['Budget', 'Expense'], { required: true,
                    desc: 'Budget is money awarded or allocated. Expense is money spent.' }),
                lookup('Step', 'Step', 'tmApplicationSteps', { desc: 'The step this amount was spent on, if any.' }),
                choice('Category', 'Category', BUDGET_CATEGORIES, { required: true }),
                date('EntryDate', 'Entry Date'),
                currency('Amount', 'Amount', { required: true, min: 0, desc: 'Always a positive number.' }),
                calculated('SignedAmount', 'Signed Amount', 'Currency', '=IF({EntryType}="Expense",-{Amount},{Amount})'),
                notes()
            ]
        },

        // --- Activity lists ---

        {
            name: 'tmConsultations', display: 'Consultations',
            desc: 'One row per consultation: one meeting on one date.',
            title: { display: 'Title (Optional)', required: false },
            columns: [
                multiLookup('Attendees', 'Attendees', 'tmPeople', { required: true, desc: 'The people who received the consultation.' }),
                lookup('PI', 'Project PI or Main Contact', 'tmPeople', { required: true, indexed: true }),
                date('ConsultationDate', 'Consultation Date', { required: true, indexed: true, def: '[today]' }),
                lookup('ConsultationType', 'Consultation Type', 'tmConsultationTypes', { required: true, indexed: true }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Copied from the consultation type.' }),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'Copied from the consultation type.' }),
                lookup('Application', 'Project or Application', 'tmProgramApplications', { indexed: true }),
                date('FollowUpDate', 'Follow Up Deadline'),
                note('NotebookLink', 'Notebook Link', { lines: 1 }),
                calculated('FiscalYear', 'Fiscal Year', 'Text', fiscalYearFormula('ConsultationDate')),
                calculated('CalendarYear', 'Calendar Year', 'Text', calendarYearFormula('ConsultationDate')),
                note('Publications', 'Publications', { rich: true }),
                note('Funding', 'Funding', { rich: true }),
                choice('Status', 'Status', ['Not Started', 'Not Submitted', 'In Progress', 'Submitted', 'Awarded', 'Accepted',
                    'Declined', 'Resubmitted', 'Awarded on Resubmission', 'Accepted on Resubmission', 'Declined on Resubmission',
                    'Withdrawn', 'Completed'], { def: 'Completed' }),
                calculated('Active', 'Active', 'Boolean',
                    '=AND({Status}<>"Withdrawn",{Status}<>"Completed",{Status}<>"Canceled",{Status}<>"Closed")'),
                date('SubmissionDate', 'Submission Date'),
                date('ResubmissionDate', 'Resubmission Date'),
                multiChoice('GrantFeatures', 'Grant Features', ['Multi-Site', 'Large', 'LOI', 'Federal Funding', 'Foundation Funding',
                    'Corporate Funding', 'Internal Funding', 'Internal Funding - Incubator', 'Internal Funding - Impact Grant',
                    'Internal Funding - Psych Tank']),
                currency('AmountRequested', 'Amount Requested', { def: '0' }),
                currency('AmountAwarded', 'Amount Awarded', { def: '0' }),
                number('FundingTermMonths', 'Term of Funding (Months)', { decimals: 0, max: 120, def: '0' }),
                date('GrantStartDate', 'Grant Start Date'),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The staff member leading the consultation.' }),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                text('ReferralSource', 'Referral Source'),
                text('MatchKey', 'Match Key', { indexed: true, view: false,
                    desc: 'Meeting: and the meeting\'s iCalUId, which is the same on every attendee\'s calendar. ' +
                        'Used to find a meeting that was already logged.' }),
                notes({ rich: true, lines: 10 })
            ].concat(systemColumns())
        },
        {
            // The Events calendar already has the name "Events", so this list keeps the name it has today.
            name: 'tmEvents', display: 'Event Summary',
            desc: 'One row per hosted event, with its registrants, attendees, and reporting numbers.',
            title: { display: 'Event Title', required: true, unique: true },
            columns: [
                date('EventDate', 'Event Date', { required: true, indexed: true, def: '[today]' }),
                lookup('Program', 'Program', 'tmPrograms', { indexed: true }),
                number('OverallRating', 'Overall Rating', { min: 0, max: 5 }),
                yesNo('AutoCalculateCounts', 'Calculate Totals Automatically',
                    { desc: 'Yes: the app sets the two counts from the event\'s participants. No: a person types them.' }),
                number('RegistrantsCount', '# Registrants', { decimals: 0, min: 0, max: 1000000 }),
                number('AttendeesCount', '# Attendees', { decimals: 0, min: 0, max: 1000000 }),
                note('EventLocation', 'Event Location', { lines: 4 }),
                url('Webpage', 'Event Webpage'),
                url('SharedFolder', 'Shared Folder'),
                url('EventRecording', 'Event Recording'),
                currency('CenterExpenses', 'Center Expenses', { min: 0, max: 1000000 }),
                currency('TotalCost', 'Total Cost', { min: 0, max: 1000000 }),
                note('EventDescription', 'Event Description', { lines: 10 }),
                calculated('EventYearMonth', 'Event Year-Month', 'Text', '=TEXT({EventDate},"yyyy-mm mmmm")'),
                calculated('FiscalYear', 'Fiscal Year', 'Text', fiscalYearFormula('EventDate')),
                calculated('CalendarYear', 'Calendar Year', 'Text', calendarYearFormula('EventDate')),
                notes({ rich: true })
            ]
        },
        {
            name: 'tmEventParticipants', display: 'Event Participants',
            desc: 'One row per person per event.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Event', 'Event', 'tmEvents', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { required: true, indexed: true }),
                choice('Role', 'Role', ['Participant', 'Speaker', 'Vendor'], { required: true }),
                yesNo('Registered', 'Registered'),
                yesNo('Attended', 'Attended'),
                notes()
            ]
        },
        {
            name: 'tmPublications', display: 'Publications',
            desc: 'One row per publication, code repository, or other published result.',
            title: { display: 'Title', required: true },
            columns: [
                text('AuthorNames', 'Authors (Free-Text)', { desc: 'The authors\' names as the publication shows them.' }),
                date('PublicationDate', 'Publication Date', { required: true, def: '[today]' }),
                text('DOI', 'DOI', { required: true, unique: true, desc: 'The link form, such as https://doi.org/10.1000/example.' }),
                choice('JournalName', 'Journal Name', JOURNALS, { def: 'Other' }),
                text('PublicationLink', 'Publication Link'),
                lookup('PI', 'PI or First Author', 'tmPeople'),
                multiLookup('Authors', 'Authors', 'tmPeople'),
                text('DimensionsID', 'Dimensions ID', { unique: true, maxLength: 48 }),
                text('PubMedID', 'PubMed ID'),
                text('ArxivID', 'Arxiv ID'),
                multiLookup('Consultations', 'Consultations', 'tmConsultations'),
                multiLookup('Programs', 'Programs', 'tmPrograms'),
                multiLookup('Applications', 'Projects and Applications', 'tmProgramApplications',
                    { desc: 'The projects or applications this publication came from.' }),
                multiLookup('RelatedEmails', 'Related Email Outreach', 'tmEmailTracker'),
                notes({ rich: true, lines: 8 })
            ]
        },
        {
            name: 'tmCitations', display: 'Citations',
            desc: 'One row per article or other work that cites the center\'s work.',
            title: { display: 'Title', required: true },
            columns: [
                choice('Publisher', 'Publisher or Journal', PUBLISHERS, { fillIn: true }),
                text('Link', 'Link', { required: true }),
                text('DOI', 'DOI'),
                lookup('Publication', 'Publication Cited', 'tmPublications'),
                notes({ rich: true, lines: 10 })
            ]
        },
        {
            name: 'tmReferrals', display: 'Referrals',
            desc: 'One row per referral of a person from one team to another.',
            title: { display: 'Referral Purpose', required: true, def: 'Referral for...' },
            columns: [
                lookup('Client', 'Client', 'tmPeople', { required: true }),
                lookup('ReferredByTeam', 'Referred By', 'tmTeams'),
                lookup('ReferredToTeam', 'Referred To', 'tmTeams', { required: true }),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The person on the receiving team who follows up.' }),
                choice('ReferralStatus', 'Referral Status', ['Open', 'In Progress', 'Completed', 'Cancelled'],
                    { required: true, def: 'Open', radio: true }),
                date('FollowUpDate', 'Follow Up Date'),
                notes({ rich: true, lines: 20 })
            ].concat(systemColumns())
        },
        {
            name: 'tmEmailTracker', display: 'Email Tracker',
            desc: 'One row per email that a team wants on record.',
            title: { display: 'Email Subject', required: true },
            columns: [
                choice('EmailStatus', 'Status', ['Draft', 'Sent outside TrackMaster'], { required: true }),
                date('DateSent', 'Date Sent', { desc: 'Empty on a draft.' }),
                lookup('Sender', 'From', 'tmPeople'),
                lookup('Team', 'Team', 'tmTeams'),
                lookup('Program', 'Program', 'tmPrograms'),
                note('ToRecipients', 'To', { desc: 'The To line as typed.' }),
                note('CcRecipients', 'CC', { desc: 'The CC line as typed.' }),
                note('BccRecipients', 'BCC', { desc: 'The BCC line as typed.' }),
                note('Message', 'Message', { rich: true, lines: 20 }),
                note('Outcomes', 'Results and Outcomes', { rich: true }),
                number('TotalRecipients', '# Recipients', { decimals: 0, min: 0, max: 1000000, def: '0',
                    desc: 'Typed by the sender. It can be higher than the number of recipient rows.' }),
                yesNo('CopyTagsToRecipients', 'Copy Tags to Recipients'),
                calculated('DisplayName', 'Display Name', 'Text',
                    '={Title}&IF(ISBLANK({DateSent}),""," ("&TEXT({DateSent},"MM/DD/YYYY")&")")')
            ].concat(systemColumns())
        },
        {
            name: 'tmEmailRecipients', display: 'Email Recipients',
            desc: 'One row per recipient of a tracked email.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('SentEmail', 'Sent Email', 'tmEmailTracker', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { indexed: true, desc: 'Empty when the address matches nobody.' }),
                choice('RecipientLine', 'Line', ['To', 'CC', 'BCC']),
                text('Address', 'Address', { indexed: true, desc: 'What the sender typed for this recipient.' }),
                lookup('Group', 'Group', 'tmGroups', { desc: 'The group the person was reached through.' })
            ]
        },
        {
            name: 'tmFormSubmissions', display: 'Forms and Surveys',
            desc: 'One row per form or survey submission.',
            title: { display: 'Title', required: true },
            columns: [
                choice('FormType', 'Form Type', ['Contact Form', 'Consultation Request', 'Feedback Survey', 'General Survey',
                    'Join Group Request', 'Membership Inquiry', 'Program Application', 'Program Interest Form',
                    'Resource Request Form', 'Event Registration Form', 'Other'], { required: true, def: 'Other', fillIn: true }),
                lookup('Submitter', 'Submitter', 'tmPeople', { indexed: true }),
                text('SubmitterName', 'Submitter Name', { desc: 'As typed on the form.' }),
                text('SubmitterEmail', 'Submitter Email', { indexed: true, desc: 'As typed on the form.' }),
                text('SubmitterOrganization', 'Submitter Organization', { desc: 'As typed on the form.' }),
                choice('ReviewStatus', 'Review Status', ['New', 'Linked', 'Added', 'Dismissed'], { def: 'New',
                    desc: 'Whether the sender is in People.' }),
                lookup('Organization', 'Organization', 'tmOrganizations', { desc: 'The school or district the form is about.' }),
                lookup('Program', 'Program', 'tmPrograms', { required: true, indexed: true }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Copied from the program.' }),
                text('Source', 'Source', { def: 'Website' }),
                note('Details', 'Details', { rich: true }),
                yesNo('MembershipRequested', 'Membership Requested')
            ]
        },
        {
            name: 'tmInteractions', display: 'Interactions',
            desc: 'One row per meeting, phone call, email, chat, note, or system note that is not a consultation.',
            title: { display: 'Subject', required: true },
            columns: [
                choice('InteractionType', 'Interaction Type', ['Chat', 'Email', 'Meeting', 'Note', 'Phone call', 'System note', 'Other'],
                    { required: true, indexed: true, desc: 'Only flows add a system note.' }),
                date('InteractionDate', 'Interaction Date', { required: true, indexed: true, dateTime: true, defFormula: '=NOW()',
                    desc: 'When it happened, or when the note was written.' }),
                date('EndDate', 'End Date', { dateTime: true, desc: 'When a meeting or a call ended.' }),
                note('Details', 'Details', { lines: 12,
                    desc: 'The notes, the current message of an email, or the text of a file. Everyone with access to the site can read this.' }),
                // Not required, because no person logs a system note. The app requires it for every other type.
                lookup('LoggedBy', 'Logged By', 'tmPeople', { indexed: true, desc: 'Empty for a system note.' }),
                lookup('Team', 'Team', 'tmTeams'),
                text('ListName', 'List', { desc: 'The list of the record this interaction is about, such as tmOrganizations. Empty when it is about people only.' }),
                number('ItemId', 'Item ID', { indexed: true, decimals: 0, desc: 'The record\'s item ID in that list.' }),
                yesNo('IsPinned', 'Pinned', { desc: 'Only a note can be pinned.' }),
                date('FollowUpDate', 'Follow Up Date'),
                choice('Source', 'Source', ['TrackMaster app', 'Shared mailbox', 'Migration', 'Flow'],
                    { required: true, def: 'TrackMaster app', desc: 'How the row was added.' }),
                text('MatchKey', 'Match Key', { indexed: true, view: false,
                    desc: 'Email: and the email\'s message ID, Meeting: and the meeting\'s iCalUId, or Merge: and the item IDs of ' +
                        'the two people merged. Used to find an email, a meeting, or a merge that was already logged.' })
            ]
        },
        {
            name: 'tmInteractionPeople', display: 'Interaction People',
            desc: 'One row per person on an interaction.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Interaction', 'Interaction', 'tmInteractions', { required: true, indexed: true }),
                lookup('Person', 'Person', 'tmPeople', { indexed: true, desc: 'Empty when the address matches nobody.' }),
                text('Address', 'Address', { indexed: true, desc: 'The email address found for this person in an email or a meeting.' }),
                date('ContactDate', 'Contact Date', { indexed: true, desc: 'The date of the interaction. Empty for a note or a system note.' })
            ]
        },

        // --- Administration lists ---

        {
            name: 'tmAutomations', display: 'Automations',
            desc: 'One row per automation flow.',
            title: { display: 'Title', required: false },
            columns: [
                text('FlowID', 'Flow ID', { required: true, unique: true }),
                choice('AutomationSystem', 'Automation System', ['PowerAutomate', 'TDX iPaaS', 'PHP', 'Other'], { required: true, def: 'Other' }),
                choice('FlowType', 'Flow Type', ['Event-based', 'Manual', 'Scheduled', 'Subroutine', 'Webhook', 'Other'],
                    { required: true, def: 'Other' }),
                text('FlowEnvironment', 'Flow Environment'),
                note('FlowDescription', 'Flow Description'),
                url('FlowURL', 'Flow URL'),
                notes(),
                text('SharePointLists', 'SharePoint Lists Used'),
                note('SubFlows', 'Sub Flows Used'),
                note('Code', 'Code'),
                active()
            ]
        },
        {
            name: 'tmAutomationRequests', display: 'Automation Requests',
            desc: 'One row per request to run an automation.',
            title: { display: 'Submission', required: true,
                defFormula: '=TEXT(NOW()+IF(OR(AND(MONTH(NOW())=3,DAY(NOW())-WEEKDAY(NOW(),2)>=7),MONTH(NOW())>3,MONTH(NOW())<11,' +
                    'AND(MONTH(NOW())=11,DAY(NOW())-WEEKDAY(NOW(),2)<0)),3/24,4/24),"yyyy-MM-dd hh:mm:ss AM/PM")' },
            columns: [
                choice('AutomationType', 'Automation Type', ['Add People in bulk by copying and pasting UniqNames',
                    'Add or update People in bulk using a spreadsheet', 'Assign a Primary Investigator to multiple people',
                    'Update multiple People using MCommunity and Office 365', 'Add event registrants to existing event',
                    'Add event attendees to existing event', 'Add event speakers to existing event',
                    'Add event summaries in bulk using a spreadsheet', 'Sync Group members for a specific group',
                    'Sync Programs to Events Calendar', 'Update one person', 'Refresh publications for a contact type']),
                choice('Status', 'Status', ['Submitted', 'Running', 'Finished', 'Failed', 'Canceled'],
                    { required: true, def: 'Submitted', desc: 'Set by the flow that works on the request.' }),
                lookup('Person', 'Person', 'tmPeople', { indexed: true,
                    desc: 'The person to update, for a request about one person.' }),
                note('Result', 'Result', { lines: 4,
                    desc: 'What the flow reports when it stops, such as how many people it updated or why it failed.' }),
                lookup('PI', 'PI', 'tmPeople'),
                lookup('Event', 'Event', 'tmEvents'),
                lookup('Group', 'Group', 'tmGroups'),
                yesNo('OverrideParticipants', 'Override Participants', { def: '1' }),
                note('UserList', 'List of Users'),
                choice('ContactType', 'Default Contact Type', CONTACT_TYPES),
                note('Template', 'Template', { rich: true }),
                calculated('SubmissionForm', 'Submission Form', 'Text',
                    '=IF({ConfirmPIAssignment},"PIAssignment",IF({ConfirmPeopleUpload},"PeopleUpload",' +
                    'IF({ConfirmEventRegistrationUpload},"EventRegistrationUpload",' +
                    'IF({ConfirmEventAttendanceUpload},"EventAttendanceUpload","Error"))))'),
                yesNo('ConfirmPeopleUpload', 'ConfirmPeopleUpload', { view: false }),
                yesNo('ConfirmPIAssignment', 'ConfirmPIAssignment', { view: false }),
                yesNo('ConfirmEventAttendanceUpload', 'ConfirmEventAttendanceUpload', { view: false }),
                yesNo('ConfirmEventRegistrationUpload', 'ConfirmEventRegistrationUpload', { view: false }),
                lookup('Flow', 'Flow Name', 'tmAutomations'),
                url('FlowInstanceLink', 'Flow Instance Link')
            ]
        },
        {
            name: 'tmDigitalAssets', display: 'Digital Assets',
            desc: 'One row per shared digital asset, such as a shared drive, a group, or a subscription.',
            title: { display: 'Title', required: true },
            columns: [
                choice('AssetType', 'Asset Type', ['MCommunity Group', 'Michigan Medicine Group', 'Shared Network Drive',
                    'Shared Google Drive', 'Shared Dropbox Drive', 'System Account', 'Online Service', 'Software Subscription',
                    'Other'], { required: true, def: 'Other' }),
                text('AssetId', 'Asset ID'),
                url('Location', 'Location'),
                lookup('Team', 'Owner', 'tmTeams', { required: true }),
                lookup('Assignee', 'Assignee', 'tmPeople', { desc: 'The person who maintains or renews this asset.' }),
                date('NextRenewalDate', 'Next Renewal Date', { defFormula: '=Today+364' }),
                url('RenewalLink', 'Renewal Link'),
                notes()
            ]
        },

        // --- Research terms and tags ---

        {
            name: 'tmTaxonomy', display: 'Taxonomy',
            desc: 'One row per research term. Only administrators change this list.',
            title: { display: 'Term', required: true },
            membersRole: 'Read',
            columns: [
                choice('TermSet', 'Term Set', ['Research Areas', 'Research Methodologies and Applications', 'Population Focus'],
                    { required: true, indexed: true }),
                lookup('ParentTerm', 'Parent Term', 'tmTaxonomy', { indexed: true,
                    desc: 'The term one level up in the same term set. Empty for a term at the top of its set.' }),
                active(),
                notes()
            ]
        },
        {
            name: 'tmTags', display: 'Tags',
            desc: 'One row per tag. Anyone can add a tag.',
            title: { display: 'Tag', required: true, unique: true },
            membersRole: 'Contribute',
            onlyOwnRows: true,
            columns: [
                active(),
                notes()
            ]
        },
        {
            name: 'tmTaxonomyLinks', display: 'Taxonomy Links',
            desc: 'One row per research term on a record.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Term', 'Term', 'tmTaxonomy', { required: true, indexed: true, onDelete: 'Restrict' }),
                text('ListName', 'List Name', { required: true, desc: 'The internal name of the record\'s list, such as tmPeople.' }),
                number('ItemId', 'Item ID', { required: true, indexed: true, decimals: 0, desc: 'The record\'s item ID in that list.' })
            ]
        },
        {
            name: 'tmTagLinks', display: 'Tag Links',
            desc: 'One row per tag on a record.',
            title: { display: 'Title', required: false },
            columns: [
                lookup('Tag', 'Tag', 'tmTags', { required: true, indexed: true, onDelete: 'Restrict' }),
                text('ListName', 'List Name', { required: true, desc: 'The internal name of the record\'s list, such as tmPeople.' }),
                number('ItemId', 'Item ID', { required: true, indexed: true, decimals: 0, desc: 'The record\'s item ID in that list.' })
            ]
        },

        // --- App settings, reminders, and to-dos ---

        {
            name: 'tmFieldSettings', display: 'Field Settings',
            desc: 'Controls which columns each team, program type, or program sees on the app\'s forms.',
            title: { display: 'Label', required: true, desc: 'The text shown on the form.' },
            columns: [
                choice('ListName', 'List', TM_LIST_NAMES, { required: true }),
                text('ColumnName', 'Column', { required: true, desc: 'The column\'s internal name, such as IrbNumber.' }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Empty means every team.' }),
                choice('ProgramType', 'Program Type', PROGRAM_TYPES, { desc: 'Empty means every program type.' }),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'Empty means every program.' }),
                text('Section', 'Section', { desc: 'The heading the column appears under on the form.' }),
                number('SortOrder', 'Sort Order', { decimals: 0 }),
                choice('Visibility', 'Visibility', ['Show', 'Hide', 'Read only'], { required: true, def: 'Show' }),
                yesNo('IsRequired', 'Is Required', { desc: 'The app warns when this column is empty, and saves anyway.' }),
                text('HelpText', 'Help Text', { desc: 'One short sentence shown under the box.' }),
                active()
            ]
        },
        {
            name: 'tmSavedViews', display: 'Saved Views',
            desc: 'One row per saved view: the columns, filters, and sort order a person saved for a list screen in the app.',
            title: { display: 'View Name', required: true },
            columns: [
                text('ListName', 'List', { required: true, desc: 'The internal name of the list the view shows, such as tmPeople.' }),
                lookup('Owner', 'Owner', 'tmPeople', { required: true, desc: 'The person who saved the view.' }),
                choice('SharedWith', 'Shared With', ['Only me', 'A team', 'Everyone'], { required: true, def: 'Only me',
                    desc: 'The app hides an Only me view from other people. It is not a secret in SharePoint.' }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'For a view that is shared with a team.' }),
                note('ViewSettings', 'View Settings', { view: false, desc: 'Written by the app. Do not edit.' }),
                notes()
            ]
        },
        {
            name: 'tmEmailDomains', display: 'Email Address Endings',
            desc: 'One row per email address ending and the organization that uses it. The app uses it to suggest an organization.',
            title: { display: 'Domain', required: true, unique: true,
                desc: 'Lower case, with no @ and no www., such as larkmoor.example.org.' },
            columns: [
                text('OrganizationName', 'Organization Name', { required: true, desc: 'The official name.' }),
                choice('OrganizationType', 'Organization Type', ORGANIZATION_TYPES),
                text('ParentOrganizationName', 'Parent Organization Name'),
                text('City', 'City'),
                text('StateProvince', 'State/Province', { desc: 'As in the imported file, such as MI.' }),
                text('CountryRegion', 'Country/Region'),
                url('Website', 'Website'),
                text('NcesId', 'NCES ID', { desc: 'The national school or district number, when known.' }),
                choice('Confidence', 'Confidence', ['High', 'Medium'],
                    { desc: 'High when the source shows an email address with this ending. Medium when only the website has it.' }),
                note('Source', 'Source', { lines: 1, desc: 'The page where the ending was found.' }),
                lookup('Organization', 'Organization', 'tmOrganizations',
                    { desc: 'Empty until a person accepts a suggestion that adds the organization.' })
            ]
        },
        {
            name: 'tmReminderRules', display: 'Reminder Rules',
            desc: 'One row per rule that creates to-dos from a date on a list.',
            title: { display: 'Rule Name', required: true },
            columns: [
                choice('ListName', 'List', TM_LIST_NAMES, { required: true }),
                text('DateColumn', 'Date Column', { required: true, desc: 'The internal name of a date column, such as FollowUpDate.' }),
                multiChoice('DaysBefore', 'Days Before', ['30', '14', '7', '3', '1', '0'], { desc: '0 means on the date.' }),
                number('DaysAfter', 'Days After', { decimals: 0, min: 0, desc: 'Remind this many days after the date instead.' }),
                yesNo('RemindWhenOverdue', 'Remind When Overdue', { def: '1' }),
                number('TellManagerAfter', 'Tell Manager After', { decimals: 0, min: 0,
                    desc: 'Days after the due date. Empty means never.' }),
                text('ConditionColumn', 'Condition Column', { desc: 'An internal name, such as Status.' }),
                choice('Condition', 'Condition', CONDITIONS),
                text('ConditionValue', 'Condition Value', { desc: 'Separate several values with semicolons.' }),
                lookup('Team', 'Team', 'tmTeams', { desc: 'Only items for this team.' }),
                lookup('Program', 'Program', 'tmPrograms', { desc: 'Only items for this program.' }),
                choice('SendTo', 'Send To', ['Person on the item', 'Team on the item', 'Specific people', 'Me'], { required: true }),
                text('RecipientColumn', 'Recipient Column', { desc: 'A column that points to a person or a team, such as Assignee.' }),
                yesNo('TeamWhenEmpty', 'Team When Empty', { desc: 'When the person column is empty, remind the item\'s team instead.' }),
                multiLookup('Recipients', 'Recipients', 'tmPeople'),
                text('Message', 'Message', { desc: 'One sentence added to each to-do.' }),
                active(),
                notes()
            ]
        },
        {
            name: 'tmTodos', display: 'To-dos',
            desc: 'One row per follow-up that a person or a team needs to do.',
            title: { display: 'To-do', required: true },
            columns: [
                lookup('AssignedTo', 'Assigned To', 'tmPeople', { indexed: true, desc: 'Empty for a team to-do.' }),
                lookup('Team', 'Team', 'tmTeams', { indexed: true, desc: 'Empty when Assigned To is filled.' }),
                text('ListName', 'List', { desc: 'The list of the item, such as tmConsultations.' }),
                number('ItemId', 'Item ID', { decimals: 0 }),
                url('ItemLink', 'Item Link'),
                lookup('ReminderRule', 'Reminder Rule', 'tmReminderRules', { desc: 'Empty for a one-time to-do.' }),
                date('DueDate', 'Due Date', { required: true }),
                date('NextReminderDate', 'Next Reminder Date', { indexed: true }),
                choice('Status', 'Status', ['Open', 'Done', 'Dismissed'], { required: true, def: 'Open', indexed: true }),
                date('CompletedDate', 'Completed Date'),
                date('LastSentDate', 'Last Sent Date'),
                text('MatchKey', 'Match Key', { indexed: true, view: false,
                    desc: 'Used by the app and the flows to find this to-do again.' }),
                notes()
            ]
        },
        {
            name: 'tmCleanupRules', display: 'Cleanup Rules',
            desc: 'One row per rule that removes old rows from a list. Only site owners change this list.',
            title: { display: 'Rule Name', required: true },
            membersRole: 'Read',
            columns: [
                choice('ListName', 'List', TM_LIST_NAMES, { required: true }),
                text('DateColumn', 'Date Column', { required: true, desc: 'The internal name of a date column, such as InteractionDate.' }),
                number('KeepForMonths', 'Keep For (Months)', { required: true, decimals: 0, min: 1, def: '24',
                    desc: 'Rows whose date is older than this are removed.' }),
                text('ConditionColumn', 'Condition Column', { desc: 'An internal name, such as IsPinned.' }),
                choice('Condition', 'Condition', CONDITIONS, { desc: 'Only rows that meet the condition are removed.' }),
                text('ConditionValue', 'Condition Value', { desc: 'Separate several values with semicolons.' }),
                active(),
                date('LastRunDate', 'Last Run Date', { dateTime: true, desc: 'Set by the app or the flow.' }),
                number('RowsRemoved', 'Rows Removed', { decimals: 0, min: 0, desc: 'How many rows the last run removed.' }),
                notes()
            ]
        },

        // --- Files of records ---

        {
            // Each record has its own folder, named <list>/<item ID>, such as tmConsultations/412. The app finds
            // a record's files by that folder, so the library needs no column that points to the record.
            name: 'tmRecordFiles', display: 'Record Files', library: true,
            desc: 'The files of TrackMaster records. Each record that has files has its own folder.',
            columns: []
        }
    ];

    // ### The Starting Rows ###

    // Rows that a new site starts with. List setup adds them when a site owner asks for them, and
    // the migration adds them by itself. Both find a row by its Legacy Key, so a site never gets
    // one twice. Values that are left out stay empty.
    //   list     the internal name of the list
    //   key      the Legacy Key, which starts with "Default:"
    //   values   the values of the row, by internal column name
    function startingRow(list, key, values) {
        values.LegacyKey = 'Default:' + key;
        return { list: list, key: values.LegacyKey, values: values };
    }
    function reminderRule(title, values) {
        values.Title = title;
        values.RemindWhenOverdue = true;
        values.Active = true;
        return startingRow('tmReminderRules', title, values);
    }
    // A label for a column on the application form. A row with no program type is for every type.
    function applicationLabel(label, columnName, programType) {
        var values = { Title: label, ListName: 'tmProgramApplications', ColumnName: columnName, Visibility: 'Show', IsRequired: false, Active: true };
        if (programType) { values.ProgramType = programType; }
        return startingRow('tmFieldSettings', columnName + ':' + (programType || 'All'), values);
    }
    function cleanupRule(title, values) {
        values.Title = title;
        values.KeepForMonths = 24;
        values.Active = true;
        return startingRow('tmCleanupRules', title, values);
    }

    var STARTING_ROWS = [
        startingRow('tmProgramSteps', 'Inquired', { Title: 'Inquired', StepOrder: 0, IsOptional: false, HasExpense: false, Active: true }),
        reminderRule('Consultation follow-up', {
            ListName: 'tmConsultations', DateColumn: 'FollowUpDate', DaysBefore: ['3', '1', '0'], ConditionColumn: 'Status', Condition: 'is not one of',
            ConditionValue: 'Completed; Declined; Declined on Resubmission; Withdrawn', SendTo: 'Person on the item', RecipientColumn: 'Assignee', TeamWhenEmpty: true
        }),
        reminderRule('Interaction follow-up', {
            ListName: 'tmInteractions', DateColumn: 'FollowUpDate', DaysBefore: ['0'], SendTo: 'Person on the item', RecipientColumn: 'LoggedBy', TeamWhenEmpty: false
        }),
        reminderRule('Application follow-up', {
            ListName: 'tmProgramApplications', DateColumn: 'FollowUpDate', DaysBefore: ['0'], ConditionColumn: 'Status', Condition: 'is not one of',
            ConditionValue: 'Completed; Declined; Withdrawn', SendTo: 'Person on the item', RecipientColumn: 'Assignee', TeamWhenEmpty: true
        }),
        // A program cycle has no team of its own, so the to-do goes to the team of its program.
        reminderRule('Application closing', {
            ListName: 'tmProgramCycles', DateColumn: 'ApplicationClosingDate', DaysBefore: ['7', '1'], ConditionColumn: 'Status', Condition: 'is not one of',
            ConditionValue: 'Cycle Ended; Closed', SendTo: 'Team on the item', TeamWhenEmpty: false
        }),
        applicationLabel('Project Name', 'ProjectName', 'Project'),
        applicationLabel('Application Date', 'ApplicationDate', ''),
        applicationLabel('Start Date', 'ApplicationDate', 'Project'),
        applicationLabel('Closed Date', 'ClosedDate', ''),
        applicationLabel('End Date', 'ClosedDate', 'Project'),
        cleanupRule('Interactions older than 2 years', {
            ListName: 'tmInteractions', DateColumn: 'InteractionDate', ConditionColumn: 'IsPinned', Condition: 'does not equal', ConditionValue: 'Yes'
        }),
        cleanupRule('Finished to-dos older than 2 years', {
            ListName: 'tmTodos', DateColumn: 'DueDate', ConditionColumn: 'Status', Condition: 'is one of', ConditionValue: 'Done; Dismissed'
        })
    ];

    // ### Read the Table ###

    /**
     * Gives the definition of one list.
     * @param {string} name The internal name, such as tmPeople.
     * @returns {(Object|null)} The definition, or null when TrackMaster has no such list.
     */
    function find(name) {
        for (var i = 0; i < LISTS.length; i++) { if (LISTS[i].name === name) { return LISTS[i]; } }
        return null;
    }

    /**
     * Gives every column of a list except Title, in the order of the data model. The last one is
     * the Legacy Key column, which every list has.
     * @param {string} name The internal name of the list, such as tmPeople.
     * @returns {Array<Object>} The definitions of the columns. It is empty for an unknown list.
     */
    function columns(name) {
        var list = find(name);
        return list ? list.columns.concat([LEGACY_KEY]) : [];
    }

    /**
     * Gives the address of a list after the site address.
     * @param {string} name The internal name of the list, such as tmPeople.
     * @returns {string} Such as /Lists/tmPeople, or /tmRecordFiles for the library. An unknown
     *     list gives ''.
     */
    function address(name) {
        var list = find(name);
        if (!list) { return ''; }
        return (list.library === true ? '/' : '/Lists/') + list.name;
    }

    // ### Check the Table ###

    // SharePoint's limits for one list. A list has two person columns of its own.
    var MAX_INDEXED_COLUMNS = 20;
    var MAX_LOOKUP_COLUMNS = 12;
    var OWN_PERSON_COLUMNS = 2;
    // The levels that a list can give the members of the site.
    var MEMBER_LEVELS = ['Read', 'Contribute'];
    var CALCULATED_RESULTS = ['Text', 'DateTime', 'Boolean', 'Number', 'Currency'];

    // True for a column that gets an index.
    function hasIndex(definition) {
        return definition.indexed === true || definition.unique === true || !!definition.onDelete;
    }

    function isLookup(definition) { return definition.type === 'Lookup' || definition.type === 'LookupMulti'; }

    // Returns the internal names that a formula has in braces.
    function namesInFormula(formula) {
        return (String(formula).match(/\{[A-Za-z_][A-Za-z0-9_]*\}/g) || []).map(function (name) { return name.slice(1, -1); });
    }

    function isSame(one, other) { return one.slice().sort().join('|') === other.slice().sort().join('|'); }

    // Adds the mistakes in one column to the list of mistakes.
    function checkColumn(list, definition, names, mistakes) {
        var where = list.name + '.' + definition.name;
        function wrong(text) { mistakes.push(where + ' ' + text); }
        if (!/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(definition.name)) { wrong('is not an internal name with letters and digits only, and at most 32 characters.'); }
        if (isLookup(definition)) {
            var target = find(definition.to);
            if (!target) { wrong('points to a list that is not in the table.'); }
            else if (target.library === true) { wrong('points to a library, and a lookup can point only to a list.'); }
        }
        if (definition.type === 'LookupMulti' && hasIndex(definition)) { wrong('has several values, so it cannot have an index.'); }
        if (definition.type === 'Choice' || definition.type === 'MultiChoice') {
            var choices = definition.choices || [];
            if (choices.length === 0 || choices.some(function (choice, index) { return choices.indexOf(choice) !== index; })) { wrong('has no options, or has one twice.'); }
            if (definition.def && choices.indexOf(definition.def) === -1) { wrong('has a default value that is not one of its options.'); }
        }
        if (definition.type === 'Calculated' && CALCULATED_RESULTS.indexOf(definition.result) === -1) { wrong('does not say what its formula gives.'); }
        var used = definition.formula ? namesInFormula(definition.formula) : [];
        if (definition.validation) {
            var tested = namesInFormula(definition.validation.formula);
            if (tested.length === 0 || tested.some(function (name) { return name !== definition.name; })) {
                wrong('has a rule that names another column, and SharePoint allows only the column itself.');
            }
        }
        used.forEach(function (name) { if (names.indexOf(name) === -1) { wrong('has a formula that names ' + name + ', which is not on the list.'); } });
    }

    // Adds the mistakes in one list to the list of mistakes.
    function checkList(list, mistakes) {
        function wrong(text) { mistakes.push(list.name + ' ' + text); }
        if (!/^tm[A-Z][A-Za-z0-9]{0,61}$/.test(list.name)) { wrong('is not an internal name that starts with tm and has letters and digits only.'); }
        if (LISTS.filter(function (other) { return other.name === list.name || other.display === list.display; }).length > 1) { wrong('has the internal name or the display name of another list.'); }
        if (list.membersRole && MEMBER_LEVELS.indexOf(list.membersRole) === -1) { wrong('names a level that List setup cannot give.'); }
        if (list.library === true && list.title) { wrong('is a library, so it cannot have settings for the Title column.'); }
        var all = columns(list.name);
        var title = list.title || {};
        var names = ['ID', 'Title'].concat(all.map(function (definition) { return definition.name; }));
        var displays = [title.display || 'Title'].concat(all.map(function (definition) { return definition.display; }));
        names.slice(1).forEach(function (name, index) {
            if (names.indexOf(name) !== index + 1) { wrong('has the column ' + name + ' twice.'); }
            // A new column has its internal name as its display name for a moment, and SharePoint
            // refuses a display name that another column of the list has.
            displays.forEach(function (display, place) {
                if (place !== index && display.toLowerCase() === name.toLowerCase()) { wrong('has a column whose display name is the internal name of ' + name + '.'); }
            });
        });
        if (displays.some(function (display, index) { return displays.indexOf(display) !== index; })) { wrong('has two columns with one display name.'); }
        all.forEach(function (definition) { checkColumn(list, definition, names, mistakes); });
        var indexes = all.filter(hasIndex).length + (hasIndex(title) ? 1 : 0);
        if (indexes > MAX_INDEXED_COLUMNS) { wrong('has more than ' + MAX_INDEXED_COLUMNS + ' columns with an index.'); }
        var lookups = all.filter(function (definition) { return isLookup(definition) || definition.type === 'User'; }).length + OWN_PERSON_COLUMNS;
        if (lookups > MAX_LOOKUP_COLUMNS) { wrong('has more than ' + MAX_LOOKUP_COLUMNS + ' lookup and person columns.'); }
    }

    // Adds the mistakes in one starting row to the list of mistakes.
    function checkStartingRow(row, mistakes) {
        function wrong(text) { mistakes.push('The starting row ' + row.key + ' ' + text); }
        var definitions = columns(row.list);
        function has(listName, columnName) { return columns(listName).some(function (definition) { return definition.name === columnName; }); }
        if (definitions.length === 0) { wrong('is for a list that is not in the table.'); return; }
        if (STARTING_ROWS.filter(function (other) { return other.key === row.key; }).length > 1) { wrong('has the key of another row.'); }
        Object.keys(row.values).forEach(function (name) {
            if (name === 'Title') { return; }
            var definition = definitions.filter(function (one) { return one.name === name; })[0];
            if (!definition) { wrong('has a value for ' + name + ', which is not on the list.'); return; }
            if (definition.choices && [].concat(row.values[name]).some(function (value) { return definition.choices.indexOf(value) === -1; })) {
                wrong('has a value for ' + name + ' that is not one of its options.');
            }
        });
        ['DateColumn', 'ConditionColumn', 'RecipientColumn', 'ColumnName'].forEach(function (name) {
            if (row.values[name] && !has(row.values.ListName, row.values[name])) { wrong('names the column ' + row.values[name] + ', which is not on ' + row.values.ListName + '.'); }
        });
    }

    /**
     * Checks the lists, their columns, and the starting rows against each other and against
     * SharePoint's limits. List setup calls it before it changes anything on a site.
     * @returns {Array<string>} One sentence for each mistake, for the developer. It is empty when
     *     the table has none.
     */
    function mistakes() {
        var found = [];
        var plainLists = LISTS.filter(function (list) { return list.library !== true; }).map(function (list) { return list.name; });
        if (!isSame(plainLists, TM_LIST_NAMES)) { found.push('The options that name the lists are not the names of the lists.'); }
        LISTS.forEach(function (list) { checkList(list, found); });
        STARTING_ROWS.forEach(function (row) { checkStartingRow(row, found); });
        return found;
    }

    // Freezes a value and everything in it, so that no screen can change the table.
    function frozen(value) {
        if (value && typeof value === 'object' && !Object.isFrozen(value)) {
            Object.freeze(value);
            Object.keys(value).forEach(function (key) { frozen(value[key]); });
        }
        return value;
    }

    // Every list has this column, so it is made once.
    var LEGACY_KEY = legacyKey();

    TrackMaster.lists = {
        all: frozen(LISTS),
        startingRows: frozen(STARTING_ROWS),
        find: find,
        columns: columns,
        address: address,
        mistakes: mistakes
    };
    frozen(LEGACY_KEY);
})();
