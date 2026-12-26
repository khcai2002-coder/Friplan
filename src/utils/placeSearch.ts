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

export interface HideDeskCardsInput {
  inputFocused: boolean;
  viewportHeight: number;
  innerHeight: number;
  activeTextEntry?: boolean;
}

export function shouldHideDeskCards({
  inputFocused,
  viewportHeight,
  innerHeight,
  activeTextEntry = inputFocused,
}: HideDeskCardsInput): boolean {
  const keyboardViewportOpen = isMobileKeyboardViewport(viewportHeight, innerHeight);
  return inputFocused || (keyboardViewportOpen && activeTextEntry);
}
