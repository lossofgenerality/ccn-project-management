// CCN Project Management · browser tests and the screenshots in docs/screenshots/
// © Computational Classnotes · CC BY-NC-SA 4.0
// Serves the app from this folder, answers its kernel calls with tests/mock-kernel.mjs (the real kernel needs the
// owner's deployment), fixes the clock at Wednesday 9 December 2026, 10:30 in Dublin, and drives Chromium as a
// desktop browser, an iPhone, an Android phone and an iPad. Any error printed by the page fails the run.
//   node tests/screenshots.mjs            # tests and screenshots
//   node tests/screenshots.mjs --no-shots # tests only

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createMockKernel } from './mock-kernel.mjs';
import { seed } from './seed.mjs';
import { DEFAULT_KERNEL } from '../js/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const SHOTS = !process.argv.includes('--no-shots');
const NOW = new Date('2026-12-09T10:30:00Z');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;

const kernel = createMockKernel();
const demo = seed(kernel);
let failures = 0;
const check = (name, ok) => { if (!ok) { failures++; console.log('FAIL', name); } else console.log('ok  ', name); };

const browser = await chromium.launch({ args: ['--lang=en-GB'], env: { ...process.env, LANG: 'en_GB.UTF-8', LANGUAGE: 'en_GB' } });
const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  iphone: { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
  android: { viewport: { width: 360, height: 800 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' },
  ipad: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

async function context(device, { theme = 'light', signedIn = true } = {}) {
  const ctx = await browser.newContext({ ...DEVICES[device], colorScheme: theme, locale: 'en-GB', timezoneId: 'Europe/Dublin' });
  await ctx.route(DEFAULT_KERNEL, async (route) => {
    const body = route.request().postData() || '';
    const res = kernel.handle(new URLSearchParams(body));
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(res) });
  });
  if (signedIn) {
    const me = kernel.call('auth.me', {}, demo.token);
    await ctx.addInitScript(([s, ws, theme]) => {
      if (!localStorage.getItem('ccnpm.session')) localStorage.setItem('ccnpm.session', JSON.stringify(s));
      localStorage.setItem('ccnpm.pref.theme', JSON.stringify(theme));
      localStorage.setItem('ccnpm.reminded', JSON.stringify(['all']));
    }, [{ token: demo.token, user: me.user, workspaces: me.workspaces, wsId: demo.ws }, demo.ws, theme]);
  }
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NOW);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  return { ctx, page };
}

async function show(page, hash, wait = '.main') {
  await page.goto(BASE + hash);
  await page.waitForSelector(wait, { timeout: 8000 });
  await page.waitForFunction(() => !document.querySelector('.main .empty .ic') || document.querySelector('.month, .board, .tlist, .gantt, .agenda, .cards, .panel, .tgrid'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(450);
}
async function shot(page, name) {
  if (!SHOTS) return;
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, name + '.png') });
  console.log('shot', name);
}
function noErrors(page, label) { check(`${label}: no page errors${page.errors.length ? ' — ' + page.errors.join(' | ') : ''}`, page.errors.length === 0); page.errors.length = 0; }

fs.mkdirSync(OUT, { recursive: true });

