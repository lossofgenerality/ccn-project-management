# CCN Project Management · on every device

*CCN PM 1.0a1 · updated 28 November 2026*

By Dara O Shayda and Hikari Noor Hoshino (星野ヌール)  
AI System Programming Laboratory

## 1. The decision: one installable web app, no store builds

*The owner's decision, 28 November 2026, 16:50 ("100% with Noor Hoshino"). It now stands for every CCN app: GitHub ccn-hoshino-and-colleagues, `common/app-delivery.md`. This document is its model.*

1.1. The app is a progressive web app: the same page installs on iPhones, iPads, Android phones and tablets, Windows, macOS, Linux and ChromeOS, with its own icon, its own window, offline use, and system notifications for reminders.

1.2. Separate store builds (an Android package for Google Play, an iOS build for the App Store) are not made, for four reasons:

1.2.1. every operation already runs in the Wolfram Cloud, so a native build would add no capability: it would wrap the same page;

1.2.2. each store adds a review, a developer account, signing keys to keep, and a second and third release to version, test and support for every change;

1.2.3. a store build would be days or weeks behind every fix, while the installed web app takes each release at its next start;

1.2.4. Apple's and Google's terms bring their own obligations (privacy labels, data-safety forms, account deletion inside the app), to be entered in Rules and laws before any store build.

1.3. **When a store build is wanted**, the way is ready and small: for Google Play, a Trusted Web Activity of this page (Bubblewrap), signed with a key kept by the owner; for the App Store, a thin native shell (Capacitor) around the same files. Either is a later release, `CCN PM 1.1` or beyond, at the owner's word.

## 2. Installing

| Device | How |
|---|---|
| iPhone, iPad (Safari) | Open the page, tap **Share**, then **Add to Home Screen**, then **Add**. |
| Android (Chrome) | Open the page; tap **Install** when offered, or **⋮ → Install app** (on some phones, *Add to Home screen*). |
| Android (Samsung Internet) | **≡ → Add page to → Home screen**. |
| Windows, macOS, Linux, ChromeOS (Chrome, Edge) | The install icon at the right of the address bar, or **⋮ → Cast, save and share → Install page as app**. |
| macOS (Safari 17 and later) | **File → Add to Dock**. |

2.1. Installed, it opens in its own window, without the browser's bars, and keeps working offline. It updates itself: a new release is fetched in the background and used at the next start.

2.2. Reminders as system notifications: *Settings → Allow notifications*. On iPhone and iPad (iOS 16.4 and later) this works only for the installed app, not in a Safari tab.

## 3. On a phone

![Agenda on an iPhone](screenshots/iphone-agenda-light.png)

3.1. **The bottom bar** holds Calendar, Board, Tasks, Timeline and **More** (the full menu, with the workspaces, calendars and projects). The orange **+** makes a task, an event or a project.

3.2. **The calendar** opens as the agenda; *Month*, *Week* and *Day* are a tap away. In the day and week views, tap an empty time to make a one-hour event; hold an event for half a second, then drag it to move it.

| | |
|---|---|
| ![Month on an iPhone](screenshots/iphone-month-light.png) | ![Day on an iPhone](screenshots/iphone-day-light.png) |
| ![Board on an iPhone](screenshots/iphone-board-light.png) | ![Task on an iPhone](screenshots/iphone-task-editor-light.png) |

3.3. **The board** shows one column at a time; swipe sideways between them. Editors open full screen; **×** or **Cancel** closes them.

3.4. **Android**, in the dark theme and the light:

| | |
|---|---|
| ![Board, Android, dark](screenshots/android-board-dark.png) | ![Agenda, Android, dark](screenshots/android-agenda-dark.png) |
| ![Week, Android, dark](screenshots/android-week-dark.png) | ![New event, Android](screenshots/android-event-editor-light.png) |

3.5. **iPad** shows the full layout once wide enough, the narrow one in portrait split view:

![Month on an iPad](screenshots/ipad-month-light.png)

---
© Computational Classnotes · CC BY-NC-SA 4.0
