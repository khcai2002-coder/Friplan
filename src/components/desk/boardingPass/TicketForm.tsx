import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { useT } from '../../../i18n';
import { isRealMode } from '../../../firebase/config';
import type { Member } from '../../../types/trip';
import {
  canAddCompanion, canEditTicketMeta, canRemoveFromTicket, datesShrinkImpact,
  pastCompanions, resolveSavedTripTitle, shrinkImpactChanged, type PastCompanion, type ShrinkImpact,
} from '../../../utils/ticket';
import { isHistoryTrip } from '../../../utils/tripRules';
import { validateTripDates } from '../../../utils/tripDates';
import { formatDestination, splitDestination } from '../../../utils/tripTicketMeta';
import { cityLabel } from '../../../utils/destinationLabel';
import { DestinationFields } from '../../DestinationFields';
import type { BoardingProps } from '../drawers/BoardingPassDrawer';
import { RemovedPeopleSection, TicketAvatar, TicketPaper } from './TicketCard';
import { TicketDialog } from './TicketDialog';

function CompanionPicker({ people, onClose, onAdd }: {
  people: PastCompanion[]; onClose: () => void; onAdd: (selected: PastCompanion[]) => void;
}) {
  const { t } = useT();
  const [selected, setSelected] = useState<PastCompanion[]>([]);
  if (!people.length) return <TicketDialog title={t('ticket.addPastCompanions')} cancel={t('ticket.gotIt')} onClose={onClose}>
    {t('ticket.allPastCompanionsAdded')}
  </TicketDialog>;
  return <TicketDialog title={t('ticket.addPastCompanions')} onClose={onClose} disabled={!selected.length}
    confirm={selected.length ? t('ticket.addPeopleCount', { count: selected.length }) : t('ticket.add')} onConfirm={() => onAdd(selected)}>
    {people.map(person => {
      const checked = selected.some(p => p.key === person.key);
      return <button key={person.key} type="button" className="tk-row" aria-pressed={checked}
        onClick={() => setSelected(checked ? selected.filter(p => p.key !== person.key) : [...selected, person])}>
        <TicketAvatar person={person} />
        <span>{person.name}<br /><span className="tk-note">{t('ticket.traveledTogether', { trips: person.tripLabels.join(t('common.listSep')) })}</span></span>
        <span className="tk-check">{checked && <Check size={18} />}</span>
      </button>;
    })}
  </TicketDialog>;
}

type FormProps = Pick<BoardingProps, 'trips' | 'currentMember' | 'creating' | 'onCreateTrip' | 'onAddCompanions' | 'actions' | 'onToast'> & {
  onFinish: () => void;
  onHeight: (height: number) => void;
  width: number;
};

