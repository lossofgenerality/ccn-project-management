// CCN Project Management · team, activity, settings and search
// © Computational Classnotes · CC BY-NC-SA 4.0

import * as S from '../store.js';
import { h, icon, button, avatar, go, field, confirmDialog, openLayer, showToast, colourPicker, popMenu } from '../ui.js';
import { VERSION, APP_BUILD, UPDATED, COPYRIGHT, KERNEL_VERSION, DEFAULT_KERNEL, REPO, kernelUrl, kernelAllowed } from '../config.js';
import { call } from '../api.js';
import { validTimeZone, guessTimeZone } from '../dates.js';
import { openTaskEditor, openEventEditor, openProjectEditor } from './editors.js';
import { importIcs } from './calendar.js';
import { askNotifications, notificationState } from '../reminders.js';

const ROLE = { owner: 'Owner', admin: 'Admin', member: 'Member', viewer: 'Viewer' };

export function applyTheme() {
  const t = S.pref('theme', 'system');
  if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t;
}

// ── team ───────────────────────────────────────────────────────────────────
export function renderTeam(main) {
  const w = S.ws(), me = S.me(), admin = S.can('admin'), owner = S.can('owner');
  const page = h('div.page.settings');
  main.append(h('div.toolbar', h('h2', w.name), h('span.chip', ROLE[S.role()]), h('div.grow'),
    admin ? button('Rename', () => renameWs(), { kind: 'small' }) : null,
    admin ? button('Invite people', () => invite(), { kind: 'primary small', icon: 'plus' }) : null), page);
  const members = Object.entries(w.members).sort((a, b) => (({ owner: 0, admin: 1, member: 2, viewer: 3 })[a[1].role] - ({ owner: 0, admin: 1, member: 2, viewer: 3 })[b[1].role]) || a[1].name.localeCompare(b[1].name));
  page.append(h('div.panel', h('h2', `Members (${members.length})`), members.map(([uid, m]) => {
    const canChange = admin && uid !== w.owner && uid !== me.id && (owner || m.role !== 'admin');
    const roleSel = canChange ? h('select', { style: { width: 'auto' }, onchange: async (e) => { try { await S.direct('workspace.setRole', { uid, role: e.target.value }); showToast(`${m.name} is now ${ROLE[e.target.value].toLowerCase()}`, 'ok'); } catch (ex) { showToast(ex.message, 'error'); e.target.value = m.role; } } },
      ['admin', 'member', 'viewer'].filter((r) => owner || r !== 'admin').map((r) => h('option', { value: r, selected: r === m.role }, ROLE[r]))) : h('span.chip', ROLE[m.role]);
    return h('div.mrow', avatar(m, 34), h('div.grow', h('div', m.name, uid === me.id ? h('span.faint', ' (you)') : null), h('div.small.muted', m.email)), roleSel,
      canChange || (owner && uid !== me.id) ? button('', (e) => popMenu(e.currentTarget, [
        owner && uid !== me.id ? ['Make owner…', async () => { if (await confirmDialog(`Make ${m.name} the owner?`, 'You will become an admin. Only the new owner can undo this.', { ok: 'Transfer ownership' })) { try { await S.direct('workspace.transfer', { uid }); showToast('Ownership transferred', 'ok'); } catch (ex) { showToast(ex.message, 'error'); } } }, { icon: 'user' }] : null,
        canChange ? ['Remove from workspace', async () => { if (await confirmDialog(`Remove ${m.name}?`, 'Their tasks stay; they are unassigned from them. Their private calendars are removed.', { ok: 'Remove', danger: true })) { try { await S.direct('workspace.removeMember', { uid }); } catch (ex) { showToast(ex.message, 'error'); } } }, { icon: 'trash', danger: true }] : null,
      ].filter(Boolean)), { kind: 'ghost icon', icon: 'more', title: 'More' }) : null);
  })));
  if (admin) {
    const box = h('div', h('div.muted.small', 'Loading invitations…'));
    page.append(h('div.panel', h('h2', 'Invitations'), h('p.muted.small', 'Anyone with a valid code and an account can join with the role shown. Send the code or the link by any means you trust.'), box));
    S.direct('workspace.invites', {}, { resync: false }).then((d) => {
      box.replaceChildren(...(d.invites.length ? d.invites.map(inviteRow) : [h('div.small.faint', 'No open invitations.')]));
    }).catch((e) => box.replaceChildren(h('div.err', e.message)));
  }
  // labels
  page.append(h('div.panel', h('h2', 'Labels'), Object.values(w.labels).length ? Object.values(w.labels).map((l) => h('div.mrow',
    h('span', { style: { width: '14px', height: '14px', borderRadius: '4px', background: l.color } }), h('div.grow', l.name),
    S.can('member') ? button('', async () => { if (await confirmDialog(`Delete the label “${l.name}”?`, 'It is taken off every task.', { ok: 'Delete', danger: true })) S.remove('label', l.id); }, { kind: 'ghost icon small', icon: 'trash', title: 'Delete label' }) : null)) : h('div.small.faint', 'Labels are made from a task\'s editor.')));
  page.append(h('div.panel', h('h2', 'Leave'), h('p.muted.small', w.owner === me.id ? (members.length > 1 ? 'As the owner, transfer ownership before leaving.' : 'You are the only member: leaving archives the workspace. Nothing is deleted.') : 'You can be invited again later.'),
    h('div.row', button(w.owner === me.id && members.length === 1 ? 'Archive and leave' : 'Leave workspace', async () => {
      if (!(await confirmDialog(`Leave ${w.name}?`, null, { ok: 'Leave', danger: true }))) return;
      try { await S.direct('workspace.leave', {}, { resync: false }); await S.refreshMe(); go('calendar'); } catch (ex) { showToast(ex.message, 'error'); }
    }, { kind: 'danger', disabled: w.owner === me.id && members.length > 1 }))));
}

