// CCN Project Management · the calendar: month, week, day and agenda
// © Computational Classnotes · CC BY-NC-SA 4.0

import * as S from '../store.js';
import { h, icon, button, go, popMenu, choiceDialog, download, showToast } from '../ui.js';
import { occurrences } from '../recur.js';
import {
  parseLocal, localStr, dateStr, todayDays, wallToUtc, utcToWall, civilFromDays, daysFromCivil, startOfWeek, addMonths,
  fmtMonth, fmtDay, fmtTime, weekdayShort, weekday, DAY_MS,
} from '../dates.js';
import { openEventEditor, openTaskEditor } from './editors.js';

const narrow = () => window.matchMedia('(max-width: 860px)').matches;

/** Everything to draw between two days (inclusive), in the user's time zone. */
export function collect(fromDay, toDay) {
  const w = S.ws(), tz = S.tz(), hidden = S.hiddenCalendars(), uid = S.me().id;
  const fromMs = wallToUtc(fromDay, 0, tz), toMs = wallToUtc(toDay + 1, 0, tz);
  const out = [];
  for (const e of Object.values(w.events)) {
    if (hidden.has(e.calendar) || !w.calendars[e.calendar]) continue;
    const cal = w.calendars[e.calendar];
    const mine = (e.attendees || []).find((a) => a.uid === uid);
    for (const o of occurrences(e, fromMs, toMs)) {
      const color = e.color || cal.color;
      if (o.allDay) {
        const s = parseLocal(o.start).days, en = parseLocal(o.end).days;
        out.push({ kind: 'event', allDay: true, startDay: s, endDay: en - 1, color, o, e, status: mine && mine.status });
      } else {
        const a = utcToWall(o.startMs, tz), b = utcToWall(o.endMs - 1, tz);
        out.push({ kind: 'event', allDay: false, startDay: a.days, endDay: b.days, startMin: a.min, endMin: utcToWall(o.endMs, tz).min, startMs: o.startMs, endMs: o.endMs, color, o, e, status: mine && mine.status });
      }
    }
  }
  if (S.pref('showTasks', true)) {
    for (const t of Object.values(w.tasks)) {
      if (!t.due) continue;
      const d = parseLocal(t.due).days;
      if (d < fromDay || d > toDay) continue;
      const p = t.project && w.projects[t.project];
      out.push({ kind: 'task', allDay: true, startDay: d, endDay: d, color: p ? p.color : '#64748B', t });
    }
  }
  out.sort((x, y) => (x.allDay === y.allDay ? 0 : x.allDay ? -1 : 1) || (x.startMs || 0) - (y.startMs || 0) || (x.kind === 'task') - (y.kind === 'task'));
  return out;
}

function chip(it, { showTime = true } = {}) {
  if (it.kind === 'task') {
    return h('div.ev.task', { class: it.t.status === 'done' ? 'done' : '', style: { '--c': it.color }, title: it.t.title, draggable: S.can('member'),
      ondragstart: (ev) => ev.dataTransfer.setData('text/plain', JSON.stringify({ task: it.t.id, day: it.startDay })),
      onclick: (ev) => { ev.stopPropagation(); openTaskEditor(it.t); } },
    icon(it.t.status === 'done' ? 'check' : 'flag', 12), it.t.title);
  }
  const cls = [it.allDay ? 'allday' : 'timed', it.status === 'declined' ? 'declined' : '', it.e._pending ? 'pending' : ''].join(' ');
  return h('div.ev', { class: cls, style: { '--c': it.color }, title: `${it.e.title}${it.e.location ? ' · ' + it.e.location : ''}`, draggable: S.can('member'),
    ondragstart: (ev) => ev.dataTransfer.setData('text/plain', JSON.stringify({ event: it.e.id, key: it.o.key, day: it.startDay })),
    onclick: (ev) => { ev.stopPropagation(); openEventEditor(it.e, { occ: it.o }); } },
  !it.allDay && showTime ? h('span.t', fmtTime(it.startMin)) : null, it.e.rrule ? icon('repeat', 11) : null, it.e.title);
}

