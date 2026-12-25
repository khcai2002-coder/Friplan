import React, { useEffect, useRef, useState } from 'react';
import { AlarmClock, Pencil, Check, ChevronDown, Users, X } from 'lucide-react';
import { VotePage, pollStatusLabel } from './VotePage';
import { memoHint } from '../../../utils/gestureHints';
import { formatReminder, isReminderOverdue, reminderTimestamp } from '../../../utils/reminder';
import { canDeleteMemo, canManageMemo, canTickMemo, editable, stopAdderLabel } from '../../../utils/tripRules';
import { isMemoSubmitKey, orderedMemoRows, type MemoRow } from '../../../utils/todos';
import type { MemoItem } from '../../../types/trip';
import { useT } from '../../../i18n';
import type { DrawerProps } from '../DeskModuleDrawers';
import { DeleteButton } from '../StopRow';

function MemoReminder({ value }: { value: string }) {
  const [overdue, setOverdue] = useState(() => isReminderOverdue(value, Date.now()));

  useEffect(() => {
    const time = reminderTimestamp(value);
    if (overdue || Number.isNaN(time)) return;
    let timer: number;
    function schedule() {
      const delay = time - Date.now();
      if (delay < 0) setOverdue(true);
      else timer = window.setTimeout(schedule, Math.min(delay + 1, 2147483647));
    }
    schedule();
    return () => window.clearTimeout(timer);
  }, [value, overdue]);

  return (
    <span className={`block mt-1 text-sm tabular-nums ${overdue ? 'text-red-700' : 'text-neutral-600'}`}>
      <AlarmClock size={14} className="mr-1 inline" />{formatReminder(value)}
    </span>
  );
}