function inviteRow(i) {
  const link = `${location.origin}${location.pathname}#/join/${i.code}`;
  return h('div.mrow', icon('link'), h('div.grow', h('span.code', i.code), h('div.small.muted', `${ROLE[i.role]} · used ${i.used} of ${i.uses} · until ${new Date(i.expires).toLocaleDateString('en-GB', { dateStyle: 'medium' })}`)),
    button('Copy link', () => navigator.clipboard.writeText(link).then(() => showToast('Link copied', 'ok')), { kind: 'small', icon: 'link' }),
    button('', async () => { try { await S.direct('workspace.revokeInvite', { code: i.code }); showToast('Invitation withdrawn', 'ok'); window.dispatchEvent(new Event('ccnpm:render')); } catch (e) { showToast(e.message, 'error'); } }, { kind: 'ghost icon small', icon: 'x', title: 'Withdraw' }));
}

function invite() {
  const role = h('select', ['member', 'viewer', ...(S.can('owner') ? ['admin'] : [])].map((r) => h('option', { value: r }, ROLE[r])));
  const days = h('input', { type: 'number', min: 1, max: 90, value: 14 });
  const uses = h('input', { type: 'number', min: 1, max: 500, value: 25 });
  const out = h('div');
  const close = openLayer(h('form.dialog-body', { onsubmit: async (e) => {
    e.preventDefault();
    try {
      const d = await S.direct('workspace.invite', { role: role.value, days: +days.value, uses: +uses.value });
      const link = `${location.origin}${location.pathname}#/join/${d.invite.code}`;
      out.replaceChildren(h('div.panel', { style: { boxShadow: 'none', background: 'var(--panel-2)' } }, h('div.small.muted', 'Invitation code'), h('div', { style: { fontSize: '22px', fontFamily: 'var(--head)', letterSpacing: '.05em' } }, d.invite.code),
        h('div.small.muted', { style: { wordBreak: 'break-all', margin: '6px 0' } }, link), button('Copy link', () => navigator.clipboard.writeText(link).then(() => showToast('Link copied', 'ok')), { kind: 'small', icon: 'link' })));
    } catch (ex) { out.replaceChildren(h('div.err', ex.message)); }
  } }, h('h2', 'Invite people'), h('div.grid2', field('Role', role), field('Valid for (days)', days)), field('How many people may use it', uses), out,
  h('div.row.end', button('Close', () => close()), button('Make a code', null, { kind: 'primary', type: 'submit' }))), { kind: 'dialog', label: 'Invite people' });
}

