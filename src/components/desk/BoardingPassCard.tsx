import React, { useMemo } from 'react';
import type { Trip } from '../../types/trip';
import {
  formatBoardingPassDate,
  generateBarcodeBars,
  getTicketCountryMeta,
} from '../../utils/tripTicketMeta';

interface BoardingPassCardProps {
  trip: Trip;
  onExpand: () => void;
}

function HandDrawnAirplaneTrail() {
  return (
    <svg
      viewBox="0 0 110 26"
      aria-hidden="true"
      className="w-24 h-6 shrink-0"
      fill="none"
    >
      <path
        d="M6 19 C 24 22, 42 15, 48 11 C 54 7, 46 4, 44 9 C 42 14, 58 18, 80 12"
        stroke="#6B5647"
        strokeWidth="1.2"
        strokeDasharray="3 2.5"
        strokeLinecap="round"
      />
      <path
        d="M84 11 L101 5 L92 15 L95 20 L89 16 L84 11 Z"
        fill="#FAF5E8"
        stroke="#49382C"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Top-Left Boarding Pass (~23% map width):
 * Tilted kraft/cream backing card for scrapbook authenticity + 0° foreground text card for razor-sharp fonts.
 */
export function BoardingPassCard({ trip, onExpand }: BoardingPassCardProps) {
  const meta = getTicketCountryMeta(trip.destination);
  const startParts = formatBoardingPassDate(trip.startDate);
  const endParts = formatBoardingPassDate(trip.endDate);
  const bars = useMemo(
    () => generateBarcodeBars(`${trip.id}-${trip.inviteCode}`, 104),
    [trip.id, trip.inviteCode]
  );

  const depCompact = startParts.monthDay.replace('/', '.');
  const arrCompact = endParts.monthDay.replace('/', '.');

  return (
    <div className="group">
      <div className="relative">
      {/* Tilted Decorative Paper Backing Layer (keeps foreground text 0° crisp) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -rotate-[3.2deg] translate-y-0.5 rounded-xl bg-[#E7D8BE] border border-[#49382C]/20 shadow-[0_10px_22px_rgba(73,56,44,0.18)] pointer-events-none transition-transform duration-200 group-hover:-rotate-[1.6deg]"
      />

      <button
        type="button"
        data-testid="desk-object-boarding"
        onClick={onExpand}
        aria-label="展开登机牌并查看或编辑旅行基本资料"
        className="relative w-full text-left rounded-xl bg-[#FAF5E8] border border-[#49382C]/24 shadow-[0_10px_24px_rgba(73,56,44,0.18)] group-hover:shadow-[0_16px_30px_rgba(73,56,44,0.25)] group-hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 overflow-hidden flex items-stretch cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85E47]"
      >
        {/* Left Main Ticket Surface */}
        <div className="flex-1 min-w-0 px-3.5 py-2.5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {/* Hand-drawn little plane icon */}
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="w-5 h-5 text-[#49382C] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
              </svg>
              <div className="leading-tight min-w-0">
                <p className="font-serif text-[14px] font-bold text-[#3D2F26] tracking-tight truncate">
                  Boarding Pass
                </p>
                <p className="text-[11px] font-medium text-[#705C4E]">
                  登机牌 · {meta.country}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-2 space-y-1 text-[11.5px] leading-snug text-[#3D2F26]">
            <p className="font-mono font-bold tracking-tight truncate">
              <span className="text-[#7B6756] font-semibold">DEST: </span>
              {meta.cityEn} ({meta.airportCode})
            </p>
            <p className="font-mono text-[11px] font-semibold tabular-nums text-[#49382C] truncate">
              <span className="text-[#7B6756]">DEP: </span>
              {depCompact}
              <span className="mx-1.5 text-[#C5B194]">|</span>
              <span className="text-[#7B6756]">ARR: </span>
              {arrCompact}
            </p>
            <div className="flex items-center justify-between gap-1 pt-0.5">
              <span className="font-mono text-[11px] font-bold tabular-nums text-[#3D2F26] whitespace-nowrap">
                {trip.daysCount} DAYS · {trip.members.length} PAX
              </span>
              <HandDrawnAirplaneTrail />
            </div>
          </div>
        </div>

        {/* Right Perforated Barcode Tear-Off Stub with Semicircular Notches */}
        <div className="w-[54px] shrink-0 bg-[#F3E9D4] border-l-[1.5px] border-dashed border-[#49382C]/28 px-1.5 py-2.5 flex flex-col items-center justify-center relative">
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full bg-[#ECE0C9] border border-[#49382C]/22 absolute -top-2 -left-[7.5px]"
          />
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full bg-[#ECE0C9] border border-[#49382C]/22 absolute -bottom-2 -left-[7.5px]"
          />

          <svg
            viewBox="0 0 24 104"
            aria-hidden="true"
            className="w-6 h-[92px] text-[#3D2F26]"
          >
            {bars.map((bar, idx) => (
              <rect
                key={idx}
                x="0"
                y={bar.x}
                width="24"
                height={bar.width}
                fill="currentColor"
              />
            ))}
          </svg>
        </div>
      </button>
      </div>

      {/* Subtle Grounded Caption below Card matching reference */}
      <p className="mt-2 pl-1 text-[11px] font-semibold text-[#49382C] drop-shadow-[0_1px_2px_rgba(250,245,232,0.95)] pointer-events-none">
        点击展开航班与行程概览
      </p>
    </div>
  );
}
