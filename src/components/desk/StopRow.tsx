import { useRef } from 'react';
import { AlarmClock, MapPin, Pencil, Star, Trash2 } from 'lucide-react';
import type { ItineraryItem, Member, PollProposal, Trip } from '../../types/trip';
import { canEditStop, extractTextSegments } from '../../utils/tripRules';
import { canChangeAdoptedStop } from '../../utils/polls';
import { CategorySticker } from '../ItineraryIcons';
import type { DrawerProps } from './DeskModuleDrawers';

export function stopAdder(trip: Trip, item: ItineraryItem | PollProposal) {
  const poll = 'proposerId' in item;
  const id = poll ? item.proposerId : item.fromPollId
    ? trip.polls.find(p => p.id === item.fromPollId)?.proposerId : item.addedBy;
  const member = trip.members.find(m => m.id === id);
  return { id, member, name: member?.name || (poll ? item.proposerName : item.createdBy) || '旅伴' };
}

export function Avatar({ member, name = member?.name || '旅伴' }: { member?: Member; name?: string }) {
  return <span role="img" aria-label={name} title={name} style={{ backgroundColor: member?.avatarBg }}
    className="grid size-7 shrink-0 place-items-center rounded-full bg-neutral-500 text-xs text-white">
    {Array.from(name)[0]}
  </span>;
}

export function Notes({ text, bullets = true }: { text: string; bullets?: boolean }) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return null;
  return (
    <ul className={`min-w-0 wrap-anywhere text-base border-t border-black/15 ${bullets ? '' : 'planner-notes'}`}>
      {lines.map((line, i) => (
        <li key={i} className={`whitespace-pre-wrap ${bullets ? 'relative border-b border-black/15 py-1 pl-5' : ''}`}>
          {bullets && <span aria-hidden className="absolute left-1">•</span>}
          {extractTextSegments(line).map((part, index) => part.type === 'link' ? (
            <a key={index} href={part.url} target="_blank" rel="noopener noreferrer"
              className="break-all text-blue-700 underline underline-offset-2">{part.text}</a>
          ) : part.text)}
        </li>
      ))}
    </ul>
  );
}

type StopRowProps = Pick<DrawerProps, 'trip' | 'onOpenMemo' | 'onEditItem' | 'onDeleteItem' |
  'onCancelProposal' | 'onSetDayPrimaryItem'> & {
  item: ItineraryItem | PollProposal;
  memberId: string;
  primary: boolean;
  onFocus?: () => void;
};

const action = 'grid size-11 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-black/5';

export function StopRow({ trip, item, memberId, primary, onFocus, onOpenMemo, onEditItem,
  onDeleteItem, onSetDayPrimaryItem, onCancelProposal }: StopRowProps) {
  const poll = 'proposerId' in item;
  const pending = !poll && !item.fromPollId && item.confirmed === false;
  const cancelled = !poll && item.cancelled;
  const canPin = !poll && !item.fromPollId && trip.status === 'active';
  const { member: adder, name } = stopAdder(trip, item);
  const editable = !poll && (item.fromPollId ? canChangeAdoptedStop(trip, item, memberId)
    : canEditStop(trip.status, item.addedBy, memberId));
  const place = <>
    <MapPin size={22} strokeWidth={1.6} className="shrink-0" />
    <span className="min-w-0">{item.title || item.location}</span>
  </>;
  const placeClass = 'flex min-h-9 max-w-full min-w-0 items-center gap-2 text-left text-xl font-bold';
  return (
    <article className="w-full min-w-0 wrap-anywhere">
      <div className="flex min-h-11 items-center gap-1.5">
        <AlarmClock size={22} strokeWidth={1.6} className="shrink-0" />
        <time className="whitespace-nowrap text-[22px] font-bold tabular-nums">{item.time || '--:--'}</time>
        {cancelled ? <span className="text-sm text-neutral-500">已取消</span> : poll || pending ? (
          <button type="button" className="min-h-11 cursor-pointer"
            onClick={() => onOpenMemo({ kind: poll ? 'poll' : 'pending', id: item.id })}>
            <span className={`whitespace-nowrap rounded-full px-2 py-1 text-sm font-medium ${poll ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
              {poll ? '待投票' : '待确认'}
            </span>
          </button>
        ) : null}
        {!poll && !cancelled && (
          <div className="ml-auto flex shrink-0">
            {!pending && (!item.fromPollId || primary) && (
              <button type="button" aria-pressed={primary} aria-label="设为当天地图主位置"
                data-testid={`set-day-primary-${item.id}`} className={action}
                disabled={!canPin} onClick={() => onSetDayPrimaryItem(item.day, item.id)}>
                <Star size={20} className={primary ? 'fill-amber-400 text-amber-600' : canPin ? '' : 'text-neutral-400'} />
              </button>
            )}
            {editable && <>
              <button type="button" className={action} aria-label="编辑" onClick={() => onEditItem(item)}>
                <Pencil size={19} />
              </button>
              <DeleteButton title={item.title} variant="icon" cancelProposal={!!item.fromPollId}
                onDelete={() => item.fromPollId ? onCancelProposal(item) : onDeleteItem(item.id)} />
            </>}
          </div>
        )}
      </div>
      {onFocus && !poll && !cancelled
        ? <button type="button" title={item.location} onClick={onFocus} className={placeClass + ' cursor-pointer'}>{place}</button>
        : <div title={item.location} className={placeClass + (cancelled ? ' line-through' : '')}>{place}</div>}
      <p className="flex items-center gap-2 py-1 text-sm text-neutral-600">
        <Avatar member={adder} name={name} />
        <span className="min-w-0 flex-1">添加人：{name}</span>
        <CategorySticker category={item.category} className="size-9" />
      </p>
      <Notes text={item.description} />
    </article>
  );
}

export function DeleteButton({ title, onDelete, variant, cancelProposal }: {
  title: string; onDelete: () => void; variant?: 'icon' | 'memo'; cancelProposal?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = cancelProposal ? '取消此提议' : '删除';
  const memo = variant === 'memo';
  const style = memo ? 'flex h-full w-20 items-center justify-center gap-1 bg-red-600 text-white cursor-pointer'
    : variant === 'icon' ? action : 'min-h-11 min-w-11 text-terracotta-dark cursor-pointer';
  return <>
    <button type="button" className={style} aria-label={label} onClick={() => dialog.current?.showModal()}>
      {variant !== 'icon' && label}
      {variant && <Trash2 size={memo ? 17 : 20} />}
    </button>
    <dialog ref={dialog} aria-label={memo ? '删除事项' : cancelProposal ? label : '删除景点'}
      onCancel={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      className="m-auto w-72 rounded-xl bg-sand p-4 text-sm text-espresso shadow-xl backdrop:bg-black/40">
      <p className="[overflow-wrap:anywhere]">{cancelProposal
        ? `确定取消「${title}」？取消后将保留行程记录，但不再计入路线和预算。`
        : `确定删除「${title}」？`}</p>
      <div className="mt-3 flex justify-end gap-3">
        <button type="button" className="min-h-11 px-3 cursor-pointer" onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" className="min-h-11 rounded-lg bg-terracotta-dark px-3 text-white cursor-pointer"
          onClick={() => { dialog.current?.close(); onDelete(); }}>{cancelProposal ? '确认取消' : '确认删除'}</button>
      </div>
    </dialog>
  </>;
}
