import { Check } from 'lucide-react';

export function ConfirmChip({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onConfirm} aria-label="待确认，点击确认景点"
      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-dashed border-terracotta-dark bg-[#FAECE7] px-3 text-xs font-bold text-terracotta-dark cursor-pointer hover:bg-[#F5D9CE] disabled:cursor-not-allowed disabled:opacity-60">
      <Check size={16} /> 待确认
    </button>
  );
}

interface StampButtonProps {
  completed: boolean;
  disabled: boolean;
  onToggle: () => void;
}

export function StampButton({ completed, disabled, onToggle }: StampButtonProps) {
  return (
    <button
      type="button"
      aria-label={completed ? '取消打卡' : '盖章打卡'}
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