function renameWs() {
  const w = S.ws();
  const name = h('input', { type: 'text', value: w.name, autofocus: true });
  const desc = h('textarea', { rows: 3 }, w.description || '');
  const close = openLayer(h('form.dialog-body', { onsubmit: async (e) => { e.preventDefault(); try { await S.direct('workspace.update', { fields: { name: name.value.trim(), description: desc.value } }); await S.refreshMe(); close(); } catch (ex) { showToast(ex.message, 'error'); } } },
    h('h2', 'Workspace'), field('Name', name), field('Description', desc), h('div.row.end', button('Cancel', () => close()), button('Save', null, { kind: 'primary', type: 'submit' }))), { kind: 'dialog', label: 'Workspace' });
}

// ── activity ───────────────────────────────────────────────────────────────
const VERB = {
  create: 'created', update: 'changed', delete: 'deleted', add: 'commented on', reorder: 'moved', rsvp: 'answered', editOccurrence: 'changed one date of', deleteOccurrence: 'removed dates of',
  import: 'imported into', invite: 'made an invitation for', join: 'joined', setRole: 'changed the role of', removeMember: 'removed', leave: 'left', transfer: 'transferred ownership to', revokeInvite: 'withdrew an invitation of', archive: 'archived',
};
export function renderActivity(main) {
  const w = S.ws();
  main.append(h('div.toolbar', h('h2.dup', 'Activity'), h('span.small.muted', 'The latest 300 changes in this workspace')));
  const list = w.activity || [];
  const open = (a) => {
    if (a.kind === 'task' && w.tasks[a.id]) openTaskEditor(w.tasks[a.id]);
    else if (a.kind === 'event' && w.events[a.id]) openEventEditor(w.events[a.id]);
    else if (a.kind === 'project' && w.projects[a.id]) openProjectEditor(w.projects[a.id]);
  };
  main.append(h('div.page.settings', h('div.panel', list.length ? list.map((a) => {
    const m = S.member(a.by), [, verb] = a.op.split('.');
    return h('div.act', { style: { cursor: 'pointer' }, onclick: () => open(a) }, avatar(m, 28), h('div.grow', h('b', m.name), ` ${VERB[verb] || verb} ${a.kind === 'workspace' || a.kind === 'member' ? '' : 'the ' + a.kind + ' '}`, a.title ? h('span', `“${a.title}”`) : null,
      h('div.small.faint', new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))));
  }) : h('div.empty', 'Nothing has happened yet.'))));
}

