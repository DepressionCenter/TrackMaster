/*
This file is part of TrackMaster
src/app/parts/setup-screens.js
Author(s): Gabriel Mongefranco.
Created: 2026-12-16
Last Modified: 2026-12-17
Summary: The List setup screen and the Site check screen, as Preact components, and
         TrackMaster.ui.SiteNotice, the line that Home shows when the site is missing some of
         TrackMaster's lists.
Notes: See README file for documentation and full license information.
       The build puts this file inside dist/SiteAssets/scripts/trackmaster.js, after ui.js, setup.js,
       site-check.js, and excel.js. setup.js does the work of List setup, and site-check.js the work of
       Site check. This file shows it and asks the questions.
       What List setup is doing is kept outside the components, so a run goes on when the person opens
       another screen, and its result is there when they come back. Site check is inside its
       component, so the details of a colleague are gone when the person opens another screen.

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

    var h = preact.h;
    var Fragment = preact.Fragment;
    var useState = preactHooks.useState;
    var useEffect = preactHooks.useEffect;
    var useLayoutEffect = preactHooks.useLayoutEffect;
    var useRef = preactHooks.useRef;
    var core = TrackMaster.core;
    var screens = TrackMaster.screens;
    var setup = TrackMaster.setup;
    var siteCheck = TrackMaster.siteCheck;
    var ui = TrackMaster.ui;
    var icon = ui.icon;
    var text = core.text;

    // ### Load Configuration ###

    var ADDRESS = 'settings/list-setup';
    var SITE_CHECK_ADDRESS = 'settings/site-check';
    // The id of the box for a colleague's address, so that the focus can move to it.
    var ACCOUNT_BOX_ID = 'tm-site-check-account';
    var WRONG_ACCOUNT = 'This is not an email address. Type one address, such as pat@example.org, or leave the box empty.';
    var CREATE_LABEL = 'Create or update lists';
    // The heading while each kind of work runs, and the one when it could not start or finish.
    var WORKING_TITLES = {
        check: 'Checking this site', run: 'Creating and updating lists', find: 'Finding the empty lists', remove: 'Moving the empty lists to the recycle bin'
    };
    var FAILED_TITLES = {
        check: 'The check did not finish', run: 'List setup changed nothing', find: 'TrackMaster could not read the lists', remove: 'List setup moved nothing'
    };
    // The kinds of work that change the site. The browser asks before it leaves the page during one.
    var CHANGES_SITE = ['run', 'remove'];
    // The order of the lists in the report: what needs the person first, then what changes.
    var STATUS_ORDER = ['problem', 'unfinished', 'create', 'created', 'change', 'changed', 'same'];
    // The icon of a line in the report and the word that a screen reader gets before it. A line
    // about a change has neither.
    var LINE_KINDS = {
        problem: { icon: 'x-circle', word: 'Problem' },
        waiting: { icon: 'info-circle', word: 'Note' },
        note: { icon: 'info-circle', word: 'Note' }
    };
    var GENERAL_MESSAGE = 'TrackMaster could not finish this, because of a mistake in the app. Contact your administrator.';

    // ### What List Setup Is Doing ###

    // working is check, run, find, or remove while one of them runs, and '' otherwise. last is the
    // kind that ran last. turn counts each start and each end, so the screen knows when to move the
    // keyboard focus. problem is the failure of the last one, or null. withRows is the choice "Add the
    // starting rows". isUnseen is true when work that changed the site ended and nobody has opened
    // List setup since.
    var job = { working: '', last: '', turn: 0, steps: [], report: null, plan: null, removal: null, problem: null, withRows: false, isUnseen: false };
    var listeners = [];

    function changeJob(changes) {
        job = Object.assign({}, job, changes);
        listeners.slice().forEach(function (listener) { listener(job); });
    }

    // The browser asks the person before it leaves the page. It writes the question itself.
    function keepPage(event) {
        event.preventDefault();
        event.returnValue = '';
    }

    function problemOf(error) {
        var isKnown = !!error && typeof error.userMessage === 'string' && error.userMessage !== '';
        if (!isKnown) { console.error('TrackMaster: a tool for site owners stopped because of a mistake in the app.'); }
        return { text: isKnown ? error.userMessage : GENERAL_MESSAGE, detail: isKnown ? text(error.detail) : '' };
    }

    // Starts one kind of work. action gets the function that takes the steps, and resolves with what
    // the job keeps afterward. Results that the work makes out of date go away first.
    function startJob(kind, action) {
        if (job.working) { return; }
        var fresh = { working: kind, last: kind, turn: job.turn + 1, steps: [], problem: null, isUnseen: false };
        if (kind !== 'find') { fresh.report = null; }
        if (kind !== 'check') { fresh.plan = null; fresh.removal = null; }
        changeJob(fresh);
        if (CHANGES_SITE.indexOf(kind) !== -1) { window.addEventListener('beforeunload', keepPage); }
        function end(changes) {
            window.removeEventListener('beforeunload', keepPage);
            changeJob(Object.assign({ working: '', turn: job.turn + 1, isUnseen: CHANGES_SITE.indexOf(kind) !== -1 }, changes));
        }
        action(function (steps) { changeJob({ steps: steps }); }).then(end, function (error) { end({ problem: problemOf(error) }); });
    }

    function startCheck() {
        startJob('check', function (onStep) { return setup.check({ onStep: onStep }).then(function (report) { return { report: report }; }); });
    }

    function startRun() {
        var withRows = job.withRows;
        startJob('run', function (onStep) {
            return setup.run({ addStartingRows: withRows, onStep: onStep }).then(function (report) { return { report: report }; });
        });
    }

    function startFind() {
        startJob('find', function () { return setup.emptyLists().then(function (plan) { return { plan: plan }; }); });
    }

    function startRemoval(plan) {
        var names = plan.remove.map(function (list) { return list.name; });
        startJob('remove', function (onStep) {
            return setup.removeEmptyLists({ names: names, onStep: onStep }).then(function (removal) { return { removal: removal }; });
        });
    }

    // What List setup is doing now. The component draws again each time that changes.
    function useJob() {
        var state = useState(job);
        var setShown = state[1];
        useLayoutEffect(function () {
            listeners.push(setShown);
            // It can have changed between the first drawing and now.
            setShown(job);
            return function () { listeners.splice(listeners.indexOf(setShown), 1); };
        }, []);
        return state[0];
    }

    // ### Words ###

    function countOf(count, one, many) { return count + ' ' + (count === 1 ? one : many); }

    // Says how many lists and libraries are in a list of lists, such as "42 lists and 1 document library".
    function numberOf(lists) {
        var libraries = lists.filter(function (list) { return TrackMaster.lists.find(list.name).library === true; }).length;
        return setup.listsAndLibraries(lists.length - libraries, libraries);
    }

    function problemWords(count) {
        return count === 1 ? '1 problem needs your attention. It is at the top of the table.' : count + ' problems need your attention. They are at the top of the table.';
    }

    // How the work that changed the site ended, for a person who was on another screen: the kind of
    // message, and its text.
    function endingOf(ended) {
        var result = ended.last === 'run' ? ended.report : ended.removal;
        if (ended.problem || !result || result.stopped) { return { kind: 'error', text: 'List setup stopped before it finished. Open List setup to see what to do next.' }; }
        var problems = ended.last === 'run' ? setup.countProblems(result) : result.failed.length + result.restore.length;
        if (problems === 0) { return { kind: 'done', text: 'List setup finished.' }; }
        return { kind: 'error', text: 'List setup finished, and ' + (problems === 1 ? '1 problem needs your attention. Open List setup to see it.' : problems + ' problems need your attention. Open List setup to see them.') };
    }

    function missingRowsOf(report) { return report.startingRows.wanted - report.startingRows.there; }

    // Says how many of the starting rows a check found.
    function rowWords(report) {
        var there = report.startingRows.there;
        var wanted = report.startingRows.wanted;
        if (there === wanted) { return 'All ' + wanted + ' starting rows are on this site.'; }
        return (there === 0 ? 'None' : there) + ' of the ' + wanted + ' starting rows ' + (there < 2 ? 'is' : 'are') + ' on this site.';
    }

    // What a run would do, for the question before it.
    function questionWords(report, withRows) {
        var sentences = setup.hasWork(report) ? setup.summary(report) : [];
        var rows = missingRowsOf(report);
        if (withRows && rows > 0) {
            sentences = sentences.concat([(sentences.length > 0 ? 'It would also add ' : 'List setup would add ') + countOf(rows, 'starting row', 'starting rows') + '.']);
        }
        return sentences;
    }

    // Today, as the person's computer has it, such as 2026-12-16.
    function today() {
        var now = new Date();
        function two(number) { return (number < 10 ? '0' : '') + number; }
        return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
    }

    // ### The Keyboard Focus ###

    // Moves the focus to the heading of what just started or ended, unless the person has moved it
    // out of this screen in the meantime. Says whether the focus was still in this screen.
    function focusIfHere(areaRef, focusRef) {
        var focused = document.activeElement;
        // The shell puts the focus on the box around this screen when the person comes back to it.
        var isHere = !focused || areaRef.current.contains(focused) || focused.contains(areaRef.current);
        if (isHere && focusRef.current) { focusRef.current.focus(); }
        return isHere;
    }

    // ### The Report ###

    // The space keeps it apart from the sentence before it for a screen reader, and when a person copies it.
    // service is the service that sent it, when that is not SharePoint.
    function ownText(detail, service) {
        return detail ? h(Fragment, null, ' ', h('span', { class: 'tm-line-detail' }, (service || 'SharePoint') + '\'s own text: ' + text(detail))) : null;
    }

    function Line(props) {
        var line = props.line;
        var kind = LINE_KINDS[line.kind];
        return h('li', { class: 'tm-line tm-line-' + line.kind },
            kind ? icon(kind.icon) : null,
            h('span', { class: 'tm-line-text' }, kind ? h('span', { class: 'tm-vh' }, kind.word + ': ') : null, text(line.text), ownText(line.detail)));
    }

    // The address of a list, such as /Lists/tmPersonEmails. A long one can wrap before each word in it.
    function addressCell(row) {
        return h('span', { class: 'tm-list-address' }, text(row.address).split(/(?=[A-Z][a-z])/).map(function (word, index) {
            return h(Fragment, { key: index }, index > 0 ? h('wbr') : null, word);
        }));
    }

    function statusCell(row) {
        var words = setup.statusWords(row);
        return row.status === 'problem' || row.status === 'unfinished' ? h(ui.Badge, { label: words, strong: true }) : words;
    }

    function detailsCell(row) {
        if (row.lines.length === 0) { return h('span', { class: 'tm-none' }, 'Nothing to change.'); }
        return h('ul', { class: 'tm-lines' }, row.lines.map(function (line, index) { return h(Line, { key: index, line: line }); }));
    }

    // The rows of the report, with the starting rows that SharePoint refused as a row of their own.
    function rowsOf(report) {
        var rows = report.lists.slice();
        if (report.startingRows.lines.length > 0) { rows.push({ name: 'starting-rows', display: 'Starting rows', address: '', status: 'problem', lines: report.startingRows.lines }); }
        return rows.sort(function (one, other) { return STATUS_ORDER.indexOf(one.status) - STATUS_ORDER.indexOf(other.status); });
    }

    function Report(props) {
        var report = props.report;
        var isRun = report.kind === 'run';
        var problems = setup.countProblems(report);
        // What to do when the report could not be downloaded, or ''.
        var downloadState = useState('');
        var setDownload = downloadState[1];

        function download() {
            setDownload('');
            TrackMaster.excel.download({ fileName: 'TrackMaster list setup ' + today(), sheets: [setup.sheet(report)] })
                .then(null, function (error) { setDownload(problemOf(error).text); });
        }

        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, isRun ? 'Result of the run' : 'Result of the check'),
            report.stopped ? h(ui.Message, { kind: 'error' }, text(report.stopped)) : null,
            h('div', null, setup.summary(report).map(function (sentence) { return h('p', { key: sentence }, sentence); }),
                isRun ? null : h('p', null, rowWords(report))),
            problems > 0 ? h(ui.Message, { kind: 'warning' }, problemWords(problems)) : null,
            report.notes.map(function (note) { return h(ui.Message, { key: note, kind: 'info' }, text(note)); }),
            h('div', { class: 'tm-actions' }, h('button', { type: 'button', class: 'tm-btn', onClick: download }, icon('download'), 'Download the report')),
            downloadState[0] ? h(ui.Message, { kind: 'error' }, downloadState[0]) : null,
            h(ui.Table, {
                caption: 'Changes to each list', rows: rowsOf(report), rowKey: 'name',
                columns: [{ key: 'display', label: 'List' }, { key: 'address', label: 'Address', render: addressCell }, { key: 'status', label: 'Status', render: statusCell },
                    { key: 'lines', label: 'Details', render: detailsCell }]
            }));
    }

    // ### Work That Runs, and Work That Failed ###

    function Working(props) {
        var kind = props.job.working;
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, WORKING_TITLES[kind]),
            CHANGES_SITE.indexOf(kind) !== -1 ?
                h('p', null, (kind === 'run' ? 'This can take several minutes. ' : '') + 'Keep this page open until it finishes. You can open other screens of TrackMaster in the meantime.') : null,
            props.job.steps.length > 0 ? h(ui.Progress, { label: 'List setup', steps: props.job.steps }) :
                h('p', { role: 'status' }, 'TrackMaster is reading the lists of this site.'));
    }

    function Failed(props) {
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, FAILED_TITLES[props.job.last]),
            h(ui.Message, { kind: 'error' }, props.job.problem.text, ownText(props.job.problem.detail)));
    }

    // ### Remove Empty Lists ###

    function NameList(props) {
        return h('ul', { class: 'tm-name-list' }, props.lists.map(function (list) {
            return h('li', { key: list.name }, text(list.display) + (props.withReason ? ': ' + text(list.reason) : ''), ownText(list.detail));
        }));
    }

    // The lists that stay, with the reason for each one.
    function Staying(props) {
        if (props.lists.length === 0) { return null; }
        return h(Fragment, null,
            h('p', null, numberOf(props.lists) + (props.lists.length === 1 ? ' stays:' : ' stay:')),
            h(NameList, { lists: props.lists, withReason: true }));
    }

    function Plan(props) {
        var plan = props.plan;
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, 'Lists with no rows'),
            plan.remove.length === 0 ? h('p', null, 'This site has no empty TrackMaster list that can be moved.') : h(Fragment, null,
                h('p', null, 'List setup can move ' + numberOf(plan.remove) + ' to the recycle bin of this site:'),
                h(NameList, { lists: plan.remove })),
            h(Staying, { lists: plan.keep }),
            plan.remove.length === 0 ? null : h('div', { class: 'tm-actions' },
                h('button', { type: 'button', class: 'tm-btn', disabled: props.isWorking, onClick: props.onMove }, icon('trash'), 'Move ' + numberOf(plan.remove) + ' to the recycle bin')));
    }

    function Removal(props) {
        var removal = props.removal;
        var moved = removal.moved;
        var restore = removal.restore;
        // A list to restore must not be deleted from the recycle bin.
        var toDelete = moved.filter(function (list) { return !restore.some(function (other) { return other.name === list.name; }); });
        return h(Fragment, null,
            h('h2', { tabindex: -1, ref: props.focusRef }, 'Lists moved to the recycle bin'),
            removal.stopped ? h(ui.Message, { kind: 'error' }, text(removal.stopped)) : null,
            h('p', null, moved.length === 0 ? 'List setup moved nothing.' : 'List setup moved ' + numberOf(moved) + ' to the recycle bin of this site.'),
            removal.failed.length === 0 ? null : h(ui.Message, { kind: 'warning' },
                h('p', null, 'SharePoint did not move ' + numberOf(removal.failed) + '.'), h(NameList, { lists: removal.failed, withReason: true })),
            restore.length === 0 ? null : h('div', { class: 'tm-restore' }, h(ui.Message, { kind: 'error' },
                h('p', null, restore.length === 1 ? 'Restore it from the recycle bin of this site, because a list that stayed needs it:' :
                    'Restore them from the recycle bin of this site, because a list that stayed needs them:'),
                h(NameList, { lists: restore, withReason: true }))),
            h(Staying, { lists: removal.kept }),
            toDelete.length === 0 ? null : h(Fragment, null,
                h('p', null, toDelete.length === 1 ? 'Before you create it again, delete it from the recycle bin of this site and then from the second-stage recycle bin. ' +
                    'Otherwise SharePoint gives the new list another address. Leave everything else in both recycle bins.' :
                    'Before you create them again, delete them from the recycle bin of this site and then from the second-stage recycle bin. ' +
                    'Otherwise SharePoint gives the new lists other addresses. Leave everything else in both recycle bins.'),
                h(NameList, { lists: toDelete })));
    }

    // ### The Screen ###

    /**
     * The List setup screen. It checks the site, creates and corrects the lists after a question,
     * shows and downloads the report, and moves empty lists to the recycle bin after another
     * question. The shell shows it to site owners only, and SharePoint decides what they can change.
     * @param {Object} props
     * @param {Object} props.entry The entry of this screen, which has its title and its icon.
     * @returns {Object} The description that Preact draws.
     */
    function ListSetup(props) {
        var shown = useJob();
        var withRows = shown.withRows;
        // The question that is open: run, remove, or ''.
        var questionState = useState('');
        var question = questionState[0];
        var setQuestion = questionState[1];
        // A sentence for a screen reader when work ended and the focus could not move to its result.
        var endingState = useState('');
        var setEnding = endingState[1];
        // What the person said yes to. The work starts after the dialog is closed, because nothing
        // behind an open dialog can get the keyboard focus.
        var confirmedRef = useRef(null);
        var areaRef = useRef(null);
        var focusRef = useRef(null);
        var turnRef = useRef(shown.turn);

        var report = shown.report;
        var isWorking = shown.working !== '';
        var canCreate = !isWorking && !!report && report.kind === 'check' && setup.hasWork(report, withRows);
        // Finding and moving empty lists shows in the lower part of the screen.
        var isLower = shown.last === 'find' || shown.last === 'remove';
        var site = core.site();

        useEffect(function () {
            if (question || !confirmedRef.current) { return; }
            var start = confirmedRef.current;
            confirmedRef.current = null;
            start();
        }, [question]);

        useLayoutEffect(function () {
            if (turnRef.current === shown.turn) { return; }
            turnRef.current = shown.turn;
            var isHere = focusIfHere(areaRef, focusRef);
            setEnding(isHere || shown.working ? '' : 'List setup finished. The result is on this screen.');
        }, [shown.turn]);

        useEffect(function () { if (shown.isUnseen) { changeJob({ isUnseen: false }); } }, [shown.isUnseen]);

        function confirm(start) {
            confirmedRef.current = start;
            setQuestion('');
        }

        // What shows in one part of the screen. The other part keeps its earlier result.
        function result(isForLower) {
            var isLatest = isForLower === isLower;
            var ref = isLatest ? focusRef : null;
            if (isLatest && isWorking) { return h(Working, { job: shown, focusRef: ref }); }
            if (isLatest && shown.problem) { return h(Failed, { job: shown, focusRef: ref }); }
            if (!isForLower) { return report ? h(Report, { report: report, focusRef: ref }) : null; }
            if (shown.removal) { return h(Removal, { removal: shown.removal, focusRef: ref }); }
            return shown.plan ? h(Plan, { plan: shown.plan, focusRef: ref, isWorking: isWorking, onMove: function () { setQuestion('remove'); } }) : null;
        }

        function buttonsOf(label, start) {
            return [h('button', { key: 'yes', type: 'button', class: 'tm-btn tm-btn-primary', onClick: function () { confirm(start); } }, label),
                h('button', { key: 'no', type: 'button', class: 'tm-btn', onClick: function () { setQuestion(''); } }, 'Cancel')];
        }

        return h(Fragment, null,
            h(ui.Header, { title: props.entry.title, icon: props.entry.icon, about: 'Create TrackMaster\'s lists on this site, or add what is missing.' }),
            h('p', { class: 'tm-vh', role: 'status' }, endingState[0]),
            h('div', { class: 'tm-setup', ref: areaRef },
                h('p', null, 'This site: ', h('strong', null, site)),
                h(ui.Field, {
                    label: 'Add the starting rows', type: 'checkbox', markOptional: false, value: withRows, disabled: isWorking,
                    onChange: function (event) { changeJob({ withRows: event.target.checked }); },
                    hint: 'Leave this off if you will copy the data of TrackMaster 1.0, because the migration adds these rows.'
                }),
                h('div', { class: 'tm-actions' },
                    h('button', { type: 'button', class: canCreate ? 'tm-btn' : 'tm-btn tm-btn-primary', disabled: isWorking, onClick: startCheck }, icon('list-check'), 'Check'),
                    h('button', { type: 'button', class: canCreate ? 'tm-btn tm-btn-primary' : 'tm-btn', disabled: !canCreate, onClick: function () { setQuestion('run'); } }, CREATE_LABEL)),
                !isWorking && (!report || report.kind === 'run') ? h('p', { class: 'tm-hint' }, 'Select Check first. TrackMaster then shows what it would create or change.') : null,
                result(false),
                h('div', { class: 'tm-setup-part' },
                    h('h2', null, 'Remove empty lists'),
                    h('p', null, 'This is for starting over on a test site. TrackMaster first shows which of its lists have no rows. It moves them to the recycle bin only after you confirm.'),
                    h('div', { class: 'tm-actions' }, h('button', { type: 'button', class: 'tm-btn', disabled: isWorking, onClick: startFind }, 'Find empty lists')),
                    result(true))),
            h(ui.Dialog, {
                open: question === 'run', title: 'Create or update the lists on this site?', onClose: function () { setQuestion(''); },
                actions: buttonsOf(CREATE_LABEL, startRun)
            }, question !== 'run' || !report ? null : h(Fragment, null,
                h('p', null, 'List setup will change this site: ', h('strong', null, site)),
                h('p', null, questionWords(report, withRows).join(' ')),
                h('p', null, 'This can take several minutes. Keep this page open until it finishes.'))),
            h(ui.Dialog, {
                open: question === 'remove', title: 'Move the empty lists to the recycle bin?', onClose: function () { setQuestion(''); },
                actions: buttonsOf('Move to the recycle bin', function () { startRemoval(shown.plan); })
            }, question !== 'remove' || !shown.plan ? null : h(Fragment, null,
                h('p', null, 'List setup will move ' + numberOf(shown.plan.remove) + ' from this site to its recycle bin: ', h('strong', null, site)),
                h('p', null, 'Do this on a test site only. On a site that people use, a list can be empty on purpose.'))));
    }

    // ### Site Check ###

    // A list of names and values, such as the details of a person.
    function Pairs(props) {
        return h('dl', { class: 'tm-pairs' }, props.items.map(function (item) {
            return h('div', { key: item.label }, h('dt', null, text(item.label)), h('dd', null, item.value));
        }));
    }

    // The picture of the colleague, or words when there is none or it does not load.
    function ColleaguePicture(props) {
        var loadsState = useState(true);
        if (!props.person.picture) { return 'None'; }
        if (!loadsState[0]) { return 'The directory has one, and SharePoint did not show it.'; }
        return h('img', {
            class: 'tm-check-picture', src: text(props.person.picture), width: 48, height: 48, alt: 'Picture of ' + (text(props.person.name) || 'this person'),
            onError: function () { loadsState[1](false); }
        });
    }

    function detailsOf(person) {
        return [['Name', 'name'], ['Job title', 'jobTitle'], ['Department', 'department'], ['Phone', 'phone'], ['Email', 'email']].map(function (one) {
            return { label: one[0], value: text(person[one[1]]) || h('span', { class: 'tm-none' }, 'Not in the directory') };
        }).concat([{ label: 'Picture', value: h(ColleaguePicture, { person: person }) }]);
    }

    // One thing that was checked: its name and the result, and next to them, or under them in a
    // narrow window, what was found. The details are sentences, which a table would make too narrow.
    function CheckedThing(props) {
        var row = props.row;
        var words = siteCheck.statusWords(row);
        return h('li', { class: 'tm-check-item' },
            h('div', { class: 'tm-check-name' }, h('h3', null, row.name),
                h('p', null, h('span', { class: 'tm-vh' }, 'Result: '), row.status === 'problem' ? h(ui.Badge, { label: words, strong: true }) : words)),
            h('div', { class: 'tm-check-details' },
                h('p', null, text(row.says), ownText(row.ownText, row.service)),
                row.answers ? h(Pairs, { items: row.answers }) : null,
                row.person ? h(Pairs, { items: detailsOf(row.person) }) : null,
                row.without ? h('p', null, row.without) : null,
                row.opensListSetup ? h('p', null, h('a', { href: screens.href(ADDRESS) }, 'Open List setup')) : null));
    }

    // What the check found, as one sentence over the list.
    function CheckSummary(props) {
        var count = siteCheck.countProblems(props.report);
        if (count === 0) { return h('p', null, 'TrackMaster found no problem.'); }
        return h(ui.Message, { kind: 'warning' }, count === 1 ? '1 thing does not work. The list says what to do.' : count + ' things do not work. The list says what to do.');
    }

    /**
     * The Site check screen. It tries what TrackMaster needs from the site and from Microsoft 365,
     * and shows what works, what to do about the rest, and what TrackMaster does without it. It
     * changes nothing. The shell shows it to site owners only.
     * @param {Object} props
     * @param {Object} props.entry The entry of this screen, which has its title and its icon.
     * @returns {Object} The description that Preact draws.
     */
    function SiteCheck(props) {
        var accountState = useState('');
        var account = accountState[0];
        var errorState = useState('');
        var accountError = errorState[0];
        // What the check is doing: working, its report, the failure that stopped it, and turn, which
        // counts each start and each end.
        var checkState = useState({ working: false, report: null, problem: null, turn: 0 });
        var shown = checkState[0];
        var setShown = checkState[1];
        // True when the visit before this one ended while the app waited for a token, such as during a check.
        var wasReloaded = useState(function () { return core.leftWhileWaiting(); })[0];
        // A sentence for a screen reader, for when the keyboard focus cannot move to what it says.
        // count makes the same sentence a new one, so that it is read again.
        var spokenState = useState({ text: '', count: 0 });
        var spoken = spokenState[0];
        var isOpenRef = useRef(true);
        var areaRef = useRef(null);
        var focusRef = useRef(null);

        useEffect(function () { return function () { isOpenRef.current = false; }; }, []);
        useLayoutEffect(function () {
            if (shown.turn === 0) { return; }
            var isHere = focusIfHere(areaRef, focusRef);
            say(isHere || shown.working ? '' : 'Site check finished. The result is on this screen.');
        }, [shown.turn]);

        function say(sentence) { spokenState[1](function (before) { return { text: sentence, count: before.count + 1 }; }); }

        function end(changes) {
            if (!isOpenRef.current) { return; }
            setShown(function (before) { return Object.assign({ working: false, report: null, problem: null, turn: before.turn + 1 }, changes); });
        }

        function start(event) {
            // The browser would otherwise send the form and leave the page.
            event.preventDefault();
            if (shown.working) { return; }
            var typed = account.trim();
            if (typed && !core.isAccount(typed)) {
                var box = document.getElementById(ACCOUNT_BOX_ID);
                errorState[1](WRONG_ACCOUNT);
                // A screen reader reads the error with the box when the focus moves there. After Enter in
                // the box the focus is there already, so the sentence is read on its own.
                say(document.activeElement === box ? WRONG_ACCOUNT : '');
                box.focus();
                return;
            }
            errorState[1]('');
            setShown({ working: true, report: null, problem: null, turn: shown.turn + 1 });
            siteCheck.run({ account: typed }).then(function (report) { end({ report: report }); }, function (error) { end({ problem: problemOf(error) }); });
        }

        // Each state has its own key, so its heading is a new element. The focus can then move to it,
        // and a screen reader reads it.
        function result() {
            if (shown.working) {
                return h(Fragment, { key: 'working' }, h('h2', { tabindex: -1, ref: focusRef }, WORKING_TITLES.check),
                    h('p', { role: 'status' }, 'This can take half a minute.'));
            }
            if (shown.problem) {
                return h(Fragment, { key: 'failed' }, h('h2', { tabindex: -1, ref: focusRef }, FAILED_TITLES.check),
                    h(ui.Message, { kind: 'error' }, shown.problem.text, ownText(shown.problem.detail)));
            }
            if (!shown.report) {
                return wasReloaded ? h(ui.Message, { kind: 'info' }, 'This page was reloaded, or you left it, while TrackMaster waited for Microsoft Graph, ' +
                    'Microsoft\'s service for calendars and pictures. Select Check to try again. If the page is reloaded each time, TrackMaster stops asking and says what to do.') : null;
            }
            return h(Fragment, { key: 'report' }, h('h2', { tabindex: -1, ref: focusRef }, 'Result of the check'),
                h(CheckSummary, { report: shown.report }),
                h('ul', { class: 'tm-check-list' }, shown.report.rows.map(function (row) { return h(CheckedThing, { key: row.id, row: row }); })));
        }

        return h(Fragment, null,
            h(ui.Header, { title: props.entry.title, icon: props.entry.icon, about: 'See what works on this site, and what TrackMaster does without the rest.' }),
            h('p', { class: 'tm-vh', role: 'status' }, spoken.text ? h('span', { key: spoken.count }, spoken.text) : null),
            h('div', { class: 'tm-setup', ref: areaRef },
                h('p', null, 'This site: ', h('strong', null, core.site())),
                h('form', { class: 'tm-check-form', noValidate: true, onSubmit: start },
                    h(ui.Field, {
                        id: ACCOUNT_BOX_ID, label: 'Email address of a colleague', type: 'email', value: account, error: accountError, autocomplete: 'off', disabled: shown.working,
                        hint: 'TrackMaster looks this person up in the directory and shows you their details. It does not keep them.',
                        onInput: function (event) { accountState[1](event.target.value); }
                    }),
                    h('div', { class: 'tm-actions' }, h('button', { type: 'submit', class: 'tm-btn tm-btn-primary', disabled: shown.working }, icon('check2-square'), 'Check')),
                    h('p', { class: 'tm-hint' }, 'Site check only reads. It changes nothing.')),
                result()));
    }

    // ### Home on a Site That Is Missing Lists ###

    /**
     * The message for a site that is missing some of TrackMaster's lists, or nothing. With none of
     * the lists there, a site owner gets a link to List setup, and everyone else is told to ask
     * a site owner. With some of them missing, only a site owner gets a message. While List setup
     * runs, and after it ended, it says so until the person opens List setup. It asks SharePoint
     * once for each time the page is loaded, and again after List setup ran.
     * @param {Object} props
     * @param {{isSiteOwner: boolean}} props.person The signed-in person.
     * @returns {(Object|null)} The description that Preact draws.
     */
    function SiteNotice(props) {
        var shown = useJob();
        var isChanging = CHANGES_SITE.indexOf(shown.working) !== -1;
        var missingState = useState(null);
        var missing = missingState[0];
        var setMissing = missingState[1];

        useEffect(function () {
            if (isChanging) { return undefined; }
            var isShown = true;
            setup.missing().then(function (found) { if (isShown) { setMissing(found); } },
                function () { /* Home shows without the message. The failure has its line in the console. */ });
            return function () { isShown = false; };
        }, [isChanging]);

        var isOwner = props.person.isSiteOwner === true;
        var open = isOwner ? h('a', { class: 'tm-btn', href: screens.href(ADDRESS) }, 'Open List setup') : null;
        if (isChanging) { return h(ui.Message, { kind: 'info', actions: open }, 'List setup is running. Keep this page open until it finishes.'); }
        var isMissing = !!missing && missing.lists + missing.libraries > 0;
        if (!isOwner) {
            return isMissing && missing.hasNone ? h(ui.Message, { kind: 'info' }, 'TrackMaster is not set up on this site yet. Ask a site owner to finish the setup.') : null;
        }
        var ending = shown.isUnseen ? endingOf(shown) : null;
        // One button is enough when both messages show.
        return h(Fragment, null,
            ending ? h(ui.Message, { kind: ending.kind, actions: open }, ending.text) : null,
            isMissing ? h(ui.Message, { kind: 'warning', actions: ending ? null : open }, missing.hasNone ? 'TrackMaster\'s lists are not on this site yet.' :
                'This site is missing ' + setup.listsAndLibraries(missing.lists, missing.libraries) + '.') : null);
    }

    // Home has only this message so far, above the sentence that says Home is not built yet.
    function Home(props) {
        return h(ui.NotBuilt, { entry: props.entry }, h(SiteNotice, { person: props.person }));
    }

    // ### Add the Screens ###

    screens.add(Object.assign({}, screens.find(ADDRESS), { view: ListSetup, phase: undefined }));
    screens.add(Object.assign({}, screens.find(SITE_CHECK_ADDRESS), { view: SiteCheck, phase: undefined }));
    screens.add(Object.assign({}, screens.find(screens.home), { view: Home }));

    TrackMaster.ui.SiteNotice = SiteNotice;
})();
