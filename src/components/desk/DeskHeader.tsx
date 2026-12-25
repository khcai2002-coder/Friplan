import React from 'react';
import { TicketDialog } from './boardingPass/TicketDialog';
import { historyOrder, ticketOrder } from '../../utils/ticket';
import { headerStatusText } from '../../utils/desk';
import { canShareItinerary } from '../../utils/publicShare';
import { canEndTrip } from '../../utils/tripRules';
import { Folder, Settings, X } from 'lucide-react';
import { useT } from '../../i18n';
import { LOCALES, type Locale } from '../../i18n/locales';
import { useAuth } from '../../firebase/AuthProvider';
import { InviteLinkPanel } from './InviteLinkPanel';
import { AccountDialog } from './AccountDialog';
import { isRealMode } from '../../firebase/config';
import type { Member, Trip, UserRole } from '../../types/trip';

interface HeaderActions {
  onBoarding?: () => void;
  onHistory?: () => void;
  historyCount?: number;
  onDemoLogout: () => void;
}

interface TripHeaderProps {
  trips: Trip[];
  onRequestLockTrip: () => void;
  trip: Trip;
  role: UserRole;
  currentMember: Member;
  onToggleRole: () => void;
  onCopyInviteLink: (link: string) => Promise<boolean>;
  onOpenPureSharePreview: () => void;
  onCopyPureShareLink: () => Promise<string | undefined>;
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

function GuestSignOutDialog({
  disabled, onClose, onSaveFirst, onConfirmSignOut,
}: {
  disabled: boolean;
  onClose: () => void;
  onSaveFirst: () => void;
  onConfirmSignOut: () => void;
}) {
  const { t } = useT();
  const dialog = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const bodyId = React.useId();

  React.useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={bodyId}
      className="m-auto max-h-[90dvh] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-sand p-0 text-sm text-espresso shadow-xl backdrop:bg-black/40"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const fields = event.currentTarget.querySelectorAll<HTMLElement>('button:enabled');
        const first = fields[0], last = fields[fields.length - 1];
        if (first && last && document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}>
      <div className="p-5 space-y-4">
        <h2 id={titleId} className="font-serif text-lg font-bold break-words">{t('guest.signOutTitle')}</h2>
        <p id={bodyId} className="leading-relaxed text-espresso-muted break-words">{t('guest.signOutBody')}</p>
        <div className="flex flex-col gap-2 pt-1">
          <button type="button" onClick={onSaveFirst}
            className="min-h-11 w-full rounded-lg bg-terracotta-dark px-4 py-2 font-bold text-white cursor-pointer">
            {t('guest.signOutSaveFirst')}
          </button>
          <button type="button" onClick={onConfirmSignOut} disabled={disabled}
            className="min-h-11 w-full rounded-lg border border-terracotta-dark/40 px-4 py-2 font-bold text-terracotta-dark hover:bg-cream-deep disabled:opacity-60 cursor-pointer">
            {t('guest.signOutAnyway')}
          </button>
          <button type="button" onClick={onClose}
            className="min-h-11 w-full rounded-lg border border-kraft px-4 py-2 font-medium hover:bg-cream-deep cursor-pointer">
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function DeskHeader({
  trip, trips, historyCount, onHistory, onRequestLockTrip, role, currentMember, onBoarding, onToggleRole,
  onDemoLogout, onCopyInviteLink, onOpenPureSharePreview, onCopyPureShareLink,
}: HeaderActions & (TripHeaderProps | { [K in keyof TripHeaderProps]?: never })) {
  const { t, locale, setLocale } = useT();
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

  const { user, signOut, busy, error, guestNotice, clearGuestNotice } = useAuth();
  const isGuest = isRealMode && Boolean(user?.isAnonymous);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = React.useState(false);
  const settings = React.useRef<HTMLButtonElement>(null);
  const accountName = user?.displayName || currentMember?.name || t('header.myAccount');
  const accountSubtitle = isRealMode
    ? (user?.isAnonymous ? t('account.guestLabel') : user?.email)
    : currentMember?.mockEmail;
  const details = <>
    <strong>{accountName}</strong>
    <span className="block text-xs text-espresso-muted">{accountSubtitle}</span>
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
  const folderCount = trips ? (trip.isHistory ? ticketOrder : historyOrder)(trips, currentMember.id).length : historyCount;
  const [shareLink, setShareLink] = React.useState<string>();
  const [publishing, setPublishing] = React.useState(false);
  return (
    <>
      <header className="relative z-30 flex items-center gap-1 sm:gap-3 min-h-15 shrink-0 px-2 sm:px-5 bg-[#FAF5E8] border-b border-espresso/20 text-espresso">
      <button type="button" onClick={onBoarding} data-testid="header-brand-back"
        disabled={!onBoarding} aria-label={t('header.backToTrips')} title={t('header.backToTrips')}
        className="flex items-center shrink-0 min-h-11 gap-1 font-serif font-bold sm:text-xl enabled:cursor-pointer">
        <VintageCompassLogo className="size-7 sm:size-9" />
        Friplan
      </button>
      <span role="status" className="ml-auto min-w-0 text-right text-[11px] sm:text-sm text-[#405c3c]">
        {headerStatusText(connected, !!trip, count, sync, t)}
      </span>
      {onHistory && <>
        <button type="button" aria-label={t('header.tripFolder')} aria-haspopup="dialog" onClick={() => setExpanded(true)}
          className="size-11 shrink-0 grid place-items-center cursor-pointer rounded-xl hover:bg-cream-deep">
          <Folder size={21} />
        </button>
        {expanded && <TicketDialog title={t('header.tripFolder')} cancel={t('common.close')} onClose={() => setExpanded(false)}>
          <button type="button" className="tk-row" onClick={() => { setExpanded(false); onHistory(); }}>
            {t(trip?.isHistory ? 'header.activeTrips' : 'header.historyTrips')}<em>{t('header.tripCount', { count: folderCount ?? '' })}</em>
          </button>
          {trip && canEndTrip(role, trip) && <button type="button" className="tk-row"
            onClick={() => { setExpanded(false); onRequestLockTrip(); }}>
            <span className="shrink-0 font-bold text-terracotta-dark">{t('header.endTrip')}</span><em>{trip.title}</em>
          </button>}
        </TicketDialog>}
      </>}
      {trip && canShareItinerary(trip, role) && <>
        <button type="button" popoverTarget="desk-share"
          className="min-h-11 shrink-0 rounded-xl bg-terracotta-dark text-white px-3 sm:px-5 text-sm font-bold cursor-pointer">
          Share
        </button>
        <div id="desk-share" popover="auto" className={`${panel} w-80 divide-y divide-kraft`}>
          {active && (role === 'organizer' && trip.inviteCode
            ? <InviteLinkPanel trip={trip} role={role} testId="header-copy-invite" onCopyInviteLink={onCopyInviteLink} />
            : <p className="p-4">{t('header.askOrganizerForInvite')}</p>)}
          <button type="button" className="block w-full min-h-11 px-4 text-left cursor-pointer" onClick={onOpenPureSharePreview}>
            {t('header.readOnlyPreview')}
          </button>
          {(!isRealMode || trip.isHistory) && <button type="button"
            className="block w-full min-h-11 px-4 text-left enabled:cursor-pointer"
            disabled={publishing} onClick={async () => {
              setPublishing(true);
              try { setShareLink(await onCopyPureShareLink()); }
              finally { setPublishing(false); }
            }}>
            {t(publishing ? (isRealMode ? 'header.generatingLink' : 'header.generatingDemoLink')
              : (isRealMode ? 'header.copyShareLink' : 'header.copyDemoShareLink'))}
          </button>}
          {shareLink && <p className="p-3 break-all select-all">{shareLink}</p>}
        </div>
      </>}
      <button ref={settings} type="button" aria-label={t('settings')} popoverTarget="desk-settings"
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
        <div className="p-2 border-b border-kraft">
          <label htmlFor="desk-language" className="font-bold">{t('language')}</label>
          <select id="desk-language" value={locale} aria-describedby="desk-language-hint"
            onChange={event => setLocale(event.target.value as Locale)}
            className="block w-full min-h-11 my-1 px-2 rounded-lg border border-kraft bg-sand hover:bg-cream-deep cursor-pointer">
            {LOCALES.map(({ code, name }) => (
              <option key={code} value={code} lang={code} aria-current={locale === code}>{name}</option>
            ))}
          </select>
          <p id="desk-language-hint" className="text-xs text-espresso-muted">{t('languageHint')}</p>
        </div>
        {!isRealMode && trip && <button type="button" onClick={onToggleRole} data-testid="header-role-switch"
          popoverTarget="desk-settings" popoverTargetAction="hide"
          className="block text-left w-full min-h-11 px-2 rounded-lg hover:bg-cream-deep cursor-pointer">
          {t(role === 'organizer' ? 'header.switchToMember' : 'header.switchToOrganizer')}
        </button>}
        <button type="button"
          popoverTarget={isGuest ? 'desk-settings' : undefined}
          popoverTargetAction={isGuest ? 'hide' : undefined}
          onClick={isRealMode
            ? (isGuest ? () => { settings.current?.focus(); setSignOutConfirmOpen(true); } : signOut)
            : onDemoLogout}
          disabled={busy}
          className="block text-left w-full min-h-11 px-2 rounded-lg hover:bg-cream-deep text-terracotta-dark cursor-pointer">
          {t('header.signOut')}
        </button>
        {error && <p role="alert" className="p-2 text-red-800">{error}</p>}
      </div>
      {isGuest && signOutConfirmOpen && (
        <GuestSignOutDialog
          disabled={busy}
          onClose={() => { setSignOutConfirmOpen(false); settings.current?.focus(); }}
          onSaveFirst={() => { setSignOutConfirmOpen(false); setAccountOpen(true); }}
          onConfirmSignOut={() => { setSignOutConfirmOpen(false); void signOut(); }}
        />
      )}
      {isRealMode && accountOpen && user &&
        <AccountDialog name={accountName} onClose={() => { setAccountOpen(false); settings.current?.focus(); }} />}
      </header>
      {isRealMode && guestNotice && (
        <div role="status"
          className="relative z-20 flex items-center justify-between gap-2 shrink-0 px-3 sm:px-5 py-1 bg-cream-deep border-b border-kraft text-xs sm:text-sm text-espresso">
          <p className="min-w-0 break-words py-1.5">{guestNotice}</p>
          <button type="button" aria-label={t('common.close')} onClick={clearGuestNotice}
            className="grid size-11 shrink-0 -mr-2 place-items-center rounded-xl hover:bg-cream cursor-pointer">
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}
