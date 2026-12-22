import React from 'react';
import { canEndTrip } from '../../utils/tripRules';
import { Folder, Settings } from 'lucide-react';
import { useAuth } from '../../firebase/AuthProvider';
import { InviteLinkPanel } from './InviteLinkPanel';
import { AccountDialog } from './AccountDialog';
import { isRealMode } from '../../firebase/config';
import type { Member, Trip, UserRole } from '../../types/trip';

interface DeskHeaderProps {
  trips: Trip[];
  onOpenTrip: (id: string) => void;
  onRequestLockTrip: () => void;
  trip: Trip;
  role: UserRole;
  currentMember: Member;
  onBackToTrips: () => void;
  onToggleRole: () => void;
  onDemoLogout: () => void;
  onCopyInviteLink: (link: string) => Promise<boolean>;
  onOpenPureSharePreview: () => void;
}

function VintageCompassLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 44 44"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      {/* Top pocket-watch ring */}
      <circle cx="22" cy="5.5" r="3" stroke="#5A4231" strokeWidth="1.6" />
      <rect x="20" y="7.5" width="4" height="3" rx="1" fill="#8B6342" />
      {/* Outer vintage brass rim */}
      <circle
        cx="22"
        cy="24"
        r="15.5"
        fill="#EFE2C7"
        stroke="#5A4231"
        strokeWidth="2.2"
      />
      <circle
        cx="22"
        cy="24"
        r="12.5"
        fill="#FAF4E6"
        stroke="#B08D63"
        strokeWidth="1.1"
      />
      {/* Cardinal tick marks */}
      <line x1="22" y1="12.5" x2="22" y2="15" stroke="#5A4231" strokeWidth="1.4" />
      <line x1="22" y1="33" x2="22" y2="35.5" stroke="#5A4231" strokeWidth="1.4" />
      <line x1="10.5" y1="24" x2="13" y2="24" stroke="#5A4231" strokeWidth="1.4" />
      <line x1="31" y1="24" x2="33.5" y2="24" stroke="#5A4231" strokeWidth="1.4" />
      {/* Compass needle */}
      <path d="M22 15.5 L25.2 24 L22 22.4 L18.8 24 Z" fill="#B85E47" />
      <path d="M22 32.5 L25.2 24 L22 25.6 L18.8 24 Z" fill="#5A4231" />
      <circle cx="22" cy="24" r="2" fill="#FAF4E6" stroke="#5A4231" strokeWidth="1.2" />
    </svg>
  );
}

const panel = 'fixed inset-auto top-14 right-2 sm:right-5 m-0 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-4rem)] overflow-auto rounded-xl bg-sand text-espresso text-sm shadow-xl border border-kraft';

