# CLAUDE.md — Farm Jobs (LTurkeyFarmer/todolist)

Handover for the next session; a new session should need nothing else. Detail: `docs/HANDOVER.md`
(records, spec), `docs/SETUP.md` (owner's one-off Firebase/GitHub setup).

## What it is
Idiot-proof job list for farm staff. Flow (from the owner's paper sketch):
**All jobs** (owner's Task List, jobs can carry a group) → swipe → **Provisional list** (owner-only, put in
order with ↑/↓) → **Send to Neil** button → **Neil's list** (only thing staff see) → Neil presses **Start**, then
**Done** (or swipes →), or **⏸ Not finished** (stays on his list with **▶ Resume**; boss sees "Not finished") →
**Done today** / **Done** history (live). Owner can recall a sent job (swipe ← / "Back to
list"); if Neil has started it the owner gets a warning, and Neil gets a "boss took back" notice.
A group shows to Neil as one card; he ticks each job; the card goes when all are done.
Voice notes: owner records on a job; Neil taps 🔊 Listen.

## Stack
- Static site (vanilla JS modules bundled with esbuild) — `src/`, built to `dist/` by `build.mjs`.
- Hosted on **GitHub Pages**: https://lturkeyfarmer.github.io/todolist/ (deployed by `.github/workflows/deploy.yml`).
- **Firebase project `farm-jobs-5e468` (number 109183196037), free Spark plan** — Google sign-in (Firebase Auth) + Firestore only.
- Roles: `settings/app.ownerUid` (first person to press "I'm the boss" — one-time claim);
  `settings/app.testMode` — starts true; boss's "Finish testing" (People tab) wipes jobs/voice/workers/requests and
  sets it false for ever (rules enforce one-way). Optional "give up boss role" deletes `settings/app` (test mode only).
  workers = `workers/{uid}` (owner lets them in from `requests/{uid}`).
- Job statuses: `backlog` → `planned` → `today` → `done`; fields `workerId`, `group`, `pos` (order, shown as
  numbers 1..n; boss can reorder provisional AND sent lists — Neil's phone follows live), `startedAt`,
  `pausedAt` ("not finished"), `doneAt`, `doneDay` (YYYY-MM-DD, drives "done today"), `hasVoice`.
- Branding: Lydiard Turkeys — slate blue `#4A6580` + white (sampled from the logo the owner supplied, saved as
  `src/logo.jpg`). Colours are CSS variables at the top of `src/style.css` (`--brand`; `--ok` green for Done/Send).
- Groups: on All jobs a group is ONE card (band with "Add all →"); each job inside can still be moved alone and
  keeps its `group`, so it shows under that group elsewhere and returns into the card when taken back. Group cards
  on the provisional/sent lists have "← this one" per job. A round **+** on every group card adds a job into that
  group in place (All jobs → backlog; provisional → planned; sent → straight to the worker).
- Groups get a colour from their name (`groupColour` in `src/ui.js`); recent group names are tap-to-pick chips
  (localStorage on the boss's device + groups on current jobs).
- Voice notes: `voice/{jobId}` doc holding audio bytes (≤900 KB, ~2 min, 24 kbps). Owner's app deletes voice
  notes of jobs done > 30 days ago (`VOICE_KEEP_DAYS` in `src/config.js`) — no server functions on Spark.
- Security is entirely in `firestore.rules`: workers can only read their own `today`/`done` jobs; never
  `backlog` or `planned`; may only change status/startedAt/pausedAt/doneAt/doneDay.
- Live updates: read snapshots with `docsOf` (`serverTimestamps: 'estimate'`) — otherwise a just-written
  serverTimestamp reads as null and buttons (Start) don't flip until the server replies (bug seen on real
  phones). `app.js` forces a Firestore reconnect when the page returns from the background after 15 s.

## Run / test / deploy
- `npm ci`
- `npm run build` → `dist/`
- `npm run test:rules` — security rules against the Firestore emulator (needs Java).
- `npm run test:e2e` — full two-phone flow in Playwright against Auth+Firestore emulators. For screenshots,
  run emulators yourself and `node tests/serve-and-e2e.mjs <dir>` (npm args get passed to firebase, not the test). Local manual testing: `npm run emulators`, serve `dist/`, open
  `http://localhost:PORT/?emu`; `window.__emuSignIn(uid, name)` signs in a fake user (emulator only).
- Deploy: push/merge to `main` → GitHub Action runs rule tests, builds, publishes to Pages. `build.mjs` stamps a
  version hash: `index.html` loads `app.js?v=…`/`style.css?v=…`, and `version.json` lets open apps self-reload onto
  a new deploy (checked on open, on return to the app, every 5 min) — Pages caches files for 10 min otherwise.
- The `deploy-pages` step occasionally fails on GitHub's side (tests pass); the next push or a re-run fixes it.
- Rules are NOT deployed by CI (no secrets wanted): after changing `firestore.rules`, the owner pastes it
  into Firebase console > Firestore > Rules > Publish. Say so explicitly when rules change.

## Current state (Dec 2026)
- Live at https://lturkeyfarmer.github.io/todolist/ in TEST MODE; owner trialling on two phones (Dec 2026).
  Sign-in works on iPhone + Android via the Google button. 11 rule tests + 31-check e2e pass.
- Registered in `LTurkeyFarmer/farm-app-registry` (`APPS.md`) — farm apps go there.

## Decisions and why
- Must cost £0 → Spark plan, no card; over-limit stops rather than bills. No Cloud Storage/Functions (Blaze only).
- GitHub Pages rather than Firebase Hosting: deploys from GitHub with no service-account secret.
- Sign-in: Firebase popup FAILED on a real iPhone (Dec 2026, "missing initial state" on firebaseapp.com — app and
  authDomain are different sites, Safari partitions storage). Fix: Google Identity Services button → ID token →
  `signInWithCredential` (`src/fb.js`), enabled when `GOOGLE_CLIENT_ID` in `src/config.js` is set. Needs origin
  https://lturkeyfarmer.github.io on the Firebase auto-created web OAuth client. Popup kept only as fallback.
- Neil signs in with his own Google account (owner chose this over link+PIN).
- Send button rather than live swiping: Neil never sees a half-sorted list (owner's choice).
- Groups = one card for Neil, ticked item by item (owner's choice). Reorder with ↑/↓ buttons, not drag
  (simpler and reliable on phones).
- Start → Done on each job so the owner knows what's in progress before recalling (owner's request).
- One-way test mode instead of an admin role (owner's choice, Dec 2026): lets the owner trial the app then wipe it
  without the Firebase console, and can never wipe real data later. Admin role ("oversee boss + worker remotely")
  was discussed and parked — owner didn't pick its scope (watch / watch+fix / full) or who the admins are.
- Manifest `display: browser` (not standalone): Google sign-in popups are unreliable in iOS standalone mode.

## Open items
- **Rules changed (Not finished / pausedAt) — owner must re-paste `firestore.rules` and Publish**, or Not finished
  fails with a permissions error.
- Admin role parked (see Decisions).
- Real-device check of voice notes (record on boss phone, play on worker phone).
- Voice notes recorded on Android (webm/opus) need iOS 17.4+ to play on an iPhone — confirm Neil's phone.
- Owner-claim race: until the owner presses "I'm the boss", anyone who finds the URL could claim it.
  Owner should claim straight after first deploy.

## Pitfalls
- Do not enable Cloud Storage or switch to Blaze — owner requires £0.
- Firestore location is permanent once chosen (should be europe-west2, London).
- Firebase console menus changed in 2026 (no "Build" menu): give the owner direct console URLs, as in docs/SETUP.md.
- `firestore.rules` changes need a manual Publish in the console (see above) — tests passing ≠ live.
- `src/config.js` apiKey/appId are public identifiers, fine to commit. Never commit service-account keys.
- Firestore rules must match queries: worker queries must filter `workerId == uid` and an explicit status.
- Never commit secrets or email addresses to this repo or the registry.
