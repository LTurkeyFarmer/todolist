# Handover — Farm Jobs

## Summary
| Field | Value |
|---|---|
| Repo | https://github.com/LTurkeyFarmer/todolist |
| Registry | `LTurkeyFarmer/farm-app-registry` → `APPS.md` |
| Status | Planning — no code, nothing deployed |
| Live address | None yet |
| Hosting | Proposed: Firebase (Google Cloud). Project name/ID/number: not yet created |
| Sign-in | Proposed: Google sign-in (owner); worker link + 4-digit PIN. Not confirmed |
| Sign-in client ID stored in | N/A yet |
| Scopes | N/A yet |
| Expiring items | None yet |
| Data | None yet. Proposed: Firestore (jobs), Cloud Storage for Firebase (voice notes) |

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

## Open decisions (awaiting owner)
1. Confirm hosting: Firebase vs alternative (Microsoft 365 / Azure if the farm runs on Microsoft).
2. Confirm worker access: personal link + PIN (simple; anyone with link+PIN sees today's jobs) vs full sign-in.
3. Notifications to worker when jobs are added? (iPhone needs the app added to home screen first.)
4. Do done jobs disappear overnight, or stay in a history?
