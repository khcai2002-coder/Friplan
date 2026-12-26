import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { useT } from '../../../i18n';
import { ticketHint } from '../../../utils/gestureHints';
import { isRealMode } from '../../../firebase/config';
import { historyOrder, outsideTapAction, ticketModel, ticketOrder } from '../../../utils/ticket';
import { paperHeight, ticketLayout, ticketOffset } from '../../../utils/ticketLayout';
import { editable } from '../../../utils/tripRules';
import type { BoardingProps, TicketActions } from '../drawers/BoardingPassDrawer';
import { RemovedPeopleSection, TicketAvatar, TicketCard, TicketPaper, ticketActions, ticketStyle } from './TicketCard';
import { TicketDialog } from './TicketDialog';
import { TicketForm } from './TicketForm';

function Secondary({ actions, organizer, onClose }: {
  actions?: TicketActions; organizer: boolean; onClose: () => void;
}) {
  const { t } = useT();
  if (!actions) return null;
  const { trip } = actions;
  return <div className="tk-tools">
    {isRealMode && trip.albumUrl && <a href={trip.albumUrl} target="_blank" rel="noopener noreferrer"
      data-testid="boarding-open-album">{trip.albumLabel || t('ticket.externalAlbum')}</a>}
    {(!isRealMode || (editable(trip) && (organizer || !trip.albumUrl))) && (
      <button disabled={isRealMode && !organizer}
        data-testid={isRealMode ? 'boarding-edit-album' : 'boarding-open-album'}
        onClick={() => { onClose(); actions.onOpenAlbumNotice(); }}>
        {t(!isRealMode ? 'ticket.externalAlbum' : organizer ? 'ticket.setAlbum' : 'ticket.noAlbumSet')}
      </button>
    )}
    {!isRealMode && <button data-testid="boarding-role-switch" onClick={actions.onToggleRole}>{t('ticket.switchDemoRole')}</button>}
  </div>;
}

type Swipe = { id: number; x: number; y: number; front: boolean; axis?: 'x' | 'y' };