// ── search ─────────────────────────────────────────────────────────────────
export function renderSearch(main, r) {
  const q = r.args[0] || '';
  const input = h('input', { type: 'search', value: q, placeholder: 'Search tasks, events, projects and comments', autofocus: true, style: { maxWidth: '560px' } });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim().length >= 2) go('search/' + encodeURIComponent(input.value.trim())); });
  const results = h('div.results');
  main.append(h('div.toolbar', input), h('div.page.settings', results));
  if (q.length < 2) { results.append(h('div.empty', icon('search'), h('p', 'Type at least two characters and press Enter.'))); return; }
  results.append(h('div.muted', 'Searching in the Wolfram Cloud…'));
  const w = S.ws();
  S.direct('search.query', { q }, { resync: false }).then((d) => {
    const ic = { task: 'check', event: 'calendar', project: 'folder', comment: 'comment' };
    results.replaceChildren(h('div.small.muted', { style: { marginBottom: '8px' } }, `${d.hits.length} result${d.hits.length === 1 ? '' : 's'} for “${q}”`),
      ...d.hits.map((hit) => h('div.hit', { onclick: () => {
        if (hit.kind === 'task' && w.tasks[hit.id]) openTaskEditor(w.tasks[hit.id]);
        else if (hit.kind === 'event' && w.events[hit.id]) openEventEditor(w.events[hit.id]);
        else if (hit.kind === 'project') go('project/' + hit.id);
        else if (hit.kind === 'comment') { const c = w.comments[hit.id]; if (c && c.target.kind === 'task' && w.tasks[c.target.id]) openTaskEditor(w.tasks[c.target.id]); else if (c && c.target.kind === 'event' && w.events[c.target.id]) openEventEditor(w.events[c.target.id]); }
      } }, icon(ic[hit.kind]), h('div.grow', h('div', h('b', hit.title)), hit.snippet ? h('div.small.muted', hit.snippet) : null, h('div.small.faint', hit.kind + (hit.project && w.projects[hit.project] ? ' · ' + w.projects[hit.project].name : ''))))));
    if (!d.hits.length) results.append(h('div.empty', 'Nothing found.'));
  }).catch((e) => results.replaceChildren(h('div.err', e.code === 'NETWORK' ? 'Search needs the connection to the Wolfram Cloud.' : e.message)));
}

