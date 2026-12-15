# One-off setup (owner) — about 15 minutes, no card needed

Do these signed in with the **farm's Google account**. Firebase console: https://console.firebase.google.com
→ open project **farm-jobs**.

1. **Turn on Google sign-in**: Build → Authentication → Get started → Sign-in method → Google → Enable →
   pick a support email → Save.
2. **Allow the website address**: Authentication → Settings → Authorised domains → Add domain →
   `lturkeyfarmer.github.io` → Add.
3. **Create the database**: Build → Firestore Database → Create database → Standard edition →
   location **europe-west2 (London)** (cannot be changed later) → Start in **production mode** → Create.
4. **Lock it down**: Firestore Database → Rules tab → delete what's there → paste the whole of
   [`firestore.rules`](../firestore.rules) → Publish.
5. **Register the web app**: ⚙ Project settings → General → Your apps → Web icon `</>` → nickname
   `Farm Jobs web` → leave "Firebase Hosting" unticked → Register app. Send Claude the `apiKey` and `appId`
   values shown (they are public identifiers, not passwords). Also send the **Project number** shown at the top
   of Project settings.
6. **Turn on the website**: GitHub → https://github.com/LTurkeyFarmer/todolist/settings/pages →
   Source: **GitHub Actions**.

Once Claude has added the keys and the deploy has run, open https://lturkeyfarmer.github.io/todolist/ ,
sign in, and press **"I'm the boss"** straight away (the first person to press it becomes the owner).

## Adding Neil
People tab → send him the link → he signs in with Google → he appears under "Asking to join" → **Let in**.
On his phone: Share → **Add to Home Screen**.