function useSwipe(onSwipe: (left: boolean) => void): React.HTMLAttributes<HTMLElement> {
  const start = useRef<React.PointerEvent | null>(null);
  const swiped = useRef(false);
  return {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return;
      swiped.current = false;
      start.current = e;
      (e.target as Element).setPointerCapture(e.pointerId);
    },
    onPointerCancel() { start.current = null; },
    onPointerUp(e) {
      const from = start.current;
      if (from?.pointerId !== e.pointerId) return;
      start.current = null;
      const dx = e.clientX - from.clientX;
      if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(e.clientY - from.clientY)) return;
      swiped.current = true;
      onSwipe(dx < 0);
    },
    onClickCapture(e) {
      if (swiped.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}

function MemoLine({ row, actions, revealed, reveal }: {
  row: MemoRow; actions: DrawerProps; revealed: boolean; reveal: (open: boolean) => void;
}) {
  const { t } = useT();
  const { memo, poll, checked, count, total, doneMembers } = row;
  const { trip, currentMember, memoTarget, onBackToPlanner, onOpenMemo, onDeleteMemo, onToggleMemo } = actions;
  const deletable = canDeleteMemo(memo, currentMember.id, trip);
  const open = deletable && revealed;
  const swipe = useSwipe(left => reveal(deletable && left));
  const canToggle = canTickMemo(trip, memo, currentMember.id);
  const { sourceItemId: pending, stopDetails } = memo;
  const jump = () => {
    if (poll) {
      const target = { kind: 'poll' as const, id: poll.id };
      if (poll.status === 'active') onBackToPlanner(poll.day, target);
      else onOpenMemo(target);
    } else if (pending && stopDetails) {
      onBackToPlanner(stopDetails.day, { kind: 'pending', id: pending });
    }
  };
  const tag = poll ? pollStatusLabel(poll, t) : pending && !checked ? t('stop.pendingConfirm') : '';
  const owners = memo.ownerMode === 'some' && memo.ownerIds?.map(id =>
    stopAdderLabel({ addedBy: id, createdBy: t('common.companion') }, trip)).join(t('common.listSep'));
  const box = <span className={`grid size-5 shrink-0 place-items-center rounded-[4px] border-2 ${checked ? 'text-neutral-500' : ''}`}>
    {checked && <Check size={16} strokeWidth={3} />}
  </span>;
  const content = <>
    <span className="min-w-0 flex-1 text-left wrap-anywhere">
      <span className={checked ? 'text-neutral-500 line-through' : ''}>{memo.text}</span>
      {tag && <span className={`ml-1.5 inline-block rounded-full px-2 py-0.5 text-xs ${poll ? 'bg-blue-100 text-blue-900' : 'bg-amber-200 text-amber-950'}`}>{tag}</span>}
      {memo.stopDetails?.pendingNote && <span className="block text-sm">{memo.stopDetails.pendingNote}</span>}
      {!pending && memo.createdBy && trip.departed.some(m => m.id === memo.createdBy) &&
        <span className="block text-xs text-neutral-600">{t('stop.addedBy', { name: stopAdderLabel({ addedBy: memo.createdBy, createdBy: '' }, trip) })}</span>}
      {owners && <span className="block text-xs text-neutral-600">{t('memo.assignedTo', { owners })}</span>}
      {memo.reminderTime && <MemoReminder key={memo.reminderTime} value={memo.reminderTime} />}
    </span>
    {memo.scope === 'public' && <span className="flex shrink-0 items-center gap-1.5 text-sm text-neutral-600 tabular-nums">
      <span className="flex -space-x-1.5">
        {doneMembers.slice(0, 4).map(m => <span key={m.id} role="img" aria-label={m.name} title={m.name}
          className="grid size-5 place-items-center rounded-full border border-white text-[10px] text-white sm:size-6"
          style={{ backgroundColor: m.avatarBg }}>{Array.from(m.name)[0]}</span>)}
      </span>
      <span data-testid={`memo-drawer-progress-${memo.id}`}>{count}/{total}</span>
    </span>}
  </>;
  return (
    <li data-testid={`memo-drawer-row-${memo.id}`} tabIndex={deletable ? 0 : -1}
      data-jump-target={memoTarget?.kind === 'pending' && pending === memoTarget.id || undefined}
      onKeyDown={e => { if (deletable && e.key === 'Delete') reveal(true); }}
      onClick={() => { if (open) reveal(false); }}
      className="relative overflow-hidden rounded-sm border-b border-espresso/15 outline-none focus-visible:ring-2 focus-visible:ring-inset">
      <div {...swipe} className={`flex min-h-14 touch-pan-y select-none items-center px-1 py-2 transition-transform ${open ? '-translate-x-20' : ''}`}>
        {poll ? (
          <button type="button" onClick={jump} className="flex w-full cursor-pointer items-center gap-2">{box}{content}</button>
        ) : <>
          <button type="button" disabled={!canToggle}
            aria-pressed={checked} aria-label={t(checked ? (pending && !canToggle ? 'memo.confirmedItem' : 'memo.uncheckItem') : 'memo.checkItem', { text: memo.text })}
            data-testid={`memo-drawer-toggle-${memo.id}`} onClick={() => onToggleMemo(memo)}
            className="-my-1 -ml-1 grid h-11 w-8 shrink-0 place-items-center enabled:cursor-pointer disabled:opacity-50">{box}</button>
          {pending ? <button type="button" onClick={jump}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">{content}</button> : content}
          {memo.scope === 'public' && !memo.derived && canManageMemo(trip, memo, currentMember.id) &&
            <button type="button" className="grid size-10 shrink-0 place-items-center" aria-label={t('memo.editNote')}
              onClick={() => {
                const text = window.prompt(t('memo.editNotePrompt'), memo.text)?.trim();
                if (text && text !== memo.text) actions.onEditMemo(memo, text);
              }}><Pencil size={16} /></button>}
        </>}
      </div>
      {open && <div className="absolute inset-y-0 right-0" onClick={e => e.stopPropagation()}>
        <DeleteButton variant="memo" title={memo.text} onDelete={() => onDeleteMemo(memo)} />
      </div>}
    </li>
  );
}

type Draft = { text: string; time: string; owners: string[] };
const blank: Draft = { text: '', time: '', owners: [] };

function MemoInput({ actions, scope, draft, update }: {
  actions: DrawerProps; scope: MemoItem['scope']; draft: Draft; update: (draft: Draft) => void;
}) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const [menu, setMenu] = useState(false);
  const footer = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    const dismiss = (e: PointerEvent) => {
      if (!footer.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [menu]);
  const { text, time, owners } = draft;
  const members = actions.trip.members;
  const selected = members.filter(m => owners.includes(m.id));
  const submit = () => {
    if (composing.current || !text.trim()) return;
    actions.onAddMemo(scope, text.trim(), {
      ownerMode: selected.length ? 'some' : 'all', ownerIds: selected.map(m => m.id),
    }, time || undefined);
    update(blank);
    setMenu(false);
    input.current?.focus();
  };
  return (
    <footer ref={footer} className="relative shrink-0">
      {menu && <div className="absolute bottom-14 right-0 z-10 max-h-[45dvh] w-48 overflow-y-auto rounded-xl bg-sand p-1 shadow-xl">
        {[{ id: '', name: t('common.all') }, ...members].map(({ id, name }) => {
          const chosen = id ? owners.includes(id) : !selected.length;
          return <button type="button" key={id} aria-pressed={chosen} disabled={!!id && !chosen && selected.length >= 20}
            onClick={() => {
              update({ ...draft, owners: !id ? [] : chosen ? owners.filter(o => o !== id) : [...owners, id] });
              if (!id) setMenu(false);
            }}
            className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left wrap-anywhere hover:bg-black/5 enabled:cursor-pointer disabled:opacity-50">
            {name}{chosen && <Check size={18} className="shrink-0" />}
          </button>;
        })}
      </div>}
      <div className="flex min-h-14 items-center gap-1 border-t border-espresso/20">
        <form className="min-w-0 flex-1" onSubmit={e => { e.preventDefault(); submit(); }}>
          <input ref={input} data-testid="memo-drawer-input" placeholder={t('memo.addPlaceholder')} value={text} maxLength={200}
            enterKeyHint="done" onChange={e => update({ ...draft, text: e.target.value })} onFocus={() => setMenu(false)}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={e => {
              if (!isMemoSubmitKey(e.nativeEvent)) return;
              e.preventDefault();
              submit();
            }}
            className="h-11 w-full bg-transparent outline-none placeholder:text-neutral-500" />
        </form>
        <label className="relative flex min-h-11 min-w-10 flex-col items-center justify-center rounded focus-within:ring-1">
          <AlarmClock size={20} />
          {time && <span className="text-xs tabular-nums">{formatReminder(time)}</span>}
          <input type="datetime-local" aria-label={t('memo.reminderTime')} max="9999-12-31T23:59" value={time}
            onChange={e => update({ ...draft, time: e.target.value })}
            onClick={e => { setMenu(false); e.currentTarget.showPicker?.(); }}
            className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
        {time && <button type="button" aria-label={t('memo.clearReminder')} onClick={() => update({ ...draft, time: '' })}
          className="grid h-11 w-6 cursor-pointer place-items-center"><X size={16} /></button>}
        {scope === 'public' && <button type="button" aria-label={t('memo.assignee')} aria-expanded={menu} onClick={() => setMenu(!menu)}
          className="flex min-h-11 max-w-24 cursor-pointer items-center gap-1 text-sm">
          <Users size={19} className="shrink-0" />
          <span className="truncate">{selected.length > 1 ? t('memo.peopleCount', { count: selected.length }) : selected[0]?.name ?? t('common.all')}</span>
          <ChevronDown size={14} className="shrink-0" />
        </button>}
      </div>
    </footer>
  );
}

export function MemoDrawer(actions: DrawerProps) {
  const { t } = useT();
  const { shell, trip, currentMember, memoTarget, onBackToPlanner, onClose, onVote, onAddComment } = actions;
  const [scope, setScope] = useState<MemoItem['scope']>('public');
  const [drafts, setDrafts] = useState({ public: blank, private: blank });
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<string>();
  const visible = !!shell;
  useEffect(() => {
    if (!visible) {
      setScope('public');
      setRevealed(undefined);
    }
  }, [visible]);
  if (!shell) return null;

  const selectedPoll = memoTarget?.kind === 'poll' && trip.polls.find(p => p.id === memoTarget.id);
  if (selectedPoll) {
    const { id, status, changes } = selectedPoll;
    const stop = status === 'adopted' && changes?.length ? trip.items.find(item => item.fromPollId === id) : undefined;
    const changeLabel = stop?.changed ? t('vote.changed') : undefined;
    return shell.render(
      <VotePage key={id} poll={{ ...selectedPoll, ...stop, id, changeLabel }} trip={trip} currentMember={currentMember}
        onBackToPlanner={onBackToPlanner} onClose={onClose} onVote={onVote} onAddComment={onAddComment}
        draft={commentDrafts[id] ?? ''} setDraft={value => setCommentDrafts(prev => ({ ...prev, [id]: value }))} />
    );
  }

  const rows = orderedMemoRows(trip, currentMember.id, scope);
  const hint = memoHint(rows.some(({ memo }) => canDeleteMemo(memo, currentMember.id, trip)));
  return shell.render(
    <section data-private={scope === 'private'}
      className={`${shell.originAnim} memo-sticky-paper relative flex h-[92dvh] min-w-0 w-full max-w-lg flex-col rounded-sm px-4 text-neutral-900 sm:px-6`}>
      <header className="flex min-h-16 shrink-0 items-center gap-3 border-b border-espresso/20">
        <h2 className="text-2xl font-bold">TO DO</h2>
        <div className="flex min-w-0 rounded-full bg-black/10 p-0.5">
          {(['public', 'private'] as const).map(side => (
            <button key={side} type="button" aria-pressed={scope === side}
              onClick={() => { setScope(side); setRevealed(undefined); }}
              className="min-h-9 min-w-0 cursor-pointer rounded-full px-3 text-sm leading-tight [overflow-wrap:anywhere] aria-pressed:bg-neutral-900 aria-pressed:text-white">
              {t(side === 'public' ? 'memo.public' : 'memo.private')}
            </button>
          ))}
        </div>
        {shell.closeButton}
      </header>
      <div key={scope} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        <ul>
          {rows.map(row => <MemoLine key={row.memo.id} row={row} actions={actions}
            revealed={revealed === row.memo.id} reveal={open => setRevealed(open ? row.memo.id : undefined)} />)}
        </ul>
        <div className="memo-rules flex-1" />
      </div>
      {editable(trip) && <MemoInput key={`input-${scope}`} actions={actions} scope={scope} draft={drafts[scope]}
        update={draft => setDrafts(prev => ({ ...prev, [scope]: draft }))} />}
      <p className="desk-gesture-hint">{hint}</p>
    </section>
  );
}
