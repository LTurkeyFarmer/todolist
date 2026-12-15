import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, disableNetwork, enableNetwork } from 'firebase/firestore';
import { db, configured, signIn, logOut, onUser, emulator, useGoogleButton, renderGoogleButton } from './fb.js';
import { h, mount, toast } from './ui.js';
import { ownerView } from './owner.js';
import { workerView } from './worker.js';

let cleanup = [];
const reset = () => { cleanup.forEach((f) => f()); cleanup = []; document.body.classList.remove('test-mode'); };
window.addEventListener('error', (e) => toast(e.message));
// Phones pause pages in the background and the live connection can go stale. When the app comes back
// into view after a while, force a fresh connection so lists catch up straight away.
let hiddenAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 15_000) { try { await disableNetwork(db); await enableNetwork(db); } catch {} }
});
window.addEventListener('online', () => enableNetwork(db).catch(() => {}));

// Self-update: if a newer version has been deployed, reload onto it (the ?v= query makes the browser fetch a
// fresh index.html instead of its 10-minute cached copy). Checked on open, on return to the app and every 5 min.
const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
async function checkForUpdate() {
  if (BUILD === 'dev' || emulator) return;
  try {
    const { v } = await (await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })).json();
    if (!v || v === BUILD) return;
    if (sessionStorage.getItem('reloadedFor') === v) return; // never loop
    sessionStorage.setItem('reloadedFor', v);
    location.replace(location.pathname + '?v=' + v);
  } catch {}
}
checkForUpdate();
setInterval(checkForUpdate, 5 * 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
window.addEventListener('unhandledrejection', (e) => toast(e.reason?.message || 'Something went wrong'));

function screen(title, ...body) {
  return h('main.center', h('img.logo-img', { src: 'logo.jpg', alt: 'Lydiard Turkeys' }), h('h1', title), ...body);
}

if (!configured) {
  mount(screen('Farm Jobs is nearly ready', h('p', 'The Firebase web settings have not been added yet (src/config.js).')));
} else {
  onUser(async (user) => {
    reset();
    if (!user) {
      mount(screen('Farm Jobs',
        h('p', 'Sign in with your Google account to see your jobs.'),
        useGoogleButton ? googleBtn()
          : h('button.big', { onclick: () => signIn().catch((e) => toast(e.code === 'auth/popup-blocked' ? 'Please allow pop-ups and try again' : e.message)) }, 'Sign in with Google'),
        emulator && h('p.small', 'TEST MODE (emulator)')));
      return;
    }
    mount(screen('Loading…'));
    const settings = await getDoc(doc(db, 'settings/app'));
    if (!settings.exists()) return claimScreen(user);
    // TEST MODE banner on every screen while the boss is still trying it out. Live, so it vanishes when switched off.
    cleanup.push(onSnapshot(doc(db, 'settings/app'), (s2) => {
      document.body.classList.toggle('test-mode', s2.exists() && s2.data().testMode !== false);
      if (!s2.exists()) location.reload(); // boss role given up -> back to the claim screen
    }, () => {}));
    if (settings.data().ownerUid === user.uid) { cleanup.push(ownerView(user)); return; }
    // Not the owner: worker, or waiting to be let in. Live, so approval/removal applies instantly.
    let shown = null;
    cleanup.push(onSnapshot(doc(db, 'workers', user.uid), async (w) => {
      if (w.exists()) {
        if (shown !== 'worker') { shown = 'worker'; cleanup.push(workerView(user, w.data())); }
      } else {
        if (shown === 'worker') { location.reload(); return; }
        shown = 'wait';
        await setDoc(doc(db, 'requests', user.uid), { name: (user.displayName || 'New person').slice(0, 100), at: serverTimestamp() });
        mount(screen(`Hi ${user.displayName?.split(' ')[0] || 'there'}`,
          h('p', 'You need to be let in by the boss.'),
          h('p', 'Tell them you have signed in. This page will change by itself once they say yes.'),
          h('button.link', { onclick: logOut }, 'Sign out')));
      }
    }, (e) => toast(e.message)));
  });
}

function googleBtn() {
  const el = h('div.gbtn', h('p.small', 'Loading Google sign-in…'));
  renderGoogleButton(el, (e) => toast(e.message)).then(() => el.querySelector('p.small')?.remove()).catch((e) => { el.replaceChildren(h('p.warn', e.message)); });
  return h('div', el, h('p.small', 'Opened from WhatsApp? If sign-in fails, tap ⋯ / Share and choose "Open in Safari" or "Open in Chrome".'));
}

function claimScreen(user) {
  mount(screen('Set up Farm Jobs',
    h('p', 'Nobody runs this app yet. If you are the boss, press the button. You will be the only person who can add jobs and let workers in.'),
    h('p.small', 'It starts in TEST MODE: try everything out, then press "Finish testing" (People tab) to wipe the test data.'),
    h('p.warn', 'Workers: do NOT press this. Ask the boss to set it up first.'),
    h('button.big', {
      onclick: async () => {
        if (!confirm(`Make ${user.displayName || 'this account'} the boss of Farm Jobs? This cannot be undone from the app.`)) return;
        await setDoc(doc(db, 'settings/app'), { ownerUid: user.uid, claimedAt: serverTimestamp(), testMode: true });
        location.reload();
      },
    }, "I'm the boss — set it up"),
    h('button.link', { onclick: logOut }, 'Sign out')));
}
