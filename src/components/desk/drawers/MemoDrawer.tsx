import React, { useEffect, useRef, useState } from 'react';
import { canEditTimelineItem, formatCurrencyAmount, getMajorityThreshold } from '../../../utils/tripRules';
import { CheckCircle2, Clock, MessageCircle, Send, ThumbsDown, ThumbsUp, Vote } from 'lucide-react';
import { formatReminder, isReminderOverdue, reminderTimestamp } from '../../../utils/reminder';
import { Check, EyeOff, Plus, Trash2, UserCheck, Users } from 'lucide-react';
import {
  canTick, memoProgress,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
} from '../../../utils/todos';
import type { MemoItem } from '../../../types/trip';
import { isRealMode } from '../../../firebase/config';
import type { DrawerProps } from '../DeskModuleDrawers';

function MemoReminder({ value }: { value: string }) {
  const [overdue, setOverdue] = useState(() => isReminderOverdue(value, Date.now()));

  useEffect(() => {
    const time = reminderTimestamp(value);
    if (overdue || Number.isNaN(time)) return;
    let timer: number;
    function schedule() {
      const delay = time - Date.now();
      if (delay < 0) setOverdue(true);
      else timer = window.setTimeout(schedule, Math.min(delay + 1, 2147483647));
    }
    schedule();
    return () => window.clearTimeout(timer);
  }, [value, overdue]);

  return (
    <span className={`block mt-1 text-[10px] font-mono ${overdue ? 'text-red-600' : 'text-gray-500'}`}>
      ⏰ {formatReminder(value)}
    </span>
  );
}

