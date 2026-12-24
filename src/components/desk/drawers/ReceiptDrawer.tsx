import { useMemo, useState } from 'react';
import { canManageItem, editable, getReceiptPage, receiptPages, stopAdderLabel } from '../../../utils/tripRules';
import { currencyDecimals, formatMinor, fromMinor, parseAmountInput, sanitizeAmountInput } from '../../../utils/money';
import type { StandaloneCost } from '../../../types/trip';
import type { CostChange } from '../../../firebase/costData';
import { CurrencyPicker } from '../../Modals';
import { defaultCurrency, rememberCurrency } from '../../../utils/defaultCurrency';
import type { DrawerProps } from '../DeskModuleDrawers';

const arrowClass = 'size-11 shrink-0 rounded-full text-3xl leading-none cursor-pointer enabled:hover:bg-[#F5EDDC] disabled:pointer-events-none disabled:opacity-30';

const pageLabel = (day: number | 'all') => day === 'all' ? '全部' : day === 0 ? '行前' : `第${day}天`;

function CostForm({ trip, availableDays, onCostChange, cost, initialDay, close, onDeleteError }:
  Pick<DrawerProps, 'trip' | 'availableDays' | 'onCostChange'> & {
    cost?: StandaloneCost; initialDay: number; close: () => void; onDeleteError: () => void;
  }) {
  const [name, setName] = useState(cost?.name ?? '');
  const [day, setDay] = useState(cost?.day ?? initialDay);
  const [currency, setCurrency] = useState(() => cost?.currency ?? defaultCurrency(trip.destination));
  const [amount, setAmount] = useState(cost ? String(fromMinor(cost.amountMinor, currency)) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function write(change: CostChange) {
    setBusy(true);
    setError('');
    try {
      await onCostChange(change);
      if (change.kind !== 'delete') rememberCurrency(change.input.currency);
      close();
    } catch {
      if (change.kind === 'delete') onDeleteError();
      else setError('保存失败，请重试');
      setBusy(false);
    }
  }

  function save() {
    const amountMinor = parseAmountInput(amount, currency);
    if (!name.trim()) return setError('请输入费用名称');
    if (day > trip.daysCount) return setError('请重新选择日期');
    if (amountMinor === null) return setError(`请输入非负金额，该货币最多 ${currencyDecimals(currency)} 位小数`);
    const input = { name: name.trim(), day, amountMinor, currency };
    void write(cost ? { kind: 'update', id: cost.id, input } : { kind: 'add', input });
  }

  return <form onSubmit={event => { event.preventDefault(); save(); }}>
    <fieldset disabled={busy} className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-2 py-3 text-sm">
      <input aria-label="费用名称" placeholder="费用名称" maxLength={40} value={name}
        onChange={e => setName(e.target.value)} className="min-w-0 border-b py-2" />
      <select aria-label="费用日期" value={day} onChange={e => setDay(Number(e.target.value))}>
        {[0, ...availableDays].map(d => <option key={d} value={d}>{pageLabel(d)}</option>)}
      </select>
      <input aria-label="金额" type="text" inputMode="decimal" placeholder="金额" value={amount}
        onChange={e => setAmount(sanitizeAmountInput(e.target.value, currency))} className="min-w-0 border-b py-2" />
      <CurrencyPicker trip={trip} currency={currency} onSelect={code => {
        setCurrency(code);
        setAmount(value => sanitizeAmountInput(value, code));
      }} />
      {error && <p role="alert" className="col-span-2 text-terracotta-dark">{error}</p>}
      <div className="col-span-2 flex gap-5 py-2 font-bold">
        <button type="submit">{busy ? '处理中…' : '保存'}</button>
        <button type="button" onClick={close}>取消</button>
        {cost && <button type="button" className="ml-auto text-terracotta-dark" onClick={() => {
          if (window.confirm(`确定删除费用「${cost.name}」吗？`)) void write({ kind: 'delete', id: cost.id });
        }}>删除</button>}
      </div>
    </fieldset>
  </form>;
}

export function ReceiptDrawer({
  shell,
  availableDays,
  mapDayFilter, currentMember, onCostChange,
  onChangeMapDayFilter,
  trip,
  onClose,
  onFocusMapItem,
}: DrawerProps) {
  const [before, setBefore] = useState(false);
  const page = before ? 0 : mapDayFilter;
  const [editing, setEditing] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState(false);
  function navigate(next: number | 'all') {
    setEditing(null);
    setDeleteError(false);
    setBefore(next === 0);
    if (next !== 0) onChangeMapDayFilter(next);
  }
  const formProps = {
    trip, availableDays, onCostChange, initialDay: page === 'all' ? 0 : page,
    close: () => { setEditing(null); setDeleteError(false); },
    onDeleteError: () => setDeleteError(true),
  };
  const pages = receiptPages(availableDays);
  const index = pages.indexOf(page);
  const { rows, totals } = useMemo(
    () => getReceiptPage(trip.items, page, trip.daysCount, trip.costs),
    [trip.items, page, trip.daysCount, trip.costs]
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
            onClick={() => navigate(pages[index - 1])}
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
            onClick={() => navigate(pages[index + 1])}
            className={arrowClass}
          >
            ›
          </button>
        </header>

        <div className="flex shrink-0 items-start justify-between px-5 py-3">
          <div aria-live="polite">
            <h3 className="font-serif text-3xl font-bold">
              {pageLabel(page)}
            </h3>
            <p className="mt-1 text-xs">共 {rows.length} 笔</p>
          </div>
          {deleteError && <p role="alert" className="text-terracotta-dark">删除失败，请重试</p>}
          {shell.closeButton}
        </div>

        <div key={page} className="min-h-0 divide-y divide-dashed divide-[#D8C4A4] overflow-y-auto overscroll-contain px-5">
          {editable(trip) && (editing === '' ? <CostForm {...formProps} /> :
            <button type="button" className="w-full py-3 text-sm font-bold" onClick={() => setEditing('')}>添加费用</button>)}
          {rows.map(({ source, currency, amountMinor, name }) => {
            const cost = 'amountMinor' in source ? source : undefined;
            const key = (cost ? 'cost-' : 'stop-') + source.id;
            const manage = cost && canManageItem(trip, cost, currentMember.id);
            if (manage && editing === cost.id) return <CostForm key={key} {...formProps} cost={cost} />;
            return <button key={key} type="button" disabled={!!cost && !manage}
              onClick={() => {
                if (cost) return setEditing(cost.id);
                onFocusMapItem(source.id, source.day);
                onClose();
              }}
              className="flex w-full items-center justify-between gap-2 py-3 text-left enabled:cursor-pointer enabled:hover:bg-[#F5EDDC]">
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{name}</span>
                <span className="block truncate text-xs">
                  {page === 'all' && pageLabel(source.day) + ' · '}
                  {'location' in source ? source.location : stopAdderLabel({ addedBy: source.addedBy, createdBy: '' }, trip)}
                  {manage && ' · 编辑'}
                </span>
              </span>
              <span className="shrink-0 font-mono text-sm font-bold tabular-nums">{formatMinor(amountMinor, currency)}</span>
            </button>;
          })}
        </div>

        <footer className="shrink-0 border-t border-[#D8C4A4]">
          {totals.length > 0 && (
            <div className="max-h-[25dvh] space-y-1 overflow-y-auto border-b border-[#D8C4A4] bg-[#F5EDDC] px-5 py-3">
              {totals.map(({ currency, amountMinor }) => (
                <div key={currency} className="flex items-baseline justify-between gap-2 font-bold">
                  <span className="text-sm">{currency} 合计</span>
                  <span className="font-mono tabular-nums">
                    {formatMinor(amountMinor, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </footer>
      </div>
      <div aria-hidden="true" className="receipt-jagged-bottom" />
    </div>
  );
}
