import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, logOut } from './fb.js';
import { h, mount, toast, todayStr, units, docsOf, groupColour, numBadge } from './ui.js';
import { swipeable } from './swipe.js';
import { playVoice } from './voice.js';

export function workerView(user, me) {
  const uid = user.uid;
  let todo = [], done = [];
  const pendingDone = new Set(); // jobs Neil himself just finished (not 'taken back')
  const list = h('div');
  mount(h('div.app.worker',
    h('header', h('h1', `${me.name || user.displayName?.split(' ')[0] || ''}'s jobs`), h('button.link', { onclick: logOut }, 'Sign out')),
    h('p.hint', 'Press Start when you begin a job, and Done when it is finished.'),
    list));

  // Start (or Resume) clears any "not finished" mark; Not finished parks a started job without completing it.
  const start = (job) => updateDoc(doc(db, 'jobs', job.id), { startedAt: serverTimestamp(), pausedAt: null }).catch((e) => toast(e.message));
  const pause = (job) => updateDoc(doc(db, 'jobs', job.id), { pausedAt: serverTimestamp() }).catch((e) => toast(e.message));
  const busy = (e, label) => { e.currentTarget.disabled = true; e.currentTarget.textContent = label; };
  // Done button only appears once a job is started; Start first tells the boss it's in progress.
  const actionBtn = (job) => job.startedAt && !job.pausedAt
    ? h('span.acts',
        h('button.ghost.pause-btn', { onclick: (e) => { busy(e, '…'); pause(job); } }, '⏸ Not finished'),
        h('button.done-btn', { onclick: () => setStatus(job, 'done') }, '✓ Done'))
    : h('button.start-btn', { onclick: (e) => { busy(e, job.pausedAt ? 'Resuming…' : 'Starting…'); start(job); } }, job.pausedAt ? '▶ Resume' : '▶ Start');
  const startedTag = (job) => (job.pausedAt ? h('span.chip.paused', 'Not finished') : job.startedAt && h('span.chip.started', 'Started'));
  const setStatus = (job, status) => (status === 'done' && pendingDone.add(job.id), updateDoc(doc(db, 'jobs', job.id), status === 'done'
    ? { status: 'done', doneAt: serverTimestamp(), doneDay: todayStr() }
    : { status: 'today', doneAt: null, doneDay: null, pausedAt: null }).catch((e) => toast(e.message)));

  const voiceBtn = (job, label = '🔊 Listen to voice note') => job.hasVoice &&
    h('button.voice', { onclick: (e) => playVoice(job.id, e.currentTarget).catch((err) => toast(err.message)) }, label);

  function card(job, isDone, n) {
    const c = h('div.card.big' + (isDone ? '.done' : ''),
      h('div.text', n && numBadge(n), job.text), !isDone && startedTag(job),
      h('div.row', voiceBtn(job),
        isDone ? h('button.ghost', { onclick: () => setStatus(job, 'today') }, '↩ Not done') : actionBtn(job)));
    return isDone ? c : swipeable(c, { right: { label: '✓ Done', run: () => setStatus(job, 'done') } });
  }

  // A group is one card; each job inside is ticked separately. The card goes once all are done.
  function groupCard(u, n) {
    const total = u.jobs.length + done.filter((d) => d.group === u.group).length;
    return h('div.card.big.group-card', { style: `--gc:${groupColour(u.group)}` },
      h('div.group-band', numBadge(n), h('span.gname', `📦 ${u.group}`), h('span.gcount', `${total - u.jobs.length} of ${total} done`)),
      h('div.items', u.jobs.map((j) => h('div.item',
        h('div.item-text', j.text), startedTag(j),
        h('div.row', voiceBtn(j, '🔊 Listen'), actionBtn(j))))));
  }

  function render() {
    // A job ticked done on a previous day drops off automatically (doneDay filter).
    const us = units(todo);
    list.replaceChildren(...[
      us.length ? h('div.list', us.map((u, i) => (u.group ? groupCard(u, i + 1) : card(u.jobs[0], false, i + 1))))
        : h('div.empty', h('div.big-emoji', '🎉'), h('p', 'No jobs right now.')),
      done.length > 0 && h('h2', `Done today (${done.length})`),
      done.length > 0 && h('div.list', done.map((j) => card(j, true)))].filter(Boolean));
  }

  const jobs = collection(db, 'jobs');
  const byTime = (k) => (a, b) => (a[k]?.toMillis?.() ?? 0) - (b[k]?.toMillis?.() ?? 0);
  const snap = docsOf;
  let day = todayStr(), unDone = null;
  const listenDone = () => {
    unDone?.();
    unDone = onSnapshot(query(jobs, where('workerId', '==', uid), where('status', '==', 'done'), where('doneDay', '==', day)),
      (s) => { done = snap(s).sort(byTime('doneAt')).reverse(); render(); }, (e) => toast(e.message));
  };
  const unTodo = onSnapshot(query(jobs, where('workerId', '==', uid), where('status', '==', 'today')),
    (s) => {
      const next = snap(s).sort((a, b) => (a.pos || 0) - (b.pos || 0));
      // Tell Neil when the boss takes a job back, so it doesn't just vanish.
      const ids = new Set(next.map((j) => j.id)), mineDone = new Set(pendingDone);
      todo.filter((j) => !ids.has(j.id) && !mineDone.has(j.id)).forEach((j) => toast(`The boss took back: ${j.text}`));
      pendingDone.clear(); todo = next; render();
    }, (e) => toast(e.message));
  listenDone();
  // Roll over at midnight if the app is left open.
  const tick = setInterval(() => { if (todayStr() !== day) { day = todayStr(); listenDone(); } }, 60_000);
  return () => { unTodo(); unDone?.(); clearInterval(tick); };
}
