# CCN Project Management · architecture

*CCN PM 1.0a1 · updated 28 November 2026*

By Dara O Shayda and Hikari Noor Hoshino (星野ヌール)  
AI System Programming Laboratory

## 1. The whole

```mermaid
flowchart LR
  subgraph Device["Browser or installed app"]
    UI["Views (js/views/*)"] --> Store["store.js: copy of the workspace, queue of changes"]
    Store --> API["api.js: call(op, payload)"]
    SW["sw.js: the app's own files, offline"]
  end
  API -- "POST op, token, payload_b64" --> K["CCNPMKernel (APIFunction), Wolfram Cloud"]
  K --> O[("Private cloud objects CCNPM/…")]
```

1.1. **The kernel is the record.** Every rule (who may do what, which fields are valid, how a repeating event unfolds, what an iCalendar file means) is enforced there. The page cannot bypass it: it only asks.

1.2. **The page is a copy and a queue.** It draws from its copy at once, sends changes in order, and replaces what it drew with what the kernel answered. Every twenty seconds while visible, and whenever it becomes visible, it asks `workspace.sync` with its revision; the kernel answers "unchanged" or the whole workspace.

## 2. A change, step by step

2.1. The user drags a card. `store.reorder([{id, status, order}])` adds `{op: "task.reorder", payload}` to the queue (kept in `localStorage`), applies it to the copy and redraws.

2.2. `flush()` sends the first item of the queue. On success it removes it, writes the kernel's version of the entity into the copy, and compares revisions: one more than held means no one else changed anything; otherwise it synchronises.

2.3. On a refusal (for example `FORBIDDEN`) the item is dropped, the reason shown, and the copy reloaded from the kernel, with the changes still queued drawn again on top.

2.4. Without a connection the item stays; the queue is retried every eight seconds and when the browser reports the connection back. A new entity carries a client id (`cid`); if its first sending reached the kernel but the answer was lost, the second sending returns the same entity. Until the kernel answers, a new entity has a temporary id (`tmp_…`), which is replaced everywhere, in the copy and in the queue, when the real one arrives.

## 3. Modules of the page

| File | Exports | Does |
|---|---|---|
| `js/config.js` | `VERSION`, `APP_BUILD`, `UPDATED`, `KERNEL_VERSION`, `DEFAULT_KERNEL`, `kernelUrl()`, `kernelAllowed(u)` | Version strings; the kernel's address, restricted to the Wolfram Cloud |
| `js/api.js` | `call(op, payload, {token})`, `KernelError`, `onReachability(f)`, `isReachable()` | The only network call to the kernel |
| `js/api-spec.js` | `PROTOCOL`, `ERRORS`, `ROLES`, `ENTITIES`, `OPS`, `GROUPS` | The specification of every call; `API.md` is generated from it |
| `js/store.js` | `init`, `register`, `login`, `logout`, `forget`, `refreshMe`, `selectWorkspace`, `sync`, `mutate`, `flush`, `create`, `update`, `remove`, `reorder`, `comment`, `direct`, `createWorkspace`, `joinWorkspace`, `updateUser`, `me`, `ws`, `role`, `can`, `member`, `tz`, `weekStart`, `resolveId`, `hiddenCalendars`, `toggleCalendar`, `pref`, `setPref`, `subscribe`, `toast`, `onToast` | The copy, the queue and the session |
| `js/dates.js` | `daysFromCivil`, `civilFromDays`, `weekday`, `daysInMonth`, `dateStr`, `localStr`, `parseLocal`, `utcToWall`, `wallToUtc`, `offsetMinutes`, `validTimeZone`, `todayDays`, `guessTimeZone`, `startOfWeek`, `addMonths`, formatting helpers | Dates and time zones, by the same civil arithmetic as the kernel |
| `js/recur.js` | `seriesDays`, `occurrences`, `parseByday`, `describeRule` | Repeating events, by the same rules as the kernel |
| `js/reminders.js` | `startReminders`, `askNotifications`, `notificationState` | Reminders, as notifications or in the page |
| `js/ui.js` | `h`, `icon`, `avatar`, `button`, `openLayer`, `confirmDialog`, `choiceDialog`, `showToast`, `popMenu`, `field`, `download`, `colourPicker`, `go` | Small interface parts; text is always inserted as text, never as HTML |
| `js/app.js` | `route`, `go`, `render`, `joinDialog` | Sign-in, the frame, the routes, the keyboard |
| `js/views/calendar.js` | `renderCalendar`, `collect`, `changeTimes`, `importIcs` | Month, week, day, agenda; drag and resize |
| `js/views/tasks.js` | `renderBoard`, `renderList`, `renderTimeline`, `renderProjects` | Board, list, timeline, projects |
| `js/views/editors.js` | `openTaskEditor`, `openEventEditor`, `openProjectEditor`, `openCalendarEditor`, `quickCreate` | The editors |
| `js/views/team.js` | `renderTeam`, `renderActivity`, `renderSearch`, `renderSettings`, `applyTheme` | Team, activity, search, settings |

## 4. The kernel's functions

4.1. `pmHandle[op, token, payloadB64, payload, passkey]` decodes the request, finds `op` in `pmOps` (`op -> {authentication, handler}`), checks the session (`pmUserOf`) or the pass key (`pmKeyOf`), runs the handler inside `Catch`, and answers through `pmRespond`, which makes the answer valid JSON.

4.2. Storage goes only through `pmIO` (`get`, `put`, `count`, `secret`), so that the tests replace the cloud by memory.

4.3. Groups of functions: civil arithmetic (`pmDays`, `pmCivil`, `pmWeekday`, `pmDim`, `pmLocal`, `pmInstant`, `pmISO`), time zones (`pmTZQ`, `pmUTC`, `pmToLocal`), recurrence (`pmByday`, `pmNthWeekday`, `pmMonthDates`, `pmSeriesDays`, `pmOccurrences`), sessions (`pmNewSession`, `pmUserOf`, `pmEndSessions`), workspaces (`pmOpen`, `pmSave`, `pmLog`, `pmView`, `pmHidden`, `pmSummary`, `pmWsOp`), entities (`pmSchema`, `pmCheck`, `pmCheckRule`, `pmFields`, `pmCoherent`, `pmCreate`, `pmUpdate`, `pmDelete`, `pmReorder`), events (`pmOccurrenceOp`, `pmRsvp`, `pmOccurrencesOp`, `pmFreeBusy`), iCalendar (`pmIcsExport`, `pmIcsEvent`, `pmIcsRule`, `pmIcsImport`, `pmIcsRead`, `pmIcsProps`, `pmIcsDuration`), and the rest (`pmCommentAdd`, `pmCommentUpdate`, `pmSearch`, `pmRegister`, `pmLogin`, `pmMe`, `pmUserUpdate`, `pmChangePassword`, `pmErase`, `pmDeploy`).

## 5. Security

5.1. Passwords: scrypt `DerivedKey`s; never logged, never returned. Tokens: 256 random bits; only their SHA-256 is stored. Invitation codes: random, ten characters from 31.

5.2. Every request is checked for its role in the workspace by the kernel; private calendars and their events are removed from every answer to anyone but their owner.

5.3. The page: a Content Security Policy (own scripts only; connections only to the Wolfram Cloud), no third-party requests (fonts are served with the page), text inserted as text, and a kernel address limited to the Wolfram Cloud.

---
© Computational Classnotes · CC BY-NC-SA 4.0
