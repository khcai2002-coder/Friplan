# e7c: add past companions (real accounts)

Flags: `sensitive` (Firestore security rules, real user data). Writer: Codex. Reviewers: agy (Gemini) per task, then a final review by agy and a second final review by Claude (Codex wrote the milestone). Branch `m-06u`. Source: owner decisions via the coordinator, 2026-12-24, approved preview "登机牌预览".

## Goal
The ⊕ button on the boarding pass works for real accounts: pick people from an earlier shared trip, they become members at once (no invite link), and see the trip on their own devices.

## Acceptance criteria (owner checks on the phone with two real accounts)
1. Open edit on a trip, tap ⊕, the list shows only people who share another trip with me and are not already in this trip nor have left it. Pick one or more, 保存: they appear on the ticket for everyone, and the new member sees the trip in their own ticket stack without doing anything.
2. Any member (not only the organizer) can add past companions. Title, place and dates stay organizer only. Finished trips cannot add anyone.
3. ⊖: the organizer can remove anyone except self, a member can remove only self. A person who left or was removed is not offered again in ⊕ and the rules refuse adding them (they can rejoin with an invite link as today).
4. A stranger, a former member of the earlier trip, or a person from someone else's trip can never be added, even with a hand-made request.

## Decisions (do not re-open)
- An added companion joins at once and can leave any time (existing leave flow).
- Evidence of "shared an earlier trip" is the trip id `viaTripId` written on the new member document. The rules check that both the adder and the companion are current members of that other trip (`via != this trip`, via not deleting) and that the copied name and avatar equal the companion's member document in that trip.
- Added members get `role: 'friend'`. Existing "已离开" (departed) decisions hold: anyone with a `removedMembers` record cannot be added by anyone else.
- One companion per write batch (Firestore rules limit document reads per batch).

## Data contract (shared by the rules, the client and the tests)
Batch per companion (all or nothing):
- `trips/{T}/members/{uid}` create with exactly these keys: `displayName` (string, equal to the companion's `displayName` in trip `viaTripId`), `role: 'friend'`, `avatarBg` (string, equal to the one in trip `viaTripId`), `joinedAt` (server time), `addedBy` (the adder's uid), `viaTripId` (string, id of another trip).
- `users/{uid}/trips/{T}` create (or overwrite) with exactly `tripId` (= T), `role: 'friend'`, `joinedAt` (server time): the companion's own trip list entry, written by the adder in the same batch.

## Tasks
- A: Firestore rules + rules tests (emulator test file) + rules docs. Controller runs the emulator.
- B: client: batch write, picker data (`id`, `viaTripId`), ⊕ enabled in real mode, result messages, unit tests, docs line in `m-06e.md`.
