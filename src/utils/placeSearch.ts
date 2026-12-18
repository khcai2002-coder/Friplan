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
