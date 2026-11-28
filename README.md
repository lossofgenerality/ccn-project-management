# CCN Project Management

*CCN PM 1.0a1 (first alpha) · updated 28 November 2026*

By Dara O Shayda and Hikari Noor Hoshino (星野ヌール)  
AI System Programming Laboratory  
Computational Classnotes

![The month calendar](docs/screenshots/desktop-month-light.png)

## 1. What it is

1.1. A project-management application for individuals and teams anywhere on the net: calendars with everything one expects of calendar software, and projects with boards, task lists and a timeline, in one place.

1.2. **Every internal operation runs in the Wolfram Cloud**, in one kernel, **CCNPMKernel** (`kernel/ff_ccnpmkernel.nb`): accounts and sessions, workspaces and roles, projects, tasks, calendars, events, repeating events, availability, iCalendar import and export, comments, search and the activity log. The page draws what the kernel returns and keeps a copy, so that it opens at once and works offline.


## 2. How it reaches computers, phones and tablets

2.1. **One installable web app, for every device; no app-store builds.** The same page installs on iPhone, iPad, Android, Windows, macOS, Linux and ChromeOS, with its own icon and window, works offline, and updates itself at its next start. The owner's decision, with its reasons and how to install on each device: **`docs/mobile.md`**, read first. It now stands for every CCN app (GitHub ccn-hoshino-and-colleagues, `common/app-delivery.md`).

| | | |
|---|---|---|
| ![Agenda on an iPhone](docs/screenshots/iphone-agenda-light.png) | ![Board on Android, dark](docs/screenshots/android-board-dark.png) | ![Month on an iPad](docs/screenshots/ipad-month-light.png) |

## 3. Features

3.1. **Calendar:** month, week, day and agenda views; several calendars per workspace, each shared or private, with its own colour and a switch to show or hide it; timed and all-day events over several days; time zones per event; repeating events (daily, weekdays, weekly on chosen days, monthly by date or by "second Tuesday" or "last Friday", yearly, every *n*, until a date or a number of times), with "this event", "this and following" and "all events" for changes and deletions; invitations with yes, maybe and no; *Find a time* across members' busy time; reminders; busy or free; links to tasks; drag to move and to resize; import and export of iCalendar (`.ics`) files for Google Calendar, Apple Calendar and Outlook.

3.2. **Projects and tasks:** projects with a lead, dates, a colour, a status and a progress bar; tasks with status, priority, assignees, labels, start and due dates, estimates, checklists, sub-tasks, dependencies and milestones; a board with drag and drop; a sortable, grouped task list; a timeline (Gantt chart) with dependency arrows, milestones and drag to reschedule; tasks with due dates in the calendar.

3.3. **Teams:** workspaces with owner, admin, member and viewer roles; invitations by code or link, with a role, a lifetime and a number of uses; transfer of ownership; comments on tasks, events and projects; an activity log; search across everything one may see.

3.4. **Everywhere:** light and dark themes; British English; keyboard shortcuts (`n` new task, `e` new event, `/` search, `1`–`4` calendar views); an offline queue that sends changes in order when the connection returns, and never twice.

## 4. Documents

| Document | Holds |
|---|---|
| **`docs/mobile.md`** | **Delivery first:** one installable web app for every device, the decision and its reasons; installing on iPhone, iPad, Android and computers; using it on a phone |
| `docs/user-guide.md` | The user guide, with screenshots, for browsers |
| `docs/API.md` | **Every call** of the kernel: parameters, answers, errors, roles, an example for each |
| `docs/admin-guide.md` | Deploying the kernel, its keys, where data lives, backups, deletion, limits |
| `docs/architecture.md` | How the page, the kernel and storage fit together; every module |
| `docs/privacy.md` | What personal data is kept, where, and how it is erased |
| `docs/testing.md` | The tests of the kernel and of the app, and how to run them |
| `docs/screenshots/README.md` | Every screenshot, by device |
| `releases/PM-1.0a1.md` | This release: its version, its commits, what was and was not tested |
| `CHANGELOG.md` | Changes by version |

## 5. Running it

5.1. **Using it:** open the published page (GitHub Pages of this repository), create an account, and install it from the browser if wished. The kernel must first be deployed by the owner (`docs/admin-guide.md`, section 2).

5.2. **Locally:** `python3 -m http.server 8080` in this folder, then `http://localhost:8080/`. There is no build step: plain HTML, CSS and JavaScript modules.

5.3. **Tests:** `npm install`, then `npm test` (unit tests, conformance of the specification, the kernel and the documentation, and browser tests); `npm run screenshots` renews `docs/screenshots/`. The kernel's own tests are `tests/CCNPMKernelTests.nb`.

## 6. Version

6.1. One version string for everything in a release: **CCN PM 1.0a1** (the app, the kernel `CCNPMKernel 1.0a1`, the documents). Every page shows it, with its build number (the UTC time of the commit, `YYYY.MM.DD-HHMM`) and when it was last updated.

---
© Computational Classnotes · CC BY-NC-SA 4.0. The fonts IBM Plex Sans and Bricolage Grotesque are under the SIL Open Font License 1.1 (`fonts/`).