// ── settings ───────────────────────────────────────────────────────────────
export function renderSettings(main) {
  const u = S.me();
  main.append(h('div.toolbar', h('h2.dup', 'Settings')));
  const page = h('div.page.settings');
  main.append(page);
  const name = h('input', { type: 'text', value: u.name });
  const tzIn = h('input', { type: 'text', value: u.tz, list: 'tzlist' });
  const tzList = h('datalist#tzlist', (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [guessTimeZone()]).map((z) => h('option', { value: z })));
  const ws = h('select', [[1, 'Monday'], [7, 'Sunday'], [6, 'Saturday']].map(([v, t]) => h('option', { value: v, selected: v === (u.weekStart || 1) }, t)));
  let color = u.color;
  page.append(h('div.panel', h('h2', 'Profile'), field('Name', name), field('Time zone', h('div', tzIn, tzList), `Your browser says ${guessTimeZone()}.`), field('First day of the week', ws), field('Colour', colourPicker(color, (c) => { color = c; })),
    h('div.row.end', button('Save profile', async () => {
      if (!validTimeZone(tzIn.value)) { showToast('That time zone is not known.', 'warn'); return; }
      try { await S.updateUser({ name: name.value.trim(), tz: tzIn.value, weekStart: +ws.value, color }); showToast('Profile saved', 'ok'); } catch (e) { showToast(e.message, 'error'); }
    }, { kind: 'primary' })), h('p.small.faint', `Signed in as ${u.email}`)));
  const theme = S.pref('theme', 'system');
  page.append(h('div.panel', h('h2', 'Appearance and notifications'),
    field('Theme', h('div.seg', [['system', 'As the device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === theme), onclick: () => { S.setPref('theme', v); applyTheme(); } }, t)))),
    field('Reminders', h('div.row', h('span.grow.small.muted', notificationState()), button('Allow notifications', async () => { showToast(await askNotifications()); window.dispatchEvent(new Event('ccnpm:render')); }, { kind: 'small', icon: 'bell' })),
      'Reminders are shown while the app is open, or installed and running in the background.')));
  page.append(h('div.panel', h('h2', 'Calendars'), h('div.row.wrap',
    button('Export iCalendar (.ics)', async () => { try { const d = await S.direct('ics.export', {}, { resync: false }); const { download } = await import('../ui.js'); download(d.filename, d.ics); } catch (e) { showToast(e.message, 'error'); } }, { icon: 'download' }),
    S.can('member') ? button('Import iCalendar…', importIcs, { icon: 'upload' }) : null),
  h('p.small.muted', 'Exports open in Google Calendar, Apple Calendar, Outlook and others. Imports keep repeating events, exclusions and reminders.')));
  const cur = h('input', { type: 'password', autocomplete: 'current-password' });
  const nw = h('input', { type: 'password', autocomplete: 'new-password', minLength: 10 });
  page.append(h('div.panel', h('h2', 'Security'), h('div.grid2', field('Current password', cur), field('New password', nw, 'At least 10 characters')),
    h('div.row.wrap', button('Change password', async () => { try { await S.direct('auth.changePassword', { current: cur.value, password: nw.value }, { resync: false }); cur.value = nw.value = ''; showToast('Password changed; other devices are signed out', 'ok'); } catch (e) { showToast(e.message, 'error'); } }),
      h('div.grow'), button('Sign out', () => S.logout(), { icon: 'logout' }), button('Sign out everywhere', () => S.logout(true), { kind: 'danger' }))));
  // about
  const ping = h('span.small.muted', 'Checking the kernel…');
  call('system.ping').then((d) => { ping.textContent = `${d.kernel} · build ${d.build} · storage ${d.storage ? 'ready' : 'not ready'}`; }).catch((e) => { ping.textContent = `Kernel not reachable: ${e.message}`; });
  const kIn = h('input', { type: 'url', value: kernelUrl() });
  page.append(h('div.panel', h('h2', 'About'),
    h('p', h('b', VERSION), ` · build ${APP_BUILD} · updated ${UPDATED}`), h('p', 'Kernel: ', ping),
    h('p.small.muted', 'By Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory, Computational Classnotes.'),
    h('p.small', h('a', { href: REPO + '/blob/main/docs/mobile.md', target: '_blank', rel: 'noopener' }, 'On every device: installing'), ' · ', h('a', { href: REPO + '/blob/main/docs/user-guide.md', target: '_blank', rel: 'noopener' }, 'User guide'), ' · ', h('a', { href: REPO + '/blob/main/docs/API.md', target: '_blank', rel: 'noopener' }, 'API reference'), ' · ', h('a', { href: REPO + '/blob/main/docs/privacy.md', target: '_blank', rel: 'noopener' }, 'Privacy notice')),
    h('details', h('summary.small.muted', 'Advanced: kernel address'), h('div', { style: { marginTop: '8px' } }, field('Kernel', kIn, `Only addresses in the Wolfram Cloud are accepted. Default: ${DEFAULT_KERNEL}`),
      h('div.row', button('Use this kernel', () => { if (!kernelAllowed(kIn.value)) { showToast('Only https://www.wolframcloud.com/obj/… addresses are accepted.', 'warn'); return; } localStorage.setItem('ccnpm.kernel', kIn.value); S.forget(); location.reload(); }), button('Default', () => { localStorage.removeItem('ccnpm.kernel'); S.forget(); location.reload(); }, { kind: 'ghost' })))),
    h('p.small.faint', COPYRIGHT)));
  const pw = h('input', { type: 'password', autocomplete: 'current-password' });
  page.append(h('div.panel', h('h2', 'Erase my account'), h('p.small.muted', 'Removes your name and e-mail address from every workspace, ends every session and erases your account record. Workspaces you own alone are archived. This cannot be undone.'),
    field('Password', pw), h('div.row.end', button('Erase my account', async () => {
      if (!(await confirmDialog('Erase your account?', 'This cannot be undone.', { ok: 'Erase', danger: true }))) return;
      try { await S.direct('user.erase', { password: pw.value }, { resync: false }); S.forget(); showToast('Your account has been erased.', 'ok'); } catch (e) { showToast(e.message, 'error'); }
    }, { kind: 'danger' }))));
}
