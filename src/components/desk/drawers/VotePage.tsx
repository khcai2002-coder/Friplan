import { AlarmClock, ChevronLeft, MapPin, Send, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { isRealMode } from '../../../firebase/config';
import type { PollProposal, Trip } from '../../../types/trip';
import { getMajorityThreshold, remainingTimeLabel } from '../../../utils/polls';
import type { DrawerProps } from '../DeskModuleDrawers';
import { Avatar, Notes, stopAdder } from '../StopRow';

type DisplayPoll = PollProposal & { changeLabel?: string };

export function pollStatusLabel(poll: DisplayPoll) {
  switch (poll.status) {
    case 'active': return '待投票';
    case 'loading': return '等待投票数据';
    case 'adopted': return poll.changeLabel ?? '已采纳';
    case 'expired': return '已结束 (超时)';
    case 'rejected': return '已结束 (未通过)';
  }
}

export function PollSync({ trip }: { trip: Trip }) {
  if (!isRealMode) return null;
  return (
    <p role="status" className="text-xs text-neutral-600">
      {trip.pollSync === 'synced' ? `已同步 · ${trip.polls.length} 个提议`
        : trip.pollSync === 'error' ? '投票同步失败' : '正在同步提议…'}
    </p>
  );
}

type VotePageProps = Pick<DrawerProps, 'trip' | 'currentMember' | 'onClose' | 'onBackToPlanner' | 'onVote' | 'onAddComment'> & {
  poll: DisplayPoll;
  draft: string;
  setDraft: (value: string) => void;
};

export function VotePage({ trip, currentMember, poll, draft, setDraft, onClose, onBackToPlanner, onVote, onAddComment }: VotePageProps) {
  const locked = trip.status === 'locked';
  const active = poll.status === 'active';
  const adder = stopAdder(trip, poll);
  const members = new Map(trip.members.map(member => [member.id, member]));
  const iconButton = 'grid size-11 shrink-0 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-black/5';
  return (
    <article className="desk-panel flex h-full w-full max-w-lg flex-col overflow-hidden bg-[#faf8f1] text-neutral-950 shadow-2xl sm:h-[92dvh] sm:rounded-3xl">
      <header className="flex min-h-16 shrink-0 items-center justify-between border-b border-black/20 px-2 pt-[env(safe-area-inset-top)]">
        <button type="button" aria-label="返回日程" className={iconButton} onClick={() => onBackToPlanner(poll.day)}>
          <ChevronLeft size={26} />
        </button>
        <h2 className="text-lg font-bold sm:text-xl">投票 · {remainingTimeLabel(poll, Date.now())}</h2>
        <button type="button" aria-label="关闭投票" className={iconButton} onClick={onClose}><X /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 [overflow-wrap:anywhere] sm:px-8">
        <div className="grid grid-cols-[24px_1fr] items-center gap-x-3">
          <AlarmClock size={23} strokeWidth={1.6} />
          <div className="flex min-h-11 flex-wrap items-center gap-3 border-b border-black/15">
            <time className="text-[22px] font-bold tabular-nums">{poll.time || '--:--'}</time>
            <span className={`rounded-full px-2.5 py-1 text-sm ${active ? 'bg-blue-100 text-blue-900' : 'bg-black/5'}`}>
              {pollStatusLabel(poll)}
            </span>
          </div>
          <MapPin size={23} strokeWidth={1.6} />
          <h3 title={poll.location} className="border-b border-black/15 py-2 text-xl font-bold">{poll.title || poll.location}</h3>
          <p className="col-start-2 flex min-h-11 items-center gap-2 text-sm text-neutral-600">
            添加人：{adder.name} <Avatar member={adder.member} name={adder.name} />
          </p>
        </div>
        <Notes text={poll.description} bullets={false} />
        {!poll.votesPending && (
          <div className="mt-6 grid grid-cols-2 gap-4">
            {(['yes', 'no'] as const).map(choice => {
              const yes = choice === 'yes';
              const voters = yes ? poll.yesVoterIds : poll.noVoterIds;
              const Icon = yes ? ThumbsUp : ThumbsDown;
              return (
                <div key={choice}>
                  <button type="button" disabled={locked || !active} aria-pressed={voters.includes(currentMember.id)}
                    data-testid={`poll-vote-${choice}-${poll.id}`} onClick={() => onVote(poll.id, choice)}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-neutral-900 font-semibold enabled:cursor-pointer aria-pressed:bg-neutral-900 aria-pressed:text-white">
                    <Icon size={20} strokeWidth={1.6} />{yes ? '赞同' : '反对'} {voters.length}
                  </button>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {voters.map(id => <Avatar key={id} member={members.get(id)} />)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="mt-3 flex flex-wrap justify-between gap-1 text-xs text-neutral-600">
          {active && <span>还需 {getMajorityThreshold(poll.memberCount) - poll.yesVoterIds.length} 票赞同自动采纳</span>}
          <PollSync trip={trip} />
        </div>
        <h3 className="mt-7 mb-2 w-fit border-b-2 border-black/20 pb-1 text-lg font-semibold">评论</h3>
        <ul>
          {poll.comments.map(comment => (
            <li key={comment.id} className="flex items-start gap-2">
              <span className="mt-2"><Avatar member={members.get(comment.authorId)} name={comment.authorName} /></span>
              <p className="min-w-0 flex-1 whitespace-pre-wrap border-b border-black/15 py-2 leading-7">
                {comment.authorName}「{comment.content}」
              </p>
            </li>
          ))}
        </ul>
      </div>
      {!locked && (active || isRealMode) && (
        <form className="flex shrink-0 items-center gap-3 border-t border-black/20 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
          onSubmit={e => {
            e.preventDefault();
            if (!draft.trim()) return;
            onAddComment(poll.id, draft.trim());
            setDraft('');
          }}>
          <input aria-label="写评论" placeholder="写评论…" value={draft} maxLength={isRealMode ? 500 : undefined}
            onChange={e => setDraft(e.target.value)}
            className="min-h-11 min-w-0 flex-1 border-b border-black/25 outline-none focus:border-neutral-900" />
          <button type="submit" aria-label="发送评论" disabled={!draft.trim()} className={iconButton + ' disabled:text-neutral-500'}>
            <Send size={23} strokeWidth={1.6} />
          </button>
        </form>
      )}
    </article>
  );
}
