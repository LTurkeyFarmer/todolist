# CLAUDE.md — Farm Jobs (LTurkeyFarmer/todolist)

Handover for the next session; a new session should need nothing else. Detail: `docs/HANDOVER.md`
(records, spec), `docs/SETUP.md` (owner's one-off Firebase/GitHub setup).

## What it is
Idiot-proof job list for farm staff. Flow (from the owner's paper sketch):
**All jobs** (owner's Task List, jobs can carry a group) → swipe → **Provisional list** (owner-only, put in
order with ↑/↓) → **Send to Neil** button → **Neil's list** (only thing staff see) → Neil presses **Start**, then
**Done** (or swipes →) → **Done today** / **Done** history. Owner can recall a sent job (swipe ← / "Back to
list"); if Neil has started it the owner gets a warning, and Neil gets a "boss took back" notice.
A group shows to Neil as one card; he ticks each job; the card goes when all are done.
Voice notes: owner records on a job; Neil taps 🔊 Listen.

## Stack
- Static site (vanilla JS modules bundled with esbuild) — `src/`, built to `dist/` by `build.mjs`.
- Hosted on **GitHub Pages**: https://lturkeyfarmer.github.io/todolist/ (deployed by `.github/workflows/deploy.yml`).
- **Firebase project `farm-jobs-5e468`, free Spark plan** — Google sign-in (Firebase Auth) + Firestore only.
- Roles: `settings/app.ownerUid` (first person to press "I'm the boss" — one-time claim);
  workers = `workers/{uid}` (owner lets them in from `requests/{uid}`).
- Job statuses: `backlog` → `planned` → `today` → `done`; fields `workerId`, `group`, `pos` (order),
  `startedAt`, `doneAt`, `doneDay` (YYYY-MM-DD, drives "done today"), `hasVoice`.
- Voice notes: `voice/{jobId}` doc holding audio bytes (≤900 KB, ~2 min, 24 kbps). Owner's app deletes voice
  notes of jobs done > 30 days ago (`VOICE_KEEP_DAYS` in `src/config.js`) — no server functions on Spark.
- Security is entirely in `firestore.rules`: workers can only read their own `today`/`done` jobs; never
  `backlog` or `planned`; may only change status/startedAt/doneAt/doneDay.

## Run / test / deploy
- `npm ci`
- `npm run build` → `dist/`
- `npm run test:rules` — security rules against the Firestore emulator (needs Java).
- `npm run test:e2e` — full two-phone flow in Playwright against Auth+Firestore emulators
  (optional arg: screenshot dir). Local manual testing: `npm run emulators`, serve `dist/`, open
  `http://localhost:PORT/?emu`; `window.__emuSignIn(uid, name)` signs in a fake user (emulator only).
- Deploy: push/merge to `main` → GitHub Action runs rule tests, builds, publishes to Pages.
- Rules are NOT deployed by CI (no secrets wanted): after changing `firestore.rules`, the owner pastes it
  into Firebase console > Firestore > Rules > Publish. Say so explicitly when rules change.

## Current state (Dec 2026)
- App built; 9 rule tests + full e2e pass locally. Not yet live.
- Waiting on owner (see `docs/SETUP.md`): enable Google sign-in, add authorised domain, create Firestore,
  paste rules, register web app and send **apiKey + appId** for `src/config.js`, enable Pages
  (Source: GitHub Actions), tell us the Firebase **project number**.
- Registered in `LTurkeyFarmer/farm-app-registry` (`APPS.md`) — farm apps go there.

## Decisions and why
- Must cost £0 → Spark plan, no card; over-limit stops rather than bills. No Cloud Storage/Functions (Blaze only).
- GitHub Pages rather than Firebase Hosting: deploys from GitHub with no service-account secret.
- Sign-in via popup (not redirect): redirect breaks on Safari when the site isn't on the authDomain.
- Neil signs in with his own Google account (owner chose this over link+PIN).
- Send button rather than live swiping: Neil never sees a half-sorted list (owner's choice).
- Groups = one card for Neil, ticked item by item (owner's choice). Reorder with ↑/↓ buttons, not drag
  (simpler and reliable on phones).
- Start → Done on each job so the owner knows what's in progress before recalling (owner's request).
- Manifest `display: browser` (not standalone): Google sign-in popups are unreliable in iOS standalone mode.

## Open items
- Real-device check on iPhone + Android once live (sign-in popup, mic recording, voice playback).
- Voice notes recorded on Android (webm/opus) need iOS 17.4+ to play on an iPhone — confirm Neil's phone.
- Owner-claim race: until the owner presses "I'm the boss", anyone who finds the URL could claim it.
  Owner should claim straight after first deploy.
- Firebase-generated OAuth client: name/ID not yet recorded (Google Cloud console > APIs & Services > Credentials).

## Pitfalls
- Do not enable Cloud Storage or switch to Blaze — owner requires £0.
- Firestore location is permanent once chosen (should be europe-west2, London).
- Firebase console menus changed in 2026 (no "Build" menu): give the owner direct console URLs, as in docs/SETUP.md.
- `firestore.rules` changes need a manual Publish in the console (see above) — tests passing ≠ live.
- `src/config.js` apiKey/appId are public identifiers, fine to commit. Never commit service-account keys.
- Firestore rules must match queries: worker queries must filter `workerId == uid` and an explicit status.
- Never commit secrets or email addresses to this repo or the registry.
