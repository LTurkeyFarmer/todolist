import { doc, getDoc, setDoc, deleteDoc, Bytes } from 'firebase/firestore';
import { db } from './fb.js';
import { VOICE_MAX_SECONDS } from './config.js';

// Firestore docs max out at 1 MiB; keep audio safely under that.
const MAX_BYTES = 900_000;

export function pickMime() {
  for (const m of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

// Returns a controller: start() -> Promise<{blob, seconds, mime}> resolved when stopped (stop() or time limit).
export function recorder(onTick) {
  let rec, stream, timer, startAt;
  return {
    async start() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      const mime = pickMime();
      rec = new MediaRecorder(stream, { ...(mime && { mimeType: mime }), audioBitsPerSecond: 24000 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      startAt = Date.now();
      timer = setInterval(() => {
        const s = Math.floor((Date.now() - startAt) / 1000);
        onTick?.(s);
        if (s >= VOICE_MAX_SECONDS) this.stop();
      }, 250);
      return new Promise((resolve) => {
        rec.onstop = () => {
          clearInterval(timer); stream.getTracks().forEach((t) => t.stop());
          const type = rec.mimeType || mime || 'audio/webm';
          resolve({ blob: new Blob(chunks, { type }), seconds: Math.round((Date.now() - startAt) / 1000), mime: type });
        };
        rec.start(1000);
      });
    },
    stop() { if (rec && rec.state !== 'inactive') rec.stop(); },
  };
}

export async function saveVoice(jobId, { blob, seconds, mime }) {
  if (blob.size > MAX_BYTES) throw new Error('That voice note is too long. Please keep it under about 2 minutes.');
  const data = Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));
  await setDoc(doc(db, 'voice', jobId), { data, mime, seconds });
}
export const deleteVoice = (jobId) => deleteDoc(doc(db, 'voice', jobId));

let playing = null;
export async function playVoice(jobId, btn) {
  if (playing) { playing.audio.pause(); const was = playing; playing = null; was.done(); if (was.jobId === jobId) return; }
  const label = btn?.textContent;
  const done = () => { if (btn) { btn.textContent = label; btn.classList.remove('playing'); } };
  if (btn) { btn.textContent = '⏳ Loading…'; }
  const snap = await getDoc(doc(db, 'voice', jobId));
  if (!snap.exists()) { done(); throw new Error('Voice note not found (it may have been removed).'); }
  const { data, mime } = snap.data();
  const url = URL.createObjectURL(new Blob([data.toUint8Array()], { type: mime }));
  const audio = new Audio(url);
  playing = { audio, jobId, done };
  audio.onended = () => { playing = null; done(); URL.revokeObjectURL(url); };
  if (btn) { btn.textContent = '⏹ Stop'; btn.classList.add('playing'); }
  try { await audio.play(); } catch (e) { playing = null; done(); throw new Error("Couldn't play this voice note on this phone."); }
}
