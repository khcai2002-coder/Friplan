import React from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { useT } from '../i18n';

export function NotebookPageHeader({ title, closeLabel, onBack, onClose }: {
  title: string; closeLabel: string; onBack: () => void; onClose: () => void;
}) {
  const { t } = useT();
  const button = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-espresso/5';
  return (
    <header className="flex min-h-16 shrink-0 items-center border-b border-black/15 px-5 pt-[env(safe-area-inset-top)]">
      <button type="button" aria-label={t('planner.backToSchedule')} className={button} onClick={onBack}>
        <ChevronLeft size={26} />
      </button>
      <h2 className="min-w-0 flex-1 text-center text-lg font-bold sm:text-xl">{title}</h2>
      <button type="button" aria-label={closeLabel} className={button} onClick={onClose}><X /></button>
    </header>
  );
}

export function DoodleCompass({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="14"
        cy="14"
        r="11.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="3 2"
      />
      <circle cx="14" cy="14" r="8.5" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
      <path
        d="M17.8 10.2L15.4 15.4L10.2 17.8L12.6 12.6L17.8 10.2Z"
        fill="#C85A32"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="1.2" fill="#FFFDF8" />
    </svg>
  );
}

export function DoodleSuitcase({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10.5 8V6.2C10.5 5.26 11.26 4.5 12.2 4.5H15.8C16.74 4.5 17.5 5.26 17.5 6.2V8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="8"
        width="19"
        height="14.5"
        rx="3"
        fill="#FFFDF8"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M9.5 8V22.5M18.5 8V22.5" stroke="#D98A3C" strokeWidth="1.5" strokeDasharray="2.5 2" />
      <rect x="11.8" y="13.2" width="4.4" height="3.2" rx="0.8" fill="#C85A32" opacity="0.85" />
    </svg>
  );
}

export function DoodleNotebook({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="6"
        y="4.5"
        width="16.5"
        height="19"
        rx="2.5"
        fill="#FFFDF8"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4.2 8.5H7.8M4.2 14H7.8M4.2 19.5H7.8"
        stroke="#C85A32"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M10.5 10.5H18.5M10.5 14.5H17M10.5 18.5H15.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>
  );
}

export function WashiTape({
  position = 'top-left',
}: {
  position?: 'top-left' | 'top-right' | 'top-center';
}) {
  const posClasses =
    position === 'top-left'
      ? '-top-2.5 -left-3 -rotate-12 w-16 h-5'
      : position === 'top-right'
        ? '-top-2.5 -right-3 rotate-12 w-16 h-5'
        : '-top-2.5 left-1/2 -translate-x-1/2 -rotate-1 w-20 h-5';

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 rounded-[2px] washi-tape ${posClasses}`}
    />
  );
}

type StickerVariant = 'primary' | 'secondary' | 'amber' | 'neutral' | 'danger';

interface StickerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StickerVariant;
  size?: 'sm' | 'md' | 'lg';
}

export function StickerButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: StickerButtonProps) {
  const variantClasses: Record<StickerVariant, string> = {
    primary: 'bg-[#C85A32] text-[#FFFDF8] hover:bg-[#B44D28]',
    secondary: 'bg-[#FFFDF8] text-[#3B2E2A] hover:bg-[#F5EDE0]',
    amber: 'bg-[#D98A3C] text-[#FFFDF8] hover:bg-[#C67A2F]',
    neutral: 'bg-[#F5EDE0] text-[#3B2E2A] hover:bg-[#EDE1CE]',
    danger: 'bg-[#8F3524] text-[#FFFDF8] hover:bg-[#7A2B1D]',
  };

  const sizeClasses: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl gap-1.5',
    md: 'min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-2xl gap-2',
    lg: 'min-h-[48px] px-5 py-3 text-sm font-semibold rounded-2xl gap-2',
  };

  return (
    <button
      type={props.type ?? 'button'}
      className={`sticker-btn inline-flex items-center justify-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function EditorialImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFE3CE] via-[#E8D5B7] to-[#DFC49F] text-[#3B2E2A] p-4 ${className}`}
      >
        <DoodleCompass className="w-8 h-8 text-[#C85A32] mb-2" />
        <span className="font-serif text-sm font-semibold text-center">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
