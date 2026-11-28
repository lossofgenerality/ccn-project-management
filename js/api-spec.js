// CCN Project Management · the specification of every kernel call
// © Computational Classnotes · CC BY-NC-SA 4.0
// By Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory
//
// This file is the single source of truth for the API of CCNPMKernel, the Wolfram Cloud kernel.
// docs/API.md is generated from it (tools/build-docs.mjs), the mock kernel used in the tests is checked
// against it (tests/conformance.mjs), and the kernel's own operation table is checked against it.

export const PROTOCOL = {
  url: 'https://www.wolframcloud.com/obj/ccn2/CCNPMKernel',
  method: 'POST',
  contentType: 'application/x-www-form-urlencoded',
  fields: [
    ['op', 'string', 'yes', 'The operation, for example `task.create`.'],
    ['token', 'string', 'for signed-in calls', 'The session token returned by `auth.register` or `auth.login`.'],
    ['payload_b64', 'string', 'no', 'The parameters, as a JSON object encoded in UTF-8 and then in Base64. Preferred by the app, since it survives every proxy unchanged.'],
    ['payload', 'string', 'no', 'The parameters as plain JSON text, for convenience with `curl`. Ignored when `payload_b64` is present.'],
    ['passkey', 'string', 'admin calls only', 'The administrator pass key, held in the Wolfram Cloud object `CCNPM/passkey`.'],
  ],
  envelopeOk: '{"ok": true, "data": { … }, "rev": 12, "kernel": "CCNPMKernel 1.0a1"}',
  envelopeErr: '{"ok": false, "error": {"code": "FORBIDDEN", "message": "viewers cannot change tasks"}, "kernel": "CCNPMKernel 1.0a1"}',
};

export const ERRORS = [
  ['BAD_OP', 'The operation is not known to this kernel.'],
  ['BAD_REQUEST', 'A parameter is missing, of the wrong type, or out of range. The message names it.'],
  ['UNAUTHENTICATED', 'No token, an unknown token, or an expired session. Sign in again.'],
  ['FORBIDDEN', 'Signed in, but the role in this workspace does not permit the action.'],
  ['NOT_FOUND', 'The workspace, entity or invitation does not exist (or is not visible to the caller).'],
  ['CONFLICT', 'The request contradicts the stored state, for example an e-mail address already registered.'],
  ['LOCKED', 'Too many failed sign-ins; the account is locked for fifteen minutes.'],
  ['INTERNAL', 'An unexpected failure inside the kernel. The message carries no secret.'],
];

export const ROLES = [
  ['owner', 4, 'Everything, including transferring ownership and archiving the workspace. One per workspace.'],
  ['admin', 3, 'Manages members and invitations; changes and deletes anything.'],
  ['member', 2, 'Creates and changes projects, tasks, calendars and events; deletes what they created.'],
  ['viewer', 1, 'Reads everything visible to them; answers invitations to events; cannot change anything else.'],
];

