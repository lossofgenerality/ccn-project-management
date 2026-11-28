// CCN Project Management · the page's copy of the kernel's state
// © Computational Classnotes · CC BY-NC-SA 4.0
//
// The kernel holds the record. The page keeps a copy of the current workspace (in localStorage, so that it opens
// at once and can be read offline), and a queue of changes waiting for the kernel. A change is drawn at once
// ("optimistic"), sent in order, and replaced by the kernel's answer. When the kernel refuses a change, the copy
// is reloaded from the kernel and the refusal is shown. Creating calls carry a client id (cid), so a change sent
// twice after a lost connection is made only once.

import { call, KernelError, onReachability } from './api.js';
import { guessTimeZone } from './dates.js';

const LS = {
  get(k, d = null) { try { const v = localStorage.getItem('ccnpm.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ccnpm.' + k, JSON.stringify(v)); } catch { /* storage full or disabled */ } },
  del(k) { try { localStorage.removeItem('ccnpm.' + k); } catch { /* ignore */ } },
};

export const COLL = { project: 'projects', task: 'tasks', label: 'labels', calendar: 'calendars', event: 'events', comment: 'comments' };
const DEFAULTS = {
  project: { color: '#FA8F2B', status: 'active', description: '' },
  task: { status: 'todo', priority: 'none', assignees: [], labels: [], checklist: [], dependsOn: [], notes: '', milestone: false, project: null },
  label: { color: '#64748B' }, calendar: { color: '#2F6FED', visibility: 'team' },
  event: { allDay: false, description: '', location: '', attendees: [], reminders: [], exdates: [] },
};

const state = {
  token: null, user: null, workspaces: [], wsId: null, ws: null,
  queue: [], online: true, syncing: false, lastSync: null, error: null, v: 0,
};
const subs = new Set();
let notifyTimer = null;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
function notify() { clearTimeout(notifyTimer); notifyTimer = setTimeout(() => subs.forEach((f) => f(state)), 0); }
export const get = () => state;
const toastSubs = new Set();
export const onToast = (f) => toastSubs.add(f);
export const toast = (msg, kind = 'info') => toastSubs.forEach((f) => f(msg, kind));

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

function persist() {
  state.v++;
  LS.set('session', { token: state.token, user: state.user, workspaces: state.workspaces, wsId: state.wsId });
  if (state.ws) LS.set('ws.' + state.ws.id, state.ws);
  LS.set('queue', state.queue);
}

async function k(op, payload = {}) { return call(op, payload, { token: state.token || '' }); }

