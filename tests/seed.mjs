// CCN Project Management · demonstration data for the tests and the screenshots (fictional people only).
// © Computational Classnotes · CC BY-NC-SA 4.0

export function seed(k) {
  const reg = (email, name, tz = 'Europe/Dublin') => k.call('auth.register', { email, name, password: 'demonstration-password', tz });
  const ada = reg('ada@example.org', 'Ada Byrne'), niamh = reg('niamh@example.org', 'Niamh Kelly'), tomas = reg('tomas@example.org', 'Tomás Ruiz', 'Europe/Madrid'), mei = reg('mei@example.org', 'Mei Tanaka', 'Asia/Tokyo');
  const A = ada.token;
  k.call('user.update', { fields: { color: '#FA8F2B' } }, A);
  k.call('user.update', { fields: { color: '#0D9488' } }, niamh.token);
  k.call('user.update', { fields: { color: '#9333EA' } }, tomas.token);
  k.call('user.update', { fields: { color: '#DB2777' } }, mei.token);
  const w = k.call('workspace.create', { name: 'CCN Studio', description: 'Courses, notebooks and the new website.' }, A).workspace;
  const ws = w.id;
  for (const [u, role] of [[niamh, 'admin'], [tomas, 'member'], [mei, 'member']]) {
    const inv = k.call('workspace.invite', { ws, role, days: 14 }, A).invite;
    k.call('workspace.join', { code: inv.code }, u.token);
  }
  k.call('workspace.invite', { ws, role: 'viewer', days: 7, uses: 10 }, A);
  const U = { ada: ada.user.id, niamh: niamh.user.id, tomas: tomas.user.id, mei: mei.user.id };
  const team = Object.keys(w.calendars)[0];
  const mk = (kind, fields, tok = A) => k.call(`${kind}.create`, { ws, fields }, tok)[kind];
  const lectures = mk('calendar', { name: 'Lectures', color: '#0EA5E9' }).id;
  const priv = mk('calendar', { name: 'Ada (private)', color: '#DB2777', visibility: 'private' }).id;
  k.call('calendar.update', { ws, id: team, fields: { name: 'Team', color: '#FA8F2B' } }, A);

  const L = { design: mk('label', { name: 'Design', color: '#8B5CF6' }).id, content: mk('label', { name: 'Content', color: '#0EA5E9' }).id, bug: mk('label', { name: 'Bug', color: '#DC2626' }).id, wolfram: mk('label', { name: 'Wolfram', color: '#DD1100' }).id };
  const web = mk('project', { name: 'Website relaunch', color: '#2F6FED', status: 'active', start: '2026-11-23', due: '2027-01-29', lead: U.niamh, description: 'A new compclassnotes.com: faster pages, the brand of November 2026, and every course in one catalogue.' }).id;
  const school = mk('project', { name: 'Winter school 2027', color: '#16A34A', status: 'active', start: '2026-12-01', due: '2027-02-19', lead: U.ada, description: 'Five days on computational geometry, in Dublin and online.' }).id;
  const lap = mk('project', { name: 'Laplacian notebooks', color: '#9333EA', status: 'active', start: '2026-11-16', due: '2027-01-15', lead: U.tomas, description: 'Notebooks and PDFs on curvature and Ricci flow.' }).id;
  mk('project', { name: 'Archive of 2025 courses', color: '#64748B', status: 'done' });

  const T = (f) => mk('task', f);
  const brief = T({ title: 'Write the design brief', project: web, status: 'done', priority: 'high', assignees: [U.niamh], start: '2026-11-23', due: '2026-11-27', labels: [L.design] });
  const wire = T({ title: 'Wireframes for the course catalogue', project: web, status: 'review', priority: 'high', assignees: [U.mei], start: '2026-11-30', due: '2026-12-08', labels: [L.design], dependsOn: [brief.id], checklist: [{ text: 'Catalogue page', done: true }, { text: 'Course page', done: true }, { text: 'Search results', done: false }] });
  const copy = T({ title: 'Rewrite the home page copy', project: web, status: 'doing', priority: 'medium', assignees: [U.ada, U.niamh], start: '2026-12-03', due: '2026-12-11', labels: [L.content], notes: 'Formal British English; keep it short.' });
  const build = T({ title: 'Build the catalogue templates', project: web, status: 'todo', priority: 'medium', assignees: [U.tomas], start: '2026-12-09', due: '2026-12-22', dependsOn: [wire.id] });
  T({ title: 'Fix the broken links in the old notes', project: web, status: 'todo', priority: 'urgent', assignees: [U.tomas], due: '2026-12-10', labels: [L.bug] });
  T({ title: 'Launch', project: web, status: 'todo', priority: 'high', milestone: true, due: '2027-01-29', dependsOn: [build.id] });
  const venue = T({ title: 'Book the venue in Dublin', project: school, status: 'done', priority: 'high', assignees: [U.ada], start: '2026-12-01', due: '2026-12-04' });
  T({ title: 'Invite the speakers', project: school, status: 'doing', priority: 'high', assignees: [U.ada], start: '2026-12-04', due: '2026-12-15', dependsOn: [venue.id], checklist: [{ text: 'Geometry', done: true }, { text: 'Numerics', done: false }, { text: 'Wolfram Language', done: false }] });
  T({ title: 'Open registrations', project: school, status: 'todo', priority: 'medium', assignees: [U.niamh], start: '2026-12-14', due: '2027-01-08' });
  T({ title: 'Programme published', project: school, status: 'todo', milestone: true, due: '2027-01-15' });
  T({ title: 'Riemann tensor notebook', project: lap, status: 'review', priority: 'high', assignees: [U.tomas], start: '2026-11-16', due: '2026-12-09', labels: [L.wolfram] });
  T({ title: 'Sectional curvature figures', project: lap, status: 'doing', priority: 'medium', assignees: [U.tomas, U.mei], start: '2026-12-02', due: '2026-12-16', labels: [L.wolfram, L.design] });
  T({ title: 'Ricci flow, part 1: what the flow is', project: lap, status: 'todo', priority: 'medium', assignees: [U.tomas], start: '2026-12-16', due: '2027-01-08', labels: [L.wolfram] });
  T({ title: 'Renew the domain names', status: 'todo', priority: 'low', assignees: [U.niamh], due: '2026-12-18' });
  T({ title: 'Order a new projector', status: 'todo', priority: 'none', due: '2026-12-21' });

  const E = (f, tok = A) => mk('event', f, tok);
  const standup = E({ title: 'Stand-up', calendar: team, start: '2026-11-30T09:30', end: '2026-11-30T09:45', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY', byday: ['MO', 'WE', 'FR'] }, attendees: [{ uid: U.niamh }, { uid: U.tomas }, { uid: U.mei }], reminders: [5], location: 'Room 2.14 and online' });
  E({ title: 'Design review', calendar: team, start: '2026-12-08T14:00', end: '2026-12-08T15:00', tz: 'Europe/Dublin', attendees: [{ uid: U.niamh }, { uid: U.mei }], reminders: [10], location: 'Room 2.14', description: 'Wireframes for the catalogue.' });
  E({ title: 'Client call: winter school sponsor', calendar: team, start: '2026-12-09T15:00', end: '2026-12-09T16:00', tz: 'Europe/Dublin', attendees: [{ uid: U.niamh }], reminders: [15] });
  E({ title: 'Planning lunch', calendar: team, start: '2026-12-10T12:30', end: '2026-12-10T13:30', tz: 'Europe/Dublin', attendees: [{ uid: U.niamh }, { uid: U.tomas }, { uid: U.mei }], location: 'The Winding Stair' });
  E({ title: 'Differential geometry, lecture', calendar: lectures, start: '2026-11-26T11:00', end: '2026-11-26T12:30', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY', byday: ['TH'], until: '2026-12-17' }, location: 'Hamilton Building' });
  E({ title: 'Numerics tutorial', calendar: lectures, start: '2026-12-08T10:00', end: '2026-12-08T11:00', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY', byday: ['TU'], count: 3 } });
  E({ title: 'Board meeting', calendar: team, start: '2026-12-08T16:30', end: '2026-12-08T17:30', tz: 'Europe/Dublin', rrule: { freq: 'MONTHLY', byday: ['2TU'] } });
  E({ title: 'Dentist', calendar: priv, start: '2026-12-10T16:00', end: '2026-12-10T17:00', tz: 'Europe/Dublin', reminders: [60] });
  E({ title: 'Winter school site visit', calendar: team, start: '2026-12-14', end: '2026-12-16', allDay: true });
  E({ title: 'Team offsite', calendar: team, start: '2026-12-18', end: '2026-12-19', allDay: true, attendees: [{ uid: U.niamh }, { uid: U.tomas }, { uid: U.mei }], location: 'Howth' });
  E({ title: 'Christmas break', calendar: team, start: '2026-12-23', end: '2027-01-04', allDay: true });
  E({ title: 'Call with Tokyo', calendar: team, start: '2026-12-11T08:00', end: '2026-12-11T08:45', tz: 'Europe/Dublin', attendees: [{ uid: U.mei }] });
  E({ title: 'Office hours', calendar: lectures, start: '2026-12-01T15:00', end: '2026-12-01T16:30', tz: 'Europe/Dublin', rrule: { freq: 'WEEKLY', byday: ['TU', 'TH'], interval: 1 } }, niamh.token);
  k.call('event.rsvp', { ws, id: standup.id, status: 'accepted' }, niamh.token);
  k.call('event.editOccurrence', { ws, id: standup.id, occurrence: '2026-12-11T09:30', scope: 'this', fields: { start: '2026-12-11T10:00', end: '2026-12-11T10:15' } }, A);

  const C = (target, text, tok) => k.call('comment.add', { ws, target, text }, tok);
  C({ kind: 'task', id: wire.id }, 'The search results page needs one more pass; the filters crowd the top.', niamh.token);
  C({ kind: 'task', id: wire.id }, 'Agreed. I will move the filters into a side panel.', mei.token);
  C({ kind: 'task', id: copy.id }, 'First draft is in the project notes.', A);
  return { ws, users: { ada, niamh, tomas, mei }, U, token: A, ids: { web, school, lap, copy: copy.id, wire: wire.id, standup: standup.id, team, lectures, priv } };
}