// Field types used below, checked by the kernel:
//   str ≤ 200 characters · text ≤ 20 000 · color #RRGGBB · date YYYY-MM-DD · local YYYY-MM-DD or YYYY-MM-DDTHH:MM
//   tz an IANA time-zone name · uid a member's user id · ref an id in the same workspace · bool · int · num
export const ENTITIES = {
  user: {
    about: 'A person with an account. Held in `CCNPM/users/<id>`; the e-mail index is `CCNPM/emails/<SHA-256 of the address>`.',
    fields: [
      ['id', 'string', 'kernel', '`u_` followed by twelve characters.'],
      ['email', 'string', 'register', 'Lower-cased; unique.'],
      ['name', 'str', 'register, user.update', 'Display name.'],
      ['tz', 'tz', 'register, user.update', 'Home time zone, for example `Europe/Dublin`.'],
      ['color', 'color', 'user.update', 'Avatar colour.'],
      ['weekStart', 'int', 'user.update', '1 = Monday … 7 = Sunday. Default 1.'],
      ['workspaces', 'list', 'kernel', 'Ids of the workspaces the user belongs to.'],
      ['created', 'string', 'kernel', 'ISO 8601 UTC.'],
    ],
  },
  workspace: {
    about: 'A team (or one person) and everything they plan together. Held as one document, `CCNPM/ws/<id>`, with a revision number that grows by one at every change.',
    fields: [
      ['id', 'string', 'kernel', '`w_…`'],
      ['name', 'str', 'create, update', 'Required.'],
      ['description', 'text', 'create, update', ''],
      ['owner', 'uid', 'kernel, transfer', ''],
      ['members', 'object', 'kernel', 'Keyed by user id: `{role, name, email, color, joined}`.'],
      ['projects, tasks, calendars, events, labels, comments', 'object', 'kernel', 'Each keyed by id.'],
      ['activity', 'list', 'kernel', 'The latest 300 changes: `{at, by, op, kind, id, title}`.'],
      ['rev', 'int', 'kernel', 'Revision number.'],
      ['created, updated', 'string', 'kernel', 'ISO 8601 UTC.'],
    ],
  },
  project: {
    about: 'A body of work with tasks, a lead, dates and a status.',
    fields: [
      ['name', 'str', 'required', ''],
      ['description', 'text', '', ''],
      ['color', 'color', '', 'Default `#FA8F2B`.'],
      ['status', 'enum', '', '`active` (default), `on_hold`, `done`, `archived`.'],
      ['start, due', 'date', '', ''],
      ['lead', 'uid', '', ''],
    ],
  },
  task: {
    about: 'A unit of work, shown on the board, the list, the timeline and (when it has a due date) the calendar.',
    fields: [
      ['title', 'str', 'required', ''],
      ['project', 'ref', '', 'A project id, or null for the workspace inbox.'],
      ['notes', 'text', '', ''],
      ['status', 'enum', '', '`todo` (default), `doing`, `review`, `done`.'],
      ['priority', 'enum', '', '`none` (default), `low`, `medium`, `high`, `urgent`.'],
      ['assignees', 'list of uid', '', ''],
      ['labels', 'list of ref', '', 'Label ids.'],
      ['start, due', 'date', '', 'Due must not precede start.'],
      ['estimate', 'num', '', 'Hours, 0 to 10 000.'],
      ['checklist', 'list', '', 'Up to 100 items `{text, done}`.'],
      ['parent', 'ref', '', 'A parent task, for sub-tasks.'],
      ['dependsOn', 'list of ref', '', 'Tasks that must finish first (drawn on the timeline).'],
      ['milestone', 'bool', '', 'Drawn as a diamond on the timeline.'],
      ['order', 'num', '', 'Position within its column on the board.'],
      ['completed', 'string', 'kernel', 'Set when the status becomes `done`.'],
    ],
  },
  label: {
    about: 'A coloured tag for tasks.',
    fields: [['name', 'str', 'required', ''], ['color', 'color', '', '']],
  },
  calendar: {
    about: 'A named, coloured set of events. A private calendar, with its events, is visible only to its owner; others see its events only as busy time.',
    fields: [
      ['name', 'str', 'required', ''],
      ['color', 'color', '', ''],
      ['visibility', 'enum', '', '`team` (default) or `private`.'],
      ['owner', 'uid', 'kernel', 'The creator.'],
    ],
  },
  event: {
    about: 'Something that happens at a time: once, or repeating by a rule. Times are wall-clock times in the event\'s time zone, so a weekly 09:00 meeting stays at 09:00 across summer-time changes.',
    fields: [
      ['title', 'str', 'required', ''],
      ['calendar', 'ref', 'required', ''],
      ['start, end', 'local', 'required', '`YYYY-MM-DDTHH:MM`, or `YYYY-MM-DD` when all-day (the end date is then exclusive).'],
      ['allDay', 'bool', '', ''],
      ['tz', 'tz', '', 'Default: the creator\'s time zone.'],
      ['description, location, url', 'text / str', '', ''],
      ['rrule', 'object', '', '`{freq: DAILY|WEEKLY|MONTHLY|YEARLY, interval, count, until, byday, bymonthday}`. `byday` holds `MO`…`SU`, with an ordinal for monthly rules (`2TU`, `-1FR`). `until` is a date, inclusive.'],
      ['exdates', 'list', '', 'Occurrence keys (local start) removed from the series.'],
      ['recurrenceOf', 'ref', 'kernel', 'Set on an occurrence that was edited on its own.'],
      ['recurrenceKey', 'string', 'kernel', 'The key of the occurrence it replaces.'],
      ['attendees', 'list', '', '`{uid, status}`; status `needs-action`, `accepted`, `tentative`, `declined`.'],
      ['reminders', 'list of int', '', 'Minutes before the start, up to 10 values, each 0 to 40 320.'],
      ['busy', 'bool', '', 'Counts as busy time. Default: true, or false for all-day events.'],
      ['color', 'color', '', 'Overrides the calendar\'s colour.'],
      ['task', 'ref', '', 'A linked task.'],
      ['icsUid', 'string', 'kernel', 'The UID it was imported with.'],
    ],
  },
  comment: {
    about: 'A remark on a task, event or project.',
    fields: [
      ['target', 'object', 'required', '`{kind: task|event|project, id}`'],
      ['text', 'text', 'required', 'Up to 5 000 characters.'],
      ['by, created, edited', '', 'kernel', ''],
    ],
  },
};

