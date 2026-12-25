import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useT } from '../../../i18n';
import { ticketImages } from '../../../assets/ticketImages';
import { isRealMode } from '../../../firebase/config';
import type { Member, Trip } from '../../../types/trip';
import {
  canAddCompanion, canDeleteFromTicket, canEditTicketMeta, organizerRemovedMembers, ticketMember, ticketModel,
} from '../../../utils/ticket';
import { ticketFit, type ticketSize } from '../../../utils/ticketLayout';
import { generateBarcodeBars } from '../../../utils/tripTicketMeta';
import { TicketDialog } from './TicketDialog';
import './ticket.css';

export function ticketStyle({ w, u, hf }: ReturnType<typeof ticketSize>) {
  return { '--w': w + 'px', '--u': u, '--hf': hf + 'px' } as CSSProperties;
}

export function TicketPaper() {
  return <span className="tk-paper" aria-hidden>
    {(['top', 'mid', 'bot'] as const).map(part =>
      <i key={part} className={'tk-' + part} style={{ backgroundImage: `url(${ticketImages[part]})` }} />)}
  </span>;
}

export function TicketAvatar({ person }: { person: Pick<Member, 'avatarBg' | 'name'> }) {
  return <span className="tk-av" style={{ backgroundColor: person.avatarBg }} aria-hidden>
    {Array.from(person.name).at(-1)}
  </span>;
}

export function RemovedPeopleSection({ trip, role, disabled, onAllowRejoin, onToast }: {
  trip: Trip;
  role: Member['role'];
  disabled?: boolean;
  onAllowRejoin?: (uid: string) => Promise<void>;
  onToast: (message: string) => void;
}) {
  const { t } = useT();
  const [allowingId, setAllowingId] = useState<string>();
  const [confirming, setConfirming] = useState<{ tripId: string; uid: string }>();
  const people = isRealMode && onAllowRejoin && canEditTicketMeta(trip, role)
    ? organizerRemovedMembers(trip)
    : [];
  const pending = confirming && confirming.tripId === trip.id
    ? people.find(person => person.id === confirming.uid && !person.rejoinAllowed)
    : undefined;
  useEffect(() => {
    if (confirming && !pending) setConfirming(undefined);
  }, [confirming, pending]);
  if (!people.length) return null;

  async function letBack(person: Trip['departed'][number]) {
    if (!onAllowRejoin || disabled || allowingId || person.rejoinAllowed) return;
    setAllowingId(person.id);
    try {
      await onAllowRejoin(person.id);
      onToast(t('ticket.letBackDone', { name: person.name }));
    } catch {
      onToast(t('ticket.letBackFailed'));
    } finally {
      setAllowingId(undefined);
    }
  }

  return <section className="tk-removed" aria-label={t('ticket.removedPeople', { count: people.length })}>
    <h3>{t('ticket.removedPeople', { count: people.length })}</h3>
    {people.map(person => <div className="tk-row" key={person.id}>
      <TicketAvatar person={person} />
      <span className="tk-row-name">{person.name}</span>
      {person.rejoinAllowed
        ? <em>{t('ticket.letBackAllowed')}</em>
        : <button type="button" className="tk-btn tk-row-btn" disabled={disabled || !!allowingId}
            aria-label={t('ticket.letBackAria', { name: person.name })}
            onClick={() => setConfirming({ tripId: trip.id, uid: person.id })}>
            {t('ticket.letBack')}
          </button>}
    </div>)}
    {pending && <TicketDialog
      title={t('ticket.letBack')}
      confirm={t('ticket.letBackConfirmYes')}
      disabled={disabled || !!allowingId}
      onClose={() => setConfirming(undefined)}
      onConfirm={() => void letBack(pending)}>
      {t('ticket.letBackConfirm', { name: pending.name })}
    </TicketDialog>}
  </section>;
}

export function ticketActions(trip: Trip, memberId: string) {
  const actor = ticketMember(trip, memberId);
  const edit = !!actor && canAddCompanion(trip);
  const del = !!actor && canDeleteFromTicket(trip, actor.role);
  const count = Number(edit) + Number(del);
  return { edit, del, width: count ? count * 76 + 4 : 0 };
}

type Controls = {
  choose: () => void;
  x: number;
  open: boolean;
  toggle: () => void;
  edit: () => void;
  remove: () => void;
  people: () => void;
};

