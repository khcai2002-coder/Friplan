import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import type { Member, PollProposal, Trip } from '../types/trip';
import {
  canAddOrVote,
  extractTextSegments,
  formatCurrencyAmount,
  formatPublicMemoProgress,
  getMajorityThreshold,
  getPublicMemoDoneMembers,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
} from '../utils/tripRules';
import { StickerButton } from './NotebookDecor';

export type P4SubTab = 'activePolls' | 'endedPolls' | 'publicMemos' | 'privateMemos';

interface PollsMemosScreenProps {
  trip: Trip;
  currentMember: Member;
  activeSubTab: P4SubTab;
  onChangeSubTab: (tab: P4SubTab) => void;
  onVote: (pollId: string, choice: 'yes' | 'no') => void;
  onAddComment: (pollId: string, content: string) => void;
  onOpenNewPoll: () => void;
  onToggleMemo: (memoId: string) => void;
  onAddMemo: (scope: 'public' | 'private', text: string) => void;
  onDeletePrivateMemo: (memoId: string) => void;
}

export function PollsMemosScreen({
  trip,
  currentMember,
  activeSubTab,
  onChangeSubTab,
  onVote,
  onAddComment,
  onOpenNewPoll,
  onToggleMemo,
  onAddMemo,
  onDeletePrivateMemo,
}: PollsMemosScreenProps) {
  const isLocked = trip.status === 'locked';
  const editable = canAddOrVote(trip.status);
  const threshold = getMajorityThreshold(trip.members.length);

  const activePolls = trip.polls.filter((p) => p.status === 'active');
  const endedPolls = trip.polls.filter((p) => p.status !== 'active');
  const publicMemos = trip.memos.filter((m) => m.scope === 'public');
  const privateMemos = trip.memos.filter(
    (m) => m.scope === 'private' && m.ownerId === currentMember.id
  );

  const [newMemoText, setNewMemoText] = useState('');
  const [memoError, setMemoError] = useState('');

  const tabs: Array<{ id: P4SubTab; label: string; count: number }> = [
    { id: 'activePolls', label: '投票中', count: activePolls.length },
    { id: 'endedPolls', label: '已结束', count: endedPolls.length },
    { id: 'publicMemos', label: '公开备忘', count: publicMemos.length },
    { id: 'privateMemos', label: '仅自己可见', count: privateMemos.length },
  ];

  const handleMemoSubmit = (e: React.FormEvent, scope: 'public' | 'private') => {
    e.preventDefault();
    const trimmed = newMemoText.trim();
    if (!trimmed) {
      setMemoError('请先填写备忘事项内容');
      return;
    }
    setMemoError('');
    onAddMemo(scope, trimmed);
    setNewMemoText('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 pt-4 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <p className="text-xs text-[#6E5D57]">
            {trip.title} · 投票与备忘录
          </p>
          <h1 className="font-serif text-2xl font-bold text-[#3B2E2A] mt-0.5">
            24小时投票与行前备忘
          </h1>
        </div>

        {editable && (activeSubTab === 'activePolls' || activeSubTab === 'endedPolls') && (
          <StickerButton variant="primary" size="sm" onClick={onOpenNewPoll}>
            <Plus className="w-4 h-4" />
            <span>发起24小时投票</span>
          </StickerButton>
        )}
      </header>

      {isLocked && (
        <div className="mb-4 rounded-xl bg-[#F5EDE0] border border-[#3B2E2A]/20 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#3B2E2A]">
          <Lock className="w-4 h-4 text-[#C85A32] shrink-0" />
          <span>行程已锁定为历史记录，投票、评论与备忘均已切换为只读状态。</span>
        </div>
      )}

      {/* 4 Sub-tabs */}
      <div
        role="tablist"
        aria-label="投票与备忘分类"
        className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-[#F5EDE0] border border-[#3B2E2A]/12 mb-5"
      >
        {tabs.map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                onChangeSubTab(tab.id);
                setMemoError('');
              }}
              className={`min-h-[42px] px-2 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C85A32] ${
                active
                  ? 'bg-[#FFFDF8] text-[#C85A32] shadow-xs'
                  : 'text-[#6E5D57] hover:text-[#3B2E2A]'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sub-tab 1: Active 24h Polls */}
      {activeSubTab === 'activePolls' && (
        <section aria-label="进行中的24小时投票" className="space-y-4">
          <div className="rounded-xl bg-[#FFFDF8] border border-dashed border-[#D98A3C]/50 px-4 py-2.5 text-xs text-[#6E5D57] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#3B2E2A]">规则说明：</strong>
              全体成员过半数自动采纳并加入行程与预算
            </span>
            <span className="font-mono text-[#C85A32] font-semibold tabular-nums">
              当前需 ≥ {threshold} / {trip.members.length} 票赞成
            </span>
          </div>

          {activePolls.length === 0 ? (
            <div className="notebook-card rounded-2xl p-8 text-center">
              <p className="text-sm font-medium text-[#3B2E2A]">当前没有等待表决的提案</p>
              <p className="text-xs text-[#6E5D57] mt-1">
                所有提案已尘埃落定，你也可以发起新的 24 小时候选景点投票。
              </p>
              {editable && (
                <div className="mt-4">
                  <StickerButton variant="primary" size="sm" onClick={onOpenNewPoll}>
                    <Plus className="w-4 h-4" />
                    <span>发起新投票</span>
                  </StickerButton>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {activePolls.map((poll) => (
                <PollCard
                  key={poll.id}
                  poll={poll}
                  totalMembers={trip.members.length}
                  threshold={threshold}
                  currentMember={currentMember}
                  editable={editable}
                  onVote={onVote}
                  onAddComment={onAddComment}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Sub-tab 2: Ended Polls */}
      {activeSubTab === 'endedPolls' && (
        <section aria-label="已结束的投票" className="space-y-4">
          {endedPolls.length === 0 ? (
            <div className="notebook-card rounded-2xl p-8 text-center text-sm text-[#6E5D57]">
              暂无已结束的投票记录。
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {endedPolls.map((poll) => (
                <PollCard
                  key={poll.id}
                  poll={poll}
                  totalMembers={trip.members.length}
                  threshold={threshold}
                  currentMember={currentMember}
                  editable={false}
                  onVote={onVote}
                  onAddComment={onAddComment}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Sub-tab 3: Public Memos */}
      {activeSubTab === 'publicMemos' && (
        <section aria-label="公开备忘录" className="space-y-4 max-w-3xl">
          <div className="notebook-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-serif text-base font-bold text-[#3B2E2A]">
                全员可见 · 协作准备清单
              </h2>
              <span className="text-xs text-[#6E5D57]">
                勾选后自动记录完成人姓名
              </span>
            </div>

            {editable && (
              <form
                onSubmit={(e) => handleMemoSubmit(e, 'public')}
                className="mb-4 space-y-2"
              >
                <div className="flex gap-2">
                  <label htmlFor="public-memo-input" className="sr-only">
                    新增公开备忘事项
                  </label>
                  <input
                    id="public-memo-input"
                    type="text"
                    value={newMemoText}
                    onChange={(e) => setNewMemoText(e.target.value)}
                    placeholder="写一条全员都能看到的行前事项，如：预约机场接送..."
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] placeholder:text-[#96847C] focus:outline-none focus:border-[#C85A32]"
                  />
                  <StickerButton type="submit" variant="primary" size="md">
                    <Plus className="w-4 h-4" />
                    <span>添加</span>
                  </StickerButton>
                </div>
                {memoError && (
                  <p className="text-xs text-[#8F3524]">{memoError}</p>
                )}
              </form>
            )}

            <ul className="divide-y divide-dashed divide-[#3B2E2A]/12">
              {publicMemos.map((memo) => {
                const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
                const doneMembers = getPublicMemoDoneMembers(memo, trip.members);
                const fullyDone = isPublicMemoFullyDone(memo, trip.members);
                return (
                  <li key={memo.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={tickedByMe}
                      aria-label={`${tickedByMe ? '取消我的完成勾选' : '勾选我的完成'}：${memo.text}`}
                      disabled={!editable}
                      onClick={() => onToggleMemo(memo.id)}
                      className={`w-6 h-6 mt-0.5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        tickedByMe
                          ? 'bg-[#5A7D66] border-[#5A7D66] text-[#FFFDF8]'
                          : 'bg-[#FFFDF8] border-[#3B2E2A]/35 hover:border-[#C85A32]'
                      }`}
                    >
                      {tickedByMe && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm leading-snug ${
                          fullyDone
                            ? 'line-through text-[#85726B]'
                            : 'text-[#3B2E2A] font-medium'
                        }`}
                      >
                        {memo.text}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {doneMembers.length > 0 && (
                          <span className="inline-flex items-center -space-x-1">
                            {doneMembers.map((m) => (
                              <span
                                key={m.id}
                                title={`${m.name} 已完成`}
                                className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[9px] font-bold text-[#FFFDF8] border border-[#FFFDF8]"
                                style={{ backgroundColor: m.avatarBg }}
                              >
                                {m.name.slice(0, 1)}
                              </span>
                            ))}
                          </span>
                        )}
                        <span className="text-xs text-[#5A7D66] font-mono font-semibold tabular-nums">
                          {formatPublicMemoProgress(
                            doneMembers.length,
                            trip.members.length
                          )}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Sub-tab 4: Private Memos */}
      {activeSubTab === 'privateMemos' && (
        <section aria-label="仅自己可见的私密备忘" className="space-y-4 max-w-3xl">
          <div className="notebook-card rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#C85A32]" />
                <h2 className="font-serif text-base font-bold text-[#3B2E2A]">
                  {currentMember.name} 的私人便签
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C85A32] bg-[#FAF5EB] border border-[#C85A32]/30 rounded-lg px-2.5 py-0.5">
                <Lock className="w-3 h-3" />
                仅自己可见
              </span>
            </div>

            <p className="text-xs text-[#6E5D57] mb-4">
              仅当前账号（{currentMember.name}）可查看、编辑与勾选；其他旅伴和纯行程公开分享页均不会显示。
            </p>

            {editable && (
              <form
                onSubmit={(e) => handleMemoSubmit(e, 'private')}
                className="mb-4 space-y-2"
              >
                <div className="flex gap-2">
                  <label htmlFor="private-memo-input" className="sr-only">
                    新增仅自己可见的私密备忘
                  </label>
                  <input
                    id="private-memo-input"
                    type="text"
                    value={newMemoText}
                    onChange={(e) => setNewMemoText(e.target.value)}
                    placeholder="记录个人手信清单、胶片数量等私密备忘..."
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] placeholder:text-[#96847C] focus:outline-none focus:border-[#C85A32]"
                  />
                  <StickerButton type="submit" variant="amber" size="md">
                    <Plus className="w-4 h-4" />
                    <span>保存</span>
                  </StickerButton>
                </div>
                {memoError && (
                  <p className="text-xs text-[#8F3524]">{memoError}</p>
                )}
              </form>
            )}

            {privateMemos.length === 0 ? (
              <p className="text-sm text-[#6E5D57] py-6 text-center">
                你还没有写下私人备忘。
              </p>
            ) : (
              <ul className="divide-y divide-dashed divide-[#3B2E2A]/12">
                {privateMemos.map((memo) => (
                  <li key={memo.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={memo.completed}
                      aria-label={`勾选私密备忘：${memo.text}`}
                      disabled={!editable}
                      onClick={() => onToggleMemo(memo.id)}
                      className={`w-6 h-6 mt-0.5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        memo.completed
                          ? 'bg-[#D98A3C] border-[#D98A3C] text-[#FFFDF8]'
                          : 'bg-[#FFFDF8] border-[#3B2E2A]/35 hover:border-[#D98A3C]'
                      }`}
                    >
                      {memo.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p
                          className={`text-sm leading-snug ${
                            memo.completed
                              ? 'line-through text-[#85726B]'
                              : 'text-[#3B2E2A] font-medium'
                          }`}
                        >
                          {memo.text}
                        </p>
                        <span className="inline-flex items-center gap-0.5 text-[11px] text-[#85726B] bg-[#F5EDE0] px-1.5 py-0.5 rounded">
                          <Lock className="w-2.5 h-2.5" />
                          仅自己可见
                        </span>
                      </div>
                    </div>
                    {editable && (
                      <button
                        type="button"
                        onClick={() => onDeletePrivateMemo(memo.id)}
                        aria-label={`删除私密备忘：${memo.text}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#85726B] hover:text-[#8F3524] hover:bg-[#F5EDE0] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function PollCard({
  poll,
  totalMembers,
  threshold,
  currentMember,
  editable,
  onVote,
  onAddComment,
}: {
  poll: PollProposal;
  totalMembers: number;
  threshold: number;
  currentMember: Member;
  editable: boolean;
  onVote: (pollId: string, choice: 'yes' | 'no') => void;
  onAddComment: (pollId: string, content: string) => void;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentInput, setCommentInput] = useState('');

  const hasVotedYes = poll.yesVoterIds.includes(currentMember.id);
  const hasVotedNo = poll.noVoterIds.includes(currentMember.id);
  const yesPct = Math.min(100, Math.round((poll.yesVoterIds.length / Math.max(1, totalMembers)) * 100));

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentInput.trim();
    if (!trimmed) return;
    onAddComment(poll.id, trimmed);
    setCommentInput('');
  };

  return (
    <article className="notebook-card rounded-2xl p-4 sm:p-5 flex flex-col">
      <div>
        {/* Top line: countdown or ended status */}
        <div className="flex items-center justify-between gap-2 text-xs mb-2">
          <span className="text-[#6E5D57]">
            提议人：<strong className="text-[#3B2E2A]">{poll.proposerName}</strong> · 第{poll.day}天{' '}
            <span className="font-mono tabular-nums">{poll.time}</span>
          </span>

          {poll.status === 'active' ? (
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#C85A32] bg-[#FAF5EB] border border-[#C85A32]/30 px-2 py-0.5 rounded-lg whitespace-nowrap tabular-nums">
              <Clock className="w-3 h-3" />
              剩余 {poll.remainingHours}h {poll.remainingMinutes}m
            </span>
          ) : poll.status === 'adopted' ? (
            <span className="inline-flex items-center gap-1 font-semibold text-[#5A7D66] bg-[#EEF4F0] px-2 py-0.5 rounded-lg whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              已结束（已采纳）
            </span>
          ) : (
            <span className="font-semibold text-[#85726B] bg-[#F5EDE0] px-2 py-0.5 rounded-lg whitespace-nowrap">
              已结束（未通过）
            </span>
          )}
        </div>

        <h3 className="font-serif text-base sm:text-lg font-bold text-[#3B2E2A] leading-snug">
          {poll.title}
        </h3>
        <p className="text-xs text-[#6E5D57] mt-1">
          {poll.location} · 预计{' '}
          <span className="font-mono font-semibold text-[#C85A32] tabular-nums">
            {formatCurrencyAmount(poll.currency, poll.costAmount)}
          </span>
        </p>

        {poll.description && (
          <p className="mt-2 text-sm text-[#4A3B36] leading-relaxed break-words">
            {extractTextSegments(poll.description).map((seg, i) =>
              seg.type === 'link' && seg.url ? (
                <a
                  key={i}
                  href={seg.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-md bg-[#F5EDE0] text-[#C85A32] font-medium text-xs underline decoration-[#C85A32]/50 hover:bg-[#ECDCC3]"
                >
                  <span>{seg.platform}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ) : (
                <React.Fragment key={i}>{seg.text}</React.Fragment>
              )
            )}
          </p>
        )}

        {/* Vote Progress Bar */}
        <div className="mt-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/10 p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-[#3B2E2A] font-mono tabular-nums">
              赞成 {poll.yesVoterIds.length} 票 · 反对 {poll.noVoterIds.length} 票
            </span>
            <span className="text-[#6E5D57] font-mono tabular-nums">
              采纳门槛 {threshold}/{totalMembers} 票
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#EAE0CE] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                poll.status === 'adopted' ? 'bg-[#5A7D66]' : 'bg-[#C85A32]'
              }`}
              style={{ width: `${yesPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#6E5D57]">
            全体成员过半数自动采纳并加入行程与预算
          </p>
        </div>

        {/* Vote Action Sticker Buttons */}
        {poll.status === 'active' && (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <StickerButton
              variant={hasVotedYes ? 'primary' : 'secondary'}
              size="md"
              disabled={!editable}
              onClick={() => onVote(poll.id, 'yes')}
              aria-label={`赞成「${poll.title}」`}
            >
              <ThumbsUp className="w-4 h-4" />
              <span>{hasVotedYes ? '已赞成' : '赞成'}</span>
            </StickerButton>

            <StickerButton
              variant={hasVotedNo ? 'danger' : 'neutral'}
              size="md"
              disabled={!editable}
              onClick={() => onVote(poll.id, 'no')}
              aria-label={`反对「${poll.title}」`}
            >
              <ThumbsDown className="w-4 h-4" />
              <span>{hasVotedNo ? '已反对' : '反对'}</span>
            </StickerButton>
          </div>
        )}
      </div>

      {/* Expandable Comments */}
      <div className="mt-4 pt-3 border-t border-dashed border-[#3B2E2A]/15">
        <button
          type="button"
          onClick={() => setCommentsOpen((prev) => !prev)}
          aria-expanded={commentsOpen}
          className="min-h-[38px] text-xs font-semibold text-[#6E5D57] hover:text-[#3B2E2A] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5 text-[#D98A3C]" />
          <span>
            {commentsOpen ? '收起讨论' : `展开旅伴讨论（${poll.comments.length}条）`}
          </span>
        </button>

        {commentsOpen && (
          <div className="mt-3 space-y-2.5">
            {poll.comments.length === 0 ? (
              <p className="text-xs text-[#85726B]">还没有评论，来发表第一条想法吧。</p>
            ) : (
              <ul className="space-y-2">
                {poll.comments.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-xl bg-[#FAF5EB] px-3 py-2 text-xs text-[#3B2E2A]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-semibold">{c.authorName}</span>
                      <span className="text-[11px] text-[#85726B]">{c.createdAt}</span>
                    </div>
                    <p className="text-[#4A3B36] leading-relaxed">{c.content}</p>
                  </li>
                ))}
              </ul>
            )}

            {editable && (
              <form onSubmit={submitComment} className="flex gap-2 pt-1">
                <label htmlFor={`comment-${poll.id}`} className="sr-only">
                  输入评论内容
                </label>
                <input
                  id={`comment-${poll.id}`}
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="补充你的想法或避坑建议..."
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-xs text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
                />
                <button
                  type="submit"
                  aria-label="发送评论"
                  className="min-h-[40px] px-3 rounded-xl bg-[#3B2E2A] text-[#FFFDF8] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#52403B] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>发送</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
