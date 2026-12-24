import { Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { isRealMode } from '../../../firebase/config';
import { useT } from '../../../i18n';
import type { PollProposal } from '../../../types/trip';
import { getMajorityThreshold, remainingTimeLabel } from '../../../utils/polls';
import { NotebookPageHeader } from '../../NotebookDecor';
import type { DrawerProps } from '../DeskModuleDrawers';
import { Avatar, NotebookEntry, stopAdder } from '../StopRow';

type DisplayPoll = PollProposal & { changeLabel?: string };
type Translator = ReturnType<typeof useT>['t'];

export function pollStatusLabel(poll: DisplayPoll, t: Translator) {
  switch (poll.status) {
    case 'active': return t('stop.pendingVote');
    case 'loading': return '';
    case 'adopted': return poll.changeLabel ?? t('vote.adopted');
    case 'expired': return t('vote.expired');
    case 'rejected': return t('vote.rejected');
  }
}

type VotePageProps = Pick<DrawerProps, 'trip' | 'currentMember' | 'onClose' | 'onBackToPlanner' | 'onVote' | 'onAddComment'> & {
  poll: DisplayPoll;
  draft: string;
  setDraft: (value: string) => void;
};

export function VotePage({ trip, currentMember, poll, draft, setDraft, onClose, onBackToPlanner, onVote, onAddComment }: VotePageProps) {
  const { t } = useT();
  const locked = trip.isHistory || trip.deleting;
  const active = poll.status === 'active';
  const adder = stopAdder(trip, poll);
  const members = new Map(trip.members.map(member => [member.id, member]));
  const heading = poll.status === 'loading' ? t('vote.title') : t('vote.titleWithRemaining', { remaining: remainingTimeLabel(poll, Date.now()) });
  const status = pollStatusLabel(poll, t);
  return (
    <article className="desk-panel planner-notebook relative flex h-[94dvh] w-[calc(100%-1rem)] min-w-0 max-w-lg flex-col sm:h-[90dvh]">
      <NotebookPageHeader title={heading} closeLabel={t('vote.close')}
        onBack={() => onBackToPlanner(poll.day)} onClose={onClose} />
      <div className="planner-page pb-(--rule-step)">
        <NotebookEntry item={poll} member={adder.member} name={adder.name}
          status={status && (
            <div>
              <span className={`rounded-full px-2 ${active ? 'bg-blue-100 text-blue-900' : 'bg-espresso/10'}`}>{status}</span>
            </div>
          )} />
        {!poll.votesPending && (
          <div className="mt-(--rule-step) grid grid-cols-2 gap-x-4">
            {(['yes', 'no'] as const).map(choice => {
              const yes = choice === 'yes';
              const voters = yes ? poll.yesVoterIds : poll.noVoterIds;
              const Icon = yes ? ThumbsUp : ThumbsDown;
              return (
                <div key={choice}>
                  <button type="button" disabled={locked || !active} aria-pressed={voters.includes(currentMember.id)}
                    data-testid={`poll-vote-${choice}-${poll.id}`} onClick={() => onVote(poll.id, choice)}
                    className="flex h-(--rule-step) w-full items-center justify-center gap-2 rounded-xl ring-1 ring-inset ring-espresso enabled:cursor-pointer aria-pressed:bg-espresso aria-pressed:text-white">
                    <Icon size={20} strokeWidth={1.6} />{t(yes ? 'vote.yesCount' : 'vote.noCount', { count: voters.length })}
                  </button>
                  <div className="flex flex-wrap gap-x-1">
                    {voters.map(id => (
                      <span key={id} className="grid h-(--rule-step) place-items-center"><Avatar member={members.get(id)} /></span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {active && <p className="planner-notes">
          {t('vote.votesNeeded', { count: getMajorityThreshold(poll.memberCount) - poll.yesVoterIds.length })}
        </p>}
        <h3 className="mt-(--rule-step)">{t('vote.comments')}</h3>
        <ul className="planner-notes">
          {poll.comments.map(comment => (
            <li key={comment.id} className="flex items-start gap-2">
              <span className="grid h-(--rule-step) shrink-0 place-items-center"><Avatar member={members.get(comment.authorId)} name={comment.authorName} /></span>
              <p className="min-w-0 flex-1 whitespace-pre-wrap">
                {t('vote.commentFormat', { author: comment.authorName, content: comment.content })}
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
          <input aria-label={t('vote.writeComment')} placeholder={t('vote.writeCommentPlaceholder')} value={draft} maxLength={isRealMode ? 500 : undefined}
            onChange={e => setDraft(e.target.value)}
            className="min-h-11 min-w-0 flex-1 border-b border-black/20 outline-none focus:border-espresso" />
          <button type="submit" aria-label={t('vote.sendComment')} disabled={!draft.trim()}
            className="grid size-11 shrink-0 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-espresso/5 disabled:text-espresso/50">
            <Send size={23} strokeWidth={1.6} />
          </button>
        </form>
      )}
    </article>
  );
}
