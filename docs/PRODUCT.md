# Friplan: product

A mobile-first trip planner for a small group of friends who plan one trip together.
Invite only. Free services only: no paid APIs, no secret or paid API keys, no billing account.

This page describes what the app does today, in short. Where [spec.md](spec.md) (the original brief) or an older milestone file says otherwise, this page is newer.
History and detail: [taskbook](taskbook-v2.md), [design batch](m-06e.md), [budget data](e8.md), [receipt](e9.md), [companions](e7c.md), [languages](e10.md).

## The desk
The map fills the screen. Four paper objects sit around it and enlarge when tapped:

| Object | Holds |
| --- | --- |
| Boarding pass | Trips: switch, create, edit, delete, history, companions |
| Memo | Public and private to-dos, pending items to confirm or vote on |
| Receipt | Costs per day and totals per currency |
| Notebook | The itinerary, page per day plus an all-days page |

Changing the day in the notebook, on the map or on the receipt moves the others (the receipt's 行前 page has no map day).
Anything other members should see must sync to them, not only show on one device.

## Trips and people
- One trip, one country. The organizer edits title, place, dates and the album link.
- Join by invite link, or a current member adds someone from another shared trip (they join at once and may leave). Someone who left or was removed can only come back with the invite link.
- The organizer cannot leave, only end or delete. Delete removes the trip for everyone and kills the public link. Another member's private memos can only be cleared by that member's app, the next time they sign in.
- When someone leaves or is removed, their stops, public to-dos and costs stay, marked 已离开; the organizer manages those. Their private memos are deleted by their own app; cast votes stay.
- A trip that is ended or past its return date is read-only and never reopened. The organizer can delete it.
- Shortening a trip hides the stops and costs on removed days. The warning before it counts stops only. Extending brings untouched ones back.

## Stops
- Any member adds stops. Only the adder edits or deletes one (the organizer only after the adder left). Deleting moves it to 搁置的计划.
- Any member can pick a day's main pin (⭐) from its confirmed stops that did not come from a vote.
- Nine categories: airport, hotel, transit, food, show, sight, shopping, museum, other.
- 待确认 creates a to-do for the adder. Ticking it confirms the stop; a tick cannot be undone. Confirming the stop in its edit page also completes the to-do, which stays shown as done only until the app is reloaded.
- 24-hour vote: settles at a majority or after 24 hours.
- 搁置的计划 (shelved) holds deleted, voted down, cancelled and out-of-date-range stops. No permanent delete. Restoring keeps the place fixed and makes the restorer the adder.

## Memo
- Add with Enter. Swipe left to delete an unfinished to-do you added (the organizer can for a member who left). Ticked to-dos and 待确认 ones cannot be swiped away.
- Order: 待确认, 待投票, only mine, mine with others, others; done at the bottom.
- Reminders show in the app while it is open. No push notifications.

## Receipt
- Pages: 全部, 行前, Day 1…N. Totals are one per currency and never converted.
- Each cost is stored once. A stop's cost appears on its day; other costs can be added directly to a day or 行前.
- Decimals follow the currency. No splitting, payer or settle-up.

## Sharing and offline
- Active trip: Share gives the organizer the invite link; others are told to ask the organizer. History: the organizer can publish a read-only itinerary (no costs, notes, memos or names).
- Offline: the app shell, fonts, visited cover images, viewed map tiles and demo trips. Signed-in trip data needs a connection. No bulk map download.

## Languages
- ⚙ offers 简体中文, 繁體中文, English, Bahasa Melayu, 日本語, 한국어, ไทย. Today map labels, number and currency-name formatting and the picker itself switch; the rest of the interface is not translated yet.
- What users typed is never translated.

## Planned, not on main yet
- The full interface in all seven languages.
- Public launch on Firebase Hosting (free plan).
