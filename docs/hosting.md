# Firebase Hosting runbook

## Addresses
- **Production (Firebase Hosting):** `https://friplan.web.app` (base `/`)
- **Test site (GitHub Pages):** `https://khcai2002-coder.github.io/Friplan/` (base `/Friplan/`) — stays up and shares the same Firebase project (`friplan`).

Hash routing (`#/join/...`, `#/share/...`) is used, so `firebase.json` has no rewrites and no `firestore` block (Firestore rules are deployed separately).

## Build and deploy
Requires a clean checkout of `main` matching `origin/main` and all six `VITE_FIREBASE_*` keys available to Vite's production env loader (`.env`, `.env.local`, `.env.production`, `.env.production.local`, or the shell environment). Before building, `scripts/check-hosting-env.mjs` validates the environment with Vite's own `loadEnv` and rejects a non-empty `VITE_TEST_BANNER_URL` in any Vite env file or the shell environment.

1. Build locally. **Launch build: always pass the sign-in domain explicitly.** The script's own default is `friplan.web.app`, which Google currently refuses (see "Before the first deploy"). The script never sets `VITE_TEST_BANNER_URL`:
   ```powershell
   powershell -File scripts/build-hosting.ps1 -AuthDomain friplan.firebaseapp.com
   ```
   `friplan.web.app` as the sign-in domain only works after its redirect address is added to the Google client. The sign-in domain is built into the app, so switching later needs a rebuild and redeploy.
2. Deploy (run by the controller **only after the owner's typed OK**):
   ```powershell
   firebase deploy --only hosting --project friplan --non-interactive
   ```

## Rollback
- In Firebase Console -> Hosting -> Release history, roll back to the previous release.
- Or tell friends to use the old GitHub Pages address (`https://khcai2002-coder.github.io/Friplan/`), which stays up.

## Test-site banner switch
- The banner is off by default and has zero layout effect when unset.
- It stays off until the controller or owner sets the GitHub repository Variable `VITE_TEST_BANNER_URL` to `https://friplan.web.app/` after launch and rebuilds GitHub Pages (`pages-preview.yml`).
- The Firebase Hosting build (`scripts/build-hosting.ps1`) never sets `VITE_TEST_BANNER_URL`.

## Before the first deploy
- **Authorized domains:** Firebase's FAQ says the project's default Hosting domains (`friplan.web.app`, `friplan.firebaseapp.com`) are authorized for sign-in automatically and cannot be removed, so nothing to add under Authentication, Settings, Authorized domains.
- **Google sign-in domain (decision for launch: `friplan.firebaseapp.com`):** On 2026-12-26 a read-only check found that Google sign-in was switched off in the Firebase project and `khcai2002-coder.github.io` was missing from Authorized domains; both were fixed that day (Google enabled, domain added). After that, Google accepted `https://friplan.firebaseapp.com/__/auth/handler` for the project's Google client (id starts with the project number 987424883864) but answered `redirect_uri_mismatch` for `https://friplan.web.app/__/auth/handler`. So the launch build uses `-AuthDomain friplan.firebaseapp.com`: no console edit, the same sign-in path the test site already uses. Cost: the Google sign-in window shows `friplan.firebaseapp.com`; email, guest and reset-link sign-in are unaffected. The popup flow on a real iPhone is not yet verified (see check d4).
- **Later option, `friplan.web.app` as sign-in domain:** two steps, both needed. (1) In the Google Cloud console, project `friplan`, APIs and Services, Credentials, open the OAuth 2.0 client that Firebase created for Google sign-in (usually named "Web client (auto created by Google Service)"; the name is unconfirmed), under "Authorized redirect URIs" add `https://friplan.web.app/__/auth/handler`, keep the `firebaseapp.com` entry, Save. This step alone changes nothing for users. (2) Rebuild with `-AuthDomain friplan.web.app` and redeploy.
- **Google sign-in with the same email as a password account (from Firebase docs, "Multiple accounts per email address" and "Verified email addresses"; not tested with real accounts):** the project links accounts that share an email. If the password account's email was verified, Google is linked to it: same user id, trips kept. If it was unverified, Google "overwrites" the password sign-in, so that person may no longer be able to sign in with the old password. Trips are not deleted. The way back for them is the "Forgot password?" link on the sign-in form. Tell friends this if one reports a password that stopped working.
- **Guest button:** the owner chose guest login for launch, so `.env` for the Hosting build must contain `VITE_GUEST_LOGIN=1` (the build script does not set it). The test-site banner variable must stay absent (the script enforces that).
- Check the web API key is not restricted to `github.io` only; if it is restricted by website, add `friplan.web.app/*` and `friplan.firebaseapp.com/*`.

## Launch checks (after the first deploy)
- **(a) Sign-in:** Google sign-in and email/password sign-in work on `https://friplan.web.app`, including on a phone.
- **(b) Invite link:** Create a test trip, copy the invite link (must start with `https://friplan.web.app/#/join/`), and open it in a second account.
- **(c) Share link:** Copy the public read-only share link and verify it starts with `https://friplan.web.app/#/share/`.
- **(d) Email change link:** As an email/password test account, change the email. Firebase sends the link (default sender `noreply@friplan.firebaseapp.com`) and opens a Firebase page on the sign-in domain; the app passes no return address, so the user returns to the app and signs in again manually. Confirm the link opens a working page (launch build uses `-AuthDomain friplan.firebaseapp.com`), verify the email does not land in spam, and confirm the account signs in with the new email.
- **(d2) Password reset link:** On the sign-in form press "Forgot password?" with an email/password test account, check the email arrives (not in spam), the link opens a working Firebase page on the sign-in domain, and the new password signs in. Spark allows 150 reset emails a day.
- **(d3) Guest login:** The "Guest trial" button shows on `https://friplan.web.app`; a guest can enter a name, create a trip, open an invite link in another account, and "Save this account" (Google and email) keeps the trip. If the button is missing, `.env` lacked `VITE_GUEST_LOGIN=1`; if it says the trial is not open, Anonymous sign-in is off in the console.
- **(d4) Google sign-in on iPhone Safari:** On a real iPhone, open `https://friplan.web.app`, press "Sign in with Google", confirm the popup opens, shows the Google account page and returns to the app signed in. Repeat as a guest with "Save this account" using Google. The app is on `friplan.web.app` while the sign-in domain is `friplan.firebaseapp.com`; this check confirms Safari's storage rules do not break that. If it fails, the fallback is to add the `web.app` redirect address and rebuild (see "Later option").
- **(e) Build version:** `https://friplan.web.app/version.json` reports the deployed commit SHA.
- **(f) Cache headers:** Check response headers: `/assets/*` returns `Cache-Control: public, max-age=31536000, immutable`; `/index.html` and `/sw.js` (plus `/`, `/cache-rules.js`, `/version.json`, `/map-style/*`) return `Cache-Control: no-cache`.
- **(g) Billing guard:** Spark plan only — any billing prompt is a hard stop.
- **(h) Lock sign-ups (post-launch):** After friends have registered, switch off sign-up in Firebase Console -> Authentication -> Settings -> User actions (owner decision, only after launch).
