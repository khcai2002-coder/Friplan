import { useRef, type ReactNode } from 'react';
import { AlarmClock, MapPin, Pencil, Star, Trash2 } from 'lucide-react';
import { useT } from '../../i18n';
import type { ItineraryItem, Member, PollProposal, Trip } from '../../types/trip';
import { editable as tripEditable, canManageItem, stopAdderLabel, extractTextSegments } from '../../utils/tripRules';
import { canChangeAdoptedStop } from '../../utils/polls';
import { CategorySticker } from '../ItineraryIcons';
import type { DrawerProps } from './DeskModuleDrawers';

export function stopAdder(trip: Trip, item: ItineraryItem | PollProposal) {
  const poll = 'proposerId' in item;
  const id = poll ? item.proposerId : item.fromPollId
    ? trip.polls.find(p => p.id === item.fromPollId)?.proposerId : item.addedBy;
  const member = trip.members.find(m => m.id === id);
  return { id, member, name: stopAdderLabel({ addedBy: id, createdBy: poll ? item.proposerName : item.createdBy }, trip) };
}

export function Avatar({ member, name }: { member?: Pick<Member, 'name' | 'avatarBg'>; name?: string }) {
  const { t } = useT();
  const label = name ?? (member?.name || t('common.companion'));
  return <span role="img" aria-label={label} title={label} style={{ backgroundColor: member?.avatarBg }}
    className="grid size-7 shrink-0 place-items-center rounded-full bg-neutral-500 text-xs text-white">
    {Array.from(label)[0]}
  </span>;
}

function Notes({ text, notebook }: { text: string; notebook?: boolean }) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return null;
  return (
    <ul className={`min-w-0 wrap-anywhere ${notebook ? 'planner-notes' : 'text-base border-t border-black/15'}`}>
      {lines.map((line, i) => (
        <li key={i} className={`relative whitespace-pre-wrap pl-5 ${notebook ? '' : 'border-b border-black/15 py-1'}`}>
          <span aria-hidden className="absolute left-1">•</span>
          {extractTextSegments(line).map((part, index) => part.type === 'link' ? (
            <a key={index} href={part.url} target="_blank" rel="noopener noreferrer"
              className={`break-all underline underline-offset-2 ${notebook ? '' : 'text-blue-700'}`}>{part.text}</a>
          ) : part.text)}
        </li>
      ))}
    </ul>
  );
}

export function NotebookEntry({ item, member, name, status, actions, onFocus }: {
  item: ItineraryItem | PollProposal;
  member?: Member;
  name: string;
  status?: ReactNode;
  actions?: ReactNode;
  onFocus?: () => void;
}) {
  const { t } = useT();
  const place = <>
    <span className="grid h-(--rule-step) shrink-0 place-items-center"><MapPin size={20} strokeWidth={1.6} /></span>
    <span className="min-w-0">{item.title || item.location}</span>
  </>;
  return (
    <article>
      <div className="flex items-start gap-1.5">
        <time className="planner-time shrink-0 tabular-nums">
          <AlarmClock size={20} strokeWidth={1.6} />{item.time || '--:--'}
        </time>
        {status}
        <div className="ml-auto flex h-(--rule-step) shrink-0 items-center">
          <CategorySticker category={item.category} className="size-8" />
          {actions}
        </div>
      </div>
      {onFocus
        ? <button type="button" title={item.location} onClick={onFocus} className="flex max-w-full cursor-pointer gap-2 text-left">{place}</button>
        : <h3 title={item.location} className="flex gap-2">{place}</h3>}
      <p className="flex items-end gap-2">
        <span className="min-w-0">{t('stop.addedBy', { name })}</span>
        <span className="grid h-(--rule-step) shrink-0 place-items-center"><Avatar member={member} name={name} /></span>
      </p>
      <Notes text={item.description} notebook />
    </article>
  );
}

type StopRowProps = Pick<DrawerProps, 'trip' | 'onOpenMemo' | 'onEditItem' | 'onDeleteItem' |
  'onCancelProposal' | 'onSetDayPrimaryItem'> & {
  item: ItineraryItem | PollProposal;
  memberId: string;
  primary: boolean;
  notebook?: boolean;
  onFocus?: () => void;
};

const action = 'stop-action grid size-11 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-black/5';

