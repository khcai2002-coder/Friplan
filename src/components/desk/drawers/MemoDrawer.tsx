import React, { useEffect, useState } from 'react';
import { Bell, Check, EyeOff, Plus, Trash2, UserCheck, Users } from 'lucide-react';
import {
  formatPublicMemoProgress,
  getPublicMemoDoneMembers,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
} from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';

export function MemoDrawer({
  shell,
  trip,
  currentMember,
  onToggleMemo,
  onAddMemo,
  onDeletePrivateMemo,
}: DrawerProps) {
  // Memo add bar states
  const [newMemoScope, setNewMemoScope] = useState<'public' | 'private'>('public');
  const [newMemoText, setNewMemoText] = useState('');
  const [newMemoAssigneeId, setNewMemoAssigneeId] = useState<string>(currentMember.id);
  const [newMemoReminder, setNewMemoReminder] = useState('');

  useEffect(() => {
    setNewMemoAssigneeId(currentMember.id);
  }, [currentMember.id]);

  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const isLocked = trip.status === 'locked';

  const publicPendingMemos = trip.memos.filter(
    (m) => m.scope === 'public' && !isPublicMemoFullyDone(m, trip.members)
  );
  const publicDoneMemos = trip.memos.filter(
    (m) => m.scope === 'public' && isPublicMemoFullyDone(m, trip.members)
  );
  const privateMemos = trip.memos.filter(
    (m) => m.scope === 'private' && m.ownerId === currentMember.id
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

  const handleCreateMemo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newMemoText.trim();
    if (!cleaned || isLocked) return;
    onAddMemo(
      newMemoScope,
      cleaned,
      newMemoScope === 'public' ? newMemoAssigneeId : currentMember.id,
      newMemoReminder.trim() || undefined
    );
    setNewMemoText('');
    setNewMemoReminder('');
  };

  return shell.render(
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${originAnim} w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#F5EDDC]/96 border-2 border-[#D8C4A4] shadow-[0_26px_64px_rgba(73,56,44,0.34)] p-4 sm:p-5 space-y-4`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#49382C]/18 pb-3">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#8A7462] uppercase">
            MEMO STICKY NOTES · 行前协作便利贴墙
          </p>
          <h2 className="font-serif text-lg sm:text-xl font-bold text-[#49382C]">
            多张便签协作 · 负责人与提醒时间
          </h2>
        </div>
        {closeButton}
      </div>

      {/* 3-Note Tactile Scrapbook Spread */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {/* Sticky Note 1: Butter-Yellow Public Pending */}
        <section
          data-testid="memo-sticky-public-pending"
          className="memo-sticky-paper rounded-sm p-4 relative"
        >
          <div
            aria-hidden="true"
            className="washi-tape-strip w-16 h-4 rounded-xs absolute -top-2 left-1/2 -translate-x-1/2 -rotate-2"
          />
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-dashed border-[#49382C]/16">
            <h3 className="font-serif text-sm font-bold text-[#49382C] inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#B85E47]" />
              <span>行前待办 ({publicPendingMemos.length})</span>
            </h3>
            <span className="font-mono text-[10px] text-[#8A7462]">PUBLIC</span>
          </div>
          <div className="space-y-2.5">
            {publicPendingMemos.length === 0 ? (
              <p className="text-xs text-[#7C6552] py-3 text-center">
                所有公开行前事项都已搞定！
              </p>
            ) : (
              publicPendingMemos.map((memo) => {
                const assignee = resolveMember(memo.assigneeId);
                const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
                const doneMembers = getPublicMemoDoneMembers(memo, trip.members);
                return (
                  <div
                    key={memo.id}
                    data-testid={`memo-drawer-row-${memo.id}`}
                    className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#49382C]/5"
                  >
                    <button
                      type="button"
                      data-testid={`memo-drawer-toggle-${memo.id}`}
                      disabled={isLocked}
                      onClick={() => onToggleMemo(memo.id)}
                      aria-pressed={tickedByMe}
                      aria-label={`${tickedByMe ? '取消我的勾选' : '勾选我的完成'}：${memo.text}`}
                      className={`mt-0.5 w-4 h-4 rounded-[4px] border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                        tickedByMe
                          ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                          : 'border-[#49382C]/50 bg-[#FBF7EE] hover:border-[#5C7756]'
                      }`}
                    >
                      {tickedByMe && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#49382C] leading-snug">
                        {memo.text}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="inline-flex items-center gap-1">
                          {doneMembers.length > 0 && (
                            <span className="inline-flex items-center -space-x-1">
                              {doneMembers.map((m) => (
                                <span
                                  key={m.id}
                                  title={`${m.name} 已完成`}
                                  className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[8.5px] font-bold text-[#FBF7EE] border border-[#FBF5D6]"
                                  style={{ backgroundColor: m.avatarBg }}
                                >
                                  {m.name.slice(0, 1)}
                                </span>
                              ))}
                            </span>
                          )}
                          <span
                            data-testid={`memo-drawer-progress-${memo.id}`}
                            className="font-mono text-[10px] font-bold text-[#5C7756] tabular-nums"
                          >
                            {formatPublicMemoProgress(
                              doneMembers.length,
                              trip.members.length
                            )}
                          </span>
                        </span>
                        {assignee && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#5F4B3E]">
                            <span
                              className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center text-[8px] font-bold text-[#FBF7EE]"
                              style={{ backgroundColor: assignee.avatarBg }}
                            >
                              {assignee.name.slice(0, 1)}
                            </span>
                            <span>负责：{assignee.name}</span>
                          </span>
                        )}
                        {memo.reminderTime && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#B85E47] bg-[#FBF7EE]/85 px-1.5 py-0.5 rounded">
                            <Bell className="w-2.5 h-2.5" />
                            <span>{memo.reminderTime}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Sticky Note 2: Sage-Green Completed Todos (Only when ALL members ticked) */}
        <section
          data-testid="memo-sticky-public-done"
          className="memo-sticky-sage rounded-sm p-4 relative"
        >
          <div
            aria-hidden="true"
            className="washi-tape-strip w-16 h-4 rounded-xs absolute -top-2 left-1/2 -translate-x-1/2 rotate-1"
          />
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-dashed border-[#5C7756]/25">
            <h3 className="font-serif text-sm font-bold text-[#3A4D36] inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#5C7756]" />
              <span>已完成确认 ({publicDoneMemos.length})</span>
            </h3>
            <span className="font-mono text-[10px] text-[#5C7756]">DONE</span>
          </div>
          <div className="space-y-2.5">
            {publicDoneMemos.length === 0 ? (
              <p className="text-xs text-[#5C7756] py-3 text-center">
                全员勾选完成后会自动移至此便签
              </p>
            ) : (
              publicDoneMemos.map((memo) => {
                const assignee = resolveMember(memo.assigneeId);
                const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
                const doneMembers = getPublicMemoDoneMembers(memo, trip.members);
                return (
                  <div
                    key={memo.id}
                    data-testid={`memo-drawer-row-${memo.id}`}
                    className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#5C7756]/8"
                  >
                    <button
                      type="button"
                      data-testid={`memo-drawer-toggle-${memo.id}`}
                      disabled={isLocked}
                      onClick={() => onToggleMemo(memo.id)}
                      aria-pressed={tickedByMe}
                      aria-label={`取消我的完成勾选：${memo.text}`}
                      className="mt-0.5 w-4 h-4 rounded-[4px] bg-[#5C7756] border border-[#5C7756] text-[#FBF7EE] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {tickedByMe && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#5A6D55] line-through leading-snug">
                        {memo.text}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <span className="inline-flex items-center -space-x-1">
                            {doneMembers.map((m) => (
                              <span
                                key={m.id}
                                title={`${m.name} 已完成`}
                                className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[8.5px] font-bold text-[#FBF7EE] border border-[#E7EFE0]"
                                style={{ backgroundColor: m.avatarBg }}
                              >
                                {m.name.slice(0, 1)}
                              </span>
                            ))}
                          </span>
                          <span
                            data-testid={`memo-drawer-progress-${memo.id}`}
                            className="font-mono text-[10px] font-bold text-[#3A4D36] tabular-nums"
                          >
                            {formatPublicMemoProgress(
                              doneMembers.length,
                              trip.members.length
                            )}
                          </span>
                        </span>
                        {assignee && (
                          <span className="text-[10px] text-[#4C6247]">
                            负责：{assignee.name}
                          </span>
                        )}
                        {memo.reminderTime && (
                          <span className="font-mono text-[9.5px] text-[#5C7756]">
                            {memo.reminderTime}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Sticky Note 3: Watercolor-Blue Private Notes */}
        <section
          data-testid="memo-sticky-private"
          className="memo-sticky-blue rounded-sm p-4 relative"
        >
          <div
            aria-hidden="true"
            className="washi-tape-strip w-16 h-4 rounded-xs absolute -top-2 left-1/2 -translate-x-1/2 -rotate-1"
          />
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-dashed border-[#4C6D73]/28">
            <h3 className="font-serif text-sm font-bold text-[#334E53] inline-flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5 text-[#4C6D73]" />
              <span>仅自己可见 ({privateMemos.length})</span>
            </h3>
            <span className="font-mono text-[10px] text-[#4C6D73]">
              PRIVATE
            </span>
          </div>
          <div className="space-y-2.5">
            {privateMemos.length === 0 ? (
              <p className="text-xs text-[#4C6D73] py-3 text-center">
                记录证件号、私密预算或惊喜礼物，不会出现在纯行程分享中
              </p>
            ) : (
              privateMemos.map((memo) => (
                <div
                  key={memo.id}
                  className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#4C6D73]/8"
                >
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => onToggleMemo(memo.id)}
                    className={`mt-0.5 w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 cursor-pointer ${
                      memo.completed
                        ? 'bg-[#4C6D73] border-[#4C6D73] text-[#FBF7EE]'
                        : 'bg-[#FBF7EE] border-[#4C6D73]/55'
                    }`}
                  >
                    {memo.completed && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs leading-snug ${
                        memo.completed
                          ? 'line-through text-[#5A757A]'
                          : 'font-semibold text-[#2E4549]'
                      }`}
                    >
                      {memo.text}
                    </p>
                    {memo.reminderTime && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#4C6D73] mt-1">
                        <Bell className="w-2.5 h-2.5" />
                        <span>{memo.reminderTime}</span>
                      </span>
                    )}
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => onDeletePrivateMemo(memo.id)}
                      aria-label="删除私密备忘"
                      className="p-1 text-[#5A757A] hover:text-[#B85E47] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Add New Memo Form with Assignee + Reminder Time */}
      {!isLocked && (
        <form
          onSubmit={handleCreateMemo}
          className="rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] p-0.5">
              <button
                type="button"
                onClick={() => setNewMemoScope('public')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  newMemoScope === 'public'
                    ? 'bg-[#49382C] text-[#FBF7EE]'
                    : 'text-[#705C4E]'
                }`}
              >
                公开待办
              </button>
              <button
                type="button"
                onClick={() => setNewMemoScope('private')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  newMemoScope === 'private'
                    ? 'bg-[#4C6D73] text-[#FBF7EE]'
                    : 'text-[#705C4E]'
                }`}
              >
                仅自己可见
              </button>
            </div>

            {newMemoScope === 'public' && (
              <select
                aria-label="选择负责人"
                value={newMemoAssigneeId}
                onChange={(e) => setNewMemoAssigneeId(e.target.value)}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-semibold text-[#49382C]"
              >
                {trip.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    负责人：{m.name}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              value={newMemoReminder}
              onChange={(e) => setNewMemoReminder(e.target.value)}
              placeholder="提醒时间（如 04.10 18:00）"
              className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-mono text-[#49382C] placeholder:text-[#96816F] w-44"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              data-testid="memo-drawer-input"
              value={newMemoText}
              onChange={(e) => setNewMemoText(e.target.value)}
              placeholder={
                newMemoScope === 'public'
                  ? '写下新的团队行前待办事项...'
                  : '写下仅自己可见的私密备忘...'
              }
              className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#F5EDDC]/70 border border-[#D8C4A4] text-xs sm:text-sm text-[#49382C] placeholder:text-[#96816F] focus:outline-none focus:border-[#B85E47]"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>贴上便签</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
