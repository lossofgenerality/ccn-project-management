// CCN Project Management · tasks: board, list, timeline and projects
// © Computational Classnotes · CC BY-NC-SA 4.0

import * as S from '../store.js';
import { h, icon, button, avatar, go, popMenu } from '../ui.js';
import { parseLocal, dateStr, todayDays, relativeDue, fmtDay, civilFromDays, weekday, fmtMonth, daysFromCivil } from '../dates.js';
import { openTaskEditor, openProjectEditor, STATUS, PRIORITY } from './editors.js';

const COLS = [['todo', 'To do', '#94A3B8'], ['doing', 'In progress', '#2F6FED'], ['review', 'In review', '#9333EA'], ['done', 'Done', '#16A34A']];

/** The filter bar shared by the task views, and the tasks it lets through. */
function filters(scope, fixedProject = null) {
  const w = S.ws();
  const proj = fixedProject || S.pref(scope + '.project', '');
  const who = S.pref(scope + '.who', '');
  const lab = S.pref(scope + '.label', '');
  const q = S.pref(scope + '.q', '');
  const tasks = Object.values(w.tasks).filter((t) =>
    (!proj || (proj === 'inbox' ? !t.project : t.project === proj)) &&
    (!who || (who === 'me' ? t.assignees.includes(S.me().id) : who === 'none' ? !t.assignees.length : t.assignees.includes(who))) &&
    (!lab || (t.labels || []).includes(lab)) &&
    (!q || t.title.toLowerCase().includes(q.toLowerCase())));
  const select = (key, value, opts) => h('select', { style: { width: 'auto', height: '32px' }, onchange: (e) => S.setPref(scope + '.' + key, e.target.value) },
    opts.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
  const qIn = h('input', { type: 'search', placeholder: 'Filter', value: q, style: { width: '150px', height: '32px' } });
  qIn.addEventListener('change', () => S.setPref(scope + '.q', qIn.value));
  const bar = [
    fixedProject ? null : select('project', proj, [['', 'All projects'], ['inbox', 'No project'], ...Object.values(w.projects).filter((p) => p.status !== 'archived').map((p) => [p.id, p.name])]),
    select('who', who, [['', 'Everyone'], ['me', 'Assigned to me'], ['none', 'Unassigned'], ...Object.entries(w.members).map(([u, m]) => [u, m.name])]),
    Object.keys(w.labels).length ? select('label', lab, [['', 'Any label'], ...Object.values(w.labels).map((l) => [l.id, l.name])]) : null,
    h('span.wide-only', qIn),
  ];
  return { tasks, bar };
}

function dueBadge(t) {
  if (!t.due) return null;
  const d = parseLocal(t.due).days, today = todayDays(S.tz());
  return h('span.due', { class: d < today && t.status !== 'done' ? 'over' : '' }, icon('clock', 12), ' ', relativeDue(d, today));
}

function card(t, onDrag) {
  const w = S.ws(), p = t.project && w.projects[t.project];
  const chk = (t.checklist || []).length ? `${t.checklist.filter((c) => c.done).length}/${t.checklist.length}` : null;
  const comments = Object.values(w.comments).filter((c) => c.target && c.target.id === t.id).length;
  const el = h('div.card', { draggable: S.can('member'), dataset: { id: t.id }, tabindex: 0, onclick: () => openTaskEditor(t), onkeydown: (e) => { if (e.key === 'Enter') openTaskEditor(t); } },
    p ? h('div.proj', { style: { '--c': p.color } }, h('i'), p.name) : null,
    (t.labels || []).length ? h('div.labels', t.labels.map((l) => w.labels[l] ? h('span.lab', { style: { '--c': w.labels[l].color }, title: w.labels[l].name }) : null)) : null,
    h('div.title', t.milestone ? icon('diamond', 12) : null, ' ', t.title),
    h('div.meta', t.priority !== 'none' ? h(`span.prio.${t.priority}`, t.priority) : null, dueBadge(t),
      chk ? h('span', icon('check', 12), ' ', chk) : null, comments ? h('span', icon('comment', 12), ' ', comments) : null,
      h('span.grow'), h('span.avatars', t.assignees.slice(0, 3).map((u) => avatar(S.member(u), 22)))));
  if (onDrag) onDrag(el, t);
  return el;
}

// ── board ──────────────────────────────────────────────────────────────────
export function renderBoard(main, r, fixedProject = null) {
  const { tasks, bar } = filters('board', fixedProject);
  main.append(h('div.toolbar', h('h2.dup', 'Board'), ...bar, h('div.grow'), S.can('member') ? button('New task', () => openTaskEditor(null, { project: fixedProject || undefined }), { kind: 'primary small', icon: 'plus' }) : null));
  const board = h('div.board');
  let dragId = null;
  for (const [st, label, colr] of COLS) {
    const list = tasks.filter((t) => t.status === st).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const col = h('section.col', { dataset: { status: st }, 'aria-label': label },
      h('div.col-head', { style: { '--c': colr } }, h('i'), label, h('span.n', String(list.length))));
    if (S.can('member') && st !== 'done') {
      const qa = h('input', { type: 'text', placeholder: '+ Add a task', 'aria-label': `Add a task to ${label}` });
      qa.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && qa.value.trim()) {
          const top = list.length ? (list[0].order ?? 0) - 1 : 1;
          S.create('task', { title: qa.value.trim(), status: st, order: top, ...(fixedProject || (S.pref('board.project', '') && S.pref('board.project', '') !== 'inbox') ? { project: fixedProject || S.pref('board.project', '') } : {}) });
          setTimeout(() => { const n = document.querySelector(`.col[data-status="${st}"] input`); if (n) n.focus(); }, 30);
        }
      });
      col.append(h('div.quick-add', qa));
    }
    list.forEach((t) => col.append(card(t, (el) => {
      el.addEventListener('dragstart', (e) => { dragId = t.id; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); });
      el.addEventListener('dragend', () => { el.classList.remove('dragging'); document.querySelectorAll('.drop-mark').forEach((m) => m.remove()); });
    })));
    if (!list.length) col.append(h('div.small.faint', { style: { padding: '8px' } }, st === 'done' ? 'Finished tasks appear here.' : 'Nothing here.'));
    // drop: work out the position from the pointer, then give the task an order between its new neighbours
    col.addEventListener('dragover', (e) => {
      if (!dragId) return; e.preventDefault(); col.classList.add('drop');
      document.querySelectorAll('.drop-mark').forEach((m) => m.remove());
      const after = [...col.querySelectorAll('.card:not(.dragging)')].find((c) => e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
      const mark = h('div.drop-mark'); after ? col.insertBefore(mark, after) : col.append(mark);
    });
    col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) { col.classList.remove('drop'); document.querySelectorAll('.drop-mark').forEach((m) => m.remove()); } });
    col.addEventListener('drop', (e) => {
      e.preventDefault(); col.classList.remove('drop');
      const mark = col.querySelector('.drop-mark');
      const cards = [...col.querySelectorAll('.card, .drop-mark')].filter((c) => c === mark || c.dataset.id !== dragId);
      const i = cards.indexOf(mark);
      document.querySelectorAll('.drop-mark').forEach((m) => m.remove());
      const w = S.ws();
      const ord = (el) => (el && el.dataset.id && w.tasks[el.dataset.id] ? w.tasks[el.dataset.id].order ?? 0 : null);
      const before = ord(cards[i - 1]), after = ord(cards[i + 1]);
      const order = before === null && after === null ? 1 : before === null ? after - 1 : after === null ? before + 1 : (before + after) / 2;
      const id = dragId; dragId = null;
      if (id) S.reorder([{ id: S.resolveId(id), status: st, order }]);
    });
    board.append(col);
  }
  main.append(board);
}

