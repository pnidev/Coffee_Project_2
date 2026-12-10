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

  // --- AVAILABLE CARD: calm warm surface, single-line label, crisp bordered button ---
  if (!session) {
    return (
      <div className="group rounded-xl bg-[#F7F6F1] hover:bg-white border border-[#DAD9D0] hover:border-[#AEC4B6] p-4 transition-colors flex flex-col justify-between min-h-[196px]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <MicaTagIcon
              code={mica.mica_code}
              state="available"
              size="md"
              className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5"
            />
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-[#1E2521] tabular-nums leading-tight">
                Mica {mica.mica_code}
              </h3>
              <p className="mt-1 text-xs text-[#66706A] truncate">Sẵn sàng</p>
            </div>
          </div>
          <StatusBadge kind="available" />
        </div>

        <button
          type="button"
          onClick={() => onStart(mica)}
          className="mt-5 w-full h-9 rounded-lg bg-[#E4EEE7] border border-[#C0D5C7] group-hover:bg-[#315C48] group-hover:border-[#315C48] hover:bg-[#274A39] text-[#214533] group-hover:text-white text-[13px] font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.98] cursor-pointer"
        >
          Bắt đầu phiên
        </button>
      </div>
    );
  }

  // --- ACTIVE / WARNING / EXPIRED CARD: crisp white surface that pops off the #ECEAE2 canvas ---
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
        'group rounded-xl border p-4 transition-colors duration-150 flex flex-col justify-between min-h-[196px] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315C48]',
        isExpired
          ? 'bg-[#FFF7F7] border-[#E0A1A1] hover:border-[#C97878]'
          : isWarning
            ? 'bg-[#FFF9EB] border-[#E2B45E] hover:border-[#CA9534]'
            : 'bg-white border-[#B4CCE0] hover:border-[#7CA7CC]'
      )}
    >
      {/* Top Row: Physical Mica standee + Title/Package + State */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <MicaTagIcon
            code={mica.mica_code}
            state={tagState}
            size="md"
            className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5"
          />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#1E2521] tabular-nums leading-tight">
              Mica {mica.mica_code}
            </h3>
            <p className="mt-1 text-xs text-[#56605A] whitespace-nowrap">
              {pkg.name}
              {session.extension_count > 0 && (
                <span className="ml-1 font-semibold text-[#185282]">
                  (+{session.extension_count})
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
                ? 'text-[#924C06]'
                : 'text-[#1E2521]'
          )}
        >
          {formatDuration(elapsedMs)}
        </div>

        <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#E6E5DD] overflow-hidden">
          <div
            style={{ width: `${progressPct}%` }}
            className={cn(
              'h-full rounded-full transition-[width] duration-500',
              isExpired
                ? 'bg-[#C93636]'
                : isWarning
                  ? 'bg-[#D99A42]'
                  : 'bg-[#1E67A3]'
            )}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-[#56605A]">
            Hết hạn{' '}
            <strong className="font-semibold text-[#1E2521]">
              {formatTimeHCM(session.expires_at)}
            </strong>
          </span>
          {(isWarning || isExpired) && (
            <span
              className={cn(
                'font-semibold',
                isExpired ? 'text-[#B02A2A]' : 'text-[#924C06]'
              )}
            >
              {formatRemainingLabel(remainingMs)}
            </span>
          )}
        </div>
      </div>

      {/* Bottom: Crisp Action Row — bordered Checkout + subtle divider before Hủy */}
      <div
        className="pt-3 border-t border-[#ECEBE4] flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onExtend(mica)}
          className="flex-1 h-8 rounded-lg bg-[#315C48] hover:bg-[#274A39] text-white text-xs font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer"
        >
          Gia hạn
        </button>
        <button
          type="button"
          onClick={() => onCheckout(mica)}
          className="flex-1 h-8 rounded-lg bg-[#F5F4EE] border border-[#D2D4CC] hover:bg-[#E7E6DE] text-[#1E2521] text-xs font-semibold transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer"
        >
          Checkout
        </button>
        <span className="w-px h-4 bg-[#DCDCD3] mx-0.5 shrink-0" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onCancel(mica)}
          className="h-8 px-2.5 rounded-lg text-[#B42E2E] hover:bg-[#FDF0F0] text-xs font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.96] cursor-pointer shrink-0"
        >
          Hủy
        </button>
      </div>
    </div>
  );
}
