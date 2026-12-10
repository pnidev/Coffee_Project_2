'use client';

import React from 'react';
import { SlidingNumber } from '@/components/ui/SlidingNumber';

interface MicaStatsProps {
  total: number;
  active: number;
  available: number;
  warningCount: number;
}

export function MicaStats({ total, active, available, warningCount }: MicaStatsProps) {
  const occupancyPct = Math.round((active / Math.max(1, total)) * 100);

  return (
    <section
      aria-label="Thống kê nhanh 20 thẻ mica"
      className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
    >
      {/* Card 1: Total Micas */}
      <div className="rounded-xl bg-white border border-[#DCDCD3] px-5 py-4 flex flex-col justify-between min-h-[96px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#5A645E]">Tổng số mica</span>
          <span className="text-xs font-medium text-[#7A837E] tabular-nums">
            Thẻ 01 – 20
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <SlidingNumber
            value={total}
            className="text-[30px] font-bold tracking-[-0.03em] text-[#1E2521] leading-none"
          />
        </div>
      </div>

      {/* Card 2: Active Micas — harmonized forest green + amber warning badge */}
      <div className="rounded-xl bg-white border border-[#DCDCD3] px-5 py-4 flex flex-col justify-between min-h-[96px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#1E2521]">Đang sử dụng</span>
          {warningCount > 0 ? (
            <span className="inline-flex items-center rounded-md bg-[#FEF4DF] border border-[#EAC682] px-2 py-0.5 text-xs font-semibold text-[#8E4906] tabular-nums">
              {warningCount} sắp hết giờ
            </span>
          ) : (
            <span className="text-xs font-medium text-[#315C48] tabular-nums">
              {occupancyPct}% công suất
            </span>
          )}
        </div>
        <div className="mt-3 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <SlidingNumber
              value={active}
              className="text-[30px] font-bold tracking-[-0.03em] text-[#274A39] leading-none"
            />
            {warningCount > 0 && (
              <span className="text-xs text-[#66706A] tabular-nums">
                {occupancyPct}% công suất
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#E8ECE9] overflow-hidden">
            <div
              style={{ width: `${occupancyPct}%` }}
              className="h-full rounded-full bg-[#315C48] transition-[width] duration-300 ease-out"
            />
          </div>
        </div>
      </div>

      {/* Card 3: Available Micas — calm neutral */}
      <div className="rounded-xl bg-white border border-[#DCDCD3] px-5 py-4 flex flex-col justify-between min-h-[96px]">
        <span className="text-[13px] font-medium text-[#5A645E]">Còn trống</span>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <SlidingNumber
            value={available}
            className="text-[30px] font-bold tracking-[-0.03em] text-[#1E2521] leading-none"
          />
          <span className="text-xs text-[#7A837E] tabular-nums">
            {100 - occupancyPct}% trống
          </span>
        </div>
      </div>
    </section>
  );
}
