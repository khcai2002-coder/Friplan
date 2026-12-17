# Friplan SPEC (from taskbook rev 2.1 FINAL; milestones and rev 2.1 addendum are in docs/taskbook-v2.md)

## Rev 2.1 addendum (owner decisions, 2026-12-16 evening)

- **Mobile bottom deck stays TWO rows** (owner design requirement, overrides the single-row dock below): four paper objects stacked in two rows at the bottom edge, as in the current AI Studio prototype. Tap targets at least 44px. Everything else about the dock (summaries, drawers open above it) is unchanged.
- **Header**: keep the live line "N人在线 · 离线可用已同步" (presence stays; needs light Firestore presence writes, check Spark quota in m-03/m-04). **Remove the "+ 邀请" button** from the header; invite stays inside the Boarding Pass hub.
## SPEC (becomes docs/spec.md)

- **Users**: Owner + 3–6 travel companions (synced accounts, shared trip data). Friends can view, vote, comment, add stops/items, and toggle check-ins. Only the organizer edits main trip details and locks. Memos are public (shows completer) or private ("仅自己可见"). After the trip ends, anyone with the pure-itinerary link can view a read-only schedule without signing in.
- **Problem**: Planning trips with friends has no single shared record; owner wants a clean rebuild of an earlier travel-planning app.
- **Done (phone-verifiable)**:
  1. Invited friends can view, vote, comment, add stops, check in; only the organizer edits trip details and locks.
  2. One map canvas shows all stops (by day), with check-in state; four corner objects open boarding-pass hub, budget receipt, memo wall, and planner notebook.
  3. Budget shows per-currency totals and a per-person view (toggle); memos work public/private.
  4. Opened trips and the map stay readable offline.
  5. Organizer locks the trip; a share link shows a read-only, privacy-stripped itinerary.
- **Constraints**:
  - Strictly $0: no paid APIs, no credit card or Cloud Billing, subscriptions only (Google AI Pro, ChatGPT Plus, Claude Pro).
  - Mobile-first web app (390px primary), responsive on desktop. Owner mostly on phone; 8 GB Windows laptop.
  - Tap targets at least 44px (min 40px for dense map controls). Text contrast at least 4.5:1.
  - Privacy: no passport/ID numbers or booking references stored. No open stranger signup. No secrets in code (`.env` / GitHub Secrets). No production deploy without owner approval.
  - External network calls allowed: Firebase, OpenFreeMap map tiles (no key), place search with no key: Photon `photon.komoot.io` while typing and Nominatim on Enter/search button, and Google Maps **links** opened by the user. Nothing else; fonts self-hosted. No API key may exist in the code except the Firebase web config.
  - Total built app size target under 4 MB (no bundled map images; MapLibre about 0.2 MB gzipped).
