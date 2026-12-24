# Firestore access review for m-06l

This is a manual review matrix for `firestore.rules`. No emulator was run.
Each cell lists the **only** actors allowed. A dash denies everyone. All other actors, operations, paths and invalid payloads are denied. "Member" includes the organizer while on the roster. "Owner" means the signed-in user whose UID is in the path.

- **Active** includes the return day and lasts until noon UTC the following day unless locked earlier. Missing, malformed or impossible return dates do not trigger history. The departure countdown still uses local time.
- **History** starts immediately on lock or at 12:00 UTC the day after return (36 hours after 00:00 UTC on the return date). The client and Firestore use the same instant in every time zone. Neither ending permits extending the dates, changing the album, renaming or reopening.
- **Deleting** overrides either state. Only the organizer retains membership access. Private cleanup and the departed user's own departure record have separate rules.
- A **departed** author has a departure record and no current membership. A missing member alone grants no management rights.

## Trips, links and indexes

| Operation | Active | History | Deleting |
| --- | --- | --- | --- |
| Read existing trip, roster, presence, stops, public memos and ticks, polls and children | Member | Member | Organizer on roster |
| Edit title, destination, dates, days, valid album URL or label | Organizer | — | — |
| Change active to locked, optionally setting endedAt to server time | Organizer | — | — |
| Set endedAt alone, change organizer, reopen, or set any other status | — | — | — |
| Set only deleting to true, removing any public share in the same batch | Organizer | Organizer | — |
| Clear deleting or combine it with edits | — | — | — |
| Delete trip after share removal | — | — | Organizer |
| Get invite by token | Signed in | Signed in | Signed in if still present |
| List invites | — | — | — |
| Create matching invite on existing trip or edit only its title | Organizer | — | — |
| Delete invite | Organizer | Organizer when starting deletion | Organizer |
| Get public share by ID | Anyone | Anyone | Anyone if still present |
| List public shares | — | — | — |
| Create or replace valid public share | — | Organizer | — |
| Delete public share | Organizer | Organizer | Organizer |
| Read, list, update or delete users/{uid}/trips pointers, including after trip deletion | Owner | Owner | Owner |
| Create a pointer | Owner or member adding that companion to this trip in the same batch | Owner | Owner |
| Get config/search | Signed in | Signed in | Signed in |
| List or write search config | — | — | — |

A signed-in creator can create a trip with their own organizer UID and a valid album, without a deletion flag. Only that creator can create their organizer membership in the initial batch. The initial invite must match the trip token. A signed-in get of a missing trip returns a missing snapshot so the client can distinguish deletion from denied access. No existing trip fields are exposed by this check.

A share requires exactly title and destination (strings up to 120 characters), startDate and endDate (YYYY-MM-DD), daysCount (integer 1–60), items (list of up to 400), and updatedAt (server time). Rules cannot loop over the list. The client and exact-key test restrict each stop to day, time, title, location and category. A custom organizer client could put other data inside that list. Publishing is explicit.

## Membership and departures