export function TicketStack(props: BoardingProps) {
  const { t } = useT();
  const { mode, trips, currentMember: me, openingId, actions, onBrowse, onChoose, onClose, onToast, toast } = props;
  const { history, stampId } = mode;
  const { onStampFinish } = props;
  useEffect(() => {
    if (!stampId) return;
    const timer = window.setTimeout(onStampFinish, 1500);
    return () => window.clearTimeout(timer);
  }, [stampId, onStampFinish]);

  const list = (history ? historyOrder : ticketOrder)(trips, me.id);
  const n = list.length;
  const index = Math.max(0, list.findIndex(t => t.id === (openingId || actions?.trip.id)));
  const front = list[index];
  const live = front && actions?.trip.id === front.id ? actions : undefined;
  const model = front && ticketModel(front, me.id);
  const available = front && ticketActions(front, me.id);
  const aw = available?.width ?? 0;
  const overlay = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [formHeight, setFormHeight] = useState(0);
  const [editing, setEditing] = useState<string | null>(mode.create ? 'new' : null);
  const [slid, setSlid] = useState(false);
  const [dialog, setDialog] = useState<'delete' | 'people'>();
  const [deleting, setDeleting] = useState(false);
  const [drag, setDrag] = useState<{ x?: number; y?: number }>();
  const gesture = useRef<Swipe | null>(null);
  const moved = useRef(false);
  const lastWheel = useRef(0);
  const natural = ticketLayout(size.width, size.height, n, history);
  // The extra tools need two 44px rows on a short screen.
  const layout = n > 1 && size.height - natural.controlsY < 90
    ? ticketLayout(size.width, size.height, n, history, 96) : natural;
  const controlsTop = n ? layout.controlsY : size.height * .45 + layout.addHeight + 8;
  const h = editing && formHeight ? paperHeight(layout.w, formHeight) : layout.hf;
  const top = Math.max(64, (size.height - h) / 2);
  const loading = !!openingId && !actions;
  const blocked = !!editing || !!dialog || deleting || loading;

  useLayoutEffect(() => {
    const node = overlay.current!;
    node.showModal();
    closeButton.current?.focus({ preventScroll: true });
    const syncSize = () => {
      const width = node.clientWidth;
      const height = node.clientHeight;
      if (width <= 0 || height <= 0) return;
      setSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncSize();
    };
    const observer = new ResizeObserver(syncSize);
    observer.observe(node);
    window.addEventListener('pageshow', syncSize);
    window.addEventListener('orientationchange', syncSize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      window.removeEventListener('pageshow', syncSize);
      window.removeEventListener('orientationchange', syncSize);
      document.removeEventListener('visibilitychange', onVisibility);
      node.close();
      document.getElementById('desk-card-boarding')?.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    overlay.current!.scrollTop = 0;
    setSlid(false);
    setDialog(undefined);
    setDrag(undefined);
    if (!overlay.current!.contains(document.activeElement)) closeButton.current?.focus({ preventScroll: true });
    if (editing && editing !== 'new' && (!live || editing !== front?.id || !editable(live.trip))) {
      setEditing(null);
    }
  }, [front?.id, me.id, editing, live?.trip.deleting, live?.trip.isHistory]);

  function close() {
    if (deleting || editing || history || mode.frontId) return onClose();
    const node = overlay.current!;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return onClose();
    if (node.inert) return;
    node.inert = true;
    node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).onfinish = onClose;
  }

  function tapOutside() {
    if (deleting || dialog) return;
    const action = outsideTapAction({
      deskId: props.deskId, frontId: live?.trip.id, editing: !!editing,
      browsedId: mode.afterRemoval ? undefined : mode.frontId,
    });
    if (action === 'enter') onChoose(front.id);
    if (action === 'close') close();
  }

  function go(step: number) {
    if (blocked || n < 2) return;
    setSlid(false);
    if (document.activeElement?.closest('.tk-ticket')) closeButton.current?.focus({ preventScroll: true });
    onBrowse(list[(index + step + n) % n].id);
  }

  function begin(event: PointerEvent) {
    moved.current = false;
    if (blocked || !event.isPrimary || event.button || (event.target as Element).closest('.tk-dialog')) return;
    gesture.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      front: !!(event.target as Element).closest('.tk-front'),
    };
  }

  function move(event: PointerEvent) {
    const p = gesture.current;
    if (!p || p.id !== event.pointerId) return;
    const dx = event.clientX - p.x, dy = event.clientY - p.y;
    if (!p.axis) {
      if (Math.hypot(dx, dy) < 9) return;
      p.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      moved.current = true;
      overlay.current!.setPointerCapture(p.id);
    }
    if (p.axis === 'x' && p.front) {
      const x = Math.min(0, (slid ? -aw : 0) + dx);
      setDrag({ x: !aw ? Math.max(-14, x * .12) : x < -aw ? -aw + (x + aw) * .25 : x });
    } else if (p.axis === 'y' && n > 1) {
      setDrag({ y: Math.max(-46, Math.min(46, dy * .45)) });
    }
  }

  function end(event: PointerEvent) {
    const p = gesture.current;
    if (!p || p.id !== event.pointerId) return;
    gesture.current = null;
    setDrag(undefined);
    if (event.type === 'pointercancel') return;
    const dx = event.clientX - p.x, dy = event.clientY - p.y;
    if (p.axis === 'x' && p.front) setSlid(aw > 0 && (slid ? dx < 36 : dx < -36));
    if (p.axis === 'y' && Math.abs(dy) > 36) go(dy > 0 ? 1 : -1);
  }

  async function remove() {
    if (!live || deleting) return;
    const next = history && n > 1 && list[(index + 1) % n];
    setDeleting(true);
    try {
      await live.onDeleteTrip(front.id);
      setSlid(false);
      if (next && overlay.current?.open) onBrowse(next.id, true);
      onToast(t('ticket.tripDeleted'));
    } catch {
      onToast(t('ticket.deleteFailed'));
    } finally {
      setDeleting(false);
    }
  }

  const editStyle = { height: h, transform: `translateY(${top}px)`, zIndex: 30 };
  const form = editing && <TicketForm {...props} actions={editing === 'new' ? undefined : live}
    width={layout.w} onHeight={setFormHeight} onFinish={() => { setEditing(null); closeButton.current?.focus(); }} />;
  const hint = ticketHint(n, history, available);
  return <dialog ref={overlay} className={'tk-ui tk-overlay' + (editing ? ' tk-edit' : '')}
    data-testid="desk-drawer-boarding" aria-label={t(history ? 'header.historyTrips' : 'ticket.boardingPass')}
    onCancel={e => { e.preventDefault(); close(); }}
    onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    onClickCapture={e => { if (moved.current && e.detail) e.stopPropagation(); }}
    onClick={e => { if (e.target === e.currentTarget) tapOutside(); }}
    onWheel={e => {
      if (blocked || (e.target as Element).closest('.tk-dialog')) return;
      const now = Date.now();
      if (Math.abs(e.deltaY) < 8 || now - lastWheel.current < 380) return;
      lastWheel.current = now;
      go(e.deltaY > 0 ? -1 : 1);
    }}
    onKeyDown={e => {
      if (blocked || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      go(e.key === 'ArrowUp' ? 1 : -1);
    }}>
    <h2>{editing ? t(editing === 'new' ? 'ticket.newTrip' : 'ticket.editTrip') : history ? t('header.historyTrips') : ''}</h2>
    <button type="button" ref={closeButton} className="tk-icon tk-close" aria-label={t('common.close')} onClick={close}><X /></button>
    <div className="tk-stage" style={{ ...ticketStyle(layout), height: editing ? top + h + 30 : 0 }}>
      {list.map((trip, i) => {
        const depth = (i - index + n) % n;
        const { top: y, scale, visible } = ticketOffset(layout, depth);
        const edit = editing === trip.id && !!live;
        const label = depth ? ticketModel(trip, me.id) : model;
        const hidden = !visible || (!!editing && !edit);
        const controls = !depth && live && !deleting ? {
          choose: () => onChoose(trip.id),
          x: drag?.x ?? (slid ? -aw : 0), open: slid, toggle: () => setSlid(!slid),
          edit: () => setEditing(trip.id), remove: () => setDialog('delete'), people: () => setDialog('people'),
        } : undefined;
        return <div key={trip.id} inert={hidden || deleting || loading}
          className={'tk-ticket ' + (depth ? 'tk-back' : 'tk-front') + (!depth && drag ? ' tk-drag' : '')}
          style={edit ? editStyle : {
            height: layout.hf, zIndex: 20 - depth, opacity: hidden ? 0 : 1,
            transform: `translateY(${y + (depth ? 0 : drag?.y ?? 0)}px) scale(${scale})`,
            ...{ '--s': layout.s + 'px' },
          }}>
          {edit ? form : <>
            <TicketCard trip={trip} memberId={me.id} unit={layout.u} controls={controls}
              back={!!depth} stamp={trip.id === stampId} hint={controls && !blocked ? hint : undefined} />
            {depth > 0 && <button type="button" className="tk-hit"
              aria-label={t('ticket.switchToTrip', { title: label.title })}
              onClick={() => go(depth)} />}
          </>}
        </div>;
      })}
      {!history && <div className={'tk-ticket' + (editing === 'new' ? '' : ' tk-add')}
        inert={!!editing && editing !== 'new' || deleting || loading}
        style={editing === 'new' ? editStyle : {
          height: layout.addHeight, opacity: editing ? 0 : 1,
          transform: `translateY(${layout.addY}px) scale(${n ? .965 : 1})`,
        }}>
        {editing === 'new' ? form : <>
          <TicketPaper />
          <button type="button" className="tk-hit" aria-label={t('ticket.addNewTrip')} onClick={() => setEditing('new')} />
          <span className="tk-label" style={{ height: n ? layout.ah : '100%' }}><Plus />{t('ticket.addNewTrip')}</span>
        </>}
      </div>}
    </div>
    {!editing && <div className="tk-controls" inert={deleting} style={{ top: controlsTop }}>
      {n > 1 && <div className="sr-only">
        <button type="button" tabIndex={-1} disabled={blocked} onClick={() => go(1)}>{t('ticket.prevCard')}</button>
        <span aria-live="polite" aria-atomic="true">{t('ticket.cardPosition', { index: index + 1, total: n })}</span>
        <button type="button" tabIndex={-1} disabled={blocked} onClick={() => go(-1)}>{t('ticket.nextCard')}</button>
      </div>}
      {loading ? <span>{t('ticket.loadingTrip')}</span> : !n && history && <span>{t('ticket.noHistoryTrips')}</span>}
      <Secondary actions={live} organizer={!!model?.isOrganizer} onClose={() => onChoose(front.id)} />
      <small>{t('ticket.version', { sha: __BUILD_SHA__ })}</small>
    </div>}
    {toast && !dialog && <div role="status" className="tk-toast">{toast}</div>}
    {dialog === 'delete' && live && <TicketDialog title={t('ticket.deleteTripTitle', { title: model.title })} danger confirm={t('common.delete')}
      toast={toast} onClose={() => setDialog(undefined)} onConfirm={remove}>
      {t('ticket.deleteTripBody')}
    </TicketDialog>}
    {dialog === 'people' && live && <TicketDialog title={t('ticket.companionsCount', { count: front.members.length })} cancel={t('common.close')}
      toast={toast} onClose={() => setDialog(undefined)}>
      {front.members.map(person => <div className="tk-row" key={person.id}>
        <TicketAvatar person={person} /><span>{person.id === me.id ? t('ticket.memberSelf', { name: person.name }) : person.name}</span>
        {person.role === 'organizer' && <em>{t('ticket.organizer')}</em>}
      </div>)}
      <RemovedPeopleSection trip={live.trip} role={me.role} onAllowRejoin={live.onAllowRejoin} onToast={onToast} />
    </TicketDialog>}
  </dialog>;
}
