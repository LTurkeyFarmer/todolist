# One-off setup (owner) — about 15 minutes, no card needed

Do these signed in with the **farm's Google account**.

Firebase reorganised its menus (there is no "Build" menu any more), so use these direct links:

1. **Turn on Google sign-in**: https://console.firebase.google.com/project/farm-jobs-5e468/authentication/providers → (Get started) → Google → Enable →
   pick a support email → Save.
2. **Allow the website address**: https://console.firebase.google.com/project/farm-jobs-5e468/authentication/settings → Authorised domains → Add domain →
   `lturkeyfarmer.github.io` → Add.
3. **Create the database**: https://console.firebase.google.com/project/farm-jobs-5e468/firestore → Create database → Standard edition →
   location **europe-west2 (London)** (cannot be changed later) → **Production mode** → Create.
4. **Lock it down**: same page → Rules tab → delete what's there → paste the whole of
   [`firestore.rules`](../firestore.rules) → Publish.
5. **Register the web app**: https://console.firebase.google.com/project/farm-jobs-5e468/settings/general → Your apps → Web icon `</>` → nickname
   `Farm Jobs web` → leave "Firebase Hosting" unticked → Register app. Send Claude the `apiKey` and `appId`
   values shown (they are public identifiers, not passwords), plus the **Project number** at the top of the page.
6. **Turn on the website**: GitHub → https://github.com/LTurkeyFarmer/todolist/settings/pages →
   Source: **GitHub Actions**.

Once Claude has added the keys and the deploy has run, open https://lturkeyfarmer.github.io/todolist/ ,
sign in, and press **"I'm the boss"** straight away (the first person to press it becomes the owner).

## Adding Neil
People tab → send him the link → he signs in with Google → he appears under "Asking to join" → **Let in**.
On his phone: Share → **Add to Home Screen**.

## Testing first, then resetting
The app starts in **TEST MODE** (striped banner on every screen). Try everything with any Google accounts and phones.
When done: app → **People** tab → **Finish testing** → type DELETE. That deletes every job, voice note, worker and
join request, and the switch disappears for good (it can never wipe real data later).
Tick **"Also give up the boss role"** if you tested as a boss account that shouldn't stay boss — then sign in with
the farm account and press "I'm the boss" straight away.

Manual fallback (Firebase console): https://console.firebase.google.com/project/farm-jobs-5e468/firestore/data →
delete collections `jobs`, `voice`, `workers`, `requests` (and `settings` to free the boss role).
