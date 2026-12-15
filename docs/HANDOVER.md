# Handover — Farm Jobs

## Summary
| Field | Value |
|---|---|
| Repo | https://github.com/LTurkeyFarmer/todolist |
| Registry | `LTurkeyFarmer/farm-app-registry` → `APPS.md` |
| Status | Planning — no code, nothing deployed |
| Live address | None yet |
| Hosting | Firebase **free Spark plan** (no card, cannot be billed). Project name/ID/number: not yet created |
| Sign-in | Google sign-in for owner and worker (decided Dec 2026). Provider/project not yet set up |
| Sign-in client ID stored in | N/A yet |
| Scopes | N/A yet |
| Expiring items | None yet |
| Data | None yet. Planned: Firestore only — jobs AND voice notes (voice notes stored inside Firestore, no Cloud Storage) |

## The problem it solves
The owner writes jobs for a farm worker (Neil) in a notes app, copies them into WhatsApp, then has to trim the
list so Neil isn't overloaded. Neil should only see the jobs allocated for today.

## Spec (agreed in principle, Dec 2026)
- **Owner screen:** full backlog of jobs for a worker; jobs can be grouped (e.g. "Van", "Top field").
  Swipe right → job moves onto the worker's Today list. Swipe back to un-allocate.
  Owner sees the worker's Today list split into *To do* / *Done*.
- **Worker screen:** only today's jobs. Big cards: short description + play button if a voice note exists.
  Swipe to mark done. Nothing else — no backlog, no editing. Must be idiot-proof.
- **Voice notes:** owner records audio directly onto a job card (idea from Lindsay).
- Should support more than one worker later at little extra cost.
- Install as a home-screen web app (iPhone + Android), no app store.

## Decisions made (Dec 2026)
- Worker (Neil) signs in with his own Google account — owner chose security over link+PIN.
- No notifications to the worker; he checks the app.
- Done jobs leave the worker's list overnight but are kept in a history the owner can see.

- Must cost nothing: Firebase Spark (free) plan, no billing account. Spark has hard limits — exceeding them
  stops the app for the day rather than charging.
- Cloud Storage needs the paid Blaze plan, so voice notes are stored inside Firestore documents instead:
  compressed audio, max ~2 minutes (well under Firestore's 1 MiB per-document limit), deleted automatically
  some days after the job is done to stay inside the 1 GiB free allowance.

## Open decisions (awaiting owner)
1. Owner to create the Firebase project `farm-jobs` (Spark plan) under the farm's Google account and send the project ID.
2. How long to keep voice notes after a job is done (proposed 30 days; job text history kept forever).
