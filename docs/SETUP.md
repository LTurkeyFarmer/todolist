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
The app cares about **Google accounts, not phones**. Easiest: test with the farm Google account as the boss
(the one that will stay boss) and any other Google account as a pretend worker. Afterwards:
1. App → People → **Remove** the pretend worker.
2. https://console.firebase.google.com/project/farm-jobs-5e468/firestore/data → for each collection: click it →
   ⋮ → **Delete collection**. Always: `jobs`, `voice`. Only if a *test* account claimed boss: also `settings`,
   `workers`, `requests` — then sign in with the farm account and press "I'm the boss" straight away.
3. Optional: delete test accounts at https://console.firebase.google.com/project/farm-jobs-5e468/authentication/users
The boss can't be changed from inside the app (deliberate — a worker can never make himself boss).
