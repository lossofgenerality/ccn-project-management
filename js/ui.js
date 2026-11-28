// CCN Project Management · small building blocks for the interface
// © Computational Classnotes · CC BY-NC-SA 4.0

/** h('div.card#x', {onclick, ...attrs}, children…) → an element. Strings become text, never HTML. */
export function h(sel, attrs, ...kids) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  sel = sel.replace(/\.+$/, '').replace(/\.{2,}/g, '.');
  const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(sel);
  if (!m) throw new Error('bad selector ' + sel);
  const el = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) for (const part of m[2].match(/[.#][\w-]+/g)) part[0] === '.' ? el.classList.add(part.slice(1)) : (el.id = part.slice(1));
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

// Line icons, 24 × 24, drawn for this app.
const P = {
  calendar: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  timeline: 'M4 6h9M7 12h10M11 18h9M4 3v18',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 18l-6-6 6-6', right: 'M9 18l6-6-6-6', down: 'M6 9l6 6 6-6',
  x: 'M18 6L6 18M6 6l12 12',
  check: 'M20 6L9 17l-5-5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  upload: 'M12 21V9M7 14l5-5 5 5M5 3h14',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  flag: 'M4 22V4M4 4h13l-2 4 2 4H4',
  diamond: 'M12 2l10 10-10 10L2 12z',
  user: 'M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  comment: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  cloud: 'M17.5 19a4.5 4.5 0 0 0 .5-9 6 6 0 0 0-11.6 1.5A4 4 0 0 0 6.5 19z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
};
export function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true'); svg.classList.add('ic');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', P[name] || P.info);
  svg.appendChild(p);
  return svg;
}

export function avatar(m, size = 24) {
  const initials = (m.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return h('span.avatar', { title: m.name, style: { background: m.color || '#94A3B8', width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.42) + 'px' } }, initials);
}

export function button(label, onclick, { kind = '', icon: ic = null, title = null, type = 'button', disabled = false } = {}) {
  return h(`button.btn${kind ? '.' + kind.trim().split(/\s+/).join('.') : ''}`, { type, onclick, title, disabled, 'aria-label': title || undefined }, ic ? icon(ic) : null, label ? h('span', label) : null);
}

// ── layers: drawer (side panel; full screen on phones), dialog, toast ───────
let layerStack = [];
export function openLayer(content, { kind = 'drawer', onclose = null, label = '' } = {}) {
  const back = h('div.layer-back', { onclick: (e) => { if (e.target === back) close(); } });
  const panel = h(`div.${kind}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, content);
  back.appendChild(panel);
  document.body.appendChild(back);
  requestAnimationFrame(() => back.classList.add('open'));
  const prev = document.activeElement;
  function close() {
    if (!back.isConnected || back.dataset.closing) return;
    back.dataset.closing = '1';
    back.style.pointerEvents = 'none';
    back.classList.remove('open');
    setTimeout(() => back.remove(), 160);
    layerStack = layerStack.filter((l) => l !== close);
    if (onclose) onclose();
    if (prev && prev.focus) prev.focus();
  }
  layerStack.push(close);
  setTimeout(() => { const f = panel.querySelector('[autofocus], input, textarea, select, button'); if (f) f.focus(); }, 30);
  return close;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && layerStack.length) { e.preventDefault(); layerStack.at(-1)(); } });
export const closeAllLayers = () => [...layerStack].reverse().forEach((c) => c());

export function confirmDialog(title, text, { ok = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); close(); } };
    const close = openLayer(h('div.dialog-body',
      h('h2', title), text ? h('p.muted', text) : null,
      h('div.row.end',
        button('Cancel', () => finish(false)),
        button(ok, () => finish(true), { kind: danger ? 'danger' : 'primary' }))), { kind: 'dialog', onclose: () => finish(false), label: title });
  });
}

export function choiceDialog(title, text, choices) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); close(); } };
    const close = openLayer(h('div.dialog-body', h('h2', title), text ? h('p.muted', text) : null,
      h('div.stack', choices.map(([v, label]) => button(label, () => finish(v), { kind: 'wide' })), button('Cancel', () => finish(null), { kind: 'ghost wide' }))),
    { kind: 'dialog', onclose: () => finish(null), label: title });
  });
}

let toastBox = null;
export function showToast(msg, kind = 'info') {
  if (!toastBox) { toastBox = h('div.toasts', { role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastBox); }
  const t = h(`div.toast.${kind}`, msg);
  toastBox.appendChild(t);
  setTimeout(() => t.classList.add('gone'), 3600);
  setTimeout(() => t.remove(), 4000);
}

/** A small menu below an element. items: [label, onclick, {icon, danger}] or '-' */
export function popMenu(anchor, items) {
  const r = anchor.getBoundingClientRect();
  const menu = h('div.menu', { role: 'menu' }, items.map((it) => it === '-' ? h('hr') :
    h('button.menu-item', { role: 'menuitem', class: it[2] && it[2].danger ? 'danger' : '', onclick: () => { close(); it[1](); } }, it[2] && it[2].icon ? icon(it[2].icon, 16) : null, it[0])));
  const back = h('div.menu-back', { onclick: () => close() });
  document.body.append(back, menu);
  const top = Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 8);
  const left = Math.min(Math.max(8, r.left), window.innerWidth - menu.offsetWidth - 8);
  Object.assign(menu.style, { top: top + 'px', left: left + 'px' });
  function close() { menu.remove(); back.remove(); }
  menu.querySelector('button')?.focus();
  return close;
}

export const field = (label, control, hint) => h('label.field', h('span.field-label', label), control, hint ? h('span.hint', hint) : null);

export function download(filename, text, type = 'text/calendar') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const PALETTE = ['#FA8F2B', '#E11D48', '#DB2777', '#9333EA', '#4F46E5', '#2F6FED', '#0EA5E9', '#0D9488', '#16A34A', '#65A30D', '#CA8A04', '#64748B'];
export function colourPicker(value, onchange) {
  const wrap = h('div.swatches', { role: 'radiogroup', 'aria-label': 'Colour' });
  for (const c of PALETTE) {
    wrap.appendChild(h('button.swatch', {
      type: 'button', role: 'radio', 'aria-checked': String(c === (value || '').toUpperCase()), title: c, style: { background: c },
      onclick: () => { wrap.querySelectorAll('.swatch').forEach((s) => s.setAttribute('aria-checked', 'false')); wrap.querySelector(`[title="${c}"]`).setAttribute('aria-checked', 'true'); onchange(c); },
    }));
  }
  return wrap;
}

/** Navigate within the app. */
export const go = (path) => { location.hash = '#/' + path; };
