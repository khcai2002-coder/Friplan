# Taskbook: Friplan 旅伴纪 (revision 2.1, FINAL: owner-confirmed 2026-12-16)

Workflow: v3 | Flags: sensitive=yes, hard=no | Repo: none yet | UI prototype: https://github.com/khcai2002-coder/friplan-prototype @ `e807f8a` (branch `main`)

## Rev 2.3 addendum (owner decisions, 2026-12-19/20, after m-06b)

Status: PR 14 (m-06b, shared to-dos) is merged; PR 15 (m-06c, memo hub) is open and waits for its rules deploy. Friplan is paused until the market-bot work is done. The UI redesign below is **not built yet**: it is the **pre-launch design batch** (Milestone m-06e), done with the generated asset images, after m-06d and before m-07.

**Cancelled:** the packing list (行李清单) and wish list (心愿清单) of the 2026-12-18 addendum. The memo already has public/private, owners and ticking, so they would only be renamed to-dos. A memo **tag filter** (e.g. 行李, 心愿) is an optional later idea, not planned.

**Milestone map after m-06b:** m-06c = memo hub (待确认 note, polls inside the memo with a red badge, edit/cancel of adopted stops; PR 15). m-06d = only the memo reminder as a date+time picker. m-06e = the pre-launch design batch below. Then m-07.

**Superseded:** "Mobile bottom deck stays TWO rows" (Rev 2.1 addendum). Polls are no longer shown outside the memo (m-06c). The poll creator cannot close a poll early (it settles by majority or at 24 h).

### Confirmed UI redesign (owner said 对 to each; mockup images are in the project chat)

**Planner (minimal lined-notebook page)**
- No all-days page: it opens on Day 1; ‹ › arrows and swipe move between days; ✕ top right returns to the map; no "Friplan" title.
- Each stop: ⏰ time plus a status tag (待确认 amber, 待投票 blue, none when confirmed); 📍 place; a row "添加人：name" with the adder's avatar and the category sticker icon at the far right; ruled note lines.
- On the right of the time row: ⭐ ✏ 🗑. ⭐ = this stop is the day's pin on the main map (one per day, default the first stop). ✏ opens the add page prefilled (adder only). 🗑 asks for confirmation (adder only).
- Empty day: a faded row "--:-- 待添加" with no buttons, adder or category; tap opens the add page. Bottom padding so the + button never covers the last row.
- Tap 待投票 opens the vote page; tap 待确认 jumps to that to-do in the memo.

**Vote page** (same style): stop content; 赞同 / 反对 buttons with counts and voter avatars; 评论 list (avatar, name, text); comment input at the bottom; title "投票 · 剩 N 小时". No early close by the creator; it settles by majority or at 24 h.

**Add / edit page**: title 新增行程 / 编辑行程 (no "DAY"). Rows: Day picker (fill style, lists Day 1..N, default = the day page you came from; editing can move a stop to another day) left of ⏰ 选择时间 (system time picker); 📍 搜索地点 with a magnifier and a pin button that opens the map to pick a point; category row (6 icons 景点/美食/购物/交通/住宿/其他, horizontal swipe); 添加人：我; note lines; one cost row: 金额 | currency pill (shows the code such as JPY or MYR; tap searches by Chinese or English country, currency name or code) | 项目; 待确认 toggle with the field "要确认什么？"; buttons 加入行程 (solid) and 24 小时投票 (outline).

**Memo / to-do (notepad style)**
- 公开 | 私密 switch. Rows: checkbox, text, completer avatars, n/total; only assignees tick.
- No + button: a bottom input row with a ⏰ reminder (system date+time picker, optional) and the assignee picker (one, several, all) on the right. Add with a left swipe of the input row or the Enter key.
- An unticked item deletes with a left swipe (confirm; adder only).
- The reminder shows as small grey "⏰ 12/21 09:00" under the text, red when overdue.
- Tap a 待确认 tag: opens the planner on that day with the linked stop flashing.
- No "Friplan" header.

