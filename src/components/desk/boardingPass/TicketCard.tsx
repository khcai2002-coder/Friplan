import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { ticketImages } from '../../../assets/ticketImages';
import type { Member, Trip } from '../../../types/trip';
import { canAddCompanion, canDeleteFromTicket, ticketMember, ticketModel } from '../../../utils/ticket';
import { ticketFit, type ticketSize } from '../../../utils/ticketLayout';
import { generateBarcodeBars } from '../../../utils/tripTicketMeta';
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
    <span className="tk-org">发起人 {organizer?.name}</span>
  </>;
  return <>
    {controls && actions && actions.width > 0 && (
      <div className="tk-acts" inert={!controls.open} style={{ visibility: controls.x ? 'visible' : 'hidden' }}>
        {actions.edit && <button type="button" data-testid="boarding-edit-toggle" onClick={controls.edit}><Pencil />编辑</button>}
        {actions.del && <button type="button" className="tk-red" onClick={controls.remove}><Trash2 />删除</button>}
      </div>
    )}
    <span className="tk-card" inert={back} style={{ transform: controls?.x ? `translateX(${controls.x}px)` : undefined }}
      onClick={event => {
        if (controls?.open && !(event.target as Element).closest('button')) controls.toggle();
      }}>
      <TicketPaper />
      {controls && !controls.open && <button type="button" className="tk-hit"
        aria-label={`进入旅程：${title}`} onClick={controls.choose} />}
      <span className="tk-main">
        <span className="tk-head" ref={head}><b>{country}</b><span>{city}</span></span>
        {controls && actions && actions.width > 0 && <button type="button" className="tk-icon tk-more"
          aria-expanded={controls.open} aria-label={actions.edit ? actions.del ? '更多：编辑或删除' : '更多：编辑' : '更多：删除'}
          onClick={controls.toggle}><span><Ellipsis size={20} /></span></button>}
        <span className="tk-dates tk-fade">
          <span><b>{model.dateStart}</b>出发</span>
          <span><span className="tk-fly"><svg aria-hidden viewBox="0 0 24 24">
            <path d="M22 12c0-.9-.8-1.5-1.7-1.5H15L10 2H7.8l2.5 8.5H5.5L3.7 8H2l1.2 4L2 16h1.7l1.8-2.5h4.8L7.8 22H10l5-8.5h5.3c.9 0 1.7-.6 1.7-1.5z" />
          </svg></span>{model.days} 天</span>
          <span><b>{model.dateEnd}</b>返回</span>
        </span>
        {hint && <span className="desk-gesture-hint">{hint}</span>}
      </span>
      <span className="tk-stub tk-fade">
        <span className="tk-ttl">{title}</span>
        {controls ? <button type="button" className="tk-ppl" aria-label={`查看全部 ${trip.members.length} 位同行的人`}
          onClick={controls.people}>{people}</button> : <span className="tk-ppl">{people}</span>}
        <svg aria-hidden className="tk-bar" viewBox="0 0 100 40" preserveAspectRatio="none">
          {generateBarcodeBars(trip.id + country, 100).map(bar =>
            <rect key={bar.x} x={bar.x} width={bar.width} height="40" />)}
        </svg>
      </span>
      {model.done && <span className={'tk-stamp tk-fade' + (stamp ? ' tk-new' : '')}>已完成</span>}
    </span>
  </>;
}
