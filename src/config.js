// Firebase web config for project farm-jobs-5e468.
// These values are public identifiers (not secrets) — security comes from firestore.rules.
// Get them from Firebase console > Project settings > Your apps > Web app > "SDK setup and configuration".
export const firebaseConfig = {
  apiKey: 'AIzaSyBitv0qDM4rNAwjgFthF8E39mcYSLq_csI',
  authDomain: 'farm-jobs-5e468.firebaseapp.com',
  projectId: 'farm-jobs-5e468',
  messagingSenderId: '109183196037',
  appId: '1:109183196037:web:4a22241795ac87abedc2ec',
};
// Google sign-in button (Google Identity Services). OAuth client = "Web client (auto created by Google Service)"
// in Google Cloud project farm-jobs-5e468 > APIs & Services > Credentials. Its Authorised JavaScript origins must
// include https://lturkeyfarmer.github.io . Public identifier, not a secret. Empty = fall back to Firebase popup
// (which fails on iPhone Safari because the app and firebaseapp.com are different sites).
export const GOOGLE_CLIENT_ID = '109183196037-s8qc5a0oh6j1fap9qqgqfjil2e4c9dpq.apps.googleusercontent.com';
// How long voice notes are kept after a job is done (written job text is kept forever).
export const VOICE_KEEP_DAYS = 30;
export const VOICE_MAX_SECONDS = 120;
