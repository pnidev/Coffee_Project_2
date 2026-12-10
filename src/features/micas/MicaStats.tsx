'use client';

import React from 'react';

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
      {/* Card 1: Brand Forest Green — calm, solid, no decorative bottom stripe */}
      <div className="rounded-xl bg-[#315C48] text-white px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-white/85">Tổng số mica</span>
          <span className="text-xs font-medium text-[#EBD6A7] tabular-nums">
            01 – 20
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-[32px] font-bold tracking-[-0.03em] tabular-nums leading-none">
            {total}
          </span>
          <span className="text-xs text-white/75">Toàn bộ quán</span>
        </div>
      </div>

      {/* Card 2: Active Micas */}
      <div className="rounded-xl bg-white border border-[#E4E6E1] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#5A645E]">Đang sử dụng</span>
          {warningCount > 0 && (
            <span className="inline-flex items-center rounded-md bg-[#FEF5E2] px-2 py-0.5 text-xs font-semibold text-[#9A5008] tabular-nums">
              {warningCount} sắp hết giờ
            </span>
          )}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-[32px] font-bold tracking-[-0.03em] text-[#1B5889] tabular-nums leading-none">
            {active}
          </span>
          <span className="text-xs text-[#6C7670] tabular-nums">
            {occupancyPct}% công suất
          </span>
        </div>
      </div>

      {/* Card 3: Available Micas — clean, no lonely decorative dot */}
      <div className="rounded-xl bg-white border border-[#E4E6E1] px-5 py-4 flex flex-col justify-between min-h-[100px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#5A645E]">Còn trống</span>
          <span className="text-xs font-medium text-[#245C40]">Sẵn sàng</span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-[32px] font-bold tracking-[-0.03em] text-[#245C40] tabular-nums leading-none">
            {available}
          </span>
          <span className="text-xs text-[#6C7670]">Có thể mở phiên ngay</span>
        </div>
      </div>
    </section>
  );
}
