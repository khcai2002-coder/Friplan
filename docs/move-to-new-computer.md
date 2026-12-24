# Move Friplan to a new computer

Written 2026-12-24 for a possible move from the Windows laptop to a Mac mini. The new-computer steps are for macOS only. Nothing here has been tried on a Mac yet. Do the ai-dev-hq guide first: it covers the shared rules, scripts and AI tools.

This repo is public. Keep key values, email addresses and private paths out of this file. The GitHub account name appears only as part of the repo addresses.

The live app does not depend on this computer. GitHub builds the preview site, and Firebase holds the accounts and trips. The move only affects where Friplan is developed.

## 1. Before you leave the old computer

- Everything is on GitHub. In `C:\ai-dev\friplan`, run these and read the results:

  ```
  git fetch --prune
  git status --short --ignored
  git log --branches --not --remotes --oneline
  git stash list
  ```

  - `git status` should list only ignored files, marked `!!`. Check that every one you need is covered in section 4. `node_modules/` and `dist/` can be made again.
  - The last two should print nothing.
  - `git log` lists commits that exist only on this computer. Push them, or check on GitHub that their pull request was merged. Squash-merged branches can still show up here.
  - `git stash list` can hold half-finished work, because the writer script stashes failed runs by itself. Look at each one, for example with `git stash show -p -u 'stash@{0}'`, and commit and push what you need. Stashes are never pushed.
- No writer or controller session is running.
- Copy the items in section 4 while the old computer still works.
- Scheduled tasks to switch off: none.

## 2. Tools

Versions were read on the old computer on 2026-12-24. Newer versions should be fine unless a note says otherwise.

| Tool | Version on the old computer | Install on Windows | Install on macOS | Sign in with |
| --- | --- | --- | --- | --- |
| Node.js (with npm) | 26.14.0 (npm 11.21.3) | Installer from nodejs.org | Installer from nodejs.org | none |
| Git | 2.56.1.windows.1 | Installer from git-scm.com | `xcode-select --install` | GitHub, through `gh` |
| GitHub CLI (`gh`) | 2.106.1 | Installer from cli.github.com | Installer from cli.github.com | GitHub: `gh auth login`, then `gh auth setup-git` |
| Claude Code | 2.1.357 | `irm https://claude.ai/install.ps1 \| iex` | `curl -fsSL https://claude.ai/install.sh \| bash` | Claude subscription |
| Codex CLI | 0.177.1 | `npm install -g @openai/codex` | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` | ChatGPT subscription |
| Antigravity CLI (`agy`) | 1.6.3 | `irm https://antigravity.google/cli/install.ps1 \| iex` | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` | Google account |
| Firebase CLI | 16.0.1 | `npm install -g firebase-tools` | `npm install -g firebase-tools` | Google account that owns the Firebase project: `firebase login` |
| Java (JDK), only for the Firestore rules tests | not recorded, the tests need 21 or newer | Installer from adoptium.net | Installer from adoptium.net | none |

Python is not needed. CI uses Node 22, so that version also works. The macOS install commands for Codex, Antigravity and Claude Code come from each vendor's own README or setup page. Check that page again on moving day.

Then tell Git who you are. Read the current values on the old computer with `git config --global user.name` and `git config --global user.email`, and set the same ones on the new computer. Don't write them in this file.

```bash
git config --global user.name "YOUR NAME"
git config --global user.email "YOUR EMAIL"
```

## 3. Get the code

Clone both repos side by side. `CLAUDE.md` loads the shared rules from `../ai-dev-hq/AGENTS.md`. The pre-push hook also expects this folder to be called `Friplan`, in upper or lower case.

| Repo | Windows folder | Suggested Mac folder |
| --- | --- | --- |
| `khcai2002-coder/ai-dev-hq` | `C:\ai-dev\ai-dev-hq` | `~/ai-dev/ai-dev-hq` |
| `khcai2002-coder/Friplan` | `C:\ai-dev\friplan` | `~/ai-dev/Friplan` |

On a Mac. The ai-dev-hq guide may have cloned some of these already. The commands skip a folder that exists.

```bash
mkdir -p ~/ai-dev && cd ~/ai-dev
[ -d ai-dev-hq ] || git clone https://github.com/khcai2002-coder/ai-dev-hq.git
[ -d Friplan ] || git clone https://github.com/khcai2002-coder/Friplan.git
cd Friplan
npm ci
cp ../ai-dev-hq/templates/v3/hooks/pre-push .git/hooks/pre-push
chmod +x .git/hooks/pre-push
```

Git does not carry these, so repeat them for every new clone:

- **Pre-push hook:** the last two commands above. Without `chmod +x`, a Mac skips the hook.
- **Folder trust:** open Claude Code once in the `Friplan` folder. Accept the trust question, and also accept reading files from outside the folder if it asks. Otherwise the shared rules do not load.

