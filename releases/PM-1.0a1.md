# CCN PM 1.0a1 · release record

*Internal: the commits behind the version (common/working-practice.md, "release versions").*

1. **Version:** CCN PM 1.0a1 (first alpha). The app shows `CCN PM 1.0a1 · build 2026.11.28-1444`; the kernel answers `CCNPMKernel 1.0a1`, build `2026-11-28 14:40 UTC`.
2. **Commits** (GitHub ccn-project-management, `main`):
   2.1. `59091a5` the kernel's first draft and its test notebook;
   2.2. `2d4c112`, `9950171`, `f556a0e` kernel corrections found by its tests (a closing bracket; conversion from UTC independent of the server's zone; exact conversion at clock changes);
   2.3. `05385b5` further kernel tests (clock changes, 29 February, the 31st, civil arithmetic);
   2.4. `e0d55ba` the app, the documentation, the tests and the screenshots;
   2.5. `c9d3ccb` this record, which also stops tracking a stray `tools/__pycache__/` (kept in history);
   2.6. `f9391ba` the kernel tests' block widened to every cloud and deleting function.
3. **Tested:** the kernel, 60 of 60 checks, Wolfram 15.0.1, against `f9391ba` (the kernel's code is unchanged since `05385b5`); the page, 15 unit tests, the conformance of 53 operations across specification, kernel, stand-in and documents, and the browser tests on desktop, iPhone, Android and iPad sizes in Chromium against the stand-in kernel.
4. **Not yet tested:** the page against the deployed kernel (awaiting the owner's deployment), Safari and Firefox engines, real devices.
5. **Awaiting the owner:** `CCNPM/passkey`; evaluating `kernel/ff_ccnpmkernel.nb`; turning on GitHub Pages.

---
© Computational Classnotes · CC BY-NC-SA 4.0
