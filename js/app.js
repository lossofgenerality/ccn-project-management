// CCN Project Management · the shell: sign-in, navigation, routes
// © Computational Classnotes · CC BY-NC-SA 4.0
// By Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory

import * as S from './store.js';
import { h, icon, button, avatar, showToast, popMenu, openLayer, closeAllLayers, field } from './ui.js';
import { VERSION, APP_BUILD, UPDATED, COPYRIGHT } from './config.js';
import { renderCalendar } from './views/calendar.js';
import { renderBoard, renderList, renderTimeline, renderProjects } from './views/tasks.js';
import { renderTeam, renderActivity, renderSettings, renderSearch, applyTheme } from './views/team.js';
import { openTaskEditor, openEventEditor, quickCreate } from './views/editors.js';
import { startReminders } from './reminders.js';

const root = document.getElementById('root');
S.onToast(showToast);
applyTheme();

// ── routes ─────────────────────────────────────────────────────────────────
export function route() {
  const parts = (location.hash.replace(/^#\/?/, '') || 'calendar').split('/').map(decodeURIComponent);
  return { name: parts[0] || 'calendar', args: parts.slice(1) };
}
export const go = (path) => { location.hash = '#/' + path; };
window.addEventListener('hashchange', () => { closeSide(); render(); });
window.addEventListener('ccnpm:render', () => render());

const NAV = [
  ['calendar', 'Calendar', 'calendar'], ['board', 'Board', 'board'], ['list', 'Tasks', 'list'],
  ['timeline', 'Timeline', 'timeline'], ['projects', 'Projects', 'folder'], ['team', 'Team', 'users'],
  ['activity', 'Activity', 'activity'], ['settings', 'Settings', 'settings'],
];
const TITLES = Object.fromEntries(NAV.map(([k, t]) => [k, t]));

// ── sign-in ────────────────────────────────────────────────────────────────
function authScreen() {
  let mode = 'login';
  const err = h('div.err', { role: 'alert' });
  const email = h('input', { type: 'email', autocomplete: 'email', required: true, placeholder: 'name@example.org', id: 'auth-email' });
  const name = h('input', { type: 'text', autocomplete: 'name', placeholder: 'Your name', id: 'auth-name' });
  const pw = h('input', { type: 'password', autocomplete: 'current-password', required: true, minLength: 10, placeholder: 'At least 10 characters', id: 'auth-password' });
  const nameField = field('Name', name);
  const submit = button('Sign in', null, { kind: 'primary wide', type: 'submit' });
  const tabs = h('div.tabs', { role: 'tablist' });
  const setMode = (m) => {
    mode = m;
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.m === m)));
    nameField.style.display = m === 'register' ? '' : 'none';
    pw.autocomplete = m === 'register' ? 'new-password' : 'current-password';
    submit.querySelector('span').textContent = m === 'register' ? 'Create account' : 'Sign in';
    err.textContent = '';
  };
  tabs.append(
    h('button', { type: 'button', role: 'tab', dataset: { m: 'login' }, onclick: () => setMode('login') }, 'Sign in'),
    h('button', { type: 'button', role: 'tab', dataset: { m: 'register' }, onclick: () => setMode('register') }, 'Create account'));
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; submit.disabled = true;
      try {
        if (mode === 'register') await S.register(email.value.trim(), name.value.trim(), pw.value);
        else await S.login(email.value.trim(), pw.value);
        const pendingJoin = sessionStorage.getItem('ccnpm.join');
        if (pendingJoin) { sessionStorage.removeItem('ccnpm.join'); go('join/' + pendingJoin); }
        render();
      } catch (ex) { err.textContent = ex.message; } finally { submit.disabled = false; }
    },
  }, tabs,
  h('h1', 'Welcome'), h('p.muted', 'Plan projects, tasks and time, alone or with a team.'),
  field('E-mail address', email), nameField, field('Password', pw), err, submit,
  h('p.foot-note', `${VERSION} · build ${APP_BUILD}. Accounts and data are kept in the Wolfram Cloud by Computational Classnotes. `,
    h('a', { href: 'https://github.com/lossofgenerality/ccn-project-management/blob/main/docs/privacy.md', target: '_blank', rel: 'noopener' }, 'Privacy notice'), '.', h('br'), COPYRIGHT));
  setMode(location.hash.startsWith('#/join') ? 'register' : 'login');
  return h('div.auth',
    h('div.auth-art',
      h('div.lockup', h('img', { src: 'icons/icon-192.png', alt: '' }), h('b', 'Computational ', h('span', 'Classnotes'))),
      h('h1', 'Project management and calendars, together.'),
      h('ul', ['Month, week, day and agenda calendars, with repeating events and invitations', 'Boards, task lists and a timeline with dependencies', 'Teams with roles, invitations and shared or private calendars', 'Installs on phones and computers; works offline and catches up'].map((t) => h('li', icon('check'), t))),
      h('div.small', { style: { color: '#8A94A3' } }, 'Every operation runs in the Wolfram Cloud.'),
      h('div.deco')),
    h('div.auth-form', form));
}

