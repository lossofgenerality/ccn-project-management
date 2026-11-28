// CCN Project Management · a stand-in for CCNPMKernel, for the browser tests and the screenshots only.
// © Computational Classnotes · CC BY-NC-SA 4.0
// It answers the same operations with the same shapes (checked against js/api-spec.js by tests/conformance.mjs),
// keeps everything in memory, and is never shipped with the app. The real kernel is kernel/ff_ccnpmkernel.nb.

import crypto from 'node:crypto';
import { occurrences } from '../js/recur.js';
import { parseLocal, dateStr, localStr } from '../js/dates.js';

const ROLES = { viewer: 1, member: 2, admin: 3, owner: 4 };
const COLL = { project: 'projects', task: 'tasks', label: 'labels', calendar: 'calendars', event: 'events', comment: 'comments' };
const PREFIX = { project: 'p', task: 't', label: 'l', calendar: 'c', event: 'e', comment: 'k', workspace: 'w', user: 'u' };
const DEFAULTS = {
  project: { color: '#FA8F2B', status: 'active', description: '' },
  task: { status: 'todo', priority: 'none', assignees: [], labels: [], checklist: [], dependsOn: [], notes: '', milestone: false, project: null },
  label: { color: '#64748B' }, calendar: { color: '#2F6FED', visibility: 'team' },
  event: { allDay: false, description: '', location: '', attendees: [], reminders: [], exdates: [] },
};
const REQUIRED = { project: ['name'], task: ['title'], label: ['name'], calendar: ['name'], event: ['title', 'calendar', 'start', 'end'] };

class Fail extends Error { constructor(code, message) { super(message); this.code = code; } }
const fail = (c, m) => { throw new Fail(c, m); };
const ALPH = 'abcdefghjkmnpqrstuvwxyz23456789';
const rid = (p, n = 12) => p + '_' + Array.from(crypto.randomBytes(n), (b) => ALPH[b % 31]).join('');
const iso = () => new Date(Date.now()).toISOString().replace(/\.\d{3}Z$/, 'Z');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const clone = (x) => JSON.parse(JSON.stringify(x));

