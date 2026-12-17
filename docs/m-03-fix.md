# m-03 FIX 1 (owner preview feedback, 2026-12-17)

Owner words (translated): (1) picking Malaysia always defaults to Penang and there is no other city option; add a city or place field. (2) Switching the destination to Thailand does not move the map. (3) I sent an invite for trip "k, Thailand" but the invite screen showed another title ("penang play"); after joining the info was correct.

## Cause found
- (3) `invites/{token}.tripTitle` is written once at trip creation and never updated when the organizer renames the trip. Friends see the stale title.
- (1)(2) Destination is one free-text string; the map only moves for a short list of presets in `DESTINATION_PRESETS`, and a country with no preset never moves the map. The edit form maps a country to a default city.

## Fix scope (this PR only)
A. **Invite title sync**: `updateTripFields` also updates `invites/{inviteToken}.tripTitle` in the same batch when the title changes. `firestore.rules`: allow `update` on invites only for the trip organizer and only changing `tripTitle` (tripId, organizerName, createdAt unchanged). Update `docs/firestore-rules.md` (new allow case + deny case).
B. **Country + city/place fields**: in `CreateTripModal` and the Boarding Pass edit form, replace the single destination box with a 国家/地区 select (all countries/regions covered by the existing country rules plus the usual Asia/Europe/Americas/Oceania travel destinations, Chinese names, searchable by typing if cheap) and an optional 城市/地点 text box (free text, max 40 chars). Stored in `destination` as `国家 · 城市` (existing format; country alone = no city). Choosing a country must NOT fill in a default city.
C. **Map follows the destination**: add a country-level preset (centre + zoom about 5) for every country in the select; if the city text matches an existing city preset use that, otherwise show the country view. A real city search (geocoding) comes in m-04 with the place-search client; do NOT call any network service in this fix. Changing the destination in the edit form must move the map.

Later milestones (not in this fix): add-stop form unification and place/address search (m-04), currency search list (m-04), memo owners multi-select (m-06b).
