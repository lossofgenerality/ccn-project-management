# CCN Project Management · testing

*CCN PM 1.0a1 · updated 28 November 2026*

## 1. The kernel

1.1. `tests/CCNPMKernelTests.nb` (one cell) reads the release notebook's cell, drops its last line (the deployment), blocks every cloud write (`CloudDeploy`, `CloudPut`, `CloudSave`, `CloudExport`) and replaces storage with memory, then calls `pmHandle` exactly as the cloud would, 60 checks in all: registration, sign-in and lock-out, sessions, invitations and roles, private calendars, field checks, client ids, the occurrence rules (weekly, monthly by ordinal and last weekday, daily with exclusions, yearly on 29 February, the 31st, until and count), summer time in spring and autumn, editing and deleting one or the following occurrences, invitations, availability, iCalendar export and import (time zones, UTC, all-day, durations, alarms, exclusions, a separately changed occurrence, a cancelled event, re-import), search with private events hidden, ordering, comments, viewers refused, deletions and what they take with them, synchronisation, the activity log, removal of a member, the pass key, profile, password change, erasure, sign-out, unknown operations and malformed payloads. Every answer is also checked to be valid JSON.

1.2. **Run** in a fresh `wolframscript` or notebook, after setting `pmTestSource` to the release notebook's text if it should not be read from GitHub. It answers `{tests, failures, operations with invalid JSON, operations}`. On 28 November 2026 at 14:56 UTC, against commit `f9391ba`: `{60, {}, {}, 53}`, on Wolfram 15.0.1. The test cell blocks `CloudPut`, `CloudSave`, `CloudDeploy`, `CloudGet`, `CloudObjects`, `CloudExport`, `DeleteFile`, `DeleteDirectory` and `CopyFile`, each throwing, and checks the block before and after; no cloud object was written.

## 2. The page

2.1. `npm test` runs:

2.1.1. `tests/unit.mjs`: the page's calendar arithmetic, with the same cases as the kernel's, so that what the page draws is what the kernel computes;

2.1.2. `tests/conformance.mjs`: that the specification (`js/api-spec.js`), the kernel (its `system.ops`, recorded in `tests/kernel-ops.txt`, and its notebook), the stand-in kernel and `docs/API.md` name exactly the same 53 operations;

2.1.3. `tests/screenshots.mjs --no-shots`: Chromium as a desktop browser, an iPhone, an Android phone and an iPad, against `tests/mock-kernel.mjs`, a stand-in that answers the same calls with the same shapes, seeded by `tests/seed.mjs` with fictional people. It signs in through the form, draws every view, opens the editors, uses *Find a time*, creates a task by quick add, drags it across the board, ticks a task in the list, creates an event in the editor, works offline and checks that the queued change reaches the kernel exactly once; any error printed by the page fails the run.

2.2. `npm run screenshots` does the same and writes `docs/screenshots/`, with the clock fixed at Wednesday 9 December 2026, 10:30 in Dublin.

## 3. End to end, against the live kernel (28 November 2026, 17:58–18:03 UTC)

3.1. On https://lossofgenerality.github.io/ccn-project-management/ (build 2026.11.28-1652), in the browser pane of the Claude desktop app, against CCNPMKernel 1.0a1 deployed by the owner. Test account `noor@compclassnotes.com`, "Noor Hoshino (test)"; the owner typed the password.

3.2. Through the page: account created; workspace "E2E test" created; a task added by quick add, then moved to *In progress* in its editor; a weekly event (Mondays 10:00–10:45, Dublin) made in the event editor and drawn in the week view. Every change left the queue and came back with the kernel's ids; no refusal, no error.

3.3. Directly, with the page's session: `event.occurrences` (five Mondays, at 10:00 UTC in winter), `event.editOccurrence` (14 December moved to 11:00; the series gained the exclusion; the week view draws it at 11:00), `freebusy.query`, `comment.add`, `search.query`, `ics.export` (RRULE, EXDATE and RECURRENCE-ID present), `activity.list`, `workspace.sync`, and a refused change (`BAD_REQUEST` for an unknown status). Each call took 0.4 to 0.75 seconds.

3.4. Objects written to `ccn2` by this test: `CCNPM/users/u_jv72st6syxwq`, `CCNPM/emails/6fa0ef0a…39de`, one `CCNPM/sessions/…`, `CCNPM/ws/w_afqw3qfnb4qz` (Personal) and `CCNPM/ws/w_s4hdvg3hykk3` (E2E test). Nothing deleted.

3.5. Found and corrected: a keyboard shortcut sent to the document itself (not to an element) was ignored; real key presses were not affected.

## 4. Not yet tested

4.1. Safari and Firefox engines, and real phones: the screenshots of iPhones and Android phones are Chromium with those screen sizes and touch, not the devices themselves.

---
© Computational Classnotes · CC BY-NC-SA 4.0
