import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  aggregateReceiptByCategory,
  formatCurrencyAmount,
  sortItineraryItems,
} from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';

export function ReceiptDrawer({
  shell,
  availableDays,
  trip,
  onClose,
  onOpenAddItem,
  onFocusMapItem,
}: DrawerProps) {
  const [perPerson, setPerPerson] = useState(false);
  const [receiptCurrency, setReceiptCurrency] = useState<string | undefined>(
    undefined
  );
  const [receiptDayFilter, setReceiptDayFilter] = useState<number | 'all'>('all');

  const receiptSummary = useMemo(
    () =>
      aggregateReceiptByCategory(
        trip.items,
        trip.members.length,
        receiptCurrency,
        receiptDayFilter
      ),
    [trip.items, trip.members.length, receiptCurrency, receiptDayFilter]
  );

  const receiptFilteredItems = useMemo(() => {
    const sorted = sortItineraryItems(trip.items);
    const matching = sorted.filter((it) => it.currency.trim().toUpperCase() === receiptSummary.currency && it.costAmount > 0);
    return receiptDayFilter === 'all'
      ? matching
      : matching.filter((it) => it.day === receiptDayFilter);
  }, [trip.items, receiptDayFilter, receiptSummary.currency]);

  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const isLocked = trip.status === 'locked';

  const amountForView = (amount: number) =>
    formatCurrencyAmount(receiptSummary.currency, perPerson ? amount / Math.max(1, trip.members.length) : amount);

  return shell.render(
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${originAnim} w-full max-w-md max-h-[90dvh] flex flex-col relative`}
    >
      <div aria-hidden="true" className="receipt-jagged-top" />
      <div className="relative bg-[#FBF8F1] border-x border-[#49382C]/20 shadow-[0_26px_64px_rgba(73,56,44,0.34)] flex flex-col max-h-[84dvh] overflow-hidden">
        {/* Receipt Header */}
        <div className="px-5 pt-4 pb-3 border-b border-dashed border-[#49382C]/22 flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-bold tracking-[0.22em] text-[#8A7462] uppercase">
              RECEIPT · TRAVEL LEDGER
            </p>
            <h2 className="font-serif text-lg font-bold text-[#49382C] mt-0.5">
              旅行预算收据 · {trip.title}
            </h2>
          </div>
          {closeButton}
        </div>

        {/* Day Filter + Currency Toggle */}
        <div className="px-5 py-2.5 bg-[#F5EDDC]/70 border-b border-dashed border-[#49382C]/16 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex w-full items-center gap-1 overflow-x-auto [&>button]:shrink-0">
            <button
              type="button"
              onClick={() => setReceiptDayFilter('all')}
              className={`min-h-11 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                receiptDayFilter === 'all'
                  ? 'bg-[#49382C] text-[#FBF7EE]'
                  : 'bg-[#FBF7EE] text-[#705C4E] border border-[#D8C4A4]'
              }`}
            >
              全部天数
            </button>
            {availableDays.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setReceiptDayFilter(d)}
                className={`size-11 px-2.5 rounded-full font-mono text-[11px] font-semibold cursor-pointer ${
                  receiptDayFilter === d
                    ? 'bg-[#994933] text-[#FBF7EE]'
                    : 'bg-[#FBF7EE] text-[#705C4E] border border-[#D8C4A4]'
                }`}
              >
                D{d}
              </button>
            ))}
          </div>

          <div role="group" aria-label="预算显示方式" className="flex gap-1">
            {[false, true].map((individual) => (
              <button
                key={String(individual)}
                type="button"
                aria-pressed={perPerson === individual}
                onClick={() => setPerPerson(individual)}
                className="min-h-11 px-3 rounded-lg text-xs font-bold text-[#49382C] aria-pressed:bg-[#49382C] aria-pressed:text-white cursor-pointer"
              >
                {individual ? '人均' : '总价'}
              </button>
            ))}
          </div>
          {receiptSummary.availableCurrencies.length > 1 && (
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-[#D8C4A4] bg-[#FBF7EE] p-0.5">
              {receiptSummary.availableCurrencies.map((c) => (
                <button
                  key={c.currency}
                  type="button"
                  aria-pressed={receiptSummary.currency === c.currency}
                  onClick={() => setReceiptCurrency(c.currency)}
                  className={`min-h-11 min-w-11 px-2 rounded-md font-mono text-[11px] font-bold cursor-pointer ${
                    receiptSummary.currency === c.currency
                      ? 'bg-[#49382C] text-[#FBF7EE]'
                      : 'text-[#7C6552]'
                  }`}
                >
                  {c.currency}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Receipt Body */}
        <div className="px-5 py-3.5 overflow-y-auto space-y-4">
          {/* Category Breakdown */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
              按分类汇总（{receiptSummary.currency} 币种账单）
            </p>
            {receiptSummary.categories.map((row) => (
              <div
                key={row.category}
                className="flex items-center justify-between text-xs text-[#49382C] py-0.5"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="font-semibold">{row.label}</span>
                  <span className="font-mono text-[11px] text-[#705C4E]">
                    ×{row.itemCount}
                  </span>
                </span>
                <span className="flex-1 mx-2 border-b border-dotted border-[#49382C]/22" />
                <span className="font-mono font-bold tabular-nums">
                  {amountForView(row.amount)}
                </span>
              </div>
            ))}
          </div>

          {/* Total & Per-Person Summary Box */}
          <div className="rounded-xl bg-[#F5EDDC] border border-[#D8C4A4] p-3.5 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-[#49382C]">
                {perPerson ? '人均预算' : '总价'}
              </span>
              <span className="font-mono text-lg font-bold text-[#994933] tabular-nums">
                {formatCurrencyAmount(receiptSummary.currency, perPerson ? receiptSummary.perPerson : receiptSummary.total)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#E5D7C0] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#A9B99A] via-[#D8C4A4] to-[#B85E47]"
                style={{
                  width: `${Math.min(100, Math.max(18, receiptSummary.usagePercent))}%`,
                }}
              />
            </div>
          </div>

          {/* Itemized Expense Details */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
              逐项明细 ({receiptFilteredItems.length} 笔)
            </p>
            <div className="divide-y divide-dashed divide-[#49382C]/14">
              {receiptFilteredItems.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    onFocusMapItem(it.id, it.day);
                    onClose();
                  }}
                  className="w-full py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F5EDDC]/60 px-1 rounded-lg cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#49382C] truncate">
                      <span className="font-mono text-[10px] text-[#B85E47] mr-1">
                        D{it.day}
                      </span>
                      {it.title}
                    </p>
                    <p className="text-[10px] text-[#8A7462] truncate">
                      {it.category} · {it.location}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#49382C] tabular-nums shrink-0">
                    {amountForView(it.costAmount)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-5 py-3 border-t border-dashed border-[#49382C]/18 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-[#705C4E]">
            仅供估算，不作分账
          </span>
          {!isLocked && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAddItem();
              }}
              className="min-h-11 px-3.5 rounded-xl bg-[#994933] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>记一笔开销</span>
            </button>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="receipt-jagged-bottom" />
    </div>
  );
}