- **Features**:
  - **MUST**
    - **F1 Login & invite join**: Google Sign-In + Email/Password only. Create trip with departure/return dates (inclusive day count). Invite link auto-joins signed-in friends.
    - **F2 P1 ticket-stub trip list**: active and locked-archive stubs, as in prototype.
    - **F3 Desk workspace shell**: map canvas that opens on 全部天数 (no day tab row); tapping a day sticker opens that day's view and a **"返回全部天数"** button returns; zoom/pan/reset, four corner objects (Boarding Pass, Receipt, Memo Pad, Planner). On mobile the four objects form a bottom dock (see Mobile bottom dock); a slim header shows trip title, day count and countdown.
    - **F4 Live map + pins**: MapLibre GL map using OpenFreeMap vector tiles and our own paper-style JSON (cream land, soft blue water, sage parks, hand-lettered labels), hosted with the app. Stop pins as die-cut stickers (category icon, number, check-in stamp), dashed route per day, "打开 Google 地图" link. Pins from `lat`/`lng` (exact). Day filter, zoom, fit-to-stops. **Offline**: service worker caches tiles the user has already viewed; if tiles cannot load, the map switches to an auto-drawn route diagram (stops projected from `lat`/`lng`) plus the planner list. Required attribution shown on the map.
    - **F5 Stop detail + check-in**: tapping a pin (single-day view) opens a note popover: title, time, category, location, cost, notes (auto-linked Xiaohongshu/Instagram URLs), "打卡盖章" toggle, edit (organizer, unlocked). In "全部天数" view tapping a day sticker opens that day; the "返回全部天数" button goes back. Planner notebook lists the same stops with check-in circles.
    - **F6 Place search + Add/Edit item** (owner decision 2026-12-16: search while typing, hybrid): a search box on the map. **While typing** (3 or more characters, 400 ms pause, previous request cancelled) suggestions come from **Photon** (`photon.komoot.io`, keyless, $0). **Enter or the search button** sends one **Nominatim** request instead (the only service whose policy covers a deliberate search; Nominatim never sees typing-time requests). Up to 5 results listed (name + address). Tapping a result drops a preview pin, moves the camera, and **automatically opens the add-stop form prefilled** (name, `lat`/`lng`, category guess, day = current day). Cancel removes the preview pin. Fallback: tap the map to drop a pin and open the same form. Form: 3×3 icon picker (9 categories), location name, confirmed/tentative toggle, plain 备注. No photo field. Search rules (Nominatim policy read 2026-12-16; Photon README read 2026-12-16): Photon is "reasonable use", may be throttled or banned, no availability guarantee, no Chinese language option (names come back local/English); one shared limiter for the whole app (typing at most 1 request per 400 ms and 3 per 2 seconds; Nominatim at most 1 per second); no personal data sent; browser sends a valid Referer; results cached on our side (IndexedDB); "© OpenStreetMap contributors" shown with results; remote switches `config/search.enabled` (all search) and `config/search.typing` (typing-time Photon only) in Firestore so either can be turned off without an app update; when Photon is off, throttled (HTTP 429) or failing, the box silently falls back to submit-only Nominatim; when all search is off or failing, the form falls back to tap-to-place.
    - **F7 Budget receipt**: per-currency totals (3-letter code), category rows, itemised list, **toggle 总价 / 人均**. Footer "仅供估算，不作分账". Per-person = currency total ÷ current member count, display only.
    - **F8 24-hour polls & comments**: in the planner notebook (讨论 tab). Strict-majority adoption, early close when majority impossible, 24h expiry. Poll status is computed from votes, not stored.
    - **F9 Public & private memos**: memo wall with public and private tabs. **Public**: any member can add; **each member ticks their own completion**, and every memo shows who completed it (avatars + "2/4 人完成", count over current members). **Private**: single checkbox, only the owner sees it.
    - **F10 Trip lock & pure-itinerary share**: organizer-only lock in the boarding-pass hub; share link from an allowlisted snapshot.
    - **F11 Offline**: app shell, map images and previously opened trips cached for offline read. iPhone "添加到主屏幕" tip.
  - **LATER** (excluded): "保存此行程离线地图" area download (needs maintainer OK, see Map approach), watercolor-texture skin, self-hosted PMTiles fallback, photo upload, SMS login, accountless trip codes, in-app notifications, language switcher, native app, expense splitting/settlement.
- **Screens and Flow** (all UI text Simplified Chinese; warm paper-craft scrapbook style):
  - **P1 登录与行程列表**: login; active and archived stubs; "+ 新建行程"; invite link join.
  - **Desk workspace** (one screen after opening a trip): header strip, map canvas, four corner objects, day filter, zoom controls. Corner objects expand into overlays over a dimmed map; close with ×, Esc or backdrop.
    - Boarding Pass hub: trip summary, members, switch role (demo only, removed when real auth lands), invite link, back to list, pure-share preview + copy link, album link, lock (organizer).
    - Receipt: day filter, currency toggle, 总价/人均 toggle, itemised rows (tap focuses that stop), "+ 添加预算项".
    - Memo wall: 公开待办 (per-member tick, completer avatars, 完成人数) / 仅自己可见 (single checkbox), add note.
    - Planner notebook: 每日行程与手记 and 讨论与24h投票 modes, page flip, quick day jump, "+ 加景点", check-in, edit.
  - **Pure share preview**: read-only public view.
