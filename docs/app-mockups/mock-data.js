// This file is part of TrackMaster
// docs/app-mockups/mock-data.js
// Author(s): Gabriel Mongefranco.
// Created: 2026-12-08
// Last Modified: 2026-12-09
// Summary: Made-up people, schools, and activity that the three TrackMaster app mockups share.
// Notes: See README file for documentation and full license information.
//
// Copyright © 2026 The Regents of the University of Michigan
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License along
// with this program. If not, see <https://www.gnu.org/licenses/>.

// Every person, school, organization, address, and number in this file is made up.
// The mockups read this file so that all three directions show the same content.
// Dates are text in the form YYYY-MM-DD. Money is in US dollars.

(function () {
    'use strict';

    var data = {};

    // The mockups treat this as today's date, so due dates and "overdue" labels stay the same.
    data.today = '2026-12-08';

    // The person who is signed in. She is on two teams.
    data.signedInPersonId = 1;

    // --- Teams ---
    data.teams = [
        { id: 1, name: 'Mobile Technologies', leaderId: 1, memberIds: [1, 20] },
        { id: 2, name: 'Data and Design', leaderId: 9, memberIds: [9, 7] },
        { id: 3, name: 'Community Outreach and Education', leaderId: 10, memberIds: [10, 1] },
        { id: 4, name: 'Membership', leaderId: 11, memberIds: [11] },
        { id: 5, name: 'Communications', leaderId: 11, memberIds: [] }
    ];

    // --- Organizations. parentId builds the hierarchy: school, district, intermediate school district. ---
    data.organizations = [
        { id: 1, name: 'University of Michigan', type: 'University', parentId: null, city: 'Ann Arbor' },
        { id: 2, name: 'Michigan Medicine', type: 'Health system', parentId: 1, city: 'Ann Arbor' },
        { id: 3, name: 'Kettle Lake Intermediate School District', type: 'Intermediate school district', parentId: null, city: 'Larkmoor' },
        { id: 4, name: 'Larkmoor Community Schools', type: 'School district', parentId: 3, city: 'Larkmoor' },
        { id: 5, name: 'Larkmoor High School', type: 'School', level: 'High', parentId: 4, city: 'Larkmoor', county: 'Kettle', students: 1180 },
        { id: 6, name: 'Elmhaven Area Schools', type: 'School district', parentId: 3, city: 'Elmhaven' },
        { id: 7, name: 'Elmhaven Middle School', type: 'School', level: 'Middle', parentId: 6, city: 'Elmhaven', county: 'Kettle', students: 640 },
        { id: 8, name: 'Northfen Public Schools', type: 'School district', parentId: 3, city: 'Northfen' },
        { id: 9, name: 'Northfen High School', type: 'School', level: 'High', parentId: 8, city: 'Northfen', county: 'Kettle', students: 905 },
        { id: 10, name: 'Willowmere High School', type: 'School', level: 'High', parentId: 8, city: 'Willowmere', county: 'Kettle', students: 720 },
        { id: 11, name: 'Stonebridge Community Foundation', type: 'Foundation', parentId: null, city: 'Larkmoor' },
        { id: 12, name: 'Wavelength Devices', type: 'Vendor', parentId: null, city: 'Chicago' },
        { id: 13, name: 'Riverbend Wellness Collective', type: 'Community partner', parentId: null, city: 'Elmhaven' }
    ];

    // --- People. uniqname is the short sign-in name. Outside people use their email address instead. ---
    data.people = [
        { id: 1, name: 'Dana Whitfield', uniqname: 'dwhitfie', email: 'dwhitfie@example.edu', contactType: 'Center staff', jobTitle: 'Research Technology Lead', department: 'Depression Center', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '734-555-0101', tags: [] },
        { id: 2, name: 'Priya Raman', uniqname: 'praman', email: 'praman@example.edu', contactType: 'Faculty', jobTitle: 'Associate Professor of Psychiatry', department: 'Psychiatry', orgId: 2, umSchool: 'Medical School', isMember: true, memberSince: '2019-09-03', hasTeamsAccount: true, phone: '734-555-0102', tags: ['Wearables', 'Sleep', 'Adolescents'], researchAreas: ['Mood disorders', 'Sleep and circadian rhythms'], assistantId: 20, lastActivity: '2026-12-02' },
        { id: 3, name: 'Marcus Oyelaran', uniqname: 'moyelara', email: 'moyelara@example.edu', contactType: 'Faculty', jobTitle: 'Assistant Professor of Epidemiology', department: 'Epidemiology', orgId: 1, umSchool: 'School of Public Health', isMember: true, memberSince: '2022-01-18', hasTeamsAccount: false, phone: '734-555-0103', tags: ['Survey research'], researchAreas: ['Population health'], lastActivity: '2026-11-19' },
        { id: 4, name: 'Elena Vasquez-Holt', uniqname: 'evasquez', email: 'evasquez@example.edu', contactType: 'Faculty', jobTitle: 'Professor of Psychology', department: 'Psychology', orgId: 1, umSchool: 'College of Literature, Science, and the Arts', isMember: true, memberSince: '2015-05-11', hasTeamsAccount: false, phone: '734-555-0104', tags: ['Mindfulness', 'College students'], researchAreas: ['Anxiety', 'Prevention'], lastActivity: '2026-10-14' },
        { id: 5, name: 'Tobias Lindgren', uniqname: 'tlindgre', email: 'tlindgre@example.edu', contactType: 'Postdoctoral fellow', jobTitle: 'Postdoctoral Research Fellow', department: 'Psychiatry', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '', tags: ['Wearables'], lastActivity: '2026-12-02' },
        { id: 6, name: 'Hannah Kessler', uniqname: 'hkessler', email: 'hkessler@example.edu', contactType: 'Graduate student', jobTitle: 'Doctoral Student', department: 'School of Information', orgId: 1, umSchool: 'School of Information', isMember: false, hasTeamsAccount: false, phone: '', tags: ['Mobile apps'], lastActivity: '2026-11-05' },
        { id: 7, name: 'Samuel Adeyemi', uniqname: 'sadeyemi', email: 'sadeyemi@example.edu', contactType: 'Center staff', jobTitle: 'Data Analyst', department: 'Depression Center', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '734-555-0107', tags: [] },
        { id: 8, name: 'Grace Nakamura', uniqname: 'gnakamur', email: 'gnakamur@example.edu', contactType: 'Faculty', jobTitle: 'Clinical Assistant Professor', department: 'Health Behavior and Biological Sciences', orgId: 1, umSchool: 'School of Nursing', isMember: true, memberSince: '2023-03-27', hasTeamsAccount: false, phone: '734-555-0108', tags: ['Postpartum'], researchAreas: ['Perinatal mental health'], lastActivity: '2026-11-21' },
        { id: 9, name: 'Owen Castellanos', uniqname: 'ocastell', email: 'ocastell@example.edu', contactType: 'Center staff', jobTitle: 'Data and Design Core Manager', department: 'Depression Center', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '734-555-0109', tags: [] },
        { id: 10, name: 'Mei-Ling Zhou', uniqname: 'mlzhou', email: 'mlzhou@example.edu', contactType: 'Center staff', jobTitle: 'Peer-to-Peer Program Manager', department: 'Depression Center', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '734-555-0110', tags: [] },
        { id: 11, name: 'Rafael Dominguez', uniqname: 'rdomingu', email: 'rdomingu@example.edu', contactType: 'Center staff', jobTitle: 'Membership Manager', department: 'Depression Center', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '734-555-0111', tags: [] },
        { id: 12, name: 'Beatrice Okonkwo', uniqname: 'bokonkwo@larkmoor.example.org', email: 'bokonkwo@larkmoor.example.org', contactType: 'School contact', jobTitle: 'Principal', department: '', orgId: 5, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0112', tags: ['P2P'], lastActivity: '2026-11-12' },
        { id: 13, name: 'Jonah Feldspar', uniqname: 'jfeldspar@larkmoor.example.org', email: 'jfeldspar@larkmoor.example.org', contactType: 'School contact', jobTitle: 'School Counselor', department: 'Student Services', orgId: 5, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0113', tags: ['P2P', 'Mentor'], lastActivity: '2026-11-12' },
        { id: 14, name: 'Teresa Blackwood', uniqname: 'tblackwood@elmhaven.example.org', email: 'tblackwood@elmhaven.example.org', contactType: 'School contact', jobTitle: 'School Counselor', department: 'Student Services', orgId: 7, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0114', tags: ['P2P', 'Mentor'], lastActivity: '2026-10-28' },
        { id: 15, name: 'Nikhil Bhandari', uniqname: 'nbhandari@northfen.example.org', email: 'nbhandari@northfen.example.org', contactType: 'School contact', jobTitle: 'Principal', department: '', orgId: 9, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0115', tags: ['P2P'], lastActivity: '2026-09-30' },
        { id: 16, name: 'Lucille Marchetti', uniqname: 'lmarchetti@stonebridge.example.org', email: 'lmarchetti@stonebridge.example.org', contactType: 'Community partner', jobTitle: 'Program Officer', department: 'Youth Programs', orgId: 11, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0116', tags: ['Sponsor'], lastActivity: '2026-09-05' },
        { id: 17, name: 'Derek Solheim', uniqname: 'dsolheim@wavelength.example.com', email: 'dsolheim@wavelength.example.com', contactType: 'Vendor', jobTitle: 'Account Manager', department: 'Research Sales', orgId: 12, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '312-555-0117', tags: ['Wearables'], lastActivity: '2026-10-14' },
        { id: 18, name: 'Amara Jefferies', uniqname: 'ajeffer', email: 'ajeffer@example.edu', contactType: 'Undergraduate student', jobTitle: 'Research Assistant', department: 'Psychology', orgId: 1, umSchool: 'College of Literature, Science, and the Arts', isMember: false, hasTeamsAccount: false, phone: '', tags: [], lastActivity: '2026-10-14' },
        { id: 19, name: 'Victor Petrov', uniqname: 'vpetrov', email: 'vpetrov@example.edu', contactType: 'Faculty', jobTitle: 'Professor of Biomedical Engineering', department: 'Biomedical Engineering', orgId: 1, umSchool: 'College of Engineering', isMember: true, memberSince: '2021-08-30', hasTeamsAccount: false, phone: '734-555-0119', tags: ['Sensors', 'Machine learning'], researchAreas: ['Digital biomarkers'], lastActivity: '2026-06-02' },
        { id: 20, name: 'Isabel Fontaine', uniqname: 'ifontain', email: 'ifontain@example.edu', contactType: 'Center staff', jobTitle: 'Research Coordinator', department: 'Depression Center', orgId: 2, umSchool: 'Medical School', isMember: false, hasTeamsAccount: true, phone: '734-555-0120', tags: [] },
        { id: 21, name: 'Calvin Brooks', uniqname: 'cbrooks', email: 'cbrooks@example.edu', contactType: 'Faculty', jobTitle: 'Associate Professor of Social Work', department: 'Social Work', orgId: 1, umSchool: 'School of Social Work', isMember: true, memberSince: '2018-02-12', hasTeamsAccount: false, phone: '734-555-0121', tags: ['Community programs'], researchAreas: ['Suicide prevention'], lastActivity: '2026-11-05' },
        { id: 22, name: 'Morgan Hale', uniqname: 'mhale@riverbend.example.org', email: 'mhale@riverbend.example.org', contactType: 'Community partner', jobTitle: 'Executive Director', department: '', orgId: 13, umSchool: '', isMember: false, doNotContact: true, hasTeamsAccount: false, phone: '517-555-0122', tags: [], lastActivity: '2025-04-17' },
        { id: 23, name: 'Sofia Arellano', uniqname: 'sarellano@northfen.example.org', email: 'sarellano@northfen.example.org', contactType: 'School contact', jobTitle: 'School Counselor', department: 'Student Services', orgId: 10, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0123', tags: ['P2P'], lastActivity: '2026-12-01' },
        { id: 24, name: 'Peter Vandermolen', uniqname: 'pvandermolen@larkmoor.example.org', email: 'pvandermolen@larkmoor.example.org', contactType: 'School contact', jobTitle: 'Superintendent', department: '', orgId: 4, umSchool: '', isMember: false, hasTeamsAccount: false, phone: '517-555-0124', tags: [], lastActivity: '2025-09-12' }
    ];

    // --- People at an organization, by role. An empty endDate means the person has the role now. ---
    data.organizationContacts = [
        { orgId: 5, personId: 12, role: 'Principal', startDate: '2024-08-01', endDate: '' },
        { orgId: 5, personId: 13, role: 'Counselor', startDate: '2022-08-15', endDate: '' },
        { orgId: 4, personId: 24, role: 'Executive contact', startDate: '2021-07-01', endDate: '' },
        { orgId: 7, personId: 14, role: 'Counselor', startDate: '2023-08-20', endDate: '' },
        { orgId: 9, personId: 15, role: 'Principal', startDate: '2020-08-01', endDate: '' },
        { orgId: 10, personId: 23, role: 'Counselor', startDate: '2025-08-18', endDate: '' },
        { orgId: 11, personId: 16, role: 'Sponsor contact', startDate: '2023-01-10', endDate: '' },
        { orgId: 12, personId: 17, role: 'Sales contact', startDate: '2024-03-01', endDate: '' }
    ];

    // --- Programs and their cycles. For Peer-to-Peer, a cycle is a school year. ---
    data.programs = [
        { id: 1, name: 'Peer-to-Peer Depression Awareness Program', shortName: 'P2P', type: 'Peer to Peer', tracks: 'Organizations', teamId: 3, hasCycles: true, cycleWord: 'school year', description: 'Students and mentors at middle and high schools run a depression awareness campaign during the school year.' },
        { id: 2, name: 'Impact Grants', shortName: 'Impact Grants', type: 'Grant', tracks: 'People', teamId: 4, hasCycles: true, cycleWord: 'cycle', description: 'One-year awards for center members who start a new study on depression or a related condition.' },
        { id: 3, name: 'Research Incubator', shortName: 'Research Incubator', type: 'Research incubator', tracks: 'People', teamId: 4, hasCycles: true, cycleWord: 'cycle', description: 'A small group of researchers meets for a year to shape an early idea into a funded study.' },
        { id: 4, name: 'Research Support', shortName: 'Research Support', type: 'Ongoing program', tracks: 'People', teamId: 2, hasCycles: false, cycleWord: '', description: 'Help with study design, data, and statistics for center members. It has no cycles.' },
        { id: 5, name: 'Automation Projects', shortName: 'Automation', type: 'Project', tracks: 'People', teamId: 1, hasCycles: false, cycleWord: '', description: 'Projects that automate a research task, such as moving data from a phone app to a study database. It has no cycles.' },
        { id: 6, name: 'Michigan Depression Education Network', shortName: 'MDEN', type: 'Presentation series', tracks: 'People', teamId: 5, hasCycles: false, cycleWord: '', description: 'Online seminars about depression research for a statewide audience. It has no cycles.' }
    ];

    data.cycles = [
        { id: 1, programId: 1, name: 'P2P 2025-2026', label: '2025-2026', status: 'Ended', openingDate: '2025-08-18', closingDate: '2026-06-12' },
        { id: 2, programId: 1, name: 'P2P 2026-2027', label: '2026-2027', status: 'In progress', openingDate: '2026-08-17', closingDate: '2027-06-11' },
        { id: 3, programId: 2, name: 'Impact Grants 2026', label: '2026', status: 'Ended', openingDate: '2025-10-20', closingDate: '2026-01-15', decisionDate: '2026-03-10' },
        { id: 4, programId: 2, name: 'Impact Grants 2027', label: '2027', status: 'Applications open', openingDate: '2026-10-27', closingDate: '2026-12-15', decisionDate: '2027-03-09' },
        { id: 5, programId: 3, name: 'Research Incubator 2025', label: '2025', status: 'Ended', openingDate: '2024-12-02', closingDate: '2025-02-07', decisionDate: '2025-03-14' },
        { id: 6, programId: 3, name: 'Research Incubator 2027', label: '2027', status: 'Planned', openingDate: '2027-01-11', closingDate: '2027-02-26', decisionDate: '2027-04-02' }
    ];

    // --- The Peer-to-Peer checklist. numberLabel says which number the step asks for. ---
    data.p2pSteps = [
        { id: 0, name: 'Inquired', numberLabel: '', hasExpense: false },
        { id: 1, name: 'School participates', numberLabel: 'Students at the school', hasExpense: false },
        { id: 2, name: 'Mentor training attendance', numberLabel: 'Mentors', hasExpense: false },
        { id: 3, name: 'Education conference attendance', numberLabel: 'P2P students', hasExpense: false },
        { id: 4, name: 'Pre-test with P2P members', numberLabel: 'Surveys taken', hasExpense: false },
        { id: 5, name: 'Pre-test with the general school population', numberLabel: 'Surveys taken', hasExpense: false },
        { id: 6, name: 'Proposal received', numberLabel: '', hasExpense: false },
        { id: 7, name: 'Proposal reviewed', numberLabel: '', hasExpense: false },
        { id: 8, name: 'Proposal feedback provided', numberLabel: '', hasExpense: false },
        { id: 9, name: 'Education activity', numberLabel: 'Participants', hasExpense: true },
        { id: 10, name: 'Recognition activity', numberLabel: 'Participants', hasExpense: true },
        { id: 11, name: 'Promotion activity', numberLabel: 'Participants', hasExpense: true },
        { id: 12, name: 'Post-test with P2P members', numberLabel: 'Surveys taken', hasExpense: false },
        { id: 13, name: 'Post-test with the general school population', numberLabel: 'Surveys taken', hasExpense: false },
        { id: 14, name: 'Mentor end-of-year feedback', numberLabel: '', hasExpense: false },
        { id: 15, name: 'Closeout', numberLabel: '', hasExpense: false }
    ];

    // --- The steps of the other programs. Their ids start at 100 so they never match a Peer-to-Peer step. ---
    data.programSteps = [
        { id: 100, programId: 2, name: 'Letter of intent received', numberLabel: '', hasExpense: false },
        { id: 101, programId: 2, name: 'Full proposal received', numberLabel: '', hasExpense: false },
        { id: 102, programId: 2, name: 'Review completed', numberLabel: 'Reviewers', hasExpense: false },
        { id: 103, programId: 2, name: 'Decision sent', numberLabel: '', hasExpense: false },
        { id: 104, programId: 2, name: 'Award set up', numberLabel: '', hasExpense: false },
        { id: 105, programId: 2, name: 'Progress report received', numberLabel: '', hasExpense: false },
        { id: 106, programId: 2, name: 'Final report received', numberLabel: '', hasExpense: false },
        { id: 110, programId: 3, name: 'Application received', numberLabel: '', hasExpense: false },
        { id: 111, programId: 3, name: 'Interview held', numberLabel: '', hasExpense: false },
        { id: 112, programId: 3, name: 'Decision sent', numberLabel: '', hasExpense: false },
        { id: 113, programId: 3, name: 'Final presentation given', numberLabel: 'People who attended', hasExpense: false },
        { id: 120, programId: 5, name: 'Request received', numberLabel: '', hasExpense: false },
        { id: 121, programId: 5, name: 'Plan agreed with the researcher', numberLabel: '', hasExpense: false },
        { id: 122, programId: 5, name: 'Built and tested', numberLabel: '', hasExpense: false },
        { id: 123, programId: 5, name: 'Handed over to the study team', numberLabel: '', hasExpense: false }
    ];

    // --- Applications: one row each time a person or a school takes part in a program. ---
    // For Peer-to-Peer the applicant is a school (orgId). For every other program it is a person (personId).
    // steps lists the checklist steps that are done, with the date, the number, and the amount spent.
    data.applications = [
        { id: 1, programId: 1, cycleId: 2, orgId: 5, sponsorOrgId: 11, status: 'Accepted', date: '2026-08-20', assigneeId: 10, followUpDate: '2026-12-11',
            contacts: [{ personId: 12, role: 'Principal' }, { personId: 13, role: 'Mentor' }, { personId: 16, role: 'Sponsor contact' }],
            steps: [
                { stepId: 0, done: '2026-08-20' },
                { stepId: 1, done: '2026-09-02', number: 1180 },
                { stepId: 2, done: '2026-09-18', number: 4 },
                { stepId: 3, done: '2026-10-09', number: 22 },
                { stepId: 4, done: '2026-10-23', number: 21 },
                { stepId: 5, done: '2026-11-12', number: 412 },
                { stepId: 6, due: '2026-12-11' }
            ] },
        { id: 2, programId: 1, cycleId: 2, orgId: 7, status: 'Accepted', date: '2026-09-01', assigneeId: 10, followUpDate: '2026-12-12',
            contacts: [{ personId: 14, role: 'Mentor' }],
            steps: [
                { stepId: 0, done: '2026-09-01' },
                { stepId: 1, done: '2026-09-10', number: 640 },
                { stepId: 2, done: '2026-09-18' }
            ] },
        { id: 3, programId: 1, cycleId: 2, orgId: 9, status: 'Applied', date: '2026-09-22', assigneeId: 10,
            contacts: [{ personId: 15, role: 'Principal' }],
            steps: [
                { stepId: 0, done: '2026-09-22' },
                { stepId: 1, done: '2026-09-30', number: 905 }
            ] },
        { id: 4, programId: 1, cycleId: 2, orgId: 10, status: 'Inquiry', date: '2026-12-01', assigneeId: 10,
            contacts: [{ personId: 23, role: 'Counselor' }],
            steps: [{ stepId: 0, done: '2026-12-01' }] },
        { id: 5, programId: 1, cycleId: 1, orgId: 5, sponsorOrgId: 11, status: 'Completed', date: '2025-08-25', closedDate: '2026-06-05', assigneeId: 10,
            contacts: [{ personId: 12, role: 'Principal' }, { personId: 13, role: 'Mentor' }],
            steps: [
                { stepId: 0, done: '2025-08-25' }, { stepId: 1, done: '2025-09-03', number: 1164 }, { stepId: 2, done: '2025-09-19', number: 3 },
                { stepId: 3, done: '2025-10-10', number: 18 }, { stepId: 4, done: '2025-10-24', number: 18 }, { stepId: 5, done: '2025-11-07', number: 390 },
                { stepId: 6, done: '2025-11-14' }, { stepId: 7, done: '2025-11-21' }, { stepId: 8, done: '2025-12-02' },
                { stepId: 9, done: '2025-11-12', number: 240, amount: 350 }, { stepId: 10, done: '2026-02-03', number: 60, amount: 500 },
                { stepId: 11, done: '2026-04-20', number: 800, amount: 400 }, { stepId: 12, done: '2026-05-08', number: 17 },
                { stepId: 13, done: '2026-05-15', number: 371 }, { stepId: 14, done: '2026-05-29' }, { stepId: 15, done: '2026-06-05' }
            ] },
        { id: 6, programId: 1, cycleId: 1, orgId: 9, status: 'Completed', date: '2025-09-02', closedDate: '2026-06-10', assigneeId: 10,
            contacts: [{ personId: 15, role: 'Principal' }], steps: [] },
        { id: 7, programId: 1, cycleId: 1, orgId: 7, status: 'Withdrawn', date: '2025-09-15', closedDate: '2025-11-03', assigneeId: 10,
            contacts: [{ personId: 14, role: 'Counselor' }], steps: [{ stepId: 0, done: '2025-09-15' }] },
        { id: 8, programId: 2, cycleId: 3, personId: 2, status: 'Accepted', date: '2026-01-12', assigneeId: 11, title: 'Wearable sleep tracking in teens with depression', requested: 25000, followUpDate: '2026-12-18',
            steps: [{ stepId: 100, done: '2025-12-05' }, { stepId: 101, done: '2026-01-12' }, { stepId: 102, done: '2026-02-20', number: 3 }, { stepId: 103, done: '2026-03-10' }, { stepId: 104, done: '2026-03-20' }, { stepId: 105, due: '2026-12-18' }] },
        { id: 9, programId: 2, cycleId: 4, personId: 3, status: 'Applied', date: '2026-11-19', assigneeId: 11, title: 'Text message check-ins after a clinic visit', requested: 30000,
            steps: [{ stepId: 100, done: '2026-11-02' }, { stepId: 101, done: '2026-11-19' }, { stepId: 102, due: '2027-01-15' }] },
        { id: 10, programId: 2, cycleId: 4, personId: 8, status: 'Inquiry', date: '2026-11-21', assigneeId: 11, title: 'Postpartum mood screening by phone', requested: 18000, followUpDate: '2026-12-10',
            steps: [{ stepId: 100, done: '2026-11-21' }, { stepId: 101, due: '2026-12-15' }] },
        { id: 11, programId: 2, cycleId: 3, personId: 19, status: 'Declined', date: '2026-01-09', closedDate: '2026-03-15', assigneeId: 11, title: 'Low-cost motion sensors for activity tracking', requested: 22000,
            steps: [{ stepId: 100, done: '2025-12-01' }, { stepId: 101, done: '2026-01-09' }, { stepId: 102, done: '2026-02-20', number: 3 }, { stepId: 103, done: '2026-03-15' }] },
        { id: 12, programId: 3, cycleId: 5, personId: 4, status: 'Completed', date: '2025-02-03', closedDate: '2025-12-12', assigneeId: 11, title: 'Mindfulness course for first-year students', requested: 15000,
            steps: [{ stepId: 110, done: '2025-02-03' }, { stepId: 111, done: '2025-02-21' }, { stepId: 112, done: '2025-03-14' }, { stepId: 113, done: '2025-12-12', number: 34 }] },
        { id: 13, programId: 5, cycleId: null, personId: 2, status: 'Accepted', date: '2026-09-14', assigneeId: 1, projectName: 'Sleep diary data pipeline', title: 'Sleep diary data pipeline', followUpDate: '2027-01-29',
            steps: [{ stepId: 120, done: '2026-09-14' }, { stepId: 121, done: '2026-10-21' }, { stepId: 122, due: '2027-01-29' }] }
    ];

    // --- Money given to a school (Budget) and money the school spent (Expense). ---
    data.budgetEntries = [
        { applicationId: 5, date: '2025-09-05', item: 'Budget allocation', type: 'Budget', amount: 1000, category: 'General' },
        { applicationId: 5, date: '2025-11-12', item: 'Education activity', type: 'Expense', amount: 350, category: 'Education Activities' },
        { applicationId: 5, date: '2026-02-03', item: 'Recognition activity', type: 'Expense', amount: 500, category: 'Recognition Activities' },
        { applicationId: 5, date: '2026-03-01', item: 'Extra allocation', type: 'Budget', amount: 300, category: 'General' },
        { applicationId: 5, date: '2026-04-20', item: 'Promotion activity', type: 'Expense', amount: 400, category: 'Promotion Activities' },
        { applicationId: 1, date: '2026-09-04', item: 'Budget allocation', type: 'Budget', amount: 1200, category: 'General' },
        { applicationId: 2, date: '2026-09-12', item: 'Budget allocation', type: 'Budget', amount: 1000, category: 'General' },
        { applicationId: 8, date: '2026-03-20', item: 'Award', type: 'Budget', amount: 25000, category: 'General' },
        { applicationId: 8, date: '2026-07-08', item: 'Wearable devices', type: 'Expense', amount: 9800, category: 'General' },
        { applicationId: 12, date: '2025-03-28', item: 'Award', type: 'Budget', amount: 15000, category: 'General' },
        { applicationId: 12, date: '2025-09-15', item: 'Course materials and instructor time', type: 'Expense', amount: 14200, category: 'General' }
    ];

    // --- Consultations: one meeting on one date. ---
    data.consultationTypes = [
        { id: 1, name: 'Wearable device selection', teamId: 1 },
        { id: 2, name: 'Mobile app study setup', teamId: 1 },
        { id: 3, name: 'Data management plan', teamId: 2 },
        { id: 4, name: 'Survey design', teamId: 2 },
        { id: 5, name: 'Statistics consultation', teamId: 2 }
    ];

    data.consultations = [
        { id: 1, date: '2026-12-02', typeId: 1, piId: 2, attendeeIds: [2, 5], assigneeId: 1, status: 'Open', followUpDate: '2026-12-09', applicationId: 8, summary: 'Compared three wrist devices for a 12-week sleep study with teens.' },
        { id: 2, date: '2026-10-21', typeId: 2, piId: 2, attendeeIds: [2, 5, 20], assigneeId: 1, status: 'Completed', applicationId: 13, summary: 'Planned how sleep diary entries move from the phone app to the study database.' },
        { id: 3, date: '2026-09-14', typeId: 2, piId: 2, attendeeIds: [2], assigneeId: 1, status: 'Completed', applicationId: 13, summary: 'First meeting about automating the sleep diary export.' },
        { id: 4, date: '2026-03-05', typeId: 3, piId: 2, attendeeIds: [2, 20], assigneeId: 9, status: 'Completed', summary: 'Storage and sharing plan for device data.' },
        { id: 5, date: '2026-11-19', typeId: 3, piId: 3, attendeeIds: [3], assigneeId: 9, status: 'Open', followUpDate: '2026-12-03', applicationId: 9, summary: 'Data plan for a text message study. Waiting on the consent wording.' },
        { id: 6, date: '2026-11-21', typeId: 4, piId: 8, attendeeIds: [8], assigneeId: 7, status: 'Open', followUpDate: '2026-12-18', summary: 'Reviewed a phone screening survey for new parents.' },
        { id: 7, date: '2026-11-05', typeId: 2, piId: 21, attendeeIds: [21, 6], assigneeId: 1, status: 'Completed', summary: 'Options for a community program check-in app.' },
        { id: 8, date: '2026-08-11', typeId: 5, piId: 4, attendeeIds: [4, 18], assigneeId: 7, status: 'Completed', summary: 'Sample size for a follow-up mindfulness study.' },
        { id: 9, date: '2026-05-19', typeId: 1, piId: 19, attendeeIds: [19], assigneeId: 1, status: 'Completed', summary: 'Sensor options after the grant decision.' },
        { id: 10, date: '2025-11-13', typeId: 1, piId: 2, attendeeIds: [2], assigneeId: 1, status: 'Completed', summary: 'First talk about using wearables with teens.' },
        { id: 11, date: '2025-06-24', typeId: 4, piId: 4, attendeeIds: [4], assigneeId: 9, status: 'Completed', summary: 'Survey for first-year students.' },
        { id: 12, date: '2024-10-02', typeId: 5, piId: 3, attendeeIds: [3], assigneeId: 7, status: 'Completed', summary: 'Analysis plan for clinic visit data.' }
    ];

    // --- Events the center hosted, and who registered, attended, or spoke. ---
    data.events = [
        { id: 1, title: 'Mobile Technology in Mental Health Research Showcase', date: '2026-10-14', programId: null, teamId: 1, time: '1:00 PM to 4:30 PM', location: 'Rachel Upjohn Building', registrants: 96, attendees: 71, description: 'Posters and short talks from research teams that use phones and wearable devices in their studies.' },
        { id: 2, title: 'MDEN seminar: Sleep and mood in teens', date: '2026-11-05', programId: 6, teamId: 5, time: '12:00 PM to 1:00 PM', location: 'Online (Zoom)', registrants: 148, attendees: 103, description: 'A one-hour online seminar with questions at the end.' },
        { id: 3, title: 'P2P mentor training day', date: '2026-09-18', programId: 1, teamId: 3, time: '9:00 AM to 3:00 PM', location: 'Michigan League', registrants: 41, attendees: 38, description: 'Training for the adults who guide each school team.' },
        { id: 4, title: 'Member town hall', date: '2026-06-02', programId: null, teamId: 4, time: '4:00 PM to 5:30 PM', location: 'Rachel Upjohn Building', registrants: 64, attendees: 52, description: 'Yearly meeting for center members.' },
        { id: 5, title: 'Impact Grants information session', date: '2026-11-10', programId: 2, teamId: 4, time: '12:00 PM to 12:45 PM', location: 'Online (Zoom)', registrants: 37, attendees: 29, description: 'How to apply for an Impact Grant, with time for questions.' },
        { id: 6, title: 'P2P end-of-year celebration', date: '2026-05-21', programId: 1, teamId: 3, time: '10:00 AM to 1:00 PM', location: 'Michigan Union', registrants: 120, attendees: 109, description: 'School teams share what they did during the year.' },
        { id: 7, title: 'Impact Grants 2027 proposal workshop', date: '2026-12-10', programId: 2, teamId: 4, time: '12:00 PM to 1:00 PM', location: 'Online (Zoom)', registrants: 22, attendees: null, description: 'A working session for people who are writing a full proposal.' }
    ];

    data.eventParticipants = [
        { eventId: 1, personId: 2, role: 'Speaker', registered: true, attended: true },
        { eventId: 1, personId: 4, role: 'Participant', registered: true, attended: true },
        { eventId: 1, personId: 5, role: 'Participant', registered: true, attended: true },
        { eventId: 1, personId: 17, role: 'Vendor', registered: true, attended: true },
        { eventId: 1, personId: 18, role: 'Participant', registered: true, attended: true },
        { eventId: 1, personId: 19, role: 'Participant', registered: true, attended: false },
        { eventId: 2, personId: 2, role: 'Speaker', registered: true, attended: true },
        { eventId: 2, personId: 6, role: 'Participant', registered: true, attended: true },
        { eventId: 2, personId: 21, role: 'Participant', registered: true, attended: true },
        { eventId: 2, personId: 8, role: 'Participant', registered: true, attended: false },
        { eventId: 3, personId: 13, role: 'Participant', registered: true, attended: true },
        { eventId: 3, personId: 14, role: 'Participant', registered: true, attended: true },
        { eventId: 3, personId: 10, role: 'Speaker', registered: true, attended: true },
        { eventId: 4, personId: 2, role: 'Participant', registered: true, attended: true },
        { eventId: 4, personId: 3, role: 'Participant', registered: true, attended: true },
        { eventId: 4, personId: 19, role: 'Participant', registered: true, attended: true },
        { eventId: 4, personId: 21, role: 'Participant', registered: true, attended: false },
        { eventId: 5, personId: 3, role: 'Participant', registered: true, attended: true },
        { eventId: 5, personId: 8, role: 'Participant', registered: true, attended: true },
        { eventId: 6, personId: 12, role: 'Participant', registered: true, attended: true },
        { eventId: 6, personId: 13, role: 'Participant', registered: true, attended: true },
        { eventId: 6, personId: 15, role: 'Participant', registered: true, attended: true },
        { eventId: 7, personId: 3, role: 'Participant', registered: true, attended: false },
        { eventId: 7, personId: 8, role: 'Participant', registered: true, attended: false },
        { eventId: 7, personId: 11, role: 'Speaker', registered: true, attended: false }
    ];

    // --- The "Add attendance from Zoom" step on an event: the rows of a Zoom report, and what the app found. ---
    // status is one of: In TrackMaster, New U-M address, Outside address, No email address.
    // Every row with an email address starts checked. A row with an outside address also needs a name.
    data.zoomImport = {
        eventId: 2,
        fileName: 'participants_83412.csv',
        rows: [
            { row: 1, zoomName: 'Priya Raman', email: 'praman@example.edu', minutes: 58, joins: 2, status: 'In TrackMaster', matchPersonId: 2, note: 'Already marked as attended. Joined 2 times, 58 minutes in all.' },
            { row: 2, zoomName: 'Hannah K', email: 'hkessler@example.edu', minutes: 55, joins: 1, status: 'In TrackMaster', matchPersonId: 6, note: 'Already marked as attended.' },
            { row: 3, zoomName: 'Grace Nakamura', email: 'gnakamur@example.edu', minutes: 41, joins: 1, status: 'In TrackMaster', matchPersonId: 8, note: 'Registered. TrackMaster marks her as attended.' },
            { row: 4, zoomName: 'Leona Abernathy', email: 'labernat@example.edu', minutes: 60, joins: 1, status: 'New U-M address', name: 'Leona Abernathy', note: 'Not in TrackMaster. Found in the Michigan Medicine directory: Psychiatry.' },
            { row: 5, zoomName: 'Rosa D', email: 'rdelacroix@larkmoor.example.org', minutes: 52, joins: 1, status: 'Outside address', name: '', suggestOrgId: 4, note: 'Not in TrackMaster. Type a name to add this person.' },
            { row: 6, zoomName: 'iPhone', email: 'jt.rivers@mailbox.example.com', minutes: 37, joins: 1, status: 'Outside address', name: '', note: 'Not in TrackMaster. Type a name to add this person.' },
            { row: 7, zoomName: 'Call-in user 1', email: '', minutes: 44, joins: 1, status: 'No email address', note: 'TrackMaster cannot add a row with no email address. It still counts in the number of attendees.' }
        ]
    };

    // --- Emails that a team recorded, and who received them. ---
    data.emails = [
        { id: 1, subject: 'Impact Grants 2027: applications are open', dateSent: '2026-10-27', teamId: 4, programId: 2, recipientIds: [2, 3, 4, 8, 19, 21] },
        { id: 2, subject: 'You are invited: Mobile Technology Showcase', dateSent: '2026-09-22', teamId: 1, programId: null, recipientIds: [2, 4, 5, 6, 18, 19, 21] },
        { id: 3, subject: 'P2P 2026-2027: mentor training details', dateSent: '2026-09-04', teamId: 3, programId: 1, recipientIds: [12, 13, 14, 15] }
    ];

    // --- Publications, for the person screen and the reports. ---
    data.publications = [
        { id: 1, title: 'Sleep timing and next-day mood in adolescents: a wearable study', year: 2026, authorIds: [2, 5], journal: 'Journal of Made-Up Sleep Research' },
        { id: 2, title: 'Feasibility of consumer wearables in a teen depression clinic', year: 2025, authorIds: [2], journal: 'Example Digital Health' },
        { id: 3, title: 'A brief mindfulness course for first-year students', year: 2025, authorIds: [4, 18], journal: 'Example Journal of College Health' }
    ];

    // --- Groups and who is in them. ---
    data.groups = [
        { id: 1, name: 'Depression Center members', type: 'MCommunity', memberIds: [2, 3, 4, 8, 19, 21] },
        { id: 2, name: 'Mobile Technologies community', type: 'Community', memberIds: [2, 5, 6, 19, 21, 17] },
        { id: 3, name: 'P2P mentors 2026-2027', type: 'Manual', memberIds: [13, 14] }
    ];

    // --- Files attached to a record. ---
    data.attachments = [
        { list: 'consultations', itemId: 1, name: 'Device comparison.xlsx', size: '48 KB', addedBy: 1, added: '2026-12-02' },
        { list: 'consultations', itemId: 1, name: 'Meeting notes.docx', size: '21 KB', addedBy: 1, added: '2026-12-02' },
        { list: 'applications', itemId: 8, name: 'Full proposal.pdf', size: '412 KB', addedBy: 11, added: '2026-01-12' },
        { list: 'applications', itemId: 1, name: 'Signed participation form.pdf', size: '188 KB', addedBy: 10, added: '2026-09-02' },
        { list: 'people', itemId: 2, name: 'Biosketch.pdf', size: '96 KB', addedBy: 11, added: '2025-01-15' }
    ];

    // --- To-dos. A to-do belongs to one person (personId) or to one team (teamId), never both. ---
    data.todos = [
        { id: 1, title: 'Follow up on the wearable device consultation with Priya Raman', due: '2026-12-09', status: 'Open', personId: 1, source: 'Consultation follow-up', link: { list: 'consultations', itemId: 1 } },
        { id: 2, title: 'Follow up on the data management plan with Marcus Oyelaran', due: '2026-12-03', status: 'Open', teamId: 2, source: 'Consultation follow-up', link: { list: 'consultations', itemId: 5 } },
        { id: 3, title: 'Review the form from Willowmere High School', due: '2026-12-08', status: 'Open', teamId: 3, source: 'New form submission', link: { list: 'applications', itemId: 4 } },
        { id: 4, title: 'Add the number of mentors for Elmhaven Middle School', due: '2026-12-12', status: 'Open', personId: 1, source: 'Added by Mei-Ling Zhou', link: { list: 'applications', itemId: 2 } },
        { id: 5, title: 'Ask Larkmoor High School for its proposal', due: '2026-12-11', status: 'Open', teamId: 3, source: 'Step due date', link: { list: 'applications', itemId: 1 } },
        { id: 6, title: 'Impact Grants 2027 applications close in 7 days', due: '2026-12-15', status: 'Open', teamId: 4, source: 'Application closing', link: null },
        { id: 7, title: 'Send the showcase recording to the speakers', due: '2026-10-30', status: 'Done', personId: 1, source: 'Added by you', completed: '2026-10-29', link: { list: 'events', itemId: 1 } },
        { id: 8, title: 'Follow up on the check-in app consultation with Calvin Brooks', due: '2026-11-19', status: 'Done', personId: 1, source: 'Consultation follow-up', completed: '2026-11-18', link: { list: 'consultations', itemId: 7 } },
        { id: 9, title: 'Send the device price list to Tobias Lindgren', due: '2026-12-04', status: 'Open', personId: 1, source: 'Added by you', link: { list: 'consultations', itemId: 1 } }
    ];

    // --- Saved views on the People screen. shared says who can see the view. ---
    data.savedViews = [
        { id: 1, name: 'Center members', shared: 'Everyone', filterText: 'Center member is Yes', count: 6 },
        { id: 2, name: 'School contacts (K-12)', shared: 'Community Outreach and Education', filterText: 'Contact type is School contact', count: 6 },
        { id: 3, name: 'Mobile Technologies community', shared: 'Mobile Technologies', filterText: 'Group is Mobile Technologies community', count: 6 },
        { id: 4, name: 'People I met with this year', shared: 'Only me', filterText: 'Consultation in 2026, led by me', count: 5 }
    ];

    // --- Numbers for the built-in reports. ---
    data.reports = {
        consultationsByTeamByYear: {
            years: ['2023', '2024', '2025', '2026'],
            series: [
                { team: 'Mobile Technologies', values: [41, 58, 66, 73] },
                { team: 'Data and Design', values: [62, 71, 69, 84] },
                { team: 'Membership', values: [12, 15, 19, 17] }
            ]
        },
        membersBySchool: [
            { school: 'Medical School', members: 148 },
            { school: 'College of Literature, Science, and the Arts', members: 61 },
            { school: 'School of Public Health', members: 44 },
            { school: 'School of Nursing', members: 23 },
            { school: 'School of Social Work', members: 19 },
            { school: 'College of Engineering', members: 17 },
            { school: 'School of Information', members: 12 },
            { school: 'Other schools and colleges', members: 31 }
        ],
        membershipGrowth: [
            { year: '2019', members: 212 }, { year: '2020', members: 241 }, { year: '2021', members: 268 }, { year: '2022', members: 297 },
            { year: '2023', members: 318 }, { year: '2024', members: 334 }, { year: '2025', members: 349 }, { year: '2026', members: 355 }
        ],
        publicationsByYear: [
            { year: '2021', publications: 388 }, { year: '2022', publications: 402 }, { year: '2023', publications: 421 },
            { year: '2024', publications: 434 }, { year: '2025', publications: 447 }, { year: '2026', publications: 419 }
        ],
        p2pByYear: [
            { year: '2023-2024', schools: 9, mentors: 31, students: 168 },
            { year: '2024-2025', schools: 11, mentors: 38, students: 204 },
            { year: '2025-2026', schools: 12, mentors: 42, students: 231 },
            { year: '2026-2027', schools: 14, mentors: 47, students: 256 }
        ]
    };

    // --- The "Add people" screen: text pasted from a spreadsheet, and what the app found in it. ---
    // status is one of: New, Already in TrackMaster, Repeated in this list, Needs an email.
    data.paste = {
        text: 'Name\tEmail\tTitle\n' +
            'Priya Raman\tpraman@example.edu\tAssociate Professor\n' +
            'Leona Abernathy\tlabernat@example.edu\tResearch Fellow\n' +
            'Kwame Mensah\tkmensah@example.edu\tLecturer\n' +
            'Rosa Delacroix\trdelacroix@larkmoor.example.org\tHealth Teacher\n' +
            'Kwame Mensah\tkmensah@example.edu\tLecturer\n' +
            'Ingrid Solberg\t\tSchool Nurse',
        rows: [
            { row: 1, name: 'Priya Raman', email: 'praman@example.edu', title: 'Associate Professor', status: 'Already in TrackMaster', matchPersonId: 2, note: 'Same email address as Priya Raman.' },
            { row: 2, name: 'Leona Abernathy', email: 'labernat@example.edu', title: 'Research Fellow', status: 'New', note: 'Found in the Michigan Medicine directory: Psychiatry.' },
            { row: 3, name: 'Kwame Mensah', email: 'kmensah@example.edu', title: 'Lecturer', status: 'New', note: 'Not in the Michigan Medicine directory. TrackMaster adds the U-M address.' },
            { row: 4, name: 'Rosa Delacroix', email: 'rdelacroix@larkmoor.example.org', title: 'Health Teacher', status: 'New', suggestOrgId: 4, note: 'The address looks like Larkmoor Community Schools.' },
            { row: 5, name: 'Kwame Mensah', email: 'kmensah@example.edu', title: 'Lecturer', status: 'Repeated in this list', note: 'Same email address as row 3.' },
            { row: 6, name: 'Ingrid Solberg', email: '', title: 'School Nurse', status: 'Needs an email', note: 'Type an email address or a uniqname to add this person.' }
        ]
    };

    // --- Helpers that all three mockups use, so they show the same wording and the same history. ---

    function byId(list, id) {
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) { return list[i]; }
        }
        return null;
    }

    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    var helpers = {};

    helpers.person = function (id) { return byId(data.people, id); };
    helpers.org = function (id) { return byId(data.organizations, id); };
    helpers.team = function (id) { return byId(data.teams, id); };
    helpers.program = function (id) { return byId(data.programs, id); };
    helpers.cycle = function (id) { return byId(data.cycles, id); };
    helpers.application = function (id) { return byId(data.applications, id); };
    helpers.consultation = function (id) { return byId(data.consultations, id); };
    helpers.consultationType = function (id) { return byId(data.consultationTypes, id); };
    helpers.event = function (id) { return byId(data.events, id); };
    helpers.p2pStep = function (id) { return byId(data.p2pSteps, id); };

    // "2026-12-08" becomes "Dec 8, 2026".
    helpers.formatDate = function (iso) {
        if (!iso) { return ''; }
        var parts = iso.split('-');
        return MONTHS[parseInt(parts[1], 10) - 1] + ' ' + parseInt(parts[2], 10) + ', ' + parts[0];
    };

    // 1250 becomes "$1,250".
    helpers.formatMoney = function (amount) {
        var text = String(Math.round(amount));
        var out = '';
        while (text.length > 3) {
            out = ',' + text.slice(-3) + out;
            text = text.slice(0, -3);
        }
        return '$' + text + out;
    };

    // plural(1, 'person', 'people') is "1 person". plural(3, 'person', 'people') is "3 people".
    helpers.plural = function (count, one, many) {
        return count + ' ' + (count === 1 ? one : many);
    };

    // Whole days from today to the date. A negative number means the date has passed.
    helpers.daysFromToday = function (iso) {
        var a = new Date(data.today + 'T00:00:00Z').getTime();
        var b = new Date(iso + 'T00:00:00Z').getTime();
        return Math.round((b - a) / 86400000);
    };

    // "Due tomorrow", "Due in 4 days", "Due today", "1 day overdue", "5 days overdue".
    helpers.dueLabel = function (iso) {
        var days = helpers.daysFromToday(iso);
        if (days === 0) { return 'Due today'; }
        if (days === 1) { return 'Due tomorrow'; }
        if (days > 1) { return 'Due in ' + days + ' days'; }
        return helpers.plural(-days, 'day', 'days') + ' overdue';
    };

    helpers.initials = function (name) {
        var words = name.split(' ');
        return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
    };

    // The names from the school up to the intermediate school district, such as
    // ["Larkmoor High School", "Larkmoor Community Schools", "Kettle Lake Intermediate School District"].
    helpers.orgPath = function (orgId) {
        var names = [];
        var org = helpers.org(orgId);
        while (org) {
            names.push(org.name);
            org = org.parentId ? helpers.org(org.parentId) : null;
        }
        return names;
    };

    helpers.contactsForOrg = function (orgId) {
        return data.organizationContacts.filter(function (row) { return row.orgId === orgId; });
    };

    helpers.attachmentsFor = function (list, itemId) {
        return data.attachments.filter(function (file) { return file.list === list && file.itemId === itemId; });
    };

    // Everything the center has done with one person, newest first. Each row has:
    // kind (Consultation, Event, Program, Email, Publication), date, title, detail, status, list, itemId.
    helpers.historyForPerson = function (personId) {
        var rows = [];

        data.consultations.forEach(function (c) {
            if (c.piId === personId || c.attendeeIds.indexOf(personId) !== -1) {
                var type = helpers.consultationType(c.typeId);
                rows.push({
                    kind: 'Consultation', date: c.date, title: type.name,
                    detail: helpers.team(type.teamId).name + ' team, led by ' + helpers.person(c.assigneeId).name + '. ' + c.summary,
                    status: c.status, list: 'consultations', itemId: c.id
                });
            }
        });

        data.eventParticipants.forEach(function (p) {
            if (p.personId === personId) {
                var ev = helpers.event(p.eventId);
                var upcoming = helpers.daysFromToday(ev.date) > 0;
                var what = p.role === 'Participant' ? (p.attended ? 'Attended' : (upcoming ? 'Registered' : 'Registered, did not attend')) : p.role;
                rows.push({ kind: 'Event', date: ev.date, title: ev.title, detail: what + '. ' + ev.location + '.', status: what, list: 'events', itemId: ev.id });
            }
        });

        data.applications.forEach(function (a) {
            var isContact = (a.contacts || []).some(function (c) { return c.personId === personId; });
            if (a.personId === personId || isContact) {
                var program = helpers.program(a.programId);
                var cycle = a.cycleId ? helpers.cycle(a.cycleId) : null;
                var title = (cycle ? cycle.name : program.shortName) + (a.orgId ? ': ' + helpers.org(a.orgId).name : ': ' + a.title);
                rows.push({ kind: 'Program', date: a.date, title: title, detail: program.name + '.', status: helpers.statusLabel(a), list: 'applications', itemId: a.id });
            }
        });

        data.emails.forEach(function (e) {
            if (e.recipientIds.indexOf(personId) !== -1) {
                rows.push({ kind: 'Email', date: e.dateSent, title: e.subject, detail: 'Sent by the ' + helpers.team(e.teamId).name + ' team.', status: 'Received', list: 'emails', itemId: e.id });
            }
        });

        data.publications.forEach(function (p) {
            if (p.authorIds.indexOf(personId) !== -1) {
                rows.push({ kind: 'Publication', date: p.year + '-01-01', title: p.title, detail: p.journal + ', ' + p.year + '.', status: 'Published', list: 'publications', itemId: p.id });
            }
        });

        rows.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
        return rows;
    };

    // A project shows "In progress" where an application shows "Accepted".
    helpers.statusLabel = function (application) {
        var program = helpers.program(application.programId);
        if (program.type === 'Project' && application.status === 'Accepted') { return 'In progress'; }
        return application.status;
    };

    // The steps of one program. Peer-to-Peer has its own list.
    helpers.stepsForProgram = function (programId) {
        if (programId === 1) { return data.p2pSteps; }
        return data.programSteps.filter(function (step) { return step.programId === programId; });
    };

    // The steps of one application, such as the Peer-to-Peer checklist for one school year. Each row has: step, done, due, number, amount,
    // isDone, and needs (what is still missing, such as "Needs a number").
    helpers.stepsForApplication = function (applicationId) {
        var application = helpers.application(applicationId);
        var saved = {};
        (application.steps || []).forEach(function (s) { saved[s.stepId] = s; });
        return helpers.stepsForProgram(application.programId).map(function (step) {
            var s = saved[step.id] || {};
            var needs = '';
            if (s.done && step.numberLabel && (s.number === undefined || s.number === null)) { needs = 'Needs a number'; }
            if (s.done && step.hasExpense && (s.amount === undefined || s.amount === null)) { needs = needs ? 'Needs a number and an amount' : 'Needs an amount'; }
            return { step: step, done: s.done || '', due: s.due || '', number: s.number, amount: s.amount, isDone: !!s.done && !needs, needs: needs };
        });
    };

    // The first step that is not done, or null when every step is done.
    helpers.nextStep = function (applicationId) {
        var rows = helpers.stepsForApplication(applicationId);
        for (var i = 0; i < rows.length; i++) {
            if (!rows[i].isDone) { return rows[i]; }
        }
        return null;
    };

    // { done: 6, total: 16 } for the progress bar.
    helpers.stepProgress = function (applicationId) {
        var rows = helpers.stepsForApplication(applicationId);
        var done = rows.filter(function (r) { return r.isDone; }).length;
        return { done: done, total: rows.length };
    };

    // { given: 1300, spent: 1250, left: 50, entries: [...] } for one application.
    helpers.budgetFor = function (applicationId) {
        var entries = data.budgetEntries.filter(function (e) { return e.applicationId === applicationId; });
        var given = 0;
        var spent = 0;
        entries.forEach(function (e) {
            if (e.type === 'Budget') { given += e.amount; } else { spent += e.amount; }
        });
        return { given: given, spent: spent, left: given - spent, entries: entries };
    };

    // The Peer-to-Peer schools in one school year, with their progress.
    helpers.p2pSchools = function (cycleId) {
        return data.applications.filter(function (a) { return a.programId === 1 && a.cycleId === cycleId; });
    };

    // Open to-dos for the signed-in person and her teams, with the most urgent first.
    helpers.myOpenTodos = function () {
        var me = data.signedInPersonId;
        var myTeams = data.teams.filter(function (t) { return t.leaderId === me || t.memberIds.indexOf(me) !== -1; }).map(function (t) { return t.id; });
        var rows = data.todos.filter(function (t) {
            return t.status === 'Open' && (t.personId === me || (t.teamId && myTeams.indexOf(t.teamId) !== -1));
        });
        rows.sort(function (a, b) { return a.due < b.due ? -1 : (a.due > b.due ? 1 : 0); });
        return rows;
    };

    // People whose name, uniqname, email, job title, department, or organization has the text in it.
    helpers.searchPeople = function (text) {
        var needle = String(text || '').toLowerCase().trim();
        if (!needle) { return data.people.slice(); }
        return data.people.filter(function (p) {
            var org = helpers.org(p.orgId);
            var haystack = [p.name, p.uniqname, p.email, p.jobTitle, p.department, p.umSchool, org ? org.name : ''].join(' ').toLowerCase();
            return haystack.indexOf(needle) !== -1;
        });
    };

    // --- Helpers for the consultation, event, and program screens ---

    // The team that held a consultation. It comes from the consultation type.
    helpers.teamForConsultation = function (consultationId) {
        return helpers.team(helpers.consultationType(helpers.consultation(consultationId).typeId).teamId);
    };

    // The consultations that are linked to one application or project, newest first.
    helpers.consultationsForApplication = function (applicationId) {
        var rows = data.consultations.filter(function (c) { return c.applicationId === applicationId; });
        rows.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        return rows;
    };

    // Open to-dos that point at one row, such as todosFor('consultations', 1).
    helpers.todosFor = function (list, itemId) {
        return data.todos.filter(function (t) { return t.status === 'Open' && t.link && t.link.list === list && t.link.itemId === itemId; });
    };

    // True when the event's date is after today.
    helpers.isUpcoming = function (eventId) {
        return helpers.daysFromToday(helpers.event(eventId).date) > 0;
    };

    // The people listed on one event, speakers first, then by name.
    helpers.participantsForEvent = function (eventId) {
        var rows = data.eventParticipants.filter(function (p) { return p.eventId === eventId; });
        rows.sort(function (a, b) {
            var aFirst = a.role === 'Speaker' ? 0 : 1;
            var bFirst = b.role === 'Speaker' ? 0 : 1;
            if (aFirst !== bFirst) { return aFirst - bFirst; }
            return helpers.person(a.personId).name < helpers.person(b.personId).name ? -1 : 1;
        });
        return rows;
    };

    // 'Attended', 'Registered', or 'Registered, did not attend' for one row of eventParticipants.
    helpers.participantStatus = function (row) {
        if (row.attended) { return 'Attended'; }
        return helpers.isUpcoming(row.eventId) ? 'Registered' : 'Registered, did not attend';
    };

    // The events of one program, newest first.
    helpers.eventsForProgram = function (programId) {
        var rows = data.events.filter(function (e) { return e.programId === programId; });
        rows.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        return rows;
    };

    // The cycles of one program, newest first.
    helpers.cyclesForProgram = function (programId) {
        var rows = data.cycles.filter(function (c) { return c.programId === programId; });
        rows.sort(function (a, b) { return a.label < b.label ? 1 : -1; });
        return rows;
    };

    // The cycle a program is working in now: the newest one that has not ended and is not only planned, or null.
    helpers.currentCycle = function (programId) {
        var rows = helpers.cyclesForProgram(programId).filter(function (c) { return c.status !== 'Ended' && c.status !== 'Planned'; });
        return rows.length ? rows[0] : null;
    };

    helpers.applicationsForCycle = function (cycleId) {
        return data.applications.filter(function (a) { return a.cycleId === cycleId; });
    };

    helpers.applicationsForProgram = function (programId) {
        return data.applications.filter(function (a) { return a.programId === programId; });
    };

    // The school or the person an application is for.
    helpers.applicantName = function (application) {
        return application.orgId ? helpers.org(application.orgId).name : helpers.person(application.personId).name;
    };

    // Counts by status, in a fixed order, leaving out a status with no applications:
    // [{ status: 'Applied', count: 1 }, { status: 'Inquiry', count: 1 }].
    helpers.statusCounts = function (applications) {
        var order = ['Inquiry', 'Applied', 'Accepted', 'In progress', 'Completed', 'Declined', 'Withdrawn'];
        var counts = {};
        applications.forEach(function (a) {
            var label = helpers.statusLabel(a);
            counts[label] = (counts[label] || 0) + 1;
        });
        return order.filter(function (label) { return counts[label]; }).map(function (label) { return { status: label, count: counts[label] }; });
    };

    // Money for a whole cycle: { requested, given, spent, left }.
    helpers.moneyForCycle = function (cycleId) {
        var total = { requested: 0, given: 0, spent: 0, left: 0 };
        helpers.applicationsForCycle(cycleId).forEach(function (a) {
            var b = helpers.budgetFor(a.id);
            total.requested += a.requested || 0;
            total.given += b.given;
            total.spent += b.spent;
        });
        total.left = total.given - total.spent;
        return total;
    };

    // The address of the screen for one row, such as '#consultation/1'. A Peer-to-Peer application opens its
    // school year screen. Returns '' for a list that has no screen in the mockups.
    helpers.hashFor = function (list, itemId) {
        if (list === 'people') { return '#person/' + itemId; }
        if (list === 'consultations') { return '#consultation/' + itemId; }
        if (list === 'events') { return '#event/' + itemId; }
        if (list === 'programs') { return '#program/' + itemId; }
        if (list === 'cycles') { return helpers.cycle(itemId).programId === 1 ? '#p2p' : '#cycle/' + itemId; }
        if (list === 'applications') { return helpers.application(itemId).programId === 1 ? '#school/' + itemId : '#application/' + itemId; }
        return '';
    };

    data.helpers = helpers;
    window.TM_MOCK = data;
})();
