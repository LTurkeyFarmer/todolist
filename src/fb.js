import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { firebaseConfig } from './config.js';

// Local testing: http://localhost:PORT/?emu  talks to the Firebase emulators instead of the real project.
export const emulator = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emu');
export const configured = emulator || !firebaseConfig.apiKey.startsWith('PASTE');

const app = initializeApp(emulator ? { apiKey: 'demo', projectId: 'demo-farm-jobs', authDomain: 'localhost' } : firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
if (emulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider().setCustomParameters({ prompt: 'select_account' }));
export const logOut = () => signOut(auth);
export const onUser = (cb) => onAuthStateChanged(auth, cb);

// Emulator only: lets automated tests sign in as a fake Google user without the popup.
if (emulator) {
  window.__emuSignIn = (sub, name) => signInWithCredential(auth, GoogleAuthProvider.credential(
    JSON.stringify({ sub, email: `${sub}@example.com`, name, email_verified: true })));
}
