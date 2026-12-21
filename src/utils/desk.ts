export function deskSelection(daysCount: number, stops: { day: number }[], selected: number | 'all') {
  // A shortened trip can still have stops beyond its new end date.
  const count = Math.max(1, daysCount, ...stops.map(stop => stop.day));
  const availableDays = Array.from({ length: count }, (_, index) => index + 1);
  const day = selected !== 'all' && availableDays.includes(selected) ? selected : 'all';
  return { availableDays, day } as const;
}

type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

export function cornerTransform(card: Rect, panel: Rect) {
  const x = card.left - panel.left + (card.width - panel.width) / 2;
  const y = card.top - panel.top + (card.height - panel.height) / 2;
  return `translate(${x}px, ${y}px) scale(${card.width / panel.width}, ${card.height / panel.height})`;
}
