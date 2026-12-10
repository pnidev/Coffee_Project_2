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
      {/* Card 1: Quiet baseline reference — fixed 20 cards never steals spotlight from live states */}
      <div className="rounded-xl bg-[#FAF9F5] border border-[#E4E6E1] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#5A645E]">Tổng số mica</span>
          <span className="text-xs font-medium text-[#6C7670] tabular-nums">
            Thẻ 01 – 20
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <SlidingNumber
            value={total}
            className="text-[32px] font-bold tracking-[-0.03em] text-[#1E2521] leading-none"
          />
          <span className="text-xs text-[#6C7670]">Toàn bộ quán</span>
        </div>
      </div>

      {/* Card 2: Operational focal point — live active occupancy + warning alert */}
      <div className="rounded-xl bg-white border border-[#D5E1EC] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#1E2521]">Đang sử dụng</span>
          {warningCount > 0 ? (
            <span className="inline-flex items-center rounded-md bg-[#FEF5E2] px-2 py-0.5 text-xs font-semibold text-[#9A5008] tabular-nums">
              {warningCount} sắp hết giờ
            </span>
          ) : (
            <span className="text-xs font-medium text-[#1B5889] tabular-nums">
              {occupancyPct}% công suất
            </span>
          )}
        </div>
        <div className="mt-3 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <SlidingNumber
              value={active}
              className="text-[32px] font-bold tracking-[-0.03em] text-[#1B5889] leading-none"
            />
            {warningCount > 0 && (
              <span className="text-xs text-[#6C7670] tabular-nums">
                {occupancyPct}% công suất
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#EDF2F7] overflow-hidden">
            <div
              style={{ width: `${occupancyPct}%` }}
              className="h-full rounded-full bg-[#2672B2] transition-[width] duration-300"
            />
          </div>
        </div>
      </div>

      {/* Card 3: Ready to assign — Forest Green accent where staff looks when greeting new guests */}
      <div className="rounded-xl bg-white border border-[#CFE0D5] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#1E2521]">Còn trống</span>
          <span className="text-xs font-medium text-[#315C48]">Sẵn sàng</span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <SlidingNumber
            value={available}
            className="text-[32px] font-bold tracking-[-0.03em] text-[#315C48] leading-none"
          />
          <span className="text-xs text-[#5A645E]">Có thể mở phiên ngay</span>
        </div>
      </div>
    </section>
  );
}
