function line(...parts: (string | false)[]) {
  return parts.filter(Boolean).join(' · ');
}

export function ticketHint(count: number, history: boolean, actions?: { edit: boolean; del: boolean }) {
  if (!count) return '';
  const switchHint = count > 1 && '上下滑切换';
  if (history) return line(switchHint, '点击查看旅程');
  const swipe = [actions?.edit && '编辑', actions?.del && '删除'].filter(Boolean).join('/');
  return line(switchHint, '点击进入', swipe && '左滑' + swipe);
}

// Only the memo list has this hint and its scope toggle is always visible.
export function memoHint(canDelete: boolean) {
  return line(canDelete && '左滑删除', '点公开/私密切换');
}

export function plannerHint(dayCount: number, canConfirm: boolean, canVote: boolean) {
  return line(dayCount > 1 && '左右滑换天', canConfirm && '点待确认去便签勾选', canVote && '点待投票去投票');
}
