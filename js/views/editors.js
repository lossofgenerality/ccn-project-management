// CCN Project Management · editors for tasks, events, projects and calendars
// © Computational Classnotes · CC BY-NC-SA 4.0

import * as S from '../store.js';
import { h, icon, button, avatar, openLayer, confirmDialog, choiceDialog, popMenu, field, colourPicker, showToast, go } from '../ui.js';
import { describeRule } from '../recur.js';
import {
  parseLocal, localStr, dateStr, todayDays, fmtTime, fmtLongDay, fmtDay, weekday, civilFromDays, WEEKDAY_CODES, weekdayShort, ordinalWord, weekdayLong,
  wallToUtc, utcToWall, isoFromMs, validTimeZone,
} from '../dates.js';

const STATUS = [['todo', 'To do'], ['doing', 'In progress'], ['review', 'In review'], ['done', 'Done']];
const PRIORITY = [['none', 'No priority'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['urgent', 'Urgent']];
export { STATUS, PRIORITY };
const sel = (opts, value, attrs = {}) => h('select', attrs, opts.map(([v, t]) => h('option', { value: v ?? '', selected: (v ?? '') === (value ?? '') }, t)));
const readOnly = () => !S.can('member');

export function quickCreate(anchor) {
  popMenu(anchor, [
    ['New task', () => openTaskEditor(null), { icon: 'check' }],
    ['New event', () => openEventEditor(null), { icon: 'calendar' }],
    ['New project', () => openProjectEditor(null), { icon: 'folder' }],
  ]);
}

/** Members as toggle chips. */
function memberPick(selected, onchange) {
  const w = S.ws(), set = new Set(selected);
  return h('div.pick', Object.entries(w.members).map(([uid, m]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(set.has(uid)), disabled: readOnly(), onclick: () => { set.has(uid) ? set.delete(uid) : set.add(uid); b.setAttribute('aria-pressed', String(set.has(uid))); onchange([...set]); } }, avatar(m, 22), m.name);
    return b;
  }));
}

function commentsBlock(kind, id) {
  const box = h('div');
  const draw = () => {
    const w = S.ws();
    const list = Object.values(w.comments).filter((c) => c.target && c.target.kind === kind && S.resolveId(c.target.id) === S.resolveId(id)).sort((a, b) => a.created.localeCompare(b.created));
    const text = h('textarea', { placeholder: 'Write a comment…', rows: 2, style: { minHeight: '60px' } });
    box.replaceChildren(
      h('div.sec-title', icon('comment', 14), `Comments (${list.length})`),
      ...list.map((c) => {
        const m = S.member(c.by);
        const mine = c.by === S.me().id;
        return h('div.comment', avatar(m, 28), h('div.grow',
          h('div.who', m.name, ' · ', new Date(c.created).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), c.edited ? ' · edited' : ''),
          h('div.body', c.text)),
        mine || S.can('admin') ? button('', async () => { if (await confirmDialog('Delete this comment?', null, { ok: 'Delete', danger: true })) { S.remove('comment', c.id); setTimeout(draw, 10); } }, { kind: 'ghost icon small', icon: 'trash', title: 'Delete comment' }) : null);
      }),
      S.can('member') ? h('div.row', { style: { alignItems: 'flex-end' } }, h('div.grow', text), button('Send', () => { if (!text.value.trim()) return; S.comment({ kind, id: S.resolveId(id) }, text.value.trim()); text.value = ''; setTimeout(draw, 10); }, { kind: 'primary' })) : null);
  };
  draw();
  return box;
}