## 4. Settings that live only on the computer

This list is incomplete. The full set of laptop-only settings could not be read on 2026-12-24, so check the old computer before retiring it.

| File or place | What it is for | Copy or recreate |
| --- | --- | --- |
| `.env` | Connects a local build to Firebase. Without it the app runs in demo mode. | Recreate, see section 5 |
| `.git/hooks/pre-push` | Blocks unsafe pushes | Recreate, see section 3 |
| `.claude/settings.local.json`, if there is one | Extra permissions added on this computer only | Read it before retiring the old computer. Add only what you still need on the new one, because it may contain Windows paths. |
| `.logs/` | Prompts, reviews and tool output | Not needed, except the next row |
| `.logs/assets-src/` | Original sticker images, read by `scripts/compress-stickers.ps1` | Copy. The finished stickers are already in `src/assets/stickers/`. |
| `C:\ai-dev\emu-test` | Work folder for the Firestore rules tests | Recreate, see section 8 |
| Firebase deploy configuration (`firebase.json`, `.firebaserc`) | Tells `firebase deploy` what to deploy, and to which project | Not in this repo. Find the copy in use on the old computer, or recreate it. |
| Settings of Claude Code, Codex and Antigravity in the user folder | Permissions and defaults | See the ai-dev-hq guide |

## 5. Secrets

These six values are Firebase web settings. They end up in the public app by design, but still belong in `.env`, not in Git.

| .env key name | Where to get a new value |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase console > Project settings > General > Your apps > web app configuration |
| `VITE_FIREBASE_AUTH_DOMAIN` | same place |
| `VITE_FIREBASE_PROJECT_ID` | same place |
| `VITE_FIREBASE_STORAGE_BUCKET` | same place |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | same place |
| `VITE_FIREBASE_APP_ID` | same place |

Copy `.env.example` to `.env` and fill in all six. The preview site reads its own copy from the repo Variables on GitHub, so it needs no change.

## 6. Scheduled tasks

None. The preview site is built on GitHub when an `m-*` branch is pushed.

## 7. What does not work on macOS yet

- `scripts/compress-stickers.ps1` uses a Windows-only image library. It is needed only when a sticker changes, so port it then.
- The commands in `scripts/rules-test/README.md` are for Windows PowerShell. Section 8 has a Mac version.
- `AGENTS.md` and `GEMINI.md` point to `C:\ai-dev\ai-dev-hq\AGENTS.md`. Codex and Antigravity will not find the shared rules on a Mac until those lines change.
- `.claude/settings.json` allows the writer script under `C:/ai-dev/` through `powershell`, and protects the shared rules by their Windows path. Both need new Mac entries. That change comes from the ai-dev-hq template.
- The shared scripts this project uses, such as `run-writer.ps1` and `sync-v3.ps1`, were written for Windows. The ai-dev-hq guide covers them. Until they are ported, develop Friplan on the Windows laptop.

The app, its build and its unit tests have no Windows-only parts that we know of. CI already runs them on Linux.

## 8. Test after the move

Run these in the `Friplan` folder unless the row says otherwise.

| Check | Command or action | Expected result |
| --- | --- | --- |
| Unit tests | `npm test` | All pass |
| Types | `npm run lint` | No errors |
| Build | `npm run build` | Finishes and creates `dist/` |
| App in demo mode | Without `.env`, run `npm run dev` and open `http://localhost:3000` | The map and the demo login open |
| App with Firebase | With `.env` filled in, restart `npm run dev` and sign in | Your real trips appear |
| Shared rules load | `claude -p "What is the Verification Keyword in your instructions?" --tools ""` | The keyword near the top of `ai-dev-hq/AGENTS.md` |
| Hook installed | `test -x .git/hooks/pre-push && echo ok` | `ok` |
| Firebase sign-in | `firebase projects:list` | The Friplan project is listed. This changes nothing. |
| Firestore rules | Commands below | All cases pass |

Firestore rules tests on a Mac (Java 21 or newer). They use a local emulator and never touch the live project:

```bash
mkdir -p ~/ai-dev/emu-test && cd ~/ai-dev/emu-test
npm init -y && npm i @firebase/rules-unit-testing firebase
cp ../Friplan/scripts/rules-test/rules.test.mjs ../Friplan/firestore.rules .
echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8085,"host":"127.0.0.1"},"ui":{"enabled":false}}}' > firebase.json
npx -y firebase-tools@15 emulators:exec --only firestore --project demo-friplan "node --test rules.test.mjs"
```

Keep `firebase-tools@15` here, even though the installed Firebase CLI is version 16. Version 16 needs Java 25.

## 9. Last step

Take one small real change through the whole path on the new computer: writer, review, push of an `m-*` branch, green CI, preview on the phone, merge. Keep the old computer until that has worked once.