| Operation | Active | History | Deleting |
| --- | --- | --- | --- |
| Join as friend with matching invite, no departure record left after batch | Joining user | — | — |
| [Add a companion](firestore-rules.md#added-companions) from another shared trip, with no departure record here | Member | — | — |
| Change only own displayName | Member | — | — |
| Change another name, role or any other member field | — | — | — |
| Delete friend membership and create matching departure record together | Friend themself or organizer | — | — |
| Remove organizer, fake a departure, or write only one half of a departure | — | — | — |
| Read departure record | Member or owner | Member or owner | Organizer or owner |
| Update departure record | — | — | — |
| Delete own departure record when recreating membership with invite | Rejoining user | — | — |
| Delete departure records or friend memberships for cleanup | — | — | Organizer |
| Delete organizer membership with trip in final batch | — | — | Organizer |

Departure records require exactly displayName (string up to 40 characters), avatarBg (string), removedAt (server time) and by (caller's UID). The rules check membership before and both documents after the batch. Rejoining restores normal author rights. Leaving preserves public content, costs, prior ticks and votes.

## Shared content and private cleanup

| Operation | Active | History | Deleting |
| --- | --- | --- | --- |
| Create or refresh own presence with server time | Member | — | — |
| Create a valid stop as self | Member | — | — |
| Edit stop fields, costs, pending confirmation or shelve a stop | Adder or organizer for departed adder | — | — |
| Change only completed or only isDayPrimary | Member | — | — |
| Change addedBy | Restoring member only (see below) | — | — |
| Change createdAt or restoredFrom | — | — | — |
| Delete stop | — | — | Organizer |
| Create valid public memo as self | Member | — | — |
| Edit public memo text only | Author or organizer for departed author | — | — |
| Delete public memo | Author or organizer for departed author | — | Organizer |
| Create or delete own done tick | Assigned member or any member for all | — | Organizer may delete |
| Update a tick or tick for another user | — | — | — |
| Create poll or comment as self | Member | — | — |
| Append edit or cancel change with caller as byUid | Proposer or organizer for departed proposer | — | — |
| Create or update own yes/no vote before 24 hours | Member | — | — |
| Change another vote, vote late, or update poll, change or comment | — | — | — |
| Delete presence, any done tick, poll, vote, comment or change for cleanup | — | — | Organizer |
| Create or update private memo, preserving creation time | Member who owns it | — | — |
| Get or list private items | Owner with membership or departure record | Owner with membership or departure record | Owner with organizer membership or departure record |
| Delete private items | Owner with membership or departure record | Owner with departure record | Owner with departure record |
| Access another person's private items, including as organizer | — | — | — |

After the trip disappears, only the private item's owner can get, list or delete it. Current members, including the organizer, cannot delete private items during history or deletion. A departure record still allows its owner to finish cleanup. No client can clean another person's private data or pointer.

## Shelved plans (m-06q)

All writes below need current membership on an active trip. History and deletion block them. The organizer can still hard-delete stops and polls during trip cleanup.

| Case | Expected result |
| --- | --- |
| Set boolean `shelved` on an ordinary stop | Adder or organizer for a departed adder may shelve it. |
| Clear or remove `shelved: true`, or move an out-of-range stop back into the trip | Any member may restore it on day 1 through daysCount. The caller becomes addedBy. Location, lat, lng, createdAt and restoredFrom stay fixed, including for the original adder. |
| Change only completed or only isDayPrimary | Allowed for members. |
| Save a restored stop without changes or star it again | The adder can save an unchanged edit. Any member can set `isDayPrimary` to true, even when already true. |
| Create `items/restored-P` without `restoredFrom` or `polls/revive-P` without `revivedFrom` | Denied. Both IDs are reserved for writes with a valid source. |
| Create an ordinary stop from poll P | The source poll must exist in this trip. Require item ID `restored-P`, restoredFrom `poll-P`, valid day and caller as addedBy. |
| Revive poll P | The source poll must exist in this trip. Require ID `revive-P`, revivedFrom `P`, caller as proposer and server creation time. Only the successful creator casts the initial yes vote. |
| Change location, latitude or longitude when reviving P | Denied. All three must match the original poll document. |
| Reschedule a revival on a 31-day trip | Days 0 and 99 are denied. Day 31 with a new title and time is allowed. Details and cost may also change. |
| Retry a fixed-ID creation | Poll updates are denied. Item updates that change `createdAt` or `restoredFrom` are denied. |

The client derives failed votes, cancellations and out-of-range days. Rules check source existence and IDs for new documents and require a day from 1 through `daysCount`. They compare a revival's place with the source poll. They do not replay votes or edit history to verify eligibility or the latest place of an adopted stop.

## Interruption checks

| Check | Expected outcome |
| --- | --- |
| Interrupt before the first deletion batch commits | No partial revocation. Retry from the original state. |
| Interrupt after marking deleting | The invite and share disappeared in the same batch. Other members lose access. The organizer can still find the trip. |
| Interrupt during nested cleanup | Retry reads server pages of up to 400, deleting children before parents. Missing links are harmless. |
| Interrupt during organizer cleanup | Organizer membership and trip disappear together. The pointer remains until the organizer's private items have been cleared under the missing-trip rule. |
| Trip missing or denied with confirmed departure | Owner clears private items first and pointer last. A changed pointer stops stale cleanup. |
| Trip readable, denied without departure, or server check fails | Keep pointer and private data. A later load can retry. |
| Leave voluntarily | Commit the departure record, membership removal and up to 398 private deletes together. Recheck for remaining items, drain them and delete the pointer last. A changed departure record stops stale cleanup. Rejoining also clears old private items before removing the departure record. |

Rules cannot enumerate descendants or force a client to finish cleanup. The client traverses existing parents. Ticks below a memo already deleted before cleanup cannot be discovered by that traversal and lose roster access with the trip. Other users' private cleanup depends on their clients running after sign-in.