// ── tasks ──────────────────────────────────────────────────────────────────
export function openTaskEditor(task, defaults = {}) {
  const w = S.ws();
  const isNew = !task;
  const t = { ...{ title: '', status: 'todo', priority: 'none', assignees: [], labels: [], checklist: [], dependsOn: [], notes: '', milestone: false, project: null }, ...defaults, ...(task || {}) };
  const ro = readOnly();
  const title = h('input.title-in', { type: 'text', value: t.title, placeholder: 'Task name', 'aria-label': 'Task name', disabled: ro, autofocus: isNew });
  const status = sel(STATUS, t.status, { disabled: ro });
  const prio = sel(PRIORITY, t.priority, { disabled: ro });
  const proj = sel([[null, 'No project (inbox)'], ...Object.values(w.projects).map((p) => [p.id, p.name])], t.project, { disabled: ro });
  const start = h('input', { type: 'date', value: t.start || '', disabled: ro });
  const due = h('input', { type: 'date', value: t.due || '', disabled: ro });
  const est = h('input', { type: 'number', min: 0, step: 0.5, value: t.estimate ?? '', placeholder: 'Hours', disabled: ro });
  const ms = h('input', { type: 'checkbox', checked: !!t.milestone, disabled: ro });
  const parent = sel([[null, 'None'], ...Object.values(w.tasks).filter((x) => x.id !== t.id).map((x) => [x.id, x.title])], t.parent, { disabled: ro });
  const notes = h('textarea', { rows: 5, placeholder: 'Notes', disabled: ro }, t.notes || '');
  let assignees = [...t.assignees], labels = [...(t.labels || [])], deps = [...(t.dependsOn || [])];
  let checklist = (t.checklist || []).map((c) => ({ ...c }));

  const labelBox = h('div.pick');
  const drawLabels = () => labelBox.replaceChildren(...Object.values(S.ws().labels).map((l) => {
    const b = h('button.plain', { type: 'button', 'aria-pressed': String(labels.includes(l.id)), disabled: ro, onclick: () => { labels = labels.includes(l.id) ? labels.filter((x) => x !== l.id) : [...labels, l.id]; drawLabels(); } },
      h('span', { style: { width: '10px', height: '10px', borderRadius: '3px', background: l.color } }), l.name);
    return b;
  }), ro ? '' : button('Label', () => newLabel(drawLabels), { kind: 'ghost small', icon: 'plus' }));
  drawLabels();

  const depBox = h('div.pick');
  const drawDeps = () => depBox.replaceChildren(...deps.map((id) => { const x = S.ws().tasks[id]; return x ? h('span.chip.x', { onclick: () => { if (ro) return; deps = deps.filter((d) => d !== id); drawDeps(); } }, x.title, ro ? '' : ' ×') : null; }),
    ro ? '' : h('button.plain', { type: 'button', onclick: (e) => popMenu(e.currentTarget, Object.values(S.ws().tasks).filter((x) => x.id !== t.id && !deps.includes(x.id)).slice(0, 30).map((x) => [x.title, () => { deps.push(x.id); drawDeps(); }])) }, icon('plus', 14), 'Depends on…'));
  drawDeps();

  const chkBox = h('div');
  const drawChk = () => chkBox.replaceChildren(...checklist.map((c, i) => h('div.chk-item',
    h('input', { type: 'checkbox', checked: c.done, disabled: ro, onchange: (e) => { c.done = e.target.checked; } }),
    h('input', { type: 'text', value: c.text, disabled: ro, oninput: (e) => { c.text = e.target.value; } }),
    ro ? null : button('', () => { checklist.splice(i, 1); drawChk(); }, { kind: 'ghost icon small', icon: 'x', title: 'Remove item' }))),
  ro ? '' : (() => { const add = h('input', { type: 'text', placeholder: 'Add an item and press Enter' }); add.addEventListener('keydown', (e) => { if (e.key === 'Enter' && add.value.trim()) { e.preventDefault(); checklist.push({ text: add.value.trim(), done: false }); drawChk(); chkBox.querySelector('input[placeholder]').focus(); } }); return h('div.chk-item', icon('plus', 14), add); })());
  drawChk();

  const save = () => {
    if (!title.value.trim()) { title.focus(); showToast('A task needs a name.', 'warn'); return; }
    const f = {
      title: title.value.trim(), status: status.value, priority: prio.value, project: proj.value || null, start: start.value || null, due: due.value || null,
      estimate: est.value === '' ? null : +est.value, milestone: ms.checked, parent: parent.value || null, notes: notes.value,
      assignees, labels, dependsOn: deps, checklist: checklist.filter((c) => c.text.trim()),
    };
    if (f.start && f.due && f.due < f.start) { showToast('The due date is before the start date.', 'warn'); return; }
    if (isNew) S.create('task', Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null)));
    else {
      const diff = Object.fromEntries(Object.entries(f).filter(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify(task[k] ?? (Array.isArray(v) ? [] : null))));
      if (Object.keys(diff).length) S.update('task', task.id, diff);
    }
    close();
  };
  const del = async () => {
    if (await confirmDialog('Delete this task?', `“${t.title}” and its comments will be removed.`, { ok: 'Delete', danger: true })) { S.remove('task', task.id); close(); }
  };
  const creator = task && S.member(task.by);
  const body = h('div.ed-body',
    h('div.grid2', field('Status', status), field('Priority', prio)),
    field('Project', proj),
    h('div.sec-title', icon('users', 14), 'Assigned to'), memberPick(assignees, (v) => { assignees = v; }),
    h('div.grid2', { style: { marginTop: '12px' } }, field('Start', start), field('Due', due)),
    h('div.grid2', field('Estimate (hours)', est), field('Sub-task of', parent)),
    h('label.check', { style: { marginBottom: '8px' } }, ms, 'Milestone (a diamond on the timeline)'),
    h('div.sec-title', 'Labels'), labelBox,
    h('div.sec-title', 'Dependencies'), depBox,
    h('div.sec-title', icon('check', 14), 'Checklist'), chkBox,
    h('div.sec-title', 'Notes'), notes,
    task && !String(task.id).startsWith('tmp_') ? commentsBlock('task', task.id) : null,
    task ? h('p.small.faint', `Created by ${creator.name} on ${new Date(task.created).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`, task.completed ? ` · completed ${new Date(task.completed).toLocaleDateString('en-GB')}` : '') : null);
  const close = openLayer(h('div', { style: { display: 'contents' }, onkeydown: (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); } },
    h('div.ed-head', icon('check', 20), h('div.grow', title), button('', () => close(), { kind: 'ghost icon', icon: 'x', title: 'Close' })),
    body,
    h('div.ed-foot', task && !ro && (task.by === S.me().id || S.can('admin')) ? button('Delete', del, { kind: 'ghost', icon: 'trash' }) : null, h('div.grow'),
      button(ro ? 'Close' : 'Cancel', () => close()), ro ? null : button(isNew ? 'Create task' : 'Save', save, { kind: 'primary' }))), { label: isNew ? 'New task' : 'Task' });
}