export function createMockKernel({ now = () => Date.now() } = {}) {
  const users = new Map(), emails = new Map(), sessions = new Map(), wss = new Map(), invites = new Map();
  const pub = (u) => ({ id: u.id, email: u.email, name: u.name, tz: u.tz, color: u.color, weekStart: u.weekStart, workspaces: u.workspaces, created: u.created });
  const auth = (token) => { const s = sessions.get(sha(token || '')); if (!s || s.expires < now()) fail('UNAUTHENTICATED', 'sign in first'); const u = users.get(s.uid); if (!u || u.erased) fail('UNAUTHENTICATED', 'the account no longer exists'); return u; };
  const session = (u) => { const tok = crypto.randomBytes(32).toString('hex'); const exp = now() + 30 * 86400000; sessions.set(sha(tok), { uid: u.id, expires: exp }); return { token: tok, expires: new Date(exp).toISOString().replace(/\.\d{3}Z$/, 'Z') }; };
  const log = (w, u, op, kind, id, title) => { w.activity.unshift({ at: iso(), by: u.id, op, kind, id, title: title || '' }); w.activity = w.activity.slice(0, 300); };
  const save = (w) => { w.rev += 1; w.updated = iso(); return w; };
  const hidden = (w, uid) => { const c = Object.values(w.calendars).filter((x) => x.visibility === 'private' && x.owner !== uid).map((x) => x.id); return new Set([...c, ...Object.values(w.events).filter((e) => c.includes(e.calendar)).map((e) => e.id)]); };
  const view = (w, uid) => {
    const h = hidden(w, uid), v = clone(w), role = w.members[uid].role;
    for (const id of h) { delete v.calendars[id]; delete v.events[id]; }
    v.comments = Object.fromEntries(Object.entries(v.comments).filter(([, c]) => !h.has(c.target.id)));
    v.activity = v.activity.filter((a) => !h.has(a.id));
    if (ROLES[role] < 3) delete v.invites;
    v.role = role; return v;
  };
  const open = (p, u, min) => {
    const w = wss.get(p.ws);
    if (!w || !w.members[u.id]) fail('NOT_FOUND', 'no such workspace');
    if (w.archived && min !== 'viewer') fail('FORBIDDEN', 'the workspace is archived');
    const role = w.members[u.id].role;
    if (ROLES[role] < ROLES[min]) fail('FORBIDDEN', `${role}s may not do this`);
    return [w, role];
  };
  const newWs = (u, name, description = '') => {
    const cid = rid('c'), t = iso();
    const w = { id: rid('w'), name, description, owner: u.id, members: { [u.id]: { role: 'owner', name: u.name, email: u.email, color: u.color, joined: t } }, invites: {}, projects: {}, tasks: {}, labels: {}, comments: {},
      calendars: { [cid]: { id: cid, name: name === 'Personal' ? 'Personal' : 'Team', color: '#FA8F2B', visibility: 'team', owner: u.id, by: u.id, created: t, updated: t } }, events: {}, activity: [], rev: 0, created: t, updated: t, archived: false };
    wss.set(w.id, w); log(w, u, 'workspace.create', 'workspace', w.id, name); save(w);
    u.workspaces.push(w.id); return w;
  };
  const summary = (w, uid) => ({ id: w.id, name: w.name, role: w.members[uid].role, rev: w.rev, members: Object.keys(w.members).length, updated: w.updated, archived: !!w.archived });

  function cleanFields(kind, f, w, uid, old = {}) {
    if (!f || typeof f !== 'object') fail('BAD_REQUEST', 'fields must be an object');
    const out = {};
    for (const [k, v] of Object.entries(f)) {
      if (kind === 'event' && k === 'attendees') {
        const prev = Object.fromEntries((old.attendees || []).map((a) => [a.uid, a.status]));
        out[k] = (v || []).map((a) => { const id = typeof a === 'string' ? a : a.uid; if (!w.members[id]) fail('BAD_REQUEST', 'attendee is not a member'); return { uid: id, status: id === uid && a.status ? a.status : prev[id] || (id === uid ? 'accepted' : 'needs-action') }; });
      } else if (k === 'color' && v) out[k] = String(v).toUpperCase();
      else if (kind === 'calendar' && k === 'owner') fail('BAD_REQUEST', 'owner: not a field');
      else out[k] = v;
    }
    return out;
  }

  const entity = {
    create(kind, p, u) {
      const [w] = open(p, u, 'member'); const coll = COLL[kind];
      if (p.cid) { const d = Object.values(w[coll]).find((e) => e.cid === p.cid); if (d) return { data: { [kind]: d }, rev: w.rev }; }
      const f = cleanFields(kind, p.fields, w, u.id);
      for (const r of REQUIRED[kind]) if (f[r] == null || f[r] === '') fail('BAD_REQUEST', `${r}: is required`);
      const e = { ...clone(DEFAULTS[kind]), ...f, id: rid(PREFIX[kind]), by: u.id, created: iso(), updated: iso() };
      if (p.cid) e.cid = p.cid;
      if (kind === 'calendar') e.owner = u.id;
      if (kind === 'event') { e.tz = e.tz || u.tz; if (e.busy === undefined) e.busy = !e.allDay; if (!w.calendars[e.calendar] || hidden(w, u.id).has(e.calendar)) fail('BAD_REQUEST', 'calendar: no such calendar'); }
      if (kind === 'task') { if (e.order === undefined) e.order = 1 + Math.max(0, ...Object.values(w.tasks).filter((t) => t.status === e.status).map((t) => t.order || 0)); if (e.status === 'done') e.completed = iso(); if (e.start && e.due && e.due < e.start) fail('BAD_REQUEST', 'due: must not precede start'); }
      w[coll][e.id] = e; log(w, u, kind + '.create', kind, e.id, e.title || e.name); save(w);
      return { data: { [kind]: e }, rev: w.rev };
    },
    update(kind, p, u) {
      const [w] = open(p, u, 'member'); const coll = COLL[kind];
      const old = w[coll][p.id]; if (!old || hidden(w, u.id).has(p.id)) fail('NOT_FOUND', 'no such ' + kind);
      const e = { ...old, ...cleanFields(kind, p.fields, w, u.id, old), updated: iso() };
      for (const k of Object.keys(e)) if (e[k] === null && ['rrule', 'color', 'task', 'parent', 'start', 'due', 'lead', 'estimate', 'project'].includes(k)) e[k] = null;
      if (kind === 'task') { if (e.status === 'done' && old.status !== 'done') e.completed = iso(); if (e.status !== 'done') delete e.completed; }
      w[coll][p.id] = e; log(w, u, kind + '.update', kind, e.id, e.title || e.name); save(w);
      return { data: { [kind]: e }, rev: w.rev };
    },
    delete(kind, p, u) {
      const [w, role] = open(p, u, 'member'); const coll = COLL[kind];
      const e = w[coll][p.id]; if (!e) fail('NOT_FOUND', 'no such ' + kind);
      if (ROLES[role] < 3 && e.by !== u.id) fail('FORBIDDEN', 'members may remove only what they created');
      delete w[coll][p.id]; const extra = {};
      if (kind === 'project') { let n = 0; for (const t of Object.values(w.tasks)) if (t.project === p.id) { delete w.tasks[t.id]; n++; } extra.tasks = n; }
      if (kind === 'calendar') { if (!Object.keys(w.calendars).length) { w.calendars[p.id] = e; fail('CONFLICT', 'a workspace keeps at least one calendar'); } let n = 0; for (const x of Object.values(w.events)) if (x.calendar === p.id) { delete w.events[x.id]; n++; } extra.events = n; }
      if (kind === 'label') for (const t of Object.values(w.tasks)) t.labels = (t.labels || []).filter((l) => l !== p.id);
      if (kind === 'task') for (const t of Object.values(w.tasks)) { if (t.parent === p.id) t.parent = null; t.dependsOn = (t.dependsOn || []).filter((d) => d !== p.id); }
      if (kind !== 'comment') w.comments = Object.fromEntries(Object.entries(w.comments).filter(([, c]) => w[COLL[c.target.kind]] && w[COLL[c.target.kind]][c.target.id]));
      log(w, u, kind + '.delete', kind, p.id, e.title || e.name); save(w);
      return { data: { deleted: p.id, ...extra }, rev: w.rev };
    },
  };

  const ops = {
    'system.ping': { auth: 'none', fn: () => ({ data: { kernel: 'CCNPMKernel 1.0a1 (test stand-in)', version: '1.0a1', build: 'test', time: iso(), storage: true, passkey_found: true } }) },
    'system.ops': { auth: 'none', fn: () => ({ data: { ops: Object.entries(ops).map(([op, s]) => ({ op, auth: s.auth })) } }) },
    'auth.register': { auth: 'none', fn: (p) => {
      const email = String(p.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('BAD_REQUEST', 'email: not a valid address');
      if (!p.name) fail('BAD_REQUEST', 'name: is required');
      if (!p.password || p.password.length < 10) fail('BAD_REQUEST', 'password: at least 10 characters');
      if (emails.has(email)) fail('CONFLICT', 'this address is already registered; sign in instead');
      const u = { id: rid('u'), email, name: p.name.trim(), tz: p.tz || 'UTC', color: p.color || '#2F6FED', weekStart: 1, pw: sha('salt' + p.password), workspaces: [], created: iso() };
      users.set(u.id, u); emails.set(email, u.id);
      const w = newWs(u, 'Personal');
      return { data: { ...session(u), user: pub(u), workspace: view(w, u.id) } };
    } },
    'auth.login': { auth: 'none', fn: (p) => {
      const u = users.get(emails.get(String(p.email || '').trim().toLowerCase()));
      if (!u || u.erased || u.pw !== sha('salt' + p.password)) fail('UNAUTHENTICATED', 'wrong e-mail address or password');
      return { data: { ...session(u), user: pub(u) } };
    } },
    'auth.logout': { auth: 'user', fn: (p, u, tok) => { sessions.delete(sha(tok)); return { data: { loggedOut: true } }; } },
    'auth.logoutAll': { auth: 'user', fn: (p, u) => { let n = 0; for (const [k, s] of sessions) if (s.uid === u.id) { sessions.delete(k); n++; } return { data: { loggedOut: n } }; } },
    'auth.me': { auth: 'user', fn: (p, u) => ({ data: { user: pub(u), workspaces: u.workspaces.map((id) => wss.get(id)).filter((w) => w && !w.archived && w.members[u.id]).map((w) => summary(w, u.id)) } }) },
    'auth.changePassword': { auth: 'user', fn: (p, u) => { if (u.pw !== sha('salt' + p.current)) fail('UNAUTHENTICATED', 'the current password is wrong'); if (!p.password || p.password.length < 10) fail('BAD_REQUEST', 'password: at least 10 characters'); u.pw = sha('salt' + p.password); return { data: { changed: true } }; } },
    'user.update': { auth: 'user', fn: (p, u) => { Object.assign(u, p.fields || {}); for (const id of u.workspaces) { const w = wss.get(id); if (w && w.members[u.id]) { w.members[u.id].name = u.name; w.members[u.id].color = u.color; save(w); } } return { data: { user: pub(u) } }; } },
    'user.erase': { auth: 'user', fn: (p, u) => { if (u.pw !== sha('salt' + p.password)) fail('UNAUTHENTICATED', 'the password is wrong'); u.erased = true; emails.delete(u.email); for (const [k, s] of sessions) if (s.uid === u.id) sessions.delete(k); return { data: { erased: true, archivedWorkspaces: [] } }; } },
    'workspace.create': { auth: 'user', fn: (p, u) => { if (!p.name) fail('BAD_REQUEST', 'name is required'); const w = newWs(u, p.name.trim(), p.description || ''); return { data: { workspace: view(w, u.id) }, rev: w.rev }; } },
    'workspace.list': { auth: 'user', fn: (p, u) => ({ data: { workspaces: ops['auth.me'].fn(p, u).data.workspaces } }) },
    'workspace.get': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); return { data: { workspace: view(w, u.id) }, rev: w.rev }; } },
    'workspace.sync': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); return p.rev === w.rev ? { data: { unchanged: true }, rev: w.rev } : { data: { workspace: view(w, u.id) }, rev: w.rev }; } },
    'workspace.update': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'admin'); Object.assign(w, p.fields || {}); log(w, u, 'workspace.update', 'workspace', w.id, w.name); save(w); return { data: { workspace: view(w, u.id) }, rev: w.rev }; } },
    'workspace.archive': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'owner'); w.archived = true; save(w); return { data: { archived: w.id }, rev: w.rev }; } },
    'workspace.invite': { auth: 'user', fn: (p, u) => {
      const [w] = open(p, u, 'admin');
      const code = Array.from(crypto.randomBytes(10), (b) => ALPH[b % 31]).join('');
      const i = { role: p.role || 'member', expires: now() + (p.days || 14) * 86400000, uses: p.uses || 25, used: 0, by: u.id, created: iso() };
      w.invites[code] = i; invites.set(code, w.id); save(w);
      return { data: { invite: inviteOut(code, i) }, rev: w.rev };
    } },
    'workspace.invites': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'admin'); return { data: { invites: Object.entries(w.invites).filter(([, i]) => i.expires > now() && i.used < i.uses).map(([c, i]) => inviteOut(c, i)) }, rev: w.rev }; } },
    'workspace.revokeInvite': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'admin'); const c = norm(p.code); if (!w.invites[c]) fail('NOT_FOUND', 'no such invitation'); delete w.invites[c]; invites.delete(c); save(w); return { data: { revoked: c.toUpperCase() }, rev: w.rev }; } },
    'workspace.join': { auth: 'user', fn: (p, u) => {
      const c = norm(p.code); const w = wss.get(invites.get(c));
      if (!w || !w.invites[c] || w.invites[c].expires < now() || w.invites[c].used >= w.invites[c].uses) fail('NOT_FOUND', 'no such invitation');
      if (!w.members[u.id]) { w.members[u.id] = { role: w.invites[c].role, name: u.name, email: u.email, color: u.color, joined: iso() }; w.invites[c].used++; u.workspaces.push(w.id); log(w, u, 'workspace.join', 'workspace', w.id, u.name); save(w); }
      return { data: { workspace: view(w, u.id) }, rev: w.rev };
    } },
    'workspace.setRole': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'admin'); if (!w.members[p.uid]) fail('NOT_FOUND', 'no such member'); if (p.uid === w.owner) fail('FORBIDDEN', 'the owner\'s role changes only by transfer'); w.members[p.uid].role = p.role; log(w, u, 'workspace.setRole', 'member', p.uid, w.members[p.uid].name + ' · ' + p.role); save(w); return { data: { member: { ...w.members[p.uid], id: p.uid } }, rev: w.rev }; } },
    'workspace.removeMember': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'admin'); if (!w.members[p.uid]) fail('NOT_FOUND', 'no such member'); if (p.uid === w.owner) fail('FORBIDDEN', 'the owner cannot be removed'); const nm = w.members[p.uid].name; delete w.members[p.uid]; for (const t of Object.values(w.tasks)) t.assignees = t.assignees.filter((x) => x !== p.uid); const o = users.get(p.uid); if (o) o.workspaces = o.workspaces.filter((x) => x !== w.id); log(w, u, 'workspace.removeMember', 'member', p.uid, nm); save(w); return { data: { removed: p.uid }, rev: w.rev }; } },
    'workspace.leave': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); if (w.owner === u.id) { if (Object.keys(w.members).length > 1) fail('CONFLICT', 'transfer ownership before leaving'); w.archived = true; } else delete w.members[u.id]; u.workspaces = u.workspaces.filter((x) => x !== w.id); save(w); return { data: { left: w.id } }; } },
    'workspace.transfer': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'owner'); if (!w.members[p.uid] || p.uid === u.id) fail('NOT_FOUND', 'no such other member'); w.members[u.id].role = 'admin'; w.members[p.uid].role = 'owner'; w.owner = p.uid; save(w); return { data: { workspace: view(w, u.id) }, rev: w.rev }; } },
    'task.reorder': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'member'); const out = []; for (const m of p.moves || []) { const t = w.tasks[m.id]; if (!t) fail('BAD_REQUEST', 'moves: no task ' + m.id); if (m.status) t.status = m.status; if (m.order !== undefined) t.order = m.order; if (t.status === 'done' && !t.completed) t.completed = iso(); if (t.status !== 'done') delete t.completed; t.updated = iso(); out.push(t); } log(w, u, 'task.reorder', 'task', out[0] ? out[0].id : '', out.length + ' tasks'); save(w); return { data: { tasks: out }, rev: w.rev }; } },
    'event.editOccurrence': { auth: 'user', fn: (p, u) => occOp(p, u, false) },
    'event.deleteOccurrence': { auth: 'user', fn: (p, u) => occOp(p, u, true) },
    'event.rsvp': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); const e = w.events[p.id]; if (!e) fail('NOT_FOUND', 'no such event'); const a = (e.attendees || []).find((x) => x.uid === u.id); if (!a) fail('FORBIDDEN', 'you are not invited to this event'); a.status = p.status; log(w, u, 'event.rsvp', 'event', e.id, `${e.title} · ${p.status}`); save(w); return { data: { event: e }, rev: w.rev }; } },
    'event.occurrences': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); const h = hidden(w, u.id); const f = Date.parse(p.from), t = Date.parse(p.to); return { data: { occurrences: Object.values(w.events).filter((e) => !h.has(e.id)).flatMap((e) => occurrences(e, f, t)).map(({ startMs, endMs, ...o }) => o).sort((a, b) => a.startUTC.localeCompare(b.startUTC)) }, rev: w.rev }; } },
    'freebusy.query': { auth: 'user', fn: (p, u) => {
      const [w] = open(p, u, 'viewer'); const f = Date.parse(p.from), t = Date.parse(p.to); const busy = {};
      for (const uid of p.uids || Object.keys(w.members)) {
        const iv = Object.values(w.events).filter((e) => e.busy !== false && (e.by === uid || (e.attendees || []).some((a) => a.uid === uid && a.status !== 'declined'))).flatMap((e) => occurrences(e, f, t)).map((o) => [o.startMs, o.endMs]).sort((a, b) => a[0] - b[0]);
        const m = []; for (const i of iv) { if (m.length && i[0] <= m.at(-1)[1]) m.at(-1)[1] = Math.max(m.at(-1)[1], i[1]); else m.push([...i]); }
        busy[uid] = m.map(([a, b]) => [new Date(Math.max(a, f)).toISOString().replace(/\.\d{3}Z$/, 'Z'), new Date(Math.min(b, t)).toISOString().replace(/\.\d{3}Z$/, 'Z')]);
      }
      return { data: { busy }, rev: w.rev };
    } },
    'ics.export': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); const h = hidden(w, u.id); const ev = Object.values(w.events).filter((e) => !h.has(e.id) && (!p.calendar || e.calendar === p.calendar)); return { data: { filename: w.name.replace(/[^A-Za-z0-9_-]+/g, '-') + '.ics', ics: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Computational Classnotes//CCN Project Management 1.0a1//EN', ...ev.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.id}@compclassnotes.com`, `SUMMARY:${e.title}`, `DTSTART;TZID=${e.tz}:${e.start.replace(/[-:]/g, '')}${e.allDay ? '' : '00'}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n' }, rev: w.rev }; } },
    'ics.import': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'member'); let created = 0; for (const block of String(p.ics || '').split('BEGIN:VEVENT').slice(1)) { const get = (k) => (new RegExp(`^${k}[^:\\n]*:(.*)$`, 'm').exec(block) || [])[1]; const s = get('DTSTART'); if (!s) continue; const d = s.trim().slice(0, 8); const start = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`; const id = rid('e'); w.events[id] = { ...clone(DEFAULTS.event), id, calendar: p.calendar, title: (get('SUMMARY') || '(untitled)').trim(), start, end: dateStr(parseLocal(start).days + 1), allDay: true, tz: u.tz, busy: false, by: u.id, created: iso(), updated: iso() }; created++; } save(w); return { data: { created, updated: 0, skipped: 0 }, rev: w.rev }; } },
    'comment.add': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'member'); if (p.cid) { const d = Object.values(w.comments).find((c) => c.cid === p.cid); if (d) return { data: { comment: d }, rev: w.rev }; } const c = { id: rid('k'), target: p.target, text: p.text, by: u.id, created: iso(), updated: iso(), ...(p.cid ? { cid: p.cid } : {}) }; w.comments[c.id] = c; log(w, u, 'comment.add', p.target.kind, p.target.id, p.text.slice(0, 80)); save(w); return { data: { comment: c }, rev: w.rev }; } },
    'comment.update': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'member'); const c = w.comments[p.id]; if (!c) fail('NOT_FOUND', 'no such comment'); if (c.by !== u.id) fail('FORBIDDEN', 'only its author may change a comment'); c.text = p.text; c.edited = iso(); save(w); return { data: { comment: c }, rev: w.rev }; } },
    'comment.delete': { auth: 'user', fn: (p, u) => entity.delete('comment', p, u) },
    'search.query': { auth: 'user', fn: (p, u) => {
      const [w] = open(p, u, 'viewer'); const v = view(w, u.id); const n = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); const words = n(p.q).split(/\s+/).filter(Boolean); const hits = [];
      const add = (kind, e, title, texts, project) => { const hay = n([title, ...texts].join(' • ')); if (words.every((x) => hay.includes(x))) hits.push({ kind, id: e.id, title, snippet: (texts.find((t) => t) || '').slice(0, 160), project }); };
      Object.values(v.projects).forEach((e) => add('project', e, e.name, [e.description], e.id));
      Object.values(v.tasks).forEach((e) => add('task', e, e.title, [e.notes, ...(e.checklist || []).map((c) => c.text)], e.project));
      Object.values(v.events).forEach((e) => add('event', e, e.title, [e.description, e.location], null));
      Object.values(v.comments).forEach((e) => add('comment', e, 'Comment', [e.text], null));
      return { data: { hits: hits.slice(0, p.limit || 50) }, rev: w.rev };
    } },
    'activity.list': { auth: 'user', fn: (p, u) => { const [w] = open(p, u, 'viewer'); return { data: { activity: view(w, u.id).activity.slice(0, p.limit || 50) }, rev: w.rev }; } },
    'admin.stats': { auth: 'admin', fn: () => ({ data: { users: users.size, workspaces: wss.size, sessions: sessions.size, time: iso() } }) },
  };
  for (const k of ['project', 'task', 'label', 'calendar', 'event']) for (const v of ['create', 'update', 'delete']) ops[`${k}.${v}`] = { auth: 'user', fn: (p, u) => entity[v](k, p, u) };

  function occOp(p, u, del) {
    const [w] = open(p, u, 'member'); const s = w.events[p.id];
    if (!s || !s.rrule) fail('BAD_REQUEST', 'id: not a repeating event');
    const k = parseLocal(p.occurrence); const orig = clone(s.rrule); const out = {};
    if (p.scope === 'this') s.exdates = [...new Set([...(s.exdates || []), p.occurrence])];
    else { delete s.rrule.count; s.rrule.until = dateStr(k.days - 1); }
    out.series = s;
    if (!del) {
      const sl = parseLocal(s.start), el = parseLocal(s.end), dur = (el.days - sl.days) * 1440 + el.min - sl.min;
      const base = { ...clone(s), start: p.occurrence, end: s.allDay ? dateStr(k.days + el.days - sl.days) : localStr(k.days + Math.floor((k.min + dur) / 1440), (k.min + dur) % 1440, false) };
      delete base.exdates; delete base.cid;
      if (p.scope === 'this') { delete base.rrule; base.recurrenceOf = s.id; base.recurrenceKey = p.occurrence; } else { base.rrule = orig; delete base.rrule.count; base.exdates = []; }
      const ne = { ...base, ...cleanFields('event', p.fields, w, u.id, s), id: rid('e'), by: u.id, created: iso(), updated: iso() };
      if (p.scope === 'this') delete ne.rrule;
      w.events[ne.id] = ne; out.event = ne;
    }
    save(w); return { data: out, rev: w.rev };
  }
  const norm = (c) => String(c || '').replace(/[\s-]/g, '').toLowerCase();
  const inviteOut = (code, i) => ({ code: `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`.toUpperCase(), role: i.role, expires: new Date(i.expires).toISOString().replace(/\.\d{3}Z$/, 'Z'), uses: i.uses, used: i.used, by: i.by });

  /** The HTTP side: the same form fields as the real kernel. */
  function handle(form) {
    const op = form.get('op'); const kernel = 'CCNPMKernel 1.0a1';
    try {
      if (!ops[op]) fail('BAD_OP', 'unknown operation ' + op);
      let payload = {};
      const b = form.get('payload_b64'), raw = form.get('payload');
      if (b) payload = JSON.parse(Buffer.from(b, 'base64').toString('utf8')); else if (raw) payload = JSON.parse(raw);
      const s = ops[op]; const tok = form.get('token') || '';
      const u = s.auth === 'user' ? auth(tok) : null;
      if (s.auth === 'admin' && form.get('passkey') !== 'test-pass-key-0123456789') fail('FORBIDDEN', 'the pass key is wrong');
      const r = s.fn(payload, u, tok);
      return { ok: true, data: clone(r.data), ...(r.rev !== undefined ? { rev: r.rev } : {}), kernel };
    } catch (e) {
      return { ok: false, error: { code: e.code || 'INTERNAL', message: e.message }, kernel };
    }
  }
  /** Direct calls, for seeding: call(op, payload, token) → data, throwing on refusal. */
  function call(op, payload = {}, token = '') {
    const f = new URLSearchParams({ op, token, payload: JSON.stringify(payload) });
    const r = handle(f);
    if (!r.ok) throw new Fail(r.error.code, `${op}: ${r.error.message}`);
    return r.data;
  }
  return { handle, call, ops, users, wss };
}
