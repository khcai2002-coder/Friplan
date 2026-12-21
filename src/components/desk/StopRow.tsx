import { useRef } from 'react';
import { MapPin, Star } from 'lucide-react';
import type { ItineraryItem } from '../../types/trip';
import { canEditTimelineItem, extractTextSegments, formatCurrencyAmount } from '../../utils/tripRules';
import { CategorySticker } from '../ItineraryIcons';
import { AdoptedActions, AdoptedTag } from './AdoptedStop';
import type { DrawerProps } from './DeskModuleDrawers';
import { ConfirmChip } from './StampButton';

function Note({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap text-[13px] leading-5">
    {extractTextSegments(text).map((part, index) => part.type === 'link' ? (
      <a key={index} href={part.url} target="_blank" rel="noopener noreferrer"
        className="text-blue-700 underline underline-offset-2">{part.text}</a>
    ) : part.text)}
  </p>;
}

type StopRowProps = Pick<DrawerProps, 'trip' | 'role' | 'onConfirmItem' | 'onEditItem' | 'onDeleteItem' | 'onCancelProposal'> & {
  item: ItineraryItem;
  memberId: string;
  onFocus?: () => void;
  onSetDayPrimaryItem?: DrawerProps['onSetDayPrimaryItem'];
  children?: React.ReactNode;
};

export function StopRow({ trip, item, role, memberId, onFocus, onConfirmItem, onEditItem, onDeleteItem,
  onSetDayPrimaryItem, onCancelProposal, children }: StopRowProps) {
  const editable = canEditTimelineItem(role, trip.status, item.addedBy, memberId);
  const pending = !item.fromPollId && item.confirmed === false;
  const heading = <>
    <CategorySticker category={item.category} className="size-11" />
    <span className="min-w-0">
      <span className="flex flex-wrap items-center gap-x-1 font-mono text-xs font-bold text-terracotta-dark">
        Day {item.day} · <time>{item.time}</time>
        {item.isDayPrimary && !item.cancelled && <Star size={14} fill="currentColor" aria-label="当天地图主位置" />}
      </span>
      <span className="font-serif text-base font-bold">{item.title}</span>
    </span>
  </>;
  const layout = 'flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left';
  return (
    <article className={`min-h-11 space-y-1 py-2 text-xs text-espresso [overflow-wrap:anywhere] ${pending ? 'bg-[#FAECE7]/60' : ''}`}>
      <div className="flex items-start gap-1">
        {onFocus && !item.cancelled
          ? <button type="button" onClick={onFocus} className={layout + ' cursor-pointer hover:text-terracotta-dark'}>{heading}</button>
          : <div className={layout + (item.cancelled ? ' line-through' : '')}>{heading}</div>}
        {item.fromPollId && <AdoptedTag item={item} />}
        {pending && <ConfirmChip disabled={!editable} onConfirm={() => onConfirmItem(item)} />}
        {children}
      </div>
      <p className="flex items-center gap-1 text-[#705C4E]">
        <MapPin size={14} className="shrink-0" />
        <span className="truncate" title={item.location}>{item.location}</span>
      </p>
      {pending && item.pendingNote && <Note text={`要确认：${item.pendingNote}`} />}
      {item.description && <Note text={item.description} />}
      {!item.cancelled && <div className="flex flex-wrap items-center gap-x-2 font-semibold">
        {item.costAmount > 0 && <span className="rounded-md bg-cream-deep px-2 py-1 font-mono">{formatCurrencyAmount(item.currency, item.costAmount)}</span>}
        {item.addedBy && <span className="text-[#705C4E]">{trip.members.find(m => m.id === item.addedBy)?.name ?? '旅伴'} 添加</span>}
        {item.fromPollId ? (
          <AdoptedActions trip={trip} item={item} memberId={memberId} onEditItem={onEditItem} onCancelProposal={onCancelProposal} />
        ) : editable && <>
          {onSetDayPrimaryItem && !item.isDayPrimary && (
            <button type="button" data-testid={`set-day-primary-${item.id}`} className="min-h-11 cursor-pointer text-terracotta-dark"
              onClick={() => onSetDayPrimaryItem(item.day, item.id)}>设为当天主位置</button>
          )}
          <button type="button" className="ml-auto min-h-11 min-w-11 cursor-pointer" onClick={() => onEditItem(item)}>编辑</button>
          <DeleteStopButton title={item.title} onDelete={() => onDeleteItem(item.id)} />
        </>}
      </div>}
    </article>
  );
}

export function DeleteStopButton({ title, onDelete }: { title: string; onDelete: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="min-h-11 min-w-11 text-terracotta-dark cursor-pointer" onClick={() => dialog.current?.showModal()}>删除</button>
    <dialog ref={dialog} aria-label="删除景点" onCancel={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      className="m-auto w-72 rounded-xl bg-sand p-4 text-sm text-espresso shadow-xl backdrop:bg-black/40">
      <p className="[overflow-wrap:anywhere]">确定删除「{title}」？</p>
      <div className="mt-3 flex justify-end gap-3">
        <button type="button" className="min-h-11 px-3 cursor-pointer" onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" className="min-h-11 rounded-lg bg-terracotta-dark px-3 text-white cursor-pointer"
          onClick={() => { dialog.current?.close(); onDelete(); }}>确认删除</button>
      </div>
    </dialog>
  </>;
}
