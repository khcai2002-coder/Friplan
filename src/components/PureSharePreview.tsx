import React from 'react';
import { ArrowLeft, Calendar, MapPin, ShieldCheck } from 'lucide-react';
import type { PublicShare } from '../utils/publicShare';
import { categoryLabel } from '../utils/categories';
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
    <p role="status">{share === undefined ? '正在读取行程…' : '无法读取分享的行程'}</p>
    <button type="button" className="min-h-11 underline" onClick={onBack}>返回 Friplan</button>
  </main>;
}

export function PureSharePreview({ data, onBack }: PureSharePreviewProps) {
  const days = Array.from({ length: data.daysCount }, (_, idx) => idx + 1);

  return (
    <div className="min-h-screen pb-16">
      {/* Compact Sticky Return Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#FAF5EB]/95 backdrop-blur-md border-b border-dashed border-[#3B2E2A]/20 px-4">
        <div className="max-w-4xl mx-auto h-full flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-[#3B2E2A] hover:bg-[#F5EDE0] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#A44421]" />
            <span>返回旅程</span>
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#355240] whitespace-nowrap">
            <ShieldCheck className="w-4 h-4" />
            <span>纯行程只读预览</span>
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* Privacy Guarantee Notice */}
        <div className="rounded-xl bg-[#EEF4F0] border border-[#5A7D66]/30 px-4 py-3 text-xs text-[#355240] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            公开只读副本：仅展示日程安排与地点顺序，不含预算、相册外链、成员邮箱、私人备忘与内部投票。
          </span>
        </div>

        {/* Trip Header */}
        <section className="notebook-card-solid rounded-3xl p-4 sm:p-5 relative">
          <WashiTape position="top-left" />
          <WashiTape position="top-right" />
          <div className="space-y-2.5 px-1">
            <p className="text-xs text-[#A44421] font-semibold inline-flex items-center gap-1.5">
              <DoodleCompass className="w-4 h-4" />
              Friplan 旅伴纪 · 纯行程分享单
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#3B2E2A] leading-tight [text-wrap:balance]">
              {data.title}
            </h1>
            <p className="text-sm text-[#6E5D57]">{data.destination}</p>
            <p className="text-xs text-[#6E5D57] inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#D98A3C]" />
              {data.startDate} ~ {data.endDate}（共 {data.daysCount} 天）
            </p>
          </div>
        </section>

        {/* Pure Schedule by Day */}
        <section aria-label="每日纯行程安排" className="space-y-5">
          {days.map((day) => {
            const dayItems = data.items.filter((it) => it.day === day);
            if (dayItems.length === 0) return null;
            return (
              <div key={day} className="notebook-card rounded-2xl p-4 sm:p-5">
                <h2 className="font-serif text-lg font-bold text-[#3B2E2A] pb-2.5 mb-3 border-b border-dashed border-[#3B2E2A]/15">
                  <span className="ink-highlight">第 {day} 天行程</span>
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
                          <p className="text-xs text-[#6E5D57] mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#D98A3C] shrink-0" />
                            <span>{item.location}</span>
                            <span aria-hidden="true">·</span>
                            <span>{categoryLabel(item.category)}</span>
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
            <span>退出只读预览，返回编辑手账</span>
          </StickerButton>
        </div>
      </main>
    </div>
  );
}
