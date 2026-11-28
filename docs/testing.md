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

## 3. Not yet tested

3.1. The page against the deployed kernel in the Wolfram Cloud: it waits for the owner's deployment (`admin-guide.md`, section 2). The kernel's logic is tested; its cloud storage calls (`CloudGet`, `CloudPut`, `CloudObjects`) and the cross-origin answer to the page are not, until then.

3.2. Safari and Firefox engines, and real phones: the screenshots of iPhones and Android phones are Chromium with those screen sizes and touch, not the devices themselves.

---
© Computational Classnotes · CC BY-NC-SA 4.0
