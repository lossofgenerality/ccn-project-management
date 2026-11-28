# CCN Project Management · API reference

*CCN PM 1.0a1 · kernel CCNPMKernel 1.0a1 · updated 28 November 2026, 14:40 UTC. Generated from `js/api-spec.js` by `tools/build-docs.mjs`; do not edit by hand.*

By Dara O Shayda and Hikari Noor Hoshino (星野ヌール)  
AI System Programming Laboratory

## 1. The protocol

1.1. Every internal operation of the app is one call to **CCNPMKernel**, an `APIFunction` in the Wolfram Cloud: `POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel`, with the body `application/x-www-form-urlencoded`. The page sends nothing anywhere else.

1.2. The form fields:

| Field | Type | Required | Meaning |
|---|---|---|---|
| `op` | string | yes | The operation, for example `task.create`. |
| `token` | string | for signed-in calls | The session token returned by `auth.register` or `auth.login`. |
| `payload_b64` | string | no | The parameters, as a JSON object encoded in UTF-8 and then in Base64. Preferred by the app, since it survives every proxy unchanged. |
| `payload` | string | no | The parameters as plain JSON text, for convenience with `curl`. Ignored when `payload_b64` is present. |
| `passkey` | string | admin calls only | The administrator pass key, held in the Wolfram Cloud object `CCNPM/passkey`. |

1.3. Every answer is JSON, with the HTTP status 200. A success:

```json
{"ok": true, "data": { … }, "rev": 12, "kernel": "CCNPMKernel 1.0a1"}
```

A refusal:

```json
{"ok": false, "error": {"code": "FORBIDDEN", "message": "viewers cannot change tasks"}, "kernel": "CCNPMKernel 1.0a1"}
```

1.4. `rev` is the workspace's revision after the call. A client that held revision *n* and receives *n* + 1 knows that its own change was the only one; otherwise it calls `workspace.sync`.

1.5. Times. An *instant* is ISO 8601 (`2026-12-07T09:00:00Z`). A *local* time is a wall-clock time in a named zone, `YYYY-MM-DDTHH:MM`, or a date `YYYY-MM-DD`. Events keep local times and their zone, so that repeating events keep their hour across changes of summer time.

1.6. Trying it from a terminal:

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=system.ping
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.login --data-urlencode 'payload={"email":"ada@example.org","password":"…"}'
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.list -d token=$TOKEN
```

## 2. Errors

| Code | Meaning |
|---|---|
| `BAD_OP` | The operation is not known to this kernel. |
| `BAD_REQUEST` | A parameter is missing, of the wrong type, or out of range. The message names it. |
| `UNAUTHENTICATED` | No token, an unknown token, or an expired session. Sign in again. |
| `FORBIDDEN` | Signed in, but the role in this workspace does not permit the action. |
| `NOT_FOUND` | The workspace, entity or invitation does not exist (or is not visible to the caller). |
| `CONFLICT` | The request contradicts the stored state, for example an e-mail address already registered. |
| `LOCKED` | Too many failed sign-ins; the account is locked for fifteen minutes. |
| `INTERNAL` | An unexpected failure inside the kernel. The message carries no secret. |

## 3. Roles in a workspace

| Role | Rank | May |
|---|---|---|
| `owner` | 4 | Everything, including transferring ownership and archiving the workspace. One per workspace. |
| `admin` | 3 | Manages members and invitations; changes and deletes anything. |
| `member` | 2 | Creates and changes projects, tasks, calendars and events; deletes what they created. |
| `viewer` | 1 | Reads everything visible to them; answers invitations to events; cannot change anything else. |

3.1. Each operation below states the least role it needs ("Role"). Others' private calendars, and their events, are invisible to every operation except `freebusy.query`, which shows only busy intervals.

## 4. Entities

4.1. Every project, task, label, calendar, event and comment also carries `id`, `by` (its creator), `created` and `updated` (ISO 8601 UTC), set by the kernel, and `cid` when the client sent one.

### 4.2. user

A person with an account. Held in `CCNPM/users/<id>`; the e-mail index is `CCNPM/emails/<SHA-256 of the address>`.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `id` | string | kernel | `u_` followed by twelve characters. |
| `email` | string | register | Lower-cased; unique. |
| `name` | str | register, user.update | Display name. |
| `tz` | tz | register, user.update | Home time zone, for example `Europe/Dublin`. |
| `color` | color | user.update | Avatar colour. |
| `weekStart` | int | user.update | 1 = Monday … 7 = Sunday. Default 1. |
| `workspaces` | list | kernel | Ids of the workspaces the user belongs to. |
| `created` | string | kernel | ISO 8601 UTC. |

### 4.3. workspace

A team (or one person) and everything they plan together. Held as one document, `CCNPM/ws/<id>`, with a revision number that grows by one at every change.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `id` | string | kernel | `w_…` |
| `name` | str | create, update | Required. |
| `description` | text | create, update |  |
| `owner` | uid | kernel, transfer |  |
| `members` | object | kernel | Keyed by user id: `{role, name, email, color, joined}`. |
| `projects, tasks, calendars, events, labels, comments` | object | kernel | Each keyed by id. |
| `activity` | list | kernel | The latest 300 changes: `{at, by, op, kind, id, title}`. |
| `rev` | int | kernel | Revision number. |
| `created, updated` | string | kernel | ISO 8601 UTC. |

### 4.4. project

A body of work with tasks, a lead, dates and a status.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `name` | str | required |  |
| `description` | text |  |  |
| `color` | color |  | Default `#FA8F2B`. |
| `status` | enum |  | `active` (default), `on_hold`, `done`, `archived`. |
| `start, due` | date |  |  |
| `lead` | uid |  |  |

