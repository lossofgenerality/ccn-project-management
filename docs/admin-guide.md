# CCN Project Management · administration

*CCN PM 1.0a1 · kernel CCNPMKernel 1.0a1 · updated 28 November 2026*

By Dara O Shayda and Hikari Noor Hoshino (星野ヌール)  
AI System Programming Laboratory

## 1. The parts

1.1. **The kernel**, `kernel/ff_ccnpmkernel.nb`: one Input cell, which defines every function (all named `pm…`, first letter lower case) and ends with `pmDeploy[]`, which deploys the `APIFunction` **CCNPMKernel** with public execution at `https://www.wolframcloud.com/obj/ccn2/CCNPMKernel`. Its calls are documented one by one in `API.md`.

1.2. **The page**: the files at the root of this repository (`index.html`, `css/`, `js/`, `icons/`, `fonts/`, `sw.js`, `manifest.webmanifest`), served as they are by GitHub Pages or any static host. It holds no secret and no logic of record.

## 2. Deploying the kernel (the owner)

2.1. **Once, the pass key.** In a new notebook, closed without saving afterwards:

```wolfram
CloudPut["<64 hexadecimal characters, e.g. from newPassKey[]>", "CCNPM/passkey", Permissions -> "Private"]
```

The pass key is needed only for `admin.stats`. The kernel needs no AI key and no other secret.

2.2. **The release.** Open `ff_ccnpmkernel.nb` fresh (the copy in `noor/ccn-project-management/`, or `kernel/` here), evaluate cell (\*1\*), its only cell, then quit the kernel. Nothing writes to the cloud until then.

2.3. **Check:**

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=system.ping
```

The answer names `CCNPMKernel 1.0a1`, its build, `storage` and `passkey_found` (true or false only).

2.4. **A changed kernel** goes live only when the owner evaluates the notebook again. The deployment replaces the `APIFunction` object; the data objects are not touched.

2.5. **The notebook's cell** holds the code as text, as typed into a fresh notebook. If the front end's own syntax colouring is wanted in the file, open it, click into the cell, and save: the front end then stores its boxes (`common/wolfram-cloud-build-process.md`, *Fresh notebooks*).

## 3. Where the data lives

3.1. Every object is private to the deploying account (`ccn2`), under `CCNPM/`:

| Object | Holds | Made by |
|---|---|---|
| `CCNPM/users/<uid>` | name, e-mail, time zone, colour, the password as a `DerivedKey` (scrypt), workspace ids, session hashes, failed sign-ins | `auth.register` |
| `CCNPM/emails/<SHA-256 of the address>` | the user id | `auth.register` |
| `CCNPM/sessions/<SHA-256 of the token>` | user id and expiry; the token itself is never stored | `auth.login`, `auth.register` |
| `CCNPM/ws/<wsid>` | a whole workspace: members, invitations, projects, tasks, labels, calendars, events, comments, activity, revision | `workspace.create` and every change |
| `CCNPM/invites/<code>` | the workspace an invitation belongs to | `workspace.invite` |
| `CCNPM/passkey` | the administrator pass key | the owner |

3.2. **Counts** without personal data: `admin.stats` with the pass key:

```sh
curl -s -X POST https://www.wolframcloud.com/obj/ccn2/CCNPMKernel -d op=admin.stats -d passkey=$PASSKEY
```

## 4. Deleting (the first regulation of the cloud)

4.1. **The kernel never deletes a cloud object.** Deleting a task, an event or a project removes it from its workspace document. Erasing an account (`user.erase`) overwrites its user object and its e-mail index with tombstones and ends its sessions; ended sessions are overwritten with an expiry of zero.

4.2. **Objects that may be removed, by the owner alone, with `DeleteFile[ ]`:** tombstoned users (`"erased" -> True`), their e-mail index entries, sessions whose `expires` has passed, invitation objects marked `"revoked"`, and archived workspaces that are no longer wanted. A notebook listing them, without deleting, can be provided on request.

## 5. Limits and known behaviour

5.1. **One document per workspace.** Each change reads the workspace, changes it and writes it back. Two changes to the same workspace arriving within the same moment can overwrite each other; the client then sees an unexpected revision and reloads. For teams of the usual size this is rare; a later release can keep each entity in its own object.

5.2. **Sizes:** text fields up to 20 000 characters, titles up to 200, a checklist up to 100 items, up to 50 assignees, 100 attendees, 10 reminders, 1 000 exclusions, iCalendar files up to 2 MB and 2 000 events, occurrences up to 400 days and availability up to 62 days per call, the activity log the latest 300 entries.

5.3. **Sign-in protection:** passwords of at least ten characters, stored as scrypt `DerivedKey`s; ten failures lock an account for fifteen minutes; unknown addresses take the same time as wrong passwords.

5.4. **Reminders** are shown by the page (open or installed); there is no e-mail or push service in 1.0a1.

5.5. **Time zones** are IANA names, converted by the Wolfram Language's own tables; the page uses the browser's tables (ICU). They agree for every zone in current use.

## 6. Publishing the page

6.1. GitHub Pages: *Settings → Pages → Deploy from a branch → `main`, `/ (root)`*. The page is then at `https://lossofgenerality.github.io/ccn-project-management/`. No build step is needed.

6.2. Before each commit that changes the page: `python3 tools/stamp_build.py`, which writes the build number (UTC time, `YYYY.MM.DD-HHMM`) into `js/config.js` and `sw.js`; the new `sw.js` makes installed apps fetch the new release.

6.3. **Security headers:** the page carries a Content Security Policy that allows scripts only from its own origin and connections only to `https://www.wolframcloud.com`. The kernel's address can be changed in *Settings → Advanced*, but only to another address in the Wolfram Cloud, so that no link can send passwords elsewhere.

---
© Computational Classnotes · CC BY-NC-SA 4.0
