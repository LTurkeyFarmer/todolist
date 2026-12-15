# Handover — Farm Jobs

## Summary
| Field | Value |
|---|---|
| Repo | https://github.com/LTurkeyFarmer/todolist |
| Registry | `LTurkeyFarmer/farm-app-registry` → `APPS.md` |
| Status | Live in **test mode** (Dec 2026); owner trialling on two phones |
| Live address | https://lturkeyfarmer.github.io/todolist/ (once Pages is enabled) |
| Hosting | Site: GitHub Pages (repo `LTurkeyFarmer/todolist`, workflow `deploy.yml`). Backend: Firebase project name `farm-jobs`, ID `farm-jobs-5e468`, number `109183196037`. Spark (free) plan, no billing account |
| Sign-in | Google, via Firebase Authentication, for owner and workers. Owned by the farm's Google account |
| Sign-in client ID stored in | `src/config.js`: Firebase web config (`apiKey`, `appId`) and `GOOGLE_CLIENT_ID` = OAuth client "Web client (auto created by Google Service)" in Google Cloud project `farm-jobs-5e468` (APIs & Services → Credentials), authorised JavaScript origin https://lturkeyfarmer.github.io |
| Scopes | openid, email, profile (Firebase defaults); no Google Drive/Gmail access |
| Expiring items | None known: no certificates or secrets of ours; Pages HTTPS certificate is managed by GitHub |
| Data | Firestore in project `farm-jobs-5e468` (location intended europe-west2): collections `settings`, `requests`, `workers`, `jobs`, `voice` |

## The problem it solves
The owner writes jobs for a farm worker (Neil) in a notes app, copies them into WhatsApp, then has to trim the
list so Neil isn't overloaded. Neil should only see the jobs allocated for today.

## Spec (as built, Dec 2026 — from the owner's paper sketch)
1. **All jobs** (Task List): owner adds jobs, optional group (e.g. "Top field") and voice note.
2. Swipe → (or "→ Neil" / "Add all n →" for a group) puts jobs on the worker's **Provisional list**.
3. **Provisional list**: owner-only; reorder with ↑/↓ (groups move as one); **Send to Neil** publishes it.
4. **Neil's list**: the only part staff see. Groups are one card. Each job: 🔊 Listen, **Start**, then **Done**
   (or swipe → to finish). Owner sees "Started hh:mm".
5. **Done**: done-today on both screens; owner's Done tab shows the last 150 finished jobs.
- **Not finished**: once started, Neil can press ⏸ Not finished; the job stays on his list with ▶ Resume and the
  boss sees "Not finished · date". Recalling a not-finished job gives no warning (it isn't in progress).
- Groups: one card on All jobs; single jobs can be moved out and keep their group; **+** on a group card adds a job
  into that group wherever the card is.
- Jobs are numbered 1..n; the boss can reorder the sent list too and Neil's phone follows live.
- **Recall**: owner swipes ← / "Back to list" on a sent job. If it's started, the owner must confirm; Neil gets
  a "boss took back" message.
- Unfinished sent jobs stay on Neil's list the next day; finished ones drop off overnight.
- **Test mode**: starts on (banner on every screen). Boss → People → Finish testing wipes all test data; the switch
  then disappears for good. Optional tick-box gives up the boss role so the farm account can claim it.
- Multiple workers supported (owner picks the worker at the top when there's more than one).

## Decisions made (Dec 2026)
- Worker (Neil) signs in with his own Google account — owner chose security over link+PIN.
- No notifications to the worker; he checks the app.
- Done jobs leave the worker's list overnight but are kept in a history the owner can see.

- Must cost nothing: Firebase Spark (free) plan, no billing account. Spark has hard limits — exceeding them
  stops the app for the day rather than charging.
- Cloud Storage needs the paid Blaze plan, so voice notes are stored inside Firestore documents instead:
  compressed audio, max ~2 minutes (well under Firestore's 1 MiB per-document limit), deleted automatically
  some days after the job is done to stay inside the 1 GiB free allowance.

## Further decisions (Dec 2026)
- Daily tasks = jobs picked for today (not repeating jobs).
- Send button, not live swiping. Groups as one card. Start/Done + recall warning.

## Open items (awaiting owner)
1. Finish `docs/SETUP.md` steps 1–4 and 6 (web app registered; config is in `src/config.js`).
2. Confirm 30 days for keeping voice notes after a job is done (built with 30; job text kept forever).
3. Real-phone test on Neil's phone (iPhone needs iOS 17.4+ to play voice notes recorded on Android).