export function StopRow({ trip, item, memberId, primary, notebook, onFocus, onOpenMemo, onEditItem,
  onDeleteItem, onSetDayPrimaryItem, onCancelProposal }: StopRowProps) {
  const { t } = useT();
  const poll = 'proposerId' in item;
  const pending = !poll && !item.fromPollId && item.confirmed === false;
  const canPin = !poll && !item.fromPollId && tripEditable(trip);
  const { member: adder, name } = stopAdder(trip, item);
  const editable = !poll && (item.fromPollId ? canChangeAdoptedStop(trip, item, memberId)
    : canManageItem(trip, item, memberId));
  const status = poll || pending ? (
    <button type="button" className={notebook ? 'flex min-h-(--rule-step) min-w-0 items-center cursor-pointer' : 'min-h-11 min-w-0 cursor-pointer'}
      onClick={() => onOpenMemo({ kind: poll ? 'poll' : 'pending', id: item.id })}>
      <span className={`inline-block max-w-full rounded-full px-2 leading-tight [overflow-wrap:anywhere] ${notebook ? 'py-0.5' : 'py-1 text-sm font-medium'} ${poll ? 'bg-blue-100 text-blue-900' : 'bg-amber-100 text-amber-900'}`}>
        {t(poll ? 'stop.pendingVote' : 'stop.pendingConfirm')}
      </span>
    </button>
  ) : null;
  const actions = !poll && (
    <div className="ml-auto flex shrink-0">
      {!pending && (!item.fromPollId || primary) && (
        <button type="button" aria-pressed={primary} aria-label={t('stop.setDayPrimary')}
          data-testid={`set-day-primary-${item.id}`} className={action}
          disabled={!canPin} onClick={() => onSetDayPrimaryItem(item.day, item.id)}>
          <Star size={20} className={primary ? 'fill-amber-400 text-amber-600' : canPin ? '' : 'text-neutral-400'} />
        </button>
      )}
      {editable && <>
        <button type="button" className={action} aria-label={t('common.edit')} onClick={() => onEditItem(item)}>
          <Pencil size={19} />
        </button>
        <DeleteButton title={item.title} variant="icon" cancelProposal={!!item.fromPollId}
          onDelete={() => item.fromPollId ? onCancelProposal(item) : onDeleteItem(item.id)} />
      </>}
    </div>
  );
  if (notebook) {
    return <NotebookEntry item={item} member={adder} name={name} status={status} actions={actions}
      onFocus={!poll ? onFocus : undefined} />;
  }

  const place = <>
    <MapPin size={22} strokeWidth={1.6} className="shrink-0" />
    <span className="min-w-0">{item.title || item.location}</span>
  </>;
  const placeClass = 'flex min-h-9 max-w-full min-w-0 items-center gap-2 text-left text-xl font-bold';
  return (
    <article className="w-full min-w-0 wrap-anywhere">
      <div className="flex min-h-11 items-center gap-1.5">
        <AlarmClock size={22} strokeWidth={1.6} className="shrink-0" />
        <time className="shrink-0 whitespace-nowrap text-[22px] font-bold tabular-nums">{item.time || '--:--'}</time>
        {status}
        {actions}
      </div>
      {onFocus && !poll
        ? <button type="button" title={item.location} onClick={onFocus} className={placeClass + ' cursor-pointer'}>{place}</button>
        : <div title={item.location} className={placeClass}>{place}</div>}
      <p className="flex items-center gap-2 py-1 text-sm text-neutral-600">
        <Avatar member={adder} name={name} />
        <span className="min-w-0 flex-1">{t('stop.addedBy', { name })}</span>
        <CategorySticker category={item.category} className="size-9" />
      </p>
      <Notes text={item.description} />
    </article>
  );
}

export function DeleteButton({ title, onDelete, variant, cancelProposal }: {
  title: string; onDelete: () => void; variant?: 'icon' | 'memo'; cancelProposal?: boolean;
}) {
  const { t } = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const label = t(cancelProposal ? 'stop.cancelProposal' : 'common.delete');
  const memo = variant === 'memo';
  const style = memo ? 'flex h-full w-20 items-center justify-center gap-1 bg-red-600 text-white cursor-pointer'
    : variant === 'icon' ? action : 'min-h-11 min-w-11 text-terracotta-dark cursor-pointer';
  return <>
    <button type="button" className={style} aria-label={label} onClick={() => dialog.current?.showModal()}>
      {variant !== 'icon' && label}
      {variant && <Trash2 size={memo ? 17 : 20} />}
    </button>
    <dialog ref={dialog} aria-label={memo ? t('stop.deleteMemoTitle') : cancelProposal ? label : t('stop.deleteStopTitle')}
      onCancel={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
      className="m-auto w-72 rounded-xl bg-sand p-4 text-sm text-espresso shadow-xl backdrop:bg-black/40">
      <p className="[overflow-wrap:anywhere]">{cancelProposal
        ? t('stop.confirmCancelProposal', { title })
        : memo ? t('stop.confirmDeleteMemo', { title }) : t('stop.confirmDeleteStop', { title })}</p>
      <div className="mt-3 flex justify-end gap-3">
        <button type="button" className="min-h-11 px-3 cursor-pointer" onClick={() => dialog.current?.close()}>{t('common.cancel')}</button>
        <button type="button" className="min-h-11 rounded-lg bg-terracotta-dark px-3 text-white cursor-pointer"
          onClick={() => { dialog.current?.close(); onDelete(); }}>{t(cancelProposal ? 'stop.confirmCancel' : 'stop.confirmDelete')}</button>
      </div>
    </dialog>
  </>;
}