// ── the frame ──────────────────────────────────────────────────────────────
let sideEl = null, shade = null;
function closeSide() { if (sideEl) sideEl.classList.remove('open'); if (shade) { shade.remove(); shade = null; } }
function openSide() { sideEl.classList.add('open'); shade = h('div.side-shade', { onclick: closeSide }); document.body.appendChild(shade); }

function sidebar(r) {
  const st = S.get(), w = st.ws;
  const hidden = S.hiddenCalendars();
  const cals = w ? Object.values(w.calendars).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const projects = w ? Object.values(w.projects).filter((p) => p.status !== 'archived').sort((a, b) => a.name.localeCompare(b.name)) : [];
  const wsBtn = h('button.ws-switch', { onclick: (e) => wsMenu(e.currentTarget), 'aria-label': 'Switch workspace' },
    icon('users', 16), h('span.grow', w ? w.name : 'Workspace'), icon('down', 14));
  return h('aside.side', { 'aria-label': 'Navigation' },
    h('div.brand', h('img', { src: 'icons/icon-192.png', alt: '' }), h('b', 'Computational', h('br'), h('span', 'Classnotes'))),
    wsBtn,
    h('nav.nav', NAV.map(([k, t, ic]) => h('a', { href: '#/' + k, 'aria-current': r.name === k || (k === 'projects' && r.name === 'project') ? 'page' : null }, icon(ic), t))),
    h('div.side-scroll',
      h('div.side-sec', 'Calendars', S.can('member') ? button('', () => import('./views/editors.js').then((m) => m.openCalendarEditor()), { kind: 'ghost icon small', icon: 'plus', title: 'New calendar' }) : null),
      cals.map((c) => h('label.cal-toggle', { style: { '--c': c.color } },
        h('input', { type: 'checkbox', checked: !hidden.has(c.id), onchange: () => S.toggleCalendar(c.id) }),
        h('span.grow', c.name), c.visibility === 'private' ? h('span.faint.small', 'private') : null,
        S.can('member') ? h('button.btn.ghost.icon.small', { type: 'button', title: `Edit ${c.name}`, onclick: (e) => { e.preventDefault(); import('./views/editors.js').then((m) => m.openCalendarEditor(c)); } }, icon('more', 14)) : null)),
      h('div.side-sec', 'Projects'),
      projects.map((p) => h('a.cal-toggle', { href: '#/project/' + p.id, style: { '--c': p.color, textDecoration: 'none', color: 'inherit' } },
        h('span', { style: { width: '10px', height: '10px', borderRadius: '3px', background: p.color, flex: 'none' } }), h('span.grow', p.name))),
      !projects.length ? h('div.cal-toggle.faint', 'No projects yet') : null),
    h('div.side-foot', `${VERSION} · build ${APP_BUILD}`, h('br'), `Updated ${UPDATED}`, h('br'), COPYRIGHT));
}

function wsMenu(anchor) {
  const st = S.get();
  popMenu(anchor, [
    ...st.workspaces.map((w) => [`${w.name}${w.id === st.wsId ? '  ✓' : ''}`, () => S.selectWorkspace(w.id), { icon: 'users' }]),
    '-',
    ['New workspace…', newWorkspace, { icon: 'plus' }],
    ['Join with a code…', joinDialog, { icon: 'link' }],
  ]);
}