### 4.5. task

A unit of work, shown on the board, the list, the timeline and (when it has a due date) the calendar.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `title` | str | required |  |
| `project` | ref |  | A project id, or null for the workspace inbox. |
| `notes` | text |  |  |
| `status` | enum |  | `todo` (default), `doing`, `review`, `done`. |
| `priority` | enum |  | `none` (default), `low`, `medium`, `high`, `urgent`. |
| `assignees` | list of uid |  |  |
| `labels` | list of ref |  | Label ids. |
| `start, due` | date |  | Due must not precede start. |
| `estimate` | num |  | Hours, 0 to 10 000. |
| `checklist` | list |  | Up to 100 items `{text, done}`. |
| `parent` | ref |  | A parent task, for sub-tasks. |
| `dependsOn` | list of ref |  | Tasks that must finish first (drawn on the timeline). |
| `milestone` | bool |  | Drawn as a diamond on the timeline. |
| `order` | num |  | Position within its column on the board. |
| `completed` | string | kernel | Set when the status becomes `done`. |

### 4.6. label

A coloured tag for tasks.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `name` | str | required |  |
| `color` | color |  |  |

### 4.7. calendar

A named, coloured set of events. A private calendar, with its events, is visible only to its owner; others see its events only as busy time.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `name` | str | required |  |
| `color` | color |  |  |
| `visibility` | enum |  | `team` (default) or `private`. |
| `owner` | uid | kernel | The creator. |

### 4.8. event

Something that happens at a time: once, or repeating by a rule. Times are wall-clock times in the event's time zone, so a weekly 09:00 meeting stays at 09:00 across summer-time changes.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `title` | str | required |  |
| `calendar` | ref | required |  |
| `start, end` | local | required | `YYYY-MM-DDTHH:MM`, or `YYYY-MM-DD` when all-day (the end date is then exclusive). |
| `allDay` | bool |  |  |
| `tz` | tz |  | Default: the creator's time zone. |
| `description, location, url` | text / str |  |  |
| `rrule` | object |  | `{freq: DAILY\|WEEKLY\|MONTHLY\|YEARLY, interval, count, until, byday, bymonthday}`. `byday` holds `MO`…`SU`, with an ordinal for monthly rules (`2TU`, `-1FR`). `until` is a date, inclusive. |
| `exdates` | list |  | Occurrence keys (local start) removed from the series. |
| `recurrenceOf` | ref | kernel | Set on an occurrence that was edited on its own. |
| `recurrenceKey` | string | kernel | The key of the occurrence it replaces. |
| `attendees` | list |  | `{uid, status}`; status `needs-action`, `accepted`, `tentative`, `declined`. |
| `reminders` | list of int |  | Minutes before the start, up to 10 values, each 0 to 40 320. |
| `busy` | bool |  | Counts as busy time. Default: true, or false for all-day events. |
| `color` | color |  | Overrides the calendar's colour. |
| `task` | ref |  | A linked task. |
| `icsUid` | string | kernel | The UID it was imported with. |