export function TicketForm({ currentMember: me, trips, creating, actions, onCreateTrip,
  onAddCompanions, onFinish, onHeight, width, onToast }: FormProps) {
  const { t } = useT();
  // Retry companion writes against the trip already created by this form.
  const [createdId, setCreatedId] = useState<string>();
  const trip = actions?.trip ?? (createdId ? trips.find(t => t.id === createdId) : undefined);
  const editable = !trip || canEditTicketMeta(trip, me.role);
  const form = useRef<HTMLFormElement>(null);
  const titleBox = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(() => ({
    title: trip?.title ?? '', startDate: trip?.startDate ?? '', endDate: trip?.endDate ?? '',
    destination: splitDestination(trip?.destination ?? ''),
  }));
  const { title, destination, startDate, endDate } = draft;
  const [removed, setRemoved] = useState<Member[]>([]);
  const [selected, setSelected] = useState<PastCompanion[]>([]);
  const added = isRealMode && trip
    ? selected.filter(p => !trip.members.some(m => m.id === p.id))
    : selected;
  const [dialog, setDialog] = useState<'leave' | 'picker' | ShrinkImpact>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = saving || creating;
  const close = () => setDialog(undefined);
  const members = (trip?.members ?? [me]).filter(m => !removed.some(person => person.id === m.id));

  useLayoutEffect(() => {
    const box = titleBox.current!;
    box.style.height = '';
    box.style.height = Math.max(84, box.scrollHeight + 4) + 'px';
  }, [title, width]);
  useLayoutEffect(() => {
    const node = form.current!;
    const measure = () => onHeight(node.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [onHeight]);

  function invalid(selector: string, message: string) {
    setError(message);
    const field = form.current?.querySelector<HTMLInputElement>(selector);
    field?.setAttribute('aria-invalid', 'true');
    field?.focus();
  }

  async function save(confirmed = false) {
    if (busy) return;
    form.current?.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    setError('');
    const dates = validateTripDates(startDate, endDate);
    if (editable) {
      if (!destination.country) return invalid('input[required]', t('ticket.countryRequired'));
      if (!startDate) return invalid('[name=start]', t('ticket.startDateRequired'));
      if (!endDate) return invalid('[name=end]', t('ticket.endDateRequired'));
      if (!dates.ok) return invalid('[name=end]', dates.error);
      if (trip && dates.days < trip.daysCount && !actions?.stopsReady) {
        return onToast(t('ticket.syncingRetry'));
      }
      if (trip) {
        const { moved, hiddenCosts } = datesShrinkImpact(trip, startDate, endDate);
        if (!confirmed) {
          if (moved || hiddenCosts) return setDialog({ moved, hiddenCosts });
        } else {
          const shown = typeof dialog === 'object' ? dialog : { moved: 0, hiddenCosts: 0 };
          if (shrinkImpactChanged(shown, { moved, hiddenCosts })) {
            return setDialog({ moved, hiddenCosts });
          }
        }
      }
    }
    if (isRealMode && added.length && isHistoryTrip({ status: 'active', endDate })) {
      return invalid('[name=end]', t('ticket.endedNoCompanions'));
    }
    setSaving(true);
    try {
      let targetId = createdId ?? trip?.id;
      if (!createdId && editable && dates.ok) {
        const input = {
          title: resolveSavedTripTitle(title, destination, t),
          destination: formatDestination(destination), startDate, endDate, daysCount: dates.days,
        };
        if (!actions) {
          const id = await onCreateTrip(input);
          if (!id) return;
          targetId = id;
          if (isRealMode) setCreatedId(id);
        } else if (!await actions.onUpdateTripMeta({ ...input, members: actions.trip.members })) return;
      }
      if (actions) {
        for (const person of removed) {
          if (actions.trip.members.some(m => m.id === person.id)) await actions.onMemberAction(person);
        }
      }
      if (added.length) {
        try {
          await onAddCompanions(added, targetId);
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : t('ticket.addCompanionFailed'));
          return;
        }
      }
      if (actions) onToast(t('ticket.saved'));
      else if (isRealMode) onToast(t('ticket.tripAdded'));
      onFinish();
    } catch {
      setError(t('ticket.actionFailed'));
    } finally {
      setSaving(false);
    }
  }

  async function leave() {
    if (!actions || busy) return;
    setSaving(true);
    try {
      await actions.onMemberAction('leave');
      onToast(t('ticket.leftTrip'));
      onFinish();
    } catch {
      setError(t('ticket.actionFailed'));
    } finally {
      setSaving(false);
    }
  }

  function remove(person: Member) {
    if (person.id === me.id) return setDialog('leave');
    setRemoved([...removed, person]);
    onToast(t('ticket.removedPendingSave', { name: person.name }));
  }

  const canAdd = !trip || canAddCompanion(trip);
  const metaDisabled = !editable || busy || !!createdId;
  return <>
    <TicketPaper />
    <form className="tk-form" ref={form} data-testid="boarding-edit-form" noValidate
      onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className="tk-left">
        <div className="tk-btns tk-wide">
          <button type="button" className="tk-btn" disabled={busy} onClick={onFinish}>{t('common.cancel')}</button>
          <button type="submit" className="tk-btn tk-primary" data-testid="boarding-save-meta-btn" disabled={busy}>
            <Save size={20} />{t('common.save')}
          </button>
        </div>
        {!editable && <div className="tk-note tk-wide">{t('ticket.organizerOnlyHint')}</div>}
        <DestinationFields value={destination} disabled={metaDisabled}
          onChange={value => setDraft({ ...draft, destination: value })} />
        <label>{t('ticket.departure')}<input name="start" type="date" data-testid="trip-meta-start-input" value={startDate}
          disabled={metaDisabled} onChange={e => setDraft({ ...draft, startDate: e.target.value })} /></label>
        <label>{t('ticket.return')}<input name="end" type="date" data-testid="trip-meta-end-input" value={endDate}
          disabled={metaDisabled} onChange={e => setDraft({ ...draft, endDate: e.target.value })} /></label>
        {error && <div className="tk-error tk-wide" role="alert">{error}</div>}
      </div>
      <div className="tk-right">
        <label>{t('ticket.tripName')}<textarea ref={titleBox} maxLength={24} data-testid="trip-meta-title-input"
          disabled={metaDisabled} placeholder={destination.city ? t('ticket.defaultTitle', { place: cityLabel(destination.city) }) : t('ticket.tripTitlePlaceholder')} value={title}
          onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        <div className="tk-members">
          {members.map(person => {
            const self = person.id === me.id;
            const content = <><TicketAvatar person={person} />{self ? t('common.me') : person.name}</>;
            return actions && trip && canRemoveFromTicket(me, trip, person)
              ? <button type="button" key={person.id} className="tk-mm" disabled={busy}
                  aria-label={self ? t('ticket.leaveTrip') : t('ticket.removePerson', { name: person.name })} onClick={() => remove(person)}>
                  {content}<u>−</u>
                </button>
              : <div className="tk-mm" key={person.id}>{content}</div>;
          })}
          {added.map(person => isRealMode || editable ? <button type="button" key={person.key} className="tk-mm" disabled={busy}
            aria-label={t('ticket.cancelAddPerson', { name: person.name })} onClick={() => setSelected(added.filter(p => p !== person))}>
            <TicketAvatar person={person} />{person.name}<u>−</u>
          </button> : <div key={person.key} className="tk-mm"><TicketAvatar person={person} />{person.name}</div>)}
          {canAdd && <button type="button" className="tk-mm" aria-label={t('ticket.addPastCompanions')} disabled={busy}
            onClick={() => setDialog('picker')}><span className="tk-av tk-plus">+</span>{t('ticket.add')}</button>}
        </div>
      </div>
      {actions && <RemovedPeopleSection trip={actions.trip} role={me.role} disabled={busy}
        onAllowRejoin={actions.onAllowRejoin} onToast={onToast} />}
    </form>
    {dialog === 'picker' && <CompanionPicker onClose={close} onAdd={people => setSelected([...added, ...people])}
      people={pastCompanions(trips, trip ?? { id: createdId ?? '', members: [me], departed: [] }, me)
        .filter(p => (!isRealMode || p.viaTripId) && !added.some(a => a.key === p.key))} />}
    {dialog === 'leave' && <TicketDialog title={t('ticket.leaveTripTitle', { title })} confirm={t('ticket.leave')} danger onClose={close} onConfirm={leave}>
      {t('ticket.leaveTripBody')}
    </TicketDialog>}
    {typeof dialog === 'object' && <TicketDialog title={t('ticket.shrinkDatesTitle')} confirm={t('ticket.shrinkDatesConfirm')} onClose={close}
      onConfirm={() => save(true)}>
      {dialog.moved && dialog.hiddenCosts
        ? t('ticket.shrinkDatesBodyCosts', { count: dialog.moved, costs: dialog.hiddenCosts })
        : dialog.moved
          ? t('ticket.shrinkDatesBody', { count: dialog.moved })
          : t('ticket.shrinkDatesBodyCostsOnly', { costs: dialog.hiddenCosts })}
    </TicketDialog>}
  </>;
}
