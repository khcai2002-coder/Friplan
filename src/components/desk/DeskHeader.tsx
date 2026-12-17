import React from 'react';
import { Lock } from 'lucide-react';
import type { Member, Trip, UserRole } from '../../types/trip';
import { getTicketCountryMeta } from '../../utils/tripTicketMeta';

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

/**
 * Responsive Travel Desk Header matching the reference UI:
 * - Desktop: ~10% height (68px), Compass Logo + Brand + Subtitle + Paper Plane on left,
 *   Dynamic Trip Title in center, Member Avatars + Invite + Real-time Sync Status on right
 *   (No Search or Settings gear per user confirmation — Map Search lives above the map!).
 * - Mobile: Compact 56px strip with Compass Logo, Brand + short trip summary, Member Avatars, Sync status.
 */
export function DeskHeader({
  trip,
  role,
  currentMember,
  onBackToTrips,
  onToggleRole,
}: DeskHeaderProps) {
  const isLocked = trip.status === 'locked';
  const meta = getTicketCountryMeta(trip.destination);
  const mobileTripShort = `${meta.city || meta.country || trip.title} ${trip.daysCount}日`;

  return (
    <header className="w-full shrink-0 bg-[#FAF5E8] border-b border-[#49382C]/14 z-30">
      {/* ==================== DESKTOP HEADER (lg+) ==================== */}
      <div className="hidden lg:grid grid-cols-[1fr_auto_1fr] items-center h-[68px] px-6 gap-4">
        {/* Left: Compass Logo + Brand + Subtitle + Hand-Drawn Paper Plane */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="header-brand-back"
            onClick={onBackToTrips}
            title="返回全部行程票根列表"
            className="inline-flex items-center gap-2.5 text-left group cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85E47]"
          >
            <VintageCompassLogo className="w-9 h-9 shrink-0" />
            <div className="leading-tight">
              <span className="block font-serif text-[21px] font-bold tracking-tight text-[#3E2F25] group-hover:text-[#B85E47] transition-colors">
                Friplan 旅伴纪
              </span>
              <span className="block text-[11px] font-medium text-[#7B6756] tracking-wide">
                旅行协作 · 旅伴纪
              </span>
            </div>
          </button>
          <HandDrawnPaperPlane className="w-14 h-9 shrink-0 -ml-0.5 mt-1 opacity-85" />
        </div>

        {/* Center: Dynamic Current Trip Name */}
        <div className="text-center min-w-0 px-2">
          <h1
            data-testid="desktop-header-trip-title"
            className="font-serif text-[20px] xl:text-[22px] font-bold text-[#3A2C22] tracking-wide truncate max-w-[440px]"
          >
            {trip.title}
            <span className="mx-2 text-[#B89D7A]">·</span>
            <span>{trip.daysCount}日旅伴计划</span>
          </h1>
        </div>

        {/* Right: Member Avatars + Live Sync Status (Invite lives in expanded Boarding Pass) */}
        <div className="flex flex-col items-end justify-center">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="header-role-switch"
              onClick={onToggleRole}
              title={`当前体验身份：${currentMember.name}（${role === 'organizer' ? '发起人' : '同行朋友'}），点击切换`}
              aria-label={`当前身份：${currentMember.name}（${role === 'organizer' ? '发起人' : '同行朋友'}），点击切换演示身份`}
              className="flex items-center -space-x-1.5 cursor-pointer hover:opacity-90 transition-opacity"
            >
              {trip.members.slice(0, 5).map((member) => {
                const isActive = member.id === currentMember.id;
                return (
                  <span
                    key={member.id}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-[#FBF7EE] border-2 shadow-2xs ${
                      isActive
                        ? 'border-[#B85E47] ring-1 ring-[#B85E47]/40 z-10'
                        : 'border-[#FAF5E8]'
                    }`}
                    style={{ backgroundColor: member.avatarBg }}
                  >
                    {member.name.slice(0, 1)}
                  </span>
                );
              })}
            </button>
          </div>

          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5C7756] font-medium">
            {isLocked ? (
              <span className="inline-flex items-center gap-1 text-[#705C4E]">
                <Lock className="w-3 h-3" />
                <span>已锁定归档 · 只读模式</span>
              </span>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#648E5E]" />
                <span data-testid="desktop-header-sync-status">
                  实时同步中 · {trip.members.length}人在线
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ==================== MOBILE COMPACT HEADER (<lg) ==================== */}
      <div className="flex lg:hidden items-center justify-between h-[56px] px-3.5 gap-2">
        <button
          type="button"
          data-testid="mobile-header-brand-back"
          onClick={onBackToTrips}
          aria-label="返回全部行程列表"
          className="inline-flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <VintageCompassLogo className="w-8 h-8 shrink-0" />
          <div className="min-w-0 leading-tight">
            <span className="block font-serif text-[15px] font-bold text-[#3E2F25] truncate">
              Friplan 旅伴纪
            </span>
            <span
              data-testid="mobile-header-summary"
              className="block text-[11px] font-medium text-[#705C4E] truncate"
            >
              {mobileTripShort}
            </span>
          </div>
        </button>

        <div className="flex flex-col items-end shrink-0">
          <button
            type="button"
            onClick={onToggleRole}
            aria-label="切换体验身份"
            className="flex items-center -space-x-1.5 cursor-pointer"
          >
            {trip.members.slice(0, 4).map((member) => (
              <span
                key={member.id}
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-[#FBF7EE] border-2 ${
                  member.id === currentMember.id
                    ? 'border-[#B85E47] z-10'
                    : 'border-[#FAF5E8]'
                }`}
                style={{ backgroundColor: member.avatarBg }}
              >
                {member.name.slice(0, 1)}
              </span>
            ))}
          </button>
          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#5C7756]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#648E5E]" />
            <span>{isLocked ? '已锁定' : '已同步'}</span>
          </span>
        </div>
      </div>
    </header>
  );
}
