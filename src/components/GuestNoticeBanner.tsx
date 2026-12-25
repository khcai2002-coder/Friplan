import { X } from 'lucide-react';
import { isRealMode } from '../firebase/config';
import { useAuth } from '../firebase/AuthProvider';
import { useT } from '../i18n';

export function GuestNoticeBanner() {
  const { t } = useT();
  const { guestNotice, clearGuestNotice } = useAuth();
  if (!isRealMode || !guestNotice) return null;
  return (
    <div
      role="status"
      className="relative z-20 flex items-center justify-between gap-2 shrink-0 px-3 sm:px-5 py-1 bg-cream-deep border-b border-kraft text-xs sm:text-sm text-espresso"
    >
      <p className="min-w-0 break-words py-1.5">{guestNotice}</p>
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={clearGuestNotice}
        className="grid size-11 shrink-0 -mr-2 place-items-center rounded-xl hover:bg-cream cursor-pointer"
      >
        <X size={18} />
      </button>
    </div>
  );
}
