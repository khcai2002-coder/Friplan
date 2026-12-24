# Friplan: product

A mobile-first trip planner for a small group of friends who plan one trip together.
Invite only. Free services only: no paid APIs, no built-in API keys, no billing account.

This page is the current behaviour in short. Where [spec.md](spec.md) (the original brief) or an older milestone file says otherwise, this page is newer.
History and detail: [taskbook](taskbook-v2.md), [design batch](m-06e.md), [budget data](e8.md), [receipt](e9.md), [companions](e7c.md).

## The desk
The map fills the screen. Four paper objects sit around it and enlarge when tapped:

| Object | Holds |
| --- | --- |
| Boarding pass | Trips: switch, create, edit, delete, history, companions |
| Memo | Public and private to-dos, pending items to confirm or vote on |
| Receipt | Costs per day and totals per currency |
| Notebook | The itinerary, page per day plus an all-days page |

Changing the day in the notebook or on the map moves the others.
Anything other members should see must sync to them, not only show on one device.

## Trips and people
- One trip, one country. The organizer edits title, place and dates.
- Join by invite link, or a current member adds someone from another shared trip (they join at once and may leave).
- The organizer cannot leave, only end or delete. Delete removes everything for everyone and kills the public link.
- When someone leaves or is removed, their stops, public to-dos and costs stay, marked 已离开; the organizer manages those. Their private memos are deleted; cast votes stay.
- A trip that is ended or past its return date is read-only and never reopened. The organizer can delete it.
- Shortening a trip warns once, then hides the stops and costs on removed days. Extending brings untouched ones back.

## Stops
- Any member adds stops. Only the adder edits or deletes one (the organizer only after the adder left).
- Any member can pick a day's main pin (⭐).
- Nine categories: airport, hotel, transit, food, show, sight, shopping, museum, other.
- 待确认 creates a to-do for the adder; ticking it confirms the stop, and the reverse.
- 24-hour vote: settles at a majority or after 24 hours.
- 搁置的计划 (shelved) holds deleted, voted down, cancelled and out-of-date-range stops. No permanent delete. Restoring keeps the place fixed and makes the restorer the adder.

## Memo
- Add with Enter. Swipe left to delete (adder only).
- Order: 待确认, 待投票, only mine, mine with others, others; done at the bottom.
- Reminders show in the app while it is open. No push notifications.

## Receipt
- Pages: 全部, 行前, Day 1…N. Totals are one per currency and never converted.
- Each cost is stored once. A stop's cost appears on its day; other costs can be added directly to a day or 行前.
- Decimals follow the currency. No splitting, payer or settle-up.

## Sharing and offline
- Active trip: Share gives the invite link. History: the organizer can publish a read-only itinerary (no costs, notes, memos or names).
- Previously opened trips and viewed map tiles work offline. No bulk map download.

## Planned, not on main yet
- Seven languages (简体中文, 繁體中文, English, Bahasa Melayu, 日本語, 한국어, ไทย): interface and map labels switch, user content does not.
- Public launch on Firebase Hosting (free plan).
