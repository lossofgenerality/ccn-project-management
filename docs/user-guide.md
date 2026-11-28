# CCN Project Management · user guide

*CCN PM 1.0a1 · updated 28 November 2026*

> **First, how the app reaches you:** it is one installable web app for every device, computers, iPhones, iPads and Android, with no app-store builds. How to install it, and how it is used on a phone: **`mobile.md`**.

By Dara O Shayda and Hikari Noor Hoshino (星野ヌール)  
AI System Programming Laboratory

## 1. Signing in

![Sign-in](screenshots/desktop-signin-light.png)

1.1. Choose **Create account**, give an e-mail address, a name and a password of at least ten characters. The account begins with a workspace called *Personal*, with one calendar.

1.2. Afterwards, **Sign in** with the same address and password. A session lasts thirty days on that device. Ten wrong passwords in a row lock the account for a quarter of an hour.

1.3. If someone sent you an invitation link (`…#/join/XXXX-XXXX-XX`), open it: after signing in or creating an account, you are asked to confirm joining that workspace.

## 2. The screen

2.1. **On the left:** the workspace switcher (also *New workspace* and *Join with a code*), the sections (Calendar, Board, Tasks, Timeline, Projects, Team, Activity, Settings), the calendars with a tick box each to show or hide them, and the projects. At the foot: the version, the build number and when the app was last updated.

2.2. **At the top:** the page's title, the search box, the connection status and **New** (task, event or project).

2.3. **The connection status** reads *Up to date*, *Syncing…*, *Saving n…* or *Offline*. Offline, every change is kept on the device and sent, in order and only once, when the connection returns; a yellow bar says how many are waiting.

![Offline](screenshots/desktop-offline-light.png)

## 3. The calendar

![Week](screenshots/desktop-week-light.png)

3.1. **Views:** *Month*, *Week*, *Day* and *Agenda* (the next sixty days as a list). *Today* and the arrows move through time. The keys `1`, `2`, `3`, `4` switch views.

3.2. **Making an event:** in the week or day view, drag down an empty column to choose the time, or click once for an hour; in the month view, click an empty part of a day; anywhere, press `e` or choose **New → New event**.

3.3. **The event editor:**

![Event editor](screenshots/desktop-event-editor-light.png)

3.3.1. *Calendar*, *All day*, *Starts* and *Ends*, and the *Time zone* in which the times are meant. A meeting at 09:00 in Dublin stays at 09:00 in Dublin when the clocks change, and members elsewhere see it in their own time.

3.3.2. *Repeat:* every day, every weekday, every week on that day, every month on that date, every month on the second Tuesday (or whichever applies), every month on the last Friday, every year, or *Custom…* (every *n* days, weeks, months or years, on chosen days of the week). *Ends:* never, on a date, or after a number of times. The rule is described in words beneath.

3.3.3. *Invite members:* the people invited see the event in their calendar and answer **Yes**, **Maybe** or **No** at the top of the editor. **Find a time** asks the kernel for everyone's busy time that day (private events count, without being shown) and draws it in red, with the proposed time outlined.

3.3.4. *Reminders* before the start (at the start, 5, 10, 15 or 30 minutes, 1 or 2 hours, 1 day, 1 week), *Availability* (busy or free), a *Linked task*, a *Colour*, a *Web address*, a *Description* and *Comments*.

3.4. **Changing a repeating event:** after a change, choose **This event**, **This and following events** or **All events**. The same choice is offered when deleting.

3.5. **Moving and resizing:** drag an event to another time or day; drag its lower edge to change its end. In the month view, drag an event or a task to another day. On touch screens, hold an event for half a second before dragging.

3.6. **Calendars:** **+** beside *Calendars* makes a calendar; **⋯** beside one changes its name, colour and visibility. A *private* calendar is seen only by its owner; others see its events only as busy time in *Find a time*.

3.7. **Tasks in the calendar:** tasks with a due date appear on that day, with a flag. **⋯ → Hide tasks with due dates** removes them.

3.8. **iCalendar:** **⋯ → Export to iCalendar (.ics)** downloads every visible event, for Google Calendar, Apple Calendar or Outlook. **⋯ → Import an iCalendar file…** reads one in: repeating events, exclusions, separately changed occurrences, all-day events, time zones and reminders are kept. Importing the same file again updates the events rather than doubling them.

