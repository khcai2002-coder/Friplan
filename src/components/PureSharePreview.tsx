import React from 'react';
import { ArrowLeft, Calendar, Coins, MapPin, ShieldCheck } from 'lucide-react';
import type { PureShareTrip } from '../types/trip';
import { formatCurrencyAmount } from '../utils/tripRules';
import {
  DoodleCompass,
  EditorialImage,
  StickerButton,
  WashiTape,
} from './NotebookDecor';

interface PureSharePreviewProps {
  data: PureShareTrip;
  onBack: () => void;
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
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-[#3B2E2A] hover:bg-[#F5EDE0] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#C85A32]" />
            <span>返回分享与锁定</span>
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A7D66] whitespace-nowrap">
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
            公开只读副本：仅展示日程安排、地点顺序与公开预算估算，已严格剔除相册外链、成员邮箱、私人备忘与内部投票。
          </span>
        </div>

        {/* Cover & Header */}
        <section className="notebook-card-solid rounded-3xl p-4 sm:p-5 relative">
          <WashiTape position="top-left" />
          <WashiTape position="top-right" />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-6 rounded-2xl overflow-hidden aspect-[16/10] bg-[#EFE3CE]">
              <EditorialImage
                src={data.coverImage}
                alt={data.title}
                className="w-full h-full"
              />
            </div>
            <div className="md:col-span-6 space-y-2.5 px-1">
              <p className="text-xs text-[#C85A32] font-semibold inline-flex items-center gap-1.5">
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
          </div>
        </section>

        {/* Public Budget Estimate */}
        <section
          aria-label="公开估算预算"
          className="notebook-card rounded-2xl p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#C85A32]" />
              <h2 className="font-serif text-lg font-bold text-[#3B2E2A]">
                公开预算估算
              </h2>
            </div>
            <span className="text-xs text-[#6E5D57]">仅供估算，不作分账</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {data.budgetSummary.map((group) => (
              <div
                key={group.currency}
                className="rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/12 px-4 py-3"
              >
                <p className="text-xs text-[#6E5D57]">
                  {group.currency}（{group.itemCount}项）
                </p>
                <p className="font-mono text-xl font-bold text-[#C85A32] mt-1 tabular-nums">
                  {formatCurrencyAmount(group.currency, group.total)}
                </p>
              </div>
            ))}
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
                      key={item.id}
                      className="flex items-start justify-between gap-3 pb-3 border-b border-[#3B2E2A]/8 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#C85A32] bg-[#FAF5EB] border border-[#C85A32]/30 rounded-lg px-2 py-1 shrink-0 tabular-nums">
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
                            <span>{item.category}</span>
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#3B2E2A] whitespace-nowrap shrink-0 tabular-nums">
                        {formatCurrencyAmount(item.currency, item.costAmount)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </section>

        <div className="text-center pt-2">
          <StickerButton variant="secondary" size="md" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 text-[#C85A32]" />
            <span>退出只读预览，返回编辑手账</span>
          </StickerButton>
        </div>
      </main>
    </div>
  );
}