// Every common field of mutable entities: id, created, updated, by (creator), cid (the client's id, see below).
// cid: any create call may carry `cid`, a client-made id. If an entity with the same cid already exists in the
// workspace, the kernel returns it instead of creating a second one, so an offline queue may be replayed safely.

const P = (name, type, req, desc) => ({ name, type, req, desc });
const WS = P('ws', 'string', true, 'Workspace id.');
const ID = (k) => P('id', 'string', true, `The ${k}'s id.`);

function crud(kind, plural, extra = {}) {
  return [
    {
      op: `${kind}.create`, auth: 'user', role: extra.createRole || 'member', group: plural,
      summary: `Creates a ${kind}.`,
      params: [WS, P('fields', 'object', true, `The ${kind}'s fields (see the ${kind} entity).`), P('cid', 'string', false, 'Client id, for safe replay.')],
      returns: `{${kind}: {…}}`,
      example: extra.example || { ws: 'w_k3v9x2m8q4tz', fields: { name: 'Example' } },
    },
    {
      op: `${kind}.update`, auth: 'user', role: 'member', group: plural,
      summary: `Changes some fields of a ${kind}; fields not sent are left as they are. A field sent as null is cleared.`,
      params: [WS, ID(kind), P('fields', 'object', true, 'Only the fields to change.')],
      returns: `{${kind}: {…}}`,
      example: { ws: 'w_k3v9x2m8q4tz', id: `${kind[0]}_7fhq2m0c9xab`, fields: extra.updateExample || { name: 'Renamed' } },
    },
    {
      op: `${kind}.delete`, auth: 'user', role: 'member', group: plural,
      summary: `Removes a ${kind} from the workspace.${extra.deleteNote ? ' ' + extra.deleteNote : ''} Members may remove only what they created; admins and the owner may remove anything.`,
      params: [WS, ID(kind)],
      returns: extra.deleteReturns || '{deleted: "<id>"}',
      example: { ws: 'w_k3v9x2m8q4tz', id: `${kind[0]}_7fhq2m0c9xab` },
    },
  ];
}