- **Data**:
  - Trips, items (each with required `lat`/`lng`), polls, comments, public memos, check-in state -> Firestore (Spark, `asia-southeast1`) + IndexedDB offline cache. Members read; members add items/polls/comments/memos and toggle check-in; only the organizer edits main fields and locks.
  - Money stored as integer minor units (e.g. cents) with a 3-letter currency code. Inputs allow at most 2 decimals.
  - Private memos -> user-scoped subcollection; only the owner reads/writes.
  - `publicShares/{token}` snapshot, created at share time, allowlist only: trip title, destination, dates, day count, per item: day, time, title, location name, category, cost+currency; per-currency totals (no per-person). **Excluded**: albumUrl, notes/booking notes, creator names, member list, memos, polls, check-in names, .
  - Album: only an external Drive/Photos URL on the trip.
  - Removed fields: `ItineraryItem.photo`, `bookingNote`, `mapX`, `mapY`, `Trip.mapImage`. Notes field is plain "备注" with hint "不要填写订单号/证件号".
- **Target Runtime / Hosting**: React + Vite static app, Firebase Auth + Firestore (Spark). Hosting decided in m-03 (Firebase Hosting or Cloudflare Pages). Do NOT enable Cloud Storage, Cloud Functions, SQL Connect, Email Link sign-in.
- **Out of Scope**: native app; photo/video upload; open registration; SMS OTP; payment, splitting, settlement or ledger of who paid.
- **Costs**: None ($0).


## Map approach (owner: "live map for any destination, no built-in API key")

Verified 2026-12-16 from openfreemap.org (page text, not tested in a build):
- No account, no API key, no cookies. Public instance has no limit on map views or requests. Commercial use allowed. MIT-licensed, self-hostable, weekly planet PMTiles available. Attribution required ("OpenFreeMap © OpenMapTiles Data from OpenStreetMap"; MapLibre adds it).
- Custom styles allowed, but the modified style JSON must be hosted by us.
- Only caching-related rule: **offline downloads** capped at 3,000 tiles and 50 MB per download, max 4 parallel requests, unique User-Agent, user-started; anything larger: ask the maintainer. Browser cache of tiles the user is viewing is not a download feature.
- No SLA or support. Funded by donations/sponsors (donation optional).

| Option | Key/account | Cost | Any destination | Offline | Pin accuracy | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenFreeMap + MapLibre + our paper style** | None | $0 | Yes, live | Cached viewed tiles; bounded area download only within caps | Exact (`lat`/`lng`) | **MVP** |
| Self-hosted PMTiles extract per trip (same OpenMapTiles data) | None | $0 (static hosting) | After a laptop script per trip | Full | Exact | LATER fallback if OpenFreeMap stops or caps bite |
| Painted AI image per trip | None | $0 + Google AI Pro quota | Only if generated by hand | Yes | Approximate only | Dropped from MVP |
| OpenStreetMap public raster tiles | None | $0 | Yes | **Forbidden** (policy bans bulk/offline) | Exact | Rejected |
| Stadia/Stamen Watercolor, Protomaps API, MapTiler | **Account + API key** | Free tiers unverified | Yes | Unverified | Exact | Rejected (owner: no key) |

Limits to state honestly:
- Look: a vector style can be "paper-craft": flat cream/blue/sage palette, soft edges, hand-lettered labels, paper grain overlay. It cannot be a true Stamen-style watercolor texture.
- Labels: a custom hand-lettered font needs glyph files we host. Chinese labels need CJK glyph ranges (large) or fall back to OpenFreeMap's own fonts. **Unverified**: CJK label coverage and size; test in m-01.
- Offline: MVP only caches tiles already viewed (service worker). A browser cannot set a custom User-Agent, so a bulk "save offline map" button needs the maintainer's OK; deferred.
- Availability: no SLA. Swap path = same OpenMapTiles schema on a self-hosted PMTiles file.
- Place search (rev 2.1, owner 2026-12-16): hybrid. Photon for typing-time suggestions, Nominatim only on Enter/search button. Policies read 2026-12-16; Photon has no SLA, so typing can be switched off remotely and falls back to submit-only.

