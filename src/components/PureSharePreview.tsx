import React from 'react';
import { ArrowLeft, Calendar, MapPin, ShieldCheck } from 'lucide-react';
import type { PublicShare } from '../utils/publicShare';
import { categoryLabel } from '../utils/categories';
import { destinationLabel } from '../utils/destinationLabel';
import { useT } from '../i18n';
import {
  DoodleCompass,
  StickerButton,
  WashiTape,
} from './NotebookDecor';

interface PureSharePreviewProps {
  data: PublicShare;
  onBack: () => void;
}

export function SharedItinerary({ tripId, onBack }: { tripId: string; onBack: () => void }) {
  const { t } = useT();
  const [share, setShare] = React.useState<PublicShare | null>();
  React.useEffect(() => {
    let current = true;
    import('../firebase/trips').then(({ getPublicShare }) => getPublicShare(tripId))
      .then(data => { if (current) setShare(data); })
      .catch(() => { if (current) setShare(null); });
    return () => { current = false; };
  }, [tripId]);
  if (share) return <PureSharePreview data={share} onBack={onBack} />;
  return <main className="p-8 text-center">
    <p role="status">{share === undefined ? t('ticket.loadingTrip') : t('share.loadFailed')}</p>
    <button type="button" className="min-h-11 underline" onClick={onBack}>{t('share.backToApp')}</button>
  </main>;
}

export function PureSharePreview({ data, onBack }: PureSharePreviewProps) {
  const { t } = useT();
  const days = Array.from({ length: data.daysCount }, (_, idx) => idx + 1);

  return (
    <div className="min-h-[calc(100vh-var(--test-banner-h,0px))] pb-16">
      {/* Compact Sticky Return Bar */}
      <header className="sticky top-[var(--test-banner-h,0px)] z-30 min-h-14 bg-[#FAF5EB]/95 backdrop-blur-md border-b border-dashed border-[#3B2E2A]/20 px-4">
        <div className="max-w-4xl mx-auto min-h-14 py-1 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] shrink-0 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-[#3B2E2A] hover:bg-[#F5EDE0] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0 text-[#A44421]" />
            <span>{t('share.backToTrip')}</span>
          </button>

          <span className="inline-flex min-w-0 items-center gap-1.5 text-right text-xs font-semibold leading-tight text-[#355240] [overflow-wrap:anywhere]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t('header.readOnlyPreview')}</span>
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* Privacy Guarantee Notice */}
        <div className="rounded-xl bg-[#EEF4F0] border border-[#5A7D66]/30 px-4 py-3 text-xs text-[#355240] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {t('share.privacyNotice')}
          </span>
        </div>

        {/* Trip Header */}
        <section className="notebook-card-solid rounded-3xl p-4 sm:p-5 relative">
          <WashiTape position="top-left" />
          <WashiTape position="top-right" />
          <div className="space-y-2.5 px-1">
            <p className="text-xs text-[#A44421] font-semibold inline-flex items-center gap-1.5">
              <DoodleCompass className="w-4 h-4" />
              {t('share.sheetSubtitle')}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#3B2E2A] leading-tight [text-wrap:balance]">
              {data.title}
            </h1>
            <p className="text-sm text-[#6E5D57]">{destinationLabel(data.destination)}</p>
            <p className="text-xs text-[#6E5D57] inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#D98A3C]" />
              {t('share.dateRange', { start: data.startDate, end: data.endDate, days: data.daysCount })}
            </p>
          </div>
        </section>

        {/* Pure Schedule by Day */}
        <section aria-label={t('share.dailyScheduleAria')} className="space-y-5">
          {days.map((day) => {
            const dayItems = data.items.filter((it) => it.day === day);
            if (dayItems.length === 0) return null;
            return (
              <div key={day} className="notebook-card rounded-2xl p-4 sm:p-5">
                <h2 className="font-serif text-lg font-bold text-[#3B2E2A] pb-2.5 mb-3 border-b border-dashed border-[#3B2E2A]/15">
                  <span className="ink-highlight">{t('share.dayHeading', { day })}</span>
                </h2>
                <ol className="space-y-3.5">
                  {dayItems.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-3 pb-3 border-b border-[#3B2E2A]/8 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#A44421] bg-[#FAF5EB] border border-[#C85A32]/30 rounded-lg px-2 py-1 shrink-0 tabular-nums">
                          {item.time}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold text-[#3B2E2A]">
                            {idx + 1}. {item.title}
                          </h3>
                          <p className="text-xs text-[#6E5D57] mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 [overflow-wrap:anywhere]">
                            <MapPin className="w-3.5 h-3.5 text-[#D98A3C] shrink-0" />
                            <span className="min-w-0">{item.location}</span>
                            <span aria-hidden="true">·</span>
                            <span className="min-w-0">{categoryLabel(item.category)}</span>
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </section>

        <div className="text-center pt-2">
          <StickerButton variant="secondary" size="md" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 text-[#A44421]" />
            <span>{t('share.exitPreview')}</span>
          </StickerButton>
        </div>
      </main>
    </div>
  );
}
