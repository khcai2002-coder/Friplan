import React from 'react';
import { Lock } from 'lucide-react';
import { isRealMode } from '../../firebase/config';
import type { Member, Trip, UserRole } from '../../types/trip';

interface DeskHeaderProps {
  trip: Trip;
  role: UserRole;
  currentMember: Member;
  onBackToTrips: () => void;
  onToggleRole: () => void;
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

function HandDrawnPaperPlane({ className = 'w-14 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 40"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      {/* Dashed curly flight trail */}
      <path
        d="M3 34 C 14 36, 22 31, 20 25 C 18 20, 12 22, 14 27 C 16 32, 29 29, 36 21"
        stroke="#6B5647"
        strokeWidth="1.3"
        strokeDasharray="3 2.5"
        strokeLinecap="round"
      />
      {/* Hand-drawn paper plane */}
      <path
        d="M35 16 L58 6 L48 25 L41 19 L35 16 Z"
        fill="#FAF5E8"
        stroke="#49382C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M58 6 L41 19 L43 27 L47 23"
        stroke="#49382C"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DeskHeader({
  trip, role, currentMember, onBackToTrips, onToggleRole,
}: DeskHeaderProps) {
  const [online, setOnline] = React.useState(0);
  React.useEffect(() => {
    if (!isRealMode) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    setOnline(0);
    void import('../../firebase/presence').then(({ subscribePresence }) => {
      if (!disposed) stop = subscribePresence(trip.id, currentMember.id, trip.status === 'locked', setOnline);
    }).catch(() => { if (!disposed) setOnline(0); });
    return () => {
      disposed = true;
      stop?.();
    };
  }, [trip.id, currentMember.id, trip.status]);

  const identity = role === 'organizer' ? '发起人' : '同行朋友';
  const MemberSummary = isRealMode ? 'div' : 'button';
  return (
    <header className="relative z-30 grid grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[1fr_2fr_1fr] items-center gap-2 h-15 lg:h-17 shrink-0 px-2 lg:px-6 bg-[#FAF5E8] border-b border-espresso/20 text-espresso">
      <button type="button" onClick={onBackToTrips} data-testid="header-brand-back"
        aria-label="返回全部行程列表" title="返回全部行程列表"
        className="flex items-center justify-self-start justify-center min-h-11 min-w-11 gap-2 cursor-pointer">
        <VintageCompassLogo />
        <span className="hidden lg:block font-serif text-xl font-bold">Friplan 旅伴纪</span>
        <HandDrawnPaperPlane className="hidden xl:block w-14 h-9" />
      </button>

      <div className="min-w-0 lg:text-center">
        <h1 className="flex items-baseline lg:justify-center gap-1.5 font-serif font-bold text-[15px] lg:text-xl">
          <span className="truncate">{trip.title}</span>
          <span className="shrink-0 text-sm">{trip.daysCount}日</span>
        </h1>
        <div className="flex lg:justify-center items-center gap-1.5 text-[11px] lg:text-xs text-[#405c3c]">
          <span className="size-1.5 rounded-full bg-[#50784b]" />
          <span>{isRealMode ? online : trip.members.length}人在线 · 离线可用已同步</span>
        </div>
      </div>

      <MemberSummary
        {...(isRealMode ? { role: 'group' } : {
          type: 'button' as const, onClick: onToggleRole, 'data-testid': 'header-role-switch',
        })}
        aria-label={`当前身份：${currentMember.name}（${identity}）${isRealMode ? '' : '，点击切换演示身份'}`}
        className={`flex flex-col items-end justify-center justify-self-end min-h-11 min-w-11 ${isRealMode ? '' : 'cursor-pointer'}`}>
        <span className="flex -space-x-1.5">
          {trip.members.slice(0, 5).map(member => (
            <span key={member.id} title={member.name}
              className={`grid place-items-center size-6 lg:size-7 rounded-full text-[11px] font-bold text-white border-2
                ${member.id === currentMember.id ? 'border-amber-200 z-10' : 'border-sand'}`}
              style={{ backgroundColor: member.avatarBg, backgroundImage: 'linear-gradient(#311d1366, #311d1366)' }}>
              {member.name.slice(0, 1)}
            </span>
          ))}
        </span>
        <span className="inline-flex gap-1 items-center text-[11px] lg:text-xs mt-0.5">
          {trip.status === 'locked' ? <><Lock size={12} />已锁定归档</> : trip.countdownLabel}
        </span>
      </MemberSummary>
    </header>
  );
}