// ── desktop, light ────────────────────────────────────────────────────────
{
  const { ctx, page } = await context('desktop', { signedIn: false });
  await show(page, '', '.auth');
  await shot(page, 'desktop-signin-light');
  // sign in through the form
  await page.fill('#auth-email', 'ada@example.org');
  await page.fill('#auth-password', 'demonstration-password');
  await page.click('button[type=submit]');
  await page.waitForSelector('.app', { timeout: 8000 });
  check('sign-in through the form opens the app', await page.isVisible('.side'));
  noErrors(page, 'sign-in');
  await ctx.close();
}
{
  const { ctx, page } = await context('desktop');
  await show(page, '#/calendar/month/2026-12-09', '.month');
  // choose the CCN Studio workspace explicitly (sign-up made "Personal" first)
  const evCount = await page.locator('.mday .ev').count();
  check('month view draws events and tasks', evCount > 20);
  check('the moved stand-up occurrence is at 10:00 on the 11th', await page.locator('.mday:has(.dnum:text-is("11")) .ev', { hasText: '10:00' }).count() >= 1);
  await shot(page, 'desktop-month-light');
  await show(page, '#/calendar/week/2026-12-09', '.tgrid');
  check('week view draws timed blocks', await page.locator('.blk').count() > 8);
  check('private calendar events show for their owner', await page.locator('.blk', { hasText: 'Dentist' }).count() === 1);
  await shot(page, 'desktop-week-light');
  await show(page, '#/calendar/day/2026-12-08', '.tgrid');
  await shot(page, 'desktop-day-light');
  await show(page, '#/calendar/agenda/2026-12-09', '.agenda');
  await shot(page, 'desktop-agenda-light');
  // open a repeating event
  await show(page, '#/calendar/week/2026-12-09', '.tgrid');
  await page.locator('.blk', { hasText: 'Stand-up' }).first().click();
  await page.waitForSelector('.drawer');
  check('the editor describes the rule', await page.locator('.drawer .chip', { hasText: 'Every week on Monday, Wednesday and Friday' }).count() === 1);
  await page.click('.drawer button:has-text("Find a time")');
  await page.waitForSelector('.fb .busy', { timeout: 5000 });
  check('find a time shows busy time from freebusy.query', await page.locator('.fb .busy').count() > 0);
  await shot(page, 'desktop-event-editor-light');
  await page.keyboard.press('Escape');
  // board
  await show(page, '#/board', '.board');
  check('board has four columns', await page.locator('.col').count() === 4);
  await shot(page, 'desktop-board-light');
  // create a task from the board's quick add, and see it reach the kernel
  await page.fill('.col[data-status="todo"] .quick-add input', 'Proof-read the catalogue');
  await page.press('.col[data-status="todo"] .quick-add input', 'Enter');
  await page.waitForTimeout(600);
  const w = kernel.wss.get(demo.ws);
  check('quick add created the task in the kernel', Object.values(w.tasks).some((t) => t.title === 'Proof-read the catalogue' && t.cid));
  // drag a card from To do to In progress
  const card = page.locator('.card', { hasText: 'Proof-read the catalogue' });
  await card.dragTo(page.locator('.col[data-status="doing"]'));
  await page.waitForTimeout(700);
  check('dragging a card moves it in the kernel (task.reorder)', Object.values(w.tasks).find((t) => t.title === 'Proof-read the catalogue').status === 'doing');
  // task editor
  await page.locator('.card', { hasText: 'Wireframes for the course catalogue' }).click();
  await page.waitForSelector('.drawer');
  check('task editor shows the comments', await page.locator('.drawer .comment').count() === 2);
  await shot(page, 'desktop-task-editor-light');
  await page.keyboard.press('Escape');
  await show(page, '#/list', '.tlist');
  await shot(page, 'desktop-list-light');
  await page.locator('tr.t', { hasText: 'Renew the domain names' }).locator('.tick').click();
  await page.waitForTimeout(600);
  check('ticking a task in the list marks it done in the kernel', Object.values(w.tasks).find((t) => t.title === 'Renew the domain names').status === 'done');
  await show(page, '#/timeline', '.gantt');
  check('timeline draws bars, milestones and dependency arrows', await page.locator('.gbar').count() > 8 && await page.locator('.gms').count() >= 2 && await page.locator('.garrows path').count() >= 3);
  await shot(page, 'desktop-timeline-light');
  await show(page, '#/projects', '.cards');
  await shot(page, 'desktop-projects-light');
  await show(page, `#/project/${demo.ids.web}`, '.board');
  await shot(page, 'desktop-project-light');
  await show(page, '#/team', '.panel');
  await page.waitForSelector('.code', { timeout: 5000 });
  check('team page lists members and invitations', await page.locator('.mrow').count() >= 5);
  await shot(page, 'desktop-team-light');
  await show(page, '#/activity', '.panel');
  await shot(page, 'desktop-activity-light');
  await show(page, '#/search/catalogue', '.results');
  await page.waitForSelector('.hit', { timeout: 5000 });
  check('search answers from search.query', await page.locator('.hit').count() >= 3);
  await shot(page, 'desktop-search-light');
  await show(page, '#/settings', '.panel');
  await page.waitForTimeout(400);
  await shot(page, 'desktop-settings-light');
  // a new event through the editor
  await show(page, '#/calendar/week/2026-12-09', '.tgrid');
  await page.keyboard.press('e');
  await page.waitForSelector('.drawer');
  await page.fill('.drawer .title-in', 'Catalogue walk-through');
  await page.selectOption('.drawer select >> nth=2', 'WEEKLY').catch(() => {});
  await page.click('.drawer button:has-text("Create event")');
  await page.waitForTimeout(700);
  check('the event editor creates an event in the kernel', Object.values(w.events).some((e) => e.title === 'Catalogue walk-through'));
  noErrors(page, 'desktop light');
  await ctx.close();
}
// ── desktop, dark ─────────────────────────────────────────────────────────
{
  const { ctx, page } = await context('desktop', { theme: 'dark' });
  await show(page, '#/calendar/month/2026-12-09', '.month'); await shot(page, 'desktop-month-dark');
  await show(page, '#/calendar/week/2026-12-09', '.tgrid'); await shot(page, 'desktop-week-dark');
  await show(page, '#/board', '.board'); await shot(page, 'desktop-board-dark');
  await show(page, '#/timeline', '.gantt'); await shot(page, 'desktop-timeline-dark');
  noErrors(page, 'desktop dark');
  await ctx.close();
}
// ── iPhone ────────────────────────────────────────────────────────────────
{
  const { ctx, page } = await context('iphone', { signedIn: false });
  await show(page, '', '.auth'); await shot(page, 'iphone-signin-light');
  await ctx.close();
}
{
  const { ctx, page } = await context('iphone');
  await show(page, '#/calendar', '.agenda');
  check('a phone opens the calendar as an agenda', await page.isVisible('.agenda'));
  check('a phone shows the bottom navigation', await page.isVisible('.bottom-nav'));
  await shot(page, 'iphone-agenda-light');
  await show(page, '#/calendar/month/2026-12-09', '.month'); await shot(page, 'iphone-month-light');
  await show(page, '#/calendar/day/2026-12-08', '.tgrid'); await shot(page, 'iphone-day-light');
  await show(page, '#/board', '.board'); await shot(page, 'iphone-board-light');
  await show(page, '#/list', '.tlist'); await shot(page, 'iphone-list-light');
  await page.locator('tr.t', { hasText: 'Invite the speakers' }).click();
  await page.waitForSelector('.drawer'); await page.waitForTimeout(300);
  await shot(page, 'iphone-task-editor-light');
  await page.keyboard.press('Escape');
  await page.click('.bottom-nav a:has-text("More")');
  await page.waitForTimeout(300);
  await shot(page, 'iphone-menu-light');
  noErrors(page, 'iphone');
  await ctx.close();
}
// ── Android ───────────────────────────────────────────────────────────────
{
  const { ctx, page } = await context('android', { theme: 'dark' });
  await show(page, '#/board', '.board'); await shot(page, 'android-board-dark');
  await show(page, '#/calendar/agenda/2026-12-09', '.agenda'); await shot(page, 'android-agenda-dark');
  await show(page, '#/calendar/week/2026-12-07', '.tgrid'); await shot(page, 'android-week-dark');
  noErrors(page, 'android dark');
  await ctx.close();
}
{
  const { ctx, page } = await context('android');
  await show(page, '#/timeline', '.gantt'); await shot(page, 'android-timeline-light');
  await show(page, '#/calendar/agenda/2026-12-09', '.agenda');
  await page.click('.fab'); await page.waitForTimeout(200);
  await page.click('.menu-item:has-text("New event")');
  await page.waitForSelector('.drawer'); await page.waitForTimeout(300);
  await shot(page, 'android-event-editor-light');
  noErrors(page, 'android');
  await ctx.close();
}
// ── iPad ──────────────────────────────────────────────────────────────────
{
  const { ctx, page } = await context('ipad');
  await show(page, '#/calendar/month/2026-12-09', '.month'); await shot(page, 'ipad-month-light');
  await show(page, '#/projects', '.cards'); await shot(page, 'ipad-projects-light');
  noErrors(page, 'ipad');
  await ctx.close();
}
// ── offline: changes wait, then reach the kernel ──────────────────────────
{
  const { ctx, page } = await context('desktop');
  await show(page, '#/board', '.board');
  await ctx.setOffline(true);
  await ctx.unroute(DEFAULT_KERNEL);
  await ctx.route(DEFAULT_KERNEL, (r) => r.abort('internetdisconnected'));
  await page.fill('.col[data-status="todo"] .quick-add input', 'Written while offline');
  await page.press('.col[data-status="todo"] .quick-add input', 'Enter');
  await page.waitForTimeout(800);
  check('offline: the change is drawn and queued', (await page.locator('.card', { hasText: 'Written while offline' }).count()) === 1 && await page.isVisible('.offline-bar'));
  await shot(page, 'desktop-offline-light');
  await ctx.unroute(DEFAULT_KERNEL);
  await ctx.route(DEFAULT_KERNEL, async (route) => { const res = kernel.handle(new URLSearchParams(route.request().postData() || '')); await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(res) }); });
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(1500);
  const w = kernel.wss.get(demo.ws);
  check('offline: the queued change reaches the kernel once', Object.values(w.tasks).filter((t) => t.title === 'Written while offline').length === 1);
  page.errors = page.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e));
  noErrors(page, 'offline');
  await ctx.close();
}

await browser.close();
server.close();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
