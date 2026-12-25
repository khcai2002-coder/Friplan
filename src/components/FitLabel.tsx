import { useLayoutEffect, useRef } from 'react';
import { useT } from '../i18n';
import { pickFitSize } from '../utils/fitText';

function measureSingleLineWidth(el: HTMLElement, scale: number): number {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rangeWidth = range.getBoundingClientRect().width;
  const scrollOverflow = el.scrollWidth > el.clientWidth ? el.scrollWidth * scale : 0;
  return Math.max(rangeWidth, scrollOverflow);
}

export function FitLabel({
  text,
  lang,
  minPx = 10,
  stepPx = 0.5,
  className = '',
}: {
  text: string;
  lang?: string;
  minPx?: number;
  stepPx?: number;
  className?: string;
}) {
  const { locale } = useT();
  const ref = useRef<HTMLSpanElement>(null);
  const effectiveLang = lang ?? locale;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let disposed = false;
    let lastWidth = -1;
    let lastHeight = -1;

    const fit = () => {
      if (disposed) return;
      el.style.fontSize = '';
      el.style.whiteSpace = 'nowrap';
      el.style.overflowWrap = '';
      el.style.hyphens = '';

      const boxWidth = el.getBoundingClientRect().width;
      if (!Number.isFinite(boxWidth) || boxWidth <= 0) {
        el.style.whiteSpace = '';
        lastWidth = 0;
        lastHeight = 0;
        return;
      }

      const base = parseFloat(getComputedStyle(el).fontSize);
      if (!Number.isFinite(base) || base <= 0) {
        el.style.whiteSpace = '';
        return;
      }

      const scale = el.offsetWidth > 0 ? boxWidth / el.offsetWidth : 1;
      const textWidth = measureSingleLineWidth(el, scale);
      const effectiveMin = Math.min(minPx, base);
      const safeStep = Number.isFinite(stepPx) && stepPx > 0 ? stepPx : 0.5;
      let { fontSize, shrunk, needsWrap } = pickFitSize(textWidth, boxWidth, base, effectiveMin, safeStep);

      const overflows = () =>
        measureSingleLineWidth(el, scale) > boxWidth + 0.1 || el.scrollWidth > el.clientWidth;

      // Verify in live DOM because kerning and hinting are not strictly linear across font sizes.
      if (shrunk || needsWrap) {
        el.style.fontSize = `${fontSize}px`;
        while (overflows() && fontSize > effectiveMin) {
          fontSize = Math.max(effectiveMin, Math.round((fontSize - safeStep) * 10000) / 10000);
          el.style.fontSize = `${fontSize}px`;
        }
        needsWrap = overflows();
        shrunk = fontSize < base;
      }

      if (needsWrap) {
        el.style.fontSize = shrunk ? `${effectiveMin}px` : '';
        el.style.whiteSpace = 'normal';
        el.style.overflowWrap = 'anywhere';
        el.style.hyphens = 'auto';
      } else if (shrunk) {
        el.style.fontSize = `${fontSize}px`;
        el.style.whiteSpace = 'nowrap';
        el.style.overflowWrap = '';
        el.style.hyphens = '';
      } else {
        el.style.fontSize = '';
        el.style.whiteSpace = '';
        el.style.overflowWrap = '';
        el.style.hyphens = '';
      }

      const rect = el.getBoundingClientRect();
      lastWidth = rect.width;
      lastHeight = rect.height;
    };

    fit();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const rect = el.getBoundingClientRect();
            if (Math.abs(rect.width - lastWidth) <= 0.25 && Math.abs(rect.height - lastHeight) <= 0.25) {
              return;
            }
            fit();
          })
        : null;
    observer?.observe(el);
    window.addEventListener('resize', fit);
    const fonts = document.fonts;
    fonts?.addEventListener('loadingdone', fit);
    void fonts?.ready.then(fit);

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', fit);
      fonts?.removeEventListener('loadingdone', fit);
    };
  }, [text, effectiveLang, minPx, stepPx]);

  return (
    <span
      ref={ref}
      lang={effectiveLang}
      className={`block w-full min-w-0 text-center leading-tight${className ? ' ' + className : ''}`}
    >
      {text}
    </span>
  );
}
