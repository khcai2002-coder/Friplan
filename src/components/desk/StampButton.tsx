import { Check } from 'lucide-react';
import { useT } from '../../i18n';

export function ConfirmChip({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  const { t } = useT();
  return (
    <button type="button" disabled={disabled} onClick={onConfirm} aria-label={t('stop.confirmStopAria')}
      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-dashed border-terracotta-dark bg-[#FAECE7] px-3 text-xs font-bold text-terracotta-dark cursor-pointer hover:bg-[#F5D9CE] disabled:cursor-not-allowed disabled:opacity-60">
      <Check size={16} /> {t('stop.pendingConfirm')}
    </button>
  );
}

interface StampButtonProps {
  completed: boolean;
  disabled: boolean;
  onToggle: () => void;
}

export function StampButton({ completed, disabled, onToggle }: StampButtonProps) {
  const { t } = useT();
  return (
    <button
      type="button"
      aria-label={t(completed ? 'stop.uncheckStamp' : 'stop.checkStamp')}
      aria-pressed={completed}
      disabled={disabled}
      onClick={onToggle}
      className="grid size-11 shrink-0 place-items-center rounded-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
    >
      <span
        aria-hidden="true"
        className={`grid size-9 place-items-center rounded-full border-2 transition-transform ${
          completed
            ? '-rotate-12 border-[#386340] bg-[#edf3e7] text-[#386340] outline outline-1 outline-offset-2'
            : 'border-dashed border-[#806e5b] text-[#806e5b]'
        }`}
      >
        <Check size={completed ? 26 : 18} strokeWidth={completed ? 4 : 1.5} />
      </span>
    </button>
  );
}