export const OPS = [
  // ── system ──────────────────────────────────────────────────────────────
  { op: 'system.ping', auth: 'none', group: 'system', summary: 'Answers whether the kernel is live, its version, the time, and whether storage and the pass key can be read (true or false only).',
    params: [], returns: '{kernel, version, time, storage, passkey_found}', example: {} },
  { op: 'system.ops', auth: 'none', group: 'system', summary: 'Lists every operation the kernel knows, with the authentication each needs.',
    params: [], returns: '{ops: [{op, auth}]}', example: {} },

  // ── accounts ────────────────────────────────────────────────────────────
  { op: 'auth.register', auth: 'none', group: 'accounts', summary: 'Creates an account and a first workspace, "Personal", with one calendar, and signs in.',
    params: [P('email', 'string', true, 'A valid e-mail address, not yet registered.'), P('name', 'string', true, 'Display name, 1 to 80 characters.'), P('password', 'string', true, 'At least 10 characters.'), P('tz', 'string', false, 'IANA time zone; default `UTC`.')],
    returns: '{token, expires, user, workspace}', errors: ['CONFLICT if the address is registered'],
    example: { email: 'ada@example.org', name: 'Ada', password: 'correct horse battery', tz: 'Europe/Dublin' } },
  { op: 'auth.login', auth: 'none', group: 'accounts', summary: 'Signs in and returns a new session token, valid for 30 days. Ten failures in a row lock the account for fifteen minutes.',
    params: [P('email', 'string', true, ''), P('password', 'string', true, '')],
    returns: '{token, expires, user}', errors: ['UNAUTHENTICATED for a wrong address or password', 'LOCKED'],
    example: { email: 'ada@example.org', password: 'correct horse battery' } },
  { op: 'auth.logout', auth: 'user', group: 'accounts', summary: 'Ends this session; the token stops working at once.',
    params: [], returns: '{loggedOut: true}', example: {} },
  { op: 'auth.logoutAll', auth: 'user', group: 'accounts', summary: 'Ends every session of the account, on every device.',
    params: [], returns: '{loggedOut: <number of sessions>}', example: {} },
  { op: 'auth.me', auth: 'user', group: 'accounts', summary: 'Returns the signed-in user and a summary of each of their workspaces.',
    params: [], returns: '{user, workspaces: [{id, name, role, rev, members}]}', example: {} },
  { op: 'auth.changePassword', auth: 'user', group: 'accounts', summary: 'Changes the password. Other sessions are ended; this one stays.',
    params: [P('current', 'string', true, ''), P('password', 'string', true, 'At least 10 characters.')],
    returns: '{changed: true}', example: { current: 'correct horse battery', password: 'a longer new passphrase' } },
  { op: 'user.update', auth: 'user', group: 'accounts', summary: 'Changes the display name, time zone, colour or first day of the week. The new name and colour are copied into every workspace.',
    params: [P('fields', 'object', true, '`name`, `tz`, `color`, `weekStart`.')],
    returns: '{user}', example: { fields: { name: 'Ada L.', tz: 'Europe/London', weekStart: 1 } } },
  { op: 'user.erase', auth: 'user', group: 'accounts', summary: 'Erases the account\'s personal data (GDPR Article 17): leaves every workspace, overwrites the record with a tombstone and ends all sessions. A workspace the user owns with other members must first be transferred. The cloud objects themselves are left for the owner of the service to remove, as the cloud rules require.',
    params: [P('password', 'string', true, 'The current password, as confirmation.')],
    returns: '{erased: true, archivedWorkspaces: [ids]}', errors: ['CONFLICT if the user owns a shared workspace'], example: { password: 'correct horse battery' } },

  // ── workspaces and teams ────────────────────────────────────────────────
  { op: 'workspace.create', auth: 'user', group: 'workspaces', summary: 'Creates a workspace owned by the caller, with one team calendar.',
    params: [P('name', 'string', true, ''), P('description', 'string', false, '')], returns: '{workspace}', example: { name: 'Laplacian Lab' } },
  { op: 'workspace.list', auth: 'user', group: 'workspaces', summary: 'Summaries of the caller\'s workspaces.',
    params: [], returns: '{workspaces: [{id, name, role, rev, members, updated}]}', example: {} },
  { op: 'workspace.get', auth: 'user', role: 'viewer', group: 'workspaces', summary: 'The whole workspace as the caller may see it: private calendars of others and their events are left out, and invitations are shown only to admins.',
    params: [WS], returns: '{workspace}', example: { ws: 'w_k3v9x2m8q4tz' } },
  { op: 'workspace.sync', auth: 'user', role: 'viewer', group: 'workspaces', summary: 'The cheap way to stay current: if `rev` is the current revision, answers `{unchanged: true}`; otherwise the whole workspace, as `workspace.get`.',
    params: [WS, P('rev', 'int', false, 'The revision the caller holds.')], returns: '{unchanged: true} or {workspace}', example: { ws: 'w_k3v9x2m8q4tz', rev: 41 } },
  { op: 'workspace.update', auth: 'user', role: 'admin', group: 'workspaces', summary: 'Renames the workspace or changes its description.',
    params: [WS, P('fields', 'object', true, '`name`, `description`.')], returns: '{workspace}', example: { ws: 'w_k3v9x2m8q4tz', fields: { name: 'Laplacian Lab 2027' } } },
  { op: 'workspace.archive', auth: 'user', role: 'owner', group: 'workspaces', summary: 'Archives the workspace: it disappears from every member\'s list and becomes read-only. Nothing is deleted.',
    params: [WS], returns: '{archived: "<id>"}', example: { ws: 'w_k3v9x2m8q4tz' } },
  { op: 'workspace.invite', auth: 'user', role: 'admin', group: 'workspaces', summary: 'Makes an invitation code, to be sent to people by any means. Anyone with the code and an account may join, with the role given, until it expires or is used up.',
    params: [WS, P('role', 'string', false, '`admin`, `member` (default) or `viewer`.'), P('days', 'int', false, 'Lifetime, 1 to 90 days; default 14.'), P('uses', 'int', false, 'How many people may use it, 1 to 500; default 25.')],
    returns: '{invite: {code, role, expires, uses, used}}', example: { ws: 'w_k3v9x2m8q4tz', role: 'member', days: 7 } },
  { op: 'workspace.invites', auth: 'user', role: 'admin', group: 'workspaces', summary: 'Lists the workspace\'s invitations that are still valid.',
    params: [WS], returns: '{invites: [{code, role, expires, uses, used, by}]}', example: { ws: 'w_k3v9x2m8q4tz' } },
  { op: 'workspace.revokeInvite', auth: 'user', role: 'admin', group: 'workspaces', summary: 'Withdraws an invitation code at once.',
    params: [WS, P('code', 'string', true, '')], returns: '{revoked: "<code>"}', example: { ws: 'w_k3v9x2m8q4tz', code: 'K7Q2-M9XA-PZ' } },
  { op: 'workspace.join', auth: 'user', group: 'workspaces', summary: 'Joins the workspace an invitation code belongs to.',
    params: [P('code', 'string', true, 'Spaces, dashes and case are ignored.')], returns: '{workspace}', errors: ['NOT_FOUND for an unknown, expired or used-up code'], example: { code: 'K7Q2-M9XA-PZ' } },
  { op: 'workspace.setRole', auth: 'user', role: 'admin', group: 'workspaces', summary: 'Changes a member\'s role. Only the owner may make or unmake admins; the owner\'s role changes only by `workspace.transfer`.',
    params: [WS, P('uid', 'string', true, ''), P('role', 'string', true, '`admin`, `member` or `viewer`.')], returns: '{member}', example: { ws: 'w_k3v9x2m8q4tz', uid: 'u_9c2kd81mzq0a', role: 'viewer' } },
  { op: 'workspace.removeMember', auth: 'user', role: 'admin', group: 'workspaces', summary: 'Removes a member. Their tasks stay, unassigned from them; their private calendars are removed with them.',
    params: [WS, P('uid', 'string', true, '')], returns: '{removed: "<uid>"}', example: { ws: 'w_k3v9x2m8q4tz', uid: 'u_9c2kd81mzq0a' } },
  { op: 'workspace.leave', auth: 'user', role: 'viewer', group: 'workspaces', summary: 'Leaves a workspace. The owner must transfer ownership first, unless alone, in which case the workspace is archived.',
    params: [WS], returns: '{left: "<ws>"}', example: { ws: 'w_k3v9x2m8q4tz' } },
  { op: 'workspace.transfer', auth: 'user', role: 'owner', group: 'workspaces', summary: 'Hands ownership to another member; the former owner becomes an admin.',
    params: [WS, P('uid', 'string', true, 'The new owner.')], returns: '{workspace}', example: { ws: 'w_k3v9x2m8q4tz', uid: 'u_9c2kd81mzq0a' } },

  // ── projects, tasks, labels ─────────────────────────────────────────────
  ...crud('project', 'projects', { example: { ws: 'w_k3v9x2m8q4tz', fields: { name: 'Website relaunch', color: '#2F6FED', start: '2026-12-01', due: '2027-02-26', lead: 'u_9c2kd81mzq0a' } }, deleteNote: 'Its tasks, and their comments, are removed with it.', deleteReturns: '{deleted: "<id>", tasks: <number removed>}' }),
  ...crud('task', 'tasks', { example: { ws: 'w_k3v9x2m8q4tz', fields: { title: 'Draft the brief', project: 'p_7fhq2m0c9xab', status: 'todo', priority: 'high', due: '2026-12-04', assignees: ['u_9c2kd81mzq0a'] } }, updateExample: { status: 'done' }, deleteNote: 'Its comments go with it; its sub-tasks lose their parent; other tasks stop depending on it.' }),
  { op: 'task.reorder', auth: 'user', role: 'member', group: 'tasks', summary: 'Moves several tasks at once (as after a drag on the board): sets each one\'s status and order in a single revision.',
    params: [WS, P('moves', 'list', true, '`[{id, status, order}]`, up to 200.')], returns: '{tasks: [{…}]}', example: { ws: 'w_k3v9x2m8q4tz', moves: [{ id: 't_7fhq2m0c9xab', status: 'doing', order: 1 }] } },
  ...crud('label', 'labels', { example: { ws: 'w_k3v9x2m8q4tz', fields: { name: 'Design', color: '#8B5CF6' } }, deleteNote: 'It is taken off every task.' }),

  // ── calendars and events ────────────────────────────────────────────────
  ...crud('calendar', 'calendars', { example: { ws: 'w_k3v9x2m8q4tz', fields: { name: 'Lectures', color: '#0EA5E9', visibility: 'team' } }, deleteNote: 'Its events are removed with it. A workspace keeps at least one calendar.', deleteReturns: '{deleted: "<id>", events: <number removed>}' }),
  ...crud('event', 'events', { example: { ws: 'w_k3v9x2m8q4tz', fields: { title: 'Weekly review', calendar: 'c_3m9q2x7a1kzd', start: '2026-12-07T09:00', end: '2026-12-07T09:45', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY', byday: ['MO'] }, reminders: [10], attendees: [{ uid: 'u_9c2kd81mzq0a' }] } }, updateExample: { location: 'Room 2.14' }, deleteNote: 'For a repeating event, the whole series and its separately edited occurrences.' }),
  { op: 'event.editOccurrence', auth: 'user', role: 'member', group: 'events', summary: 'Changes one occurrence of a repeating event (`scope: "this"`: the occurrence is excluded from the series and a separate event made for it), or this and every later one (`scope: "following"`: the series ends before it and a new series begins with the changes).',
    params: [WS, ID('event'), P('occurrence', 'string', true, 'The occurrence key: its local start, as returned by `event.occurrences`.'), P('scope', 'string', true, '`this` or `following`.'), P('fields', 'object', true, 'The changes, as in `event.update`.')],
    returns: '{series: {…}, event: {…}}', example: { ws: 'w_k3v9x2m8q4tz', id: 'e_5n2c8q1xk0ra', occurrence: '2026-12-14T09:00', scope: 'this', fields: { start: '2026-12-14T10:00', end: '2026-12-14T10:45' } } },
  { op: 'event.deleteOccurrence', auth: 'user', role: 'member', group: 'events', summary: 'Removes one occurrence (`this`) or the occurrence and all later ones (`following`).',
    params: [WS, ID('event'), P('occurrence', 'string', true, ''), P('scope', 'string', true, '`this` or `following`.')], returns: '{series: {…}}', example: { ws: 'w_k3v9x2m8q4tz', id: 'e_5n2c8q1xk0ra', occurrence: '2026-12-21T09:00', scope: 'this' } },
  { op: 'event.rsvp', auth: 'user', role: 'viewer', group: 'events', summary: 'Answers an invitation to an event: the caller must be among its attendees.',
    params: [WS, ID('event'), P('status', 'string', true, '`accepted`, `tentative` or `declined`.')], returns: '{event}', example: { ws: 'w_k3v9x2m8q4tz', id: 'e_5n2c8q1xk0ra', status: 'accepted' } },
  { op: 'event.occurrences', auth: 'user', role: 'viewer', group: 'events', summary: 'Expands every visible event, repeating ones included, into the occurrences that overlap a period. This is the authoritative expansion; the app draws with the same rules locally for speed.',
    params: [WS, P('from', 'string', true, 'ISO 8601 instant, for example `2026-12-01T00:00:00Z`.'), P('to', 'string', true, 'ISO 8601 instant, after `from`, at most 400 days later.'), P('calendars', 'list', false, 'Only these calendar ids.')],
    returns: '{occurrences: [{event, key, start, end, startUTC, endUTC, allDay, title, calendar, color}]}', example: { ws: 'w_k3v9x2m8q4tz', from: '2026-12-01T00:00:00Z', to: '2027-01-01T00:00:00Z' } },
  { op: 'freebusy.query', auth: 'user', role: 'viewer', group: 'events', summary: 'Busy time of members over a period, for finding a meeting slot. Shows only intervals, never titles, so private calendars count without being revealed. Declined events and events marked free do not count.',
    params: [WS, P('uids', 'list', false, 'Member ids; default all members.'), P('from', 'string', true, 'ISO 8601 instant.'), P('to', 'string', true, 'ISO 8601 instant, at most 62 days after `from`.')],
    returns: '{busy: {<uid>: [[startUTC, endUTC], …]}}', example: { ws: 'w_k3v9x2m8q4tz', from: '2026-12-07T00:00:00Z', to: '2026-12-12T00:00:00Z' } },
  { op: 'ics.export', auth: 'user', role: 'viewer', group: 'events', summary: 'The visible events as an iCalendar (RFC 5545) file, for Google Calendar, Apple Calendar, Outlook and others.',
    params: [WS, P('calendar', 'string', false, 'One calendar id; default every visible calendar.')], returns: '{ics: "BEGIN:VCALENDAR…", filename}', example: { ws: 'w_k3v9x2m8q4tz' } },
  { op: 'ics.import', auth: 'user', role: 'member', group: 'events', summary: 'Reads an iCalendar file into a calendar: single and repeating events, all-day events, time zones, exclusions. An event whose UID was imported before is updated, not doubled. Up to 2 000 events per call.',
    params: [WS, P('calendar', 'string', true, 'The calendar to fill.'), P('ics', 'string', true, 'The file\'s text, up to 2 MB.')], returns: '{created, updated, skipped}', example: { ws: 'w_k3v9x2m8q4tz', calendar: 'c_3m9q2x7a1kzd', ics: 'BEGIN:VCALENDAR\r\n…\r\nEND:VCALENDAR' } },

  // ── comments, search, activity ──────────────────────────────────────────
  { op: 'comment.add', auth: 'user', role: 'member', group: 'comments', summary: 'Adds a comment to a task, event or project.',
    params: [WS, P('target', 'object', true, '`{kind, id}`'), P('text', 'string', true, '1 to 5 000 characters.'), P('cid', 'string', false, '')], returns: '{comment}', example: { ws: 'w_k3v9x2m8q4tz', target: { kind: 'task', id: 't_7fhq2m0c9xab' }, text: 'First draft attached to the project notes.' } },
  { op: 'comment.update', auth: 'user', role: 'member', group: 'comments', summary: 'Changes the text of one\'s own comment.',
    params: [WS, ID('comment'), P('text', 'string', true, '')], returns: '{comment}', example: { ws: 'w_k3v9x2m8q4tz', id: 'k_2x9q7m1c0dza', text: 'Revised.' } },
  { op: 'comment.delete', auth: 'user', role: 'member', group: 'comments', summary: 'Removes one\'s own comment (admins: any comment).',
    params: [WS, ID('comment')], returns: '{deleted: "<id>"}', example: { ws: 'w_k3v9x2m8q4tz', id: 'k_2x9q7m1c0dza' } },
  { op: 'search.query', auth: 'user', role: 'viewer', group: 'search', summary: 'Searches projects, tasks, events and comments that the caller can see. Case and accents are ignored; every word must match.',
    params: [WS, P('q', 'string', true, '2 to 200 characters.'), P('limit', 'int', false, '1 to 100; default 50.')], returns: '{hits: [{kind, id, title, snippet, project}]}', example: { ws: 'w_k3v9x2m8q4tz', q: 'brief draft' } },
  { op: 'activity.list', auth: 'user', role: 'viewer', group: 'search', summary: 'The latest changes in the workspace, newest first.',
    params: [WS, P('limit', 'int', false, '1 to 300; default 50.')], returns: '{activity: [{at, by, op, kind, id, title}]}', example: { ws: 'w_k3v9x2m8q4tz', limit: 20 } },

  // ── administration ──────────────────────────────────────────────────────
  { op: 'admin.stats', auth: 'admin', group: 'administration', summary: 'Counts of users, workspaces and sessions, for the owner of the service. Needs the pass key; returns numbers only, never personal data.',
    params: [], returns: '{users, workspaces, sessions, time}', example: {} },
];

export const GROUPS = [
  ['system', 'System'], ['accounts', 'Accounts and sessions'], ['workspaces', 'Workspaces and teams'],
  ['projects', 'Projects'], ['tasks', 'Tasks'], ['labels', 'Labels'], ['calendars', 'Calendars'], ['events', 'Events, availability and iCalendar'],
  ['comments', 'Comments'], ['search', 'Search and activity'], ['administration', 'Administration'],
];
