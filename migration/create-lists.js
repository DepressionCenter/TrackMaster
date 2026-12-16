// This file is part of TrackMaster
// create-lists.js: Creates the new TrackMaster lists and columns on a SharePoint site
// Author(s): Gabriel Mongefranco.
// Created: 2026-12-08
// Last Modified: 2026-12-16
// Summary: Paste this file into the browser console on a page of the SharePoint site. It creates the 42 lists and the
//          one document library of the new TrackMaster data model, with their columns, lookups, indexes, and
//          settings. It adds no rows and no files.
// Notes: See migration/README.md for how to run it, and docs/data-model.md for the lists it creates.
//        See README file for documentation and full license information.
//
// Copyright © 2023-2026 The Regents of the University of Michigan
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
// You should have received a copy of the GNU General Public License along
// with this program. If not, see https://www.gnu.org/licenses/.

(function () {
    'use strict';

    // ### Settings ###

    // Pasting this file runs a check that changes nothing. To create the lists, type this in the console afterward:
    //     TrackMasterLists.run({ dryRun: false })
    // Any setting below can be passed the same way, such as { dryRun: false, setListPermissions: false }.
    var SETTINGS = {
        // The site to work on, such as 'https://example.sharepoint.com/sites/Example-Site'.
        // Leave empty to use the site of the page this console belongs to.
        siteUrl: '',

        // true: read the site and report what the script would create. false: create it.
        dryRun: true,

        // true: give site members Read on the Taxonomy and Cleanup Rules lists and Contribute on the Tags list, as the
        // data model says. false: leave the permissions of every list as SharePoint created them.
        setListPermissions: true,

        // false: rows cannot have attached files, because the files of a record are kept in the Record Files library.
        // true: leave attached files turned on, as SharePoint creates a list.
        listAttachments: false,

        // How many columns of each list the script adds to the list's All Items view. 0 adds none.
        // The app does not use list views. They are only for checking data by hand.
        columnsInDefaultView: 12,

        // How many versions of each row SharePoint keeps.
        majorVersionLimit: 50,

        // How many times to try a request again when SharePoint says it is too busy.
        maxBusyRetries: 5
    };

    // ### Choice options ###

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

    // The internal names of the lists this script creates, without the document library. Three columns offer them
    // as choices.
    var TM_LIST_NAMES = ['tmUmSchools', 'tmUmDepartments', 'tmOrganizations', 'tmTeams', 'tmGroups', 'tmPrograms',
        'tmConsultationTypes', 'tmPeople', 'tmPersonEmails', 'tmOrganizationContacts', 'tmGroupMemberships',
        'tmCommunityRules', 'tmProgramCycles', 'tmProgramApplications', 'tmProgramSteps', 'tmApplicationSteps',
        'tmProgramApplicationContacts', 'tmProgramBudgetEntries', 'tmConsultations', 'tmEvents', 'tmEventParticipants',
        'tmPublications', 'tmCitations', 'tmReferrals', 'tmEmailTracker', 'tmEmailRecipients', 'tmFormSubmissions',
        'tmInteractions', 'tmInteractionPeople', 'tmAutomations', 'tmAutomationRequests', 'tmDigitalAssets',
        'tmTaxonomy', 'tmTags', 'tmTaxonomyLinks', 'tmTagLinks', 'tmFieldSettings', 'tmSavedViews', 'tmEmailDomains',
        'tmReminderRules', 'tmTodos', 'tmCleanupRules'];

    // ### Column helpers ###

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

    // ### List definitions ###

    // Each list has:
    //   name       the internal name, which becomes the last part of the list's address
    //   display    the name people see
    //   desc       the list description
    //   title      settings for the built-in Title column: display, required, unique, indexed, def, defFormula, desc
    //   columns    the other columns, in the order of docs/data-model.md
    //   membersRole, onlyOwnRows   permissions that differ from the site's. See the Taxonomy and Tags lists.
    //   library    true for a document library. Its address has no /Lists/ part, and it has no title settings.
    // The script adds the Legacy Key column to every list and to the library.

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

    // ### Constants ###

    var LOG_PREFIX = 'TrackMaster: ';
    var GENERIC_LIST_TEMPLATE = 100;
    var DOCUMENT_LIBRARY_TEMPLATE = 101;

    // Options for creating a column. KEEP_NAME makes SharePoint use the internal name in the column definition.
    var COLUMN_OPTION_KEEP_NAME = 8;
    var COLUMN_OPTION_ADD_TO_VIEW = 16;

    // SharePoint's numbers for the result type of a calculated column.
    var CALCULATED_RESULT_KINDS = { Text: 2, DateTime: 4, Boolean: 8, Number: 9, Currency: 10 };
    var CALCULATED_COLUMN_KIND = 17;

    // SharePoint's numbers for the Read and Contribute permission levels.
    var ROLE_KINDS = { Read: 2, Contribute: 3 };

    // SharePoint's number for "each person can change only the rows they added".
    var OWN_ROWS_ONLY = 2;

    // SharePoint's limits for one list.
    var MAX_INDEXED_COLUMNS = 20;
    var MAX_LOOKUP_COLUMNS = 12;

    // The "manage lists" permission, written the way SharePoint's permission check asks for it.
    var MANAGE_LISTS_PERMISSION = "{'High':'0','Low':'2048'}";

    // ### Small helpers ###

    function say(message) { console.log(LOG_PREFIX + message); }

    function countOf(count, singular, plural) { return count + ' ' + (count === 1 ? singular : plural); }

    function stripSlash(address) { return String(address || '').replace(/\/+$/, ''); }

    function cleanGuid(value) { return String(value || '').replace(/[{}]/g, '').toLowerCase(); }

    function xmlEscape(value) {
        return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    }

    function waitSeconds(seconds) {
        return new Promise(function (resolve) { setTimeout(resolve, seconds * 1000); });
    }

    function sameList(a, b) {
        if (a.length !== b.length) { return false; }
        for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) { return false; } }
        return true;
    }

    // Every column of a list, with the Legacy Key column the script adds to each one.
    function columnsOf(listSpec) { return listSpec.columns.concat([legacyKey()]); }

    function isLibrary(listSpec) { return listSpec.library === true; }

    // The address of a list after the site's own address: Lists/<name> for a list, and <name> for a library.
    function addressAfterSite(listSpec) { return (isLibrary(listSpec) ? '' : 'Lists/') + listSpec.name; }

    // What the site has for a list of this script, or undefined. lists is from readLists().
    function onSite(lists, listSpec) { return lists.byAddress[addressAfterSite(listSpec).toLowerCase()]; }

    function kindOf(listSpec) { return isLibrary(listSpec) ? 'library' : 'list'; }

    function isLookup(columnSpec) { return columnSpec.type === 'Lookup' || columnSpec.type === 'LookupMulti'; }

    function isIndexed(columnSpec) { return columnSpec.indexed === true || columnSpec.unique === true || !!columnSpec.onDelete; }

    function findListSpec(name) {
        for (var i = 0; i < LISTS.length; i++) { if (LISTS[i].name === name) { return LISTS[i]; } }
        return null;
    }

    // The name people see for a column that a formula names by its internal name.
    function displayNameIn(listSpec, internalName) {
        if (internalName === 'ID') { return 'ID'; }
        if (internalName === 'Title') { return (listSpec.title && listSpec.title.display) || 'Title'; }
        var all = columnsOf(listSpec);
        for (var i = 0; i < all.length; i++) { if (all[i].name === internalName) { return all[i].display; } }
        return null;
    }

    function formulaColumnNames(formula) {
        var names = [];
        var pattern = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;
        var match;
        while ((match = pattern.exec(formula)) !== null) {
            if (names.indexOf(match[1]) === -1) { names.push(match[1]); }
        }
        return names;
    }

    // Writes a formula the way SharePoint's REST service reads it, with display names in square brackets.
    // It uses the display name each column has on the site at that moment. siteColumns is from readColumns().
    function formulaWithDisplayNames(siteColumns, formula) {
        return formula.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, function (whole, name) {
            if (name === 'ID') { return '[ID]'; }
            if (!siteColumns[name]) { throw new Error('Its formula uses the column ' + name + ', which is not on the list.'); }
            return '[' + siteColumns[name].Title + ']';
        });
    }

    // Writes a formula the way a column definition holds it, with internal names.
    function formulaWithInternalNames(formula) {
        return formula.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, function (whole, name) { return name; });
    }

    // ### Check the list definitions ###

    /**
     * Checks the list definitions in this file against each other and against SharePoint's limits.
     * @returns {string[]} One sentence per mistake. Empty when the definitions are consistent.
     */
    function checkDefinitions() {
        var mistakes = [];
        var listNames = LISTS.map(function (listSpec) { return listSpec.name; });
        var plainListNames = LISTS.filter(function (listSpec) { return !isLibrary(listSpec); })
            .map(function (listSpec) { return listSpec.name; });
        if (!sameList(plainListNames.sort(), TM_LIST_NAMES.slice().sort())) {
            mistakes.push('TM_LIST_NAMES does not match the names of the lists in LISTS.');
        }
        var displayNames = {};
        LISTS.forEach(function (listSpec) {
            if (!/^tm[A-Z][A-Za-z]+$/.test(listSpec.name)) { mistakes.push(listSpec.name + ' is not a valid list name.'); }
            if (listNames.indexOf(listSpec.name) !== listNames.lastIndexOf(listSpec.name)) { mistakes.push(listSpec.name + ' is defined twice.'); }
            if (displayNames[listSpec.display]) { mistakes.push(listSpec.name + ' and ' + displayNames[listSpec.display] + ' have the same display name.'); }
            displayNames[listSpec.display] = listSpec.name;
            if (listSpec.membersRole && !ROLE_KINDS[listSpec.membersRole]) { mistakes.push(listSpec.name + ' has an unknown members role.'); }
            if (isLibrary(listSpec) && listSpec.title) { mistakes.push(listSpec.name + ' is a library, so it cannot have title settings.'); }

            var seenNames = { Title: true };
            var seenDisplays = {};
            seenDisplays[(listSpec.title && listSpec.title.display) || 'Title'] = true;
            var indexedCount = (listSpec.title && (listSpec.title.unique || listSpec.title.indexed)) ? 1 : 0;
            var lookupCount = 2; // Created By and Modified By
            columnsOf(listSpec).forEach(function (columnSpec) {
                var where = listSpec.name + '.' + columnSpec.name;
                if (!/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(columnSpec.name)) { mistakes.push(where + ' is not a valid column name.'); }
                if (seenNames[columnSpec.name]) { mistakes.push(where + ' is defined twice.'); }
                if (seenDisplays[columnSpec.display]) { mistakes.push(where + ' has the same display name as another column.'); }
                seenNames[columnSpec.name] = true;
                seenDisplays[columnSpec.display] = true;
                if (isIndexed(columnSpec)) { indexedCount++; }
                if (isLookup(columnSpec) || columnSpec.type === 'User') { lookupCount++; }
                if (isLookup(columnSpec) && !findListSpec(columnSpec.to)) { mistakes.push(where + ' points to a list that is not defined.'); }
                if (isLookup(columnSpec) && findListSpec(columnSpec.to) && isLibrary(findListSpec(columnSpec.to))) {
                    mistakes.push(where + ' points to a library. A lookup can only point to a list.');
                }
                if (columnSpec.type === 'LookupMulti' && isIndexed(columnSpec)) { mistakes.push(where + ' is a multi-value lookup, which cannot be indexed.'); }
                if (columnSpec.type === 'Choice' || columnSpec.type === 'MultiChoice') {
                    var options = columnSpec.choices || [];
                    var distinct = options.filter(function (option, index) { return options.indexOf(option) === index; });
                    if (options.length === 0 || distinct.length !== options.length) { mistakes.push(where + ' has no choices, or has a choice twice.'); }
                    if (columnSpec.def && options.indexOf(columnSpec.def) === -1) { mistakes.push(where + ' has a default that is not one of its choices.'); }
                }
                if (columnSpec.type === 'Calculated' && !CALCULATED_RESULT_KINDS[columnSpec.result]) { mistakes.push(where + ' has an unknown result type.'); }
                var formulas = [];
                if (columnSpec.formula) { formulas.push(columnSpec.formula); }
                if (columnSpec.validation) {
                    formulas.push(columnSpec.validation.formula);
                    if (!sameList(formulaColumnNames(columnSpec.validation.formula), [columnSpec.name])) {
                        mistakes.push(where + ' has a validation formula that uses another column. SharePoint allows only the column itself.');
                    }
                }
                formulas.forEach(function (formula) {
                    formulaColumnNames(formula).forEach(function (name) {
                        if (displayNameIn(listSpec, name) === null) { mistakes.push(where + ' has a formula that names ' + name + ', which is not a column of the list.'); }
                    });
                });
            });
            if (indexedCount > MAX_INDEXED_COLUMNS) { mistakes.push(listSpec.name + ' has more than ' + MAX_INDEXED_COLUMNS + ' indexed columns.'); }
            if (lookupCount > MAX_LOOKUP_COLUMNS) { mistakes.push(listSpec.name + ' has more than ' + MAX_LOOKUP_COLUMNS + ' lookup and person columns.'); }
        });
        return mistakes;
    }

    // ### Talk to SharePoint ###

    function errorFromAnswer(status, bodyText) {
        var message = '';
        try {
            var parsed = JSON.parse(bodyText);
            var inner = parsed['odata.error'] || parsed.error || {};
            message = (inner.message && (inner.message.value || inner.message)) || '';
        } catch (e) { message = ''; }
        if (!message) { message = String(bodyText || '').replace(/\s+/g, ' ').substring(0, 300); }
        var error = new Error('SharePoint answered ' + status + (message ? ': ' + message : '.'));
        error.status = status;
        return error;
    }

    // SharePoint needs a fresh security token, called a request digest, with every change. One token lasts about
    // 30 minutes, so the script keeps it until a minute before it runs out.
    async function getRequestDigest(site) {
        if (site.digest && Date.now() < site.digestExpiry) { return site.digest; }
        var answer = await fetch(site.url + '/_api/contextinfo', {
            method: 'POST',
            headers: { 'Accept': 'application/json;odata=nometadata' },
            credentials: 'include'
        });
        if (!answer.ok) { throw errorFromAnswer(answer.status, await answer.text()); }
        var data = await answer.json();
        var lifetime = Number(data.FormDigestTimeoutSeconds) > 0 ? Number(data.FormDigestTimeoutSeconds) : 1800;
        site.digest = data.FormDigestValue;
        site.digestExpiry = Date.now() + Math.max(0, lifetime - 60) * 1000;
        return site.digest;
    }

    function hasTypeInformation(body) {
        return !!(body && (body.__metadata || (body.parameters && body.parameters.__metadata)));
    }

    /**
     * Sends one request to the SharePoint REST service of the site and returns the answer.
     * Waits and tries again when SharePoint says it is too busy.
     * @param {object} site The site, from connect().
     * @param {string} method GET, POST, MERGE, or DELETE.
     * @param {string} path The address after the site address, starting with /_api/.
     * @param {object} [body] The JSON body of a change.
     * @returns {Promise<object|null>} The parsed answer, or null when SharePoint sends no content.
     */
    async function request(site, method, path, body) {
        var isChange = method !== 'GET';
        var busyRetriesLeft = site.settings.maxBusyRetries;
        var digestRetried = false;
        while (true) {
            var headers = { 'Accept': 'application/json;odata=nometadata' };
            var payload;
            if (isChange) {
                headers['X-RequestDigest'] = await getRequestDigest(site);
                if (method === 'MERGE' || method === 'DELETE') {
                    headers['X-HTTP-Method'] = method;
                    headers['IF-MATCH'] = '*';
                }
                if (body !== undefined && body !== null) {
                    headers['Content-Type'] = hasTypeInformation(body) ? 'application/json;odata=verbose' : 'application/json;odata=nometadata';
                    payload = JSON.stringify(body);
                }
            }
            var answer = await fetch(site.url + path, {
                method: isChange ? 'POST' : 'GET', headers: headers, credentials: 'include', body: payload
            });
            if ((answer.status === 429 || answer.status === 503) && busyRetriesLeft > 0) {
                busyRetriesLeft--;
                var retryAfter = parseInt(answer.headers.get('Retry-After') || '10', 10);
                await waitSeconds(Math.max(isNaN(retryAfter) ? 10 : retryAfter, 2));
                continue;
            }
            var bodyText = await answer.text();
            if (!answer.ok) {
                // SharePoint answers 403 "The security validation for this page is invalid" when a token ran out early.
                if (answer.status === 403 && isChange && !digestRetried && /security validation/i.test(bodyText)) {
                    digestRetried = true;
                    site.digest = null;
                    continue;
                }
                throw errorFromAnswer(answer.status, bodyText);
            }
            if (!bodyText) { return null; }
            try { return JSON.parse(bodyText); } catch (e) { return null; }
        }
    }

    function listPath(listId) { return '/_api/web/lists(guid\'' + listId + '\')'; }

    function columnPath(listId, columnId) { return listPath(listId) + '/fields(guid\'' + columnId + '\')'; }

    function findSiteUrl(settings) {
        if (settings.siteUrl) { return stripSlash(settings.siteUrl); }
        if (window._spPageContextInfo && window._spPageContextInfo.webAbsoluteUrl) {
            return stripSlash(window._spPageContextInfo.webAbsoluteUrl);
        }
        var match = window.location.pathname.match(/^\/(sites|teams)\/[^\/]+/i);
        return window.location.origin + (match ? match[0] : '');
    }

    /**
     * Finds the site, checks that it answers, and checks that the signed-in person can manage lists on it.
     * @param {object} settings The settings for this run.
     * @returns {Promise<object>} The site: its address, its path, and the settings.
     */
    async function connect(settings) {
        var address = findSiteUrl(settings);
        if (address.toLowerCase().indexOf(window.location.origin.toLowerCase()) !== 0) {
            throw new Error('This console belongs to ' + window.location.origin + ', so the script cannot reach ' + address +
                '. Open a page of that site, then paste the script into its console.');
        }
        var site = { url: address, settings: settings, digest: null, digestExpiry: 0 };
        var web = await request(site, 'GET', '/_api/web?$select=Title,Url,ServerRelativeUrl');
        site.url = stripSlash(web.Url);
        site.title = web.Title;
        site.path = stripSlash(web.ServerRelativeUrl);
        var permission = null;
        try {
            permission = await request(site, 'GET', '/_api/web/doesuserhavepermissions(@p)?@p=' + encodeURIComponent(MANAGE_LISTS_PERMISSION));
        } catch (e) {
            // The check itself failed. The script goes on, and SharePoint refuses the first change if the permission is missing.
            permission = null;
        }
        if (permission && permission.value === false) {
            throw new Error('You do not have permission to manage lists on ' + site.url + '. Ask a site owner to run this script.');
        }
        return site;
    }

    // What the script reads about each list and library.
    var LIST_SELECT = '$select=Id,Title,ItemCount,BaseTemplate,EnableAttachments,EntityTypeName,' +
        'ListItemEntityTypeFullName,RootFolder/ServerRelativeUrl&$expand=RootFolder';

    // Reads every list and library of the site. Returns them by their address after the site's own address in
    // lowercase, such as "lists/tmpeople" or "tmrecordfiles", and by their display name in lowercase.
    async function readLists(site) {
        var answer = await request(site, 'GET', '/_api/web/lists?' + LIST_SELECT + '&$top=5000');
        var found = { byAddress: {}, byTitle: {} };
        ((answer && answer.value) || []).forEach(function (list) {
            var info = toListInfo(list);
            found.byTitle[String(list.Title || '').toLowerCase()] = info;
            var prefix = (site.path + '/').toLowerCase();
            if (info.address.toLowerCase().indexOf(prefix) === 0) {
                found.byAddress[info.address.substring(prefix.length).toLowerCase()] = info;
            }
        });
        return found;
    }

    function toListInfo(list) {
        var address = '';
        try { address = decodeURIComponent((list.RootFolder && list.RootFolder.ServerRelativeUrl) || ''); }
        catch (e) { address = (list.RootFolder && list.RootFolder.ServerRelativeUrl) || ''; }
        return {
            id: cleanGuid(list.Id), title: list.Title, itemCount: Number(list.ItemCount) || 0, address: address,
            template: Number(list.BaseTemplate) || 0, attachments: list.EnableAttachments === true,
            entityTypeName: list.EntityTypeName || '', itemType: list.ListItemEntityTypeFullName || ''
        };
    }

    // Reads the columns of a list. Returns them by internal name.
    async function readColumns(site, listId) {
        var answer = await request(site, 'GET', listPath(listId) + '/fields');
        var columns = {};
        ((answer && answer.value) || []).forEach(function (field) { columns[field.InternalName] = field; });
        return columns;
    }

    // ### Build column definitions ###

    function commonAttributes(columnSpec, type) {
        var attributes = [
            'Type="' + type + '"',
            'Name="' + xmlEscape(columnSpec.name) + '"',
            'StaticName="' + xmlEscape(columnSpec.name) + '"',
            'DisplayName="' + xmlEscape(columnSpec.display) + '"',
            'Required="' + (columnSpec.required ? 'TRUE' : 'FALSE') + '"'
        ];
        if (columnSpec.desc) { attributes.push('Description="' + xmlEscape(columnSpec.desc) + '"'); }
        if (isIndexed(columnSpec)) { attributes.push('Indexed="TRUE"'); }
        if (columnSpec.unique) { attributes.push('EnforceUniqueValues="TRUE"'); }
        return attributes;
    }

    function choicesXml(columnSpec) {
        return '<CHOICES>' + columnSpec.choices.map(function (option) {
            return '<CHOICE>' + xmlEscape(option) + '</CHOICE>';
        }).join('') + '</CHOICES>';
    }

    /**
     * Builds the definition SharePoint needs to create one column.
     * @param {object} columnSpec The column, from the list definitions.
     * @param {string} [targetListId] For a lookup, the ID of the list it points to.
     * @returns {string} The column definition as XML.
     */
    function buildColumnXml(columnSpec, targetListId) {
        var attributes = commonAttributes(columnSpec, columnSpec.type);
        var inner = '';
        switch (columnSpec.type) {
        case 'Text':
            if (columnSpec.maxLength) { attributes.push('MaxLength="' + columnSpec.maxLength + '"'); }
            break;
        case 'Note':
            attributes.push('NumLines="' + (columnSpec.lines || 6) + '"');
            if (columnSpec.rich) { attributes.push('RichText="TRUE"', 'RichTextMode="FullHtml"', 'IsolateStyles="TRUE"'); }
            else { attributes.push('RichText="FALSE"'); }
            break;
        case 'Choice':
            attributes.push('Format="' + (columnSpec.radio ? 'RadioButtons' : 'Dropdown') + '"');
            attributes.push('FillInChoice="' + (columnSpec.fillIn ? 'TRUE' : 'FALSE') + '"');
            inner += choicesXml(columnSpec);
            break;
        case 'MultiChoice':
            attributes.push('FillInChoice="FALSE"');
            inner += choicesXml(columnSpec);
            break;
        case 'Number':
        case 'Currency':
            if (columnSpec.type === 'Currency') { attributes.push('LCID="1033"', 'Decimals="2"'); }
            else if (columnSpec.decimals !== undefined) { attributes.push('Decimals="' + columnSpec.decimals + '"'); }
            if (columnSpec.min !== undefined) { attributes.push('Min="' + columnSpec.min + '"'); }
            if (columnSpec.max !== undefined) { attributes.push('Max="' + columnSpec.max + '"'); }
            break;
        case 'DateTime':
            attributes.push('Format="' + (columnSpec.dateTime ? 'DateTime' : 'DateOnly') + '"', 'FriendlyDisplayFormat="Disabled"');
            break;
        case 'Boolean':
            break;
        case 'URL':
            attributes.push('Format="Hyperlink"');
            break;
        case 'User':
            attributes.push('List="UserInfo"', 'ShowField="NameWithPictureAndDetails"', 'UserSelectionMode="PeopleOnly"', 'UserSelectionScope="0"');
            break;
        case 'Lookup':
            attributes.push('List="{' + targetListId + '}"', 'ShowField="Title"');
            if (columnSpec.onDelete) { attributes.push('RelationshipDeleteBehavior="' + columnSpec.onDelete + '"'); }
            break;
        case 'LookupMulti':
            attributes.push('List="{' + targetListId + '}"', 'ShowField="Title"', 'Mult="TRUE"');
            break;
        default:
            throw new Error('The script cannot create a column of type ' + columnSpec.type + '.');
        }
        if (columnSpec.def !== undefined) { inner += '<Default>' + xmlEscape(columnSpec.def) + '</Default>'; }
        if (columnSpec.defFormula) { inner += '<DefaultFormula>' + xmlEscape(columnSpec.defFormula) + '</DefaultFormula>'; }
        return '<Field ' + attributes.join(' ') + (inner ? '>' + inner + '</Field>' : '/>');
    }

    // Builds the definition of a calculated column with internal names in its formula. The script uses this only
    // when SharePoint refuses the first way of creating the column.
    function buildCalculatedXml(columnSpec) {
        var attributes = commonAttributes(columnSpec, 'Calculated');
        attributes.push('ResultType="' + columnSpec.result + '"', 'ReadOnly="TRUE"', 'Format="DateOnly"', 'LCID="1033"');
        if (columnSpec.result === 'Currency') { attributes.push('Decimals="2"'); }
        var references = formulaColumnNames(columnSpec.formula).map(function (name) {
            return '<FieldRef Name="' + xmlEscape(name) + '"/>';
        }).join('');
        return '<Field ' + attributes.join(' ') + '><Formula>' + xmlEscape(formulaWithInternalNames(columnSpec.formula)) +
            '</Formula><FieldRefs>' + references + '</FieldRefs></Field>';
    }

    // ### Report ###

    function newReport(site, settings) {
        return {
            siteUrl: site.url, dryRun: settings.dryRun, startedAt: new Date().toISOString(),
            lists: {}, problems: [], notes: []
        };
    }

    function listRow(report, listSpec) {
        if (!report.lists[listSpec.name]) {
            report.lists[listSpec.name] = {
                name: listSpec.name, displayName: listSpec.display, kind: kindOf(listSpec), id: '', itemType: '', entityTypeName: '',
                list: '', columnsAdded: 0, columnsToAdd: 0, columnsThere: 0, fixed: 0, problems: 0
            };
        }
        return report.lists[listSpec.name];
    }

    function addProblem(report, listSpec, columnName, message) {
        report.problems.push({ list: listSpec.name, column: columnName || '', message: message });
        listRow(report, listSpec).problems++;
    }

    function addNote(report, message) { report.notes.push(message); }

    function countWith(rows, status, kind) {
        return rows.filter(function (row) { return row.list === status && (!kind || row.kind === kind); }).length;
    }

    // Says how many lists and libraries have a status, such as "42 lists and 1 document library".
    function listsAndLibraries(rows, status) {
        var libraries = countWith(rows, status, 'library');
        var text = countOf(countWith(rows, status, 'list'), 'list', 'lists');
        if (libraries > 0) { text += ' and ' + countOf(libraries, 'document library', 'document libraries'); }
        return text;
    }

    function printReport(report) {
        var rows = Object.keys(report.lists).map(function (name) {
            var row = report.lists[name];
            var printed = { List: row.name, 'Display name': row.displayName, Kind: row.kind, Status: row.list };
            if (report.dryRun) { printed['Columns to add'] = row.columnsToAdd; } else { printed['Columns added'] = row.columnsAdded; }
            printed['Columns already there'] = row.columnsThere;
            printed.Problems = row.problems;
            return printed;
        });
        if (console.table) { console.table(rows); }
        report.notes.forEach(function (message) { say(message); });
        report.problems.forEach(function (problem) {
            console.warn(LOG_PREFIX + problem.list + (problem.column ? '.' + problem.column : '') + ': ' + problem.message);
        });

        var all = Object.keys(report.lists).map(function (name) { return report.lists[name]; });
        var added = all.reduce(function (sum, row) { return sum + row.columnsAdded; }, 0);
        var toAdd = all.reduce(function (sum, row) { return sum + row.columnsToAdd; }, 0);
        if (report.dryRun) {
            if (countWith(all, 'to create') === 0 && toAdd === 0) {
                say('This was a check. Every list, library, and column is on ' + report.siteUrl + ' already.');
            } else {
                say('This was a check, so nothing changed on ' + report.siteUrl + '. The script would create ' +
                    listsAndLibraries(all, 'to create') + ' and add ' + countOf(toAdd, 'column', 'columns') + '.');
                say('To create them, type: TrackMasterLists.run({ dryRun: false })');
            }
        } else {
            say('Created ' + listsAndLibraries(all, 'created') + ' and added ' + countOf(added, 'column', 'columns') +
                ' on ' + report.siteUrl + '.');
            say('To save the list IDs for the migration, type: TrackMasterLists.downloadListIds()');
        }
        if (report.problems.length > 0) {
            console.warn(LOG_PREFIX + countOf(report.problems.length, 'problem needs', 'problems need') +
                ' your attention. Each one is listed above. After you fix the cause, run the script again. It skips what is already there.');
        } else {
            say('No problems found.');
        }
    }

    // ### Step 1: create the lists ###

    async function ensureList(site, report, lists, listSpec) {
        var row = listRow(report, listSpec);
        var library = isLibrary(listSpec);
        var template = library ? DOCUMENT_LIBRARY_TEMPLATE : GENERIC_LIST_TEMPLATE;
        var existing = onSite(lists, listSpec);
        var holder = lists.byTitle[listSpec.display.toLowerCase()];
        var nameIsTaken = !!holder && (!existing || holder.id !== existing.id);
        if (nameIsTaken) {
            addProblem(report, listSpec, '', 'Another list on this site is already called "' + listSpec.display + '", at ' + holder.address +
                '. This ' + kindOf(listSpec) + ' keeps the name "' + listSpec.name + '" for now. Rename the other list in its list settings, then run the script again.');
        }
        if (!existing && site.settings.dryRun) {
            row.list = 'to create';
            return;
        }
        if (existing) {
            row.list = 'already there';
            if (existing.template !== template) {
                addProblem(report, listSpec, '', 'The site has a ' + (library ? 'list' : 'library') + ' at ' + existing.address + ', and the data model says a ' +
                    kindOf(listSpec) + '. SharePoint cannot change it. Delete it in its settings. Then delete it from the site\'s recycle bin and from the second-stage recycle bin, and run the script again. Leave everything else in both recycle bins.');
                return;
            }
        } else {
            var created = await request(site, 'POST', '/_api/web/lists', {
                __metadata: { type: 'SP.List' }, BaseTemplate: template, Title: listSpec.name, Description: listSpec.desc || ''
            });
            var listId = cleanGuid(created && created.Id);
            var fresh = await request(site, 'GET', listPath(listId) + '?' + LIST_SELECT);
            existing = toListInfo(fresh);
            lists.byAddress[addressAfterSite(listSpec).toLowerCase()] = existing;
            lists.byTitle[listSpec.name.toLowerCase()] = existing;
            row.list = 'created';
            var expectedAddress = site.path + '/' + addressAfterSite(listSpec);
            if (existing.address.toLowerCase() !== expectedAddress.toLowerCase()) {
                addProblem(report, listSpec, '', 'SharePoint created this ' + kindOf(listSpec) + ' at ' + existing.address + ' instead of ' + expectedAddress +
                    '. A deleted one with that address may still be in the recycle bin. Delete the new one. Then delete the earlier one from the site\'s recycle bin and from the second-stage recycle bin, and run the script again. Leave everything else in both recycle bins.');
            }
        }
        row.id = existing.id;
        row.itemType = existing.itemType;
        row.entityTypeName = existing.entityTypeName;

        // The list is created with its internal name, so that its address ends in that name.
        // Then it gets the name people see, and its settings.
        var changes = {};
        var planned = [];
        if (existing.title !== listSpec.display && !nameIsTaken) {
            changes.Title = listSpec.display;
            planned.push('rename it from "' + existing.title + '" to "' + listSpec.display + '"');
        }
        // A library keeps the version and file settings SharePoint gives it. A list gets the ones in the settings.
        if (row.list === 'created' && !library) {
            changes.EnableVersioning = true;
            changes.MajorVersionLimit = site.settings.majorVersionLimit;
            changes.EnableAttachments = site.settings.listAttachments === true;
        } else if (!library && existing.attachments && site.settings.listAttachments !== true) {
            // Turning off attached files removes the files that rows already have, so the script only does it
            // on a list that has no rows.
            if (existing.itemCount === 0) {
                changes.EnableAttachments = false;
                planned.push('turn off attached files');
            } else {
                addNote(report, listSpec.name + ': rows on this list can still have attached files, and the list has rows, so the script left ' +
                    'that setting alone. Turning it off removes the attached files. Move them to the Record Files library first, ' +
                    'then turn it off in the list\'s advanced settings.');
            }
        }
        if (Object.keys(changes).length === 0) { return; }
        if (site.settings.dryRun) {
            addNote(report, listSpec.name + ': the script would ' + planned.join(' and ') + '.');
            return;
        }
        changes.__metadata = { type: 'SP.List' };
        try {
            await request(site, 'MERGE', listPath(existing.id), changes);
            if (changes.Title) {
                delete lists.byTitle[String(existing.title).toLowerCase()];
                existing.title = changes.Title;
                lists.byTitle[changes.Title.toLowerCase()] = existing;
            }
            if (changes.EnableAttachments !== undefined) { existing.attachments = changes.EnableAttachments; }
            if (row.list !== 'created' && changes.EnableAttachments === false) {
                addNote(report, listSpec.name + ': turned off attached files, because the files of a record are kept in the Record Files library.');
            }
        } catch (e) {
            addProblem(report, listSpec, '', 'The script could not set the name and settings of this ' + kindOf(listSpec) + '. ' + e.message);
        }
    }

    // ### Step 2: the columns that are not lookups or calculated ###

    // The first columns of each list go into its All Items view. Long text, calculated, and system columns do not.
    function columnsForView(listSpec, howMany) {
        var chosen = {};
        var count = 0;
        columnsOf(listSpec).forEach(function (columnSpec) {
            if (count >= howMany || columnSpec.view === false) { return; }
            if (columnSpec.type === 'Note' || columnSpec.type === 'Calculated') { return; }
            chosen[columnSpec.name] = true;
            count++;
        });
        return chosen;
    }

    async function createColumnFromXml(site, listId, columnSpec, xml, addToView) {
        var answer = await request(site, 'POST', listPath(listId) + '/fields/createfieldasxml', {
            parameters: { SchemaXml: xml, Options: COLUMN_OPTION_KEEP_NAME + (addToView ? COLUMN_OPTION_ADD_TO_VIEW : 0) }
        });
        if (!answer || answer.InternalName !== columnSpec.name) {
            throw new Error('SharePoint named the column ' + (answer && answer.InternalName) + ' instead of ' + columnSpec.name +
                '. Delete that column in the list settings and run the script again.');
        }
        return answer;
    }

    // Adds the columns of one kind to one list. wanted(columnSpec) says whether a column belongs to this step.
    async function ensureColumns(site, report, lists, listSpec, wanted, create) {
        var row = listRow(report, listSpec);
        var list = onSite(lists, listSpec);
        var specs = columnsOf(listSpec).filter(wanted);
        if (!list) {
            row.columnsToAdd += specs.length;
            return;
        }
        if (!list.columns) { list.columns = await readColumns(site, list.id); }
        for (var i = 0; i < specs.length; i++) {
            var columnSpec = specs[i];
            if (list.columns[columnSpec.name]) { row.columnsThere++; continue; }
            if (site.settings.dryRun) { row.columnsToAdd++; continue; }
            try {
                list.columns[columnSpec.name] = await create(list, columnSpec);
                row.columnsAdded++;
            } catch (e) {
                addProblem(report, listSpec, columnSpec.name, 'The script could not add this column. ' + e.message);
            }
        }
    }

    async function addPlainColumns(site, report, lists, listSpec) {
        var inView = columnsForView(listSpec, site.settings.columnsInDefaultView);
        await ensureColumns(site, report, lists, listSpec,
            function (columnSpec) { return !isLookup(columnSpec) && columnSpec.type !== 'Calculated'; },
            function (targetList, columnSpec) {
                return createColumnFromXml(site, targetList.id, columnSpec, buildColumnXml(columnSpec), inView[columnSpec.name]);
            });
    }

    // ### Step 3: lookup columns ###

    async function addLookupColumns(site, report, lists, listSpec) {
        var inView = columnsForView(listSpec, site.settings.columnsInDefaultView);
        await ensureColumns(site, report, lists, listSpec, isLookup, async function (targetList, columnSpec) {
            var pointsTo = onSite(lists, findListSpec(columnSpec.to));
            if (!pointsTo) { throw new Error('The list it points to, ' + columnSpec.to + ', is not on the site.'); }
            return createColumnFromXml(site, targetList.id, columnSpec, buildColumnXml(columnSpec, pointsTo.id), inView[columnSpec.name]);
        });
    }

    // ### Step 4: calculated columns ###

    async function createCalculatedColumn(site, list, columnSpec) {
        var listId = list.id;
        var created;
        try {
            // SharePoint takes the internal name from the first title a column gets, so the column is created
            // with its internal name as the title, and then renamed.
            var body = {
                __metadata: { type: 'SP.FieldCalculated' }, FieldTypeKind: CALCULATED_COLUMN_KIND, Title: columnSpec.name,
                Formula: formulaWithDisplayNames(list.columns, columnSpec.formula), OutputType: CALCULATED_RESULT_KINDS[columnSpec.result]
            };
            if (columnSpec.result === 'DateTime') { body.DateFormat = 0; }
            created = await request(site, 'POST', listPath(listId) + '/fields', body);
        } catch (firstError) {
            try {
                var secondWay = await createColumnFromXml(site, listId, columnSpec, buildCalculatedXml(columnSpec), false);
                secondWay.refusedFirstWay = firstError.message;
                return secondWay;
            } catch (secondError) {
                throw new Error(firstError.message + ' The script then tried a second way. ' + secondError.message);
            }
        }
        if (!created || created.InternalName !== columnSpec.name) {
            throw new Error('SharePoint named the column ' + (created && created.InternalName) + ' instead of ' + columnSpec.name +
                '. Delete that column in the list settings and run the script again.');
        }
        var changes = { __metadata: { type: 'SP.FieldCalculated' }, Title: columnSpec.display, Description: columnSpec.desc || '' };
        if (columnSpec.result === 'Currency') { changes.CurrencyLocaleId = 1033; }
        await request(site, 'MERGE', columnPath(listId, cleanGuid(created.Id)), changes);
        created.Title = columnSpec.display;
        return created;
    }

    async function addCalculatedColumns(site, report, lists, listSpec) {
        await ensureColumns(site, report, lists, listSpec,
            function (columnSpec) { return columnSpec.type === 'Calculated'; },
            async function (targetList, columnSpec) {
                var created = await createCalculatedColumn(site, targetList, columnSpec);
                if (created.refusedFirstWay) {
                    addNote(report, listSpec.name + '.' + columnSpec.name + ': SharePoint refused the first way of creating this calculated column, ' +
                        'so the script created it the second way. Open the column in the list settings and check its formula. ' + created.refusedFirstWay);
                }
                return created;
            });
    }

    // ### Step 5: the Title column ###

    // The Title column gets its display name after the calculated columns exist. A formula that uses the title
    // is then created while the column is still called "Title", which no other column is called.
    async function setUpTitleColumn(site, report, lists, listSpec) {
        // In a library the file name stands for the title, so its Title column is left as SharePoint made it.
        if (isLibrary(listSpec)) { return; }
        var list = onSite(lists, listSpec);
        if (!list) { return; }
        if (!list.columns) { list.columns = await readColumns(site, list.id); }
        var current = list.columns.Title;
        if (!current) { addProblem(report, listSpec, 'Title', 'The list has no Title column.'); return; }
        var title = listSpec.title || {};
        var wanted = {
            Title: title.display || 'Title',
            Required: title.required === true,
            Indexed: title.unique === true || title.indexed === true,
            EnforceUniqueValues: title.unique === true
        };
        if (title.desc) { wanted.Description = title.desc; }
        if (title.def) { wanted.DefaultValue = title.def; }
        var changes = {};
        Object.keys(wanted).forEach(function (key) { if (current[key] !== wanted[key]) { changes[key] = wanted[key]; } });
        // A default formula is set only when the column has none, because SharePoint can rewrite a formula it stores.
        if (title.defFormula && !current.DefaultFormula) { changes.DefaultFormula = title.defFormula; }
        if (Object.keys(changes).length === 0) { return; }
        if (site.settings.dryRun) {
            addNote(report, listSpec.name + ': the script would change the settings of the Title column.');
            return;
        }
        changes.__metadata = { type: 'SP.FieldText' };
        try {
            await request(site, 'MERGE', columnPath(list.id, cleanGuid(current.Id)), changes);
        } catch (e) {
            addProblem(report, listSpec, 'Title', 'The script could not set up the Title column. ' + e.message);
        }
    }

    // ### Step 6: check every column, and fix the settings that can be fixed ###

    async function checkColumns(site, report, lists, listSpec) {
        var row = listRow(report, listSpec);
        var list = onSite(lists, listSpec);
        if (!list) { return; }
        var columns = await readColumns(site, list.id);
        var specs = columnsOf(listSpec);
        for (var i = 0; i < specs.length; i++) {
            var columnSpec = specs[i];
            var current = columns[columnSpec.name];
            if (!current) {
                if (!site.settings.dryRun) { addProblem(report, listSpec, columnSpec.name, 'This column is still missing.'); }
                continue;
            }
            if (current.TypeAsString !== columnSpec.type) {
                addProblem(report, listSpec, columnSpec.name, 'This column is of type ' + current.TypeAsString + ' on the site, and the data model says ' +
                    columnSpec.type + '. SharePoint cannot change it. Delete the column in the list settings and run the script again.');
                continue;
            }
            if (isLookup(columnSpec)) {
                var pointsTo = onSite(lists, findListSpec(columnSpec.to));
                if (pointsTo && cleanGuid(current.LookupList) !== pointsTo.id) {
                    addProblem(report, listSpec, columnSpec.name, 'This lookup points to another list than ' + columnSpec.to +
                        '. Delete the column in the list settings and run the script again.');
                    continue;
                }
            }
            var changes = {};
            if (columnSpec.type !== 'Calculated' && current.Required !== (columnSpec.required === true)) { changes.Required = columnSpec.required === true; }
            // An index or a unique setting is only added, never removed. SharePoint adds indexes of its own,
            // and an administrator may have added one on purpose.
            if (isIndexed(columnSpec) && !current.Indexed) { changes.Indexed = true; }
            if (columnSpec.unique === true && !current.EnforceUniqueValues) { changes.EnforceUniqueValues = true; }
            if (current.Title !== columnSpec.display) { changes.Title = columnSpec.display; }
            var typeName = 'SP.Field';
            if ((columnSpec.type === 'Choice' || columnSpec.type === 'MultiChoice') && !sameList(current.Choices || [], columnSpec.choices)) {
                typeName = columnSpec.type === 'Choice' ? 'SP.FieldChoice' : 'SP.FieldMultiChoice';
                changes.Choices = { __metadata: { type: 'Collection(Edm.String)' }, results: columnSpec.choices };
            }
            if (columnSpec.validation && !current.ValidationFormula) {
                var onlyThisColumn = {};
                onlyThisColumn[columnSpec.name] = current;
                changes.ValidationFormula = formulaWithDisplayNames(onlyThisColumn, columnSpec.validation.formula);
                changes.ValidationMessage = columnSpec.validation.message;
            }
            var names = Object.keys(changes).filter(function (name) { return name !== 'ValidationMessage'; });
            if (names.length === 0) { continue; }
            var labels = { Choices: 'choices', Title: 'display name', Required: 'required', Indexed: 'indexed',
                EnforceUniqueValues: 'unique values', ValidationFormula: 'validation rule' };
            var what = names.map(function (name) { return labels[name] || name; }).join(', ');
            if (site.settings.dryRun) {
                addNote(report, listSpec.name + '.' + columnSpec.name + ': the script would correct these settings: ' + what + '.');
                continue;
            }
            // A unique column has to be indexed, so the two settings are sent together.
            if (changes.EnforceUniqueValues === true) { changes.Indexed = true; }
            changes.__metadata = { type: typeName };
            try {
                await request(site, 'MERGE', columnPath(list.id, cleanGuid(current.Id)), changes);
                row.fixed++;
                // A validation rule is always set in this step, so setting one on a new column is not worth a line.
                if (what !== labels.ValidationFormula) {
                    addNote(report, listSpec.name + '.' + columnSpec.name + ': corrected these settings: ' + what + '.');
                }
            } catch (e) {
                addProblem(report, listSpec, columnSpec.name, 'The script could not correct these settings: ' + what + '. ' + e.message);
            }
        }
    }

    // ### Step 7: list permissions ###

    async function setPermissions(site, report, lists) {
        var special = LISTS.filter(function (listSpec) { return listSpec.membersRole || listSpec.onlyOwnRows; });
        var members = null;
        var roleIds = {};
        for (var i = 0; i < special.length; i++) {
            var listSpec = special[i];
            var list = onSite(lists, listSpec);
            var plan = 'site members get ' + listSpec.membersRole + (listSpec.onlyOwnRows ? ', and each person can change only the rows they added' : '');
            if (!list) {
                addNote(report, listSpec.name + ': the script would set its permissions, so that ' + plan + '.');
                continue;
            }
            // The setting that lets each person change only their own rows is separate from who has access,
            // so a problem with one does not stop the other.
            if (listSpec.onlyOwnRows) {
                try {
                    var writeState = await request(site, 'GET', listPath(list.id) + '?$select=WriteSecurity');
                    if (writeState.WriteSecurity !== OWN_ROWS_ONLY) {
                        if (site.settings.dryRun) {
                            addNote(report, listSpec.name + ': the script would let each person change only the rows they added.');
                        } else {
                            await request(site, 'MERGE', listPath(list.id), { __metadata: { type: 'SP.List' }, WriteSecurity: OWN_ROWS_ONLY });
                        }
                    }
                } catch (e) {
                    addProblem(report, listSpec, '', 'The script could not set who can change which rows. ' + e.message +
                        ' In the list\'s advanced settings, choose "Create items and edit items that were created by the user".');
                }
            }
            try {
                var state = await request(site, 'GET', listPath(list.id) + '?$select=HasUniqueRoleAssignments');
                // A list that already has its own permissions is left as it is, so a second run does not undo
                // a change an administrator made by hand.
                if (state.HasUniqueRoleAssignments) { continue; }
                if (site.settings.dryRun) {
                    addNote(report, listSpec.name + ': the script would set its permissions, so that ' + plan + '.');
                    continue;
                }
                if (!members) { members = await request(site, 'GET', '/_api/web/AssociatedMemberGroup?$select=Id,Title'); }
                if (!members || !members.Id) {
                    addProblem(report, listSpec, '', 'This site has no members group, so the script did not set permissions. Set them by hand, so that ' + plan + '.');
                    continue;
                }
                if (!roleIds[listSpec.membersRole]) {
                    var role = await request(site, 'GET', '/_api/web/roledefinitions/getbytype(' + ROLE_KINDS[listSpec.membersRole] + ')?$select=Id');
                    roleIds[listSpec.membersRole] = role.Id;
                }
                await request(site, 'POST', listPath(list.id) + '/breakroleinheritance(copyRoleAssignments=true,clearSubscopes=true)');
                try {
                    await request(site, 'DELETE', listPath(list.id) + '/roleassignments/getbyprincipalid(' + members.Id + ')');
                } catch (e) {
                    // The members group had no permission of its own on the list, so there was nothing to remove.
                    if (e.status !== 404 && e.status !== 400) { throw e; }
                }
                await request(site, 'POST', listPath(list.id) + '/roleassignments/addroleassignment(principalid=' + members.Id +
                    ',roledefid=' + roleIds[listSpec.membersRole] + ')');
                addNote(report, listSpec.name + ': set its permissions, so that ' + plan + '.');
            } catch (e) {
                addProblem(report, listSpec, '', 'The script could not set the permissions. ' + e.message + ' Set them by hand, so that ' + plan + '.');
            }
        }
    }

    // ### Run ###

    function settingsFor(options) {
        var settings = {};
        Object.keys(SETTINGS).forEach(function (key) { settings[key] = SETTINGS[key]; });
        Object.keys(options || {}).forEach(function (key) {
            if (!(key in SETTINGS)) { throw new Error('"' + key + '" is not a setting. The settings are: ' + Object.keys(SETTINGS).join(', ') + '.'); }
            settings[key] = options[key];
        });
        return settings;
    }

    /**
     * Creates the TrackMaster lists, the document library, and their columns on the site, or reports what it would create.
     * Lists and columns that are already there are left alone, so the script can be run again after a problem.
     * Requires permission to manage lists. Setting list permissions requires a site owner.
     * @param {object} [options] Settings that differ from SETTINGS, such as { dryRun: false }.
     * @returns {Promise<object>} The report: one entry per list, the problems, and the notes.
     */
    async function run(options) {
        var settings = settingsFor(options);
        var mistakes = checkDefinitions();
        if (mistakes.length > 0) {
            throw new Error('The list definitions in this file have mistakes, so nothing was done. ' + mistakes.join(' '));
        }
        var site = await connect(settings);
        var report = newReport(site, settings);
        say((settings.dryRun ? 'Checking ' : 'Creating the lists on ') + site.url + ' ("' + site.title + '").');

        var lists = await readLists(site);
        var steps = [
            { label: 'Step 1 of 7: lists', work: ensureList },
            { label: 'Step 2 of 7: columns', work: addPlainColumns },
            { label: 'Step 3 of 7: lookup columns', work: addLookupColumns },
            { label: 'Step 4 of 7: calculated columns', work: addCalculatedColumns },
            { label: 'Step 5 of 7: title columns', work: setUpTitleColumn },
            { label: 'Step 6 of 7: checking every column', work: checkColumns }
        ];
        for (var s = 0; s < steps.length; s++) {
            say(steps[s].label + '.');
            for (var i = 0; i < LISTS.length; i++) {
                try {
                    await steps[s].work(site, report, lists, LISTS[i]);
                } catch (e) {
                    addProblem(report, LISTS[i], '', 'The script stopped working on this list during "' + steps[s].label + '". ' + e.message);
                }
            }
        }
        if (settings.setListPermissions) {
            say('Step 7 of 7: list permissions.');
            await setPermissions(site, report, lists);
        }

        report.finishedAt = new Date().toISOString();
        api.lastReport = report;
        printReport(report);
        return report;
    }

    /**
     * Saves a file named lists.json with the ID, address, and item type of every TrackMaster list and library on the site.
     * The migration reads this file. Nothing on the site changes.
     * @param {object} [options] Settings that differ from SETTINGS, such as { siteUrl: '...' }.
     * @returns {Promise<object>} The content of the file.
     */
    async function downloadListIds(options) {
        var site = await connect(settingsFor(options));
        var lists = await readLists(site);
        var content = { siteUrl: site.url, savedAt: new Date().toISOString(), lists: [] };
        var missing = [];
        LISTS.forEach(function (listSpec) {
            var list = onSite(lists, listSpec);
            if (!list) { missing.push(listSpec.name); return; }
            content.lists.push({ name: listSpec.name, displayName: list.title, kind: kindOf(listSpec), address: list.address, id: list.id,
                entityTypeName: list.entityTypeName, itemType: list.itemType });
        });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
        link.download = 'lists.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        say('Saved lists.json with ' + countOf(content.lists.length, 'list', 'lists') + '.');
        if (missing.length > 0) {
            console.warn(LOG_PREFIX + countOf(missing.length, 'list is', 'lists are') + ' not on the site yet, so the file leaves ' +
                (missing.length === 1 ? 'it' : 'them') + ' out: ' + missing.join(', ') + '. Run TrackMasterLists.run({ dryRun: false }) first.');
        }
        return content;
    }

    /**
     * Moves the TrackMaster lists that have no rows, and the library when it has no files or folders, to the site's
     * recycle bin, to start over on a test site. A list that has rows is never touched. Requires permission to manage lists.
     * @param {object} [options] Settings that differ from SETTINGS. With dryRun true, it only says what it would move.
     * @returns {Promise<object>} The names of the lists it moved, would move, and left alone.
     */
    async function removeEmptyLists(options) {
        var settings = settingsFor(options);
        var site = await connect(settings);
        var lists = await readLists(site);
        var result = { moved: [], wouldMove: [], hasRows: [], failed: [] };
        // Lists are removed in reverse order, so a list goes before the lists its lookups point to.
        for (var i = LISTS.length - 1; i >= 0; i--) {
            var name = LISTS[i].name;
            var list = onSite(lists, LISTS[i]);
            if (!list) { continue; }
            if (list.itemCount > 0) { result.hasRows.push(name); continue; }
            if (settings.dryRun) { result.wouldMove.push(name); continue; }
            try {
                await request(site, 'POST', listPath(list.id) + '/recycle()');
                result.moved.push(name);
            } catch (e) {
                result.failed.push(name);
                console.warn(LOG_PREFIX + name + ': the script could not move this list to the recycle bin. ' + e.message);
            }
        }
        if (settings.dryRun) {
            say('This was a check, so nothing changed. The script would move ' + countOf(result.wouldMove.length, 'empty list', 'empty lists') +
                ' to the recycle bin of ' + site.url + '. To move them, type: TrackMasterLists.removeEmptyLists({ dryRun: false })');
        } else {
            say('Moved ' + countOf(result.moved.length, 'empty list', 'empty lists') + ' to the recycle bin of ' + site.url +
                '. Before you create the lists again, delete these lists from the site\'s recycle bin and from the second-stage recycle bin, so the new lists get the same addresses. Leave everything else in both recycle bins.');
        }
        if (result.hasRows.length > 0) {
            say('Left ' + countOf(result.hasRows.length, 'list', 'lists') + ' alone because ' + (result.hasRows.length === 1 ? 'it has' : 'they have') +
                ' rows: ' + result.hasRows.join(', ') + '.');
        }
        return result;
    }

    // ### Start ###

    var api = {
        run: run,
        downloadListIds: downloadListIds,
        removeEmptyLists: removeEmptyLists,
        checkDefinitions: checkDefinitions,
        buildColumnXml: buildColumnXml,
        buildCalculatedXml: buildCalculatedXml,
        settings: SETTINGS,
        lists: LISTS,
        lastReport: null
    };
    window.TrackMasterLists = api;

    // Pasting the file runs the check, which changes nothing.
    api.ready = run().catch(function (error) {
        console.error(LOG_PREFIX + error.message);
        return null;
    });
})();
