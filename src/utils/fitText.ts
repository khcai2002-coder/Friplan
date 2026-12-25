export interface FitSizeResult {
  fontSize: number;
  shrunk: boolean;
  needsWrap: boolean;
}

const DEFAULT_MIN = 10;
const DEFAULT_STEP = 0.5;

function roundSize(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Picks the largest font size (stepping down from `base` by `step` to `min`)
 * at which a single-line label of width `textWidthAtBase` (measured at `base`)
 * fits within `boxWidth`. If even `min` overflows, returns `min` with `needsWrap: true`.
 */
export function pickFitSize(
  textWidthAtBase: number,
  boxWidth: number,
  base: number,
  min = DEFAULT_MIN,
  step = DEFAULT_STEP,
): FitSizeResult {
  const safeMin = Number.isFinite(min) && min > 0 ? min : DEFAULT_MIN;
  if (!Number.isFinite(base) || base <= 0) {
    return { fontSize: safeMin, shrunk: false, needsWrap: false };
  }
  if (
    !Number.isFinite(textWidthAtBase) ||
    !Number.isFinite(boxWidth) ||
    textWidthAtBase <= 0 ||
    boxWidth <= 0
  ) {
    return { fontSize: base, shrunk: false, needsWrap: false };
  }
  if (textWidthAtBase <= boxWidth) {
    return { fontSize: base, shrunk: false, needsWrap: false };
  }

  const floor = Math.min(safeMin, base);
  const delta = Number.isFinite(step) && step > 0 ? step : DEFAULT_STEP;

  if ((textWidthAtBase * floor) / base > boxWidth) {
    return { fontSize: floor, shrunk: floor < base, needsWrap: true };
  }

  const exactFit = (boxWidth * base) / textWidthAtBase;
  const startStep = Math.max(1, Math.floor((base - exactFit) / delta));
  for (let i = startStep; i <= startStep + 2; i++) {
    const raw = base - i * delta;
    const candidate = raw <= floor ? floor : roundSize(raw);
    if ((textWidthAtBase * candidate) / base <= boxWidth) {
      return { fontSize: candidate, shrunk: candidate < base, needsWrap: false };
    }
    if (candidate <= floor) break;
  }

  return { fontSize: floor, shrunk: floor < base, needsWrap: true };
}