export function DeskHeader({
  trip, trips, onOpenTrip, onRequestLockTrip, role, currentMember, onBackToTrips, onToggleRole,
  onDemoLogout, onCopyInviteLink, onOpenPureSharePreview,
}: DeskHeaderProps | { [K in keyof DeskHeaderProps]?: never }) {
  const [online, setOnline] = React.useState(0);
  React.useEffect(() => {
    if (!isRealMode || !trip || !currentMember) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    setOnline(0);
    void import('../../firebase/presence').then(({ subscribePresence }) => {
      if (!disposed) stop = subscribePresence(trip.id, currentMember.id, trip.isHistory || !!trip.deleting, setOnline);
    }).catch(() => { if (!disposed) setOnline(0); });
    return () => {
      disposed = true;
      stop?.();
    };
  }, [trip?.id, currentMember?.id, trip?.isHistory, trip?.deleting]);

  const { user, signOut, busy, error } = useAuth();
  const [accountOpen, setAccountOpen] = React.useState(false);
  const settings = React.useRef<HTMLButtonElement>(null);
  const accountName = user?.displayName || currentMember?.name || '我的账号';
  const details = <>
    <strong>{accountName}</strong>
    <span className="block text-xs text-espresso-muted">{isRealMode ? user?.email : currentMember?.mockEmail}</span>
  </>;
  const [connected, setConnected] = React.useState(navigator.onLine);
  React.useEffect(() => {
    const update = () => setConnected(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const count = isRealMode ? online : trip?.members.length;
  const sync = isRealMode ? trip?.pollSync ?? 'syncing' : 'synced';
  const active = trip && !trip.isHistory && !trip.deleting;
  const [expanded, setExpanded] = React.useState(false);
  const history = trips?.filter(t => t.isHistory) ?? [];
  return (
    <header className="relative z-30 flex items-center gap-1 sm:gap-3 min-h-15 shrink-0 px-2 sm:px-5 bg-[#FAF5E8] border-b border-espresso/20 text-espresso">
      <button type="button" onClick={onBackToTrips} data-testid="header-brand-back"
        disabled={!trip} aria-label={trip ? '返回全部行程列表' : undefined} title={trip ? '返回全部行程列表' : undefined}
        className="flex items-center shrink-0 min-h-11 gap-1 font-serif font-bold sm:text-xl enabled:cursor-pointer">
        <VintageCompassLogo className="size-7 sm:size-9" />
        Friplan
      </button>
      <span role="status" className="ml-auto min-w-0 text-right text-[11px] sm:text-sm text-[#405c3c]">
        {!connected ? 'offline' : trip ? `${count} online · ${sync}` : ''}
      </span>
      {trip && <>
        <button type="button" aria-label="旅程文件夹" popoverTarget="desk-folder"
          className="size-11 shrink-0 grid place-items-center cursor-pointer rounded-xl hover:bg-cream-deep">
          <Folder size={21} />
        </button>
        <div id="desk-folder" popover="auto" className={panel + ' w-72 p-2'}>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="block w-full min-h-11 text-left px-2 hover:bg-cream-deep">历旅程</button>
          {expanded && (history.length ? history.map(t => (
            <button type="button" key={t.id} popoverTarget="desk-folder" popoverTargetAction="hide"
              onClick={() => onOpenTrip(t.id)} aria-current={trip.id === t.id}
              className="block w-full border-t border-kraft p-2 text-left wrap-anywhere hover:bg-cream-deep">
              <strong>{t.title}{trip.id === t.id && '（当前）'}</strong> · {t.destination}
              <span className="block text-xs">{t.startDate} — {t.endDate}</span>
            </button>
          )) : <p className="p-2">暂无历史旅程</p>)}
          {canEndTrip(role, trip) && <button type="button" popoverTarget="desk-folder" popoverTargetAction="hide"
            className="block w-full min-h-11 text-left px-2 text-terracotta-dark hover:bg-cream-deep"
            onClick={onRequestLockTrip}>结束旅程</button>}
        </div>
      </>}
      {trip && <button type="button" disabled={trip.deleting} popoverTarget={active ? 'desk-share' : undefined}
        onClick={active ? undefined : onOpenPureSharePreview}
        className="min-h-11 shrink-0 rounded-xl bg-terracotta-dark text-white px-3 sm:px-5 text-sm font-bold cursor-pointer">
        Share
      </button>}
      {active && <div id="desk-share" popover="auto" className={`${panel} w-80`}>
        {role === 'organizer' && trip.inviteCode
          ? <InviteLinkPanel trip={trip} role={role} testId="header-copy-invite" onCopyInviteLink={onCopyInviteLink} />
          : <p className="p-4">请联系行程发起人获取邀请链接。</p>}
      </div>}
      <button ref={settings} type="button" aria-label="设置" popoverTarget="desk-settings"
        className="size-11 shrink-0 grid place-items-center cursor-pointer rounded-xl hover:bg-cream-deep">
        <Settings size={21} />
      </button>
      <div id="desk-settings" popover="auto" className={`${panel} w-60 p-2`}>
        {isRealMode ? <button type="button" aria-haspopup="dialog"
          popoverTarget="desk-settings" popoverTargetAction="hide"
          onClick={() => { settings.current?.focus(); setAccountOpen(true); }}
          className="block min-h-11 w-full p-2 text-left wrap-anywhere border-b border-kraft hover:bg-cream-deep cursor-pointer">
          {details}
        </button> : <div className="p-2 wrap-anywhere border-b border-kraft">{details}</div>}
        {!isRealMode && <button type="button" onClick={onToggleRole} data-testid="header-role-switch"
          popoverTarget="desk-settings" popoverTargetAction="hide"
          className="block text-left w-full min-h-11 px-2 rounded-lg hover:bg-cream-deep cursor-pointer">
          切换为{role === 'organizer' ? '同行朋友' : '发起人'}
        </button>}
        <button type="button" onClick={isRealMode ? signOut : onDemoLogout} disabled={busy}
          className="block text-left w-full min-h-11 px-2 rounded-lg hover:bg-cream-deep text-terracotta-dark cursor-pointer">
          退出登录
        </button>
        {error && <p role="alert" className="p-2 text-red-800">{error}</p>}
      </div>
      {isRealMode && accountOpen && user &&
        <AccountDialog name={accountName} onClose={() => setAccountOpen(false)} />}
    </header>
  );
}
