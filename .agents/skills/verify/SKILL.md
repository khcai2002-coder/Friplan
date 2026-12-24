---
name: verify
description: Check a Friplan UI change in the running app before reporting it done. Use for any change to what a user sees or does.
---
# Verify a UI change

Do this after the last edit, before you say the change works.

## Who can do what
- Step 1 runs wherever `node_modules` is already installed. If it is missing, stop and say so: do not install.
- Steps 2–5 need a running app and a real browser, and the rules tests need network and a JDK. A sandboxed writer that lacks these reports them as **not checked** and leaves them to a session that has them.

## 1. Automated checks
`npm run lint`, `npm test`, `npm run build`.
These do not prove that a screen looks or behaves right.

## 2. Open the app
- `npm run dev` serves http://localhost:3000/.
- With no `.env`, the app runs in **demo mode**: sample trips saved in the browser's localStorage, no sign-in. `?autostart=1` skips the start screen.
- The first visit follows the browser language. Test in 简体中文 unless the task is about another language (switch in ⚙).
- Use a fresh browser profile (or clear localStorage) so old demo data does not hide a problem.
- Use the browser tool you already have. Do not add a browser package to this repo. If you have no browser, report the screen as **not checked**.

## 3. Use the feature
- Click, type and swipe as a user would, from the desk to the changed screen. Do not set state from the console.
- Give at least one wrong input or wrong action (empty required field, too long text, letters in an amount, cancel halfway) and check the message and that nothing was saved.
- Reload and check that what should persist is still there.
- Check an empty case and a long-text case where the screen has a list.

## 4. Both sizes
Screenshot phone (390×844, touch) and desktop (1440×900). The desktop layout starts at 1024px.
Compare with the mockup or preview named in the task: layout, order, wording, colours. List every difference; do not call them matching from memory.
No mockup: say so, and check against [DESIGN.md](../../../docs/DESIGN.md).

## 5. Console
No new errors or uncaught exceptions while doing steps 3 and 4.

## 6. Report
- What you did, at which sizes, with the screenshots.
- **Not tested:** always write this. Demo mode never covers real sign-in, Firestore rules, sync between two accounts, or the service worker (production build only, see [offline test](../../../docs/offline-test.md)). A desktop browser does not cover a real phone, its keyboard or its gestures.
- Rules changes need the [rules tests](../../../scripts/rules-test/README.md).
