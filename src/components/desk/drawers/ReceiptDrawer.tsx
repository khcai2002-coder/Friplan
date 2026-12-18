import { useMemo, useState } from 'react';
import {
  formatCurrencyAmount,
  getReceiptPage,
  receiptLabel,
  receiptPages,
} from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';

const arrowClass = 'size-11 shrink-0 rounded-full text-3xl leading-none cursor-pointer enabled:hover:bg-[#F5EDDC] disabled:pointer-events-none disabled:opacity-30';

export function ReceiptDrawer({
  shell,
  availableDays,
  trip,
  onClose,
  onFocusMapItem,
}: DrawerProps) {
  const [perPerson, setPerPerson] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const pages = receiptPages(availableDays);
  const index = Math.min(pageIndex, pages.length - 1);
  const page = pages[index];
  const { items, totals } = useMemo(
    () => getReceiptPage(trip.items, page, trip.members.length),
    [trip.items, page, trip.members.length]
  );

  if (!shell) return null;

  return shell.render(
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${shell.originAnim} w-full max-w-md text-[#49382C]`}
    >
      <div aria-hidden="true" className="receipt-jagged-top" />
      <div className="flex max-h-[84dvh] flex-col overflow-hidden border-x border-[#D8C4A4] bg-[#FBF8F1] shadow-[0_26px_64px_rgba(73,56,44,0.34)]">
        <header className="flex shrink-0 items-center gap-2 border-b border-dashed border-[#D8C4A4] px-3 py-2">
          <button
            type="button"
            aria-label="上一页"
            disabled={index === 0}
            onClick={() => setPageIndex(index - 1)}
            className={arrowClass}
          >
            ‹
          </button>
          <div className="min-w-0 flex-1 text-center">
            <h2 className="font-serif text-lg font-bold">预算明细</h2>
            <p className="truncate text-xs">{trip.title}</p>
          </div>
          <button
            type="button"
            aria-label="下一页"
            disabled={index === pages.length - 1}
            onClick={() => setPageIndex(index + 1)}
            className={arrowClass}
          >
            ›
          </button>
        </header>

        <div className="flex shrink-0 items-start justify-between px-5 py-3">
          <div aria-live="polite">
            <h3 className="font-serif text-3xl font-bold">
              {page === 'all' ? '全部' : `第${page}天`}
            </h3>
            <p className="mt-1 text-xs">共 {items.length} 笔</p>
          </div>
          {shell.closeButton}
        </div>

        <div key={page} className="min-h-0 divide-y divide-dashed divide-[#D8C4A4] overflow-y-auto overscroll-contain px-5">
          {items.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onFocusMapItem(item.id, item.day);
                onClose();
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-2 py-3 text-left hover:bg-[#F5EDDC]"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{receiptLabel(item)}</span>
                <span className="block truncate text-xs">
                  {page === 'all' && `Day ${item.day} · `}{item.location}
                </span>
              </span>
              <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                {formatCurrencyAmount(item.currency.trim(), item.costAmount)}
              </span>
            </button>
          ))}
        </div>

        <footer className="shrink-0 border-t border-[#D8C4A4]">
          {totals.length > 0 && (
            <div className="max-h-[25dvh] space-y-1 overflow-y-auto border-b border-[#D8C4A4] bg-[#F5EDDC] px-5 py-3">
              {totals.map(({ currency, total, perPerson: share }) => (
                <div key={currency} className="flex items-baseline justify-between gap-2 font-bold">
                  <span className="text-sm">{currency} {perPerson ? '人均' : '合计'}</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyAmount(currency, perPerson ? share : total)}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div role="group" aria-label="预算显示方式" className="mx-auto my-2 flex w-fit rounded-full border border-[#D8C4A4]">
            {[false, true].map(individual => (
              <button
                key={String(individual)}
                type="button"
                aria-pressed={perPerson === individual}
                onClick={() => setPerPerson(individual)}
                className="min-h-11 cursor-pointer rounded-full px-6 text-sm font-bold aria-pressed:bg-[#49382C] aria-pressed:text-[#FBF8F1]"
              >
                {individual ? '人均' : '总价'}
              </button>
            ))}
          </div>
        </footer>
      </div>
      <div aria-hidden="true" className="receipt-jagged-bottom" />
    </div>
  );
}
