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
      <div className="rounded-xl bg-white border border-[#DCDCD3] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#56605A]">Tổng số mica</span>
          <span className="text-xs font-medium text-[#6C7670] tabular-nums">
            Thẻ 01 – 20
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <SlidingNumber
            value={total}
            className="text-[32px] font-bold tracking-[-0.03em] text-[#1E2521] leading-none"
          />
          <span className="text-xs text-[#66706A]">Toàn bộ quán</span>
        </div>
      </div>

      {/* Card 2: Active Micas — clear blue focal point + occupancy bar + warning badge */}
      <div className="rounded-xl bg-white border border-[#B8CFE2] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#1E2521]">Đang sử dụng</span>
          {warningCount > 0 ? (
            <span className="inline-flex items-center rounded-md bg-[#FCEFD4] border border-[#EBC680] px-2 py-0.5 text-xs font-semibold text-[#8E4906] tabular-nums">
              {warningCount} sắp hết giờ
            </span>
          ) : (
            <span className="text-xs font-semibold text-[#1B5889] tabular-nums">
              {occupancyPct}% công suất
            </span>
          )}
        </div>
        <div className="mt-3 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <SlidingNumber
              value={active}
              className="text-[32px] font-bold tracking-[-0.03em] text-[#185282] leading-none"
            />
            {warningCount > 0 && (
              <span className="text-xs text-[#56605A] tabular-nums">
                {occupancyPct}% công suất
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#E5EEF6] overflow-hidden">
            <div
              style={{ width: `${occupancyPct}%` }}
              className="h-full rounded-full bg-[#1E67A3] transition-[width] duration-300"
            />
          </div>
        </div>
      </div>

      {/* Card 3: Available Micas — crisp forest green */}
      <div className="rounded-xl bg-white border border-[#BBD2C3] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[#1E2521]">Còn trống</span>
          <span className="text-xs font-semibold text-[#2B5943]">Sẵn sàng</span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <SlidingNumber
            value={available}
            className="text-[32px] font-bold tracking-[-0.03em] text-[#285640] leading-none"
          />
          <span className="text-xs text-[#56605A]">Có thể mở phiên ngay</span>
        </div>
      </div>
    </section>
  );
}
