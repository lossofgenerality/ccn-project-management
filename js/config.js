// CCN Project Management · version and settings
// © Computational Classnotes · CC BY-NC-SA 4.0
// One conventional version string for everything in a release (common/working-practice.md, "release versions").
// APP_BUILD is the UTC time of the commit, YYYY.MM.DD-HHMM, stamped by tools/stamp_build.py before each commit.

export const VERSION = 'CCN PM 1.0a1';
export const APP_BUILD = '2026.11.28-1444';
export const UPDATED = '28 November 2026, 14:44 UTC';
export const KERNEL_VERSION = 'CCNPMKernel 1.0a1';
export const DEFAULT_KERNEL = 'https://www.wolframcloud.com/obj/ccn2/CCNPMKernel';
export const REPO = 'https://github.com/lossofgenerality/ccn-project-management';
export const COPYRIGHT = '© Computational Classnotes · CC BY-NC-SA 4.0';

/** Only kernels in the Wolfram Cloud may be used, so a link can never send someone's password elsewhere. */
export const kernelAllowed = (u) => /^https:\/\/www\.wolframcloud\.com\/obj\/[A-Za-z0-9_.~\/-]+$/.test(u || '');

/** The kernel's address: a choice saved in Settings (advanced), else the default. */
export function kernelUrl() {
  try {
    const saved = localStorage.getItem('ccnpm.kernel');
    return kernelAllowed(saved) ? saved : DEFAULT_KERNEL;
  } catch { return DEFAULT_KERNEL; }
}
