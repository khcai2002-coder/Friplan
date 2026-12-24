# Firestore access and two-account checks

The app uses the signed-in account's member record for its role on each trip.
The [Firestore rules](../firestore.rules) enforce access even for requests made outside the app.

- **Trips.** Only members can read a trip. The creator must sign in and set `organizerUid` to their own UID. Only that organizer can change the title, destination, start and end dates, day count, status, or album fields. Optional `albumUrl` and `albumLabel` must be strings of at most 500 characters each on creation and update. The label is plain text. The URL must be empty or begin with `http://` or `https://` and contain no whitespace. The organizer UID and invite token stay fixed. Nobody can delete a trip.
- **Members.** Only members can read the roster. The organizer creates their own record with the trip. Friends can join an active trip with its invite or be added by a current member [as a companion](#added-companions). On an active trip, members can change only their own `displayName`. Friends can leave and the organizer can remove them. Both actions require a departure record.
- **Presence.** Members can read `trips/{tripId}/presence/{uid}`. On active trips they can create or update only their own document with exactly one field, `lastSeen`, set to the server timestamp. Nobody can delete it. The visible desk writes on open and at most once per minute. The header counts timestamps within the last 120 seconds. Hidden pages, locked trips and demo mode send no heartbeats.
- **Stops.** Only members can read `trips/{tripId}/items/{itemId}`. While active, members can add stops under their own UID and change either `completed` or `isDayPrimary` alone on any stop. Only the member who added a stop can otherwise edit, confirm or delete it. This restriction also applies to the organizer. The rules require the [stop fields](m-04.md#design-decisions) with their expected types and allow an optional `costName` string of up to 40 characters and an optional boolean `isDayPrimary` (missing means false). Switching the all-days map anchor sets the new stop and clears the previous anchor for that day in one batch. The app lets any member select a confirmed, non-cancelled stop that did not come from a poll. The rules reject extra fields. Both `addedBy` and `createdAt` are immutable. Locked trips allow reads only for stops.
- **Invites.** Anyone signed in can look up a known token. Only the trip organizer can create or delete an invite or update its `tripTitle` string. The app saves a rename and the invite title in one batch. Nobody can list invites.
- **Trip lists.** Accounts can read and write their own `users/{uid}/trips` entries. Only the owner can read, list, replace, edit or delete them. A member adding a companion can create the matching entry in the same batch. These shortcuts grant no trip access or role.
- **Search.** Signed-in users can get `config/search`. Clients cannot list configs or write this document. Set `enabled` to false to hide search or `typing` to false to disable suggestions only. Missing settings default to enabled.
- **Other paths.** All access is denied.

## Standalone costs

Only current members can read or list `trips/{tripId}/costs/{costId}`. On an active trip, members can add costs under their own UID. Only the person who added a cost can edit or delete it while they remain a member. If they leave or are removed, the organizer can edit or delete it while the departure record exists and the person is off the roster.

Each cost requires exactly six fields. The creator’s UID (`addedBy`) and server creation time (`createdAt`) stay fixed. Every create and edit must leave a valid `name` (1–40 characters), `amountMinor` (an integer from 0 to 999,999,999,999 in the currency’s minor units), `currency` (three uppercase letters A–Z) and `day` (0 for before the trip or a whole day from 1 through the current trip length). If the trip gets shorter, editing an out-of-range cost requires moving it to a valid day. Costs attached to stops keep their existing format and permissions.

Locked trips and trips past the return cutoff are read-only. Once trip deletion starts, only the organizer can read and delete costs for cleanup. Nobody can add or edit them during cleanup.

## Added companions

Any current member, including the organizer, can add a friend to an active trip. Both people must still belong to a different trip named by `viaTripId`. That trip may be in history. Neither trip may be deleting.

| Request | Result |
| --- | --- |
| Add a new friend | Copy the friend's name and avatar exactly from the other roster. Include only those two strings, the friend role, server join time, the caller's UID and the other trip ID. |
| Add yourself, a stranger, an existing member or someone who left or was removed | Denied. A departed friend can still use the invite to rejoin and clear their departure record. |
| Add a trip to the friend's list | The same caller must create the membership in this batch. Only the matching trip ID, friend role and server join time are allowed. An existing entry blocks the batch. Membership alone is allowed, but the caller cannot add the entry later. |
| Follow the other trip ID from the roster | The ID grants no access to the other trip, roster or stops. Anyone who knows the ID can already read a published share. Nobody can list shares. |

## Polls

Only trip members can read polls, votes, comments and changes. Members keep read access after the trip locks. Locking blocks all writes, including those by the organizer.

- Members can create immutable `trips/{tripId}/polls/{pollId}` documents with only the [proposal and attribution fields](m-06a.md#design-decisions). The proposer UID must match the caller and creation time must equal server time. The app freezes the current roster length at creation. Rules require that `memberCount` is an integer of at least 1. They cannot verify the roster length because they cannot count the members subcollection.
- Each member can create or replace only their own `votes/{uid}` with exactly `choice` (yes or no) and `votedAt` (server time). Voting ends strictly before the poll reaches 24 hours. The client checks for earlier resolution by majority or impossibility. Rules enforce the deadline alone. Nobody can delete votes.
- Members can add immutable `comments/{cid}` to an existing poll even after voting closes. Only the caller's `authorUid`, a string `authorName`, string `content` of at most 500 characters and server `createdAt` are allowed.
- Only the original proposer can append `trips/{tripId}/polls/{pollId}/changes/{changeId}`. Rules read the parent poll and require its `proposerUid` and the change's `byUid` to match the caller. A `cancel` allows only `kind`, `byUid`, string `byName` and server `createdAt`. An `edit` also requires exactly the proposal fields listed in [the design](m-06c.md#design). Nobody can update or delete a change. The client checks adoption from votes and applies the latest change only to adopted stops. Rules cannot tally votes.

## Memos

Under `trips/{tripId}`, members can read public memos and ticks even after lock. Locking blocks every memo write except deleting one's own private memo. Both memo types require string `text` of at most 200 characters and server `createdAt`, and allow optional string `reminderTime` of at most 40 characters. Extra fields are denied.

- Members create `memos/{memoId}` with their own `createdBy`, an `ownerMode` and a list of up to 20 UID strings in `ownerIds`. Mode `some` requires at least one ID. Rules check types but cannot verify the whole list against the roster. Mode `all` includes every current member and allows an empty list. Only the creator can edit text or delete the memo. An organizer cannot edit or delete another member's memo. Owners and reminders stay fixed.
- Only a member who owns the memo can create or delete their own `memos/{memoId}/done/{uid}`. The only field is `doneAt` set to server time. Updates are denied. Deleting the parent leaves its subcollection in Firestore.
- Only the member matching `uid` can read, create, edit or delete `privateMemos/{uid}/items/{id}`, including when the other caller is the organizer. The only additional field is required boolean `completed`. Creation time stays fixed.

On an active test trip, have organizer A create a memo for B alone. Verify A can read but cannot tick, B can tick and untick only for B, and neither can change owners. Deny 201 characters, empty `some` lists, non-string IDs and 21 owners. Have B create a private memo and deny A both listing and reading it. Lock the trip and verify B can still read both memos and delete the private one but cannot change completion, add memos or remove ticks.

## Manual test

Use two accounts A and B in separate browser sessions on a test project with these rules.
Run the rows in order. For requests the app hides, use the Firestore Rules Playground
with the indicated UID and real test document IDs. Playground writes are simulations.

| # | Action | Expected |
|---|---|---|
| 1 | A creates trips X and Y in the app and copies both invite links. | Allow both batches. A sees both trips. |
| 2 | Before joining, B tries to read `trips/X` or its roster. | Deny both reads. |
| 3 | B opens X's invite link while signed in. Stop at the name form. | Allow the invite lookup. Show X's title and organizer. |
| 4 | B tries to create `trips/X/members/B` with role `organizer` and X's token. | Deny the organizer claim. |
| 5 | B tries the same create with role `friend` and Y's token. | Deny the mismatched invite. |
| 6 | B joins X through X's link as a friend and opens the trip. | Allow joining and reading. Both accounts see B's name. |
| 7 | B tries to change X's title or set its status to `locked`. | Deny both writes. B has no edit or lock button. |
| 8 | A edits X's title and then locks X in Boarding Pass. | Allow both changes. B sees the new title and locked status. |
| 9 | A renames Y. B opens Y's original link before joining. | Allow the batch. Show Y's new title on the name form. |
| 10 | B tries to edit only X's invite `tripTitle` as a friend. | Deny the write. |
| 11 | A tries to change the invite title together with `tripId`, `organizerName` or `createdAt`, or adds a field. | Deny each write. Only a title change is allowed. |
| 12 | A saves an HTTPS album and label on X. B opens it and tries to change either field. | Allow A and open externally for B. Deny both B writes. |
| 13 | A tries a non-string or 501 characters in either field, then a javascript: URL, then clears both with empty strings. | Deny invalid writes. Allow clearing. |

## Stop checks

1. On active trip Y, A adds a pending stop. Before joining Y, B cannot read or list its stops.
   The stop allowlist permits optional `pendingNote` only when `pending == true`. Allow strings up to 120 characters on create and edit. Deny 121 characters, non-strings and notes on confirmed stops. Check that confirming removes the field.
2. B joins Y and adds a confirmed stop. Both sessions show both names and pending states live and after refresh.
3. B edits their stop and toggles completion on A's. Deny B editing A's title, combining a title edit with completion, or deleting A's stop.
4. Allow creates and edits with `costName` omitted, empty or exactly 40 characters. Deny a 41-character name, a number or null. Check that B can toggle completion on A's older stop without adding `costName`, but cannot change its cost name. Deny creates with a forged author or extra field. Deny changing the author or creation timestamp even as A.
5. On B's stop, hide edit and delete controls from organizer A. Deny A's title edits, deletes and combined changes. Allow A to toggle completion or change the day pin separately. Allow B to delete the stop.
6. On locked X, both can list stops. Deny creates, edits, completion changes, pin changes and deletes for both accounts (use a stop created before locking).

In real mode neither account should see a demo role switch on the trip list, desk header or Boarding Pass.

## Presence checks

1. Before B joins Y, deny B reading or writing its presence. After joining, open Y on both phones and check both show 2 online.
2. Hide B for just over two minutes. A should see 1 online. Reopen B and check both show 2 again.
3. Deny B writing A's document, adding fields, supplying a string or future date, or deleting either document. Deny both accounts writing presence on locked X.

## Poll checks

1. On an active test trip, A creates a poll. Deny a forged proposer, extra status field, fractional, zero or negative member count, forged timestamp, edit or deletion. Before joining, B cannot read or write polls, votes or comments.
2. After joining, B can read all four collections and change their own vote while open. Deny writes to A's vote, invalid choices, extra fields, forged timestamps and deletion. Test a poll exactly 24 hours old or older and deny both new and changed votes.
3. Allow a 500-character comment even on an expired poll. Deny 501 characters, a forged author, edits and deletes. Lock the trip and verify both accounts can still read polls, votes and comments but cannot write to any of them.
4. On a fresh active trip, let A edit then cancel an adopted proposal. Verify B sees both changes live. Deny B creating changes, nonmember reads, missing parents, forged UIDs or times, unknown kinds, incomplete edits, extra fields on either kind, updates and deletes. After lock, both members can read changes and neither can append one.

## Two-account map check

On an active trip, have a friend switch between two stops they added on the same day. Verify the organizer sees the new anchor without refreshing. Edit its title, time and coordinates, then reload both phones and verify the edits and anchor persist. Have the organizer select their own stop that day. Have the friend switch back and verify both phones show the new choice. Check that the friend cannot combine a pin change on the organizer's stop with a change to completion, title, author or creation time. Deny non-boolean pins and writes by nonmembers.