function newWorkspace() {
  const input = h('input', { type: 'text', placeholder: 'For example: Laplacian Lab', autofocus: true });
  const close = openLayer(h('form.dialog-body', { onsubmit: async (e) => { e.preventDefault(); if (!input.value.trim()) return; close(); try { await S.createWorkspace(input.value.trim()); showToast('Workspace created', 'ok'); go('calendar'); } catch (ex) { showToast(ex.message, 'error'); } } },
    h('h2', 'New workspace'), h('p.muted', 'A workspace holds a team\'s projects, tasks and calendars. You can invite people to it afterwards.'),
    field('Name', input), h('div.row.end', button('Cancel', () => close()), button('Create', null, { kind: 'primary', type: 'submit' }))), { kind: 'dialog', label: 'New workspace' });
}

export function joinDialog(code = '') {
  const input = h('input', { type: 'text', value: code, placeholder: 'XXXX-XXXX-XX', autofocus: true, autocapitalize: 'characters' });
  const err = h('div.err');
  const close = openLayer(h('form.dialog-body', { onsubmit: async (e) => { e.preventDefault(); try { const w = await S.joinWorkspace(input.value); close(); showToast(`You have joined ${w.name}`, 'ok'); go('calendar'); } catch (ex) { err.textContent = ex.message; } } },
    h('h2', 'Join a workspace'), h('p.muted', 'Enter the invitation code you were given.'), field('Invitation code', input), err,
    h('div.row.end', button('Cancel', () => close()), button('Join', null, { kind: 'primary', type: 'submit' }))), { kind: 'dialog', label: 'Join a workspace' });
}

function topbar(r) {
  const st = S.get();
  const statusCls = !st.online ? 'off' : (st.syncing || st.queue.length ? 'busy' : '');
  const statusText = !st.online ? 'Offline' : st.queue.length ? `Saving ${st.queue.length}…` : st.syncing ? 'Syncing…' : 'Up to date';
  const q = h('input', { type: 'search', placeholder: 'Search tasks, events, projects', 'aria-label': 'Search', value: r.name === 'search' ? r.args[0] || '' : '' });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && q.value.trim().length >= 2) go('search/' + encodeURIComponent(q.value.trim())); });
  const u = S.me();
  return h('header.top',
    button('', openSide, { kind: 'ghost icon menu-btn', icon: 'menu', title: 'Menu' }),
    h('h1', r.name === 'project' ? 'Project' : TITLES[r.name] || (r.name === 'search' ? 'Search' : '')),
    h('div.grow'),
    h('div.search-box', icon('search', 16), q),
    h(`span.status.${statusCls}`, { title: st.lastSync ? 'Last synchronised ' + new Date(st.lastSync).toLocaleTimeString('en-GB') : '' }, h('i'), h('span.wide-only', statusText)),
    button('', () => go('search/'), { kind: 'ghost icon menu-btn', icon: 'search', title: 'Search' }),
    S.can('member') ? button('New', (e) => quickCreate(e.currentTarget), { kind: 'primary wide-only', icon: 'plus' }) : null,
    u ? h('button.btn.ghost.icon', { type: 'button', title: u.name, onclick: (e) => popMenu(e.currentTarget, [
      [u.name, () => go('settings'), { icon: 'user' }], ['Settings', () => go('settings'), { icon: 'settings' }], '-', ['Sign out', () => S.logout(), { icon: 'logout', danger: true }]]) }, avatar(u, 28)) : null);
}

function bottomNav(r) {
  const items = [['calendar', 'Calendar', 'calendar'], ['board', 'Board', 'board'], ['list', 'Tasks', 'list'], ['timeline', 'Timeline', 'timeline'], ['more', 'More', 'menu']];
  return h('nav.bottom-nav', { 'aria-label': 'Sections' }, items.map(([k, t, ic]) => k === 'more'
    ? h('a', { href: '#', onclick: (e) => { e.preventDefault(); openSide(); }, 'aria-current': ['projects', 'project', 'team', 'activity', 'settings', 'search'].includes(r.name) ? 'page' : null }, icon(ic), t)
    : h('a', { href: '#/' + k, 'aria-current': r.name === k ? 'page' : null }, icon(ic), t)));
}

