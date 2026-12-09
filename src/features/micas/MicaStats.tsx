'use client';

import React from 'react';

interface MicaStatsProps {
  total: number;
  active: number;
  available: number;
  warningCount: number;
}

export function MicaStats({ total, active, available, warningCount }: MicaStatsProps) {
  return (
    <section
      aria-label="Thống kê nhanh 20 mica"
      className="rounded-2xl bg-white border border-[#E6E9E6] overflow-hidden grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEEEB]"
    >
      {/* Primary brand stat cell — inspired by ref_uxui_2.jpg */}
      <div className="bg-[#315C48] text-white px-6 py-4 sm:py-5 flex items-center justify-between">
        <span className="text-sm font-medium text-white/90">Tổng số mica</span>
        <span className="text-3xl font-bold tracking-tight tabular-nums">{total}</span>
      </div>

      {/* Active micas */}
      <div className="px-6 py-4 sm:py-5 flex items-center justify-between gap-3">
        <div>
          <span className="text-sm font-medium text-[#5A635E]">Đang sử dụng</span>
          {warningCount > 0 && (
            <p className="mt-0.5 text-xs font-medium text-[#B25E09]">
              {warningCount} thẻ sắp hết giờ
            </p>
          )}
        </div>
        <span className="text-3xl font-bold tracking-tight text-[#1E5C91] tabular-nums">
          {active}
        </span>
      </div>

      {/* Available micas */}
      <div className="px-6 py-4 sm:py-5 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-[#5A635E]">Còn trống</span>
        <span className="text-3xl font-bold tracking-tight text-[#256442] tabular-nums">
          {available}
        </span>
      </div>
    </section>
  );
}