// ── session ────────────────────────────────────────────────────────────────
export function init() {
  const s = LS.get('session');
  if (s && s.token) {
    Object.assign(state, s);
    state.queue = LS.get('queue', []);
    if (state.wsId) state.ws = LS.get('ws.' + state.wsId);
  }
  onReachability((v) => { state.online = v; state.v++; notify(); if (v) flush(); });
  window.addEventListener('online', () => { flush(); sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  setInterval(() => { if (!document.hidden) sync(); }, 20000);
  if (state.token) refreshMe().then(() => sync()).then(flush);
  notify();
}

async function signedIn(data) {
  state.token = data.token; state.user = data.user; state.queue = [];
  await refreshMe();
  const first = data.workspace ? data.workspace.id : (state.workspaces[0] && state.workspaces[0].id);
  if (data.workspace) { state.ws = data.workspace; state.ws.rev = data._rev ?? state.ws.rev; }
  await selectWorkspace(first);
}

export async function register(email, name, password) {
  const data = await call('auth.register', { email, name, password, tz: guessTimeZone() });
  await signedIn(data);
}
export async function login(email, password) {
  const data = await call('auth.login', { email, password });
  await signedIn(data);
}
export async function logout(everywhere = false) {
  try { await k(everywhere ? 'auth.logoutAll' : 'auth.logout'); } catch { /* the session ends here regardless */ }
  forget();
}
export function forget() {
  for (const w of state.workspaces) LS.del('ws.' + w.id);
  LS.del('session'); LS.del('queue');
  Object.assign(state, { token: null, user: null, workspaces: [], wsId: null, ws: null, queue: [] });
  notify();
}

export async function refreshMe() {
  try {
    const d = await k('auth.me');
    state.user = d.user; state.workspaces = d.workspaces;
    if (state.wsId && !state.workspaces.some((w) => w.id === state.wsId)) { state.wsId = null; state.ws = null; }
    if (!state.wsId && state.workspaces.length) await selectWorkspace(state.workspaces[0].id);
    persist(); notify();
  } catch (e) { handleAuth(e); }
}

function handleAuth(e) {
  if (e instanceof KernelError && e.code === 'UNAUTHENTICATED' && state.token) { forget(); toast('Your session has ended. Please sign in again.', 'warn'); }
}

export async function selectWorkspace(id) {
  if (!id) return;
  state.wsId = id;
  const cached = LS.get('ws.' + id);
  if (cached) state.ws = cached; else if (!state.ws || state.ws.id !== id) state.ws = null;
  persist(); notify();
  await sync(true);
}

// ── keeping current ────────────────────────────────────────────────────────
export async function sync(force = false) {
  if (!state.token || !state.wsId || state.syncing) return;
  state.syncing = true; notify();
  try {
    const wsId = state.wsId;
    const d = await k('workspace.sync', { ws: wsId, rev: force || !state.ws || state.ws.id !== wsId ? -1 : state.ws.rev });
    if (wsId !== state.wsId) return;
    if (d.workspace) {
      const doc = d.workspace; doc.rev = d._rev ?? doc.rev;
      for (const item of state.queue) if (item.ws === doc.id) applyLocal(doc, item);
      state.ws = doc;
      persist();
    }
    state.lastSync = Date.now(); state.error = null;
  } catch (e) {
    handleAuth(e);
    if (e.code === 'NOT_FOUND' || e.code === 'FORBIDDEN') { LS.del('ws.' + state.wsId); state.wsId = null; state.ws = null; await refreshMe(); }
    else if (e.code !== 'NETWORK') state.error = e.message;
  } finally { state.syncing = false; notify(); }
}

// ── changes ────────────────────────────────────────────────────────────────
function applyLocal(ws, item) {
  const { op, payload } = item;
  const [kind, verb] = op.split('.');
  const coll = COLL[kind];
  if (!coll || !ws[coll]) {
    if (op === 'task.reorder') for (const m of payload.moves) { const t = ws.tasks[m.id]; if (t) Object.assign(t, { status: m.status ?? t.status, order: m.order ?? t.order }); }
    return;
  }
  if (verb === 'create' || verb === 'add') {
    if (Object.values(ws[coll]).some((e) => e.cid === payload.cid)) return;
    const fields = kind === 'comment' ? { target: payload.target, text: payload.text } : payload.fields;
    ws[coll][item.tmpId] = { ...(DEFAULTS[kind] || {}), ...fields, id: item.tmpId, cid: payload.cid, by: state.user && state.user.id, created: nowIso(), updated: nowIso(), _pending: true };
  } else if (verb === 'update') {
    const e = ws[coll][payload.id];
    if (e) Object.assign(e, kind === 'comment' ? { text: payload.text } : payload.fields, { _pending: true });
  } else if (verb === 'delete') {
    delete ws[coll][payload.id];
    if (kind === 'project') for (const [id, t] of Object.entries(ws.tasks)) if (t.project === payload.id) delete ws.tasks[id];
    if (kind === 'calendar') for (const [id, e] of Object.entries(ws.events)) if (e.calendar === payload.id) delete ws.events[id];
  }
}

/** Queue a change, draw it at once, and send it. Returns the entity as drawn (with a temporary id for a new one). */
export function mutate(op, payload) {
  if (!state.ws) throw new Error('no workspace');
  const item = { op, payload: { ws: state.ws.id, ...payload }, ws: state.ws.id, at: Date.now() };
  if (/\.(create|add)$/.test(op)) { item.payload.cid = item.payload.cid || 'c' + rid(); item.tmpId = 'tmp_' + item.payload.cid; }
  applyLocal(state.ws, item);
  state.queue.push(item);
  persist(); notify(); flush();
  const [kind] = op.split('.');
  return item.tmpId ? state.ws[COLL[kind]][item.tmpId] : (payload.id && COLL[kind] ? state.ws[COLL[kind]][payload.id] : null);
}

let flushing = false;
let retryTimer = null;
export async function flush() {
  if (flushing || !state.token) return;
  flushing = true;
  try {
    while (state.queue.length) {
      const item = state.queue[0];
      let d;
      try { d = await k(item.op, item.payload); }
      catch (e) {
        if (e.code === 'NETWORK') { clearTimeout(retryTimer); retryTimer = setTimeout(flush, 8000); break; }
        state.queue.shift(); persist();
        handleAuth(e);
        toast(`Not saved: ${e.message}`, 'error');
        await sync(true);
        continue;
      }
      state.queue.shift();
      const [kind] = item.op.split('.');
      const coll = COLL[kind];
      const ws = state.ws && state.ws.id === item.ws ? state.ws : null;
      if (ws) {
        const ent = d[kind];
        if (item.tmpId && ent) {
          delete ws[coll][item.tmpId];
          ws[coll][ent.id] = ent;
          const re = new RegExp(item.tmpId, 'g');
          for (const q of state.queue) q.payload = JSON.parse(JSON.stringify(q.payload).replace(re, ent.id));
          renameEverywhere(ws, item.tmpId, ent.id);
          tmpRenames.set(item.tmpId, ent.id);
        } else if (ent && coll) ws[coll][ent.id] = Object.assign(ws[coll][ent.id] || {}, ent, { _pending: false });
        if (d.tasks) for (const t of d.tasks) ws.tasks[t.id] = t;
        if (d._rev !== undefined) { if (d._rev === ws.rev + 1) ws.rev = d._rev; else setTimeout(() => sync(), 50); }
        for (const q of state.queue) if (q.ws === ws.id) { /* still pending: keep drawn */ }
      }
      persist(); notify();
    }
  } finally { flushing = false; }
}

const tmpRenames = new Map();
/** A temporary id becomes the kernel's id; anything still holding the temporary one can ask. */
export const resolveId = (id) => tmpRenames.get(id) || id;
function renameEverywhere(ws, from, to) {
  const swap = (v) => (v === from ? to : v);
  for (const t of Object.values(ws.tasks)) { t.project = swap(t.project); t.parent = swap(t.parent); t.dependsOn = (t.dependsOn || []).map(swap); t.labels = (t.labels || []).map(swap); }
  for (const e of Object.values(ws.events)) { e.calendar = swap(e.calendar); e.task = swap(e.task); }
  for (const c of Object.values(ws.comments)) if (c.target) c.target.id = swap(c.target.id);
}

// ── conveniences ───────────────────────────────────────────────────────────
export const create = (kind, fields) => mutate(`${kind}.create`, { fields });
export const update = (kind, id, fields) => mutate(`${kind}.update`, { id: resolveId(id), fields });
export const remove = (kind, id) => mutate(`${kind}.delete`, { id: resolveId(id) });
export const reorder = (moves) => mutate('task.reorder', { moves });
export const comment = (target, text) => mutate('comment.add', { target, text });

/** Calls that are not drawn in advance: they go straight to the kernel, then the copy is brought up to date. */
export async function direct(op, payload = {}, { resync = true } = {}) {
  const d = await k(op, state.ws && !('ws' in payload) && op !== 'workspace.join' && op !== 'workspace.create' && !/^(auth|user)\./.test(op) ? { ws: state.ws.id, ...payload } : payload);
  if (resync) await sync();
  return d;
}

export async function createWorkspace(name) {
  const d = await k('workspace.create', { name });
  await refreshMe(); await selectWorkspace(d.workspace.id);
  return d.workspace;
}
export async function joinWorkspace(code) {
  const d = await k('workspace.join', { code });
  await refreshMe(); await selectWorkspace(d.workspace.id);
  return d.workspace;
}
export async function updateUser(fields) {
  const d = await k('user.update', { fields });
  state.user = d.user; persist(); notify(); await sync(true);
  return d.user;
}

// ── reading the copy ───────────────────────────────────────────────────────
export const me = () => state.user;
export const ws = () => state.ws;
export const role = () => (state.ws && state.user && state.ws.members[state.user.id] ? state.ws.members[state.user.id].role : 'viewer');
export const can = (min) => ({ viewer: 1, member: 2, admin: 3, owner: 4 })[role()] >= ({ viewer: 1, member: 2, admin: 3, owner: 4 })[min];
export const member = (uid) => (state.ws && state.ws.members[uid]) || { name: 'Former member', color: '#94A3B8' };
export const tz = () => (state.user && state.user.tz) || guessTimeZone();
export const weekStart = () => (state.user && state.user.weekStart) || 1;
export const pending = () => state.queue.length;
export const hiddenCalendars = () => new Set(LS.get('hiddenCalendars.' + state.wsId, []));
export function toggleCalendar(id) {
  const h = hiddenCalendars();
  h.has(id) ? h.delete(id) : h.add(id);
  LS.set('hiddenCalendars.' + state.wsId, [...h]); state.v++; notify();
}
export const pref = (k, d) => LS.get('pref.' + k, d);
export const setPref = (k, v) => { LS.set('pref.' + k, v); state.v++; notify(); };
