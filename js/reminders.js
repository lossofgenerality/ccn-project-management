// CCN Project Management · reminders
// © Computational Classnotes · CC BY-NC-SA 4.0
// Every minute, the occurrences of the next day are looked at; a reminder whose time has come is shown once,
// as a system notification when permitted (through the service worker when installed), otherwise in the page.

import * as S from './store.js';
import { occurrences } from './recur.js';
import { showToast } from './ui.js';

const shown = new Set(JSON.parse(localStorage.getItem('ccnpm.reminded') || '[]'));
const save = () => localStorage.setItem('ccnpm.reminded', JSON.stringify([...shown].slice(-500)));

export function notificationState() {
  if (!('Notification' in window)) return 'This browser cannot show notifications; reminders appear in the page.';
  return { granted: 'Notifications are allowed.', denied: 'Notifications are blocked in this browser\'s settings; reminders appear in the page.', default: 'Notifications have not been allowed yet.' }[Notification.permission];
}
export async function askNotifications() {
  if (!('Notification' in window)) return 'This browser cannot show notifications.';
  const p = await Notification.requestPermission();
  return p === 'granted' ? 'Notifications allowed' : 'Notifications not allowed';
}

async function notify(title, body, tag) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      if (reg) { await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); return; }
      new Notification(title, { body, tag, icon: 'icons/icon-192.png' }); return;
    } catch { /* fall through to the page */ }
  }
  showToast(`${title} · ${body}`, 'warn');
}

function tick() {
  const w = S.ws(), u = S.me();
  if (!w || !u) return;
  const now = Date.now();
  for (const e of Object.values(w.events)) {
    if (!e.reminders || !e.reminders.length) continue;
    const att = (e.attendees || []).find((a) => a.uid === u.id);
    if (e.by !== u.id && !att) continue;
    if (att && att.status === 'declined') continue;
    for (const o of occurrences(e, now - 60000, now + 8 * 86400000)) {
      for (const m of e.reminders) {
        const at = o.startMs - m * 60000;
        const key = `${e.id}|${o.key}|${m}`;
        if (at <= now && at > now - 15 * 60000 && !shown.has(key)) {
          shown.add(key); save();
          const t = new Date(o.startMs).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: S.tz() });
          notify(e.title, m === 0 ? `Starting now (${t})` : `Starts at ${t}${e.location ? ' · ' + e.location : ''}`, key);
        }
      }
    }
  }
}

export function startReminders() {
  setInterval(tick, 30000);
  setTimeout(tick, 4000);
}