function newLabel(after) {
  const name = h('input', { type: 'text', placeholder: 'Label name', autofocus: true });
  let color = '#8B5CF6';
  const close = openLayer(h('form.dialog-body', { onsubmit: (e) => { e.preventDefault(); if (!name.value.trim()) return; S.create('label', { name: name.value.trim(), color }); close(); setTimeout(after, 10); } },
    h('h2', 'New label'), field('Name', name), field('Colour', colourPicker(color, (c) => { color = c; })),
    h('div.row.end', button('Cancel', () => close()), button('Create', null, { kind: 'primary', type: 'submit' }))), { kind: 'dialog', label: 'New label' });
}

// ── events ─────────────────────────────────────────────────────────────────
const COMMON_TZ = ['UTC', 'Europe/Dublin', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Istanbul', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Africa/Cairo', 'Africa/Lagos'];
const REMINDERS = [[0, 'At the start'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [1440, '1 day'], [10080, '1 week']];

/** openEventEditor(event | null, {occ, day, startMin, endMin}) */
export function openEventEditor(ev, ctx = {}) {
  const w = S.ws(), me = S.me();
  const isNew = !ev;
  const ro = readOnly() || (ev && w.calendars[ev.calendar] && w.calendars[ev.calendar].visibility === 'private' && w.calendars[ev.calendar].owner !== me.id);
  const cals = Object.values(w.calendars).filter((c) => c.visibility === 'team' || c.owner === me.id);
  const tzUser = S.tz();
  const day = ctx.day ?? todayDays(tzUser);
  const defStart = ctx.startMin ?? Math.min(23 * 60, (Math.floor(utcToWall(Date.now(), tzUser).min / 60) + 1) * 60);
  const e = ev ? { ...ev } : {
    title: '', calendar: S.pref('lastCalendar', cals[0] && cals[0].id), allDay: false, tz: tzUser,
    start: localStr(day, defStart, false), end: localStr(day, ctx.endMin ?? Math.min(1439, defStart + 60), false), attendees: [], reminders: [10], description: '', location: '',
  };
  if (!w.calendars[e.calendar] && cals[0]) e.calendar = cals[0].id;
  // an occurrence shows its own times
  const occ = ctx.occ && ev && ev.rrule ? ctx.occ : null;
  const s0 = parseLocal(occ ? occ.start : e.start), e0 = parseLocal(occ ? occ.end : e.end);
  const title = h('input.title-in', { type: 'text', value: e.title, placeholder: 'Event title', 'aria-label': 'Event title', disabled: ro, autofocus: isNew });
  const cal = sel(cals.map((c) => [c.id, c.name + (c.visibility === 'private' ? ' (private)' : '')]), e.calendar, { disabled: ro });
  const allDay = h('input', { type: 'checkbox', checked: !!e.allDay, disabled: ro });
  const sd = h('input', { type: 'date', value: dateStr(s0.days), disabled: ro });
  const st = h('input', { type: 'time', value: fmtTime(s0.min), step: 300, disabled: ro });
  const ed = h('input', { type: 'date', value: dateStr(e.allDay ? e0.days - 1 : e0.days), disabled: ro });
  const et = h('input', { type: 'time', value: fmtTime(e0.min), step: 300, disabled: ro });
  const tzSel = sel([...new Set([e.tz || tzUser, tzUser, ...COMMON_TZ])].map((z) => [z, z.replace(/_/g, ' ')]), e.tz || tzUser, { disabled: ro });
  const loc = h('input', { type: 'text', value: e.location || '', placeholder: 'A place, a room or a link', disabled: ro });
  const url = h('input', { type: 'url', value: e.url || '', placeholder: 'https://', disabled: ro });
  const desc = h('textarea', { rows: 4, placeholder: 'Description', disabled: ro }, e.description || '');
  const busy = sel([['busy', 'Show as busy'], ['free', 'Show as free']], (e.busy ?? !e.allDay) ? 'busy' : 'free', { disabled: ro });
  const task = sel([[null, 'None'], ...Object.values(w.tasks).map((t) => [t.id, t.title])], e.task, { disabled: ro });
  let color = e.color || null;
  let attendees = (e.attendees || []).map((a) => a.uid);
  let reminders = new Set(e.reminders || []);

  // repeat
  const rule = e.rrule || null;
  const sDay = () => (parseLocal(sd.value) || s0).days;
  const repeatOpts = () => {
    const d = sDay(), wd = weekday(d), dom = civilFromDays(d)[2], nth = Math.ceil(dom / 7), last = dom + 7 > (civilFromDays(d + 7)[1] !== civilFromDays(d)[1] ? dom : 99);
    return [['none', 'Does not repeat'], ['DAILY', 'Every day'], ['WEEKDAYS', 'Every weekday (Monday to Friday)'], ['WEEKLY', `Every week on ${weekdayLong(wd)}`],
      ['MONTHLY_DAY', `Every month on day ${dom}`], ['MONTHLY_NTH', `Every month on the ${ordinalWord(nth)} ${weekdayLong(wd)}`],
      ...(last ? [['MONTHLY_LAST', `Every month on the last ${weekdayLong(wd)}`]] : []), ['YEARLY', `Every year on ${fmtDay(d, { day: 'numeric', month: 'long' })}`], ['CUSTOM', 'Custom…']];
  };
  const ruleKind = (r) => {
    if (!r) return 'none';
    const iv = r.interval || 1;
    if (iv !== 1) return 'CUSTOM';
    if (r.freq === 'DAILY' && !r.byday) return 'DAILY';
    if (r.freq === 'WEEKLY' && r.byday && r.byday.join() === 'MO,TU,WE,TH,FR') return 'WEEKDAYS';
    if (r.freq === 'WEEKLY' && (!r.byday || (r.byday.length === 1 && r.byday[0] === WEEKDAY_CODES[weekday(sDay())]))) return 'WEEKLY';
    if (r.freq === 'MONTHLY' && !r.byday && (!r.bymonthday || r.bymonthday[0] === civilFromDays(sDay())[2])) return 'MONTHLY_DAY';
    if (r.freq === 'MONTHLY' && r.byday && /^-1/.test(r.byday[0])) return 'MONTHLY_LAST';
    if (r.freq === 'MONTHLY' && r.byday && /^[1-5]/.test(r.byday[0])) return 'MONTHLY_NTH';
    if (r.freq === 'YEARLY') return 'YEARLY';
    return 'CUSTOM';
  };
  const repeat = h('select', { disabled: ro });
  const fillRepeat = (v) => { repeat.replaceChildren(...repeatOpts().map(([k, t]) => h('option', { value: k, selected: k === v }, t))); };
  fillRepeat(ruleKind(rule));
  // custom rule controls
  const cFreq = sel([['DAILY', 'days'], ['WEEKLY', 'weeks'], ['MONTHLY', 'months'], ['YEARLY', 'years']], rule ? rule.freq : 'WEEKLY', { disabled: ro });
  const cIv = h('input', { type: 'number', min: 1, max: 999, value: rule ? rule.interval || 1 : 1, style: { width: '80px' }, disabled: ro });
  let cDays = new Set(rule && rule.byday && rule.freq === 'WEEKLY' ? rule.byday : [WEEKDAY_CODES[weekday(s0.days)]]);
  const wdBox = h('div.weekdays', WEEKDAY_CODES.map((c, i) => { const b = h('button', { type: 'button', 'aria-pressed': String(cDays.has(c)), title: weekdayLong(i), disabled: ro, onclick: () => { cDays.has(c) ? cDays.delete(c) : cDays.add(c); b.setAttribute('aria-pressed', String(cDays.has(c))); } }, weekdayShort(i).slice(0, 2)); return b; }));
  const endsSel = sel([['never', 'Never'], ['until', 'On a date'], ['count', 'After a number of times']], rule && rule.until ? 'until' : rule && rule.count ? 'count' : 'never', { disabled: ro });
  const until = h('input', { type: 'date', value: rule && rule.until ? rule.until : '', disabled: ro });
  const count = h('input', { type: 'number', min: 1, max: 5000, value: rule && rule.count ? rule.count : 10, style: { width: '100px' }, disabled: ro });
  const custom = h('div', { style: { display: 'none', padding: '10px', background: 'var(--panel-2)', borderRadius: '8px', marginBottom: '12px' } },
    h('div.row', 'Every', cIv, cFreq), h('div', { style: { margin: '10px 0' } }, wdBox));
  const ends = h('div.row.wrap', { style: { marginBottom: '12px' } }, h('span.muted', 'Ends'), endsSel, until, count);
  const ruleText = h('div.hint', { style: { marginBottom: '12px' } });
  const buildRule = () => {
    const k = repeat.value, d = sDay();
    let r = null;
    if (k === 'DAILY') r = { freq: 'DAILY' };
    else if (k === 'WEEKDAYS') r = { freq: 'WEEKLY', byday: ['MO', 'TU', 'WE', 'TH', 'FR'] };
    else if (k === 'WEEKLY') r = { freq: 'WEEKLY', byday: [WEEKDAY_CODES[weekday(d)]] };
    else if (k === 'MONTHLY_DAY') r = { freq: 'MONTHLY', bymonthday: [civilFromDays(d)[2]] };
    else if (k === 'MONTHLY_NTH') r = { freq: 'MONTHLY', byday: [`${Math.ceil(civilFromDays(d)[2] / 7)}${WEEKDAY_CODES[weekday(d)]}`] };
    else if (k === 'MONTHLY_LAST') r = { freq: 'MONTHLY', byday: [`-1${WEEKDAY_CODES[weekday(d)]}`] };
    else if (k === 'YEARLY') r = { freq: 'YEARLY' };
    else if (k === 'CUSTOM') { r = { freq: cFreq.value, interval: Math.max(1, +cIv.value || 1) }; if (cFreq.value === 'WEEKLY' && cDays.size) r.byday = WEEKDAY_CODES.filter((c) => cDays.has(c)); }
    if (r && endsSel.value === 'until' && until.value) r.until = until.value;
    if (r && endsSel.value === 'count') r.count = Math.max(1, Math.min(5000, +count.value || 1));
    return r;
  };
  const refreshRepeat = () => {
    custom.style.display = repeat.value === 'CUSTOM' ? '' : 'none';
    wdBox.style.display = cFreq.value === 'WEEKLY' ? '' : 'none';
    ends.style.display = repeat.value === 'none' ? 'none' : '';
    until.style.display = endsSel.value === 'until' ? '' : 'none';
    count.style.display = endsSel.value === 'count' ? '' : 'none';
    ruleText.textContent = repeat.value === 'none' ? '' : describeRule(buildRule());
  };
  [repeat, cFreq, cIv, endsSel, until, count].forEach((x) => x.addEventListener('input', refreshRepeat));
  wdBox.addEventListener('click', refreshRepeat);
  sd.addEventListener('change', () => { const v = repeat.value; fillRepeat(v); refreshRepeat(); if ((parseLocal(ed.value) || { days: 0 }).days < sDay()) ed.value = sd.value; });
  const refreshAllDay = () => { st.style.display = et.style.display = allDay.checked ? 'none' : ''; tzSel.disabled = ro || allDay.checked; };
  allDay.addEventListener('change', () => { refreshAllDay(); busy.value = allDay.checked ? 'free' : 'busy'; });
  refreshAllDay(); refreshRepeat();

  // availability
  const fbBox = h('div');
  const findTime = async () => {
    const d = sDay(), tzv = tzSel.value;
    const from = wallToUtc(d, 7 * 60, tzv), to = wallToUtc(d, 21 * 60, tzv);
    fbBox.replaceChildren(h('div.small.muted', 'Asking the kernel for busy times…'));
    try {
      const uids = [...new Set([me.id, ...attendees])];
      const r = await S.direct('freebusy.query', { uids, from: isoFromMs(from), to: isoFromMs(to) }, { resync: false });
      const span = to - from;
      const sMs = allDay.checked ? null : wallToUtc(d, toMin(st.value), tzv), eMs = allDay.checked ? null : wallToUtc((parseLocal(ed.value) || { days: d }).days, toMin(et.value), tzv);
      fbBox.replaceChildren(h('div.small.muted', `${fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}, 07:00 to 21:00 (${tzv.replace(/_/g, ' ')}). Red is busy.`),
        ...uids.map((u) => h('div', { style: { marginTop: '6px' } }, h('div.small', S.member(u).name),
          h('div.fb', (r.busy[u] || []).map(([a, b]) => h('span.busy', { style: { left: ((Date.parse(a) - from) / span) * 100 + '%', width: ((Date.parse(b) - Date.parse(a)) / span) * 100 + '%' } })),
            sMs !== null ? h('span.mine', { style: { left: ((sMs - from) / span) * 100 + '%', width: Math.max(0.5, ((eMs - sMs) / span) * 100) + '%' } }) : null))),
        h('div.fb-scale', ['07', '09', '11', '13', '15', '17', '19', '21'].map((x) => h('span', x))));
    } catch (ex) { fbBox.replaceChildren(h('div.err', ex.message)); }
  };

  const remBox = h('div.pick', REMINDERS.map(([m, t]) => { const b = h('button.plain', { type: 'button', 'aria-pressed': String(reminders.has(m)), disabled: ro, onclick: () => { reminders.has(m) ? reminders.delete(m) : reminders.add(m); b.setAttribute('aria-pressed', String(reminders.has(m))); } }, t); return b; }));
  const mine = ev && (ev.attendees || []).find((a) => a.uid === me.id);
  const rsvp = mine && ev.by !== me.id ? h('div.panel', { style: { padding: '10px', boxShadow: 'none', background: 'var(--panel-2)' } },
    h('div.small.muted', 'Your answer to this invitation'),
    h('div.row', { style: { marginTop: '6px' } }, [['accepted', 'Yes'], ['tentative', 'Maybe'], ['declined', 'No']].map(([v, t]) =>
      button(t, async () => { try { await S.direct('event.rsvp', { id: ev.id, status: v }); showToast('Answer sent', 'ok'); close(); } catch (ex) { showToast(ex.message, 'error'); } }, { kind: mine.status === v ? 'active' : '' })))) : null;

  const attBox = memberPick(attendees, (v) => { attendees = v; });
  const attStatus = ev && (ev.attendees || []).length ? h('div.small.muted', { style: { marginTop: '6px' } }, ev.attendees.map((a) => `${S.member(a.uid).name}: ${({ accepted: 'yes', tentative: 'maybe', declined: 'no', 'needs-action': 'no answer yet' })[a.status]}`).join(' · ')) : null;

  const collect = () => {
    const tzv = allDay.checked ? (e.tz || tzUser) : tzSel.value;
    const sdv = parseLocal(sd.value), edv = parseLocal(ed.value);
    if (!sdv || !edv) { showToast('Please give a start and an end date.', 'warn'); return null; }
    const f = {
      title: title.value.trim(), calendar: cal.value, allDay: allDay.checked, tz: tzv,
      start: allDay.checked ? dateStr(sdv.days) : localStr(sdv.days, toMin(st.value), false),
      end: allDay.checked ? dateStr(edv.days + 1) : localStr(edv.days, toMin(et.value), false),
      location: loc.value, url: url.value, description: desc.value, busy: busy.value === 'busy', task: task.value || null, color,
      attendees: attendees.map((uid) => ({ uid })), reminders: [...reminders].sort((a, b) => a - b), rrule: buildRule(),
    };
    if (!f.title) { title.focus(); showToast('An event needs a title.', 'warn'); return null; }
    const a = parseLocal(f.start), b = parseLocal(f.end);
    if (b.days * 1440 + b.min <= a.days * 1440 + a.min) { showToast('The end must be after the start.', 'warn'); return null; }
    return f;
  };
  const save = async () => {
    const f = collect();
    if (!f) return;
    S.setPref('lastCalendar', f.calendar);
    if (isNew) { S.create('event', Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null && v !== ''))); close(); return; }
    const orig = { ...ev, start: occ ? occ.start : ev.start, end: occ ? occ.end : ev.end };
    const diff = Object.fromEntries(Object.entries(f).filter(([k, v]) => {
      if (k === 'attendees') return JSON.stringify(v.map((x) => x.uid).sort()) !== JSON.stringify((orig.attendees || []).map((x) => x.uid).sort());
      return JSON.stringify(v ?? null) !== JSON.stringify(orig[k] ?? (k === 'reminders' ? [] : k === 'busy' ? !orig.allDay : (k === 'location' || k === 'url' || k === 'description') ? '' : null));
    }));
    if (!Object.keys(diff).length) { close(); return; }
    if (ev.rrule && occ) {
      const scope = await choiceDialog('Save a repeating event', 'Which events should change?', [['this', 'This event'], ['following', 'This and following events'], ['all', 'All events']]);
      if (!scope) return;
      if (scope !== 'all') {
        delete diff.rrule; if (scope === 'following') diff.rrule = f.rrule;
        try { await S.direct('event.editOccurrence', { id: ev.id, occurrence: occ.key, scope, fields: diff }); close(); } catch (ex) { showToast(ex.message, 'error'); }
        return;
      }
      // all: the series keeps its own first date; only the time of day and the duration follow the change
      if ('start' in diff || 'end' in diff) {
        const ss = parseLocal(ev.start), os = parseLocal(occ.start), ns = parseLocal(f.start), ne = parseLocal(f.end);
        const shift = (ns.days - os.days) * 1440 + (ns.min - os.min);
        const durN = (ne.days - ns.days) * 1440 + (ne.min - ns.min);
        const startAbs = ss.days * 1440 + ss.min + shift;
        diff.start = localStr(Math.floor(startAbs / 1440), ((startAbs % 1440) + 1440) % 1440, f.allDay);
        const endAbs = startAbs + durN;
        diff.end = localStr(Math.floor(endAbs / 1440), ((endAbs % 1440) + 1440) % 1440, f.allDay);
      }
    }
    if ('rrule' in diff && !diff.rrule) diff.rrule = null;
    S.update('event', ev.id, diff);
    close();
  };
  const del = async () => {
    if (ev.rrule && occ) {
      const scope = await choiceDialog('Delete a repeating event', `“${ev.title}” repeats. Which events should be deleted?`, [['this', 'This event'], ['following', 'This and following events'], ['all', 'All events']]);
      if (!scope) return;
      if (scope === 'all') S.remove('event', ev.id);
      else if (scope === 'following' && occ.key === localStr(parseLocal(ev.start).days, parseLocal(ev.start).min, !!ev.allDay)) S.remove('event', ev.id);
      else { try { await S.direct('event.deleteOccurrence', { id: ev.id, occurrence: occ.key, scope }); } catch (ex) { showToast(ex.message, 'error'); return; } }
      close(); return;
    }
    if (await confirmDialog('Delete this event?', `“${ev.title}” will be removed for everyone.`, { ok: 'Delete', danger: true })) { S.remove('event', ev.id); close(); }
  };
  const when = occ ? fmtLongDay(parseLocal(occ.start).days) : null;
  const body = h('div.ed-body',
    occ ? h('div.chip', { style: { marginBottom: '10px' } }, icon('repeat', 12), `${describeRule(ev.rrule)} · this one: ${when}`) : null,
    rsvp,
    field('Calendar', cal),
    h('label.check', { style: { marginBottom: '10px' } }, allDay, 'All day'),
    h('div.grid2', field('Starts', h('div.row', sd, st)), field('Ends', h('div.row', ed, et))),
    field('Time zone', tzSel),
    field('Repeat', repeat), custom, ends, ruleText,
    field('Location', loc),
    h('div.sec-title', icon('users', 14), 'Invite members'), attBox, attStatus,
    h('div.row', { style: { margin: '8px 0' } }, button('Find a time', findTime, { kind: 'small', icon: 'clock' })), fbBox,
    h('div.sec-title', icon('bell', 14), 'Reminders before the start'), remBox,
    h('div.grid2', { style: { marginTop: '12px' } }, field('Availability', busy), field('Linked task', task)),
    field('Colour', h('div.row', colourPicker(color || (w.calendars[e.calendar] || {}).color, (c) => { color = c; }), button('Calendar\'s colour', () => { color = null; }, { kind: 'ghost small' }))),
    field('Web address', url),
    h('div.sec-title', 'Description'), desc,
    ev && !String(ev.id).startsWith('tmp_') ? commentsBlock('event', ev.id) : null,
    ev ? h('p.small.faint', `Organised by ${S.member(ev.by).name}`) : null);
  const canDelete = ev && !ro && (ev.by === me.id || S.can('admin'));
  const close = openLayer(h('div', { style: { display: 'contents' }, onkeydown: (k) => { if (k.key === 'Enter' && (k.metaKey || k.ctrlKey)) save(); } },
    h('div.ed-head', icon('calendar', 20), h('div.grow', title), button('', () => close(), { kind: 'ghost icon', icon: 'x', title: 'Close' })),
    body,
    h('div.ed-foot', canDelete ? button('Delete', del, { kind: 'ghost', icon: 'trash' }) : null, h('div.grow'),
      button(ro ? 'Close' : 'Cancel', () => close()), ro ? null : button(isNew ? 'Create event' : 'Save', save, { kind: 'primary' }))), { label: isNew ? 'New event' : 'Event' });
}
const toMin = (v) => { const [a, b] = (v || '00:00').split(':').map(Number); return a * 60 + b; };

