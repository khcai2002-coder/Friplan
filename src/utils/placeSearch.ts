import { PLACE_SUGGESTIONS, type PlaceSuggestion } from '../data/mockPlaces.ts';

export const MIN_PLACE_SEARCH_LENGTH = 2;
export const MAX_PLACE_SEARCH_RESULTS = 5;
export const PLACE_SEARCH_DEBOUNCE_MS = 400;

/**
 * Pure place search over the built-in prototype place list.
 * Swap this implementation for a real geocoding service later without touching UI components.
 *
 * Rules:
 * - Returns [] for empty queries or queries shorter than 2 non-whitespace characters.
 * - Prioritizes places matching `destination` when provided, then falls back to all places.
 * - Returns at most 5 results.
 */
export function searchPlaces(
  query: string,
  destination?: string
): PlaceSuggestion[] {
  const q = query.trim().toLowerCase();
  if (q.length < MIN_PLACE_SEARCH_LENGTH) {
    return [];
  }

  const dest = (destination ?? '').trim().toLowerCase();
  const matchesQuery = (p: PlaceSuggestion) =>
    p.name.toLowerCase().includes(q) ||
    p.area.toLowerCase().includes(q) ||
    p.cityKeyword.toLowerCase().includes(q);

  if (dest) {
    const cityMatched = PLACE_SUGGESTIONS.filter(
      (p) => p.cityKeyword && dest.includes(p.cityKeyword.toLowerCase())
    );
    const prioritizedPool =
      cityMatched.length > 0
        ? [
            ...cityMatched,
            ...PLACE_SUGGESTIONS.filter((p) => !p.cityKeyword),
            ...PLACE_SUGGESTIONS.filter(
              (p) => p.cityKeyword && !dest.includes(p.cityKeyword.toLowerCase())
            ),
          ]
        : PLACE_SUGGESTIONS;

    return prioritizedPool.filter(matchesQuery).slice(0, MAX_PLACE_SEARCH_RESULTS);
  }

  return PLACE_SUGGESTIONS.filter(matchesQuery).slice(0, MAX_PLACE_SEARCH_RESULTS);
}

/**
 * Determines whether the mobile visual viewport has shrunk enough (< 75% of window.innerHeight)
 * to indicate an on-screen keyboard is open.
 */
export function isMobileKeyboardViewport(
  visualViewportHeight: number,
  innerHeight: number
): boolean {
  if (innerHeight <= 0 || visualViewportHeight <= 0) return false;
  return visualViewportHeight < innerHeight * 0.75;
}
