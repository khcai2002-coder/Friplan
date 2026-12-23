# Bundle size on m-04e

The build exceeds the 4,000,000-byte target. A clean Vite build at a53fe63 emitted 13,792,863 bytes. The revised build emits 23,651,374 bytes across all files in dist. Sliced Fontsource styles ship more total glyph data and Unicode range CSS. Browsers can fetch individual WOFF2 slices as needed. Small fonts also stay external to avoid downloading them inside the entry CSS.

## Estimated cold transfer

Decimal kB, rounded. Each row starts with an empty cache.

| Mobile view | JS including workers | CSS | Fonts | Total |
| --- | ---: | ---: | ---: | ---: |
| Real login | 173 | 241 | 915 | 1,330 |
| Signed-in trip with map | 772 | 252 | 1,009 | 2,032 |
| Demo login | 137 | 241 | 1,005 | 1,384 |
| Demo trip with map | 595 | 252 | 978 | 1,824 |

Estimates use Node gzip on built JS and CSS and raw WOFF2 sizes. The entry JS fell from 1,011,740 to 427,446 bytes uncompressed. Auth and Firebase core load only in real mode. Firestore and trip services load after sign-in. MapLibre already loaded dynamically. Its CSS now loads with the map. Trip rows include the worker once.

I matched server-rendered mobile markup, text, placeholders and font classes to Fontsource Unicode ranges, counting each matching file once. Real login uses the signed-out form. Both trip rows use the Lisbon demo content as a sample, including marker text. Real rows include the session check. Estimates span 28 to 31 font files. Hidden elements, fallback fonts, actual trip text and cached assets can change requests. Edge failed to complete the browser check, so these are estimates. Images, HTML, tiles, map style and API traffic are excluded from transfer estimates.

## Font audit

The theme in src/index.css and Tailwind classes in src use every imported weight. No family or weight was removed.

- Noto Sans SC uses default 400, medium 500, semibold 600 and bold 700.
- Noto Serif SC uses 600 for the EditorialImage fallback in NotebookDecor and 700 for headings.
- JetBrains Mono uses 400, 500 and 600. Bold requests also match the heaviest available face.
- The signature stack keeps Caveat 700, Zen Kurenaido 400 and Long Cang 400.

## Owner choices

WOFF2 files total 19,585,140 bytes. The largest groups are Noto Sans SC (9.76 MB), Noto Serif SC (6.48 MB) and Long Cang (3.22 MB).

- Keep the current typography and budget for cold transfer separately from deployment size.
- Dropping Long Cang would save about 3.22 MB plus CSS and change handwritten Chinese. Keeping only Sans 400 and Serif 700 within the Noto families would save about 10.57 MB plus CSS and change weight rendering.
- For a strict 4 MB build, consider device Chinese fonts and remove the corresponding range CSS. Check typography on target phones first. Without font binaries the build is still 4,066,234 bytes, including 715,236 bytes of entry CSS. Recompressing the three covers (611,093 bytes) can provide additional room.

Other large files include MapLibre JS (1,124,945 bytes), its worker (524,620), Firestore (460,258) and entry JS (427,446). Loading these in stages changes transfer timing. All remain in dist.

## Owner decision (2026-12-18)

Option (a): keep all fonts and the current typography. The size target changes from "built app under 4 MB" to **first-load transfer of about 2 MB or less** (login about 1.3 MB, trip with map about 2.0 MB today). `dist` stays large on disk by design.

Constraint for m-05 (offline): the service worker must NOT precache all font slices. It caches only the slices a phone actually fetched (runtime caching), plus the app shell, map style and viewed tiles.

## Boarding pass artwork (m-06r)

The three WebP slices in `src/assets/images/ticket/` total 33,080 bytes. The ticket UI will use `ticket-top.webp` (11,800 bytes), `ticket-mid.webp` (8,960 bytes) and `ticket-bot.webp` (12,320 bytes). The URL map has no consumer in this run, so these files add no first-load transfer yet.