export function MemoDrawer({
  shell,
  trip,
  role,
  memoTarget,
  onConfirmItem,
  onEditItem,
  currentMember,
  onFocusMapItem,
  onClose,
  onOpenNewPoll,
  onVote,
  onAddComment,
  onToggleMemo,
  onAddMemo,
  onDeleteMemo,
}: DrawerProps) {
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const target = useRef<HTMLElement | null>(null);
  const visible = !!shell;
  useEffect(() => {
    if (!visible || !target.current) return;
    const row = target.current;
    if (row instanceof HTMLDetailsElement) row.open = true;
    row.focus({ preventScroll: true });
    // Long discussions can put the vote buttons far above the middle of a card.
    row.scrollIntoView({ block: memoTarget?.kind === 'poll' ? 'start' : 'center' });
  }, [visible, memoTarget]);

  // Memo add bar states
  const [newMemoScope, setNewMemoScope] = useState<'public' | 'private'>('public');
  const [newMemoText, setNewMemoText] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [newMemoReminder, setNewMemoReminder] = useState('');
  useEffect(() => {
    setSelected([]);
    setCommentDrafts({});
    if (isRealMode) {
      setNewMemoText('');
      setNewMemoReminder('');
      setNewMemoScope('public');
    }
  }, [currentMember.id, trip.id]);

  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const isLocked = trip.status === 'locked';

  const polls = trip.polls.map(poll => {
    const stop = poll.status === 'adopted' && poll.changes?.length
      ? trip.items.find(item => item.fromPollId === poll.id) : undefined;
    const changeLabel = stop?.cancelled ? '已取消' : stop?.changed ? '已修改' : undefined;
    return { ...poll, ...stop, id: poll.id, changeLabel };
  });
  const activePolls = polls.filter(p => p.status === 'active');
  const endedPolls = polls.filter(p => p.status !== 'active');

  const discussionPolls = isRealMode ? [...activePolls, ...endedPolls] : activePolls;

  const publicPendingMemos = trip.memos.filter(
    (m) => m.scope === 'public' && !isPublicMemoFullyDone(m, trip.members)
  );
  const publicDoneMemos = trip.memos.filter(
    (m) => m.scope === 'public' && isPublicMemoFullyDone(m, trip.members)
  );
  const privateMemos = trip.memos.filter(
    (m) => m.scope === 'private' && m.ownerId === currentMember.id
  );

  const renderPublicMemo = (memo: MemoItem) => {
    const owners = memo.ownerMode === 'some'
      ? memo.ownerIds?.map(id => trip.members.find(m => m.id === id)?.name ?? id).join('、')
      : '全部';
    const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
    const { doneMembers, label, complete } = memoProgress(memo, trip.members);
    const { sourceItemId, stopDetails } = memo;
    if (memo.derived && sourceItemId && stopDetails) {
      const { day, time, location, pendingNote } = stopDetails;
      const highlighted = memoTarget?.kind === 'pending' && memoTarget.id === sourceItemId;
      const stop = !complete && trip.items.find(item => item.id === sourceItemId);
      return (
        <details key={memo.id} data-testid={`memo-drawer-row-${memo.id}`}
          ref={highlighted ? node => { target.current = node; } : undefined} tabIndex={-1}
          className={`rounded-lg p-1.5 text-xs text-[#49382C] break-words open:bg-[#FBF7EE]/60 ${highlighted ? 'ring-2 ring-amber-600' : ''}`}>
          <summary className="min-h-11 cursor-pointer font-semibold">
            <span className={complete ? 'line-through text-[#5A6D55]' : ''}>{memo.text}</span>
            <span data-testid={`memo-drawer-progress-${memo.id}`}
              className="block mt-1 text-[10px] text-[#5C7756]">{label} · 负责：{owners}</span>
          </summary>
          <div className="space-y-1 leading-relaxed">
            {!complete && <p>要确认：{pendingNote || '未填写'}</p>}
            <p>第 {day} 天 · {time || '时间待定'} · {location || '地点待定'}</p>
            {stop && canEditTimelineItem(role, trip.status, stop.addedBy, currentMember.id) && <>
              <button type="button" className="min-h-11 px-2 font-bold cursor-pointer" onClick={() => onConfirmItem(stop)}>确认景点</button>
              <button type="button" className="min-h-11 px-2 cursor-pointer" onClick={() => onEditItem(stop)}>编辑</button>
            </>}
            <button type="button" className="min-h-11 px-3 rounded-lg bg-[#49382C] text-[#FBF7EE] cursor-pointer"
              onClick={() => {
                onFocusMapItem(sourceItemId, day);
                onClose();
              }}>
              在地图上查看
            </button>
          </div>
        </details>
      );
    }
    return (
      <div
        key={memo.id}
        data-testid={`memo-drawer-row-${memo.id}`}
        className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#49382C]/5"
      >
        {canTick(memo, currentMember.id, trip.status) && (
          <button
            type="button"
            data-testid={`memo-drawer-toggle-${memo.id}`}
            onClick={() => onToggleMemo(memo)}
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
        )}
        <div className="min-w-0 flex-1">
          <p className={complete ? "text-xs text-[#5A6D55] line-through" : "text-xs font-semibold text-[#49382C] leading-snug"}>
            {memo.text}
          </p>
          {memo.reminderTime && <MemoReminder key={memo.reminderTime} value={memo.reminderTime} />}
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
                {label}
              </span>
            </span>
            <span className="text-[10px] text-[#5F4B3E]">负责：{owners}</span>
          </div>
        </div>
        {isRealMode && !isLocked && !memo.derived &&
          (memo.createdBy === currentMember.id || currentMember.role === 'organizer') && (
          <button type="button" onClick={() => onDeleteMemo(memo)}
            aria-label={`删除公开待办：${memo.text}`}
            className="p-2 text-[#705C4E] hover:text-[#B85E47] cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  const handleCreateMemo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newMemoText.trim();
    if (!cleaned || isLocked) return;
    onAddMemo(
      newMemoScope,
      cleaned,
      { ownerMode: selected.length ? 'some' : 'all', ownerIds: selected },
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
            备忘录 · 提议与待办
          </h2>
        </div>
        {closeButton}
      </div>

      <section className="space-y-3 pb-2 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 font-bold text-sm text-[#49382C]">
            <Vote className="size-4 text-[#B85E47]" />
            讨论与24h投票 ({activePolls.length})
          </h3>
          {!isLocked && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewPoll();
              }}
              className="min-h-11 px-3.5 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>发起24h新提议</span>
            </button>
          )}
        </div>
        {isRealMode && (
          <p role="status" className="text-xs text-[#705C4E]">
            {trip.pollSync === 'synced' ? `已同步 · ${discussionPolls.length} 个提议`
              : trip.pollSync === 'error' ? '投票同步失败' : '正在同步提议…'}
          </p>
        )}
        {discussionPolls.length === 0 ? (
          (!isRealMode || trip.pollSync === 'synced') &&
          <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-6 text-center space-y-2">
            <p className="font-serif text-base font-bold text-[#49382C]">
              当前没有进行中的 24 小时行程投票
            </p>
            <p className="text-xs text-[#7C6552]">
              任何同行旅伴都可以发起新提议，超过半数赞成（≥{getMajorityThreshold(trip.members.length)}
              票）将自动写入路线图与预算收据。
            </p>
          </div>
        ) : (
          discussionPolls.map((poll) => {
            const majorityThreshold = getMajorityThreshold(poll.memberCount);
            const yesCount = poll.yesVoterIds.length;
            const noCount = poll.noVoterIds.length;
            const votedYes = poll.yesVoterIds.includes(currentMember.id);
            const votedNo = poll.noVoterIds.includes(currentMember.id);
            const pct = Math.min(
              100,
              Math.round((yesCount / majorityThreshold) * 100)
            );
            const draft = commentDrafts[poll.id] ?? '';
            const highlighted = memoTarget?.kind === 'poll' && memoTarget.id === poll.id;

            return (
              <article
                key={poll.id}
                data-testid={`poll-card-${poll.id}`}
                ref={highlighted ? node => { target.current = node; } : undefined} tabIndex={-1}
                className={`rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] p-4 space-y-3 shadow-xs ${highlighted ? 'ring-2 ring-blue-500' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#B85E47] font-bold">
                      <span>
                        Day {poll.day} · {poll.time}
                      </span>
                      <span>•</span>
                      <span>{poll.category}</span>
                      <span>•</span>
                      <span>{poll.proposerName} 提议</span>
                    </div>
                    <h3 className="font-serif text-base font-bold text-[#49382C] mt-0.5">
                      {poll.title}
                    </h3>
                    <p className="text-xs text-[#705C4E] mt-0.5">
                      {poll.location} · 估算{' '}
                      {formatCurrencyAmount(
                        poll.currency,
                        poll.costAmount
                      )}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAECE7] text-[#B85E47] font-mono text-[11px] font-bold tabular-nums">
                    {poll.status === 'loading' ? '等待投票数据' : poll.status === 'active' ? (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>投票中 · 剩余 {poll.remainingHours}h {poll.remainingMinutes}m</span>
                      </>
                    ) : poll.status === 'adopted' ? poll.changeLabel ?? '已采纳'
                      : poll.status === 'expired' ? '已结束 (超时)' : '已结束 (未通过)'}
                  </span>
                </div>

                {poll.description && (
                  <p className="text-xs text-[#5E4A3D] leading-relaxed bg-[#F5EDDC]/65 rounded-lg p-2.5 break-words [overflow-wrap:anywhere]">
                    {poll.description}
                  </p>
                )}

                {/* Majority Progress */}
                {!poll.votesPending && <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-[#5C7756] font-bold">
                      赞成 {yesCount} / {majorityThreshold} 票
                      {poll.status === 'active' && ` · 还需 ${majorityThreshold - yesCount} 票自动采纳`}
                    </span>
                    <span className="text-[#8A7462]">反对 {noCount}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFE3CC] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#5C7756] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>}

                {/* Vote Buttons */}
                {poll.status === 'active' && <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLocked}
                    data-testid={`poll-vote-yes-${poll.id}`}
                    onClick={() => onVote(poll.id, 'yes')}
                    className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                      votedYes
                        ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                        : 'bg-[#EDF3E7] border-[#A9B99A] text-[#3A4D36] hover:bg-[#DFEBD5]'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{isRealMode ? '同意' : '赞成加入'} ({yesCount})</span>
                  </button>

                  <button
                    type="button"
                    disabled={isLocked}
                    data-testid={`poll-vote-no-${poll.id}`}
                    onClick={() => onVote(poll.id, 'no')}
                    className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                      votedNo
                        ? 'bg-[#B85E47] border-[#B85E47] text-[#FBF7EE]'
                        : 'bg-[#F5EDDC] border-[#D8C4A4] text-[#705C4E] hover:border-[#B85E47]'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    <span>{isRealMode ? '反对' : '暂不考虑'} ({noCount})</span>
                  </button>
                </div>}

                {/* Comments */}
                <div className="pt-2 border-t border-dashed border-[#49382C]/14 space-y-2">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-[#705C4E]">
                    <MessageCircle className="w-3 h-3" />
                    <span>旅伴讨论 ({poll.comments.length})</span>
                  </div>
                  {poll.comments.map((c) => (
                    <div
                      key={c.id}
                      className="text-xs text-[#49382C] bg-[#F5EDDC]/60 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="font-bold mr-1.5">
                        {c.authorName}
                      </span>
                      <span className="text-[10px] text-[#8A7462] mr-1.5">
                        {typeof c.createdAt === 'number' ? new Date(c.createdAt).toLocaleString('zh-CN') : c.createdAt}
                      </span>
                      <span className="[overflow-wrap:anywhere]">{c.content}</span>
                    </div>
                  ))}
                  {!isLocked && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draft.trim()) return;
                        onAddComment(poll.id, draft.trim());
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [poll.id]: '',
                        }));
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        maxLength={isRealMode ? 500 : undefined}
                        value={draft}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [poll.id]: e.target.value,
                          }))
                        }
                        placeholder="补充一句讨论意见..."
                        className="min-w-0 flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs text-[#49382C] focus:outline-none focus:border-[#B85E47]"
                      />
                      <button
                        type="submit"
                        aria-label="发送讨论"
                        className="min-h-[34px] px-3 rounded-lg bg-[#49382C] text-[#FBF7EE] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                      </button>
                    </form>
                  )}
                </div>
              </article>
            );
          })
        )}

        {!isRealMode && endedPolls.length > 0 && (
          <div className="space-y-2 pt-2">
            <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
              已结束决议 ({endedPolls.length})
            </p>
            {endedPolls.map((p) => (
              <div
                key={p.id}
                className="rounded-xl bg-[#F2F6EE] border border-[#A9B99A] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#3A4D36] truncate">
                    {p.title}
                  </p>
                  <p className="text-[11px] text-[#5C7756]">
                    Day {p.day} · {p.location}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-bold text-[#5C7756] shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {p.status === 'adopted' ? p.changeLabel ?? '已自动采纳' : p.status === 'expired' ? '超时' : '未通过'}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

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
              publicPendingMemos.map(renderPublicMemo)
            )}
          </div>
        </section>

        {/* Sticky Note 2: Sage-Green Completed Todos (Only when all owners ticked) */}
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
                所有负责人完成后会自动移至此便签
              </p>
            ) : (
              publicDoneMemos.map(renderPublicMemo)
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
                    onClick={() => onToggleMemo(memo)}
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
                    {memo.reminderTime && <MemoReminder key={memo.reminderTime} value={memo.reminderTime} />}
                  </div>
                  {(isRealMode || !isLocked) && (
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(memo)}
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
              <fieldset className="flex flex-wrap items-center gap-1 text-xs text-[#49382C]">
                <legend>负责人（可多选）</legend>
                <button type="button" aria-pressed={!selected.length} onClick={() => setSelected([])}
                  className="min-h-10 px-3 rounded-lg bg-[#F5EDDC] aria-pressed:bg-[#49382C] aria-pressed:text-white">
                  全部
                </button>
                {trip.members.map(m => (
                  <button key={m.id} type="button" aria-pressed={selected.includes(m.id)}
                    onClick={() => setSelected(ids => ids.includes(m.id)
                      ? ids.filter(id => id !== m.id) : [...ids, m.id])}
                    className="min-h-10 px-3 rounded-lg bg-[#F5EDDC] aria-pressed:bg-[#49382C] aria-pressed:text-white">
                    {m.name}
                  </button>
                ))}
              </fieldset>
            )}

            <div className="flex items-center gap-2">
              <label className="relative flex items-center min-h-10 px-3 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs text-[#49382C] focus-within:ring-2">
                {newMemoReminder ? formatReminder(newMemoReminder) : '提醒时间（可选）'}
                <input
                  type="datetime-local"
                  aria-label="提醒时间"
                  max="9999-12-31T23:59"
                  value={newMemoReminder}
                  onChange={e => setNewMemoReminder(e.target.value)}
                  onClick={e => e.currentTarget.showPicker?.()}
                  onKeyDown={e => {
                    if (e.key === 'Tab' || e.key === 'Escape') return;
                    e.preventDefault();
                    if (e.key === 'Enter' || e.key === ' ') e.currentTarget.showPicker?.();
                  }}
                  onPaste={e => e.preventDefault()}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </label>
              {newMemoReminder && (
                <button type="button" onClick={() => setNewMemoReminder('')}
                  className="min-h-10 px-2 text-xs text-[#49382C]">
                  清除
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              data-testid="memo-drawer-input"
              maxLength={isRealMode || newMemoScope === 'public' ? 200 : undefined}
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
