import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-farm-jobs',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'settings/app'), { ownerUid: 'boss' });
    await setDoc(doc(db, 'workers/neil'), { name: 'Neil' });
    await setDoc(doc(db, 'jobs/b1'), { text: 'secret backlog', status: 'backlog', workerId: null });
    await setDoc(doc(db, 'jobs/t1'), { text: 'feed', status: 'today', workerId: 'neil', doneAt: null, doneDay: null });
    await setDoc(doc(db, 'jobs/p1'), { text: 'not sent yet', status: 'planned', workerId: 'neil', pos: 1 });
    await setDoc(doc(db, 'jobs/o1'), { text: 'other man', status: 'today', workerId: 'bob' });
    await setDoc(doc(db, 'voice/t1'), { mime: 'audio/webm' });
    await setDoc(doc(db, 'voice/b1'), { mime: 'audio/webm' });
  });
});
const as = (uid) => env.authenticatedContext(uid).firestore();

test('owner reads everything', async () => {
  await assertSucceeds(getDoc(doc(as('boss'), 'jobs/b1')));
  await assertSucceeds(getDocs(collection(as('boss'), 'jobs')));
});

test('worker cannot see the backlog', async () => {
  await assertFails(getDoc(doc(as('neil'), 'jobs/b1')));
  await assertFails(getDocs(collection(as('neil'), 'jobs')));
  await assertFails(getDoc(doc(as('neil'), 'voice/b1')));
});

test("worker sees his today jobs and their voice notes, not other workers'", async () => {
  const db = as('neil');
  await assertSucceeds(getDocs(query(collection(db, 'jobs'), where('workerId', '==', 'neil'), where('status', '==', 'today'))));
  await assertSucceeds(getDoc(doc(db, 'voice/t1')));
  await assertFails(getDoc(doc(db, 'jobs/o1')));
});

test('worker cannot see his provisional (not yet sent) list', async () => {
  const db = as('neil');
  await assertFails(getDoc(doc(db, 'jobs/p1')));
  await assertFails(getDocs(query(collection(db, 'jobs'), where('workerId', '==', 'neil'), where('status', '==', 'planned'))));
  await assertFails(updateDoc(doc(db, 'jobs/p1'), { status: 'done' }));
});

test("worker can list today's done jobs", async () => {
  await assertSucceeds(getDocs(query(collection(as('neil'), 'jobs'), where('workerId', '==', 'neil'), where('status', '==', 'done'), where('doneDay', '==', '2026-12-15'))));
});

test('worker can tick done and undo, but not edit or reassign', async () => {
  const db = as('neil');
  await assertSucceeds(updateDoc(doc(db, 'jobs/t1'), { status: 'done', doneAt: serverTimestamp(), doneDay: '2026-12-15' }));
  await assertSucceeds(updateDoc(doc(db, 'jobs/t1'), { status: 'today', doneAt: null, doneDay: null }));
  await assertSucceeds(updateDoc(doc(db, 'jobs/t1'), { startedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(db, 'jobs/t1'), { pausedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(db, 'jobs/t1'), { pausedAt: null, startedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(db, 'jobs/t1'), { text: 'changed' }));
  await assertFails(updateDoc(doc(db, 'jobs/t1'), { status: 'backlog' }));
  await assertFails(deleteDoc(doc(db, 'jobs/t1')));
  await assertFails(setDoc(doc(db, 'jobs/new'), { text: 'x', status: 'today', workerId: 'neil' }));
});

test('removed worker loses access', async () => {
  await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'workers/neil')));
  await assertFails(getDoc(doc(as('neil'), 'jobs/t1')));
});

test('stranger can only ask to join, not make himself a worker', async () => {
  const db = as('stranger');
  await assertFails(getDoc(doc(db, 'jobs/t1')));
  await assertSucceeds(setDoc(doc(db, 'requests/stranger'), { name: 'Sam', at: 1 }));
  await assertFails(setDoc(doc(db, 'requests/someoneelse'), { name: 'Sam', at: 1 }));
  await assertFails(setDoc(doc(db, 'workers/stranger'), { name: 'Sam' }));
  await assertFails(setDoc(doc(db, 'settings/app'), { ownerUid: 'stranger' }));
});

test('owner can be claimed only once', async () => {
  await env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'settings/app')));
  await assertSucceeds(setDoc(doc(as('first'), 'settings/app'), { ownerUid: 'first', claimedAt: 1 }));
  await assertFails(setDoc(doc(as('second'), 'settings/app'), { ownerUid: 'second', claimedAt: 1 }));
});

test('test mode: boss can switch it off once, never back on; can only give up boss while testing', async () => {
  const db = as('boss');
  await assertSucceeds(deleteDoc(doc(as('boss'), 'jobs/b1')));
  await assertFails(deleteDoc(doc(as('neil'), 'settings/app')));
  await assertFails(updateDoc(doc(as('neil'), 'settings/app'), { testMode: false }));
  await assertSucceeds(updateDoc(doc(db, 'settings/app'), { testMode: false }));
  await assertFails(updateDoc(doc(db, 'settings/app'), { testMode: true }));
  await assertFails(updateDoc(doc(db, 'settings/app'), { ownerUid: 'neil' }));
  await assertFails(deleteDoc(doc(db, 'settings/app')));
});

test('test mode: boss can give up the role while testing, then someone else can claim', async () => {
  await assertSucceeds(deleteDoc(doc(as('boss'), 'settings/app')));
  await assertFails(setDoc(doc(as('farm'), 'settings/app'), { ownerUid: 'farm', testMode: false }));
  await assertSucceeds(setDoc(doc(as('farm'), 'settings/app'), { ownerUid: 'farm', claimedAt: 1, testMode: true }));
});
