import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { isRealMode } from '../../../firebase/config';
import type { Member } from '../../../types/trip';
import {
  canAddCompanion, canEditTicketMeta, canRemoveFromTicket, datesShrinkImpact,
  pastCompanions, type PastCompanion,
} from '../../../utils/ticket';
import { isHistoryTrip } from '../../../utils/tripRules';
import { validateTripDates } from '../../../utils/tripDates';
import { formatDestination, splitDestination } from '../../../utils/tripTicketMeta';
import { DestinationFields } from '../../DestinationFields';
import type { BoardingProps } from '../drawers/BoardingPassDrawer';
import { TicketAvatar, TicketPaper } from './TicketCard';
import { TicketDialog } from './TicketDialog';

function CompanionPicker({ people, onClose, onAdd }: {
  people: PastCompanion[]; onClose: () => void; onAdd: (selected: PastCompanion[]) => void;
}) {
  const [selected, setSelected] = useState<PastCompanion[]>([]);
  if (!people.length) return <TicketDialog title="添加以前的旅伴" cancel="知道了" onClose={onClose}>
    以前的旅伴都已经在这趟旅程里了。
  </TicketDialog>;
  return <TicketDialog title="添加以前的旅伴" onClose={onClose} disabled={!selected.length}
    confirm={selected.length ? `添加 ${selected.length} 人` : '添加'} onConfirm={() => onAdd(selected)}>
    {people.map(person => {
      const checked = selected.some(p => p.key === person.key);
      return <button key={person.key} type="button" className="tk-row" aria-pressed={checked}
        onClick={() => setSelected(checked ? selected.filter(p => p.key !== person.key) : [...selected, person])}>
        <TicketAvatar person={person} />
        <span>{person.name}<br /><span className="tk-note">一起去过或计划去：{person.tripLabels.join('、')}</span></span>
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
  const [dialog, setDialog] = useState<'leave' | 'picker' | number>();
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
      if (!destination.country) return invalid('input[required]', '请填写国家');
      if (!startDate) return invalid('[name=start]', '请选择出发日期');
      if (!endDate) return invalid('[name=end]', '请选择返回日期');
      if (!dates.ok) return invalid('[name=end]', dates.error);
      if (trip && dates.days < trip.daysCount && !actions?.stopsReady) {
        return onToast('行程尚未同步完成，请稍后重试');
      }
      if (trip && !confirmed) {
        const { moved } = datesShrinkImpact(trip, startDate, endDate);
        if (moved) return setDialog(moved);
      }
    }
    if (isRealMode && added.length && isHistoryTrip({ status: 'active', endDate })) {
      return invalid('[name=end]', '已结束的旅程不能添加旅伴');
    }
    setSaving(true);
    try {
      let targetId = createdId ?? trip?.id;
      if (!createdId && editable && dates.ok) {
        const input = {
          title: title.replace(/\s+/g, ' ').trim() || (destination.city.trim() || destination.country) + '之旅',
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
          setError(failure instanceof Error ? failure.message : '添加旅伴失败，请重试');
          return;
        }
      }
      if (actions) onToast('已保存');
      else if (isRealMode) onToast('新旅程已添加');
      onFinish();
    } catch {
      setError('操作失败，请重试');
    } finally {
      setSaving(false);
    }
  }

  async function leave() {
    if (!actions || busy) return;
    setSaving(true);
    try {
      await actions.onMemberAction('leave');
      onToast('你已退出旅程');
      onFinish();
    } catch {
      setError('操作失败，请重试');
    } finally {
      setSaving(false);
    }
  }

  function remove(person: Member) {
    if (person.id === me.id) return setDialog('leave');
    setRemoved([...removed, person]);
    onToast(`已移除 ${person.name}，保存后生效`);
  }

  const canAdd = !trip || canAddCompanion(trip);
  const metaDisabled = !editable || busy || !!createdId;
  return <>
    <TicketPaper />
    <form className="tk-form" ref={form} data-testid="boarding-edit-form" noValidate
      onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className="tk-left">
        <div className="tk-btns tk-wide">
          <button type="button" className="tk-btn" disabled={busy} onClick={onFinish}>取消</button>
          <button type="submit" className="tk-btn tk-primary" data-testid="boarding-save-meta-btn" disabled={busy}>
            <Save size={20} />保存
          </button>
        </div>
        {!editable && <div className="tk-note tk-wide">旅程资料由发起人修改。你可以添加旅伴，或退出旅程。</div>}
        <DestinationFields value={destination} disabled={metaDisabled}
          onChange={value => setDraft({ ...draft, destination: value })} />
        <label>出发<input name="start" type="date" data-testid="trip-meta-start-input" value={startDate}
          disabled={metaDisabled} onChange={e => setDraft({ ...draft, startDate: e.target.value })} /></label>
        <label>返回<input name="end" type="date" data-testid="trip-meta-end-input" value={endDate}
          disabled={metaDisabled} onChange={e => setDraft({ ...draft, endDate: e.target.value })} /></label>
        {error && <div className="tk-error tk-wide" role="alert">{error}</div>}
      </div>
      <div className="tk-right">
        <label>旅程名称<textarea ref={titleBox} maxLength={24} data-testid="trip-meta-title-input"
          disabled={metaDisabled} placeholder={(destination.city || '某地') + '之旅'} value={title}
          onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        <div className="tk-members">
          {members.map(person => {
            const self = person.id === me.id;
            const content = <><TicketAvatar person={person} />{self ? '我' : person.name}</>;
            return actions && trip && canRemoveFromTicket(me, trip, person)
              ? <button type="button" key={person.id} className="tk-mm" disabled={busy}
                  aria-label={self ? '退出旅程' : '移除' + person.name} onClick={() => remove(person)}>
                  {content}<u>−</u>
                </button>
              : <div className="tk-mm" key={person.id}>{content}</div>;
          })}
          {added.map(person => isRealMode || editable ? <button type="button" key={person.key} className="tk-mm" disabled={busy}
            aria-label={'取消添加' + person.name} onClick={() => setSelected(added.filter(p => p !== person))}>
            <TicketAvatar person={person} />{person.name}<u>−</u>
          </button> : <div key={person.key} className="tk-mm"><TicketAvatar person={person} />{person.name}</div>)}
          {canAdd && <button type="button" className="tk-mm" aria-label="添加以前的旅伴" disabled={busy}
            onClick={() => setDialog('picker')}><span className="tk-av tk-plus">+</span>添加</button>}
        </div>
      </div>
    </form>
    {dialog === 'picker' && <CompanionPicker onClose={close} onAdd={people => setSelected([...added, ...people])}
      people={pastCompanions(trips, trip ?? { id: createdId ?? '', members: [me], departed: [] }, me)
        .filter(p => (!isRealMode || p.viaTripId) && !added.some(a => a.key === p.key))} />}
    {dialog === 'leave' && <TicketDialog title={`退出「${title}」？`} confirm="退出" danger onClose={close} onConfirm={leave}>
      你添加的行程、公开待办和费用会保留，私人备忘会删除。之后要由旅伴重新加你进来。
    </TicketDialog>}
    {typeof dialog === 'number' && <TicketDialog title="缩短日期？" confirm="继续缩短" onClose={close}
      onConfirm={() => save(true)}>有 {dialog} 个行程会移到「搁置的计划」。以后把日期延长，它们会自动回来。</TicketDialog>}
  </>;
}
