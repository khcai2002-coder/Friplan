import { AlarmClock, MapPin, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { isRealMode } from '../../../firebase/config';
import type { PollProposal } from '../../../types/trip';
import { getMajorityThreshold, remainingTimeLabel } from '../../../utils/polls';
import { NotebookPageHeader } from '../../NotebookDecor';
import type { DrawerProps } from '../DeskModuleDrawers';
import { Avatar, Notes, stopAdder } from '../StopRow';

type DisplayPoll = PollProposal & { changeLabel?: string };

export function pollStatusLabel(poll: DisplayPoll) {
  switch (poll.status) {
    case 'active': return '待投票';
    case 'loading': return '';
    case 'adopted': return poll.changeLabel ?? '已采纳';
    case 'expired': return '已结束 (超时)';
    case 'rejected': return '已结束 (未通过)';
  }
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
  const heading = poll.status === 'loading' ? '投票' : `投票 · ${remainingTimeLabel(poll, Date.now())}`;
  const status = pollStatusLabel(poll);
  return (
    <article className="desk-panel planner-notebook relative flex h-[94dvh] w-[calc(100%-1rem)] min-w-0 max-w-lg flex-col sm:h-[90dvh]">
      <NotebookPageHeader title={heading} closeLabel="关闭投票"
        onBack={() => onBackToPlanner(poll.day)} onClose={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 pl-5 pr-3 wrap-anywhere sm:px-7">
        <div className="planner-ruled-lines grid grid-cols-[24px_minmax(0,1fr)] items-center gap-x-3 [--rule-step:2.75rem]">
          <AlarmClock size={23} strokeWidth={1.6} />
          <div className="flex flex-wrap items-center gap-x-3">
            <time className="text-[22px] leading-11 font-bold tabular-nums">{poll.time || '--:--'}</time>
            {status && <span className={`rounded-full px-2.5 py-1 text-sm ${active ? 'bg-blue-100 text-blue-900' : 'bg-espresso/10'}`}>
              {status}
            </span>}
          </div>
          <MapPin size={23} strokeWidth={1.6} />
          <h3 title={poll.location} className="text-xl leading-11 font-bold">{poll.title || poll.location}</h3>
          <p className="col-start-2 flex items-center gap-2 text-sm leading-11 text-espresso-muted">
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
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-espresso font-semibold enabled:cursor-pointer aria-pressed:bg-espresso aria-pressed:text-white">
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
        {active && <p className="mt-3 text-xs text-espresso-muted">
          还需 {getMajorityThreshold(poll.memberCount) - poll.yesVoterIds.length} 票赞同自动采纳
        </p>}
        <h3 className="mt-7 mb-2 w-fit border-b-2 border-espresso/20 pb-1 text-lg font-semibold">评论</h3>
        <ul className="planner-notes">
          {poll.comments.map(comment => (
            <li key={comment.id} className="flex items-start gap-2">
              <span className="mt-0.5"><Avatar member={members.get(comment.authorId)} name={comment.authorName} /></span>
              <p className="min-w-0 flex-1 whitespace-pre-wrap">
                {comment.authorName}「{comment.content}」
              </p>
            </li>
          ))}
        </ul>
      </div>
      {!locked && (active || isRealMode) && (
        <form className="flex shrink-0 items-center gap-3 pl-5 pr-3 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-7"
          onSubmit={e => {
            e.preventDefault();
            if (!draft.trim()) return;
            onAddComment(poll.id, draft.trim());
            setDraft('');
          }}>
          <input aria-label="写评论" placeholder="写评论…" value={draft} maxLength={isRealMode ? 500 : undefined}
            onChange={e => setDraft(e.target.value)}
            className="min-h-11 min-w-0 flex-1 border-b border-black/20 outline-none focus:border-espresso" />
          <button type="submit" aria-label="发送评论" disabled={!draft.trim()}
            className="grid size-11 shrink-0 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-espresso/5 disabled:text-espresso/50">
            <Send size={23} strokeWidth={1.6} />
          </button>
        </form>
      )}
    </article>
  );
}