// ── projects and calendars ─────────────────────────────────────────────────
export function openProjectEditor(p) {
  const w = S.ws(), isNew = !p, ro = readOnly();
  const x = p ? { ...p } : { name: '', description: '', color: '#2F6FED', status: 'active' };
  const name = h('input.title-in', { type: 'text', value: x.name, placeholder: 'Project name', disabled: ro, autofocus: isNew });
  const desc = h('textarea', { rows: 4, disabled: ro }, x.description || '');
  const status = sel([['active', 'Active'], ['on_hold', 'On hold'], ['done', 'Done'], ['archived', 'Archived']], x.status, { disabled: ro });
  const lead = sel([[null, 'No lead'], ...Object.entries(w.members).map(([u, m]) => [u, m.name])], x.lead, { disabled: ro });
  const start = h('input', { type: 'date', value: x.start || '', disabled: ro });
  const due = h('input', { type: 'date', value: x.due || '', disabled: ro });
  let color = x.color;
  const save = () => {
    if (!name.value.trim()) { name.focus(); return; }
    const f = { name: name.value.trim(), description: desc.value, status: status.value, lead: lead.value || null, start: start.value || null, due: due.value || null, color };
    if (isNew) { const made = S.create('project', Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null))); close(); go('project/' + made.id); }
    else { const diff = Object.fromEntries(Object.entries(f).filter(([k, v]) => (v ?? null) !== (p[k] ?? null))); if (Object.keys(diff).length) S.update('project', p.id, diff); close(); }
  };
  const del = async () => {
    const n = Object.values(w.tasks).filter((t) => t.project === p.id).length;
    if (await confirmDialog('Delete this project?', `“${p.name}” and its ${n} task${n === 1 ? '' : 's'} will be removed. Consider archiving it instead.`, { ok: 'Delete', danger: true })) { S.remove('project', p.id); close(); go('projects'); }
  };
  const close = openLayer(h('div', { style: { display: 'contents' } },
    h('div.ed-head', icon('folder', 20), h('div.grow', name), button('', () => close(), { kind: 'ghost icon', icon: 'x', title: 'Close' })),
    h('div.ed-body', h('div.grid2', field('Status', status), field('Lead', lead)), h('div.grid2', field('Start', start), field('Due', due)),
      field('Colour', colourPicker(color, (c) => { color = c; })), field('Description', desc), p ? commentsBlock('project', p.id) : null),
    h('div.ed-foot', p && !ro && (p.by === S.me().id || S.can('admin')) ? button('Delete', del, { kind: 'ghost', icon: 'trash' }) : null, h('div.grow'),
      button(ro ? 'Close' : 'Cancel', () => close()), ro ? null : button(isNew ? 'Create project' : 'Save', save, { kind: 'primary' }))), { label: 'Project' });
}

