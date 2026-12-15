import {
  collection, query, where, onSnapshot, doc, addDoc, updateDoc, deleteDoc, getDocs,
  orderBy, limit, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { db, logOut } from './fb.js';
import { h, mount, toast, todayStr, fmtDate, fmtTime, units, docsOf, groupColour, numBadge, recentGroups, rememberGroup } from './ui.js';
import { swipeable } from './swipe.js';
import { recorder, saveVoice, deleteVoice, playVoice } from './voice.js';
import { VOICE_KEEP_DAYS } from './config.js';

const NO_GROUP = 'Other jobs';

export function ownerView(user) {
  const S = { settings: null, history: [], jobs: [], doneToday: [], workers: [], requests: [], tab: 'list', worker: localStorage.getItem('worker') || null };
  const jobsCol = collection(db, 'jobs');
  const err = (e) => toast(e.message);
  const worker = () => S.workers.find((w) => w.id === S.worker) || S.workers[0] || null;
  const wname = (id) => S.workers.find((w) => w.id === id)?.name || 'someone';

  // ---------- actions ----------
  // Job flow: backlog (owner's Task List) -> planned (provisional, owner-only, ordered) -> today (sent; worker sees) -> done.
  const nextPos = (wid) => Math.max(0, ...S.jobs.filter((j) => j.workerId === wid && ['planned', 'today'].includes(j.status)).map((j) => j.pos || 0)) + 1;
  async function toPlanned(jobs) {
    const w = worker();
    if (!w) { toast('Add a worker first (People tab)'); S.tab = 'people'; return render(); }
    let pos = nextPos(w.id);
    const b = writeBatch(db);
    jobs.forEach((j) => b.update(doc(db, 'jobs', j.id), { status: 'planned', workerId: w.id, pos: pos++, todayAt: null }));
    await b.commit().catch(err);
    if (jobs.length > 1) toast(`${jobs.length} jobs added to ${w.name}'s provisional list`);
  }
  const toList = (jobs) => {
    const started = jobs.filter((j) => j.status === 'today' && j.startedAt && !j.pausedAt);
    if (started.length && !confirm(`${worker()?.name || 'They'} has already started:\n\n${started.map((j) => `• ${j.text} (since ${fmtTime(j.startedAt)})`).join('\n')}\n\nTake it back anyway?`)) return;
    const b = writeBatch(db);
    jobs.forEach((j) => b.update(doc(db, 'jobs', j.id), { status: 'backlog', workerId: null, todayAt: null, pos: null, startedAt: null, pausedAt: null }));
    return b.commit().catch(err);
  };
  async function sendPlanned(planned, w) {
    if (!planned.length) return;
    const b = writeBatch(db);
    planned.forEach((j) => b.update(doc(db, 'jobs', j.id), { status: 'today', todayAt: serverTimestamp() }));
    await b.commit().catch(err);
    toast(`Sent ${planned.length} job${planned.length > 1 ? 's' : ''} to ${w.name}`);
  }
  // Move a unit (a single job, or a whole group) up/down within the provisional list.
  async function move(units, i, dir) {
    const j = i + dir; if (j < 0 || j >= units.length) return;
    [units[i], units[j]] = [units[j], units[i]];
    const base = Math.min(...units.flatMap((u) => u.jobs.map((x) => x.pos || 0)));
    let pos = base;
    const b = writeBatch(db);
    units.forEach((u) => u.jobs.forEach((x) => b.update(doc(db, 'jobs', x.id), { pos: pos++ })));
    await b.commit().catch(err);
  }

  // ---------- add-job form (built once so typing isn't lost on live updates) ----------
  const text = h('textarea', { placeholder: 'What needs doing?', rows: 2 });
  const group = h('input', { placeholder: 'Group (optional) e.g. Top field' });
  const groupChips = h('div.chips');
  const voice = voiceButton();
  const addForm = h('form.add', {
    onsubmit: async (e) => {
      e.preventDefault();
      const t = text.value.trim(); if (!t) return text.focus();
      const rec = voice.take(), g = group.value.trim() || null;
      rememberGroup(g);
      text.value = ''; text.focus(); // clear straight away so typing the next job isn't wiped by a slow upload
      const ref = await addDoc(jobsCol, {
        text: t, group: g, status: 'backlog', workerId: null, pos: null,
        hasVoice: !!rec, createdAt: serverTimestamp(), todayAt: null, doneAt: null, doneDay: null,
      });
      if (rec) await saveVoice(ref.id, rec).catch(async (e2) => { await updateDoc(ref, { hasVoice: false }); toast(e2.message); });
    },
  }, text, h('div.row', group), groupChips, h('div.row', voice.el, h('button.primary', { type: 'submit' }, 'Add job')));

  // ---------- shell ----------
  const tabs = h('nav.tabs');
  const workerPick = h('select', { onchange: (e) => { S.worker = e.target.value; localStorage.setItem('worker', S.worker); render(); } });
  const body = h('div.body');
  mount(h('div.app.owner',
    h('header', h('h1', 'Farm Jobs'), workerPick, h('button.link', { onclick: logOut }, 'Sign out')),
    tabs, body));

  function render() {
    const w = worker();
    workerPick.replaceChildren(...S.workers.map((x) => h('option', { value: x.id, selected: w && x.id === w.id }, x.name)));
    workerPick.hidden = S.workers.length < 2;
    const backlog = S.jobs.filter((j) => j.status === 'backlog');
    const mine = (st) => S.jobs.filter((j) => j.status === st && w && j.workerId === w.id).sort((a, b) => (a.pos || 0) - (b.pos || 0));
    const planned = mine('planned'), today = mine('today');
    const doneToday = S.doneToday.filter((j) => w && j.workerId === w.id);
    fillChips(groupChips, group);
    const tab = (id, label) => h('button' + (S.tab === id ? '.on' : ''), { onclick: () => { S.tab = id; render(); } }, label);
    tabs.replaceChildren(
      tab('list', `All jobs (${backlog.length})`),
      tab('today', `${w ? w.name + "'s" : 'Worker'} day` + (planned.length ? ` • ${planned.length} to send` : '')),
      tab('done', 'Done'),
      tab('people', 'People' + (S.requests.length ? ` • ${S.requests.length}` : '')));

    if (S.tab === 'list') body.replaceChildren(addForm, backlogList(backlog, w));
    if (S.tab === 'today') body.replaceChildren(dayView(planned, today, doneToday, w));
    if (S.tab === 'done') body.replaceChildren(historyView());
    if (S.tab === 'people') body.replaceChildren(peopleView());
  }

  function jobCard(job, extra, n) {
    const c = h('div.card', { onclick: () => editJob(job) },
      h('div.text', n && numBadge(n), job.text),
      h('div.row.meta',
        job.hasVoice && h('button.voice.sm', { onclick: (e) => { e.stopPropagation(); playVoice(job.id, e.currentTarget).catch(err); } }, '🔊 Listen'),
        extra));
    return c;
  }

  function backlogList(backlog, w) {
    if (!backlog.length) return h('div.empty', h('p', 'No jobs on the list. Add one above.'));
    const groups = new Map();
    backlog.sort(byTime('createdAt')).forEach((j) => { const g = j.group || NO_GROUP; groups.set(g, [...(groups.get(g) || []), j]); });
    const keys = [...groups.keys()].sort((a, b) => (a === NO_GROUP) - (b === NO_GROUP) || a.localeCompare(b));
    const who = w ? w.name : 'today';
    const send = (j) => h('button.ghost.sm', { onclick: (e) => { e.stopPropagation(); toPlanned([j]); } }, `→ ${who}`);
    const swipeTo = (el, jobs) => swipeable(el, { right: { label: `→ ${who}'s provisional list`, run: () => toPlanned(jobs) } });
    return h('div',
      h('p.hint', `Swipe a job → to put it on ${who}'s provisional list (only you see that). Tap a job to change it.`),
      h('div.list', keys.map((g) => {
        const jobs = groups.get(g);
        if (g === NO_GROUP) return jobs.map((j) => swipeTo(jobCard(j, send(j)), [j]));
        // A group is one card; each job inside can still be moved on its own and keeps its group name.
        return h('div.card.group-card', { style: `--gc:${groupColour(g)}` },
          h('div.group-band', h('span.gname', `📦 ${g}`), h('span.gcount', `${jobs.length} job${jobs.length > 1 ? 's' : ''}`),
            h('button.band-btn', { onclick: () => toPlanned(jobs) }, jobs.length > 1 ? `Add all ${jobs.length} →` : `→ ${who}`)),
          h('div.gitems', jobs.map((j) => swipeTo(groupItem(j, send(j)), [j]))),
          plusBtn(g, 'backlog'));
      })));
  }

  // "+" on a group card: add a new job straight into that group, wherever the card is
  // (All jobs -> list; provisional -> provisional; sent -> straight onto the worker's phone).
  function plusBtn(group, status) {
    return h('button.plus', { 'aria-label': `Add a job to ${group}`, title: `Add a job to ${group}`,
      onclick: (e) => { e.stopPropagation(); addToGroup(group, status); } }, '+');
  }
  function addToGroup(group, status) {
    const w = worker();
    const t = h('textarea', { rows: 2, placeholder: 'What needs doing?' });
    const v = voiceButton();
    const where = status === 'today' ? `straight onto ${w?.name || 'the worker'}'s phone` : status === 'planned' ? 'onto the provisional list' : 'onto your list';
    const dlg = h('dialog.edit', { style: `--gc:${groupColour(group)}` },
      h('h2.dlg-title', `+ Add to 📦 ${group}`), h('p.small', `Goes ${where}.`), t, h('div.row', v.el),
      h('div.row',
        h('button.primary', { onclick: async () => {
          const text = t.value.trim(); if (!text) return t.focus();
          const rec = v.take();
          const assigned = status !== 'backlog' && w;
          const ref = await addDoc(jobsCol, {
            text, group, status: assigned ? status : 'backlog', workerId: assigned ? w.id : null,
            pos: assigned ? nextPos(w.id) : null, hasVoice: !!rec, createdAt: serverTimestamp(),
            todayAt: assigned && status === 'today' ? serverTimestamp() : null, doneAt: null, doneDay: null,
          }).catch(err);
          dlg.close();
          if (ref && rec) await saveVoice(ref.id, rec).catch(async (e2) => { await updateDoc(ref, { hasVoice: false }); toast(e2.message); });
        } }, 'Add job'),
        h('button.ghost', { onclick: () => dlg.close() }, 'Cancel')));
    dlg.addEventListener('close', () => { v.cancel(); dlg.remove(); });
    document.body.append(dlg); dlg.showModal(); t.focus();
  }

  // One job row inside a group card (owner screens). Tap to edit.
  function groupItem(j, ...actions) {
    return h('div.gitem', { onclick: () => editJob(j) },
      h('div.gtext', j.text, stateChip(j)),
      h('div.row.meta',
        j.hasVoice && h('button.voice.sm', { onclick: (e) => { e.stopPropagation(); playVoice(j.id, e.currentTarget).catch(err); } }, '🔊 Listen'),
        actions));
  }

  function dayView(planned, today, doneToday, w) {
    if (!w) return h('div.empty', h('p', 'No workers yet. Go to the People tab.'));
    const pUnits = units(planned), tUnits = units(today);
    const unitCard = (u, i, list) => {
      const back = h('button.ghost.sm', { onclick: (e) => { e.stopPropagation(); toList(u.jobs); } }, u.jobs.length > 1 ? '← All back to list' : '← Back to list');
      const arrows = list.length > 1 && h('span.order',
        h('button.ghost.sm.arrow', { disabled: i === 0, 'aria-label': 'Move up', onclick: (e) => { e.stopPropagation(); move(list, i, -1); } }, '↑'),
        h('button.ghost.sm.arrow', { disabled: i === list.length - 1, 'aria-label': 'Move down', onclick: (e) => { e.stopPropagation(); move(list, i, 1); } }, '↓'));
      const c = u.group
        ? h('div.card.group-card', { style: `--gc:${groupColour(u.group)}` },
            h('div.group-band', numBadge(i + 1), h('span.gname', `📦 ${u.group}`), h('span.gcount', `${u.jobs.length} job${u.jobs.length > 1 ? 's' : ''}`)),
            h('div.gitems', u.jobs.map((j) => groupItem(j, u.jobs.length > 1 && h('button.ghost.sm', { onclick: (e) => { e.stopPropagation(); toList([j]); } }, '← this one')))),
            h('div.row.meta', arrows, back, plusBtn(u.group, u.jobs[0].status)))
        : jobCard(u.jobs[0], [stateChip(u.jobs[0]), arrows, back], i + 1);
      return swipeable(c, { left: { label: '← Back to list', run: () => toList(u.jobs) } });
    };
    return h('div',
      h('h2', `Provisional list (${planned.length})`),
      h('p.hint', `Only you can see this. Use ↑ ↓ to set the order — ${w.name} works from number 1 down. Then press Send.`),
      planned.length ? h('div.list', pUnits.map((u, i) => unitCard(u, i, pUnits)))
        : h('div.empty', h('p', 'Empty. Swipe jobs → from All jobs to add them here.')),
      planned.length > 0 && h('button.big.send', { onclick: () => sendPlanned(planned, w) }, `Send ${planned.length} job${planned.length > 1 ? 's' : ''} to ${w.name} →`),
      h('h2', `Sent — ${w.name} still to do (${today.length})`),
      today.length > 1 && h('p.hint', `You can still change the order here — ${w.name}'s phone updates straight away.`),
      today.length ? h('div.list', tUnits.map((u, i) => unitCard(u, i, tUnits)))
        : h('div.empty', h('p', 'Nothing waiting.')),
      h('h2', `Done today (${doneToday.length})`),
      h('div.list', doneToday.sort(byTime('doneAt')).reverse().map((j) => h('div.card.done', h('div.text', j.text), h('div.small', [j.group && `${j.group} · `, `Done ${fmtDate(j.doneAt)}`])))));
  }

  function historyView() {
    const rows = S.history;
    return h('div', h('p.hint', 'The last 150 finished jobs. Updates by itself.'),
      rows.length ? h('div.list', rows.map((j) => h('div.card.done', h('div.text', j.text), h('div.small', [j.group && `${j.group} · `, `${wname(j.workerId)} · ${fmtDate(j.doneAt)}`]))))
        : h('div.empty', h('p', 'Nothing finished yet.')));
  }

  function peopleView() {
    const link = location.origin + location.pathname;
    return h('div',
      h('h2', 'Asking to join'),
      S.requests.length ? h('div.list', S.requests.map((r) => h('div.card', h('div.text', r.name),
        h('div.row',
          h('button.primary', { onclick: async () => {
            const name = prompt('Name to show on their jobs:', r.name.split(' ')[0]); if (name === null) return;
            const b = writeBatch(db);
            b.set(doc(db, 'workers', r.id), { name: name.trim() || r.name, addedAt: serverTimestamp() });
            b.delete(doc(db, 'requests', r.id));
            await b.commit().catch(err);
          } }, 'Let in'),
          h('button.ghost', { onclick: () => deleteDoc(doc(db, 'requests', r.id)).catch(err) }, 'Ignore')))))
        : h('p.small', 'Nobody waiting.'),
      h('h2', 'Workers'),
      S.workers.length ? h('div.list', S.workers.map((w) => h('div.card', h('div.text', w.name),
        h('div.row', h('button.ghost', { onclick: async () => {
          if (!confirm(`Remove ${w.name}? They will lose access straight away. Their jobs go back to your list.`)) return;
          const b = writeBatch(db);
          S.jobs.filter((j) => j.workerId === w.id && ['planned', 'today'].includes(j.status)).forEach((j) => b.update(doc(db, 'jobs', j.id), { status: 'backlog', workerId: null, todayAt: null, pos: null }));
          b.delete(doc(db, 'workers', w.id));
          await b.commit().catch(err);
        } }, 'Remove')))))
        : h('p.small', 'No workers yet.'),
      S.settings && S.settings.testMode !== false && testModeBox(),
      h('h2', 'Add a worker'),
      h('ol.steps',
        h('li', 'Send them this link (e.g. on WhatsApp):', h('div.row', h('code', link),
          h('button.ghost.sm', { onclick: () => navigator.clipboard.writeText(link).then(() => toast('Link copied')) }, 'Copy'))),
        h('li', 'They open it and press "Sign in with Google".'),
        h('li', 'They appear above under "Asking to join". Press "Let in".'),
        h('li', 'On their phone: Share → "Add to Home Screen" so it works like an app.')));
  }

  const stateChip = (j) => (j.pausedAt ? h('span.chip.paused', `Not finished · ${fmtDate(j.pausedAt)}`)
    : j.startedAt && h('span.chip.started', `Started ${fmtTime(j.startedAt)}`));

  // Tap-to-pick chips of recent groups (this device's history + groups on current jobs).
  function fillChips(box, input) {
    const names = recentGroups(S.jobs.map((j) => j.group));
    box.replaceChildren(...names.map((n) => h('button.gchip' + (input.value.trim() === n ? '.on' : ''), {
      type: 'button', style: `--gc:${groupColour(n)}`,
      onclick: () => { input.value = input.value.trim() === n ? '' : n; fillChips(box, input); },
    }, n)));
    input.oninput = () => fillChips(box, input);
  }

  // ---------- test mode (one-way switch) ----------
  function testModeBox() {
    const giveUp = h('input', { type: 'checkbox' });
    return h('section.test-box',
      h('h2', '🧪 Test mode is ON'),
      h('p', 'When you have finished trying the app out, press the button. It permanently deletes all jobs, voice notes, workers and join requests, and this switch disappears for good.'),
      h('label.check', giveUp, ' Also give up the boss role (if you tested with an account that should not stay boss). The next person to sign in and press "I\'m the boss" takes over.'),
      h('button.danger', { onclick: () => finishTesting(giveUp.checked) }, 'Finish testing — delete test data'));
  }
  async function finishTesting(giveUp) {
    const typed = prompt('This deletes ALL jobs, voice notes, workers and join requests and cannot be undone.\n\nType DELETE to confirm.');
    if ((typed || '').trim().toUpperCase() !== 'DELETE') return toast('Cancelled — nothing deleted');
    try {
      for (const name of ['voice', 'jobs', 'workers', 'requests']) {
        const docs = (await getDocs(collection(db, name))).docs;
        for (let i = 0; i < docs.length; i += 400) {
          const b = writeBatch(db); docs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit();
        }
      }
      localStorage.removeItem('worker');
      if (giveUp) { await deleteDoc(doc(db, 'settings/app')); toast('Done. The boss role is free to claim.'); setTimeout(() => location.reload(), 1500); }
      else { await updateDoc(doc(db, 'settings/app'), { testMode: false }); toast('Test data deleted. The app is now live.'); }
    } catch (e) { err(e); }
  }

  // ---------- edit dialog ----------
  function editJob(job) {
    const t = h('textarea', { rows: 3, value: job.text });
    const g = h('input', { value: job.group || '', placeholder: 'Group (optional)' });
    const gChips = h('div.chips'); fillChips(gChips, g);
    const v = voiceButton(job.hasVoice ? 'Re-record voice note' : null);
    const dlg = h('dialog.edit',
      h('h2', 'Change job'), t, g, gChips,
      h('div.row', v.el,
        job.hasVoice && h('button.voice.sm', { type: 'button', onclick: (e) => playVoice(job.id, e.currentTarget).catch(err) }, '🔊 Listen'),
        job.hasVoice && h('button.ghost.sm', { type: 'button', onclick: async () => {
          await deleteVoice(job.id).catch(err); await updateDoc(doc(db, 'jobs', job.id), { hasVoice: false }); dlg.close();
        } }, 'Delete voice')),
      h('div.row',
        h('button.primary', { onclick: async () => {
          const rec = v.take();
          rememberGroup(g.value.trim());
          await updateDoc(doc(db, 'jobs', job.id), { text: t.value.trim() || job.text, group: g.value.trim() || null });
          if (rec) { await saveVoice(job.id, rec).then(() => updateDoc(doc(db, 'jobs', job.id), { hasVoice: true })).catch(err); }
          dlg.close();
        } }, 'Save'),
        h('button.ghost', { onclick: () => dlg.close() }, 'Cancel'),
        h('button.danger', { onclick: async () => {
          if (!confirm('Delete this job for good?')) return;
          if (job.hasVoice) await deleteVoice(job.id).catch(() => {});
          await deleteDoc(doc(db, 'jobs', job.id)).catch(err); dlg.close();
        } }, 'Delete')));
    dlg.addEventListener('close', () => { v.cancel(); dlg.remove(); });
    document.body.append(dlg); dlg.showModal();
  }

  // ---------- live data ----------
  const snap = docsOf;
  let day = todayStr(), unDone = null;
  const listenDone = () => {
    unDone?.();
    unDone = onSnapshot(query(jobsCol, where('doneDay', '==', day)), (s) => { S.doneToday = snap(s); render(); }, err);
  };
  const unsubs = [
    onSnapshot(query(jobsCol, where('status', 'in', ['backlog', 'planned', 'today'])), (s) => { S.jobs = snap(s); render(); }, err),
    onSnapshot(collection(db, 'workers'), (s) => { S.workers = snap(s).sort((a, b) => a.name.localeCompare(b.name)); render(); }, err),
    onSnapshot(collection(db, 'requests'), (s) => { S.requests = snap(s); render(); }, err),
    onSnapshot(doc(db, 'settings/app'), (s) => { S.settings = s.data() || null; render(); }, () => {}),
    onSnapshot(query(jobsCol, orderBy('doneAt', 'desc'), limit(150)), (s) => { S.history = snap(s).filter((j) => j.status === 'done'); if (S.tab === 'done') render(); }, err),
  ];
  listenDone();
  const tick = setInterval(() => { if (todayStr() !== day) { day = todayStr(); listenDone(); } }, 60_000);
  cleanOldVoice();
  render();
  return () => { unsubs.forEach((u) => u()); unDone?.(); clearInterval(tick); };
}

const byTime = (k) => (a, b) => (a[k]?.toMillis?.() ?? Infinity) - (b[k]?.toMillis?.() ?? Infinity);

// Free plan has no server functions, so the owner's app tidies up: voice notes on jobs done more than
// VOICE_KEEP_DAYS ago are deleted to stay inside the free 1 GiB. The job text stays in the history.
async function cleanOldVoice() {
  try {
    const cutoff = Date.now() - VOICE_KEEP_DAYS * 86400_000;
    const s = await getDocs(query(collection(db, 'jobs'), where('hasVoice', '==', true)));
    for (const d of s.docs) {
      const j = d.data();
      if (j.status === 'done' && j.doneAt && j.doneAt.toMillis() < cutoff) {
        await deleteVoice(d.id); await updateDoc(d.ref, { hasVoice: false });
      }
    }
  } catch (e) { console.warn('voice cleanup', e); }
}

// Record button. take() returns the finished recording (or null) and clears it.
function voiceButton(label) {
  let rec = null, ctl = null, result = null;
  const btn = h('button.ghost', { type: 'button' }, label || '🎤 Add voice note');
  const reset = () => { btn.textContent = result ? `🎤 Voice note ready (${result.seconds}s) — tap to redo` : (label || '🎤 Add voice note'); btn.classList.remove('rec'); };
  btn.onclick = async () => {
    if (ctl) { ctl.stop(); return; }
    try {
      ctl = recorder((s) => { btn.textContent = `⏹ Stop recording (${s}s)`; });
      btn.classList.add('rec'); btn.textContent = '⏹ Stop recording (0s)';
      rec = ctl.start();
      result = await rec; ctl = null; reset();
    } catch (e) { ctl = null; reset(); toast(e.name === 'NotAllowedError' ? 'Allow the microphone to record voice notes' : e.message); }
  };
  return {
    el: btn,
    take() { const r = result; result = null; reset(); return r; },
    cancel() { if (ctl) ctl.stop(); result = null; },
  };
}
