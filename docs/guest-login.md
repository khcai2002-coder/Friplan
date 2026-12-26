# Guest login

Guest login uses Firebase anonymous sign-in and is hidden unless the build variable `VITE_GUEST_LOGIN` is set to exactly `1` (real mode only; demo mode never shows it).

### Enabling it
1. In the Firebase console, open **Authentication → Sign-in method → Anonymous**, turn on **Enable**, and click **Save**.
2. Set the GitHub repository Variable `VITE_GUEST_LOGIN=1` for Pages preview builds, and add `VITE_GUEST_LOGIN=1` to `.env` for the Firebase Hosting build.

### Notes and limits
- **Turning off sign-ups**: after switching off **Authentication → Settings → User actions** "Enable create (sign-up)", guest sign-in should be refused with `auth/admin-restricted-operation` (**UNVERIFIED**: test it once when the toggle is switched).
- **Cleanup**: anonymous accounts are not auto-deleted unless the project upgrades to Identity Platform (which requires billing).
- **Safari storage**: Safari may delete a site's storage after seven days of Safari use without visiting it (WebKit ITP, 2020), except for apps added to the Home Screen, so an unsaved guest account can be lost.
- **Account linking**: there is no automatic merge when linking a guest account to an email or Google account that already exists.