### 4.9. comment

A remark on a task, event or project.

| Field | Type | Set by | Notes |
|---|---|---|---|
| `target` | object | required | `{kind: task\|event\|project, id}` |
| `text` | text | required | Up to 5 000 characters. |
| `by, created, edited` |  | kernel |  |

## 5. Operations

5.0. 53 operations, in 11 groups. "Auth" is `none` (no token), `user` (a session token) or `admin` (the pass key).

### 5.1. System

#### 5.1.1. `system.ping`

Answers whether the kernel is live, its version, the time, and whether storage and the pass key can be read (true or false only).

Auth: `none`

No parameters.

Returns `data`: `{kernel, version, time, storage, passkey_found}`

Errors: `BAD_REQUEST`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=system.ping
```

#### 5.1.2. `system.ops`

Lists every operation the kernel knows, with the authentication each needs.

Auth: `none`

No parameters.

Returns `data`: `{ops: [{op, auth}]}`

Errors: `BAD_REQUEST`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=system.ops
```

### 5.2. Accounts and sessions

#### 5.2.1. `auth.register`

Creates an account and a first workspace, "Personal", with one calendar, and signs in.

Auth: `none`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `email` | string | yes | A valid e-mail address, not yet registered. |
| `name` | string | yes | Display name, 1 to 80 characters. |
| `password` | string | yes | At least 10 characters. |
| `tz` | string | no | IANA time zone; default `UTC`. |

Returns `data`: `{token, expires, user, workspace}`

Errors: `BAD_REQUEST`; CONFLICT if the address is registered.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.register --data-urlencode 'payload={"email":"ada@example.org","name":"Ada","password":"correct horse battery","tz":"Europe/Dublin"}'
```

#### 5.2.2. `auth.login`

Signs in and returns a new session token, valid for 30 days. Ten failures in a row lock the account for fifteen minutes.

Auth: `none`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `email` | string | yes |  |
| `password` | string | yes |  |

Returns `data`: `{token, expires, user}`

Errors: `BAD_REQUEST`; UNAUTHENTICATED for a wrong address or password; LOCKED.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.login --data-urlencode 'payload={"email":"ada@example.org","password":"correct horse battery"}'
```

#### 5.2.3. `auth.logout`

Ends this session; the token stops working at once.

Auth: `user`

No parameters.

Returns `data`: `{loggedOut: true}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.logout -d token=$TOKEN
```

#### 5.2.4. `auth.logoutAll`

Ends every session of the account, on every device.

Auth: `user`

No parameters.

Returns `data`: `{loggedOut: <number of sessions>}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.logoutAll -d token=$TOKEN
```

#### 5.2.5. `auth.me`

Returns the signed-in user and a summary of each of their workspaces.

Auth: `user`

No parameters.

Returns `data`: `{user, workspaces: [{id, name, role, rev, members}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.me -d token=$TOKEN
```

#### 5.2.6. `auth.changePassword`

Changes the password. Other sessions are ended; this one stays.

Auth: `user`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `current` | string | yes |  |
| `password` | string | yes | At least 10 characters. |

Returns `data`: `{changed: true}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=auth.changePassword -d token=$TOKEN --data-urlencode 'payload={"current":"correct horse battery","password":"a longer new passphrase"}'
```

#### 5.2.7. `user.update`

Changes the display name, time zone, colour or first day of the week. The new name and colour are copied into every workspace.

Auth: `user`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `fields` | object | yes | `name`, `tz`, `color`, `weekStart`. |

Returns `data`: `{user}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=user.update -d token=$TOKEN --data-urlencode 'payload={"fields":{"name":"Ada L.","tz":"Europe/London","weekStart":1}}'
```

#### 5.2.8. `user.erase`