let mainScroll = {};
export function render() {
  const st = S.get();
  if (!st.token) {
    const r = route();
    if (r.name === 'join' && r.args[0]) sessionStorage.setItem('ccnpm.join', r.args[0]);
    root.replaceChildren(authScreen());
    return;
  }
  const r = route();
  if (r.name === 'join') { const c = r.args[0] || ''; history.replaceState(null, '', '#/calendar'); joinDialog(c); }
  const prev = root.querySelector('.main');
  if (prev) mainScroll[prev.dataset.route] = [prev.scrollTop, prev.scrollLeft];
  const key = r.name + '/' + r.args.join('/');
  const main = h('main.main', { dataset: { route: key }, id: 'main' });
  const w = st.ws;
  if (!w) main.append(h('div.empty', icon('cloud'), h('p', st.workspaces.length ? 'Loading the workspace from the Wolfram Cloud…' : 'Loading…')));
  else {
    try {
      const views = { calendar: renderCalendar, board: renderBoard, list: renderList, timeline: renderTimeline, projects: renderProjects, project: renderProjects, team: renderTeam, activity: renderActivity, settings: renderSettings, search: renderSearch };
      (views[r.name] || renderCalendar)(main, r);
    } catch (e) { console.error(e); main.append(h('div.empty', h('p', 'Something went wrong drawing this page: ' + e.message))); }
  }
  sideEl = sidebar(r);
  const offline = !st.online ? h('div.offline-bar', icon('cloud', 16), `Offline. Changes are kept on this device and sent when the connection returns${st.queue.length ? ` (${st.queue.length} waiting)` : ''}.`) : null;
  const frame = h('div.app', sideEl, topbar(r), h('div', { style: { display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 } }, offline, main), bottomNav(r),
    S.can('member') ? h('button.fab', { type: 'button', 'aria-label': 'New', onclick: (e) => quickCreate(e.currentTarget) }, icon('plus')) : null);
  root.replaceChildren(frame);
  // sticky headers sit below the toolbar, whatever its height after wrapping
  const tb = main.querySelector('.toolbar'), th = main.querySelector('.tgrid-head');
  if (tb) main.style.setProperty('--tb', tb.offsetHeight + 'px');
  if (th) main.style.setProperty('--th', th.offsetHeight + 'px');
  const sc = mainScroll[key];
  if (sc) { main.scrollTop = sc[0]; main.scrollLeft = sc[1]; } else if (main.dataset.initialScroll) main.scrollTop = +main.dataset.initialScroll;
}

// ── start ──────────────────────────────────────────────────────────────────
let lastSig = '';
S.subscribe((st) => {
  const sig = `${st.token}|${st.v}|${st.wsId}`;
  if (sig !== lastSig) { lastSig = sig; render(); return; }
  const el = root.querySelector('.top .status');
  if (el) {
    el.className = 'status' + (!st.online ? ' off' : st.syncing || st.queue.length ? ' busy' : '');
    const t = el.querySelector('span'); if (t) t.textContent = !st.online ? 'Offline' : st.queue.length ? `Saving ${st.queue.length}…` : st.syncing ? 'Syncing…' : 'Up to date';
  }
});
S.init();
render();
startReminders();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// keyboard shortcuts: n new task, e new event, t today, / search, 1–4 calendar views
document.addEventListener('keydown', (e) => {
  if ((e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.layer-back')) return;
  if (!S.get().ws) return;
  const r = route();
  if (e.key === 'n' && S.can('member')) { e.preventDefault(); openTaskEditor(null); }
  else if (e.key === 'e' && S.can('member')) { e.preventDefault(); openEventEditor(null); }
  else if (e.key === '/') { e.preventDefault(); const q = document.querySelector('.search-box input'); if (q) q.focus(); }
  else if (r.name === 'calendar' && ['1', '2', '3', '4'].includes(e.key)) go(`calendar/${['month', 'week', 'day', 'agenda'][+e.key - 1]}/${r.args[1] || ''}`);
});
export { closeAllLayers };