/** Moves an event occurrence or a task by whole days (from a drag in the month view). */
async function shiftByDays(data, toDay) {
  const w = S.ws();
  const delta = toDay - data.day;
  if (!delta) return;
  if (data.task) {
    const t = w.tasks[data.task];
    const f = { due: dateStr(parseLocal(t.due).days + delta) };
    if (t.start) f.start = dateStr(parseLocal(t.start).days + delta);
    S.update('task', t.id, f);
    return;
  }
  const e = w.events[data.event];
  if (!e) return;
  await changeTimes(e, data.key, (l) => ({ days: l.days + delta, min: l.min }));
}

/** Changes the start and end of an event or of one of its occurrences. mapLocal maps {days, min} in the event's zone. */
export async function changeTimes(e, key, mapLocal, mapEnd = mapLocal) {
  const all = !!e.allDay;
  const s = parseLocal(e.start), en = parseLocal(e.end);
  if (e.rrule) {
    const scope = await choiceDialog('Change a repeating event', `“${e.title}” repeats. Which events should change?`, [['this', 'This event'], ['following', 'This and following events'], ['all', 'All events']]);
    if (!scope) return;
    if (scope === 'all') {
      const k = parseLocal(key), dk = mapLocal(k);
      const shift = (l) => ({ days: l.days + (dk.days - k.days), min: l.min + (dk.min - k.min) });
      const ke = { days: k.days + (en.days - s.days), min: k.min + (en.min - s.min) };
      const de = mapEnd(norm(ke));
      const ns = norm(shift(s));
      const ne = norm({ days: ns.days + (de.days - norm(dk).days), min: ns.min + (de.min - norm(dk).min) });
      S.update('event', e.id, { start: localStr(ns.days, ns.min, all), end: localStr(ne.days, ne.min, all) });
      return;
    }
    const k = parseLocal(key);
    const ke = norm({ days: k.days + (en.days - s.days), min: k.min + (en.min - s.min) });
    const a = norm(mapLocal(k)), b = norm(mapEnd(ke));
    try {
      await S.direct('event.editOccurrence', { id: e.id, occurrence: key, scope, fields: { start: localStr(a.days, a.min, all), end: localStr(b.days, b.min, all) } });
    } catch (ex) { showToast(ex.message, 'error'); }
    return;
  }
  const a = norm(mapLocal(s)), b = norm(mapEnd(en));
  S.update('event', e.id, { start: localStr(a.days, a.min, all), end: localStr(b.days, b.min, all) });
}
const norm = (l) => ({ days: l.days + Math.floor(l.min / 1440), min: ((l.min % 1440) + 1440) % 1440 });

