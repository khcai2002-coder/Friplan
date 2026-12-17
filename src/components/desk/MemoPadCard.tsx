import React, { useState } from 'react';
import { Bell, Check, EyeOff, Users } from 'lucide-react';
import type { Member, Trip } from '../../types/trip';
import {
  formatPublicMemoProgress,
  getPublicMemoDoneMembers,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
} from '../../utils/tripRules';

interface MemoPadCardProps {
  trip: Trip;
  currentMember: Member;
  onToggleMemo: (memoId: string) => void;
  onExpand: () => void;
}

function RealisticPaperclip({ className = 'w-6 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 26 56"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        d="M8 14V39C8 46.2 13.8 51 19 49C22.4 47.7 23.5 43.2 23.5 38V11C23.5 5.4 18.8 2 13.2 2C7.8 2 4 6.1 4 11.8V36.5"
        stroke="#4D4742"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M8 14V39C8 46.2 13.8 51 19 49C22.4 47.7 23.5 43.2 23.5 38V11C23.5 5.4 18.8 2 13.2 2C7.8 2 4 6.1 4 11.8V36.5"
        stroke="#C9C2B9"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Top-Right Memo (~18% map width):
 * Tilted kraft backing sheet + realistic top-left metallic paperclip + 0° crisp butter-yellow sticky note with curled bottom-right corner.
 */
export function MemoPadCard({
  trip,
  currentMember,
  onToggleMemo,
  onExpand,
}: MemoPadCardProps) {
  const [scope, setScope] = useState<'public' | 'private'>('public');
  const isLocked = trip.status === 'locked';

  const visibleMemos = trip.memos.filter((m) =>
    scope === 'public'
      ? m.scope === 'public'
      : m.scope === 'private' && m.ownerId === currentMember.id
  );

  const resolveMember = (id?: string, name?: string) => {
    if (id) {
      const m = trip.members.find((x) => x.id === id);
      if (m) return m;
    }
    if (name) {
      const m = trip.members.find((x) => x.name === name);
      if (m) return m;
    }
    return null;
  };

  return (
    <section aria-label="旅行备忘录" className="group">
      <div className="relative">
      {/* Tilted Kraft Paper Backing Layer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rotate-[4deg] translate-x-1 translate-y-1 rounded-xs bg-[#CFAF82] border border-[#7C5E3B]/35 shadow-[0_10px_22px_rgba(73,56,44,0.18)] pointer-events-none transition-transform duration-200 group-hover:rotate-[2deg]"
      />

      {/* Realistic Metallic Paperclip clipped at top-left */}
      <RealisticPaperclip className="w-6 h-12 absolute -top-3.5 left-4 z-30 -rotate-[10deg] pointer-events-none drop-shadow-xs" />

      {/* 0° Crisp Butter-Yellow Sticky Note with Curled Corner */}
      <div className="memo-sticky-paper memo-curled-corner rounded-xs px-3.5 pt-3 pb-3 relative z-10 transition-[transform,box-shadow] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_16px_30px_rgba(73,56,44,0.24)]">
        {/* Centered Title Header matching reference */}
        <div className="flex items-start justify-between gap-1 pb-2 border-b border-dashed border-[#8E7339]/32">
          <button
            type="button"
            data-testid="desk-object-memo"
            onClick={onExpand}
            aria-label="展开多张旅行备忘录便利贴"
            className="flex-1 text-center pl-4 cursor-pointer"
          >
            <span className="block font-serif text-[15px] font-bold text-[#3D2F26] leading-tight group-hover:text-[#B85E47] transition-colors">
              Memo
            </span>
            <span className="block text-[11px] font-semibold text-[#6F5C49] mt-0.5">
              旅行备忘录
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setScope((s) => (s === 'public' ? 'private' : 'public'))
            }
            aria-label={
              scope === 'public' ? '切换至仅自己可见私密备忘' : '切换至团队公开备忘'
            }
            className={`h-6 px-1.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 border cursor-pointer shrink-0 ${
              scope === 'private'
                ? 'bg-[#A5C6CC]/65 border-[#49382C]/25 text-[#2E484D]'
                : 'bg-[#FAF5E8]/80 border-[#8E7339]/30 text-[#5B4938]'
            }`}
          >
            {scope === 'public' ? (
              <>
                <Users className="w-2.5 h-2.5" />
                <span>公开</span>
              </>
            ) : (
              <>
                <EyeOff className="w-2.5 h-2.5" />
                <span>私密</span>
              </>
            )}
          </button>
        </div>

        {/* Checklist Items */}
        <ul className="mt-2 space-y-1.5">
          {visibleMemos.slice(0, 5).map((memo) => {
            const isPublic = memo.scope === 'public';
            const assignee = resolveMember(memo.assigneeId);
            const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
            const doneMembers = isPublic
              ? getPublicMemoDoneMembers(memo, trip.members)
              : [];
            const fullyDone = isPublic
              ? isPublicMemoFullyDone(memo, trip.members)
              : Boolean(memo.completed);

            return (
              <li key={memo.id}>
                <button
                  type="button"
                  data-testid={`memo-card-row-${memo.id}`}
                  disabled={isLocked}
                  onClick={() => onToggleMemo(memo.id)}
                  aria-pressed={tickedByMe}
                  className="w-full text-left flex items-start gap-2 rounded px-0.5 py-0.5 hover:bg-[#49382C]/6 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <span
                    className={`mt-0.5 w-3.5 h-3.5 rounded-[3px] border-[1.5px] flex items-center justify-center shrink-0 transition-colors ${
                      tickedByMe
                        ? 'bg-[#638458] border-[#638458] text-[#FAF5E8]'
                        : 'bg-[#FFFDF6] border-[#6B5A48]/70'
                    }`}
                  >
                    {tickedByMe && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[11.5px] leading-snug truncate ${
                        fullyDone
                          ? 'line-through text-[#7B6956]'
                          : 'font-medium text-[#3D2F26]'
                      }`}
                    >
                      {memo.text}
                      {assignee && (
                        <span className="text-[10px] text-[#7B6756]">
                          （{assignee.name}）
                        </span>
                      )}
                    </p>
                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-0.5">
                      {isPublic && (
                        <span className="inline-flex items-center gap-1">
                          {doneMembers.length > 0 && (
                            <span className="inline-flex items-center -space-x-1">
                              {doneMembers.slice(0, 5).map((m) => (
                                <span
                                  key={m.id}
                                  title={`${m.name} 已完成`}
                                  className="w-3.5 h-3.5 rounded-full text-[8px] font-bold text-[#FBF7EE] border border-[#FBF5D6] flex items-center justify-center"
                                  style={{ backgroundColor: m.avatarBg }}
                                >
                                  {m.name.slice(0, 1)}
                                </span>
                              ))}
                            </span>
                          )}
                          <span
                            data-testid={`memo-card-progress-${memo.id}`}
                            className={`font-mono text-[9.5px] tabular-nums font-semibold ${
                              fullyDone ? 'text-[#5C7756]' : 'text-[#6F5C49]'
                            }`}
                          >
                            {formatPublicMemoProgress(
                              doneMembers.length,
                              trip.members.length
                            )}
                          </span>
                        </span>
                      )}
                      {memo.reminderTime && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] text-[#7A644B] tabular-nums">
                          <Bell className="w-2.5 h-2.5 text-[#B85E47]" />
                          <span>{memo.reminderTime}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}

          {visibleMemos.length === 0 && (
            <li className="py-3 text-center text-[11px] text-[#7A644B]">
              {scope === 'private' ? '暂无仅自己可见备忘' : '暂无待办事项'}
            </li>
          )}
        </ul>
      </div>
      </div>

      {/* Subtle Grounded Caption below Card */}
      <p className="mt-2.5 text-center text-[11px] font-semibold text-[#49382C] drop-shadow-[0_1px_2px_rgba(250,245,232,0.95)] pointer-events-none">
        点击展开备忘录
      </p>
    </section>
  );
}
