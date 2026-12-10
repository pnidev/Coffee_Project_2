'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
}

function getPageNumbers(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) pages.push('ellipsis');

  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (current < totalPages - 2) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  if (totalItems === 0) return null;

  const pageNumbers = getPageNumbers(safePage, totalPages);

  return (
    <div className="px-4 sm:px-5 py-3 border-t border-[#ECEEE9] bg-[#F7F7F4] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
      {/* Left: Range count + page size selector */}
      <div className="flex items-center justify-between sm:justify-start gap-3 text-xs text-[#5A645E]">
        <span className="tabular-nums">
          Hiển thị{' '}
          <strong className="font-semibold text-[#1E2521]">
            {startIdx}–{endIdx}
          </strong>{' '}
          / <strong className="font-semibold text-[#1E2521]">{totalItems}</strong>
        </span>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 shrink-0">
            <span>Mỗi trang</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Số mục mỗi trang"
              className="h-8 min-w-[58px] rounded-lg border border-[#D7DBD4] bg-white px-2.5 text-xs font-medium text-[#1E2521] focus-visible:border-[#315C48] focus-visible:ring-2 focus-visible:ring-[#315C48]/20 focus-visible:outline-none cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Right: Page buttons — compact prev/count/next on mobile, full numbers on desktop */}
      {totalPages > 1 && (
        <nav
          aria-label="Phân trang"
          className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-1"
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Trang trước"
            className="h-8 px-2.5 rounded-lg border border-[#D7DBD4] bg-white text-xs font-medium text-[#1E2521] hover:bg-[#F5F4EF] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Trước</span>
          </button>

          {/* Compact page indicator on mobile */}
          <span className="sm:hidden text-xs font-semibold text-[#1E2521] tabular-nums px-2">
            Trang {safePage} / {totalPages}
          </span>

          {/* Numbered buttons on sm+ */}
          <div className="hidden sm:flex items-center gap-1">
            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span
                  key={`el-${idx}`}
                  className="h-8 w-7 inline-flex items-center justify-center text-xs text-[#6C7670]"
                  aria-hidden="true"
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange(item)}
                  aria-current={item === safePage ? 'page' : undefined}
                  className={cn(
                    'h-8 min-w-8 px-2 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                    item === safePage
                      ? 'bg-[#315C48] text-white'
                      : 'bg-white border border-[#D7DBD4] text-[#454E49] hover:bg-[#F5F4EF]'
                  )}
                >
                  {item}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Trang sau"
            className="h-8 px-2.5 rounded-lg border border-[#D7DBD4] bg-white text-xs font-medium text-[#1E2521] hover:bg-[#F5F4EF] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Sau</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
