import { useEffect, useState } from 'react';
import { useAuth } from '../../firebase/AuthProvider';
import { isRealMode } from '../../firebase/config';
import { useT } from '../../i18n';
import type { Trip, UserRole } from '../../types/trip';
import { boardingInviteLink } from '../../utils/invite';

export function InviteLinkPanel({ trip, role, onCopyInviteLink, testId }: {
  trip: Trip;
  role: UserRole;
  onCopyInviteLink: (link: string) => Promise<boolean>;
  testId: string;
}) {
  const { t } = useT();
  const { user } = useAuth();
  const inviteLink = boardingInviteLink(
    role,
    trip.inviteCode,
    isRealMode ? new URL(import.meta.env.BASE_URL, location.href).href : null
  );
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  useEffect(() => {
    if (!copiedLink) return;
    const timer = window.setTimeout(() => setCopiedLink(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedLink]);

  if (!inviteLink) return null;
  return (
    <div className="rounded-xl border border-[#D8C4A4] bg-[#FCF8EE] p-3 text-xs text-[#49382C]">
      <p className="font-bold">{t(isRealMode ? 'invite.title' : 'invite.demoTitle')}</p>
      <div className="flex items-center gap-2 my-1">
        <span className="flex-1 min-w-0 break-all font-mono select-all">{inviteLink}</span>
        <button
          type="button"
          data-testid={testId}
          onClick={async () => setCopiedLink(await onCopyInviteLink(inviteLink) ? inviteLink : null)}
          aria-live="polite"
          className="min-h-[44px] min-w-[64px] shrink-0 rounded-lg bg-[#49382C] text-[#FBF7EE] font-bold cursor-pointer"
        >
          {t(copiedLink === inviteLink ? 'invite.copied' : 'invite.copy')}
        </button>
      </div>
      <p>{t('invite.nicknameHint')}</p>
      {isRealMode && role === 'organizer' && user?.isAnonymous && (
        <p className="mt-1.5 text-terracotta-dark break-words">{t('guest.inviteHint')}</p>
      )}
    </div>
  );
}