**Mobile layout (replaces the two-row bottom deck)**: full-screen map; the four paper objects peek from the corners or edges (tilted is fine, labels readable, peek area at least a finger wide, tap target at least 44 px). Tap slides out the full object in about 0.25 s with a slight bounce; tap the map or swipe down closes. The memo's red number badge sits on its peeking edge.

## Rev 2.2 addendum (owner decisions, 2026-12-17/18, before m-04)

- **待确认 (pending) stops**: m-04 stores each stop's `pending` flag and who added it (`addedBy`). Confirmed stops create no to-do. In m-06b a pending stop becomes a **public to-do owned by whoever added it**. Public to-dos can have one, several or all owners; everyone sees them, only owners can tick (enforced in Firestore rules).
- **Search language**: search works with input in any language regardless of UI language. Known limit: Photon and Nominatim return local or English names, so Chinese input mainly finds Chinese-speaking regions.
- **m-04 scope additions (owner feedback)**: map-search add-stop and planner "加景点" use one form (the planner one); a searchable list of all currencies; the old hand-drawn pin-picker is replaced by the real map; stops sync between members through Firestore.

## Rev 2.1 addendum (owner decisions, 2026-12-16 evening)

- **Mobile bottom deck stays TWO rows** (owner design requirement, overrides the single-row dock below): four paper objects stacked in two rows at the bottom edge, as in the current AI Studio prototype. Tap targets at least 44px. Everything else about the dock (summaries, drawers open above it) is unchanged.
- **Header**: keep the live line "N人在线 · 离线可用已同步" (presence stays; needs light Firestore presence writes, check Spark quota in m-03/m-04). **Remove the "+ 邀请" button** from the header; invite stays inside the Boarding Pass hub.

## What changed in revision 2.1 (owner feedback on preview, confirmed 2026-12-16)

