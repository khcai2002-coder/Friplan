import { useRef } from 'react';
import { AlarmClock, MapPin, Pencil, Star, Trash2 } from 'lucide-react';
import type { ItineraryItem, PollProposal } from '../../types/trip';
import { canEditTimelineItem, extractTextSegments } from '../../utils/tripRules';
import { canChangeAdoptedStop } from '../../utils/polls';
import { CategorySticker } from '../ItineraryIcons';
import type { DrawerProps } from './DeskModuleDrawers';

function Notes({ text }: { text: string }) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return null;
  return (
    <ul className="planner-notes mt-2 list-disc border-t border-black/15 text-base">
      {lines.map((line, i) => (
        <li key={i} className="ml-5 whitespace-pre-wrap">
          {extractTextSegments(line).map((part, index) => part.type === 'link' ? (
            <a key={index} href={part.url} target="_blank" rel="noopener noreferrer"
              className="text-blue-700 underline underline-offset-2">{part.text}</a>
          ) : part.text)}
        </li>
      ))}
    </ul>
  );
}

type StopRowProps = Pick<DrawerProps, 'trip' | 'role' | 'onOpenMemo' | 'onEditItem' | 'onDeleteItem' |
  'onCancelProposal' | 'onSetDayPrimaryItem'> & {
  item: ItineraryItem | PollProposal;
  memberId: string;
  primary: boolean;
  onFocus?: () => void;
};

const action = 'grid size-11 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-black/5';

export function StopRow({ trip, item, role, memberId, primary, onFocus, onOpenMemo, onEditItem,
  onDeleteItem, onSetDayPrimaryItem, onCancelProposal }: StopRowProps) {
  const poll = 'proposerId' in item;
  const pending = !poll && !item.fromPollId && item.confirmed === false;
  const cancelled = !poll && item.cancelled;
  const adderId = poll ? item.proposerId : item.fromPollId
    ? trip.polls.find(p => p.id === item.fromPollId)?.proposerId : item.addedBy;
  const adder = trip.members.find(m => m.id === adderId);
  const name = adder?.name || (poll ? item.proposerName : item.createdBy) || '旅伴';
  const editable = !poll && (item.fromPollId ? canChangeAdoptedStop(trip, item, memberId)
    : canEditTimelineItem(role, trip.status, item.addedBy, memberId));
  const place = <>
    <MapPin size={22} strokeWidth={1.6} className="shrink-0" />
    <span>{item.title || item.location}</span>
  </>;
  const placeClass = 'flex min-h-9 items-center gap-2 text-left text-xl font-bold';
  return (
    <article className="text-neutral-950 [overflow-wrap:anywhere]">
      <div className="flex min-h-11 items-center gap-2">
        <AlarmClock size={22} strokeWidth={1.6} />
        <time className="text-[22px] font-bold tabular-nums">{item.time || '--:--'}</time>
        {cancelled ? <span className="text-sm text-neutral-500">已取消</span> : poll || pending ? (
          <button type="button" className="min-h-11 cursor-pointer"
            onClick={() => onOpenMemo({ kind: poll ? 'poll' : 'pending', id: item.id })}>
            <span className={`rounded-full px-2.5 py-1 text-sm font-medium ${poll ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
              {poll ? '待投票' : '待确认'}
            </span>
          </button>
        ) : (
          <div className="ml-auto -mr-2 flex shrink-0">
            {(!item.fromPollId || primary) && (
              <button type="button" aria-pressed={primary} aria-label="设为当天地图主位置"
                data-testid={`set-day-primary-${item.id}`} className={action}
                disabled={!editable || !!item.fromPollId} onClick={() => onSetDayPrimaryItem(item.day, item.id)}>
                <Star size={20} className={primary ? 'fill-amber-400 text-amber-600' : editable ? '' : 'text-neutral-400'} />
              </button>
            )}
            {editable && <>
              <button type="button" className={action} aria-label="编辑" onClick={() => onEditItem(item)}>
                <Pencil size={19} />
              </button>
              {adderId === memberId && <DeleteStopButton title={item.title} icon cancelProposal={!!item.fromPollId}
                onDelete={() => item.fromPollId ? onCancelProposal(item) : onDeleteItem(item.id)} />}
            </>}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          {onFocus && !poll && !cancelled
            ? <button type="button" title={item.location} onClick={onFocus} className={placeClass + ' cursor-pointer'}>{place}</button>
            : <div title={item.location} className={placeClass + (cancelled ? ' line-through' : '')}>{place}</div>}
          <p className="flex min-h-8 items-center gap-2 text-sm text-neutral-600">
            <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full bg-neutral-500 text-xs text-white"
              style={{ backgroundColor: adder?.avatarBg }}>{Array.from(name)[0]}</span>
            添加人：{name}
          </p>
        </div>
        <CategorySticker category={item.category} className="size-10" />
      </div>
      <Notes text={item.description} />
    </article>
  );
}

export function DeleteStopButton({ title, onDelete, icon, cancelProposal }: {
  title: string; onDelete: () => void; icon?: boolean; cancelProposal?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = cancelProposal ? '取消此提议' : '删除';
  return <>
    <button type="button" className={icon ? action : 'min-h-11 min-w-11 text-terracotta-dark cursor-pointer'}
      aria-label={label} onClick={() => dialog.current?.showModal()}>{icon ? <Trash2 size={20} /> : label}</button>
    <dialog ref={dialog} aria-label={cancelProposal ? label : '删除景点'} onCancel={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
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
