import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  canEditStop, canManageItem, editable, getReceiptGroups, receiptPages, resolveSwipe, stopAdderLabel,
} from '../../../utils/tripRules';
import { currencyDecimals, formatReceiptAmount, fromMinor, parseAmountInput, sanitizeAmountInput } from '../../../utils/money';
import type { ItineraryItem, StandaloneCost } from '../../../types/trip';
import type { CostChange } from '../../../firebase/costData';
import { CurrencyPicker } from '../../Modals';
import { defaultCurrency, rememberCurrency } from '../../../utils/defaultCurrency';
import { useT } from '../../../i18n';
import type { DrawerProps } from '../DeskModuleDrawers';

function CostForm({ trip, onCostChange, cost, day, close, onDeleteError, deleteError }:
  Pick<DrawerProps, 'trip' | 'onCostChange'> & {
    cost?: StandaloneCost; day: number; close: () => void;
    onDeleteError: () => void; deleteError: boolean;
  }) {
  const { t } = useT();
  const [name, setName] = useState(cost?.name ?? '');
  const [currency, setCurrency] = useState(() => cost?.currency ?? defaultCurrency(trip.destination));
  const [amount, setAmount] = useState(cost ? String(fromMinor(cost.amountMinor, currency)) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    form.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  async function write(change: CostChange) {
    setBusy(true);
    setError('');
    try {
      await onCostChange(change);
      if (change.kind !== 'delete') rememberCurrency(change.input.currency);
      close();
    } catch {
      if (change.kind === 'delete') onDeleteError();
      else setError(t('receipt.saveFailed'));
      setBusy(false);
    }
  }

  function save() {
    const amountMinor = parseAmountInput(amount, currency);
    if (!name.trim()) return setError(t('receipt.nameRequired'));
    if (amountMinor === null) return setError(t('receipt.invalidAmount', { decimals: currencyDecimals(currency) }));
    const input = { name: name.trim(), day, amountMinor, currency };
    void write(cost ? { kind: 'update', id: cost.id, input } : { kind: 'add', input });
  }

  return <form ref={form} onFocus={event => event.currentTarget.scrollIntoView({ block: 'nearest' })}
    onSubmit={event => { event.preventDefault(); save(); }}>
    <fieldset disabled={busy} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2 text-base">
      <input autoFocus aria-label={t('receipt.costName')} placeholder={t('receipt.costName')} maxLength={40} value={name}
        onChange={e => setName(e.target.value)} className="col-span-2 min-w-0 border-b border-dashed border-espresso/30 py-2" />
      <input aria-label={t('receipt.amount')} type="text" inputMode="decimal" placeholder={t('receipt.amount')} value={amount}
        onChange={e => setAmount(sanitizeAmountInput(e.target.value, currency))} className="min-w-0 border-b border-dashed border-espresso/30 py-2 font-mono" />
      <CurrencyPicker trip={trip} currency={currency} onSelect={code => {
        setCurrency(code);
        setAmount(value => sanitizeAmountInput(value, code));
      }} />
      {!busy && (error || deleteError) && <p role="alert" className="col-span-2 text-terracotta-dark">
        {error || t('receipt.deleteFailed')}
      </p>}
      <div className="col-span-2 flex gap-5 text-sm font-bold [&>button]:min-h-11 [&>button]:cursor-pointer">
        <button type="submit">{t(busy ? 'receipt.saving' : 'common.save')}</button>
        <button type="button" onClick={close}>{t('common.cancel')}</button>
        {cost && <button type="button" className="ml-auto text-terracotta-dark" onClick={() => {
          if (window.confirm(t('receipt.confirmDelete', { name: cost.name }))) void write({ kind: 'delete', id: cost.id });
        }}>{t('common.delete')}</button>}
      </div>
    </fieldset>
  </form>;
}

export function ReceiptDrawer({
  shell, availableDays, mapDayFilter, onChangeMapDayFilter, trip, currentMember, onCostChange, onEditItem, onClose,
}: DrawerProps) {
  const { t } = useT();
  const pageLabel = (day: number | 'all') => day === 'all' ? t('common.all') : day === 0 ? t('receipt.preTrip') : `Day ${day}`;
  const [before, setBefore] = useState(false);
  const [editing, setEditing] = useState<{ key: string; deleteError?: boolean } | null>(null);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const paper = useRef<HTMLDivElement>(null);
  const page = before ? 0 : mapDayFilter;
  const activeDot = useRef<HTMLButtonElement>(null);
  // Long trips can have more dots than fit in the fixed footer.
  useLayoutEffect(() => {
    const dots = activeDot.current?.parentElement;
    if (dots && dots.scrollHeight > dots.clientHeight) activeDot.current?.scrollIntoView({ block: 'nearest' });
  }, [page]);
  const pages = receiptPages(availableDays);
  const index = pages.indexOf(page);
  const open = !!shell;
  const receipt = useMemo(() => open && getReceiptGroups(trip.items, page, trip.daysCount, trip.costs),
    [open, trip.items, page, trip.daysCount, trip.costs]);

  if (!shell || !receipt) return null;
  const { groups, pageTotals } = receipt;
  const canEdit = (source: ItineraryItem | StandaloneCost) => 'amountMinor' in source
    ? canManageItem(trip, source, currentMember.id) : canEditStop(trip, source, currentMember.id);
  const hasEditableRow = groups.some(group => group.rows.some(row => canEdit(row.source)));
  const formProps = {
    trip, onCostChange,
    // A failed deletion can remove and then restore the row in the live collection.
    deleteError: !!editing?.deleteError,
    onDeleteError: () => setEditing(current => current && current === editing ? { ...current, deleteError: true } : current),
    close: () => {
      if (paper.current?.querySelector('form:focus-within')) paper.current.focus({ preventScroll: true });
      setEditing(current => current === editing ? null : current);
    },
  };

  function navigate(next: number | 'all' | undefined) {
    if (next === undefined || next === page) return;
    paper.current?.focus({ preventScroll: true });
    setEditing(null);
    setBefore(next === 0);
    if (next !== 0) onChangeMapDayFilter(next);
  }

  return shell.render(
    <div ref={paper} tabIndex={-1}
      className={`${shell.originAnim} receipt-shadow w-[min(92vw,26rem)] font-sans text-neutral-950 outline-none`}
      onKeyDown={event => {
        if ((event.target as Element).closest('form') || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          navigate(pages[index + (event.key === 'ArrowLeft' ? -1 : 1)]);
        }
      }}
      onPointerDown={event => {
        swiped.current = false;
        const target = event.target as Element;
        if (!event.isPrimary || event.button !== 0 || target.closest('form')) return;
        start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        target.setPointerCapture(event.pointerId);
      }}
      onPointerCancel={() => {
        start.current = null;
        swiped.current = false;
      }}
      onPointerUp={event => {
        const from = start.current;
        start.current = null;
        if (!from || from.id !== event.pointerId) return;
        const step = resolveSwipe(event.clientX - from.x, event.clientY - from.y);
        if (!step) return;
        swiped.current = true;
        navigate(pages[index + step]);
      }}
      onClickCapture={event => {
        if (swiped.current && event.detail) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <div className="receipt-sheet touch-pan-y">
        <div className="receipt-column flex h-[min(88dvh,46rem)] flex-col px-[8%] pt-[9%] pb-4">
          <header className="relative shrink-0 text-center">
            <div className="receipt-close absolute -top-6 -right-5">{shell.closeButton}</div>
            <p className="pl-[0.3em] text-xl tracking-[0.3em] text-neutral-600">{t('receipt.title')}</p>
            <h2 aria-live="polite" className="mt-2 text-[clamp(2.25rem,12vw,3.25rem)] leading-tight font-bold">{pageLabel(page)}</h2>
            <div className="receipt-dashes mt-6 mb-4" />
          </header>
          <div key={page} className="no-scrollbar min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain">
            {!pageTotals.length && <p className="my-3 text-center text-sm text-neutral-500">{t('receipt.empty')}</p>}
            {groups.map(({ day, rows }, i) => (
              <section key={day} className="text-[clamp(1rem,5.4vw,1.375rem)]">
                {i > 0 && <div className="receipt-dashes receipt-dashes-short my-3" />}
                {page === 'all' && <h3 className="text-xs text-neutral-500">{pageLabel(day)}</h3>}
                {rows.map(({ source, name, amountMinor, currency }) => {
                  const cost = 'amountMinor' in source ? source : undefined;
                  const key = (cost ? 'cost-' : 'stop-') + source.id;
                  const manage = canEdit(source);
                  if (cost && manage && editing?.key === key) {
                    return <CostForm key={key} {...formProps} cost={cost} day={day} />;
                  }
                  const departed = cost && !trip.members.some(m => m.id === cost.addedBy)
                    && trip.departed.some(m => m.id === cost.addedBy);
                  const content = <>
                    <span className="min-w-0">
                      <span className="line-clamp-2 wrap-anywhere">{name}</span>
                      {departed && <span className="block truncate text-xs text-neutral-500">
                        {stopAdderLabel({ addedBy: cost.addedBy, createdBy: '' }, trip)}
                      </span>}
                    </span>
                    <span className="max-w-[80%] shrink-0 text-right font-mono wrap-anywhere">{formatReceiptAmount(amountMinor, currency)}</span>
                  </>;
                  const rowClass = 'flex min-h-10 w-full items-baseline justify-between gap-2 py-1 text-left';
                  if (!manage) return <div key={key} className={rowClass}>{content}</div>;
                  return <button key={key} type="button" className={rowClass + ' cursor-pointer hover:bg-black/5'}
                    onClick={() => {
                      if ('amountMinor' in source) return setEditing({ key });
                      onEditItem(source);
                      onClose();
                    }}>{content}</button>;
                })}
                {editable(trip) && (editing?.key === `add-${day}` ? <CostForm {...formProps} day={day} /> :
                  <button type="button" className="min-h-10 w-full cursor-pointer py-1 text-left text-neutral-500 hover:text-neutral-800"
                    onClick={() => setEditing({ key: `add-${day}` })}>{t('receipt.addBudget')}</button>)}
              </section>
            ))}
          </div>
          <div className="receipt-bottom shrink-0">
            {pageTotals.length > 0 && <>
              <div className="receipt-dashes my-4" />
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 font-mono text-[clamp(1.125rem,6vw,1.5rem)] leading-snug font-bold">
                <span>TOTAL</span>
                <div className="no-scrollbar max-h-[3lh] touch-pan-y overflow-y-auto overscroll-contain text-right wrap-anywhere">
                  {pageTotals.map(({ currency, amountMinor }) => (
                    <div key={currency}>{formatReceiptAmount(amountMinor, currency)}</div>
                  ))}
                </div>
              </div>
            </>}
            <div className="receipt-dashes my-4" />
            <footer data-editing={editing !== null} className="text-center">
              <p className="text-base text-neutral-700">{t('receipt.footerQuote')}</p>
              <p className="mt-2 text-xs text-neutral-500">{t(hasEditableRow ? 'receipt.hintEditable' : 'receipt.hintSwipe')}</p>
              <div className="mt-1 flex max-h-24 flex-wrap justify-center overflow-hidden">
                {pages.map((day, i) => (
                  <button type="button" key={day} ref={page === day ? activeDot : null} aria-label={t('receipt.pageAria', { n: i + 1 })} aria-current={page === day ? 'page' : undefined}
                    onClick={() => navigate(day)} className="grid size-8 cursor-pointer place-items-center">
                    <span className={`size-2.5 rounded-full border-2 ${page === day ? 'border-neutral-700 bg-neutral-700' : 'border-neutral-400'}`} />
                  </button>
                ))}
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
