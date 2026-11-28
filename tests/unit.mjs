// CCN Project Management · unit tests of the page's calendar arithmetic, against the kernel's own expectations
// (the same cases as tests/CCNPMKernelTests.nb, so the page and the kernel agree).
// © Computational Classnotes · CC BY-NC-SA 4.0
import { occurrences, seriesDays, describeRule } from '../js/recur.js';
import { daysFromCivil, civilFromDays, parseLocal, utcToWall, wallToUtc, dateStr, weekday, startOfWeek } from '../js/dates.js';

let n = 0, bad = 0;
const t = (name, c) => { n++; if (!c) { bad++; console.log('FAIL', name); } };
const ms = (s) => Date.parse(s);
const keys = (e, a, b) => occurrences(e, ms(a), ms(b)).map((o) => o.key);
for (let z = -800000; z < 800000; z += 997) { const [y, m, d] = civilFromDays(z); if (daysFromCivil(y, m, d) !== z) { t('civil round trip ' + z, false); break; } }
t('1970-01-01 is day 0 and a Thursday', daysFromCivil(1970, 1, 1) === 0 && weekday(0) === 3);
t('leap day 2028', dateStr(daysFromCivil(2028, 2, 29)) === '2028-02-29' && parseLocal('2027-02-29') === null);
t('weekly MO WE ×6', keys({ id: 'a', start: '2026-12-07T09:00', end: '2026-12-07T09:45', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY', byday: ['MO', 'WE'], count: 6 } }, '2026-12-01T00:00:00Z', '2027-01-31T00:00:00Z').join() ===
  '2026-12-07T09:00,2026-12-09T09:00,2026-12-14T09:00,2026-12-16T09:00,2026-12-21T09:00,2026-12-23T09:00');
t('monthly second Tuesday', keys({ id: 'b', start: '2026-12-08T14:00', end: '2026-12-08T15:00', tz: 'Europe/Dublin', rrule: { freq: 'MONTHLY', byday: ['2TU'] } }, '2026-12-01T00:00:00Z', '2027-03-31T00:00:00Z').join() === '2026-12-08T14:00,2027-01-12T14:00,2027-02-09T14:00,2027-03-09T14:00');
t('monthly last Friday, all day', keys({ id: 'c', start: '2026-12-25', end: '2026-12-26', allDay: true, tz: 'Europe/Dublin', rrule: { freq: 'MONTHLY', byday: ['-1FR'] } }, '2026-12-01T00:00:00Z', '2027-03-01T00:00:00Z').join() === '2026-12-25,2027-01-29,2027-02-26');
t('daily every 2 with exclusions', keys({ id: 'd', start: '2026-12-01T08:00', end: '2026-12-01T08:30', tz: 'Europe/Dublin', rrule: { freq: 'DAILY', interval: 2, count: 5 }, exdates: ['2026-12-03T08:00', '2026-12-05T08:00'] }, '2026-11-30T00:00:00Z', '2026-12-12T00:00:00Z').join() === '2026-12-01T08:00,2026-12-07T08:00,2026-12-09T08:00');
t('yearly on 29 February skips other years', keys({ id: 'e', start: '2028-02-29', end: '2028-03-01', allDay: true, tz: 'UTC', rrule: { freq: 'YEARLY' } }, '2028-01-01T00:00:00Z', '2037-01-01T00:00:00Z').join() === '2028-02-29,2032-02-29,2036-02-29');
t('monthly on the 31st skips short months', seriesDays(daysFromCivil(2027, 1, 31), { freq: 'MONTHLY' }, daysFromCivil(2027, 6, 30)).map(dateStr).join() === '2027-01-31,2027-03-31,2027-05-31');
t('until is inclusive', seriesDays(daysFromCivil(2026, 12, 1), { freq: 'DAILY', until: '2026-12-03' }, daysFromCivil(2027, 1, 1)).length === 3);
t('summer time: 09:00 Dublin in June is 08:00 UTC', occurrences({ id: 'f', start: '2027-06-07T09:00', end: '2027-06-07T10:00', tz: 'Europe/Dublin' }, ms('2027-06-01T00:00:00Z'), ms('2027-06-30T00:00:00Z'))[0].startUTC === '2027-06-07T08:00:00Z');
t('weekly at 09:00 keeps 09:00 across the October change', occurrences({ id: 'g', start: '2026-10-19T09:00', end: '2026-10-19T10:00', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY' } }, ms('2026-10-18T00:00:00Z'), ms('2026-11-03T00:00:00Z')).map((o) => o.startUTC).join() === '2026-10-19T08:00:00Z,2026-10-26T09:00:00Z,2026-11-02T09:00:00Z');
const sp = utcToWall(ms('2026-03-29T01:30:00Z'), 'Europe/Dublin');
t('UTC to wall clock at the spring change', dateStr(sp.days) === '2026-03-29' && sp.min === 150);
t('wall clock to UTC, New York', new Date(wallToUtc(daysFromCivil(2027, 7, 1), 8 * 60, 'America/New_York')).toISOString() === '2027-07-01T12:00:00.000Z');
t('week starting Monday and Sunday', dateStr(startOfWeek(daysFromCivil(2026, 12, 9), 1)) === '2026-12-07' && dateStr(startOfWeek(daysFromCivil(2026, 12, 9), 7)) === '2026-12-06');
t('rule description', describeRule({ freq: 'WEEKLY', byday: ['MO', 'WE', 'FR'] }) === 'Every week on Monday, Wednesday and Friday' && describeRule({ freq: 'MONTHLY', byday: ['-1FR'], count: 4 }) === 'Every month on the last Friday, 4 times');
console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} passed`);
process.exit(bad ? 1 : 0);