## 4. Projects and tasks

4.1. **Projects** (section *Projects*) gather tasks under a name, a colour, a lead, a start, a due date and a status (active, on hold, done, archived). Each card shows its progress and overdue tasks. Opening a project shows its own board and timeline; **Details** edits it.

![Projects](screenshots/desktop-projects-light.png)

4.2. **The board** has four columns: *To do*, *In progress*, *In review*, *Done*. Type in **+ Add a task** and press Enter to add one; drag cards between and within columns. Filters at the top show one project, one person (or *Assigned to me*), or one label.

![Board](screenshots/desktop-board-light.png)

4.3. **The task editor** (click a card, or press `n` for a new task):

![Task editor](screenshots/desktop-task-editor-light.png)

4.3.1. Status, priority (none, low, medium, high, urgent), project, people assigned, start and due dates, an estimate in hours, *Sub-task of*, and *Milestone*.

4.3.2. *Labels* (with **+ Label** to make one), *Dependencies* (tasks that must finish first), a *Checklist*, *Notes* and *Comments*.

4.3.3. **Save** (or Ctrl+Enter, ⌘+Enter on a Mac) sends only what changed.

4.4. **Tasks** (the list) groups tasks by project; click a heading to sort by task, due date, priority or status, tick the circle to mark a task done, and *Show finished* to see completed ones.

![List](screenshots/desktop-list-light.png)

4.5. **Timeline:** every task with a start or a due date as a bar, grouped by project, with the project's span above it, milestones as diamonds, dependencies as arrows and today as a red line. Drag a bar to move it, or its ends to change its dates. *Day*, *Week* and *Month* change the scale.

![Timeline](screenshots/desktop-timeline-light.png)

## 5. Working as a team

![Team](screenshots/desktop-team-light.png)

5.1. **Roles:** the *owner* may do everything and is the only one who can make admins or hand over ownership; *admins* manage members and invitations and may change or delete anything; *members* create and change projects, tasks, calendars and events, and delete what they made; *viewers* read, and answer invitations.

5.2. **Inviting:** *Team → Invite people*, choose the role, how many days the code is valid and how many people may use it, then send the code or **Copy link** by any means you trust. Codes can be withdrawn at any time.

5.3. **Members:** an admin changes roles in the list; **⋯** removes a member (their tasks stay, without them) or, for the owner, makes someone else the owner.

5.4. **Leaving:** *Team → Leave workspace*. The owner must first hand over ownership, unless alone, in which case the workspace is archived; nothing is deleted.

5.5. **Activity** shows the latest 300 changes, newest first; click one to open what it concerns.

## 6. Search

6.1. Type in the search box at the top and press Enter (or press `/` first). The kernel searches projects, tasks (with their notes and checklists), events (with descriptions and places) and comments; capitals and accents are ignored, and every word must appear. Search needs the connection.

![Search](screenshots/desktop-search-light.png)

## 7. Settings

![Settings](screenshots/desktop-settings-light.png)

7.1. *Profile:* name, time zone, first day of the week and colour; the name and colour are copied to every workspace.

7.2. *Appearance:* light, dark or as the device. *Reminders:* **Allow notifications** lets reminders appear as system notifications; otherwise they appear in the page while it is open.

7.3. *Calendars:* export and import iCalendar files.

7.4. *Security:* change the password (other devices are then signed out), **Sign out**, **Sign out everywhere**.

7.5. *About:* the version, the build, the kernel's own version and whether it answers. *Advanced* allows another kernel, but only within the Wolfram Cloud.

7.6. *Erase my account* removes your name and address from every workspace and erases the account (see `privacy.md`).

## 8. Dark theme

![Dark](screenshots/desktop-month-dark.png)

## 9. Keyboard

| Key | Does |
|---|---|
| `n` | New task |
| `e` | New event |
| `/` | Search |
| `1` `2` `3` `4` | Month, week, day, agenda |
| Esc | Closes the editor or dialog |
| Ctrl+Enter, ⌘+Enter | Saves the editor |

---
© Computational Classnotes · CC BY-NC-SA 4.0
