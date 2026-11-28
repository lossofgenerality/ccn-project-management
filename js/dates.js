// CCN Project Management · dates, wall-clock times and time zones
// © Computational Classnotes · CC BY-NC-SA 4.0
// The civil arithmetic is the same algorithm as the kernel's pmDays and pmCivil (days since 1970-01-01),
// so the page and the kernel agree on every date. No external library is used.

export const DAY_MS = 86400000;
export const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

export function daysFromCivil(y, m, d) {
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function civilFromDays(z) {
  z += 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return [y + (m <= 2 ? 1 : 0), m, d];
}

/** 0 = Monday … 6 = Sunday */
export const weekday = (days) => ((days + 3) % 7 + 7) % 7;
export const daysInMonth = (y, m) => daysFromCivil(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - daysFromCivil(y, m, 1);
const pad = (n, k = 2) => String(n).padStart(k, '0');

export function dateStr(days) {
  const [y, m, d] = civilFromDays(days);
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function localStr(days, min, allDay) {
  return allDay ? dateStr(days) : `${dateStr(days)}T${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" → {days, min, allDay}, or null */
export function parseLocal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(s || '');
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  if (m[4] === undefined) return { days: daysFromCivil(y, mo, d), min: 0, allDay: true };
  const h = +m[4], mi = +m[5];
  if (h > 23 || mi > 59) return null;
  return { days: daysFromCivil(y, mo, d), min: h * 60 + mi, allDay: false };
}

export const isoFromMs = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

const fmtCache = new Map();
function partsFormatter(tz) {
  if (!fmtCache.has(tz)) {
    fmtCache.set(tz, new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return fmtCache.get(tz);
}

export function validTimeZone(tz) {
  try { partsFormatter(tz); return true; } catch { return false; }
}

/** The wall-clock fields of an instant in a time zone, as {days, min, sec}. */
export function utcToWall(ms, tz) {
  const p = {};
  for (const { type, value } of partsFormatter(tz).formatToParts(new Date(ms))) p[type] = value;
  const days = daysFromCivil(+p.year, +p.month, +p.day);
  return { days, min: (+p.hour % 24) * 60 + +p.minute, sec: +p.second };
}

/** The offset of tz from UTC at an instant, in minutes (Dublin in summer: +60). */
export function offsetMinutes(ms, tz) {
  const w = utcToWall(ms, tz);
  const wallMs = w.days * DAY_MS + w.min * 60000 + w.sec * 1000;
  return Math.round((wallMs - Math.floor(ms / 1000) * 1000) / 60000);
}

/** A wall-clock time in tz → the UTC instant in ms. In a gap (spring forward) the later offset is used. */
export function wallToUtc(days, min, tz) {
  const naive = days * DAY_MS + min * 60000;
  let guess = naive - offsetMinutes(naive, tz) * 60000;
  guess = naive - offsetMinutes(guess, tz) * 60000;
  return guess;
}

export function todayDays(tz) {
  return utcToWall(Date.now(), tz).days;
}

export function guessTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

// ── formatting, British English ───────────────────────────────────────────
const naiveFmt = new Map();
function fmt(opts) {
  const k = JSON.stringify(opts);
  if (!naiveFmt.has(k)) naiveFmt.set(k, new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }));
  return naiveFmt.get(k);
}
export const fmtDay = (days, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => fmt(opts).format(new Date(days * DAY_MS));
export const fmtLongDay = (days) => fmtDay(days, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtMonth = (y, m) => fmt({ month: 'long', year: 'numeric' }).format(new Date(daysFromCivil(y, m, 1) * DAY_MS));
export const fmtTime = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
export const weekdayShort = (wd) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][wd];
export const weekdayLong = (wd) => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][wd];
export const ordinalWord = (n) => ({ 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', '-1': 'last' })[n] || `${n}th`;

/** The first day (days) of the week containing `days`, for a week starting on weekStart (1 = Monday … 7 = Sunday). */
export function startOfWeek(days, weekStart = 1) {
  const ws = (weekStart - 1) % 7;
  return days - ((weekday(days) - ws + 7) % 7);
}

export function addMonths(y, m, k) {
  const t = (m - 1) + k;
  return [y + Math.floor(t / 12), ((t % 12) + 12) % 12 + 1];
}

export function relativeDue(days, today) {
  const d = days - today;
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d < 0) return `${-d} days overdue`;
  if (d < 7) return fmtDay(days, { weekday: 'long' });
  return fmtDay(days, { day: 'numeric', month: 'short' });
}