// ── the view ───────────────────────────────────────────────────────────────
export function renderCalendar(main, r) {
  const tz = S.tz();
  const view = ['month', 'week', 'day', 'agenda'].includes(r.args[0]) ? r.args[0] : S.pref('calView', narrow() ? 'agenda' : 'month');
  if (r.args[0] !== view) S.setPref('calView', view);
  const pl = r.args[1] && parseLocal(r.args[1]);
  const day = pl ? pl.days : todayDays(tz);
  const today = todayDays(tz);
  const [y, m] = civilFromDays(day);
  let title, prev, next;
  if (view === 'month') { title = fmtMonth(y, m); prev = daysFromCivil(...addMonths(y, m, -1), 1); next = daysFromCivil(...addMonths(y, m, 1), 1); }
  else if (view === 'week') {
    const s = startOfWeek(day, S.weekStart());
    title = `${fmtDay(s, { day: 'numeric', month: 'short' })} – ${fmtDay(s + 6, { day: 'numeric', month: 'short', year: 'numeric' })}`; prev = day - 7; next = day + 7;
  } else if (view === 'day') { title = fmtDay(day, { weekday: narrow() ? 'short' : 'long', day: 'numeric', month: 'long', year: 'numeric' }); prev = day - 1; next = day + 1; }
  else { title = `From ${fmtDay(day, { day: 'numeric', month: 'long' })}`; prev = day - 30; next = day + 30; }
  const to = (v, d) => go(`calendar/${v}/${dateStr(d)}`);
  const seg = h('div.seg', { role: 'group', 'aria-label': 'View' }, ['month', 'week', 'day', 'agenda'].map((v) =>
    h('button', { type: 'button', 'aria-pressed': String(v === view), onclick: () => to(v, day) }, v[0].toUpperCase() + v.slice(1))));
  const bar = h('div.toolbar',
    button('Today', () => to(view, today), { kind: 'small' }),
    button('', () => to(view, prev), { kind: 'ghost icon', icon: 'left', title: 'Previous' }),
    button('', () => to(view, next), { kind: 'ghost icon', icon: 'right', title: 'Next' }),
    h('h2', title), seg,
    button('', (e) => popMenu(e.currentTarget, [
      [S.pref('showTasks', true) ? 'Hide tasks with due dates' : 'Show tasks with due dates', () => S.setPref('showTasks', !S.pref('showTasks', true)), { icon: 'flag' }],
      ['Export to iCalendar (.ics)', exportIcs, { icon: 'download' }],
      S.can('member') ? ['Import an iCalendar file…', importIcs, { icon: 'upload' }] : null,
    ].filter(Boolean)), { kind: 'ghost icon', icon: 'more', title: 'More' }));
  main.append(bar);
  if (view === 'month') main.append(monthView(y, m, today));
  else if (view === 'agenda') main.append(agendaView(day, today));
  else main.append(timeGrid(view === 'week' ? startOfWeek(day, S.weekStart()) : day, view === 'week' ? 7 : 1, today, main));
}

