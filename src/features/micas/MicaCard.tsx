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
import { MicaTagIcon, MicaTagState } from '@/components/ui/MicaTagIcon';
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

  // --- AVAILABLE CARD: quiet warm paper surface, highlights cleanly on hover ---
  if (!session) {
    return (
      <div className="group rounded-xl bg-[#FAF9F5] hover:bg-white border border-[#E4E6E1] hover:border-[#BFD0C5] p-4 transition-colors flex flex-col justify-between min-h-[196px]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <MicaTagIcon code={mica.mica_code} state="available" size="md" />
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-[#1E2521] tabular-nums leading-tight">
                Mica {mica.mica_code}
              </h3>
              <p className="mt-1 text-xs text-[#6C7670]">Sẵn sàng giao khách</p>
            </div>
          </div>
          <StatusBadge kind="available" />
        </div>

        <button
          type="button"
          onClick={() => onStart(mica)}
          className="mt-5 w-full h-9 rounded-lg bg-[#E9F0EA] group-hover:bg-[#315C48] hover:bg-[#274A39] text-[#274A39] group-hover:text-white text-[13px] font-semibold transition-colors cursor-pointer"
        >
          Bắt đầu phiên
        </button>
      </div>
    );
  }

  // --- ACTIVE / WARNING / EXPIRED CARD ---
  const startedMs = Date.parse(session.started_at);
  const expiresMs = Date.parse(session.expires_at);
  const totalDurationMs = Math.max(1, expiresMs - startedMs);
  const elapsedMs = Math.max(0, nowMs - startedMs);
  const remainingMs = Math.max(0, expiresMs - nowMs);
  const progressPct = Math.min(100, Math.max(0, (elapsedMs / totalDurationMs) * 100));

  const isWarning = remainingMs > 0 && remainingMs <= WARNING_THRESHOLD_MS;
  const isExpired = remainingMs <= 0;
  const tagState: MicaTagState = isExpired
    ? 'expired'
    : isWarning
      ? 'warning'
      : 'active';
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
        'rounded-xl border p-4 transition-colors flex flex-col justify-between min-h-[196px] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315C48]',
        isExpired
          ? 'bg-[#FFF8F8] border-[#E6B2B2] hover:border-[#D48D8D]'
          : isWarning
            ? 'bg-[#FFFAF0] border-[#E5BF78] hover:border-[#D4A44C]'
            : 'bg-white border-[#D5E1EC] hover:border-[#9ABCE0]'
      )}
    >
      {/* Top Row: Physical Mica standee + Title/Package + State */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <MicaTagIcon code={mica.mica_code} state={tagState} size="md" />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#1E2521] tabular-nums leading-tight">
              Mica {mica.mica_code}
            </h3>
            <p className="mt-1 text-xs text-[#5A645E] truncate">
              {pkg.name}
              {session.extension_count > 0 && (
                <span className="ml-1 font-semibold text-[#1B5889]">
                  +{session.extension_count} gia hạn
                </span>
              )}
            </p>
          </div>
        </div>
        <StatusBadge kind={tagState} />
      </div>

      {/* Center: Crisp Mono Live Elapsed Timer + Progress Bar + Expiry */}
      <div className="my-3.5">
        <div
          className={cn(
            'font-mono text-[24px] font-semibold tracking-[-0.02em] tabular-nums leading-none',
            isExpired
              ? 'text-[#B02A2A]'
              : isWarning
                ? 'text-[#9A5008]'
                : 'text-[#1E2521]'
          )}
        >
          {formatDuration(elapsedMs)}
        </div>

        <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#ECECE6] overflow-hidden">
          <div
            style={{ width: `${progressPct}%` }}
            className={cn(
              'h-full rounded-full transition-[width] duration-500',
              isExpired
                ? 'bg-[#C93636]'
                : isWarning
                  ? 'bg-[#D99A42]'
                  : 'bg-[#2672B2]'
            )}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-[#5A645E]">
            Hết hạn{' '}
            <strong className="font-semibold text-[#1E2521]">
              {formatTimeHCM(session.expires_at)}
            </strong>
          </span>
          {(isWarning || isExpired) && (
            <span
              className={cn(
                'font-semibold',
                isExpired ? 'text-[#B02A2A]' : 'text-[#9A5008]'
              )}
            >
              {formatRemainingLabel(remainingMs)}
            </span>
          )}
        </div>
      </div>

      {/* Bottom: Balanced Action Row — subtle divider protects Hủy from accidental taps */}
      <div
        className="pt-3 border-t border-[#EFEFE9] flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onExtend(mica)}
          className="flex-1 h-8 rounded-lg bg-[#315C48] hover:bg-[#274A39] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Gia hạn
        </button>
        <button
          type="button"
          onClick={() => onCheckout(mica)}
          className="flex-1 h-8 rounded-lg bg-[#F5F4EF] hover:bg-[#E8E6DF] text-[#1E2521] text-xs font-medium transition-colors cursor-pointer"
        >
          Checkout
        </button>
        <span className="w-px h-4 bg-[#E4E6E1] mx-0.5 shrink-0" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onCancel(mica)}
          className="h-8 px-2.5 rounded-lg text-[#B42E2E] hover:bg-[#FDF0F0] text-xs font-medium transition-colors cursor-pointer shrink-0"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}
