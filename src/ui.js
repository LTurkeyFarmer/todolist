// Tiny DOM helper: h('div.card', {onclick}, 'text', child)
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export function mount(el) { const root = $('#app'); root.replaceChildren(el); }
export function toast(msg) {
  const t = h('div.toast', msg); document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmtTime = (ts) => (ts?.toDate ? ts.toDate() : new Date()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export function fmtDate(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' +
    d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

// Sorted jobs -> display units: consecutive-or-not jobs sharing a group become one unit, placed at its first job.
export function units(jobs) {
  const out = [], byGroup = new Map();
  for (const j of jobs) {
    if (!j.group) { out.push({ group: null, jobs: [j] }); continue; }
    if (!byGroup.has(j.group)) { const u = { group: j.group, jobs: [] }; byGroup.set(j.group, u); out.push(u); }
    byGroup.get(j.group).jobs.push(j);
  }
  return out;
}


// Each group gets its own colour so grouped jobs stand out on every screen.
const GROUP_COLOURS = ['#c98b2b', '#2f7a8c', '#8c4a9e', '#b4503a', '#3f7a45', '#4a5fb0', '#9c7a1e', '#a0436b'];
export function groupColour(name) {
  let n = 0; for (const c of name || '') n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return GROUP_COLOURS[n % GROUP_COLOURS.length];
}
export const numBadge = (n) => h('span.num', String(n));
// Recently used group names (this device), newest first, for one-tap picking.
export function recentGroups(extra = []) {
  const saved = JSON.parse(localStorage.getItem('groups') || '[]');
  return [...new Set([...saved, ...extra].filter(Boolean))].slice(0, 15);
}
export function rememberGroup(g) {
  if (!g) return;
  const saved = JSON.parse(localStorage.getItem('groups') || '[]').filter((x) => x !== g);
  localStorage.setItem('groups', JSON.stringify([g, ...saved].slice(0, 15)));
}
// Snapshot docs -> plain objects; pending server timestamps read as "now" so the screen updates instantly.
export const docsOf = (s) => s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