function monthView(y, m, today) {
  const first = daysFromCivil(y, m, 1);
  const start = startOfWeek(first, S.weekStart());
  const items = collect(start, start + 41);
  const max = narrow() ? 3 : 4;
  const grid = h('div.month', { role: 'grid', 'aria-label': fmtMonth(y, m) });
  for (let i = 0; i < 7; i++) grid.append(h('div.dow', weekdayShort(weekday(start + i))));
  for (let d = start; d < start + 42; d++) {
    const mine = items.filter((it) => it.startDay <= d && it.endDay >= d);
    const cell = h('div.mday', {
      role: 'gridcell', class: `${civilFromDays(d)[1] !== m ? 'other' : ''} ${d === today ? 'today' : ''}`,
      onclick: (ev) => { if (ev.target === cell && S.can('member')) openEventEditor(null, { day: d }); },
      ondragover: (ev) => { ev.preventDefault(); cell.classList.add('drop'); }, ondragleave: () => cell.classList.remove('drop'),
      ondrop: (ev) => { ev.preventDefault(); cell.classList.remove('drop'); try { shiftByDays(JSON.parse(ev.dataTransfer.getData('text/plain')), d); } catch { /* not ours */ } },
    }, h('span.dnum', { onclick: () => go(`calendar/day/${dateStr(d)}`), title: fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' }) }, String(civilFromDays(d)[2])));
    mine.slice(0, mine.length > max ? max - 1 : max).forEach((it) => cell.append(chip(it)));
    if (mine.length > max) cell.append(h('div.more', { onclick: () => go(`calendar/day/${dateStr(d)}`) }, narrow() ? `+${mine.length - max + 1}` : `+${mine.length - max + 1} more`));
    grid.append(cell);
  }
  return grid;
}

function agendaView(from, today) {
  const span = 60;
  const items = collect(from, from + span);
  const box = h('div.agenda');
  let any = false;
  for (let d = from; d <= from + span; d++) {
    const mine = items.filter((it) => it.startDay <= d && it.endDay >= d);
    if (!mine.length && d !== today) continue;
    any = true;
    box.append(h('div.day', { class: d === today ? 'today' : '' },
      h('div.d', fmtDay(d, { weekday: 'short' }), h('b', String(civilFromDays(d)[2])), fmtDay(d, { month: 'short' })),
      h('div', mine.length ? mine.map((it) => agendaItem(it, d)) : h('div.muted.small', { style: { padding: '8px' } }, 'Nothing planned today.'))));
  }
  if (!any) box.append(h('div.empty', icon('calendar'), h('p', 'Nothing in the next two months.'), S.can('member') ? button('New event', () => openEventEditor(null, { day: from }), { kind: 'primary', icon: 'plus' }) : null));
  return box;
}

function agendaItem(it, d) {
  if (it.kind === 'task') {
    return h('div.item', { onclick: () => openTaskEditor(it.t), style: { '--c': it.color } }, h('span.bar'), h('span.when', 'Due'),
      h('div.grow', h('div', { style: { textDecoration: it.t.status === 'done' ? 'line-through' : '' } }, it.t.title), h('div.small.muted', 'Task' + (it.t.project && S.ws().projects[it.t.project] ? ' · ' + S.ws().projects[it.t.project].name : ''))));
  }
  const when = it.allDay ? 'All day' : `${d === it.startDay ? fmtTime(it.startMin) : '…'} – ${d === it.endDay ? fmtTime(it.endMin) : '…'}`;
  const cal = S.ws().calendars[it.e.calendar];
  return h('div.item', { onclick: () => openEventEditor(it.e, { occ: it.o }), style: { '--c': it.color, opacity: it.status === 'declined' ? '.55' : '' } }, h('span.bar'), h('span.when', when),
    h('div.grow', h('div', it.e.rrule ? icon('repeat', 12) : null, ' ', it.e.title),
      h('div.small.muted', [cal && cal.name, it.e.location, it.status && it.status !== 'accepted' ? ({ 'needs-action': 'Invitation: not yet answered', tentative: 'Tentative', declined: 'Declined' })[it.status] : null].filter(Boolean).join(' · '))));
}

// ── week and day: the time grid ────────────────────────────────────────────
function layout(blocks) {
  blocks.sort((a, b) => a.top - b.top || b.bottom - a.bottom);
  const clusters = [];
  let cur = [], end = -1;
  for (const b of blocks) { if (b.top >= end && cur.length) { clusters.push(cur); cur = []; } cur.push(b); end = Math.max(end, b.bottom); }
  if (cur.length) clusters.push(cur);
  for (const c of clusters) {
    const cols = [];
    for (const b of c) { let i = cols.findIndex((col) => col.at(-1).bottom <= b.top); if (i < 0) { cols.push([]); i = cols.length - 1; } cols[i].push(b); b.col = i; }
    for (const b of c) b.ncol = cols.length;
  }
  return blocks;
}

function timeGrid(start, n, today, main) {
  const tz = S.tz();
  const items = collect(start, start + n - 1);
  const hourPx = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hour')) || 48;
  const wrap = h('div.tgrid-wrap', { style: { '--cols': n } });
  const head = h('div.tgrid-head', h('div.small.faint', { style: { padding: '6px 4px', fontSize: '10px' } }, tz.split('/').pop().replace(/_/g, ' ')));
  const allRow = h('div.allday-row', h('div.lbl', 'all day'));
  const grid = h('div.tgrid');
  const hours = h('div.hours', Array.from({ length: 24 }, (_, i) => h('div', i ? `${String(i).padStart(2, '0')}:00` : '')));
  grid.append(hours);
  for (let i = 0; i < n; i++) {
    const d = start + i;
    head.append(h('div.dh', { class: d === today ? 'today' : '', onclick: () => go(`calendar/day/${dateStr(d)}`) }, weekdayShort(weekday(d)), h('b', String(civilFromDays(d)[2]))));
    const ad = h('div');
    items.filter((it) => it.allDay && it.startDay <= d && it.endDay >= d).forEach((it) => ad.append(chip(it)));
    allRow.append(ad);
    const col = h('div.dcol', { class: d === today ? 'today' : '', dataset: { day: d } });
    const blocks = [];
    for (const it of items) {
      if (it.allDay || it.startDay > d || it.endDay < d) continue;
      const top = it.startDay === d ? it.startMin : 0;
      const bottom = it.endDay === d && utcToWall(it.endMs, tz).days === d ? Math.max(it.endMin, top + 15) : 1440;
      blocks.push({ it, top, bottom });
    }
    for (const b of layout(blocks)) {
      const it = b.it;
      const el = h('div.blk', {
        class: it.status || '', style: { '--c': it.color, top: (b.top / 60) * hourPx + 'px', height: Math.max(18, ((b.bottom - b.top) / 60) * hourPx - 2) + 'px', left: `calc(${(b.col / b.ncol) * 100}% + 2px)`, width: `calc(${100 / b.ncol}% - 4px)` },
        title: `${it.e.title} · ${fmtTime(it.startMin)}–${fmtTime(it.endMin)}`,
      }, h('b', it.e.rrule ? '↻ ' : '', it.e.title), h('div.when', `${fmtTime(it.startMin)} – ${fmtTime(it.endMin)}`), it.e.location ? h('div.when', it.e.location) : null,
      S.can('member') ? h('div.grip') : null);
      attachBlockDrag(el, it, col, hourPx, grid);
      col.append(el);
    }
    if (d === today) {
      const now = utcToWall(Date.now(), tz).min;
      col.append(h('div.now-line', { style: { top: (now / 60) * hourPx + 'px' } }));
    }
    attachSelect(col, d, hourPx);
    grid.append(col);
  }
  wrap.append(head, allRow, grid);
  const first = items.filter((it) => !it.allDay).reduce((mn, it) => Math.min(mn, it.startMin), 8 * 60);
  main.dataset.initialScroll = String(Math.max(0, (Math.min(first, 8 * 60) / 60) * hourPx - 8));
  return wrap;
}

const snap = (min, step = 15) => Math.round(min / step) * step;
function minAt(col, y, hourPx) { const r = col.getBoundingClientRect(); return Math.max(0, Math.min(1440, ((y - r.top) / hourPx) * 60)); }

function attachSelect(col, d, hourPx) {
  if (!S.can('member')) return;
  col.addEventListener('pointerdown', (ev) => {
    if (ev.target !== col || ev.button !== 0) return;
    const pointer = ev.pointerType;
    const a = snap(minAt(col, ev.clientY, hourPx), pointer === 'touch' ? 30 : 15);
    let b = a, moved = false, box = null;
    const startY = ev.clientY;
    if (pointer !== 'touch') col.setPointerCapture(ev.pointerId);
    const move = (e2) => {
      if (Math.abs(e2.clientY - startY) < 6 && !moved) return;
      if (pointer === 'touch') return; // on touch screens, a drag scrolls; a tap makes a one-hour event
      moved = true;
      b = snap(minAt(col, e2.clientY, hourPx));
      const lo = Math.min(a, b), hi = Math.max(a, b, lo + 15);
      if (!box) { box = h('div.sel-box'); col.append(box); }
      Object.assign(box.style, { top: (lo / 60) * hourPx + 'px', height: ((hi - lo) / 60) * hourPx + 'px' });
      box.textContent = `${fmtTime(lo)} – ${fmtTime(hi)}`;
    };
    const up = (e2) => {
      col.removeEventListener('pointermove', move); col.removeEventListener('pointerup', up); col.removeEventListener('pointercancel', cancel);
      if (box) box.remove();
      if (pointer === 'touch' && Math.abs(e2.clientY - startY) > 10) return;
      const lo = moved ? Math.min(a, b) : a, hi = moved ? Math.max(a, b, lo + 15) : a + 60;
      openEventEditor(null, { day: d, startMin: lo, endMin: Math.min(hi, 1440) });
    };
    const cancel = () => { col.removeEventListener('pointermove', move); col.removeEventListener('pointerup', up); if (box) box.remove(); };
    col.addEventListener('pointermove', move); col.addEventListener('pointerup', up); col.addEventListener('pointercancel', cancel);
  });
}

function attachBlockDrag(el, it, col, hourPx, grid) {
  el.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    ev.stopPropagation();
    const resizing = ev.target.classList.contains('grip');
    const canEdit = S.can('member');
    const sx = ev.clientX, sy = ev.clientY;
    let dragging = false, dMin = 0, dDay = 0;
    const touch = ev.pointerType === 'touch';
    let longPress = touch ? setTimeout(() => { dragging = true; el.classList.add('dragging'); navigator.vibrate?.(10); }, 450) : null;
    el.setPointerCapture(ev.pointerId);
    const cols = [...grid.querySelectorAll('.dcol')];
    const move = (e2) => {
      if (!canEdit) return;
      const dx = e2.clientX - sx, dy = e2.clientY - sy;
      if (!dragging) { if (touch) { if (Math.hypot(dx, dy) > 8) { clearTimeout(longPress); longPress = null; } return; } if (Math.hypot(dx, dy) < 5) return; dragging = true; el.classList.add('dragging'); }
      e2.preventDefault();
      dMin = snap((dy / hourPx) * 60);
      if (!resizing) {
        const target = cols.find((c) => { const r = c.getBoundingClientRect(); return e2.clientX >= r.left && e2.clientX < r.right; });
        dDay = target ? +target.dataset.day - +col.dataset.day : 0;
        el.style.transform = `translate(${target ? target.getBoundingClientRect().left - col.getBoundingClientRect().left : 0}px, ${(dMin / 60) * hourPx}px)`;
      } else {
        el.style.height = Math.max(18, ((Math.max(15, it.endMin - it.startMin + dMin)) / 60) * hourPx - 2) + 'px';
      }
    };
    const up = async () => {
      clearTimeout(longPress);
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      if (!dragging) { openEventEditor(it.e, { occ: it.o }); return; }
      el.classList.remove('dragging');
      if (!dMin && !dDay) { el.style.transform = ''; return; }
      const deltaMs = (dDay * 1440 + (resizing ? 0 : dMin)) * 60000;
      const endDelta = (dDay * 1440 + dMin) * 60000;
      const etz = it.e.tz || 'UTC';
      // move in absolute time, then read the wall clock in the event's own zone
      const via = (deltaOfMs) => (l) => { const ms = wallToUtc(l.days, l.min, etz) + deltaOfMs; return utcToWall(ms, etz); };
      await changeTimes(it.e, it.o.key, via(deltaMs), via(resizing ? dMin * 60000 : endDelta));
      window.dispatchEvent(new Event('ccnpm:render'));
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
}

// ── iCalendar ──────────────────────────────────────────────────────────────
async function exportIcs() {
  try {
    const d = await S.direct('ics.export', {}, { resync: false });
    download(d.filename, d.ics);
    showToast('Calendar exported', 'ok');
  } catch (e) { showToast(e.message, 'error'); }
}

export function importIcs() {
  const w = S.ws();
  const cals = Object.values(w.calendars);
  const input = h('input', { type: 'file', accept: '.ics,text/calendar' });
  input.addEventListener('change', async () => {
    const f = input.files[0];
    if (!f) return;
    if (f.size > 2e6) { showToast('The file is larger than 2 MB.', 'error'); return; }
    const pick = cals.length === 1 ? cals[0].id : await choiceDialog('Import into which calendar?', f.name, cals.map((c) => [c.id, c.name]));
    if (!pick) return;
    try {
      const r = await S.direct('ics.import', { calendar: pick, ics: await f.text() });
      showToast(`Imported: ${r.created} new, ${r.updated} updated${r.skipped ? `, ${r.skipped} skipped` : ''}.`, 'ok');
    } catch (e) { showToast(e.message, 'error'); }
  });
  input.click();
}
export { DAY_MS };
