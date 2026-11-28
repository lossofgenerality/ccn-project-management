// CCN Project Management · repeating events
// © Computational Classnotes · CC BY-NC-SA 4.0
// The same rules as the kernel's pmSeriesDays and pmOccurrences (kernel/ff_ccnpmkernel.nb). The kernel's
// event.occurrences is authoritative; the page expands locally only to draw quickly and to work offline.

import { parseLocal, localStr, dateStr, weekday, daysInMonth, daysFromCivil, civilFromDays, wallToUtc, isoFromMs, DAY_MS, WEEKDAY_CODES } from './dates.js';

export function parseByday(s) {
  const m = /^(-?[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/.exec(s);
  return m ? [m[1] ? +m[1] : 0, WEEKDAY_CODES.indexOf(m[2])] : null;
}

function nthWeekday(y, m, n, wd) {
  const first = daysFromCivil(y, m, 1), dim = daysInMonth(y, m);
  let d;
  if (n > 0) d = first + ((wd - weekday(first) + 7) % 7) + 7 * (n - 1);
  else { const last = first + dim - 1; d = last - ((weekday(last) - wd + 7) % 7) - 7 * (-n - 1); }
  return d >= first && d < first + dim ? d : null;
}

function monthDates(y, m, rule, s0) {
  const bd = (rule.byday || []).map(parseByday).filter(Boolean);
  const bmd = rule.bymonthday || [];
  const dim = daysInMonth(y, m), first = daysFromCivil(y, m, 1);
  let out = [];
  if (bd.length) {
    for (const [n, wd] of bd) {
      if (n === 0) { for (let d = first; d < first + dim; d++) if (weekday(d) === wd) out.push(d); }
      else { const d = nthWeekday(y, m, n, wd); if (d !== null) out.push(d); }
    }
  } else if (bmd.length) {
    for (const k of bmd) { const dd = k > 0 ? k : dim + k + 1; if (dd >= 1 && dd <= dim) out.push(first + dd - 1); }
  } else {
    const dd = civilFromDays(s0)[2];
    if (dd <= dim) out.push(first + dd - 1);
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

/** Every occurrence start day of a series, in order, from its first, up to hi (days) or the end of the rule. */
export function seriesDays(s0, rule, hi) {
  const freq = rule.freq, iv = Math.max(1, rule.interval || 1);
  const count = rule.count || Infinity;
  const u = rule.until ? parseLocal(String(rule.until).slice(0, 10)) : null;
  const until = u ? u.days : Infinity;
  const c0 = civilFromDays(s0);
  const out = [];
  let n = 0;
  for (let k = 0, guard = 0; guard < 6000; guard++, k++) {
    let cands;
    if (freq === 'DAILY') cands = [s0 + k * iv];
    else if (freq === 'WEEKLY') {
      const wk = s0 - weekday(s0) + 7 * k * iv;
      let bd = [...new Set((rule.byday || []).map(parseByday).filter(Boolean).map((b) => b[1]))].sort((a, b) => a - b);
      if (!bd.length) bd = [weekday(s0)];
      cands = bd.map((d) => wk + d);
    } else if (freq === 'MONTHLY') {
      const mm = c0[1] - 1 + k * iv;
      cands = monthDates(c0[0] + Math.floor(mm / 12), ((mm % 12) + 12) % 12 + 1, rule, s0);
    } else if (freq === 'YEARLY') {
      const y = c0[0] + k * iv;
      cands = c0[2] <= daysInMonth(y, c0[1]) ? [daysFromCivil(y, c0[1], c0[2])] : [];
    } else break;
    cands = cands.filter((d) => d >= s0);
    if (cands.length && Math.min(...cands) > Math.min(hi, until)) break;
    for (const d of cands) {
      if (d > until || d > hi || n >= count) break;
      n++; out.push(d);
    }
    if (n >= count) break;
  }
  return out;
}

/** Occurrences of one event overlapping [fromMs, toMs): the same fields as the kernel's, plus startMs and endMs. */
export function occurrences(e, fromMs, toMs) {
  const s = parseLocal(e.start), en = parseLocal(e.end);
  if (!s || !en) return [];
  const tz = e.tz || 'UTC', all = !!e.allDay;
  const dur = all ? en.days - s.days : (en.days - s.days) * 1440 + en.min - s.min;
  const lo = Math.floor(fromMs / DAY_MS) - 2 - (all ? dur : Math.ceil(dur / 1440));
  const hi = Math.floor(toMs / DAY_MS) + 2;
  const days = e.rrule && e.rrule.freq ? seriesDays(s.days, e.rrule, hi) : (s.days <= hi ? [s.days] : []);
  const ex = new Set(e.exdates || []);
  const res = [];
  for (const d of days) {
    if (d < lo) continue;
    const key = localStr(d, s.min, all);
    if (ex.has(key)) continue;
    let st, et;
    if (all) { st = wallToUtc(d, 0, tz); et = wallToUtc(d + dur, 0, tz); }
    else { st = wallToUtc(d, s.min, tz); et = st + dur * 60000; }
    if (st < toMs && et > fromMs) {
      res.push({
        event: e.id, key, start: key,
        end: all ? dateStr(d + dur) : localStr(d + Math.floor((s.min + dur) / 1440), (s.min + dur) % 1440, false),
        startUTC: isoFromMs(st), endUTC: isoFromMs(et), startMs: st, endMs: et,
        allDay: all, title: e.title, calendar: e.calendar, color: e.color || null, tz,
      });
    }
  }
  return res;
}

/** A sentence describing a rule, for the editor and the event card. */
export function describeRule(rule, startLocal) {
  if (!rule || !rule.freq) return 'Does not repeat';
  const iv = rule.interval || 1;
  const unit = { DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }[rule.freq];
  let s = iv === 1 ? `Every ${unit}` : `Every ${iv} ${unit}s`;
  const names = { MO: 'Monday', TU: 'Tuesday', WE: 'Wednesday', TH: 'Thursday', FR: 'Friday', SA: 'Saturday', SU: 'Sunday' };
  const ord = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', '-1': 'last', '-2': 'second to last' };
  if (rule.byday && rule.byday.length) {
    const parts = rule.byday.map((b) => { const p = parseByday(b); return p[0] ? `the ${ord[p[0]] || p[0]} ${names[b.slice(-2)]}` : names[b.slice(-2)]; });
    s += ` on ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts[0]}`;
  } else if (rule.bymonthday && rule.bymonthday.length) {
    s += ` on day ${rule.bymonthday.map((d) => (d < 0 ? `${-d} from the end` : d)).join(', ')}`;
  }
  if (rule.count) s += `, ${rule.count} times`;
  else if (rule.until) s += `, until ${rule.until}`;
  return s;
}
