'use client';

import React from 'react';
import { DashboardMica } from '@/types/database';
import {
  formatDuration,
  formatRemainingLabel,
  formatTimeHCM,
  WARNING_THRESHOLD_MS,
} from '@/lib/time';
import { SERVICE_PACKAGES } from '@/lib/mock/store';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { cn } from '@/lib/utils';

interface MicaCardProps {
  mica: DashboardMica;
  nowMs: number;
  onStart: (mica: DashboardMica) => void;
  onExtend: (mica: DashboardMica) => void;
  onCheckout: (mica: DashboardMica) => void;
  onCancel: (mica: DashboardMica) => void;
  onOpenDetail: (sessionId: string) => void;
}

export function MicaCard({
  mica,
  nowMs,
  onStart,
  onExtend,
  onCheckout,
  onCancel,
  onOpenDetail,
}: MicaCardProps) {
  const session = mica.active_session;

  // --- AVAILABLE CARD: clean, calm, zero decorative clutter ---
  if (!session) {
    return (
      <div className="rounded-2xl bg-white border border-[#E6E9E6] p-4 sm:p-5 hover:border-[#C5D5CA] transition-colors flex flex-col justify-between min-h-[172px]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-[#252B28] tabular-nums">
            Mica {mica.mica_code}
          </h3>
          <StatusBadge kind="available" />
        </div>

        <button
          type="button"
          onClick={() => onStart(mica)}
          className="mt-6 w-full h-10 rounded-xl bg-[#F2F6F3] hover:bg-[#315C48] text-[#274A39] hover:text-white text-sm font-medium transition-colors cursor-pointer"
        >
          Bắt đầu phiên
        </button>
      </div>
    );
  }

  // --- ACTIVE / WARNING CARD: 3 clear blocks (Header -> Timer -> Actions) ---
  const startedMs = Date.parse(session.started_at);
  const expiresMs = Date.parse(session.expires_at);
  const elapsedMs = Math.max(0, nowMs - startedMs);
  const remainingMs = Math.max(0, expiresMs - nowMs);
  const isWarning = remainingMs > 0 && remainingMs <= WARNING_THRESHOLD_MS;
  const isExpired = remainingMs <= 0;
  const pkg = SERVICE_PACKAGES[session.current_package_code];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetail(session.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail(session.id);
        }
      }}
      className={cn(
        'rounded-2xl border p-4 sm:p-5 transition-colors flex flex-col justify-between min-h-[172px] text-left cursor-pointer',
        isExpired
          ? 'bg-[#FFF9F9] border-[#F0BCBC] hover:border-[#E29898]'
          : isWarning
            ? 'bg-[#FFFBF2] border-[#F0CA86] hover:border-[#E3B25C]'
            : 'bg-white border-[#E6E9E6] hover:border-[#B8CBE0]'
      )}
    >
      {/* Block 1: Mica code + Status */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold text-[#252B28] tabular-nums">
          Mica {mica.mica_code}
        </h3>
        {isExpired ? (
          <StatusBadge kind="expired" />
        ) : isWarning ? (
          <StatusBadge kind="warning" />
        ) : (
          <StatusBadge kind="active" />
        )}
      </div>

      {/* Block 2: Prominent Timer + Single quiet meta line */}
      <div className="my-3.5">
        <div
          className={cn(
            'text-[26px] font-semibold tracking-tight tabular-nums leading-none',
            isExpired
              ? 'text-[#B42828]'
              : isWarning
                ? 'text-[#A85507]'
                : 'text-[#252B28]'
          )}
        >
          {formatDuration(elapsedMs)}
        </div>
        <p
          className={cn(
            'mt-1.5 text-xs tabular-nums',
            isWarning || isExpired
              ? 'font-medium text-[#A85507]'
              : 'text-[#626B66]'
          )}
        >
          {isWarning || isExpired
            ? `${formatRemainingLabel(remainingMs)} · Hết hạn ${formatTimeHCM(session.expires_at)}`
            : `Hết hạn ${formatTimeHCM(session.expires_at)} · ${pkg.name}${
                session.extension_count > 0 ? ` (+${session.extension_count})` : ''
              }`}
        </p>
      </div>

      {/* Block 3: Single clean action row */}
      <div
        className="pt-3 border-t border-[#F0F1EE] flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onExtend(mica)}
          className="flex-1 h-9 rounded-lg bg-[#315C48] hover:bg-[#274A39] text-white text-xs font-medium transition-colors cursor-pointer"
        >
          Gia hạn
        </button>
        <button
          type="button"
          onClick={() => onCheckout(mica)}
          className="flex-1 h-9 rounded-lg bg-[#F4F5F3] hover:bg-[#E7EAE6] text-[#252B28] text-xs font-medium transition-colors cursor-pointer"
        >
          Checkout
        </button>
        <button
          type="button"
          onClick={() => onCancel(mica)}
          className="h-9 px-2.5 rounded-lg text-[#B83232] hover:bg-[#FDF2F2] text-xs font-medium transition-colors cursor-pointer shrink-0"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}
