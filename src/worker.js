import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, logOut } from './fb.js';
import { h, mount, toast, todayStr } from './ui.js';
import { swipeable } from './swipe.js';
import { playVoice } from './voice.js';

export function workerView(user, me) {
  const uid = user.uid;
  let todo = [], done = [];
  const list = h('div');
  mount(h('div.app.worker',
    h('header', h('h1', `${me.name || user.displayName?.split(' ')[0] || ''}'s jobs`), h('button.link', { onclick: logOut }, 'Sign out')),
    h('p.hint', 'When a job is finished, swipe it → or press Done.'),
    list));

  const setStatus = (job, status) => updateDoc(doc(db, 'jobs', job.id), status === 'done'
    ? { status: 'done', doneAt: serverTimestamp(), doneDay: todayStr() }
    : { status: 'today', doneAt: null, doneDay: null }).catch((e) => toast(e.message));

  function card(job, isDone) {
    const c = h('div.card.big' + (isDone ? '.done' : ''),
      h('div.text', job.text),
      job.group && h('div.chip', job.group),
      h('div.row',
        job.hasVoice && h('button.voice', { onclick: (e) => playVoice(job.id, e.currentTarget).catch((err) => toast(err.message)) }, '▶ Play voice note'),
        isDone ? h('button.ghost', { onclick: () => setStatus(job, 'today') }, '↩ Not done')
          : h('button.done-btn', { onclick: () => setStatus(job, 'done') }, '✓ Done')));
    return isDone ? c : swipeable(c, { right: { label: '✓ Done', run: () => setStatus(job, 'done') } });
  }

  function render() {
    // A job ticked done on a previous day drops off automatically (doneDay filter).
    list.replaceChildren(
      todo.length ? h('div.list', todo.map((j) => card(j, false)))
        : h('div.empty', h('div.big-emoji', '🎉'), h('p', 'No jobs right now.')),
      done.length > 0 && h('h2', `Done today (${done.length})`),
      done.length > 0 && h('div.list', done.map((j) => card(j, true))));
  }

  const jobs = collection(db, 'jobs');
  const byTime = (k) => (a, b) => (a[k]?.toMillis?.() ?? 0) - (b[k]?.toMillis?.() ?? 0);
  const snap = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
  let day = todayStr(), unDone = null;
  const listenDone = () => {
    unDone?.();
    unDone = onSnapshot(query(jobs, where('workerId', '==', uid), where('status', '==', 'done'), where('doneDay', '==', day)),
      (s) => { done = snap(s).sort(byTime('doneAt')).reverse(); render(); }, (e) => toast(e.message));
  };
  const unTodo = onSnapshot(query(jobs, where('workerId', '==', uid), where('status', '==', 'today')),
    (s) => { todo = snap(s).sort(byTime('todayAt')); render(); }, (e) => toast(e.message));
  listenDone();
  // Roll over at midnight if the app is left open.
  const tick = setInterval(() => { if (todayStr() !== day) { day = todayStr(); listenDone(); } }, 60_000);
  return () => { unTodo(); unDone?.(); clearInterval(tick); };
}