export function TicketCard({ trip, memberId, unit, back, stamp, controls, hint }: {
  trip: Trip; memberId: string; unit: number; back?: boolean; stamp?: boolean; controls?: Controls; hint?: string;
}) {
  const { t } = useT();
  const model = ticketModel(trip, memberId);
  const { country, city, title, organizer, avatars, more } = model;
  const actions = controls && ticketActions(trip, memberId);
  const head = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = head.current!;
    const fit = () => {
      const name = node.firstElementChild!;
      const place = node.lastElementChild!;
      node.style.setProperty('--f', '1');
      if (node.scrollWidth > node.clientWidth || name.scrollWidth > name.clientWidth || place.scrollWidth > place.clientWidth) {
        const factor = ticketFit(node.clientWidth, name.scrollWidth, place.scrollWidth, unit);
        node.style.setProperty('--f', String(factor));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    document.fonts.addEventListener('loadingdone', fit);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', fit);
    };
  }, [unit, country, city, back]);

  const people = <>
    <span className="tk-avs">
      {avatars.map(person => <TicketAvatar key={person.id} person={person} />)}
      {more > 0 && <span className="tk-av tk-count">+{more}</span>}
    </span>
    <span className="tk-org">{t('ticket.organizerName', { name: organizer?.name ?? '' })}</span>
  </>;
  return <>
    {controls && actions && actions.width > 0 && (
      <div className="tk-acts" inert={!controls.open} style={{ visibility: controls.x ? 'visible' : 'hidden' }}>
        {actions.edit && <button type="button" data-testid="boarding-edit-toggle" onClick={controls.edit}><Pencil />{t('common.edit')}</button>}
        {actions.del && <button type="button" className="tk-red" onClick={controls.remove}><Trash2 />{t('common.delete')}</button>}
      </div>
    )}
    <span className="tk-card" inert={back} style={{ transform: controls?.x ? `translateX(${controls.x}px)` : undefined }}
      onClick={event => {
        if (controls?.open && !(event.target as Element).closest('button')) controls.toggle();
      }}>
      <TicketPaper />
      {controls && !controls.open && <button type="button" className="tk-hit"
        aria-label={t('ticket.enterTrip', { title })} onClick={controls.choose} />}
      <span className="tk-main">
        <span className="tk-head" ref={head}><b>{country}</b><span>{city}</span></span>
        {controls && actions && actions.width > 0 && <button type="button" className="tk-icon tk-more"
          aria-expanded={controls.open} aria-label={t(actions.edit ? actions.del ? 'ticket.moreEditOrDelete' : 'ticket.moreEdit' : 'ticket.moreDelete')}
          onClick={controls.toggle}><span><Ellipsis size={20} /></span></button>}
        <span className="tk-dates tk-fade">
          <span><b>{model.dateStart}</b>{t('ticket.departure')}</span>
          <span><span className="tk-fly"><svg aria-hidden viewBox="0 0 24 24">
            <path d="M22 12c0-.9-.8-1.5-1.7-1.5H15L10 2H7.8l2.5 8.5H5.5L3.7 8H2l1.2 4L2 16h1.7l1.8-2.5h4.8L7.8 22H10l5-8.5h5.3c.9 0 1.7-.6 1.7-1.5z" />
          </svg></span>{t('ticket.daysCount', { days: model.days })}</span>
          <span><b>{model.dateEnd}</b>{t('ticket.return')}</span>
        </span>
        {hint && <span className="desk-gesture-hint">{hint}</span>}
      </span>
      <span className="tk-stub tk-fade">
        <span className="tk-ttl">{title}</span>
        {controls ? <button type="button" className="tk-ppl" aria-label={t('ticket.viewAllCompanions', { count: trip.members.length })}
          onClick={controls.people}>{people}</button> : <span className="tk-ppl">{people}</span>}
        <svg aria-hidden className="tk-bar" viewBox="0 0 100 40" preserveAspectRatio="none">
          {generateBarcodeBars(trip.id + country, 100).map(bar =>
            <rect key={bar.x} x={bar.x} width={bar.width} height="40" />)}
        </svg>
      </span>
      {model.done && <span className={'tk-stamp tk-fade' + (stamp ? ' tk-new' : '')}>{t('ticket.completed')}</span>}
    </span>
  </>;
}
