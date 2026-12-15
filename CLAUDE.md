# CLAUDE.md — Farm Jobs (LTurkeyFarmer/todolist)

Handover for the next session. A new session should need nothing else. Detail lives in `docs/HANDOVER.md`.

## What it is
Idiot-proof job list for farm staff. Owner keeps a private backlog, swipes jobs onto a worker's Today list;
worker (Neil) sees only Today, plays any voice note, swipes jobs done. Owner sees to-do vs done.
Full spec: `docs/HANDOVER.md`.

## Current state
- **Planning only.** No code, no hosting, nothing deployed.
- Registered in `LTurkeyFarmer/farm-app-registry` (`APPS.md`). Farm apps go there — not the personal or
  Prestige Power registries.

## Run / test / deploy
Not yet — no code. Fill in when the stack is chosen.

## Decisions and why
- Needs a hosted backend: owner and worker use different phones, so browser-only storage won't work.
- Proposed Firebase (hosting, Firestore, Storage for voice notes) — cheap at this scale; Storage requires the
  pay-as-you-go (Blaze) plan. Not yet confirmed by owner.
- Worker signs in with his own Google account (owner's choice, Dec 2026) — needs a Google account for Neil.
- No push notifications to the worker. Done jobs kept as history, cleared from Today overnight.
- Google Drive rejected as the data store: it holds files, not live shared data; no instant two-phone sync.

## Open items
See "Open decisions" in `docs/HANDOVER.md`.

## Pitfalls
- iPhone web push only works once the web app is added to the home screen (iOS 16.4+).
- Never commit secrets or email addresses to this repo or the registry.