Erases the account's personal data (GDPR Article 17): leaves every workspace, overwrites the record with a tombstone and ends all sessions. A workspace the user owns with other members must first be transferred. The cloud objects themselves are left for the owner of the service to remove, as the cloud rules require.

Auth: `user`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `password` | string | yes | The current password, as confirmation. |

Returns `data`: `{erased: true, archivedWorkspaces: [ids]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`; CONFLICT if the user owns a shared workspace.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=user.erase -d token=$TOKEN --data-urlencode 'payload={"password":"correct horse battery"}'
```

### 5.3. Workspaces and teams

#### 5.3.1. `workspace.create`

Creates a workspace owned by the caller, with one team calendar.

Auth: `user`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `name` | string | yes |  |
| `description` | string | no |  |

Returns `data`: `{workspace}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.create -d token=$TOKEN --data-urlencode 'payload={"name":"Laplacian Lab"}'
```

#### 5.3.2. `workspace.list`

Summaries of the caller's workspaces.

Auth: `user`

No parameters.

Returns `data`: `{workspaces: [{id, name, role, rev, members, updated}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.list -d token=$TOKEN
```

#### 5.3.3. `workspace.get`

The whole workspace as the caller may see it: private calendars of others and their events are left out, and invitations are shown only to admins.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |

Returns `data`: `{workspace}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.get -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz"}'
```

#### 5.3.4. `workspace.sync`

The cheap way to stay current: if `rev` is the current revision, answers `{unchanged: true}`; otherwise the whole workspace, as `workspace.get`.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `rev` | int | no | The revision the caller holds. |

Returns `data`: `{unchanged: true} or {workspace}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.sync -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","rev":41}'
```

#### 5.3.5. `workspace.update`

Renames the workspace or changes its description.

Auth: `user` · Role: `admin` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `fields` | object | yes | `name`, `description`. |

Returns `data`: `{workspace}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","fields":{"name":"Laplacian Lab 2027"}}'
```

#### 5.3.6. `workspace.archive`

Archives the workspace: it disappears from every member's list and becomes read-only. Nothing is deleted.

Auth: `user` · Role: `owner` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |

Returns `data`: `{archived: "<id>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.archive -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz"}'
```

#### 5.3.7. `workspace.invite`

Makes an invitation code, to be sent to people by any means. Anyone with the code and an account may join, with the role given, until it expires or is used up.

Auth: `user` · Role: `admin` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `role` | string | no | `admin`, `member` (default) or `viewer`. |
| `days` | int | no | Lifetime, 1 to 90 days; default 14. |
| `uses` | int | no | How many people may use it, 1 to 500; default 25. |

Returns `data`: `{invite: {code, role, expires, uses, used}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.invite -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","role":"member","days":7}'
```

#### 5.3.8. `workspace.invites`

Lists the workspace's invitations that are still valid.

Auth: `user` · Role: `admin` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |

Returns `data`: `{invites: [{code, role, expires, uses, used, by}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.invites -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz"}'
```

#### 5.3.9. `workspace.revokeInvite`

Withdraws an invitation code at once.

Auth: `user` · Role: `admin` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `code` | string | yes |  |

Returns `data`: `{revoked: "<code>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.revokeInvite -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","code":"K7Q2-M9XA-PZ"}'
```

#### 5.3.10. `workspace.join`

Joins the workspace an invitation code belongs to.

Auth: `user`

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `code` | string | yes | Spaces, dashes and case are ignored. |

Returns `data`: `{workspace}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`; NOT_FOUND for an unknown, expired or used-up code.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.join -d token=$TOKEN --data-urlencode 'payload={"code":"K7Q2-M9XA-PZ"}'
```

#### 5.3.11. `workspace.setRole`

Changes a member's role. Only the owner may make or unmake admins; the owner's role changes only by `workspace.transfer`.

Auth: `user` · Role: `admin` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `uid` | string | yes |  |
| `role` | string | yes | `admin`, `member` or `viewer`. |

Returns `data`: `{member}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.setRole -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","uid":"u_9c2kd81mzq0a","role":"viewer"}'
```

#### 5.3.12. `workspace.removeMember`

Removes a member. Their tasks stay, unassigned from them; their private calendars are removed with them.

Auth: `user` · Role: `admin` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `uid` | string | yes |  |

Returns `data`: `{removed: "<uid>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.removeMember -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","uid":"u_9c2kd81mzq0a"}'
```

#### 5.3.13. `workspace.leave`

Leaves a workspace. The owner must transfer ownership first, unless alone, in which case the workspace is archived.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |

Returns `data`: `{left: "<ws>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.leave -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz"}'
```

#### 5.3.14. `workspace.transfer`

Hands ownership to another member; the former owner becomes an admin.

Auth: `user` · Role: `owner` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `uid` | string | yes | The new owner. |

Returns `data`: `{workspace}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=workspace.transfer -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","uid":"u_9c2kd81mzq0a"}'
```

### 5.4. Projects

#### 5.4.1. `project.create`

Creates a project.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `fields` | object | yes | The project's fields (see the project entity). |
| `cid` | string | no | Client id, for safe replay. |

Returns `data`: `{project: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=project.create -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","fields":{"name":"Website relaunch","color":"#2F6FED","start":"2026-12-01","due":"2027-02-26","lead":"u_9c2kd81mzq0a"}}'
```

#### 5.4.2. `project.update`

Changes some fields of a project; fields not sent are left as they are. A field sent as null is cleared.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The project's id. |
| `fields` | object | yes | Only the fields to change. |

Returns `data`: `{project: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=project.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"p_7fhq2m0c9xab","fields":{"name":"Renamed"}}'
```

#### 5.4.3. `project.delete`

Removes a project from the workspace. Its tasks, and their comments, are removed with it. Members may remove only what they created; admins and the owner may remove anything.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The project's id. |

Returns `data`: `{deleted: "<id>", tasks: <number removed>}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=project.delete -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"p_7fhq2m0c9xab"}'
```

### 5.5. Tasks

#### 5.5.1. `task.create`

Creates a task.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `fields` | object | yes | The task's fields (see the task entity). |
| `cid` | string | no | Client id, for safe replay. |

Returns `data`: `{task: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=task.create -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","fields":{"title":"Draft the brief","project":"p_7fhq2m0c9xab","status":"todo","priority":"high","due":"2026-12-04","assignees":["u_9c2kd81mzq0a"]}}'
```

#### 5.5.2. `task.update`

Changes some fields of a task; fields not sent are left as they are. A field sent as null is cleared.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The task's id. |
| `fields` | object | yes | Only the fields to change. |

Returns `data`: `{task: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=task.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"t_7fhq2m0c9xab","fields":{"status":"done"}}'
```

#### 5.5.3. `task.delete`

Removes a task from the workspace. Its comments go with it; its sub-tasks lose their parent; other tasks stop depending on it. Members may remove only what they created; admins and the owner may remove anything.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The task's id. |

Returns `data`: `{deleted: "<id>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=task.delete -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"t_7fhq2m0c9xab"}'
```

#### 5.5.4. `task.reorder`

Moves several tasks at once (as after a drag on the board): sets each one's status and order in a single revision.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `moves` | list | yes | `[{id, status, order}]`, up to 200. |

Returns `data`: `{tasks: [{…}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=task.reorder -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","moves":[{"id":"t_7fhq2m0c9xab","status":"doing","order":1}]}'
```

### 5.6. Labels

#### 5.6.1. `label.create`

Creates a label.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `fields` | object | yes | The label's fields (see the label entity). |
| `cid` | string | no | Client id, for safe replay. |

Returns `data`: `{label: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=label.create -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","fields":{"name":"Design","color":"#8B5CF6"}}'
```

#### 5.6.2. `label.update`

Changes some fields of a label; fields not sent are left as they are. A field sent as null is cleared.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The label's id. |
| `fields` | object | yes | Only the fields to change. |

Returns `data`: `{label: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=label.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"l_7fhq2m0c9xab","fields":{"name":"Renamed"}}'
```

#### 5.6.3. `label.delete`

Removes a label from the workspace. It is taken off every task. Members may remove only what they created; admins and the owner may remove anything.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The label's id. |

Returns `data`: `{deleted: "<id>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=label.delete -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"l_7fhq2m0c9xab"}'
```

### 5.7. Calendars

#### 5.7.1. `calendar.create`

Creates a calendar.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `fields` | object | yes | The calendar's fields (see the calendar entity). |
| `cid` | string | no | Client id, for safe replay. |

Returns `data`: `{calendar: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=calendar.create -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","fields":{"name":"Lectures","color":"#0EA5E9","visibility":"team"}}'
```

#### 5.7.2. `calendar.update`

Changes some fields of a calendar; fields not sent are left as they are. A field sent as null is cleared.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The calendar's id. |
| `fields` | object | yes | Only the fields to change. |

Returns `data`: `{calendar: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=calendar.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"c_7fhq2m0c9xab","fields":{"name":"Renamed"}}'
```

#### 5.7.3. `calendar.delete`

Removes a calendar from the workspace. Its events are removed with it. A workspace keeps at least one calendar. Members may remove only what they created; admins and the owner may remove anything.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The calendar's id. |

Returns `data`: `{deleted: "<id>", events: <number removed>}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=calendar.delete -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"c_7fhq2m0c9xab"}'
```

### 5.8. Events, availability and iCalendar

#### 5.8.1. `event.create`

Creates a event.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `fields` | object | yes | The event's fields (see the event entity). |
| `cid` | string | no | Client id, for safe replay. |

Returns `data`: `{event: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.create -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","fields":{"title":"Weekly review","calendar":"c_3m9q2x7a1kzd","start":"2026-12-07T09:00","end":"2026-12-07T09:45","tz":"Europe/Dublin","rrule":{"freq":"WEEKLY","byday":["MO"]},"reminders":[10],"attendees":[{"uid":"u_9c2kd81mzq0a"}]}}'
```

#### 5.8.2. `event.update`

Changes some fields of a event; fields not sent are left as they are. A field sent as null is cleared.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The event's id. |
| `fields` | object | yes | Only the fields to change. |

Returns `data`: `{event: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"e_7fhq2m0c9xab","fields":{"location":"Room 2.14"}}'
```

#### 5.8.3. `event.delete`

Removes a event from the workspace. For a repeating event, the whole series and its separately edited occurrences. Members may remove only what they created; admins and the owner may remove anything.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The event's id. |

Returns `data`: `{deleted: "<id>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.delete -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"e_7fhq2m0c9xab"}'
```

#### 5.8.4. `event.editOccurrence`

Changes one occurrence of a repeating event (`scope: "this"`: the occurrence is excluded from the series and a separate event made for it), or this and every later one (`scope: "following"`: the series ends before it and a new series begins with the changes).

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The event's id. |
| `occurrence` | string | yes | The occurrence key: its local start, as returned by `event.occurrences`. |
| `scope` | string | yes | `this` or `following`. |
| `fields` | object | yes | The changes, as in `event.update`. |

Returns `data`: `{series: {…}, event: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.editOccurrence -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"e_5n2c8q1xk0ra","occurrence":"2026-12-14T09:00","scope":"this","fields":{"start":"2026-12-14T10:00","end":"2026-12-14T10:45"}}'
```

#### 5.8.5. `event.deleteOccurrence`

Removes one occurrence (`this`) or the occurrence and all later ones (`following`).

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The event's id. |
| `occurrence` | string | yes |  |
| `scope` | string | yes | `this` or `following`. |

Returns `data`: `{series: {…}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.deleteOccurrence -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"e_5n2c8q1xk0ra","occurrence":"2026-12-21T09:00","scope":"this"}'
```

#### 5.8.6. `event.rsvp`

Answers an invitation to an event: the caller must be among its attendees.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The event's id. |
| `status` | string | yes | `accepted`, `tentative` or `declined`. |

Returns `data`: `{event}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.rsvp -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"e_5n2c8q1xk0ra","status":"accepted"}'
```

#### 5.8.7. `event.occurrences`

Expands every visible event, repeating ones included, into the occurrences that overlap a period. This is the authoritative expansion; the app draws with the same rules locally for speed.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `from` | string | yes | ISO 8601 instant, for example `2026-12-01T00:00:00Z`. |
| `to` | string | yes | ISO 8601 instant, after `from`, at most 400 days later. |
| `calendars` | list | no | Only these calendar ids. |

Returns `data`: `{occurrences: [{event, key, start, end, startUTC, endUTC, allDay, title, calendar, color}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=event.occurrences -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","from":"2026-12-01T00:00:00Z","to":"2027-01-01T00:00:00Z"}'
```

#### 5.8.8. `freebusy.query`

Busy time of members over a period, for finding a meeting slot. Shows only intervals, never titles, so private calendars count without being revealed. Declined events and events marked free do not count.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `uids` | list | no | Member ids; default all members. |
| `from` | string | yes | ISO 8601 instant. |
| `to` | string | yes | ISO 8601 instant, at most 62 days after `from`. |

Returns `data`: `{busy: {<uid>: [[startUTC, endUTC], …]}}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=freebusy.query -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","from":"2026-12-07T00:00:00Z","to":"2026-12-12T00:00:00Z"}'
```

#### 5.8.9. `ics.export`

The visible events as an iCalendar (RFC 5545) file, for Google Calendar, Apple Calendar, Outlook and others.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `calendar` | string | no | One calendar id; default every visible calendar. |

Returns `data`: `{ics: "BEGIN:VCALENDAR…", filename}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=ics.export -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz"}'
```

#### 5.8.10. `ics.import`

Reads an iCalendar file into a calendar: single and repeating events, all-day events, time zones, exclusions. An event whose UID was imported before is updated, not doubled. Up to 2 000 events per call.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `calendar` | string | yes | The calendar to fill. |
| `ics` | string | yes | The file's text, up to 2 MB. |

Returns `data`: `{created, updated, skipped}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=ics.import -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","calendar":"c_3m9q2x7a1kzd","ics":"BEGIN:VCALENDAR\r\n…\r\nEND:VCALENDAR"}'
```

### 5.9. Comments

#### 5.9.1. `comment.add`

Adds a comment to a task, event or project.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `target` | object | yes | `{kind, id}` |
| `text` | string | yes | 1 to 5 000 characters. |
| `cid` | string | no |  |

Returns `data`: `{comment}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=comment.add -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","target":{"kind":"task","id":"t_7fhq2m0c9xab"},"text":"First draft attached to the project notes."}'
```

#### 5.9.2. `comment.update`

Changes the text of one's own comment.

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The comment's id. |
| `text` | string | yes |  |

Returns `data`: `{comment}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=comment.update -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"k_2x9q7m1c0dza","text":"Revised."}'
```

#### 5.9.3. `comment.delete`

Removes one's own comment (admins: any comment).

Auth: `user` · Role: `member` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `id` | string | yes | The comment's id. |

Returns `data`: `{deleted: "<id>"}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=comment.delete -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","id":"k_2x9q7m1c0dza"}'
```

### 5.10. Search and activity

#### 5.10.1. `search.query`

Searches projects, tasks, events and comments that the caller can see. Case and accents are ignored; every word must match.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `q` | string | yes | 2 to 200 characters. |
| `limit` | int | no | 1 to 100; default 50. |

Returns `data`: `{hits: [{kind, id, title, snippet, project}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=search.query -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","q":"brief draft"}'
```

#### 5.10.2. `activity.list`

The latest changes in the workspace, newest first.

Auth: `user` · Role: `viewer` or above

| Parameter | Type | Required | Meaning |
|---|---|---|---|
| `ws` | string | yes | Workspace id. |
| `limit` | int | no | 1 to 300; default 50. |

Returns `data`: `{activity: [{at, by, op, kind, id, title}]}`

Errors: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=activity.list -d token=$TOKEN --data-urlencode 'payload={"ws":"w_k3v9x2m8q4tz","limit":20}'
```

### 5.11. Administration

#### 5.11.1. `admin.stats`

Counts of users, workspaces and sessions, for the owner of the service. Needs the pass key; returns numbers only, never personal data.

Auth: `admin`

No parameters.

Returns `data`: `{users, workspaces, sessions, time}`

Errors: `BAD_REQUEST`, `FORBIDDEN`.

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=admin.stats -d passkey=$PASSKEY
```

---
© Computational Classnotes · CC BY-NC-SA 4.0