// ── list ───────────────────────────────────────────────────────────────────
export function renderList(main, r) {
  const w = S.ws();
  const { tasks, bar } = filters('list');
  const sort = S.pref('list.sort', 'due');
  const showDone = S.pref('list.done', false);
  const PR = { urgent: 0, high: 1, medium: 2, low: 3, none: 4 };
  const cmp = {
    due: (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || PR[a.priority] - PR[b.priority],
    priority: (a, b) => PR[a.priority] - PR[b.priority] || (a.due || '9999').localeCompare(b.due || '9999'),
    title: (a, b) => a.title.localeCompare(b.title),
    status: (a, b) => COLS.findIndex((c) => c[0] === a.status) - COLS.findIndex((c) => c[0] === b.status),
  }[sort];
  const shown = tasks.filter((t) => showDone || t.status !== 'done').sort(cmp);
  main.append(h('div.toolbar', h('h2.dup', 'Tasks'), ...bar,
    h('label.check.small', h('input', { type: 'checkbox', checked: showDone, onchange: (e) => S.setPref('list.done', e.target.checked) }), 'Show finished'),
    h('div.grow'), S.can('member') ? button('New task', () => openTaskEditor(null), { kind: 'primary small', icon: 'plus' }) : null));
  const groups = new Map();
  for (const t of shown) { const k = t.project || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  const th = (key, label, cls = '') => h('th', { class: cls, onclick: () => S.setPref('list.sort', key), 'aria-sort': sort === key ? 'ascending' : null }, label, sort === key ? ' ↓' : '');
  const table = h('table.tlist', h('thead', h('tr', h('th', { style: { width: '36px' } }), th('title', 'Task'), h('th.hide-s', 'Assignees'), th('due', 'Due'), th('priority', 'Priority', 'hide-s'), th('status', 'Status', 'hide-s'))));
  const tb = h('tbody');
  const order = [...groups.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : (w.projects[a] ? w.projects[a].name : '').localeCompare(w.projects[b] ? w.projects[b].name : '')));
  for (const k of order) {
    const p = w.projects[k];
    tb.append(h('tr.grp', h('td', { colspan: 6 }, p ? h('span', { style: { color: p.color } }, '■ ') : icon('inbox', 14), ' ', p ? p.name : 'No project', h('span.faint', ` · ${groups.get(k).length}`))));
    for (const t of groups.get(k)) {
      const done = t.status === 'done';
      tb.append(h('tr.t', { class: done ? 'done' : '', onclick: () => openTaskEditor(t) },
        h('td', h('button.tick', { type: 'button', class: done ? 'on' : '', 'aria-label': done ? 'Mark as not done' : 'Mark as done', disabled: !S.can('member'), onclick: (e) => { e.stopPropagation(); S.update('task', t.id, { status: done ? 'todo' : 'done' }); } }, icon('check'))),
        h('td', h('span.ttl', t.milestone ? '◆ ' : '', t.title), (t.checklist || []).length ? h('span.faint.small', ` · ${t.checklist.filter((c) => c.done).length}/${t.checklist.length}`) : null),
        h('td.hide-s', h('span.avatars', t.assignees.map((u) => avatar(S.member(u), 22)))),
        h('td', dueBadge(t) || h('span.faint', '—')),
        h('td.hide-s', t.priority !== 'none' ? h(`span.prio.${t.priority}`, t.priority) : h('span.faint', '—')),
        h('td.hide-s', (STATUS.find((s) => s[0] === t.status) || [])[1])));
    }
  }
  if (!shown.length) main.append(h('div.empty', icon('list'), h('p', 'No tasks match.'), S.can('member') ? button('New task', () => openTaskEditor(null), { kind: 'primary', icon: 'plus' }) : null));
  else { table.append(tb); main.append(h('div.page', table)); }
}

// ── timeline (Gantt) ───────────────────────────────────────────────────────
export function renderTimeline(main, r, fixedProject = null) {
  const w = S.ws(), today = todayDays(S.tz());
  const { tasks, bar } = filters('timeline', fixedProject);
  const zoom = S.pref('timeline.zoom', 'week');
  const px = { day: 40, week: 18, month: 6 }[zoom];
  const dated = tasks.filter((t) => t.due || t.start);
  const span = (t) => { const s = parseLocal(t.start || t.due).days, e = parseLocal(t.due || t.start).days; return [Math.min(s, e), Math.max(s, e)]; };
  let lo = today - 7, hi = today + 56;
  for (const t of dated) { const [a, b] = span(t); lo = Math.min(lo, a - 3); hi = Math.max(hi, b + 7); }
  for (const p of Object.values(w.projects)) { if (p.start) lo = Math.min(lo, parseLocal(p.start).days - 3); if (p.due) hi = Math.max(hi, parseLocal(p.due).days + 7); }
  if (zoom !== 'day') lo -= ((weekday(lo) - (S.weekStart() - 1)) + 7) % 7;
  const seg = h('div.seg', ['day', 'week', 'month'].map((z) => h('button', { type: 'button', 'aria-pressed': String(z === zoom), onclick: () => S.setPref('timeline.zoom', z) }, z[0].toUpperCase() + z.slice(1))));
  main.append(h('div.toolbar', h('h2.dup', 'Timeline'), ...bar, h('div.grow'), seg, button('Today', () => { const g = document.querySelector('.gantt-right'); if (g) g.scrollLeft = (today - lo) * px - 120; }, { kind: 'small' })));
  const groups = new Map();
  for (const t of dated.sort((a, b) => span(a)[0] - span(b)[0])) { const k = t.project || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  const left = h('div.gantt-left', h('div.hdr'));
  const width = (hi - lo + 1) * px;
  const inner = h('div.inner', { style: { width: width + 'px' } });
  const right = h('div.gantt-right', inner);
  const head = h('div.hdr', { style: { width: width + 'px' } });
  inner.append(head);
  for (let d = lo; d <= hi; d++) {
    const [, mo, dd] = civilFromDays(d);
    if (dd === 1 || d === lo) head.append(h('span.ghead.m', { style: { left: (d - lo) * px + 'px' } }, fmtMonth(civilFromDays(d)[0], mo)));
    if (zoom === 'day' || (zoom === 'week' && weekday(d) === (S.weekStart() - 1) % 7)) head.append(h('span.ghead.d', { style: { left: (d - lo) * px + 'px' } }, zoom === 'day' ? `${['M', 'T', 'W', 'T', 'F', 'S', 'S'][weekday(d)]} ${dd}` : String(dd)));
  }
  const body = h('div', { style: { position: 'relative' } });
  inner.append(body);
  const rows = [];
  for (const [k, list] of groups) {
    const p = w.projects[k];
    left.append(h('div.r.g', { onclick: () => p && go('project/' + p.id) }, h('span', { style: { color: p ? p.color : 'var(--faint)' } }, '■'), p ? p.name : 'No project'));
    rows.push({ group: true, p });
    for (const t of list) { left.append(h('div.r', { onclick: () => openTaskEditor(t), title: t.title }, t.status === 'done' ? icon('check', 14) : null, h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, t.title))); rows.push({ t }); }
  }
  const rowH = 36, H = rows.length * rowH;
  for (let d = lo; d <= hi; d++) {
    const cls = [weekday(d) >= 5 && zoom !== 'month' ? 'wkend' : '', d === today ? 'today' : ''].join(' ');
    if (cls.trim() || zoom === 'day' || (zoom === 'week' && weekday(d) === (S.weekStart() - 1) % 7) || (zoom === 'month' && civilFromDays(d)[2] === 1))
      body.append(h('div.gday', { class: cls, style: { left: (d - lo) * px + 'px', width: (cls.includes('wkend') ? px : 0) + 'px', height: H + 'px' } }));
  }
  const pos = new Map();
  rows.forEach((row, i) => {
    const top = i * rowH;
    body.append(h('div.r', { class: row.group ? 'g' : '', style: { position: 'absolute', top: top + 'px', left: 0, width: width + 'px', height: rowH + 'px', pointerEvents: 'none' } }));
    if (row.group) {
      if (row.p && row.p.start && row.p.due) {
        const a = parseLocal(row.p.start).days, b = parseLocal(row.p.due).days;
        body.append(h('div', { style: { position: 'absolute', top: top + 15 + 'px', left: (a - lo) * px + 'px', width: (b - a + 1) * px + 'px', height: '6px', borderRadius: '3px', background: row.p.color, opacity: '.45' }, title: `${row.p.name}: ${row.p.start} to ${row.p.due}` }));
      }
      return;
    }
    const t = row.t, [a, b] = span(t), p = t.project && w.projects[t.project], c = p ? p.color : '#64748B';
    if (t.milestone) {
      const el = h('div.gms', { style: { '--c': c, top: top + 10 + 'px', left: (b - lo) * px + px / 2 - 8 + 'px' }, title: `${t.title} · ${t.due}`, onclick: () => openTaskEditor(t) });
      body.append(el); pos.set(t.id, { x1: (b - lo) * px + px / 2 - 8, x2: (b - lo) * px + px / 2 + 8, y: top + rowH / 2 });
      return;
    }
    const prog = t.status === 'done' ? 100 : (t.checklist || []).length ? (100 * t.checklist.filter((x) => x.done).length) / t.checklist.length : t.status === 'review' ? 80 : t.status === 'doing' ? 40 : 0;
    const el = h('div.gbar', { class: t.status === 'done' ? 'done' : '', style: { '--c': c, top: top + 7 + 'px', left: (a - lo) * px + 1 + 'px', width: Math.max(px - 2, (b - a + 1) * px - 2) + 'px' }, title: `${t.title} · ${t.start || t.due} to ${t.due || t.start}` },
      h('span.prog', { style: { width: prog + '%' } }), h('span', { style: { position: 'relative' } }, (b - a + 1) * px > 60 ? t.title : ''));
    attachBarDrag(el, t, px, a, b);
    body.append(el);
    pos.set(t.id, { x1: (a - lo) * px, x2: (b - lo + 1) * px, y: top + rowH / 2 });
  });
  // dependencies: an arrow from the end of each prerequisite to the start of the task
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('garrows'); svg.setAttribute('width', width); svg.setAttribute('height', H);
  for (const row of rows) {
    if (!row.t) continue;
    for (const dep of row.t.dependsOn || []) {
      const A = pos.get(dep), B = pos.get(row.t.id);
      if (!A || !B) continue;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const mx = Math.max(A.x2 + 8, B.x1 - 8);
      p.setAttribute('d', `M${A.x2} ${A.y} H${mx} V${B.y} H${B.x1 - 2} m-5 -4 l5 4 l-5 4`);
      svg.appendChild(p);
    }
  }
  body.append(svg);
  body.style.height = H + 'px';
  if (!rows.length) { main.append(h('div.empty', icon('timeline'), h('p', 'Tasks with a start or a due date appear here.'))); return; }
  main.append(h('div.gantt', left, right));
  requestAnimationFrame(() => { if (!right.dataset.scrolled) { right.scrollLeft = Math.max(0, (today - lo) * px - 120); right.dataset.scrolled = '1'; } });
}

function attachBarDrag(el, t, px, a, b) {
  if (!S.can('member')) return;
  el.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const r = el.getBoundingClientRect();
    const mode = ev.clientX > r.right - 8 ? 'end' : ev.clientX < r.left + 8 ? 'start' : 'move';
    const sx = ev.clientX; let moved = 0;
    el.setPointerCapture(ev.pointerId);
    const left0 = parseFloat(el.style.left), w0 = parseFloat(el.style.width);
    const move = (e) => {
      moved = Math.round((e.clientX - sx) / px);
      if (mode === 'move') el.style.left = left0 + moved * px + 'px';
      else if (mode === 'end') el.style.width = Math.max(px - 2, w0 + moved * px) + 'px';
      else { el.style.left = left0 + moved * px + 'px'; el.style.width = Math.max(px - 2, w0 - moved * px) + 'px'; }
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up);
      if (Math.abs(sx - (sx + moved * px)) < 1 && moved === 0) { openTaskEditor(t); return; }
      const f = {};
      if (mode !== 'end') f.start = dateStr(Math.min(a + moved, mode === 'start' ? b : b + moved));
      if (mode !== 'start') f.due = dateStr(Math.max(b + moved, mode === 'end' ? a : a + moved));
      if (mode === 'move' && !t.start) delete f.start;
      S.update('task', t.id, f);
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
  });
}

