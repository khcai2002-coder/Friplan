# Firestore rules tests (manual, not part of CI)

23 cases against `firestore.rules` in the local Firestore emulator (demo project id, never touches the live project).
Needs JDK 21+ and network once (the emulator jar is cached by firebase-tools). Run outside the repo so no packages are added here:

```powershell
mkdir C:\ai-dev\emu-test; cd C:\ai-dev\emu-test
npm init -y; npm i @firebase/rules-unit-testing firebase
copy C:\ai-dev\friplan\scripts\rules-test\rules.test.mjs .
copy C:\ai-dev\friplan\firestore.rules .
'{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8085,"host":"127.0.0.1"},"ui":{"enabled":false}}}' | Set-Content firebase.json
$env:JAVA_TOOL_OPTIONS='-Xmx300m'
npx -y firebase-tools@15 emulators:exec --only firestore --project demo-friplan "node --test rules.test.mjs"
```
firebase-tools 16 needs JDK 25, so pin version 15. The history-by-date boundary at 12:00 UTC cannot be tested live (the emulator uses the real clock); it is covered by unit tests in `src/utils/tripRules.test.ts`.