export function openCalendarEditor(c) {
  const w = S.ws(), isNew = !c;
  const name = h('input', { type: 'text', value: c ? c.name : '', placeholder: 'For example: Lectures', autofocus: true });
  const vis = sel([['team', 'Shared with the workspace'], ['private', 'Private: only I see its events; others see busy time']], c ? c.visibility : 'team');
  let color = c ? c.color : '#0EA5E9';
  const canEdit = !c || c.owner === S.me().id || S.can('admin');
  const close = openLayer(h('form.dialog-body', { onsubmit: async (e) => {
    e.preventDefault(); if (!name.value.trim() || !canEdit) return;
    if (isNew) S.create('calendar', { name: name.value.trim(), visibility: vis.value, color });
    else S.update('calendar', c.id, { name: name.value.trim(), visibility: vis.value, color });
    close();
  } },
  h('h2', isNew ? 'New calendar' : 'Calendar'), field('Name', name), field('Visibility', vis), field('Colour', colourPicker(color, (x) => { color = x; })),
  h('div.row.end', c && canEdit && Object.keys(w.calendars).length > 1 ? button('Delete', async () => {
    const n = Object.values(w.events).filter((e) => e.calendar === c.id).length;
    if (await confirmDialog('Delete this calendar?', `“${c.name}” and its ${n} event${n === 1 ? '' : 's'} will be removed.`, { ok: 'Delete', danger: true })) { S.remove('calendar', c.id); close(); }
  }, { kind: 'ghost', icon: 'trash' }) : null, h('div.grow'), button('Cancel', () => close()), canEdit ? button(isNew ? 'Create' : 'Save', null, { kind: 'primary', type: 'submit' }) : null)), { kind: 'dialog', label: 'Calendar' });
}