// ── projects ───────────────────────────────────────────────────────────────
export function renderProjects(main, r) {
  const w = S.ws();
  if (r.name === 'project') {
    const p = w.projects[S.resolveId(r.args[0])];
    if (!p) { main.append(h('div.empty', h('p', 'This project no longer exists.'), button('All projects', () => go('projects')))); return; }
    const sub = r.args[1] || 'board';
    const tasks = Object.values(w.tasks).filter((t) => t.project === p.id);
    const done = tasks.filter((t) => t.status === 'done').length;
    main.append(h('div.toolbar', { style: { borderTop: `4px solid ${p.color}` } },
      h('h2', p.name), h('span.chip', ({ active: 'Active', on_hold: 'On hold', done: 'Done', archived: 'Archived' })[p.status]),
      p.lead ? h('span.row.small', avatar(S.member(p.lead), 22), S.member(p.lead).name) : null,
      p.due ? h('span.chip', icon('flag', 12), 'Due ', fmtDay(parseLocal(p.due).days, { day: 'numeric', month: 'short', year: 'numeric' })) : null,
      h('span.small.muted', `${done} of ${tasks.length} done`),
      h('div.grow'),
      h('div.seg', [['board', 'Board'], ['timeline', 'Timeline']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === sub), onclick: () => go(`project/${p.id}/${k}`) }, t))),
      button('Details', () => openProjectEditor(p), { kind: 'small', icon: 'more' })));
    if (p.description) main.append(h('p.muted', { style: { padding: '8px 16px 0', margin: 0, whiteSpace: 'pre-wrap' } }, p.description));
    const inner = h('div');
    (sub === 'timeline' ? renderTimeline : renderBoard)(inner, r, p.id);
    inner.querySelector('.toolbar').style.position = 'static';
    main.append(...inner.childNodes);
    return;
  }
  const showArch = S.pref('projects.archived', false);
  const list = Object.values(w.projects).filter((p) => showArch || p.status !== 'archived').sort((a, b) => a.name.localeCompare(b.name));
  main.append(h('div.toolbar', h('h2.dup', 'Projects'), h('label.check.small', h('input', { type: 'checkbox', checked: showArch, onchange: (e) => S.setPref('projects.archived', e.target.checked) }), 'Show archived'),
    h('div.grow'), S.can('member') ? button('New project', () => openProjectEditor(null), { kind: 'primary small', icon: 'plus' }) : null));
  if (!list.length) { main.append(h('div.empty', icon('folder'), h('p', 'No projects yet. A project gathers tasks with a lead, dates and a status.'), S.can('member') ? button('New project', () => openProjectEditor(null), { kind: 'primary', icon: 'plus' }) : null)); return; }
  const today = todayDays(S.tz());
  main.append(h('div.page', h('div.cards', list.map((p) => {
    const ts = Object.values(w.tasks).filter((t) => t.project === p.id);
    const done = ts.filter((t) => t.status === 'done').length;
    const over = ts.filter((t) => t.due && t.status !== 'done' && parseLocal(t.due).days < today).length;
    const people = [...new Set(ts.flatMap((t) => t.assignees))];
    return h('div.pcard', { style: { '--c': p.color }, tabindex: 0, onclick: () => go('project/' + p.id), onkeydown: (e) => { if (e.key === 'Enter') go('project/' + p.id); } },
      h('div.row.between', h('h3', p.name), h('span.chip', ({ active: 'Active', on_hold: 'On hold', done: 'Done', archived: 'Archived' })[p.status])),
      p.description ? h('div.small.muted', { style: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, p.description) : null,
      h('div.progress', h('i', { style: { width: (ts.length ? (100 * done) / ts.length : 0) + '%' } })),
      h('div.row.small.muted', `${done}/${ts.length} tasks done`, over ? h('span', { style: { color: 'var(--danger)' } }, `· ${over} overdue`) : null, h('div.grow'),
        p.due ? h('span', icon('flag', 12), ' ', fmtDay(parseLocal(p.due).days, { day: 'numeric', month: 'short' })) : null),
      h('div.row', p.lead ? h('span.row.small', avatar(S.member(p.lead), 22), 'Lead: ', S.member(p.lead).name) : h('span.small.faint', 'No lead'), h('div.grow'), h('span.avatars', people.slice(0, 5).map((u) => avatar(S.member(u), 22)))));
  }))));
}
