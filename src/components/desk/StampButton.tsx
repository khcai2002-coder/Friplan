import { Check } from 'lucide-react';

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
