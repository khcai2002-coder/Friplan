# Firebase Hosting runbook

## Addresses
- **Production (Firebase Hosting):** `https://friplan.web.app` (base `/`)
- **Test site (GitHub Pages):** `https://khcai2002-coder.github.io/Friplan/` (base `/Friplan/`) — stays up and shares the same Firebase project (`friplan`).

Hash routing (`#/join/...`, `#/share/...`) is used, so `firebase.json` has no rewrites and no `firestore` block (Firestore rules are deployed separately).

## Build and deploy
Requires a clean checkout of `main` matching `origin/main` and all six `VITE_FIREBASE_*` keys available to Vite's production env loader (`.env`, `.env.local`, `.env.production`, `.env.production.local`, or the shell environment). Before building, `scripts/check-hosting-env.mjs` validates the environment with Vite's own `loadEnv` and rejects a non-empty `VITE_TEST_BANNER_URL` in any Vite env file or the shell environment.

1. Build locally (defaults `VITE_FIREBASE_AUTH_DOMAIN` to `friplan.web.app` and never sets `VITE_TEST_BANNER_URL`):
   ```powershell
   powershell -File scripts/build-hosting.ps1
   ```
   To override the sign-in domain if needed:
   ```powershell
   powershell -File scripts/build-hosting.ps1 -AuthDomain friplan.firebaseapp.com
   ```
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
- **Google redirect address (needed):** Firebase's redirect best-practices page says that for an app on a `web.app` Hosting subdomain the sign-in domain should be the domain that serves the app, and that new domain must be added to the provider's authorized redirect URIs as `https://<domain>/__/auth/handler`. The Hosting build uses `friplan.web.app`, so add `https://friplan.web.app/__/auth/handler`. Owner steps (works on a phone browser): Google Cloud console, project `friplan`, APIs and Services, Credentials, open the OAuth 2.0 client "Web client (auto created by Google Service)", under "Authorized redirect URIs" choose Add URI, paste the address, Save (it can take a few minutes to apply). Keep the existing `friplan.firebaseapp.com` entry so the test site keeps working. If sign-in still shows `redirect_uri_mismatch`, rebuild with `-AuthDomain friplan.firebaseapp.com`.
- **Guest button:** the owner chose guest login for launch, so `.env` for the Hosting build must contain `VITE_GUEST_LOGIN=1` (the build script does not set it). The test-site banner variable must stay absent (the script enforces that).
- Check the web API key is not restricted to `github.io` only; if it is restricted by website, add `friplan.web.app/*` and `friplan.firebaseapp.com/*`.

## Launch checks (after the first deploy)
- **(a) Sign-in:** Google sign-in and email/password sign-in work on `https://friplan.web.app`, including on a phone.
- **(b) Invite link:** Create a test trip, copy the invite link (must start with `https://friplan.web.app/#/join/`), and open it in a second account.
- **(c) Share link:** Copy the public read-only share link and verify it starts with `https://friplan.web.app/#/share/`.
- **(d) Email change link:** As an email/password test account, change the email. Firebase sends the link (default sender `noreply@friplan.firebaseapp.com`) and opens a Firebase page on the sign-in domain; the app passes no return address, so the user returns to the app and signs in again manually. Confirm the link opens a working page when built with `-AuthDomain friplan.web.app` (otherwise rebuild with `-AuthDomain friplan.firebaseapp.com`), verify the email does not land in spam, and confirm the account signs in with the new email.
- **(d2) Password reset link:** On the sign-in form press "Forgot password?" with an email/password test account, check the email arrives (not in spam), the link opens a working Firebase page on the sign-in domain, and the new password signs in. Spark allows 150 reset emails a day.
- **(d3) Guest login:** The "Guest trial" button shows on `https://friplan.web.app`; a guest can enter a name, create a trip, open an invite link in another account, and "Save this account" (Google and email) keeps the trip. If the button is missing, `.env` lacked `VITE_GUEST_LOGIN=1`; if it says the trial is not open, Anonymous sign-in is off in the console.
- **(e) Build version:** `https://friplan.web.app/version.json` reports the deployed commit SHA.
- **(f) Cache headers:** Check response headers: `/assets/*` returns `Cache-Control: public, max-age=31536000, immutable`; `/index.html` and `/sw.js` (plus `/`, `/cache-rules.js`, `/version.json`, `/map-style/*`) return `Cache-Control: no-cache`.
- **(g) Billing guard:** Spark plan only — any billing prompt is a hard stop.
- **(h) Lock sign-ups (post-launch):** After friends have registered, switch off sign-up in Firebase Console -> Authentication -> Settings -> User actions (owner decision, only after launch).
