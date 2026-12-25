import { tr } from '../i18n/translate.ts';

function line(...parts: (string | false)[]) {
  return parts.filter(Boolean).join(' · ');
}

export function ticketHint(count: number, history: boolean, actions?: { edit: boolean; del: boolean }) {
  if (!count) return '';
  const switchHint = count > 1 && tr('hint.swipeSwitchCard');
  if (history) return line(switchHint, tr('hint.tapViewTrip'));
  const swipeHint = actions?.edit && actions?.del ? tr('hint.swipeEditOrDelete')
    : actions?.edit ? tr('hint.swipeEdit')
    : actions?.del ? tr('hint.swipeDelete')
    : false;
  return line(switchHint, tr('hint.tapEnterTrip'), swipeHint);
}

// Only the memo list has this hint and its scope toggle is always visible.
export function memoHint(canDelete: boolean) {
  return line(canDelete && tr('hint.swipeDelete'), tr('hint.tapToggleScope'));
}

export function plannerHint(dayCount: number, canConfirm: boolean, canVote: boolean) {
  return line(
    dayCount > 1 && tr('receipt.hintSwipe'),
    canConfirm && tr('hint.tapPendingConfirm'),
    canVote && tr('hint.tapPendingVote'),
  );
}
