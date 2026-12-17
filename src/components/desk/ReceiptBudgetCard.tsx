import React, { useMemo, useState } from 'react';
import type { Trip } from '../../types/trip';
import {
  aggregateReceiptByCategory,
  formatCurrencyAmount,
} from '../../utils/tripRules';
import { resolveItineraryIcon } from '../ItineraryIcons';

interface ReceiptBudgetCardProps {
  trip: Trip;
  onExpand: () => void;
}

const CURRENCY_SYMBOL: Record<string, string> = {
  CNY: '¥',
  JPY: '¥',
  EUR: '€',
  USD: '$',
  MYR: 'RM ',
  GBP: '£',
};

function formatCompactMoney(currency: string, amount: number): string {
  const symbol =
    CURRENCY_SYMBOL[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;
  const formatted = Number.isInteger(amount)
    ? amount.toLocaleString('zh-CN')
    : amount.toLocaleString('zh-CN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
  return `${symbol}${formatted}`;
}

/**
 * Bottom-Left Narrow Receipt (~17% map width):
 * Tilted subtle paper shadow backing + 0° crisp off-white thermal receipt with BOTH top & bottom serrated paper edges,
 * diagonal paper crease, category icons, right-aligned tabular numbers, bold Total & Per-Person lines.
 */
export function ReceiptBudgetCard({ trip, onExpand }: ReceiptBudgetCardProps) {
  const [selectedCurrency, setSelectedCurrency] = useState<string | undefined>(
    undefined
  );

  const summary = useMemo(
    () =>
      aggregateReceiptByCategory(
        trip.items,
        trip.members.length,
        selectedCurrency
      ),
    [trip.items, trip.members.length, selectedCurrency]
  );

  const secondaryCurrencies = summary.availableCurrencies.filter(
    (c) => c.currency !== summary.currency
  );

  return (
    <section aria-label="旅行预算收据" className="group">
      <div className="relative">
      {/* Subtle Tilted Backing Slip */}
      <div
        aria-hidden="true"
        className="absolute inset-x-1 inset-y-2 -rotate-[2.8deg] bg-[#EAE2D3] border border-[#49382C]/14 shadow-[0_10px_22px_rgba(73,56,44,0.16)] pointer-events-none transition-transform duration-200 group-hover:-rotate-[1.4deg]"
      />

      {/* 0° Crisp Thermal Receipt with Top & Bottom Serrated Edges */}
      <div className="relative z-10 transition-transform duration-200 group-hover:-translate-y-0.5">
        <div aria-hidden="true" className="receipt-jagged-top" />

        <div className="receipt-paper px-3.5 py-2.5">
          {/* Header */}
          <div className="flex items-start justify-between gap-1 pb-2 border-b border-dashed border-[#49382C]/22">
            <button
              type="button"
              onClick={onExpand}
              className="flex-1 text-center cursor-pointer"
            >
              <p className="font-serif text-[15px] font-bold text-[#3D2F26] leading-tight">
                Receipt
              </p>
              <p className="text-[11px] font-medium text-[#705C4E] mt-0.5">
                预算收据 · {summary.currency}
              </p>
            </button>

            {summary.availableCurrencies.length > 1 && (
              <div
                role="group"
                aria-label="切换收据币种"
                className="flex items-center gap-0.5 shrink-0"
              >
                {summary.availableCurrencies.map((c) => {
                  const active = c.currency === summary.currency;
                  return (
                    <button
                      key={c.currency}
                      type="button"
                      onClick={() => setSelectedCurrency(c.currency)}
                      aria-pressed={active}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#49382C] text-[#FAF5E8]'
                          : 'bg-[#EFE6D5] text-[#705C4E] hover:text-[#49382C]'
                      }`}
                    >
                      {c.currency}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Clickable Receipt Ledger */}
          <button
            type="button"
            data-testid="desk-object-receipt"
            onClick={onExpand}
            aria-label="展开完整旅行预算收据清单"
            className="w-full text-left mt-2 block cursor-pointer"
          >
            {summary.categories.length > 0 ? (
              <ul className="space-y-1.5 text-[11.5px] text-[#3D2F26]">
                {summary.categories.slice(0, 5).map((row) => {
                  const iconOpt = resolveItineraryIcon(row.category);
                  const IconComp = iconOpt.Icon;
                  return (
                    <li
                      key={row.category}
                      className="flex items-center justify-between gap-1.5"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <IconComp className="w-3.5 h-3.5 text-[#7B6756] shrink-0" />
                        <span className="truncate font-medium">
                          {row.category}:
                        </span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums shrink-0 text-right">
                        {formatCompactMoney(summary.currency, row.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[11px] text-[#705C4E] py-3 text-center">
                暂无预算记录
              </p>
            )}

            {secondaryCurrencies.length > 0 && (
              <div className="mt-2 pt-1.5 border-t border-dotted border-[#49382C]/18 flex items-center justify-between text-[10px] text-[#705C4E] font-mono tabular-nums">
                <span>外币 ({secondaryCurrencies[0].currency})</span>
                <span className="font-semibold text-[#49382C]">
                  {formatCurrencyAmount(
                    secondaryCurrencies[0].currency,
                    secondaryCurrencies[0].total
                  )}
                </span>
              </div>
            )}

            {/* Bold Total + Per Person */}
            <div className="mt-2.5 pt-2 border-t border-dashed border-[#49382C]/28 space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[12.5px] font-bold text-[#3D2F26]">
                <span>总预算:</span>
                <span className="font-mono tabular-nums text-[13px]">
                  {formatCompactMoney(summary.currency, summary.total)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-[11.5px] text-[#614F42]">
                <span>人均:</span>
                <span className="font-mono font-semibold tabular-nums text-[#3D2F26]">
                  {formatCompactMoney(summary.currency, summary.perPerson)}
                </span>
              </div>
            </div>
          </button>
        </div>

        <div aria-hidden="true" className="receipt-jagged-bottom" />
      </div>
      </div>

      {/* Subtle Grounded Caption below Card */}
      <p className="mt-2 text-center text-[11px] font-semibold text-[#49382C] drop-shadow-[0_1px_2px_rgba(250,245,232,0.95)] pointer-events-none">
        点击查看完整预算清单
      </p>
    </section>
  );
}