- **No day tabs.** The 全部天数 map is the home view. Tapping a day sticker (or that day's route) on it opens that day's view (its map and planner page). A floating **"返回全部天数" button** appears in a day view and returns to the all-days map. The planner notebook keeps its own Day 1/Day 2 side tabs for quick jumps (same day view).
- **Public memos are multi-person checklists**: every member ticks their own completion; each memo shows who has completed (avatars + "2/4 人完成"). Private memos stay single-checkbox and visible only to the owner.
- **Mobile bottom dock (owner, 2026-12-16, Ref 4 `design-ref-4-mobile-dock.png`; layout is TWO rows, see addendum)**: on phones the four objects are NOT edge tabs; they sit in a **bottom navigation deck** of four paper-object tabs (tilted boarding-pass ticket, receipt with zigzag edge, yellow memo with clip, spiral planner), each with an English title, Chinese label and live summary (登机牌 LIS · 12天, 预算 ¥33k + 人均 ¥8.2k, 备忘录 3/5 完成, 日程 Day 1–7). Tapping a tab opens its drawer above the dock. The map fills the rest, zoom buttons sit above the dock. Dock tabs at least 44px tall and wide enough to tap. **Desktop (owner, 2026-12-16)**: the map is the full-bleed background under a slim header; the four objects (Boarding Pass top-left, Receipt bottom-left, Memo top-right, Planner bottom-right) **float on top of the map**, slightly tilted, each with a "点击展开…" caption, zoom buttons bottom-centre, compass and map attribution kept clear of the objects. No side columns or frame around the map.
- **Design polish target = Ref 3** (`design-ref-3-desktop-mobile.jpg`): desktop = full-bleed map with the four objects floating on it (see Desktop above); mobile = see the next bullet (bottom dock). Tap targets still at least 40px.

## What changed vs revision 1

- Screens: old P2–P5 tabbed pages and bottom nav are replaced by one **desk workspace** (map canvas + four corner objects + expanding drawers). P1 trip list and the pure-share preview stay.
- Budget: **total and per-person both shown, with a toggle** (owner decision 2026-12-16, overrides "totals only"). Display only, no payer/ledger/settlement.
- Pure share: explicit **allowlist** of fields (fixes the prototype leaking `bookingNote`, creator names).
- Per-stop photos: **removed**.
- Map (revised 2026-12-16): **live vector map** with MapLibre GL + OpenFreeMap (keyless, no account, $0), custom paper-style theme, pins from real `lat`/`lng`. Replaces the painted-image approach. Offline = cached viewed tiles + auto-generated route diagram. See "Map approach".
- Prototype clean-up moved into m-01 (unused packages, lock file, fonts, assets, tap sizes).
- Poll rule and rounding rules rewritten so they are testable (integer money, frozen member count).
- m-06 split into m-06a / m-06b. Example tables updated.

## Design references (owner-approved)

- Ref 1: `design-ref-1-prototype-desk.png` (basis of the current prototype: painted parchment map, four corner objects).
- Ref 2: `design-ref-2-desk-street-map.png` (owner also happy with it; same desk idea, street-accurate watercolor-style map).
- Ref 3 (added 2026-12-16): `design-ref-3-desktop-mobile.jpg` (desktop and mobile web mockups; the target look. Adopt: compass on the map, tape on cards, numbered stickers, trip-detail popover on the map, the bottom dock on mobile (Ref 4 is the mobile reference). Do not adopt: browser/phone chrome, "邀请好友" in the header (invite stays in the boarding-pass hub), ticket/booking amounts in the popover).
- Adopt from Ref 2:
  1. **Compact mobile header** with logo, "里斯本 7日", member avatars and "已同步" (fixes the missing trip title on mobile).
  2. ~~Day tabs~~ **Dropped in rev 2.1**: no tab row; use the all-days map plus the "返回全部天数" button (see above).
  3. **Mobile dock tabs show a live summary**: 登机牌 · LIS, 备忘录 · 3/5 (done/total), 预算 · ¥33k + 人均 ¥8.2k (matches the total/per-person decision), 日程 · Day 1–7.
  4. **Captions on desktop corner objects** ("点击展开…") for discoverability; mobile relies on the summary chips.
  5. **Zoom buttons** (+ / −) kept near the bottom, at least 40px, not covered by corner tabs.
  6. Place stickers with a short label under the icon; stop popover keeps title, time, status "已确认", Google Maps link.
- Do NOT adopt from Ref 2: search icon, settings icon, ticket price / "门票已购" in the popover (booking info).
- Note: Ref 2's look (street layout under a paper/watercolor-style palette) is reachable with the live vector map; a true watercolor texture is not (see "Map approach").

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

## Milestone m-01: Clean scaffold + P1 + desk shell (mock data) + phone preview link

- **Goal**: Create the clean repo from the prototype and deliver P1 and the desk workspace shell (live map with mock `lat`/`lng` pins, four collapsed corner objects) on mock data, on a phone-checkable preview link.
- **Covers**: F2, F3 (shell), F4 (mock)
- **Acceptance (owner, on phone)**:
  1. Open the preview link: P1 shows active and archived stubs; tap one to open the desk workspace.
  2. A real street map (paper-style colors) fills the screen (no day tabs), with zoom buttons and a bottom dock of four paper-object tabs showing summaries (登机牌 · LIS, 备忘录 · 3/5, 预算 · total + 人均, 日程 · Day 1–n); compact header shows title/avatars/已同步. All buttons at least 40px.
  3. Coordinator audit report: packages list, no API keys, no server code; network requests only to OpenFreeMap tiles/style and Firebase (none yet) plus Google Maps links; fonts self-hosted.
- **Tasks**:
  1. Record prototype commit; scaffold Vite + React from it. Remove `@google/genai`, `express`, `dotenv`, `motion`, `tsx` if unused, `server.js` clean script and `metadata.json` Gemini capability. Add lock file and a `test` script; fix `esbuild` peer conflict.
  2. Delete `public/assets/aistudio/` screenshots, `photo` data, spot photos, all painted map images (`map_parchment_*`, `map_preview_*`). Convert cover images to WebP (≤300 KB each). Self-host fonts.
  3. Add `maplibre-gl`; replace the painted-image map with a MapLibre map on OpenFreeMap tiles using our own paper-style JSON hosted with the app; keep the sticker pins, dashed day routes and camera focus, fed by mock `lat`/`lng`. Test Chinese labels (glyph coverage/size) and report.
  4. Import P1 and the desk shell (`TravelDeskWorkspace`, `DeskHeader`, corner cards collapsed) with mock data.
  5. Publish a non-production preview link.
- **Allowed files/areas**: coordinator to set. Imported prototype files do not count toward the ~400-line cap; only new/changed lines count (owner decision 2026-12-16).
- **Depends on**: none
- **Needs owner approval**: final package list incl. `maplibre-gl`.

## Milestone m-02: Expanded drawers, modals and pure-share preview (mock data)

- **Goal**: Corner objects expand into Boarding Pass hub, Receipt, Memo wall, Planner notebook; add/edit item and create-trip modals; pure-share preview.
- **Covers**: F3, F5, F6, F7 (UI), F8 (UI), F9 (UI), F10 (UI)
- **Acceptance (owner, on phone)**:
  1. Tap each corner object: it expands over a dimmed map; × / Esc / backdrop closes it.
  2. In Receipt, toggle 总价 / 人均 and switch currency; footer reads "仅供估算，不作分账"; there is no "who paid" anywhere.
  3. "+ 加景点" opens the 3×3 picker; tapping the map drops the pin; no photo field; "+ 新建行程" shows both date pickers.
  4. Boarding-pass hub "纯行程只读预览" shows only schedule, locations and totals (no album, no names).
- **Tasks**: import drawers (split `DeskModuleDrawers.tsx` into one file per drawer), modals, preview; remove `photo`/`bookingNote`; build the pure-share allowlist function with a unit test that fails if an extra field appears.
- **Depends on**: m-01
- **Needs owner approval**: none

## Milestone m-03: Firebase Auth, trip creation and invite join

- **Goal**: Real login, trips, invite join and roles replace the demo role switcher.
- **Covers**: F1, F2 (real)
- **Acceptance (owner, on phone)**:
  1. Sign in (Google or Email/Password), create a trip, reopen the browser, see it on P1.
  2. Open the invite link on a second account: joins automatically and lands in the workspace.
  3. Organizer sees edit/lock controls; friend does not.
- **Example table (inclusive trip duration)**: unchanged from revision 1 (5 rows: 5-day, same-day, 2026 Feb, 2028 leap Feb, return before departure = error).
- **Tasks**: `firebase` SDK via `.env` / GitHub Secrets; Auth; date helper + tests; invite flow; `firestore.rules` (member read, organizer-only trip edits, no strangers; rule: user is a member or presents the invite token). Restrict the Firebase API key to the app domain.
- **Depends on**: m-02
- **Needs owner approval**: package `firebase`; hosting target (Firebase Hosting vs Cloudflare Pages).

## Milestone m-04: Real items, check-in, planner and album link

- **Goal**: Items CRUD, shared check-in, planner notebook and album link on Firestore.
- **Covers**: F5, F6, F7 (items only), F9 album link
- **Acceptance (owner, on phone)**:
  1. Search "Ramiro Lisbon", pick a result: a pin appears and the add-stop form opens already filled (name, place, category guess); save with a cost and a Xiaohongshu/Instagram link in the notes; refresh; it persists; the link opens externally. Also add one stop by tapping the map instead.
  2. Stamp a stop as visited (pin popover or planner circle) as organizer and as friend; the other phone shows it after refresh.
  3. Save an album URL; the hub's album button opens it.
- **Example table (check-in and next stop)**: as revision 1 (rows for 0/3, 1/3, out-of-order 2/3, 3/3, locked = no change).
- **Tasks**: Firestore items + listener; check-in + next-stop selector + URL auto-linker with tests; modal wiring; rules block writes when locked; place search client (Photon typing-time suggestions with 3-character minimum, 400 ms debounce and request cancel; Nominatim on Enter/button; shared rate limiter, IndexedDB result cache, attribution text, `config/search.enabled` and `config/search.typing` kill switches, Photon-failure fallback to submit-only), result list, preview pin, auto-open prefilled form; `guessCategory()` helper with tests (table below).
- **Example table (place search helpers)**:

| Input | Expected | Why |
| :--- | :--- | :--- |
| Result `amenity=restaurant` | 餐饮 | Food places |
| Result `tourism=hotel` | 住宿 | Stay |
| Result `aeroway=aerodrome` | 机场 | Airport |
| Result `railway=station` or `highway=bus_stop` | 交通 | Transit |
| Result `amenity=cafe` | 咖啡馆 | Cafe |
| Result `tourism=attraction` or `tourism=museum` | 景点 | Sights |
| Result `shop=*` | 购物 | Shopping |
| Unknown class/type | 其他 | Safe default |
| Second Nominatim search within 1 second | Delayed or rejected by the limiter; no second request in that second | Nominatim rate limit |
| Typing `Ram`, then `Rami`, `Ramir` within 400 ms of each key | One Photon request for the last text only; earlier ones cancelled | Debounce + cancel |
| Typing `Ra` (2 characters) | No request | 3-character minimum |
| Photon returns HTTP 429 or fails | No error shown; typing stays quiet and Enter/button uses Nominatim | Photon may throttle |
| `config/search.typing = false` | No Photon request while typing; Enter/button still works | Remote off switch (typing only) |
| Result with only a Chinese query (Photon has no Chinese option) | Results still shown, in local/English names | Known limitation |
| Same query repeated | Served from cache; no network request | Policy: cache results |
| `config/search.enabled = false` | Search box hidden; tap-to-place only | Remote off switch |
| Query submitted empty or under 3 characters | No request (typing or Enter) | Avoid wasteful calls |
- **Depends on**: m-03

## Milestone m-05: Live map polish, offline map, budget totals and per-person

- **Goal**: Map driven by real items with offline behavior; budget receipt with totals and per-person toggle.
- **Covers**: F4, F7, F11 (map offline)
- **Acceptance (owner, on phone)**:
  1. 全部天数 shows one anchor stop per day; tapping a day sticker switches to that day; a "返回全部天数" button returns to the all-days map; in a day view, pins and dashed route follow the stop order with check-in stamps; "fit to stops" frames them.
  2. "打开 Google 地图" opens an external route for that day.
  3. Open a trip online and browse the map, then switch to airplane mode and reopen: the tiles you already viewed still show; areas not viewed fall back to the auto-drawn route diagram + planner list, never a blank screen.
  4. Receipt: two currencies are summed separately; 人均 toggle shows total ÷ members per currency.
- **Example table (money, integer minor units)**:

| Input | Expected | Why |
| :--- | :--- | :--- |
| `MYR 50`, `MYR 120` | `MYR 170` | Same currency sums; integers hide `.00` |
| `myr 50`, `MYR 30`, `JPY 2000` | `MYR 80`, `JPY 2000` | Codes uppercased, grouped |
| `EUR 12.50`, `EUR 10.26` | `EUR 22.76` | Inputs have at most 2 decimals; sum in cents |
| `EUR 10.255` | Validation error | More than 2 decimals not allowed |
| Empty or `0` cost | Shows nothing; no blank group | Free activity |
| `-20` | Validation error | No negative costs |
| 4 members, `EUR 480` | Per person `EUR 120` | Display only |
| 3 members, `EUR 100` | Per person `EUR 33.33` | Round half-up to 2 decimals |
| 2 members, `EUR 0.05` | Per person `EUR 0.03` | 0.025 rounds half-up |
| 1 member | Per person equals total | Minimum 1 |

- **Tasks**: map fed by Firestore items (pins from `lat`/`lng`, camera focus, fit-to-stops, non-overlapping labels); tap-to-place pin; Google Maps link builder; service worker caching of viewed tiles + style/glyphs/app shell; tile-error detection that switches to the auto-drawn route diagram (projection from `lat`/`lng`, unit-tested); money helpers + tests (all rows); 44px/40px tap-size pass.
- **Depends on**: m-04
- **Needs owner approval**: none expected (`maplibre-gl` approved in m-01).

## Milestone m-06a: 24-hour polls and comments

- **Goal**: Polls and comments in the planner (讨论 tab) with computed status.
- **Covers**: F8
- **Acceptance (owner, on phone)**:
  1. Create a poll, comment, refresh; countdown and comment persist.
  2. Approve until strictly more than half of the poll's frozen member count: poll shows 已采纳 and the item appears in the planner and map.
  3. Oppose until a majority becomes impossible: poll shows 已结束 (未通过) immediately.
- **Example table (strict majority; member count frozen at poll creation)**:

| Members / yes / no / elapsed | Expected | Why |
| :--- | :--- | :--- |
| 4 / 2 / 0 / 1h | 投票中 | Needs 3 |
| 4 / 3 / 0 / 2h | 已采纳 | 3 > 4/2 |
| 5 / 3 / 1 / 5h | 已采纳 | Needs 3 |
| 5 / 1 / 3 / 3h | 已结束 (未通过) | Max yes = 2 < 3 |
| 4 / 1 / 2 / 4h | 已结束 (未通过) | Max yes = 1 + 1 remaining = 2 < 3 |
| 5 / 2 / 2 / >=24h | 已结束 (超时) | Window expired |
| Vote changed while open | Status recomputed immediately | Allowed before resolution only |
| Member joins after poll creation | Threshold unchanged | Count frozen at creation |

- **Tasks**: pure `evaluatePoll(poll, now)` with tests for all rows (rewrites the prototype's rule, which closes only when `no >= threshold`); Firestore polls/comments store only votes and a created time; status derived on read; an adopted poll appears as a timeline item by derivation (no second write, so no duplicates); rules allow one vote per member and no edits after lock.
- **Depends on**: m-05

## Milestone m-06b: Public and private memos

- **Goal**: Memo wall with strict privacy.
- **Covers**: F9
- **Acceptance (owner, on phone)**:
  1. Add a public memo; you and a friend each tick it from your own accounts: both avatars show, the count reads "2/4 人完成", and ticking does not change the other person's tick.
  2. Add a private memo; a friend's account cannot see it.
- **Example table (public memo completion)**:

| Members (4) ticked | Shown | Why |
| :--- | :--- | :--- |
| none | `0/4 人完成` | No avatars |
| 小林, 木 | `2/4 人完成` + 2 avatars | Each tick is per member |
| 小林 ticks twice (tick, untick) | `0/4 人完成` | Untick removes only own tick |
| a member tries to tick for someone else | rejected | Rules: doc id must equal `auth.uid` |
- **Tasks**: public memos in the trip; per-member completion docs `memos/{id}/done/{uid}` (create/delete only when doc id == `request.auth.uid`; members read all); private memos in `privateMemos/{uid}/items`; rules `request.auth.uid == uid`; rules tests with the Firebase emulator.
- **CANCELLED 2026-12-20 (see Rev 2.3): the packing list and wish list below are not built.** Original text: **Owner additions (2026-12-18, build with m-06b, not before)**: a **packing list (行李清单)** and a **wish list (心愿清单)**, and nothing else new on that wall. Packing list: shared trip checklist, members add items and tick them (rules in the same style as memos). Wish list: shared places or things the group would like to do; members add and can later turn a wish into a stop (m-04 form). Past travel companions at trip creation (see m-04f note) also lands here.
- **Depends on**: m-06a

## Milestone m-06d: Memo reminder time picker

- **Goal**: The memo reminder is chosen with a picker, never typed.
- **Acceptance (owner, on phone)**: 1. The reminder field opens the phone's own date and time picker; nothing can be typed. 2. It can be cleared (no reminder). 3. The reminder shows as small grey "⏰ 12/21 09:00" under the memo text and turns red when overdue. 4. Demo mode behaves the same.
- **Tasks**: replace the free-text reminder field with a native `datetime-local` input; store an ISO string; validate it in the converters and in the rules (`reminderTime` a string or absent); tests for formatting and overdue.
- **Depends on**: m-06c

## Milestone m-06e: Pre-launch design batch (UI redesign + asset images)

- **Goal**: Apply the confirmed Rev 2.3 UI redesign (planner, vote page, add/edit page, memo/to-do, mobile corner layout) together with the generated asset images.
- **Process**: for each screen the owner first gets an image-generation prompt, generates the preview, and changes are made against that image (owner rule 2026-12-20).
- **Acceptance (owner, on phone)**: each screen matches its confirmed mockup in the Rev 2.3 list; mobile objects peek from the corners with the 0.25 s slide-out; the memo badge sits on the peeking edge; tap targets at least 44 px.
- **Tasks**: split after the mockups and assets exist (suggested: planner and vote page, add/edit page, memo/to-do, mobile layout, assets); rules changes only where a screen needs new data.
- **Depends on**: m-06d
- **Needs**: the asset images and the owner's mockups.

## Milestone m-07: Lock, pure-itinerary share, offline cache, release

- **Goal**: Organizer lock, allowlisted share link, offline reading, deploy.
- **Covers**: F10, F11
- **Acceptance (owner, on phone)**:
  1. Lock in the hub: trip moves to 历史已锁定归档; edit, add, vote, check-in are disabled everywhere.
  2. Copy the share link, open it logged out: schedule, locations, totals only. No album link, notes, names, memos, per-person amounts.
  3. Online then airplane mode: opened trips still load, with the iPhone "添加到主屏幕" tip.
- **Tasks**: lock flow + rules rejecting post-lock writes; snapshot generator with explicit allowlist and a test that fails on any extra key; `persistentLocalCache`, service worker for shell and images; owner sign-off before production deploy.
- **Depends on**: m-06b
- **Needs owner approval**: production deployment.

## Milestone m-08 (LATER, optional): Map extras

- Options after the MVP, each needs the owner's go-ahead: (a) "保存此行程离线地图" area download, only after the OpenFreeMap maintainer agrees (browser cannot set a unique User-Agent; limit 3,000 tiles / 50 MB per download); (b) self-hosted PMTiles extract per trip as a fallback if OpenFreeMap becomes unreliable; (c) a heavier watercolor-texture skin; (d) hand-painted AI map images as decoration only.

## Open questions

- [m-03] Hosting: Firebase Hosting (owner accepted 2026-12-16; confirm in m-03).
- [m-01] Chinese map labels: glyph coverage/size for the custom paper style is unverified; m-01 reports the result and the fallback (OpenFreeMap's own fonts).

Decided 2026-12-16 (evening): place search is a hybrid, Photon while typing and Nominatim on Enter/button (owner OK); the mobile deck hides while a text box is focused or the keyboard is open (verified on a real phone). Earlier: taskbook revision 2 confirmed by owner ("确认"); per-person amount is shown in the app only, never on the public share link; OpenFreeMap has no SLA and that is accepted (fallback = self-hosted PMTiles file, m-08 b); place search is included with auto-open of the prefilled form.

- **Deferred to m-06b (owner, 2026-12-18)**: when creating a trip, pick past travel companions from a saved list and add them directly (no invite link needed). Invite link stays for new people; it is shown on the Boarding Pass hub main view (organizer), not in the edit form (m-04f).
- **Size target (owner, 2026-12-18)**: the "built app under 4 MB" line is replaced by "first-load transfer of about 2 MB or less" (see `docs/bundle-size.md`). Fonts are kept; Chinese font slices are cached at runtime only (m-05 must not precache them all).
