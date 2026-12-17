import React from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Map,
  Share2,
  Vote,
} from 'lucide-react';
import type { ScreenId, UserRole } from '../types/trip';
import { DoodleSuitcase } from './NotebookDecor';

interface TopTripHeaderProps {
  role: UserRole;
  onBackToTrips: () => void;
  onToggleRole: () => void;
}

export function TopTripHeader({
  role,
  onBackToTrips,
  onToggleRole,
}: TopTripHeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-[52px] bg-[#FAF5EB]/95 backdrop-blur-md border-b border-dashed border-[#3B2E2A]/20 px-3 sm:px-4">
      <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToTrips}
          className="min-h-[40px] px-2.5 py-1 rounded-xl text-xs sm:text-sm font-semibold text-[#3B2E2A] hover:bg-[#F5EDE0] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C85A32]"
        >
          <ArrowLeft className="w-4 h-4 text-[#C85A32]" />
          <span>行程列表</span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <DoodleSuitcase className="w-5 h-5 text-[#C85A32] shrink-0" />
          <span className="font-serif text-base font-bold text-[#3B2E2A] truncate">
            Friplan 旅伴纪
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleRole}
          title="点击切换演示身份：发起人 / 同行朋友"
          className="min-h-[36px] px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-[#3B2E2A]/20 text-xs font-semibold text-[#3B2E2A] hover:bg-[#F5EDE0] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C85A32]"
        >
          {role === 'organizer' ? '发起人 · 阿木' : '朋友 · 小林'}
        </button>
      </div>
    </header>
  );
}

interface BottomNavProps {
  activeScreen: ScreenId;
  activePollCount: number;
  onNavigate: (screen: 'P2' | 'P3' | 'P4' | 'P5') => void;
}

export function BottomNav({
  activeScreen,
  activePollCount,
  onNavigate,
}: BottomNavProps) {
  const navItems: Array<{
    id: 'P2' | 'P3' | 'P4' | 'P5';
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'P2', label: '行程', Icon: CalendarDays },
    { id: 'P3', label: '地图预算', Icon: Map },
    {
      id: 'P4',
      label: '投票备忘',
      Icon: Vote,
      badge: activePollCount > 0 ? activePollCount : undefined,
    },
    { id: 'P5', label: '分享锁定', Icon: Share2 },
  ];

  return (
    <nav
      aria-label="底部主导航"
      className="fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[#FFFDF8]/95 backdrop-blur-md border-t border-[#3B2E2A]/15 shadow-[0_-4px_16px_rgba(59,46,42,0.06)]"
    >
      <div className="max-w-xl mx-auto h-full grid grid-cols-4 items-center px-2">
        {navItems.map(({ id, label, Icon, badge }) => {
          const active = activeScreen === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors relative cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C85A32] ${
                active
                  ? 'text-[#C85A32] font-bold'
                  : 'text-[#6E5D57] hover:text-[#3B2E2A] font-medium'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C85A32] text-[#FFFDF8] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {badge}
                  </span>
                )}
              </span>
              <span className="text-[11px] leading-none mt-1 whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
