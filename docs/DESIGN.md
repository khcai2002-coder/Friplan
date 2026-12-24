# Friplan: design

A warm paper scrapbook on a live map. Tokens live in [`src/index.css`](../src/index.css) (`@theme`); ticket styles in [`ticket.css`](../src/components/desk/boardingPass/ticket.css). Use them instead of new colours or fonts.

## Look
- Cream and kraft paper, terracotta accent, espresso text, sage and soft water blue.
- Fonts are self-hosted: Noto Serif SC for headings, Noto Sans SC for text, JetBrains Mono for amounts.
- Objects look like the real thing: ticket, lined spiral notebook, sticky note, thermal receipt with zigzag edges.
- Category stickers have no white background; overlapping pins stack in place, earlier on top.
- Paper texture and decoration may be small images; text and layout are code.

## Layout
- Desktop layout from 1024px wide: boarding pass top left, memo top right, receipt bottom left, notebook bottom right.
- Phone: the four objects are mostly off-screen and tilted, each showing only a title and an easy tap. The map stays clear.
- Search is centred at the top of the map; zoom and reset are bottom centre.
- Enlarged receipt: same paper size on every page; title and totals stay put, only the list scrolls.
- The enlarged ticket and history share the memo popup's backdrop.

## Behaviour
- Tap an object to enlarge it; ✕, Esc or the backdrop closes.
- One small grey hint line inside the paper, only for gestures that are not obvious.
- Text inputs show only a caret: no focus frame.
- Destructive actions ask first and name what will be lost.
- New controls: tap targets at least 44px (40px for dense map controls). A few existing ones are smaller, such as the receipt page dots (32px). Text contrast at least 4.5:1.
- Respect reduced motion.

## Changing a screen
A new or reworked screen gets an approved mockup or clickable preview (phone and desktop) before app code.
Then check it with the [verify skill](../.agents/skills/verify/SKILL.md).
