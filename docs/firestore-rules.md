# Firestore access and two-account checks

The app uses the signed-in account's member record for its role on each trip.
The [Firestore rules](../firestore.rules) enforce access even for requests made outside the app.

- **Trips.** Only members can read a trip. The creator must sign in and set `organizerUid` to their own UID. Only that organizer can change the title, destination, start and end dates, day count or status. The organizer UID and invite token stay fixed. Nobody can delete a trip.
- **Members.** Only members can read the roster. Each person creates their own record. The organizer must create theirs in the same batch as the trip. A friend needs a current invite for that exact trip. Members can change only their own `displayName`. Nobody can delete a member.
- **Invites.** Anyone signed in can look up a known token. Only the trip organizer can create or delete an invite or update its `tripTitle` string. The app saves a rename and the invite title in one batch. Nobody can list invites.
- **Trip lists.** Each account alone can read and write its own `users/{uid}/trips` entries. These shortcuts grant no trip access or role.
- **Other paths.** All access is denied.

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

In real mode neither account should see a demo role switch on the trip list, desk header or Boarding Pass.
